// Trophies: the server's rules run on a real SQLite database (Node's built-in one stands in for the Durable Object's).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { trophySchema, trophyTouch, trophyCase, trophyPin, pinsOf, trophyCompare, trophySweep } from '../server/trophies.js';

function fakeAccounts() {
  const db = new DatabaseSync(':memory:');
  const sql = { exec: (s, ...a) => (a.length ? db.prepare(s).run(...a) : db.exec(s)) };
  const A = { sql, q: (s, ...a) => db.prepare(s).all(...a), nameOf: (id) => 'P' + id };
  for (const t of ['users (id INTEGER PRIMARY KEY, name TEXT, banned INTEGER DEFAULT 0)', 'results (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, mode TEXT, machine TEXT, score INTEGER, place INTEGER, ranked INTEGER DEFAULT 0)',
    'nights (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, lp REAL, place INTEGER, multiballs INTEGER, wizards INTEGER, ranked INTEGER DEFAULT 0)',
    'dailies (day TEXT, who TEXT, uid INTEGER, score INTEGER, done INTEGER, ts INTEGER)', 'weeklies (week TEXT, who TEXT, uid INTEGER, best INTEGER, done INTEGER, ts INTEGER)',
    'leagues (id INTEGER PRIMARY KEY, goal_n INTEGER, created INTEGER)', 'lmembers (lid INTEGER, uid INTEGER, ts INTEGER)', 'collect (uid INTEGER, k TEXT, ts INTEGER)', 'kv (k TEXT PRIMARY KEY, v TEXT)',
    'od_places (night TEXT, uid INTEGER, lid INTEGER, date TEXT, place INTEGER, pts INTEGER, solo INTEGER DEFAULT 0, ts INTEGER)'])
    db.exec('CREATE TABLE ' + t);
  trophySchema(sql);
  return { A, db };
}
const C = (now = Date.UTC(2026, 11, 24)) => ({ now, today: '2026-12-24', week: '2026-12-21', t: { month: Date.UTC(2026, 11, 1), lastMonth: Date.UTC(2026, 10, 1) } });

test('board spots: held now, then once held after being passed', () => {
  const { A, db } = fakeAccounts();
  for (let i = 1; i <= 7; i++) db.prepare('INSERT INTO users (id, name) VALUES (?, ?)').run(i, 'P' + i);
  for (let i = 1; i <= 6; i++) { db.prepare('INSERT INTO results (ts, uid, machine, score) VALUES (?, ?, ?, ?)').run(i, i, 'Kraken Cruise II', 10 * i); trophyTouch(A, 'Kraken Cruise II'); }
  let t = trophyCase(A, 6, C()).trophies;
  assert.ok(t.find((x) => x.k === 'gc').held, 'top score holds Grand Champion');
  assert.deepEqual(t.find((x) => x.k === 'gc').on, ['Kraken Cruise II']);
  db.prepare('INSERT INTO results (ts, uid, machine, score) VALUES (?, ?, ?, ?)').run(9, 7, 'Kraken Cruise II', 999); trophyTouch(A, 'Kraken Cruise II');
  t = trophyCase(A, 6, C()).trophies;
  const gc = t.find((x) => x.k === 'gc');
  assert.ok(gc.got && !gc.held, 'passed: once held');
  assert.deepEqual(gc.once, ['Kraken Cruise II']);
  assert.ok(t.find((x) => x.k === 'top5').held, 'still in the top 5');
  // player 1 was in the top 5 when only a few had played, and now is 7th
  const p1 = trophyCase(A, 1, C()).trophies.find((x) => x.k === 'top5');
  assert.ok(p1.got && !p1.held);
});

test('daily, weekly, milestones, rarity, pins and compare', () => {
  const { A, db } = fakeAccounts();
  for (let i = 1; i <= 4; i++) db.prepare('INSERT INTO users (id, name) VALUES (?, ?)').run(i, 'P' + i);
  const d = (day, uid, score) => db.prepare('INSERT INTO dailies (day, who, uid, score, done, ts) VALUES (?, ?, ?, ?, 1, ?)').run(day, 'u' + uid, uid, score, score);
  d('2026-12-20', 1, 50); d('2026-12-20', 2, 40); d('2026-12-20', 3, 30); d('2026-12-20', 4, 20);
  d('2026-12-24', 4, 999); // today: not counted yet
  db.prepare("INSERT INTO weeklies (week, who, uid, best, done, ts) VALUES ('2026-12-14', 'u2', 2, 80, 1, 1), ('2026-12-14', 'u1', 1, 70, 1, 1), ('2026-12-21', 'u3', 3, 999, 1, 1)").run();
  for (const m of ['Haunted Lighthouse', 'Kraken Cruise II', 'Disco Inferno', 'Space Cowboy II']) db.prepare('INSERT INTO results (ts, uid, machine, score) VALUES (?, 1, ?, ?)').run(5, m, m === 'Disco Inferno' ? 120 : 20);
  db.prepare("INSERT INTO collect (uid, k, ts) VALUES (2, 'wz:Kraken Cruise', 3), (2, 'jp', 4)").run();
  db.prepare("INSERT INTO results (ts, uid, machine, score) VALUES (7, 3, 'Sable Stampede', 5)").run();
  const has = (uid) => new Set(trophyCase(A, uid, C()).trophies.filter((x) => x.got).map((x) => x.k));
  const t1 = has(1), t2 = has(2), t3 = has(3), t4 = has(4);
  assert.ok(t1.has('d1') && t1.has('d3') && t1.has('d10'));
  assert.ok(!t4.has('d3') && t4.has('d10') && !t4.has('d1'), 'today\u2019s 999 is not counted');
  assert.ok(t2.has('w1') && !t1.has('w1') && !t3.has('w1'), 'only finished weeks count');
  assert.ok(t1.has('allm') && t1.has('million'));
  assert.ok(t2.has('wizard') && t2.has('jackpot') && !t2.has('allm'));
  assert.ok(t3.has('sable'));
  const rare = trophySweep(A, C(), true);
  assert.equal(rare.players, 4);
  assert.equal(rare.pct.d10, 100);
  assert.equal(rare.pct.sable, 25);
  assert.equal(trophyCase(A, 3, C()).trophies.find((x) => x.k === 'sable').pct, null, 'rarity stays hidden until 20 players have a trophy');
  // pins: only trophies you have, at most 3
  assert.deepEqual(trophyPin(A, 1, ['d1', 'w1', 'allm', 'million', 'nope']).pins, ['d1', 'allm', 'million']);
  assert.deepEqual(pinsOf(A, 1).map((p) => p.k), ['d1', 'allm', 'million']);
  // compare: same moment = same table
  db.prepare('INSERT INTO nights (ts, uid, place, ranked) VALUES (100, 1, 1, 1), (100, 2, 2, 1), (200, 1, 3, 1), (200, 2, 1, 1), (300, 1, 1, 0), (300, 2, 2, 0)').run();
  const v = trophyCompare(A, 1, 2, C());
  assert.deepEqual(v.nights, { w: 1, l: 1, t: 0 });
  assert.ok(v.machines.find((m) => m.m === 'Disco Inferno').a === 120);
});
