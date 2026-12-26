// Rules checks that run before every update (see checks/README.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/engine/game.ts';
import { TOUR_MACHINES } from '../src/engine/tour.ts';
import { replayDaily, replayRun } from '../server/replay.js';
import { DAILY_DEFS, WEEK_DEFS, ONLINE_DEFS } from '../src/engine/challenges.ts';
import { ED2 } from '../src/engine/originals2.ts';

const DEFS = G.M.concat(TOUR_MACHINES);

// machine design guide rule "max 5 shots per objective": five fit a half tile beside its tags at 360px; six would not
test('no objective has more than 5 shots (design guide: max 5 shots per objective)', () => {
  for (const m of G.M.concat(TOUR_MACHINES, ED2)) for (const o of m.obj) assert.ok(o.r.length <= 5, `${m.name}: ${o.n} has ${o.r.length} shots; the machine design guide rule is max 5 shots per objective`);
});

test('every tour machine has a 52-card deck that holds every shot its objectives need', () => {
  for (const m of TOUR_MACHINES) {
    const cards = m.deck.cards; const total = Object.values(cards).reduce((a, n) => a + n, 0);
    assert.equal(total, 52, m.name + ' deck size');
    for (const o of m.obj) for (const c of o.r) assert.ok(cards[c] > 0, `${m.name}: ${o.n} needs ${c}, which isn't in the deck`);
  }
});

// a random player who taps anything legal, logging the taps the way the phone does
function randomRun(cfg, seed) {
  G.createGame([{ name: 'You', bot: false, color: '#fff' }], { seed: cfg.seed, machines: [cfg.mi], nm: 1, balls: cfg.balls, mdefs: cfg.mdefs, daily: cfg.daily, rv: cfg.rv });
  const log = []; let rs = seed;
  const r = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
  for (let i = 0; i < 5000 && G.S.phase === 'play'; i++) {
    const S = G.S, p = G.cur(); let a;
    if (S.lzAsk) a = [r() < 0.5 ? 'lzuse' : 'lzno'];
    else if (S.trim > 0) a = ['disc', [[{ z: 'h', i: Math.floor(r() * p.hand.length) }]]];
    else if (S.takes > 0) a = r() < 0.5 && S.row.length ? ['takeRow', [Math.floor(r() * S.row.length)]] : ['takeDeck'];
    else { const rd = G.readyObjs(p); if (rd.length && r() < 0.8) a = ['obj', [rd[Math.floor(r() * rd.length)].id, r() < 0.3 ? 'bank' : null]]; else if (S.drained || S.tiltWait) a = ['end']; else a = r() < 0.75 ? ['flip'] : ['drain']; }
    if (r() < 0.08 && p.hand.some((c) => c === 'RL' || c === 'LZ')) a = ['rl', [{ z: 'h', i: p.hand.findIndex((c) => c === 'RL' || c === 'LZ') }]]; // v0.58: sometimes at the wrong moment (refused, not logged)
    if (G.applyAction(p, a[0], a[1] || []) || a[0] !== 'rl') log.push(a); G.S.fx = null;
  }
  return { score: G.S.phase === 'over' ? G.S.players[0].ms : null, log: JSON.parse(JSON.stringify(log)) };
}

test('daily challenges replay to the same score on the server', () => {
  for (let g = 0; g < 40; g++) {
    const day = '2026-12-' + String(1 + (g % 28)).padStart(2, '0');
    const cfg = { seed: G.seedOf('d' + day), mi: (G.seedOf('m' + day) >>> 0) % DAILY_DEFS.length, mdefs: DAILY_DEFS, daily: { day, official: true } };
    const run = randomRun(cfg, g * 7919 + 1);
    assert.notEqual(run.score, null);
    assert.equal(replayDaily(day, run.log, 2), run.score);
  }
});

