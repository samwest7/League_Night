// v0.58 step rows, the multiball row lifecycle, growing jackpots, bank choice and the tilt guard.
// Design guide: "Step rows: rules for building objectives".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/engine/game.ts';
import { TOUR_MACHINES } from '../src/engine/tour.ts';
import { ED2 } from '../src/engine/originals2.ts';
import { NEW_MACHINES } from '../src/engine/newMachines.ts';

const ALL = G.M.concat(TOUR_MACHINES, ED2, NEW_MACHINES);
const def = (k) => TOUR_MACHINES.find((m) => m.key === k);

test('every machine passes the machine check: after / jpOf resolve, no loops, no branching, jackpots point at a multiball', () => {
  const warn = [];
  for (const m of ALL) { const r = G.checkMachine(m); assert.deepEqual(r.err, [], (m.board || m.name) + ': ' + r.err.join('; ')); warn.push(...r.warn); }
  if (warn.length) console.log('rows longer than five steps:\n  ' + warn.join('\n  '));
});

test('rows come from the data: every objective is in at most one row, every multiball has its row and its jackpots', () => {
  for (const m of ALL) {
    const seen = new Map();
    for (const r of G.rowsOf(m)) for (const o of r.all) { assert.ok(!seen.has(o.id), `${m.name}: ${o.id} in two rows`); seen.set(o.id, r); }
    for (const o of m.obj) {
      if (o.mb) assert.ok(seen.get(o.id) && seen.get(o.id).mb, `${m.name}: multiball ${o.id} has no row`);
      if (o.jp) { const r = seen.get(o.id); assert.ok(r && r.mbs.includes(o.jpOf || m.obj.find((x) => x.mb).id), `${m.name}: jackpot ${o.id} not in its multiball's row`); }
      if (o.after) assert.ok(seen.has(o.id), `${m.name}: ${o.id} has an after link but no row`);
    }
    for (const r of G.rowsOf(m)) { const sj = r.jps.findIndex((o) => o.sj); if (sj >= 0) assert.ok(r.jps.slice(sj).every((o) => o.sj), `${m.name}: a jackpot after the super`); }
  }
});

test('Rocket Speedway: one Green row (Qualify, Pole Position, Start, Draft Jackpot, Super Jackpot) and its own Restart row', () => {
  const rows = G.rowsOf(def('speedway')).filter((r) => r.mb).map((r) => r.all.map((o) => o.id));
  assert.deepEqual(rows, [['q1', 'q2', 'mb', 'jp', 'sj'], ['c1', 'mb2', 'jp2']]);
});

function game(k) {
  G.E.schedule = () => {}; G.E.render = () => {};
  G.createGame([{ name: 'A', bot: false }], { mdefs: [def(k)], machines: [0], nm: 1, seed: 7 });
  const p = G.S.players[0]; G.S.takes = 0; return p;
}
const shoot = (p, id) => { const o = G.objById(id); p.hand = o.r.slice(); const ms = p.ms; G.applyAction(p, 'obj', [id]); return p.ms - ms; };

test('multiball row lifecycle: jackpots grow 1x..5x, lock until the super, super resets them and grows; the row resets after the ball', () => {
  const p = game('speedway');
  shoot(p, 'q1'); shoot(p, 'q2'); shoot(p, 'mb');
  assert.ok(p.mbLeft > 0 && G.S.mbOn.mb, 'multiball started');
  const jp = G.objById('jp'), sj = G.objById('sj');
  assert.ok(G.avail(p, jp) && !G.avail(p, sj), 'jackpot lit, super not yet');
  assert.equal(shoot(p, 'jp'), jp.p * 1);
  assert.equal(shoot(p, 'jp'), jp.p * 2);
  assert.ok(G.avail(p, jp) && G.avail(p, sj), 'both lit after two jackpots');
  assert.equal(shoot(p, 'jp'), jp.p * 3); assert.equal(shoot(p, 'jp'), jp.p * 4); assert.equal(shoot(p, 'jp'), jp.p * 5);
  assert.ok(!G.avail(p, jp), 'jackpots lock after five');
  assert.ok(sj.p >= 1.5 * 5 * jp.p, 'the super is worth at least 1.5x a 5x jackpot');
  assert.equal(shoot(p, 'sj'), sj.p * 1);
  assert.ok(G.avail(p, jp) && !G.avail(p, sj), 'the super re-opened jackpots at 1x');
  assert.equal(shoot(p, 'jp'), jp.p * 1); shoot(p, 'jp');
  assert.equal(shoot(p, 'sj'), sj.p * 2, 'the second super is 2x');
  assert.ok(p.done.q1 && p.done.q2 && p.done.mb, 'the row stays done while the multiball runs');
  // the ball ends: the row starts again, the ever flags keep the wizard needs and stats
  G.S.drained = true; G.endBall(p);
  assert.ok(!p.done.q1 && !p.done.q2 && !p.done.mb, 'the row reset after the multiball ball');
  assert.ok(p.ever.mb && p.ever.sj && G.needDone(p, 'mb') && G.needDone(p, 'sj'));
});

