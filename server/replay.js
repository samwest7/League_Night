// Rebuild a challenge game from its taps on the server: the same seed and the same taps always give the same game,
// so only the replayed score counts. Kept apart from the API so the checks can test it directly.
import * as G from '../src/engine/game.ts';
import { dailyDefs } from '../src/engine/challenges.ts';
const { seedOf } = G;
// Rebuild a phone daily from its taps. The same seed and the same taps always give the same game.
// v0.59: ed is the edition the phone played (2 = the reworked originals; anything else = the classics, older phones)
export function replayDaily(day, log, ed = 2, rv = 0) {
  const defs = dailyDefs(ed);
  return replayRun({ seed: seedOf('d' + day), mi: (seedOf('m' + day) >>> 0) % defs.length, mdefs: defs, daily: { day, official: true }, rv }, log);
}
// v0.58 refuses a Return Lane / Lazarus after a tilt or once the ball is over (the card stays in the hand). A phone still on
// v0.57 could play one there, so a refused tap in a log came from an older phone: replay it the old way (the card is used up)
// so the rest of its taps still line up. A v0.58 phone never sends one (its hand is locked), so this changes nothing for it.
function legacyRL(p, args) {
  const S = G.S, x = Array.isArray(args) ? args[0] : null;
  if (!p || !x || S.lzAsk || S.trim || S.phase !== 'play' || G.cur() !== p || S.recap) return;
  const c = x.z === 'h' ? p.hand[x.i] : x.z === 'l' ? S.lane[x.i] : null;
  if ((c === 'RL' || c === 'LZ') && S.warn > 0) G.useRL(p, { z: x.z, i: x.i });
}
// v0.61: rv is the rules version the phone played (61 = Specials on EM/SS relight and give a credit). Older phones send none:
// their games replay with the rules they were played with.
export const rulesOf = (v) => Math.max(0, Math.min(G.RULES_V, (+v) | 0));
export function replayRun(g, log) {
  if (!Array.isArray(log) || log.length > 6000) return null;
  const keep = [G.E.render, G.E.cancel, G.E.schedule];
  G.E.render = () => {}; G.E.cancel = () => {}; G.E.schedule = () => {};
  try {
    G.createGame([{ name: 'You', bot: false, color: '#e8b84a' }], { seed: g.seed, machines: [g.mi], nm: 1, balls: g.balls, mdefs: g.mdefs, daily: g.daily, rv: rulesOf(g.rv) });
    for (const a of log) {
      if (!Array.isArray(a) || typeof a[0] !== 'string') return null;
      const S = G.S;
      if (S.phase !== 'play') break;
      const p = G.cur();
      if (a[0] === '~f') { if (p && S.takes === 0 && S.flips === 0 && !S.drained && !S.recap && G.canFlip()) G.E.flip(p); }
      else if (a[0] === '~e') { if (p && S.tiltWait && !S.trim) G.endBall(p); }
      else if (!G.applyAction(a[0] === 'recapok' ? S.players[S.recapP] : p, a[0], Array.isArray(a[1]) ? a[1] : []) && a[0] === 'rl') legacyRL(p, a[1]);
      G.S.fx = null;
    }
    return G.S.phase === 'over' ? Math.round(G.S.players[0].ms * 4) / 4 : null // flips score quarters of a unit;
  } catch (e) { return null; } finally { [G.E.render, G.E.cancel, G.E.schedule] = keep; }
}
