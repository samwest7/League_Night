// Guards the machine themes (LN-233): every machine has a theme, picture, floor and name font, and
// the text colours on the glass and the objective box keep WCAG contrast of at least 4.5.
// node --experimental-strip-types --no-warnings checks/themes.mjs
import fs from 'node:fs';
import { THEMES, themeKey, themeArt, themeFloor } from '../src/ui/em/themes.js';
import { TOUR_MACHINES } from '../src/engine/tour.ts';
import { ED2 } from '../src/engine/originals2.ts';
import { NEW_MACHINES } from '../src/engine/newMachines.ts';
import { BOARDWALK } from '../src/engine/tutorial.ts';

const read = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const fail = [], machines = [...TOUR_MACHINES, ...ED2, ...NEW_MACHINES, BOARDWALK];
for (const m of machines) {
  const n = m.board || m.name;
  if (!themeKey(n)) { fail.push(`${n}: no theme`); continue; }
  if (!themeArt(n)) fail.push(`${n}: empty picture`);
  if (!themeFloor(n)) fail.push(`${n}: empty floor`);
}
const css = read('src/ui/em/names.css');
for (const k of Object.keys(THEMES)) {
  if (!fs.existsSync(new URL(`../src/ui/em/fonts/names/${k}.woff2`, import.meta.url))) fail.push(`${k}: font file missing`);
  if (!css.split('\n').some((l) => l.startsWith('@font-face') && l.includes(`"nm-${k}"`) && l.includes(`/${k}.woff2`))) fail.push(`${k}: no @font-face row in names.css`);
}

const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
let low = { r: Infinity };
const contrast = (fg, bg, what) => {
  const [a, b] = [lum(fg), lum(bg)], r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  if (!(r >= 4.5)) fail.push(`${what}: ${fg} on ${bg} is ${r.toFixed(2)}, needs 4.5`);
  if (r < low.r) low = { r, what };
};
for (const [k, t] of Object.entries(THEMES)) {
  contrast(t.a, t.bg, `${k} accent on ground`);
  contrast('#fbf0dc', t.bg, `${k} cream on ground`);
}
const BOX = '#171d37';
for (const c of ['#fbf0dc', '#b5bee0', '#ffd873', '#ffb9a8']) contrast(c, BOX, `shared ${c} on objective box`);
contrast('#1a1f38', '#f3b530', 'shared dark text on gold');
const line = read('src/ui/table/board.js').match(/^const LIFT=\{(.*)\};/m);
const lift = line ? [...line[1].matchAll(/(\w+):'(#[0-9a-fA-F]{6})'/g)] : [];
if (!lift.length) fail.push('board.js: could not read the const LIFT={...} line');
for (const [, k, c] of lift) contrast(c, BOX, `LIFT ${k} on objective box`);

if (fail.length) { for (const f of fail) console.log('themes: FAIL ' + f); process.exit(1); }
console.log(`themes: ok (${machines.length} machines, lowest contrast ${low.r.toFixed(2)} on ${low.what})`);
