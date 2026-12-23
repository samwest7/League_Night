// Bot simulations on every machine. Fails on a stuck game or a broken score; warns when a machine's
// average moves a lot from checks/baseline.json (a balance change worth a look, not a blocker).
// node --experimental-strip-types checks/sim.mjs [--update]
import * as G from '../src/engine/game.ts';
import { TOUR_MACHINES } from '../src/engine/tour.ts';
import fs from 'node:fs';
const DEFS = G.M.concat(TOUR_MACHINES), GAMES = 150, out = { machines: {}, fail: [], warn: [] };
const base = fs.existsSync(new URL('./baseline.json', import.meta.url)) ? JSON.parse(fs.readFileSync(new URL('./baseline.json', import.meta.url))) : {};
let seed = 12345; const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const real = Math.random; Math.random = rand; // the same bot choices every run, so averages only move when the game does
for (let mi = 0; mi < DEFS.length; mi++) {
  const m = DEFS[mi]; let tot = 0, n = 0, stuck = 0, bad = 0, wz = 0, mb = 0;
  for (let k = 0; k < GAMES; k++) {
    const q = []; G.E.schedule = (f) => q.push(f);
    G.createGame([0, 1, 2, 3].map((i) => ({ name: 'B' + i, bot: true, bold: [0.1, 0.3, 0.5, 0.4][i], cap: [6, 7, 9, 8][i] })), { seed: 1000 + k, mdefs: DEFS, machines: [mi], nm: 1 });
    q.push(G.botStep); let s = 0;
    while (G.S.phase !== 'over' && s < 30000) { const f = q.shift(); if (f) f(); else q.push(G.botStep); s++; }
    if (G.S.phase !== 'over') { stuck++; continue; }
    for (const p of G.S.players) { if (!Number.isFinite(p.ms) || p.ms < 0) bad++; tot += p.ms; n++; wz += p.wzTot || 0; mb += p.mbTot || 0; }
  }
  const avg = n ? Math.round((tot / n) * 10000) : 0;
  out.machines[m.name] = { era: m.era || 'classic', avg, wizardPct: +((100 * wz) / Math.max(1, n)).toFixed(1), multiballsPerGame: +(mb / Math.max(1, n)).toFixed(2), stuck };
  if (stuck) out.fail.push(`${m.name}: ${stuck} of ${GAMES} games got stuck`);
  if (bad) out.fail.push(`${m.name}: ${bad} broken scores`);
  const b = base[m.name];
  if (b && b.avg && Math.abs(avg - b.avg) / b.avg > 0.25) out.warn.push(`${m.name}: average score ${avg.toLocaleString('en-US')} vs ${b.avg.toLocaleString('en-US')} before (${avg > b.avg ? '+' : ''}${Math.round((100 * (avg - b.avg)) / b.avg)}%)`);
}
Math.random = real;
if (process.argv.includes('--update')) fs.writeFileSync(new URL('./baseline.json', import.meta.url), JSON.stringify(out.machines, null, 1));
fs.mkdirSync('checks-report', { recursive: true });
fs.writeFileSync('checks-report/sim.json', JSON.stringify(out, null, 1));
for (const w of out.warn) console.log('WARN ' + w);
for (const f of out.fail) console.log('FAIL ' + f);
console.log(`sim: ${DEFS.length} machines × ${GAMES} games, ${out.fail.length} failures, ${out.warn.length} warnings`);
process.exit(out.fail.length ? 1 : 0);
