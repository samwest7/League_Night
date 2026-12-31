// Notification groups (LN-123): defaults, saving, which alerts each switch stops, and the once-a-day leaderboard alert.
// The server's rules run on Node's built-in SQLite standing in for the Durable Object's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { GROUPS, notifySchema, groupsOf, setGroups, groupOn, firstToday, passedFriends, lbAlert } from '../server/notify.js';
import { localToUtc } from '../src/engine/opendoors.ts';

function site() {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (s, ...a) => (a.length ? db.prepare(s).run(...a) : db.exec(s)) };
  const sent = [];
  const A = { sql, q: (s, ...a) => db.prepare(s).all(...a), nameOf: (id) => ({ 1: 'Pat', 2: 'Sam', 3: 'Bekka', 4: 'Dylan' })[id] || 'P' + id, sent };
  A.notify = async (uid, d, grp) => { if (!groupOn(A, uid, grp)) return 0; sent.push([uid, d]); return 1; };
  db.exec('CREATE TABLE results (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, dev TEXT, mode TEXT, machine TEXT, score INTEGER, place INTEGER, players INTEGER, lp REAL, ranked INTEGER DEFAULT 0, matched INTEGER DEFAULT 0)');
  db.exec('CREATE TABLE friends (a INTEGER, b INTEGER, ts INTEGER, PRIMARY KEY (a, b))');
  notifySchema(sql);
  notifySchema(sql); // runs on every start: must be safe twice
  const friend = (a, b) => { sql.exec('INSERT INTO friends (a, b, ts) VALUES (?, ?, 0)', a, b); sql.exec('INSERT INTO friends (a, b, ts) VALUES (?, ?, 0)', b, a); };
  const score = (uid, machine, s, ts) => sql.exec('INSERT INTO results (ts, uid, mode, machine, score) VALUES (?, ?, ?, ?, ?)', ts, uid, 'solo', machine, s);
  return { A, db, friend, score, sent };
}
const WEEK = localToUtc('2027-01-04', 0); // Monday
const at = (date, hh) => localToUtc(date, hh * 60);

test('defaults: everything on except Leaderboard, for players who never touched it', () => {
  const { A } = site();
  assert.deepEqual(GROUPS, { friends: true, slow: true, streak: true, od: true, lb: false });
  assert.deepEqual(groupsOf(A, 7), GROUPS);
  for (const g of ['friends', 'slow', 'streak', 'od']) assert.equal(groupOn(A, 7, g), true, g);
  assert.equal(groupOn(A, 7, 'lb'), false);
  assert.equal(groupOn(A, 7, undefined), true, 'an alert with no group (the admin test) always goes');
  assert.equal(groupOn(A, 7, 'nope'), false, 'an unknown group is never sent');
});

test('saving keeps only the changes, per account, and ignores anything that is not a switch', () => {
  const { A, db } = site();
  assert.deepEqual(setGroups(A, 7, { slow: false, lb: true, streak: 'no', junk: true }), Object.assign({}, GROUPS, { slow: false, lb: true }));
  assert.equal(db.prepare('SELECT COUNT(*) n FROM npref WHERE uid = 7').get().n, 2);
  assert.equal(groupOn(A, 7, 'slow'), false);
  assert.equal(groupOn(A, 7, 'lb'), true);
  assert.equal(groupOn(A, 8, 'slow'), true, 'another player is untouched');
  setGroups(A, 7, { slow: true }); // back to the default: the row goes
  assert.equal(db.prepare('SELECT COUNT(*) n FROM npref WHERE uid = 7').get().n, 1);
  assert.deepEqual(groupsOf(A, 7), Object.assign({}, GROUPS, { lb: true }));
  setGroups(A, 7, { friends: false, slow: false, streak: false, od: false, lb: false }); // everything off is allowed
  assert.deepEqual(Object.values(groupsOf(A, 7)), [false, false, false, false, false]);
});

