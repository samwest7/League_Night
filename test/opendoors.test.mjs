// Open Doors: rotation, points and ties, the 7-10 pm window with its grace, skip dates, try limits, shared shuffles,
// final results and prize tickets. The server's rules run on Node's built-in SQLite standing in for the Durable Object's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { OD, LOCKED, odPool, odAuto, odRank, odTotals, odNight, odNext, localToUtc, localDate, mondayOf, nightIn, odSeed } from '../src/engine/opendoors.ts';
import { odSchema, odState, odStart, odFinish, odFinalize, odAdminSet, machinesOf, odTonight } from '../server/opendoors.js';
import { trophySchema, trophyCase } from '../server/trophies.js';

const FLIP = { dow: 4, min: 1140, from: '2027-01-07', skips: ['2026-12-31'] };
const at = (date, hhmm) => localToUtc(date, +hhmm.slice(0, 2) * 60 + +hhmm.slice(3));

test('7 to 10 pm Atlantic, with daylight time', () => {
  assert.equal(new Date(at('2027-01-07', '19:00')).toISOString(), '2027-01-07T23:00:00.000Z'); // AST, UTC-4
  assert.equal(new Date(at('2027-07-08', '19:00')).toISOString(), '2027-07-08T22:00:00.000Z'); // ADT, UTC-3
  assert.equal(localDate(at('2027-01-07', '23:30')), '2027-01-07');
  assert.equal(mondayOf('2027-01-07'), '2027-01-04');
  assert.equal(nightIn('2027-01-04', 4), '2027-01-07');
  const st = (t) => odNight(FLIP, at('2027-01-07', t)).state;
  assert.equal(st('00:05'), 'before');
  assert.equal(st('18:59'), 'before');
  assert.equal(st('19:00'), 'live');
  assert.equal(st('21:59'), 'live');
  assert.equal(st('22:00'), 'closing');
  assert.equal(st('22:29'), 'closing');
  assert.equal(st('22:30'), 'done');
  // the week runs Monday to Sunday: Monday shows this Thursday, Sunday still shows its results
  assert.equal(odNight(FLIP, at('2027-01-04', '09:00')).date, '2027-01-07');
  assert.equal(odNight(FLIP, at('2027-01-10', '20:00')).state, 'done');
  assert.equal(odNight(FLIP, at('2027-01-10', '20:00')).next.date, '2027-01-14');
});

test('skip dates and the first night', () => {
  const tonight = odNight(FLIP, at('2026-12-24', '19:30')); // the week before the first night: off
  assert.equal(tonight.state, 'off');
  assert.equal(tonight.why, 'before');
  assert.equal(tonight.next.date, '2027-01-07', 'Dec 31 is skipped, so the first night is Jan 7');
  const nye = odNight(FLIP, at('2026-12-31', '20:00'));
  assert.equal(nye.state, 'off');
  assert.equal(nye.why, 'skip');
  assert.equal(odNext(FLIP, '2027-01-08'), '2027-01-14');
  assert.equal(odNext(Object.assign({}, FLIP, { skips: ['2026-12-31', '2027-01-14'] }), '2027-01-08'), '2027-01-21');
});

test('rotation: 3 free play machines, the same for everyone, fresh each week', () => {
  const pool = odPool().map((d) => d.key);
  assert.ok(pool.length >= 6);
  for (const k of LOCKED) assert.ok(!pool.includes(k), k + ' is tester-locked and never picked');
  const a = odAuto('flippins', '2027-01-07'), b = odAuto('flippins', '2027-01-07');
  assert.deepEqual(a, b, 'deterministic from the week');
  assert.equal(new Set(a).size, 3);
  for (const k of a) assert.ok(pool.includes(k));
  let seen = new Set();
  for (let i = 0; i < 12; i++) { const d = new Date(Date.UTC(2027, 0, 7 + 7 * i)).toISOString().slice(0, 10), p = new Date(Date.UTC(2027, 0, 7 + 7 * (i - 1))).toISOString().slice(0, 10);
    const cur = odAuto('flippins', d), prev = odAuto('flippins', p); cur.forEach((k) => seen.add(k));
    assert.ok(cur.every((k) => !prev.includes(k)), 'no machine two weeks running (' + d + ')'); }
  assert.ok(seen.size >= 9, 'the rotation moves through the pool');
});