// v0.59: online, the daily and the weekly play the reworked originals; a phone that played the classics (older version, or a
// classic daily saved before the update) sends no edition and is replayed on the classics
test('the daily, weekly and online tables use the reworked originals in the classics\' order', () => {
  assert.deepEqual(DAILY_DEFS.map((d) => d.name), G.M.map((m) => m.name));
  assert.deepEqual(ONLINE_DEFS.map((d) => d.key), ED2.map((d) => d.key));
  assert.deepEqual(WEEK_DEFS.slice(0, 4).map((d) => d.board), ['Haunted Lighthouse II', 'Kraken Cruise II', 'Disco Inferno II', 'Space Cowboy II']);
  assert.equal(WEEK_DEFS.length, G.M.length + TOUR_MACHINES.length);
  for (let g = 0; g < 4; g++) { // each plays as its II edition and posts to its II board
    G.createGame([{ name: 'You', bot: false }], { seed: 5 + g, machines: [g], nm: 1, mdefs: DAILY_DEFS });
    assert.equal(G.S.cm.ed, 2); assert.equal(G.S.cm.board, ED2[g].board);
  }
});

test('a classic daily (no edition from the phone) still replays on the classics', () => {
  for (let g = 0; g < 12; g++) {
    const day = '2026-11-' + String(1 + (g % 28)).padStart(2, '0');
    const cfg = { seed: G.seedOf('d' + day), mi: (G.seedOf('m' + day) >>> 0) % G.M.length, daily: { day, official: true } };
    const run = randomRun(cfg, g * 6151 + 11);
    assert.equal(replayDaily(day, run.log, 1), run.score);
  }
});

test('one-ball weekly challenges replay to the same score on every machine', () => {
  // v0.61: a phone sends its rules version (rv); an older phone sends none and is replayed with the old Special rules
  for (const rv of [0, G.RULES_V]) for (const L of [WEEK_DEFS, DEFS]) for (let g = 0; g < L.length * 2; g++) {
    const cfg = { seed: G.seedOf('w' + g), mdefs: L, mi: g % L.length, balls: 1, daily: { day: 'w', kind: 'week', official: true }, rv };
    const run = randomRun(cfg, g * 104729 + 7);
    assert.equal(replayRun(cfg, run.log), run.score, L[cfg.mi].board || L[cfg.mi].name);
  }
});

test('Open Doors tries replay to the same score on every machine in the pool', async () => {
  const { odPool, odSeed } = await import('../src/engine/opendoors.ts');
  const pool = odPool();
  for (const rv of [0, G.RULES_V]) for (let g = 0; g < pool.length * 2; g++) {
    const cfg = { seed: odSeed('salt' + g, pool[g % pool.length].key, 1 + (g % 2)), mdefs: [pool[g % pool.length]], mi: 0, daily: { day: '2027-01-07', kind: 'od', official: true }, rv };
    const run = randomRun(cfg, g * 7307 + 3);
    assert.notEqual(run.score, null, pool[g % pool.length].name);
    assert.equal(replayRun(cfg, run.log), run.score, pool[g % pool.length].name);
  }
});

function readyFor(mdefs, mi, id) {
  G.E.schedule = () => {};
  G.createGame([{ name: 'You', bot: false, color: '#fff' }, { name: 'B', bot: true }], { seed: 5, mdefs, machines: [mi], nm: 1 });
  const p = G.cur(), o = G.S.cm.obj.find((x) => x.id === id);
  for (const n of o.needs || []) p.done[n] = 1;
  p.mbCount = 1; G.S.anyTime = true;
  p.hand = o.r.slice(); G.S.flips = 1; G.S.warn = 1; G.S.takes = 0;
  return { p, o };
}

test('a wizard mode clears warnings and gives 3 cards, like a multiball', () => {
  const { p, o } = readyFor(G.M, 0, 'wz');
  assert.equal(G.E.complete(p, o), true);
  assert.equal(G.S.warn, 0);
  assert.equal(p.hand.length, 3);
});