test('a second multiball is its own row; its reset leaves the other row alone, and the wizard still counts it', () => {
  const p = game('speedway');
  shoot(p, 'q1');
  shoot(p, 'c1'); shoot(p, 'mb2');
  assert.ok(G.avail(p, G.objById('jp2')) && !G.avail(p, G.objById('jp')), 'only the Restart jackpot lights');
  G.S.drained = true; G.endBall(p);
  assert.ok(p.done.q1, 'Green progress kept');
  assert.ok(!p.done.c1 && !p.done.mb2 && G.needDone(p, 'mb2'), 'Restart row reset; wizard need mb2 still counted');
});

test('a ladder row with two multiballs keeps the first until the last one is played (Fundy Fin)', () => {
  G.E.schedule = () => {};
  G.createGame([{ name: 'A', bot: false }], { mdefs: [TOUR_MACHINES.find((m) => m.key === 'fundyfin')], machines: [0], nm: 1, seed: 3 });
  const p = G.S.players[0]; G.S.takes = 0;
  shoot(p, 'p1'); shoot(p, 'mb2'); G.S.drained = true; G.endBall(p);
  assert.ok(p.done.p1 && p.done.mb2, 'first multiball of the ladder stays done');
});

test('machines without a super: jackpots cycle 1x..5x and never lock', () => {
  G.E.schedule = () => {};
  G.createGame([{ name: 'A', bot: false }], { machines: [0], nm: 1, seed: 11 }); // classic Haunted Lighthouse
  const p = G.S.players[0]; G.S.takes = 0;
  shoot(p, 'l1'); shoot(p, 'l2'); shoot(p, 'mb');
  const jp = G.objById('jp'), got = [];
  for (let i = 0; i < 6; i++) got.push(shoot(p, 'jp'));
  assert.deepEqual(got, [1, 2, 3, 4, 5, 1].map((x) => x * jp.p));
});

test('bank choice: two sets of 3 that could pay the bank give two options, and the chosen one is used', () => {
  const p = game('speedway'); const o = G.objById('q1'); // needs one Toy
  p.hand = ['PB', 'PB', 'PB', 'DT', 'DT', 'DT']; G.S.lane = []; G.S.laneV = [];
  const opts = G.bankOpts(p, o).map((x) => x.t).sort();
  assert.deepEqual(opts, ['DT', 'PB']);
  G.applyAction(p, 'obj', ['q1', null, 'DT']);
  assert.ok(p.done.q1); assert.deepEqual(p.hand, ['PB', 'PB', 'PB'], 'the Drop Targets were traded, the Pops kept');
  p.hand = ['SP', 'SP', 'SP']; assert.equal(G.bankOpts(p, G.objById('q2')).length, 0, 'not enough for a bank of 2 slots');
});

