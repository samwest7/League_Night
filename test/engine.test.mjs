// The rules engine must run with no browser: this is what the game server will run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/engine/game.ts';

function playBotNight(n = 4) {
  const q = [];
  G.E.schedule = (f) => q.push(f);
  G.createGame(Array.from({ length: n }, (_, i) => ({ name: 'Bot' + i, bot: true })));
  let steps = 0;
  q.push(G.botStep);
  while (G.S.phase !== 'over' && steps < 20000) {
    if (G.S.phase === 'between') { G.startMachine(); q.push(G.botStep); steps++; continue; }
    const f = q.shift();
    if (f) f(); else q.push(G.botStep);
    steps++;
  }
  return G.S;
}

test('a 4-bot night finishes with league points handed out', () => {
  for (let i = 0; i < 25; i++) {
    const S = playBotNight(4);
    assert.equal(S.phase, 'over');
    assert.equal(S.players.reduce((a, p) => a + p.lp, 0), 48); // 7+5+3+1 on each of 3 machines
  }
});

test('2- and 3-player nights finish too', () => {
  for (const n of [2, 3]) for (let i = 0; i < 10; i++) assert.equal(playBotNight(n).phase, 'over');
});

test('engine never touches the DOM', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/engine/game.ts', import.meta.url), 'utf8');
  for (const bad of ['document.', 'window.', 'localStorage', 'setTimeout(']) assert.ok(!src.includes(bad), 'engine uses ' + bad);
});

test('the extra ball is marked used when it starts, and only then (v0.57 EB lamp)', () => {
  G.E.schedule = () => {};
  G.createGame([{ name: 'A', bot: false }, { name: 'B', bot: true }]);
  const p = G.S.players[G.S.cur];
  p.done.el = 1; p.done.eb = 1; p.ballsLeft = 2; p.taken = 2; G.startBall();
  assert.ok(!p.ebUsed, 'a regular ball is not the extra ball');
  p.taken = 3; G.startBall();
  assert.equal(p.ebUsed, 1);
  G.startMachine();
  assert.ok(G.S.players.every((q) => !q.ebUsed), 'a new machine starts with no extra ball used');
});
