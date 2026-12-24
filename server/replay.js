// Rebuild a challenge game from its taps on the server: the same seed and the same taps always give the same game,
// so only the replayed score counts. Kept apart from the API so the checks can test it directly.
import * as G from '../src/engine/game.ts';
const { seedOf, M } = G;
// Rebuild a phone daily from its taps. The same seed and the same taps always give the same game.
export function replayDaily(day, log) {
  return replayRun({ seed: seedOf('d' + day), mi: (seedOf('m' + day) >>> 0) % M.length, daily: { day, official: true } }, log);
}
export function replayRun(g, log) {
  if (!Array.isArray(log) || log.length > 6000) return null;
  const keep = [G.E.render, G.E.cancel, G.E.schedule];
  G.E.render = () => {}; G.E.cancel = () => {}; G.E.schedule = () => {};
  try {
    G.createGame([{ name: 'You', bot: false, color: '#e8b84a' }], { seed: g.seed, machines: [g.mi], nm: 1, balls: g.balls, mdefs: g.mdefs, daily: g.daily });
    for (const a of log) {
      if (!Array.isArray(a) || typeof a[0] !== 'string') return null;
      const S = G.S;
      if (S.phase !== 'play') break;
      const p = G.cur();
      if (a[0] === '~f') { if (p && S.takes === 0 && S.flips === 0 && !S.drained && !S.recap && G.canFlip()) G.E.flip(p); }
      else if (a[0] === '~e') { if (p && S.tiltWait && !S.trim) G.endBall(p); }
      else G.applyAction(a[0] === 'recapok' ? S.players[S.recapP] : p, a[0], Array.isArray(a[1]) ? a[1] : []);
      G.S.fx = null;
    }
    return G.S.phase === 'over' ? Math.round(G.S.players[0].ms * 4) / 4 : null // flips score quarters of a unit;
  } catch (e) { return null; } finally { [G.E.render, G.E.cancel, G.E.schedule] = keep; }
}