test('points by place: 7, 5, 3, then 1; a tie goes to whoever posted first', () => {
  const r = odRank([{ uid: 1, name: 'A', score: 50, at: 30 }, { uid: 2, name: 'B', score: 80, at: 10 }, { uid: 3, name: 'C', score: 50, at: 20 }, { uid: 4, name: 'D', score: 10, at: 5 }, { uid: 5, name: 'E', score: 9, at: 1 }]);
  assert.deepEqual(r.map((x) => [x.uid, x.place, x.pts]), [[2, 1, 7], [3, 2, 5], [1, 3, 3], [4, 4, 1], [5, 5, 1]]);
  const t = odTotals([r, odRank([{ uid: 1, name: 'A', score: 9, at: 40 }, { uid: 2, name: 'B', score: 5, at: 41 }]), odRank([{ uid: 3, name: 'C', score: 7, at: 42 }])]);
  // B 7+5 = 12 and C 5+7 = 12 tie on points, 1sts and 2nds: B finished posting first. D and E tie on 1: E posted first
  assert.deepEqual(t.map((x) => [x.uid, x.pts, x.place]), [[2, 12, 1], [3, 12, 2], [1, 10, 3], [5, 1, 4], [4, 1, 5]]);
  assert.deepEqual(t[0].places, [1, 2, null]);
});

// ---- the server's side on a real SQLite database
function fakeAccounts() {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (s, ...a) => (a.length ? db.prepare(s).run(...a) : db.exec(s)) };
  const sent = [];
  const A = { sql, q: (s, ...a) => db.prepare(s).all(...a), nameOf: (id) => 'P' + id, notify: async (uid, d) => { sent.push([uid, d]); return 1; },
    leagueBySlug: (s) => db.prepare('SELECT * FROM leagues WHERE slug = ?').all(String(s))[0] || null };
  for (const t of ['users (id INTEGER PRIMARY KEY, name TEXT, banned INTEGER DEFAULT 0)', 'results (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, mode TEXT, machine TEXT, score INTEGER, place INTEGER, ranked INTEGER DEFAULT 0)',
    'nights (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, lp REAL, place INTEGER, multiballs INTEGER, wizards INTEGER, ranked INTEGER DEFAULT 0)',
    'dailies (day TEXT, who TEXT, uid INTEGER, score INTEGER, done INTEGER, ts INTEGER)', 'weeklies (week TEXT, who TEXT, uid INTEGER, best INTEGER, done INTEGER, ts INTEGER)',
    'leagues (id INTEGER PRIMARY KEY, slug TEXT, name TEXT, venue TEXT, goal_n INTEGER, created INTEGER, night_dow INTEGER, night_min INTEGER)', 'lmembers (lid INTEGER, uid INTEGER, ts INTEGER)', 'collect (uid INTEGER, k TEXT, ts INTEGER)', 'kv (k TEXT PRIMARY KEY, v TEXT)'])
    db.exec('CREATE TABLE ' + t);
  db.exec("INSERT INTO leagues (id, slug, name, venue, goal_n, created, night_dow, night_min) VALUES (1, 'flippins', 'Flippins League', 'Flippins Bar/Arcade, 375 King St', 100, 0, 4, 1140)");
  for (let i = 1; i <= 5; i++) db.prepare('INSERT INTO users (id, name) VALUES (?, ?)').run(i, 'P' + i);
  db.exec('INSERT INTO lmembers (lid, uid, ts) VALUES (1, 1, 0)');
  trophySchema(sql); odSchema(sql);
  return { A, db, sent };
}
let tk = 0;
const tok = () => 'Otest' + ++tk;

test('the first night and skip dates are set up for Flippins', async () => {
  const { A } = fakeAccounts();
  const s = await odState(A, 'flippins', null, at('2026-12-24', '19:30'));
  assert.equal(s.night.state, 'off');
  assert.equal(s.night.next.date, '2027-01-07');
  assert.equal(s.machines, undefined, 'machines are announced from the Monday of that week');
  const mon = await odState(A, 'flippins', null, at('2027-01-04', '09:00'));
  assert.equal(mon.night.state, 'before');
  assert.equal(mon.machines.length, 3);
  assert.equal(odStart(A, 'flippins', 0, 1, 'P1', at('2027-01-07', '18:30'), tok()).error, 'Open Doors isn\u2019t open right now.');
  assert.equal(odTonight(A, at('2027-01-07', '12:00')).length, 1);
  assert.equal(odTonight(A, at('2026-12-31', '20:00')).length, 0, 'no night on Dec 31');
});