test('a Special on an electromechanical machine scores, with no cards and no wizard', () => {
  const mi = TOUR_MACHINES.findIndex((m) => m.era === 'em');
  const { p, o } = readyFor(TOUR_MACHINES, mi, 'wz');
  const before = p.ms;
  assert.equal(G.E.complete(p, o), true);
  assert.ok(p.ms > before);
  assert.equal(p.hand.length, 0);
  assert.equal(G.S.warn, 1);
});

test('a Special marked spc on a solid-state machine scores like a Special, not a wizard', () => {
  const mi = TOUR_MACHINES.findIndex((m) => m.era === 'ss' && m.obj.some((o) => o.id === 'wz'));
  const defs = TOUR_MACHINES.map((m, i) => (i === mi ? { ...m, obj: m.obj.map((o) => (o.id === 'wz' ? { ...o, spc: 1 } : o)) } : m));
  const { p, o } = readyFor(defs, mi, 'wz');
  assert.equal(G.E.complete(p, o), true);
  assert.equal(p.hand.length, 0);
  assert.equal(G.S.warn, 1);
  assert.equal(G.S.fx.spc, true);
  assert.equal(G.S.fx.wz, false);
});

// v0.61 (Sam): Specials on every EM and SS machine. Lit when its modes are done; collecting scores, gives +1 credit, then relights:
// only the objectives it needs un-tick (other modes never reset); no multiball, no jackpots, no cards
test('a Special lights when its objectives are done, scores and flags +1 credit, then relights (only its own objectives reset)', () => {
  const mi = TOUR_MACHINES.findIndex((m) => m.key === 'steps');
  const { p, o } = readyFor(TOUR_MACHINES, mi, 'wz');
  assert.equal(G.isSpecial(o), true);
  delete p.done.m2; assert.equal(G.avail(p, o), false, 'not lit while City Market is not done');
  p.done.m2 = 1; assert.equal(G.avail(p, o), true, 'lit when Fort Howe Lookout, Double Bonus and City Market are done');
  p.done.s1 = p.done.s2 = p.done.s3 = 1; p.done.el = 1; p.done.r2 = 1; // other progress: never reset by the Special
  const before = p.ms, hand0 = p.hand.length;
  assert.equal(G.E.complete(p, o), true);
  assert.equal(p.ms - before, o.p, 'scores its points');
  assert.equal(p.hand.length, hand0 - o.r.length, 'no free cards'); assert.equal(G.S.warn, 1, 'warnings stay');
  assert.ok(!(p.mbLeft > 0), 'no multiball');
  assert.equal(G.S.fx.spc, true); assert.equal(G.S.fx.wz, false); assert.equal(G.S.fx.cr, 1, '+1 credit');
  assert.equal(p.spcN, 1);
  assert.ok(p.ach && p.ach.spc, 'earns the Special collectible (the Special trophy)');
  assert.ok(!Object.keys(p.ach).some((k) => /^wz:/.test(k)) && !p.wzTot, 'never the wizard one');
  for (const x of o.needs) assert.ok(!p.done[x] && !G.needDone(p, x), x + ' un-ticks');
  assert.ok(p.done.s1 && p.done.s2 && p.done.s3 && p.done.el && p.done.r2, 'other objectives keep their progress');
  assert.equal(G.avail(p, o), false, 'unlit again until its objectives are done again');
  for (const x of o.needs) p.done[x] = 1;
  assert.equal(G.avail(p, o), true, 'relit: it can be earned again');
  p.hand = o.r.slice(); assert.equal(G.E.complete(p, o), true); assert.equal(p.spcN, 2);
});

test('the Special trophy: its own trophy from the spc collectible; Wizard stays for wizard modes', async () => {
  const { TROPHIES, LOCAL_FROM } = await import('../src/engine/trophies.ts');
  const sp = TROPHIES.find((t) => t.k === 'special'), wz = TROPHIES.find((t) => t.k === 'wizard');
  assert.ok(sp && /Special/.test(sp.n) && !/wizard/i.test(sp.n + sp.d)); assert.equal(sp.tier, wz.tier);
  assert.equal(LOCAL_FROM.special({ spc: 1 }), true); assert.equal(LOCAL_FROM.wizard({ spc: 1 }), false);
  assert.ok(G.COLLECTIBLES.some((c) => c.k === 'spc'), 'the server accepts the spc key');
});

