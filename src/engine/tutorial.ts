// LN-151 / LN-152: the scripted first game. A new player plays Boardwalk, a small 1960s practice table, against one
// bot (Rookie) for three balls. v0.71 (Sam, Jan 1: the coached first game): the coach walks five steps, Flip, Match
// and Warnings on ball 1, Refill on ball 2 and the Death Save on ball 3. The deck is steered toward useful cards but
// never blocks an objective, and once you hold 2 warnings the deck is the real one, so pushing on is a real risk.
// Mocks: https://claude.ai/artifact/FbSWpDPGpTTb33tmGhY7mH (older design: https://claude.ai/artifact/1d4uxv6jKFgQTZNAGmwber)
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
export const TUT_LESSONS = ['flip, match, warnings', 'refill your hand', 'the Death Save'];
export const TUT_STEPS = ['Flip cards', 'Match the shots', 'Watch the warnings', 'Refill your hand', 'Death Save'];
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

// The card the human's next flip should be, or null for the real top card:
//   ball 1: the first flip completes Top Lanes, then two cards that help an objective, then red ! cards that help
//           one, until 2 warnings. From 2 warnings on, the real deck: ending the ball or pushing on is a real choice.
//   ball 2: useful cards, every other one a red ! card, until 2 warnings, then the real deck
//   ball 3: red ! cards until Tilt incoming (the Death Save), then the card that readies an objective, then useful cards
// Before 2 warnings the steered card can never be a 3rd warning.
export function rigPick(p: any): string | null {
  const b = Math.min(2, p.taken || 0), w = S.warn || 0, f = S.flips || 0, kinds = KINDS();
  const ok = (c: string, allow3?: boolean) => (WARN[c] || 0) + w < 3 || allow3;
  const quiet = (c: string) => newReady(p, c).length === 0;
  const open = () => S.cm.obj.filter((o: any) => avail(p, o) && !alloc(p, o).ok);
  const closer = (c: string) => open().some((o: any) => missing(p, o, c) < missing(p, o));
  // a card that readies an objective, else one that brings one closer, else any of that kind. Kickout is kept for
  // ball 3, so the last ball has something to finish after the Death Save.
  const keep = (c: string) => b === 2 || !newReady(p, c).includes('ko');
  const helpful = (warn: boolean) => {
    const cs = kinds.filter((c) => !!WARN[c] === warn && ok(c) && keep(c));
    return cs.find((c) => newReady(p, c).length) || cs.find(closer) || cs[0] || null;
  };
  // ball 1's build-up flips: bonus and progress, with nothing new ready yet
  const buildUp = () => kinds.find((c) => !WARN[c] && quiet(c) && closer(c)) || kinds.find((c) => !WARN[c] && quiet(c)) || helpful(false);
  const warnCard = (allow3?: boolean) => {
    const ws = kinds.filter((c) => WARN[c] && ok(c, allow3));
    return ws.find(quiet) || ws[0] || helpful(false);
  };
  const finisher = (want: string) => {
    const cs = kinds.filter((c) => ok(c));
    const hit = cs.find((c) => newReady(p, c).includes(want));
    if (hit) return hit;
    const o = objById(want); // nothing completes it in one card: one step closer
    if (o && avail(p, o)) { const m = missing(p, o); const c = cs.find((x) => !WARN[x] && missing(p, o, x) < m); if (c) return c; }
    return null;
  };
  if (b === 0) {
    if (f === 0 && !p.done.tl) return finisher('tl') || helpful(false);
    if (w >= 2) return null;
    return f < 3 ? buildUp() : helpful(true) || helpful(false);
  }
  if (b === 1) return w >= 2 ? null : f % 2 ? helpful(true) || helpful(false) : helpful(false);
  if (!p.dsUsed) return warnCard(true);
  if (!S.rig.fin) {
    for (const id of ['ko', 'sp', 'tl', 'dt', 'bp']) {
      const o = objById(id); if (!o || !avail(p, o) || alloc(p, o).ok) continue;
      const c = finisher(id); if (c) { if (newReady(p, c).length) S.rig.fin = 1; return c; }
    }
  }
  return w >= 2 ? null : helpful(false);
}
export function rigFlip(p: any) { if (!rigOn() || p.bot || S.drained || !(S.deck.length || S.disc.length)) return; const c = rigPick(p); if (c) toTop(c); }

// The human's ball starts: the dealt hand (ball 1), and the Market and blind draws for balls 2 and 3.
export function rigBallStart(p: any) {
  if (!rigOn() || p.bot) return; const b = p.taken || 0; S.rig.fin = 0;
  if (b === 0) { setHand(p, ['TL', 'DT', 'DT', 'PB', 'SP', 'ST']); S.takes = 0; }
  else if (b === 1) { setRow(['SP', 'DT', 'TL', 'SC', 'ST']); }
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
  if (b < 2) {
    // ball 1: finish about 2.5K behind the player; ball 2: lead by about 2K. Any objectives Rookie still has open
    // (at most 8 cards in hand), plus 1 to 8 safe flips. v0.71: the player can score a lot more on ball 1 now, so
    // Rookie is no longer a fixed plan.
    const goal = b === 0 ? Math.max(2, me.ms - 2.5) : me.ms + 2 - p.ms; let best: any = null;
    const ids = (['dt', 'sp', 'bp', 'tl', 'ko'] as string[]).filter((id) => avail(p, objById(id)));
    for (let m = 0; m < 1 << ids.length; m++) {
      const set = ids.filter((_, i) => m & (1 << i)); if (set.reduce((a, id) => a + CARDS[id].length, 0) > 8) continue;
      for (let f = 1; f <= 8; f++) {
        const v = set.reduce((a, id) => a + objById(id).p, 0) + flipsWorth(f); const s = Math.abs(v - goal) + set.length * 0.01;
        if (!best || s < best.s - 1e-9) best = { set, f, s };
      }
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
    // still well behind (the player pushed on and scored big): bank a few safe flips instead of tilting
    const gap = room - best.v; let f = 0;
    while (f < 8 && flipsWorth(f + 1) <= gap + 0.5) f++;
    if (f >= 2) { for (let i = 0; i < f; i++) steps.push(['flip', SAFE[i % 3]]); steps.push(['end']); }
    else steps.push(['flip', 'PB'], ['flip', 'SP'], ['flip', 'DT'], ['end']);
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