test('tilt guard: rescue cards cannot be played after a tilt, after the ball drains or during the hand limit; the card stays', () => {
  const p = game('speedway');
  p.hand = ['RL', 'LZ', 'TY']; G.S.warn = 2; G.S.flips = 2;
  assert.equal(G.cardUseWhy(p, { z: 'h', i: 0 }), '', 'live ball: allowed');
  G.S.tilted = true; G.S.tiltWait = true; G.S.warn = 3;
  assert.equal(G.applyAction(p, 'rl', [{ z: 'h', i: 0 }]), false);
  assert.deepEqual(p.hand, ['RL', 'LZ', 'TY'], 'after a tilt the Return Lane stays in the hand');
  assert.ok(G.cardUseWhy(p, { z: 'h', i: 1 }));
  G.S.tilted = false; G.S.tiltWait = false; G.S.drained = true;
  assert.equal(G.applyAction(p, 'rl', [{ z: 'h', i: 1 }]), false); assert.equal(p.hand.length, 3, 'ball over: Lazarus kept');
  G.S.drained = false; G.S.trim = 1;
  assert.equal(G.applyAction(p, 'rl', [{ z: 'h', i: 0 }]), false); assert.equal(p.hand.length, 3, 'hand limit at ball end: kept');
  G.S.trim = 0; G.S.recap = { x: 1 };
  assert.equal(G.applyAction(p, 'rl', [{ z: 'h', i: 0 }]), false, 'ball recap / bonus count: refused');
  G.S.recap = null;
  assert.equal(G.applyAction(p, 'rl', [{ z: 'h', i: 0 }]), true); assert.deepEqual(p.hand, ['LZ', 'TY']); assert.equal(G.S.warn, 2, 'live again: used');
});

test('bots on every machine still finish, and choose jackpot or super sensibly', () => {
  G.E.render = () => {};
  for (const k of ['speedway', 'schooner', 'port']) for (let g = 0; g < 6; g++) {
    const q = []; G.E.schedule = (f) => q.push(f);
    G.createGame([0, 1, 2].map((i) => ({ name: 'B' + i, bot: true, skill: i === 0 })), { mdefs: [def(k)], machines: [0], nm: 1, seed: 90 + g });
    q.push(G.botStep); let s = 0;
    while (G.S.phase !== 'over' && s < 30000) { const f = q.shift(); if (f) f(); else q.push(G.botStep); s++; }
    assert.equal(G.S.phase, 'over', k);
  }
  // both lit and the hand pays for both: the bot takes the jackpot first (the super stays lit)
  const q = []; G.E.schedule = (f) => q.push(f);
  G.createGame([{ name: 'B', bot: true }], { mdefs: [def('speedway')], machines: [0], nm: 1, seed: 5 });
  const p = G.S.players[0]; G.S.takes = 0; p.done.q1 = p.done.q2 = 1; p.hand = ['LR', 'RR']; G.E.complete(p, G.objById('mb'));
  G.S.jpN.mb = 2; p.hand = ['LR', 'RR', 'UF', 'TY', 'LO']; G.S.lane = []; G.S.laneV = []; const ms = p.ms; G.botStep();
  assert.equal(p.ms - ms, G.objById('jp').p * 3, 'jackpot (3x) first');
  G.botStep(); assert.ok(G.S.sjN.mb === 1, 'then the super');
});

test('a daily from a v0.57 phone that used a Return Lane after a tilt still replays to its score (counted the old way)', async () => {
  const { replayDaily } = await import('../server/replay.js');
  let found = 0;
  for (let g = 0; g < 60 && found < 3; g++) {
    const day = '2026-11-' + String(1 + (g % 28)).padStart(2, '0');
    G.E.schedule = () => {};
    G.createGame([{ name: 'You', bot: false, color: '#fff' }], { seed: G.seedOf('d' + day), machines: [(G.seedOf('m' + day) >>> 0) % G.M.length], nm: 1, daily: { day, official: true } });
    const log = []; let rs = g * 31 + 5, old = 0; const r = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
    for (let i = 0; i < 4000 && G.S.phase === 'play'; i++) {
      const S = G.S, p = G.cur(); let a;
      const ri = p.hand.findIndex((c) => c === 'RL' || c === 'LZ');
      if (S.tiltWait && ri >= 0 && S.warn > 0 && !S.trim) { G.useRL(p, { z: 'h', i: ri }); log.push(['rl', [{ z: 'h', i: ri }]]); old++; continue; } // what a v0.57 phone did
      if (S.lzAsk) a = ['lzno'];
      else if (S.trim > 0) a = ['disc', [[{ z: 'h', i: 0 }]]];
      else if (S.takes > 0) a = ['takeDeck'];
      else if (S.drained || S.tiltWait) a = ['end'];
      else a = r() < 0.85 ? ['flip'] : ['drain'];
      log.push(a); G.applyAction(p, a[0], a[1] || []); G.S.fx = null;
    }
    if (!old || G.S.phase !== 'over') continue;
    found++;
    assert.equal(replayDaily(day, JSON.parse(JSON.stringify(log)), 1), G.S.players[0].ms); // a v0.57 phone played the classics (no edition sent)
  }
  assert.ok(found > 0, 'no test game used a Return Lane after a tilt');
});