test('Specials on every EM and SS machine with a finale; DMD and modern keep their wizards; an old phone keeps the old rules', () => {
  const sp = [];
  TOUR_MACHINES.forEach((m, mi) => {
    const wz = m.obj.find((o) => o.needs && !o.mini); if (!wz) return;
    const { p, o } = readyFor(TOUR_MACHINES, mi, wz.id);
    if (m.era === 'em' || m.era === 'ss') {
      sp.push(m.name); assert.equal(G.isSpecial(o), true, m.name);
      assert.equal(G.E.complete(p, o), true, m.name); assert.equal(G.S.fx.cr, 1, m.name);
    } else assert.equal(G.isSpecial(o), false, m.name);
  });
  assert.deepEqual(sp.sort(), ['Chalk It Up', 'Covered Bridge', 'Harbour Ferry', 'Hub City Rail', 'Uptown Steps']);
  // rules version 0 (a phone before v0.61, replayed on the server): Chalk It Up's finale is still a wizard; an EM Special resets every mode, no credit
  const ci = TOUR_MACHINES.findIndex((m) => m.key === 'chalkitup');
  G.createGame([{ name: 'You', bot: false }], { seed: 5, mdefs: TOUR_MACHINES, machines: [ci], nm: 1, rv: 0 });
  assert.equal(G.isSpecial(G.objById('wz')), false);
  const si = TOUR_MACHINES.findIndex((m) => m.key === 'steps');
  G.createGame([{ name: 'You', bot: false }], { seed: 5, mdefs: TOUR_MACHINES, machines: [si], nm: 1, rv: 0 });
  const p = G.cur(), o = G.objById('wz'); for (const n of o.needs) p.done[n] = 1; p.done.r2 = 1; p.done.s1 = 1;
  p.hand = o.r.slice(); G.S.flips = 1; G.S.takes = 0;
  assert.equal(G.E.complete(p, o), true); assert.equal(G.S.fx.cr, 0); assert.ok(!p.done.s1, 'old rules: every mode resets');
});

test('a mini-wizard plays like a wizard but keeps the other modes done', () => {
  const mi = TOUR_MACHINES.findIndex((m) => m.era !== 'em' && m.obj.some((o) => o.id === 'wz'));
  const defs = TOUR_MACHINES.map((m, i) => (i === mi ? { ...m, obj: m.obj.map((o) => (o.id === 'wz' ? { ...o, mini: 1 } : o)) } : m));
  const { p, o } = readyFor(defs, mi, 'wz');
  const doneBefore = Object.keys(p.done).length;
  assert.equal(G.E.complete(p, o), true);
  assert.equal(p.hand.length, 3);
  assert.ok(Object.keys(p.done).length >= doneBefore, 'modes were reset');
  assert.ok(!p.round, 'a mini-wizard started a new round');
});

test('match: about 1 in 10 for every seat, every number equally likely, bots never, the same draw every time for the same game', () => {
  const N = 6000, hit = [0, 0, 0, 0], nums = new Array(10).fill(0);
  for (let s = 0; s < N; s++) {
    G.createGame([0, 1, 2, 3].map((i) => ({ name: 'P' + i, bot: false })), { seed: s * 7919 + 13, nm: 5 });
    G.S.mi = s % 5; G.endMachine();
    G.S.match.p.forEach((x, i) => { if (x.hit) hit[i]++; }); nums[G.S.match.n]++;
  }
  for (const h of hit) assert.ok(h / N > 0.08 && h / N < 0.12, `a seat matched ${(100 * h / N).toFixed(1)}% of the time`);
  for (const n of nums) assert.ok(n / N > 0.08 && n / N < 0.12, 'match numbers are uneven');
  let botHit = 0;
  for (let s = 0; s < 2000; s++) { G.createGame([{ name: 'You', bot: false }, { name: 'Ace', bot: true }], { seed: s, nm: 1 }); G.S.mi = 0; G.endMachine(); if (G.S.match.p[1].hit) botHit++; }
  assert.equal(botHit, 0, 'a bot matched');
  G.createGame([{ name: 'A', bot: false }, { name: 'B', bot: false }], { seed: 42, nm: 1 }); G.S.mi = 0; G.endMachine(); const a = JSON.stringify(G.S.match);
  G.createGame([{ name: 'A', bot: false }, { name: 'B', bot: false }], { seed: 42, nm: 1 }); G.S.mi = 0; G.endMachine();
  assert.equal(JSON.stringify(G.S.match), a, 'the same game drew a different match');
});