test('a switched-off group stops its alerts and leaves the others', async () => {
  const { A, sent } = site();
  setGroups(A, 7, { slow: false });
  assert.equal(await A.notify(7, { title: 'Your turn' }, 'slow'), 0);
  assert.equal(await A.notify(7, { title: 'Friend request' }, 'friends'), 1);
  assert.equal(await A.notify(7, { title: 'Test' }), 1);
  assert.deepEqual(sent.map((x) => x[1].title), ['Friend request', 'Test']);
});

test('once a day, by the Halifax calendar', () => {
  const { A } = site();
  assert.equal(firstToday(A, 7, 'lb', at('2027-01-05', 9)), true);
  assert.equal(firstToday(A, 7, 'lb', at('2027-01-05', 23)), false, '11 pm Halifax is still the same day (03:00 UTC next day)');
  assert.equal(firstToday(A, 8, 'lb', at('2027-01-05', 23)), true, 'per player');
  assert.equal(firstToday(A, 7, 'lb', at('2027-01-06', 0)), true, 'a new day after midnight Halifax');
});

test('passed friends: only friends who were ahead this week and are now behind', () => {
  const { A, friend, score } = site();
  friend(1, 2); friend(1, 3); friend(1, 4);
  const t = at('2027-01-05', 20);
  score(2, 'Harbour Ferry', 500, t); // Sam: ahead of Pat's 300, behind the new 600: passed
  score(3, 'Harbour Ferry', 900, t); // Bekka: still ahead
  score(4, 'Harbour Ferry', 200, t); // Dylan: was already behind
  score(5, 'Harbour Ferry', 550, t); // not a friend
  score(2, 'Boardwalk', 400, t);     // another machine
  score(1, 'Harbour Ferry', 300, t);
  score(1, 'Harbour Ferry', 600, t + 1);
  assert.deepEqual(passedFriends(A, 1, 'Harbour Ferry', 600, WEEK), [2]);
  score(1, 'Harbour Ferry', 550, t + 2); // not a new best: nobody new is passed
  assert.deepEqual(passedFriends(A, 1, 'Harbour Ferry', 550, WEEK), []);
});

test('passed friends: last week does not count, and a tie is not a pass', () => {
  const { A, friend, score } = site();
  friend(1, 2); friend(1, 3);
  score(2, 'Pier 21', 500, WEEK - 3600e3); // last week
  score(3, 'Pier 21', 700, at('2027-01-05', 20));
  score(1, 'Pier 21', 700, at('2027-01-05', 21));
  assert.deepEqual(passedFriends(A, 1, 'Pier 21', 700, WEEK), []);
});

test('leaderboard alert: off by default, once a day, names the friend and the machine', async () => {
  const { A, friend, score, sent } = site();
  friend(1, 2);
  const t = at('2027-01-05', 20);
  score(2, 'Harbour Ferry', 500, t);
  score(1, 'Harbour Ferry', 600, t + 1);
  assert.equal(await lbAlert(A, 1, 'Harbour Ferry', 600, WEEK, t + 1), 0, 'Sam never turned Leaderboard on');
  setGroups(A, 2, { lb: true });
  score(1, 'Harbour Ferry', 700, t + 2);
  assert.equal(await lbAlert(A, 1, 'Harbour Ferry', 700, WEEK, t + 2), 0, 'Sam was already behind 600');
  score(2, 'Harbour Ferry', 800, t + 3);
  score(1, 'Harbour Ferry', 900, t + 4);
  assert.equal(await lbAlert(A, 1, 'Harbour Ferry', 900, WEEK, t + 4), 1);
  assert.equal(sent[0][0], 2);
  assert.equal(sent[0][1].title, 'Pat passed your score on Harbour Ferry');
  assert.match(sent[0][1].url, /open=lb/);
  score(2, 'Harbour Ferry', 1000, t + 5);
  score(1, 'Harbour Ferry', 1100, t + 6);
  assert.equal(await lbAlert(A, 1, 'Harbour Ferry', 1100, WEEK, t + 6), 0, 'already told today');
  score(2, 'Harbour Ferry', 1200, at('2027-01-06', 12));
  score(1, 'Harbour Ferry', 1300, at('2027-01-06', 13));
  assert.equal(await lbAlert(A, 1, 'Harbour Ferry', 1300, WEEK, at('2027-01-06', 13)), 1, 'the next day');
});
