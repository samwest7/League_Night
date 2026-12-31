// LN-151 / LN-152: the scripted first game. A new player plays Boardwalk, a small 1960s practice table, against one
// bot (Rookie) for three balls, one lesson a ball: ball 1 flip, score and end ball; ball 2 drawing and warnings;
// ball 3 a Death Save, then a close win. Design: https://claude.ai/artifact/1d4uxv6jKFgQTZNAGmwber
// Everything here is rules-only (no screen), so the test can play the script through. The screens wire it in
// src/ui/table/tutorial.js. The script state lives in S.rig, so it survives a reload with the saved game.
import { S, E, WARN, alloc, avail, objById, sortHand, drain, endBall, useLazarus, botStep } from './game.ts';

// The practice table. No Nudge, Return Lane or Lazarus in the deck, no multiball, Special or extra ball.
// Objective ids stay clear of m1..m9 so no mode bonus is added.
export const BOARDWALK: any = {
  key: 'boardwalk', name: 'Boardwalk', era: 'em', year: 1964, city: 'hfx', bmax: 8, col: '#e9a54b', tut: 1,
  blurb: 'A simple 1960s practice table on the Halifax waterfront. Five objectives and nothing else to learn.',
  deck: { cards: { TL: 9, ST: 10, SC: 9, PB: 8, SP: 7, DT: 9 }, warn: { PB: 1, SP: 1, DT: 1 } },
  obj: [
    { id: 'tl', n: 'Top Lanes', r: ['TL', 'TL'], p: 3 },
    { id: 'dt', n: 'Drop Targets', r: ['DT', 'DT', 'DT'], p: 3 },
    { id: 'bp', n: 'Bumpers', r: ['PB', 'PB'], p: 2, rep: 1 },
    { id: 'sp', n: 'Spinner', r: ['SP', 'SP', 'ST'], p: 5 },
    { id: 'ko', n: 'Kickout', r: ['SC', 'ST', 'TL'], p: 4 }
  ]
};
export const TUT_BOT = 'Rookie';
export const TUT_LESSONS = ['flip, score, end ball', 'drawing and warnings', 'the Death Save'];
const SAFE = ['ST', 'SC', 'TL'];
const KINDS = () => Object.keys(S.cm && S.cm.deck ? S.cm.deck.cards : BOARDWALK.deck.cards);

export const rigOn = () => !!(S && S.rig && S.rig.on && S.cm && S.cm.tut);
// Turn the script on for a game just made with BOARDWALK as its only machine and [human, Rookie] as its players.
export function rigStart() {
  S.rig = { on: 1, fin: 0, rk: null }; S.noBank = 1; S.anyTime = true;
  const p = S.players[0]; if (p && !p.bot && S.cur === 0) rigBallStart(p);
}

// ---- deck helpers. Cards move between the deck, the discard pile, hands and the Market; none are made up
// unless a kind has run out everywhere (then one extra copy is added, which nobody can see).
function takeOut(c: string) {
  for (let i = S.deck.length - 1; i >= 0; i--) if (S.deck[i] === c) { S.deck.splice(i, 1); return true; }
  for (let i = S.disc.length - 1; i >= 0; i--) if (S.disc[i] === c) { S.disc.splice(i, 1); return true; }
  return false;
}
function toTop(c: string) { takeOut(c); S.deck.push(c); }
function setHand(p: any, cards: string[]) {
  S.deck.unshift(...p.hand); p.hand = [];
  for (const c of cards) { takeOut(c); p.hand.push(c); }
  sortHand(p);
}
function setRow(cards: string[]) {
  S.deck.unshift(...S.row); S.row = [];
  for (const c of cards) { takeOut(c); S.row.push(c); }
}