test('two tries per machine on shared shuffles; a started try counts as used; grace for a try started before 10', async () => {
  const { A } = fakeAccounts();
  const live = at('2027-01-07', '19:30');
  const a1 = odStart(A, 'flippins', 0, 1, 'P1', live, tok()), b1 = odStart(A, 'flippins', 0, 2, 'P2', live + 60e3, tok());
  assert.ok(a1.ok && b1.ok);
  assert.equal(a1.seed, b1.seed, 'everyone\u2019s try 1 on a machine has the same shuffle');
  const a2 = odStart(A, 'flippins', 0, 1, 'P1', live + 120e3, tok()); // try 1 never finished (quit): still used
  assert.equal(a2.try, 2);
  assert.notEqual(a2.seed, a1.seed, 'try 2 is a new shuffle');
  assert.equal(odStart(A, 'flippins', 0, 2, 'P2', live, tok()).seed, a2.seed, 'and the same try 2 for everyone');
  const a3 = odStart(A, 'flippins', 0, 1, 'P1', live, tok());
  assert.ok(a3.error && /both tries/.test(a3.error), 'a third try is refused');
  assert.ok(odStart(A, 'flippins', 1, 1, 'P1', live, tok()).ok, 'other machines have their own tries');
  assert.ok(odStart(A, 'flippins', 5, 1, 'P1', live, tok()).error);
  // finishing: a2 posts, b1 posts; a later finish of the same try is ignored
  assert.equal(odFinish(A, a2.tok, 1, 40, live + 600e3).official, true);
  assert.equal(odFinish(A, a2.tok, 1, 99, live + 700e3).why, 'played');
  assert.equal(odFinish(A, b1.tok, 2, 40, live + 650e3).place, 2, 'same score, posted later: 2nd');
  // started at 9:59, finished at 10:20: counts; started at 9:59, finished at 10:31: too late
  const late = at('2027-01-07', '21:59'), c1 = odStart(A, 'flippins', 2, 3, 'P3', late, tok()), c2 = odStart(A, 'flippins', 2, 4, 'P4', late, tok());
  assert.equal(odStart(A, 'flippins', 2, 5, 'P5', at('2027-01-07', '22:00'), tok()).error, 'Open Doors has closed for tonight.');
  assert.equal(odFinish(A, c1.tok, 3, 12, at('2027-01-07', '22:20')).official, true);
  assert.equal(odFinish(A, c2.tok, 4, 50, at('2027-01-07', '22:31')).why, 'late');
  // a quit try (never finished) holds the board open until 10:30
  assert.equal(await odFinalize(A, A.leagueBySlug('flippins'), '2027-01-07', at('2027-01-07', '22:21')), false);
  const s = await odState(A, 'flippins', 1, at('2027-01-07', '22:10'));
  assert.equal(s.night.state, 'closing');
  assert.deepEqual(s.me.tries.map((t) => t.used), [2, 1, 0]);
  assert.equal(s.me.tries[0].best, 40);
  assert.equal(s.board.machines[0].rows[0].uid, 1);
  assert.ok(s.board.machines[0].rows[0].member && !s.board.machines[0].rows[1].member, 'members are marked');
});