test('wizard multiball (once): the wizard starts a multiball with its own jackpot and super, and shows Completed after', () => {
  const p = game('speedway'); const wz = G.objById('wz');
  assert.deepEqual(G.rowsOf(def('speedway')).find((r) => r.wz).all.map((o) => o.id), ['wz', 'wj', 'ws']);
  p.ever = { mb2: 1, b3: 1 }; p.done.ps = 1; p.done.rc = 1; p.done.lp = 1;
  assert.ok(G.avail(p, wz));
  shoot(p, 'wz');
  assert.ok(G.S.mbOn.wz && p.mbLeft > 0, 'wizard multiball running');
  const wj = G.objById('wj'), ws = G.objById('ws');
  assert.ok(ws.p >= 7.5 * wj.p);
  assert.equal(shoot(p, 'wj'), wj.p); assert.equal(shoot(p, 'wj'), wj.p * 2);
  assert.ok(G.avail(p, ws)); assert.equal(shoot(p, 'ws'), ws.p);
  G.S.drained = true; G.endBall(p);
  assert.ok(p.done.wz && p.done.ps && p.done.rc && p.done.lp, 'once-only wizard stays done; nothing else reset');
  assert.ok(!G.avail(p, wj), 'wizard jackpots are off once the ball ends');
});

test('wizard multiball (repeatable): only its required modes un-tick, and only when the wizard multiball ends', () => {
  G.E.schedule = () => {};
  G.createGame([{ name: 'A', bot: false }], { mdefs: ED2, machines: [0], nm: 1, seed: 21 }); // Haunted Lighthouse II
  const p = G.S.players[0]; G.S.takes = 0;
  p.mbCount = 1; p.done.m1 = 1; p.done.m2 = 1; p.done.m3 = 1; p.done.l1 = 1; p.ever = { m1: 1 };
  shoot(p, 'wz');
  assert.ok(p.done.m1 && p.done.m2 && p.done.m3 && p.done.wz, 'modes stay ticked while the wizard runs');
  G.S.drained = true; G.endBall(p);
  assert.ok(!p.done.wz && !p.done.m1 && !p.done.m2 && !p.done.m3 && !G.needDone(p, 'm1') && !G.needDone(p, 'mb'), 'required modes start again');
  assert.ok(p.done.l1, 'a mode in progress that the wizard does not need is kept');
  assert.ok(p.ever.wz && p.wzTot === 1, 'the wizard is still remembered for stats and trophies');
});

test('a multiball earns the Multiball trophy (v0.61 had the line inside a comment)', () => {
  G.E.schedule = () => {};
  G.createGame([{ name: 'A', bot: false }], { machines: [0], nm: 1, seed: 11 }); // classic Haunted Lighthouse
  const p = G.S.players[0]; G.S.takes = 0;
  shoot(p, 'l1'); shoot(p, 'l2'); shoot(p, 'mb');
  assert.equal(G.S.fx.mb, true, 'the multiball effect is flagged');
  assert.equal(p.mbTot, 1, 'one multiball counted');
  assert.ok(p.ach && p.ach.mb, 'the Multiball trophy is earned');
});

test('v0.63 lock steps: a lock leads to a multiball, and a Light Lock step between locks is allowed', () => {
  const m = { name: 'T', obj: [
    { id: 'a', n: 'Lock 1', lock: 1, r: ['SC'], p: 2 },
    { id: 'b', n: 'Light Lock', after: 'a', r: ['SC'], p: 1 },
    { id: 'c', n: 'Lock 2', lock: 1, after: 'b', r: ['SC'], p: 3 },
    { id: 'mb', n: 'Start', after: 'c', mb: 1, r: ['SC'], p: 5 }] };
  assert.deepEqual(G.checkMachine(m).err, []);
  const bad = { name: 'U', obj: [{ id: 'x', n: 'Lock', lock: 1, r: ['SC'], p: 2 }, { id: 'y', n: 'Mode', after: 'x', r: ['SC'], p: 2 }] };
  assert.ok(G.checkMachine(bad).err.some((e) => /doesn't lead to a multiball/.test(e)));
});
