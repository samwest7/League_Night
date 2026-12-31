// LN-151: the scripted first game on Boardwalk. Plays the script through with no screen, the way the tips lead a
// new player, and with random taps, to check the lessons land and the game always ends in one piece.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/engine/game.ts';
import { BOARDWALK, rigStart, rigFlip, rigBallStart, rookieStep, rigOn } from '../src/engine/tutorial.ts';

const E0 = { flip: G.E.flip, startBall: G.E.startBall };
function setup(seed, kb = true) {
  const q = [];
  G.E.schedule = (f) => q.push(f); G.E.render = () => {};
  G.E.flip = (p) => { rigFlip(p); return E0.flip(p); };
  G.E.startBall = () => { E0.startBall(); const p = G.cur(); if (!p.bot) rigBallStart(p); };
  G.E.botTurn = (p) => rookieStep(p);
  G.createGame([{ name: 'You', bot: false }, { name: 'Rookie', bot: true }], { mdefs: [BOARDWALK], machines: [0], nm: 1, anyTime: true, keepBonus: kb, seed });
  rigStart();
  return q;
}
// one human action by a policy; bots run from the queue
function run(q, human, log) {
  let n = 0;
  while (G.S.phase === 'play' && n++ < 4000) {
    const p = G.cur();
    if (p.bot) { const f = q.shift(); if (f) f(); else G.botStep(); continue; }
    human(p, log);
  }
  assert.ok(G.S.phase === 'over', 'the game finished');
}
const ready = (p) => G.readyObjs(p);
// the tips: draw (the Market's first card), flip, score what glows, stop where the tip says
function tipPolicy(p, log) {
  const b = p.taken, S = G.S;
  if (S.lzAsk) { log.push('save'); G.ACTIONS.lzuse(p); return; }
  if (S.takes > 0) { G.ACTIONS.takeRow(p, 0); return; }
  const r = ready(p); if (r.length) { log.push(b + ':' + r[0].id); G.ACTIONS.obj(p, r[0].id); return; }
  const flips = S.flips, w = S.warn;
  const stop = b === 0 ? flips >= 3 : b === 1 ? w >= 2 && p.done.dt : p.dsUsed && p.done.ko;
  if (stop || flips >= 12) { G.ACTIONS.end(p); return; }
  const was = S.warn; G.ACTIONS.flip(p); if (S.warn > was) log.push(b + ':w' + S.warn);
  if (S.tilted) log.push(b + ':tilt');
}

test('Boardwalk is a valid machine with five objectives and no rescue cards', () => {
  const r = G.checkMachine(BOARDWALK);
  assert.deepEqual(r.err, []);
  assert.equal(BOARDWALK.obj.length, 5);
  for (const k of ['NU', 'RL', 'LZ']) assert.ok(!BOARDWALK.deck.cards[k]);
  assert.ok(!BOARDWALK.obj.some((o) => o.needs || o.mb || o.eb || /^m\d/.test(o.id)));
});

test('following the tips: lessons in order, one Death Save, and a close win', () => {
  for (let seed = 1; seed <= 80; seed++) {
    const q = setup(seed, seed % 2 === 0); const log = []; // keep-bonus on and off
    run(q, tipPolicy, log);
    const [me, rk] = G.S.players;
    assert.deepEqual(log.slice(0, 1), ['0:tl'], 'ball 1 scores Top Lanes first: ' + log);
    assert.ok(log.includes('1:w1') && log.includes('1:w2') && log.includes('1:dt'), 'ball 2 warnings and Drop Targets: ' + log);
    assert.ok(log.includes('2:w2') && log.includes('save') && log.includes('2:ko'), 'ball 3 Death Save then Kickout: ' + log);
    assert.ok(!log.some((x) => /tilt/.test(x)), 'the player never tilts: ' + log);
    const d = me.ms - rk.ms;
    assert.ok(d >= 1 && d <= 4.5, `a close win: ${me.ms} vs ${rk.ms}`);
  }
});

test('random taps never tilt the player before ball 3, and the game always ends', () => {
  let wins = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const q = setup(seed * 7, seed % 3 !== 0); let rs = seed * 99991;
    const rnd = () => ((rs = (rs * 1103515245 + 12345) >>> 0) / 4294967296);
    const log = [];
    run(q, (p) => {
      const S = G.S;
      if (S.lzAsk) { G.ACTIONS.lzuse(p); return; }
      if (S.tiltWait) { assert.equal(p.taken, 2, 'a tilt only on ball 3'); G.ACTIONS.end(p); return; }
      if (S.takes > 0) { if (rnd() < .5) G.ACTIONS.takeRow(p, Math.floor(rnd() * S.row.length)); else G.ACTIONS.takeDeck(p); return; }
      const r = ready(p), x = rnd();
      if (r.length && x < .5) { G.ACTIONS.obj(p, r[Math.floor(rnd() * r.length)].id); return; }
      if (S.flips > 0 && (x > .8 || S.flips > 10)) { G.ACTIONS.end(p); return; }
      G.ACTIONS.flip(p); if (S.tilted) assert.equal(p.taken, 2, 'a tilt only on ball 3');
    }, log);
    if (G.S.players[0].ms > G.S.players[1].ms) wins++;
  }
  assert.ok(wins >= 100, 'most random games still end in a win: ' + wins);
});

test('skipping the tips ends the script and Rookie plays normally', () => {
  const q = setup(3); assert.ok(rigOn());
  G.S.rig.on = 0; assert.ok(!rigOn());
  run(q, tipPolicy, []);
});