test('final results at 10:30: points, winner ticket in the trophy case, results to everyone who played; solo night', async () => {
  const { A, sent } = fakeAccounts();
  const live = at('2027-01-14', '19:10'), post = (slot, uid, score, dt) => { const r = odStart(A, 'flippins', slot, uid, 'P' + uid, live + dt, tok()); return odFinish(A, r.tok, uid, score, live + dt + 60e3); };
  post(0, 1, 30, 0); post(0, 2, 50, 1e3); post(0, 3, 10, 2e3);
  post(1, 1, 20, 3e3); post(1, 2, 10, 4e3);
  post(2, 1, 5, 5e3);
  odStart(A, 'flippins', 2, 3, 'P3', live + 6e3, tok()); // started and quit
  const s = await odState(A, 'flippins', 2, at('2027-01-14', '22:30'));
  assert.equal(s.night.state, 'done');
  assert.ok(s.final, 'the board is final');
  // P1: 5 + 7 + 7 = 19, P2: 7 + 5 = 12, P3: 3
  assert.deepEqual(s.final.totals.map((r) => [r.uid, r.pts]), [[1, 19], [2, 12], [3, 3]]);
  assert.equal(s.final.winner.uid, 1);
  assert.equal(sent.length, 3, 'everyone who started a try hears the results');
  assert.match(sent.find((x) => x[0] === 1)[1].body, /You won/);
  assert.match(sent.find((x) => x[0] === 3)[1].body, /3rd/);
  await odState(A, 'flippins', 2, at('2027-01-14', '23:00'));
  assert.equal(sent.length, 3, 'results go out once');
  assert.equal(odStart(A, 'flippins', 0, 4, 'P4', at('2027-01-14', '22:40'), tok()).error, 'Open Doors has closed for tonight.');
  const C = { now: at('2027-01-15', '12:00'), today: '2027-01-15', week: '2027-01-11', t: { month: Date.UTC(2027, 0, 1), lastMonth: Date.UTC(2026, 11, 1) } };
  const w = trophyCase(A, 1, C).trophies.find((t) => t.k === 'od_win');
  assert.ok(w.got);
  assert.deepEqual(w.tickets, [{ date: '2027-01-14', solo: false, pts: 19 }]);
  assert.ok(trophyCase(A, 3, C).trophies.find((t) => t.k === 'od_podium').got);
  assert.ok(!trophyCase(A, 3, C).trophies.find((t) => t.k === 'od_win').got);
  // a solo night: still a win, marked solo
  const l2 = at('2027-01-21', '19:30'), r = odStart(A, 'flippins', 0, 4, 'P4', l2, tok()); odFinish(A, r.tok, 4, 3, l2 + 1e3);
  const s2 = await odState(A, 'flippins', null, at('2027-01-21', '22:01'));
  assert.ok(s2.final && s2.final.solo, 'no tries still going: final at 10');
  assert.deepEqual(trophyCase(A, 4, C).trophies.find((t) => t.k === 'od_win').tickets, [{ date: '2027-01-21', solo: true, pts: 7 }]);
  assert.equal(s2.pastNights[0].date, '2027-01-14');
  const past = await odState(A, 'flippins', null, at('2027-01-21', '22:01'), '2027-01-14');
  assert.equal(past.past.winner.uid, 1);
});

test('admin: override a pick, back to auto, skip dates', async () => {
  const { A } = fakeAccounts();
  const l = A.leagueBySlug('flippins'), auto = machinesOf(A, l, '2027-01-07');
  assert.ok(auto.every((m) => m.auto));
  const other = odPool().map((d) => d.key).find((k) => !auto.some((m) => m.key === k));
  assert.ok(odAdminSet(A, { slug: 'flippins', op: 'pick', date: '2027-01-07', slot: 1, key: other }).ok);
  assert.equal(machinesOf(A, l, '2027-01-07')[1].key, other);
  assert.equal(machinesOf(A, l, '2027-01-07')[1].auto, false);
  assert.ok(odAdminSet(A, { slug: 'flippins', op: 'pick', date: '2027-01-07', slot: 1, key: 'sable_x' }).error);
  odAdminSet(A, { slug: 'flippins', op: 'pick', date: '2027-01-07', slot: 1, key: '' });
  assert.deepEqual(machinesOf(A, l, '2027-01-07'), auto);
  assert.deepEqual(odAdminSet(A, { slug: 'flippins', op: 'cfg', start: '2027-01-07', skips: '2026-12-31, 2027-01-14 junk' }).skips, ['2026-12-31', '2027-01-14']);
  assert.equal((await odState(A, 'flippins', null, at('2027-01-14', '20:00'))).night.state, 'off');
  assert.equal(odSeed('abc', 'ferry', 1), odSeed('abc', 'ferry', 1));
  assert.equal(OD.tries, 2);
});