// ---- what a flipped card would do
const readyIds = (p: any) => new Set(S.cm.obj.filter((o: any) => avail(p, o) && alloc(p, o).ok).map((o: any) => o.id));
function newReady(p: any, c: string) {
  const before = readyIds(p); S.lane.push(c); S.laneV.push(0);
  const after = readyIds(p); S.lane.pop(); S.laneV.pop();
  return [...after].filter((id) => !before.has(id));
}
// fewest shots still missing for an objective, with card c added to the inlane
function missing(p: any, o: any, c?: string) {
  const have = p.hand.concat(S.lane, c ? [c] : []);
  let n = 0; for (const t of o.r) { const i = have.indexOf(t); if (i >= 0) have.splice(i, 1); else n++; }
  return n;
}

// The card the human's next flip should be, by the ball's lesson:
//   ball 1: the first flip completes Top Lanes, then safe cards
//   ball 2: two red ! cards (the first one readies Drop Targets), then safe cards
//   ball 3: red ! cards until Tilt incoming (the Death Save), then the card that readies Kickout, then safe cards
// Before ball 3 the human can never tilt, and nothing they haven't been taught gets ready by surprise.
export function rigPick(p: any) {
  const b = Math.min(2, p.taken || 0), w = S.warn || 0, kinds = KINDS();
  const ok = (c: string, allow3?: boolean) => (WARN[c] || 0) + w < 3 || allow3;
  const quiet = (c: string) => newReady(p, c).length === 0;
  const safe = () => SAFE.find((c) => !WARN[c] && quiet(c)) || kinds.find((c) => !WARN[c] && quiet(c)) || SAFE.find((c) => !WARN[c]) || 'ST';
  const warnCard = (want?: string, allow3?: boolean) => {
    const ws = kinds.filter((c) => WARN[c] && ok(c, allow3));
    if (want) { const c = ws.find((x) => newReady(p, x).includes(want)); if (c) return c; }
    return ws.find((c) => c === 'DT' && quiet(c)) || ws.find(quiet) || ws[0] || safe();
  };
  const finisher = (want: string) => {
    const cs = kinds.filter((c) => ok(c));
    const hit = cs.find((c) => newReady(p, c).includes(want)) || cs.find((c) => newReady(p, c).length);
    if (hit) return hit;
    const o = objById(want); // nothing completes it in one card: one step closer, if that stays quiet
    if (o && avail(p, o)) { const m = missing(p, o); const c = cs.find((x) => !WARN[x] && missing(p, o, x) < m && quiet(x)); if (c) return c; }
    return null;
  };
  if (b === 0) return !p.done.tl ? (finisher('tl') || safe()) : safe();
  if (b === 1) return w < 2 ? warnCard(!p.done.dt ? 'dt' : undefined) : safe();
  if (!p.dsUsed) return warnCard(undefined, true);
  if (!S.rig.fin) { const c = finisher('ko'); if (c) { if (newReady(p, c).length) S.rig.fin = 1; return c; } }
  return safe();
}
export function rigFlip(p: any) { if (!rigOn() || p.bot || S.drained || !(S.deck.length || S.disc.length)) return; toTop(rigPick(p)); }

// The human's ball starts: the dealt hand (ball 1), and the Market and blind draws for balls 2 and 3.
export function rigBallStart(p: any) {
  if (!rigOn() || p.bot) return; const b = p.taken || 0; S.rig.fin = 0;
  if (b === 0) { setHand(p, ['TL', 'DT', 'DT', 'PB', 'SP', 'ST']); S.takes = 0; }
  else if (b === 1) { setRow(['DT', 'ST', 'SC', 'TL', 'ST']); toTop('DT'); }
  else if (b === 2) { setRow(['SC', 'ST', 'SC', 'ST', 'SC']); for (const c of ['ST', 'SC', 'ST', 'SC', 'SC', 'SC']) toTop(c); } // the Market refills from the deck top too
}