test('bonus collect banks the ball bonus (with its multiplier) now, safe from a tilt, and empties the pot', () => {
  const mi = TOUR_MACHINES.findIndex((m) => m.key === 'chalkitup');
  const { p, o } = readyFor(TOUR_MACHINES, mi, 'cp');
  assert.ok(o.collect, 'Corner Pocket Collect is a bonus collect');
  G.S.lane = ['LO', 'RO']; G.S.laneV = [2, 3]; G.S.kept = 1; G.S.mult = 2;
  const before = p.ms;
  assert.equal(G.E.complete(p, o), true);
  assert.equal(p.ms - before, G.S.lastGain + 12, 'objective points plus (2+3+1) x2 bonus');
  assert.equal(G.S.pot, 0, 'the pot is empty after the collect');
  assert.equal(G.S.lane.length, 2, 'the inlane cards stay');
  G.E.tilt(p);
  assert.ok(p.ms >= before + 12, 'a tilt after the collect keeps the collected bonus');
});

test('bonus max caps the ball bonus: flips past it still score their quarter now, and a collect:1 empties it so it can build again', () => {
  const mi = TOUR_MACHINES.findIndex((m) => m.key === 'chalkitup');
  const { p, o } = readyFor(TOUR_MACHINES, mi, 'cp');
  const max = G.S.cm.bmax;
  assert.ok(max > 0, 'Chalk It Up has a bonus max');
  G.S.lane = []; G.S.laneV = []; G.S.kept = max - 1; G.S.mult = 1; G.S.warn = 0;
  G.S.deck = ['LO', 'LO', 'LO']; // three safe flips
  const ms0 = p.ms;
  for (let i = 0; i < 3; i++) G.E.flip(p);
  assert.ok(Math.abs(G.S.pot - max) < 1e-9, `the bonus stops at its max (${G.S.pot} vs ${max})`);
  assert.equal(G.S.atMax, 1, 'the bonus shows MAX');
  assert.ok(G.S.wasted > 0, 'bonus past the max is wasted');
  assert.ok(p.ms > ms0, 'each flip still scores its quarter now');
  p.hand = o.r.slice(); G.S.warn = 0;
  const before = p.ms;
  assert.equal(G.E.complete(p, o), true);
  assert.ok(p.ms - before >= max, 'the collect banks the full max');
  assert.equal(G.S.pot, 0, 'collect:1 empties the bonus');
  assert.equal(G.S.atMax, 0, 'no longer at max');
});

test('machines without a bonus max keep an uncapped bonus', () => {
  const mi = TOUR_MACHINES.findIndex((m) => m.key === 'fundyfin');
  G.E.schedule = () => {};
  G.createGame([{ name: 'You', bot: false }, { name: 'B', bot: true }], { seed: 5, mdefs: TOUR_MACHINES, machines: [mi], nm: 1 });
  assert.ok(!G.S.cm.bmax, 'modern machines are uncapped');
  G.S.kept = 500; G.S.lane = ['LO']; G.S.laneV = [3];
  G.E.flip(G.cur());
  assert.ok(G.S.pot >= 503, 'the bonus keeps growing');
});