// ---- Rookie's turns: a short fixed plan each ball, sized to the human's score so the game stays close.
// Ball 1: one flip and Drop Targets. Ball 2: a big ball that takes the lead by about 2K. Ball 3: chases and tilts,
// ending about 2K behind. Each step is one action, so the table shows Rookie's turn passing at bot speed.
function pickSet(opts: [string, number][], fits: (v: number) => number) {
  let best: any = { ids: [], v: 0, s: fits(0) };
  for (let m = 1; m < 1 << opts.length; m++) {
    const ids = opts.filter((_, i) => m & (1 << i)).map((x) => x[0]), v = opts.filter((_, i) => m & (1 << i)).reduce((a, x) => a + x[1], 0);
    const s = fits(v); if (s < best.s) best = { ids, v, s };
  }
  return best;
}
const flipsWorth = (f: number) => { let v = 0; for (let i = 1; i <= f; i++) v += Math.ceil(i / 3); return v; }; // a flip's value, now and bonus together
const CARDS: any = { tl: ['TL', 'TL'], dt: ['DT', 'DT', 'DT'], bp: ['PB', 'PB'], sp: ['SP', 'SP', 'ST'], ko: ['SC', 'ST', 'TL'] };
function rookiePlan(p: any) {
  const me = S.players.find((q: any) => !q.bot), b = p.taken || 0, steps: any[] = [];
  let hand: string[] = [];
  if (b === 0) { hand = ['DT', 'DT', 'DT', 'PB', 'SP', 'ST']; steps.push(['obj', 'dt'], ['flip', 'SC'], ['end']); }
  else if (b === 1) {
    // lead by about 2K: Spinner and Bumpers, plus 1 to 4 safe flips
    const goal = me.ms + 2 - p.ms; let best: any = null;
    for (const set of [[], ['bp'], ['sp'], ['sp', 'bp']]) for (let f = 1; f <= 4; f++) {
      const v = set.reduce((a, id) => a + objById(id).p, 0) + flipsWorth(f); const s = Math.abs(v - goal);
      if (!best || s < best.s - 1e-9) best = { set, f, s };
    }
    for (const id of best.set) { hand.push(...CARDS[id]); steps.push(['obj', id]); }
    for (let i = 0; i < best.f; i++) steps.push(['flip', SAFE[i % 3]]);
    steps.push(['end']);
  } else {
    // a comeback try that tilts: score what keeps Rookie about 1.5K or more behind, then three red ! cards
    p.dsUsed = true; const room = me.ms - p.ms - 0.75 - 1.5;
    const opts: [string, number][] = (['tl', 'ko', 'bp'] as string[]).filter((id) => avail(p, objById(id))).map((id) => [id, objById(id).p]);
    const best = pickSet(opts, (v) => v > room + 1e-9 ? 1e9 + v : room - v);
    for (const id of best.ids) { hand.push(...CARDS[id]); steps.push(['obj', id]); }
    steps.push(['flip', 'PB'], ['flip', 'SP'], ['flip', 'DT'], ['end']);
  }
  while (hand.length < 6) hand.push(['TL', 'SC', 'ST'][hand.length % 3]);
  setHand(p, hand.slice(0, 8)); S.takes = 0;
  return { b, steps, i: 0 };
}
// Called by botStep (E.botTurn) while the script is on. Returns true when it played Rookie's step.
export function rookieStep(p: any) {
  if (!rigOn() || !p.bot) return false;
  const rig = S.rig; if (!rig.rk || rig.rk.b !== (p.taken || 0) || rig.rk.pi !== S.cur) { rig.rk = rookiePlan(p); rig.rk.pi = S.cur; }
  const again = (ms?: number) => { E.render(); E.schedule(botStep, ms || 700); };
  if (S.lzAsk) { useLazarus(p, S.lzAsk.c, S.lzAsk.w); again(); return true; }
  const st = rig.rk.steps[rig.rk.i++];
  if (!st || st[0] === 'end' || S.tilted && st[0] !== 'end') { rig.rk.i = rig.rk.steps.length; if (!S.drained) drain(p); endBall(p); E.render(); return true; }
  if (st[0] === 'obj') { const o = objById(st[1]); if (o && avail(p, o) && alloc(p, o).ok) E.complete(p, o); again(); return true; }
  if (st[0] === 'flip') { if (!S.drained) { toTop(st[1]); E.flip(p); } again(800); return true; }
  again(); return true;
}
