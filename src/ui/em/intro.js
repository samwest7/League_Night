// League Night opening playfield (Sam, Dec 24): the little cabinet from the first opening comes back,
// but it plays on the home page itself. The logo never moves: the full-screen banner shows a playfield
// under it, the plunger pulls and fires, the ball orbits the lamp arch, pops the bumpers and a sling,
// then spirals into the saucer as the reels land on LEAGUE NIGHT. Then the banner's bottom edge rises
// over the playfield to its home height. All motion is computed from one clock, so a skip snaps cleanly.

const NS = 'http://www.w3.org/2000/svg';
const W = 300, H = 430, BR = 9.5;               // viewBox and ball radius
const C = { x: 150, y: 146, r: 106 };         // the arch the ball orbits
const BUMP = { L: { x: 102, y: 214, c: '#c8321f' }, T: { x: 150, y: 168, c: '#f3b530' }, R: { x: 198, y: 214, c: '#17777a' } };
const SAU = { x: 150, y: 306 };
const LANE = 262;                              // shooter lane x
const REST = 392;                              // ball resting on the plunger
const G = 980;                                 // playfield tilt (px/s^2)

const lerp = (a, b, k) => a + (b - a) * k;
const eo = (k) => 1 - Math.pow(1 - k, 3), ei = (k) => k * k * k;

// lamps around the arch (left wall up, over the top, down to the lane)
const LAMPS = (() => {
  const a = [];
  for (const y of [360, 318, 276, 234, 192]) a.push([33, y]);
  for (let d = 180; d >= 0; d -= 15) { const r = (d * Math.PI) / 180; a.push([C.x + Math.cos(r) * 121, C.y - Math.sin(r) * 121]); }
  return a.map(([x, y]) => ({ x, y }));
})();

// the ball's run, as timed segments. t in seconds after the coin drops
function contact(b, dx, dy) { const k = 21 + BR, n = Math.hypot(dx, dy); return { x: b.x + (dx / n) * k, y: b.y + (dy / n) * k }; }
const P = {
  rest: { x: LANE, y: REST }, pulled: { x: LANE, y: REST + 22 }, top: { x: LANE, y: C.y },
  hitL: contact(BUMP.L, -0.78, -0.62), hitT: contact(BUMP.T, -0.82, 0.57), hitR: contact(BUMP.R, -0.55, -0.83),
  sling: { x: 224, y: 334 }, rim: { x: 121, y: 300 },
};
const ORBIT_END = 196;                         // degrees: a little past the left side, heading down
const exitPt = () => { const r = (ORBIT_END * Math.PI) / 180; return { x: C.x + Math.cos(r) * C.r, y: C.y - Math.sin(r) * C.r }; };
const SEG = [
  { k: 'rest', t0: 0, t1: 0.42 },
  { k: 'pull', t0: 0.42, t1: 1.1 },
  { k: 'launch', t0: 1.1, t1: 1.36 },
  { k: 'orbit', t0: 1.36, t1: 1.7 },
  { k: 'fly', t0: 1.7, t1: 1.9, a: 'exit', b: 'hitL', hit: 'L' },
  { k: 'fly', t0: 1.9, t1: 2.1, a: 'hitL', b: 'hitT', hit: 'T' },
  { k: 'fly', t0: 2.1, t1: 2.3, a: 'hitT', b: 'hitR', hit: 'R' },
  { k: 'fly', t0: 2.3, t1: 2.62, a: 'hitR', b: 'sling', hit: 'S' },
  { k: 'fly', t0: 2.62, t1: 2.98, a: 'sling', b: 'rim' },
  { k: 'spiral', t0: 2.98, t1: 3.42 },
  { k: 'sunk', t0: 3.42, t1: 9 },
];
export const RUN = { hits: SEG.filter((s) => s.hit).map((s) => ({ t: s.t1, b: s.hit })), sink: 3.42, land: 3.62, end: 3.98, release: 1.1 };

function pt(name) { return name === 'exit' ? exitPt() : P[name]; }
function ballAt(t) {
  let s = SEG[0]; for (const x of SEG) if (t >= x.t0) s = x;
  const k = Math.min(1, Math.max(0, (t - s.t0) / (s.t1 - s.t0)));
  switch (s.k) {
    case 'rest': return { ...P.rest, s: 1 };
    case 'pull': return { x: LANE, y: lerp(P.rest.y, P.pulled.y, ei(Math.min(1, k * 1.15))), s: 1 };
    case 'launch': return { x: LANE, y: lerp(P.pulled.y, P.top.y, eo(k)), s: 1, fast: 1 };
    case 'orbit': { const d = lerp(0, ORBIT_END, k), r = (d * Math.PI) / 180; return { x: C.x + Math.cos(r) * C.r, y: C.y - Math.sin(r) * C.r, s: 1, fast: 1, ang: d }; }
    case 'fly': {
      const a = pt(s.a), b = pt(s.b), T = s.t1 - s.t0, tt = k * T;
      const vx = (b.x - a.x) / T, vy = (b.y - a.y - 0.5 * G * T * T) / T;
      return { x: a.x + vx * tt, y: a.y + vy * tt + 0.5 * G * tt * tt, s: 1, fast: 1 };
    }
    case 'spiral': {
      const e = eo(k), r = lerp(Math.hypot(P.rim.x - SAU.x, P.rim.y - SAU.y), 0, e), a0 = Math.atan2(P.rim.y - SAU.y, P.rim.x - SAU.x), a = a0 - e * Math.PI * 2.3;
      return { x: SAU.x + Math.cos(a) * r, y: SAU.y + Math.sin(a) * r, s: 1, fast: k < 0.5 ? 1 : 0 };
    }
    default: { const k2 = Math.max(0, Math.min(1, (t - s.t0) / 0.14)); return { x: SAU.x, y: SAU.y + 1.5 * k2, s: lerp(1, 0.78, k2), sunk: k2 }; }
  }
}

function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }

function build() {
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ci-pf', 'aria-hidden': 'true' });
  const defs = el('defs', {}, svg);
  defs.innerHTML = `<radialGradient id="ciBall" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#d8dde4"/><stop offset=".8" stop-color="#7d8694"/><stop offset="1" stop-color="#4a5260"/></radialGradient>
  <radialGradient id="ciGlow"><stop offset="0" stop-color="#fff3b8" stop-opacity=".9"/><stop offset="1" stop-color="#ffd75a" stop-opacity="0"/></radialGradient>
  <linearGradient id="ciChr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6f9"/><stop offset=".45" stop-color="#aab1bc"/><stop offset=".55" stop-color="#8d95a1"/><stop offset="1" stop-color="#dfe3e8"/></linearGradient>`;
  const cam = el('g', { class: 'ci-cam' }, svg);
  // cabinet: navy rim, wood floor with planks, chrome rail
  el('path', { d: `M18 ${H} V${C.y} A132 132 0 0 1 282 ${C.y} V${H} Z`, fill: '#1d2340' }, cam);
  el('path', { d: `M30 ${H} V${C.y} A120 120 0 0 1 270 ${C.y} V${H} Z`, fill: '#e3b06a' }, cam);
  const pl = el('g', { stroke: '#cf9a53', 'stroke-width': 2, opacity: 0.8 }, cam);
  for (let x = 44; x < 270; x += 17) { const dy = Math.sqrt(Math.max(0, 120 * 120 - (x - 150) * (x - 150))); el('path', { d: `M${x} ${C.y - dy + 6} V${H}` }, pl); }
  // starburst behind the bumpers
  const star = (r1, r2, cx, cy, n) => { let s = ''; for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = (i * Math.PI) / n - Math.PI / 2; s += `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)} `; } return s; };
  el('polygon', { points: star(96, 56, 150, 210, 8), fill: '#17777a', opacity: 0.9 }, cam);
  el('polygon', { points: star(74, 44, 150, 210, 8), fill: '#f8e3b4' }, cam);
  el('path', { d: `M34 ${H} V${C.y} A116 116 0 0 1 266 ${C.y}`, fill: 'none', stroke: 'url(#ciChr)', 'stroke-width': 3 }, cam);
  // shooter lane wall and plunger
  el('path', { d: `M248 ${C.y + 26} V${H - 32}`, stroke: '#1d2340', 'stroke-width': 5, 'stroke-linecap': 'round' }, cam);
  el('path', { d: `M248 ${C.y + 26} V${H - 32}`, stroke: 'url(#ciChr)', 'stroke-width': 2 }, cam);
  const plunger = el('g', { class: 'ci-plunger' }, cam);
  const spring = el('path', { fill: 'none', stroke: '#8d95a1', 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, plunger);
  const rod = el('rect', { x: LANE - 3.5, width: 7, height: 40, rx: 2, fill: 'url(#ciChr)', stroke: '#1d2340', 'stroke-width': 1.5 }, plunger);
  const tip = el('rect', { x: LANE - 7, width: 14, height: 6, rx: 2, fill: '#c8321f', stroke: '#1d2340', 'stroke-width': 1.5 }, plunger);
  // lamps
  const lamps = LAMPS.map((p) => {
    el('circle', { cx: p.x, cy: p.y, r: 5, fill: '#7a5a2a', stroke: '#1d2340', 'stroke-width': 1.5 }, cam);
    const g = el('g', { opacity: 0 }, cam);
    el('circle', { cx: p.x, cy: p.y, r: 12, fill: 'url(#ciGlow)' }, g); el('circle', { cx: p.x, cy: p.y, r: 5.5, fill: '#fff3b8' }, g);
    return g;
  });
  // slingshots, saucer, flippers
  const slingL = el('path', { d: 'M58 310 V346 L92 362 Z', fill: '#c8321f', stroke: '#1d2340', 'stroke-width': 3, 'stroke-linejoin': 'round' }, cam);
  const slingR = el('path', { d: 'M242 310 V346 L208 362 Z', fill: '#c8321f', stroke: '#1d2340', 'stroke-width': 3, 'stroke-linejoin': 'round' }, cam);
  const rubR = el('path', { d: 'M242 312 L210 360', stroke: '#fff8e6', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, cam);
  el('path', { d: 'M58 312 L90 360', stroke: '#fff8e6', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, cam);
  const sauGlow = el('circle', { cx: SAU.x, cy: SAU.y, r: 26, fill: 'url(#ciGlow)', opacity: 0 }, cam);
  el('circle', { cx: SAU.x, cy: SAU.y, r: 15, fill: '#1d2340' }, cam);
  el('circle', { cx: SAU.x, cy: SAU.y, r: 15, fill: 'none', stroke: 'url(#ciChr)', 'stroke-width': 3 }, cam);
  const flip = (x1, y1, x2, y2) => { const g = el('g', { 'stroke-linecap': 'round' }, cam); el('path', { d: `M${x1} ${y1} L${x2} ${y2}`, stroke: '#1d2340', 'stroke-width': 17 }, g); el('path', { d: `M${x1} ${y1} L${x2} ${y2}`, stroke: '#c8321f', 'stroke-width': 11 }, g); el('circle', { cx: x1, cy: y1, r: 3, fill: '#fff8e6' }, g); return g; };
  const fL = flip(84, 376, 132, 392), fR = flip(216, 376, 168, 392);
  // bumpers: shadow, body, cap, and a ring that bursts on a hit
  const bumps = {};
  for (const k of ['L', 'T', 'R']) {
    const b = BUMP[k], g = el('g', { transform: `translate(${b.x} ${b.y})` }, cam);
    el('circle', { r: 23, cx: 2, cy: 5, fill: '#1d2340', opacity: 0.28 }, g);
    const body = el('g', {}, g);
    el('circle', { r: 21, fill: b.c, stroke: '#1d2340', 'stroke-width': 3 }, body);
    const cap = el('circle', { r: 13.5, fill: '#fff8e6', stroke: '#1d2340', 'stroke-width': 2.5 }, body);
    el('circle', { r: 4, fill: b.c }, body);
    const ring = el('circle', { r: 22, fill: 'none', stroke: '#fff3b8', 'stroke-width': 4, opacity: 0 }, g);
    bumps[k] = { body, cap, ring, c: b.c };
  }
  // the apron: coin slot tile
  el('rect', { x: 18, y: H - 34, width: W - 36, height: 34, fill: '#1d2340' }, cam);
  el('path', { d: `M18 ${H - 34} H${W - 18}`, stroke: '#c8321f', 'stroke-width': 4 }, cam);
  const tile = el('rect', { x: 104, y: H - 27, width: 92, height: 22, rx: 5, fill: '#e23b24', stroke: '#0d0810', 'stroke-width': 2 }, cam);
  const tileTx = el('text', { x: 150, y: H - 11.5, 'text-anchor': 'middle', fill: '#fff3d0', 'font-family': "'Alfa Slab One', serif", 'font-size': 12 }, cam); tileTx.textContent = 'INSERT COIN';
  // ball: trail, shadow, ball
  const trail = [0, 1, 2, 3, 4].map((i) => el('circle', { r: BR * (1 - i * 0.13), fill: '#fff8e6', opacity: 0 }, cam));
  const shadow = el('ellipse', { rx: BR, ry: BR * 0.8, fill: '#1d2340', opacity: 0.32 }, cam);
  const halo = el('circle', { r: BR * 1.9, fill: 'url(#ciGlow)', opacity: 0.55 }, cam);
  const ball = el('circle', { r: BR, fill: 'url(#ciBall)', stroke: '#1d2340', 'stroke-width': 1.8 }, cam);
  return { svg, cam, lamps, bumps, ball, halo, shadow, trail, spring, rod, tip, slingR, rubR, sauGlow, tile, tileTx, fL, fR };
}

function placePlunger(V, y) {   // y: ball bottom resting point
  const top = y + BR, bot = H - 8;
  V.tip.setAttribute('y', top); V.rod.setAttribute('y', top + 6); V.rod.setAttribute('height', Math.max(6, bot - top - 6));
  const n = 7, sp = (bot - top - 8) / n; let d = `M${LANE} ${top + 8}`;
  for (let i = 0; i < n; i++) d += ` L${LANE + (i % 2 ? -6 : 6)} ${top + 8 + sp * (i + 0.5)}`;
  V.spring.setAttribute('d', d + ` L${LANE} ${bot}`);
}

// Mount into the banner. Returns { start(), skip(), remove() }.
export function mountPlayfield(hero, opt) {
  opt = opt || {};
  const V = build(), wrap = document.createElement('div');
  wrap.className = 'ci-wrap'; wrap.appendChild(V.svg); hero.appendChild(wrap);
  placePlunger(V, REST);
  let raf = 0, t0 = 0, state = 'attract', last = [], shake = 0, lastHit = -1, done = false;
  const hitAt = {};
  const drawBall = (b, t) => {
    V.ball.setAttribute('cx', b.x.toFixed(2)); V.ball.setAttribute('cy', b.y.toFixed(2));
    V.halo.setAttribute('cx', b.x.toFixed(2)); V.halo.setAttribute('cy', b.y.toFixed(2)); V.halo.setAttribute('opacity', b.sunk ? (0.55 * (1 - b.sunk)).toFixed(2) : b.fast ? '0.7' : '0.45');
    V.shadow.setAttribute('cx', (b.x + 2).toFixed(2)); V.shadow.setAttribute('cy', (b.y + 4).toFixed(2));
    // squash along the travel direction right after a contact
    let sx = 1, sy = 1, rot = 0;
    const since = t - lastHit;
    if (since >= 0 && since < 0.08 && last.length > 1) { const p = last[last.length - 2]; rot = (Math.atan2(b.y - p.y, b.x - p.x) * 180) / Math.PI; const q = 1 - since / 0.08; sx = 1 + 0.22 * q; sy = 1 - 0.18 * q; }
    const s = b.s || 1;
    V.ball.setAttribute('transform', `rotate(${rot.toFixed(1)} ${b.x.toFixed(2)} ${b.y.toFixed(2)}) translate(${b.x.toFixed(2)} ${b.y.toFixed(2)}) scale(${(sx * s).toFixed(3)} ${(sy * s).toFixed(3)}) translate(${(-b.x).toFixed(2)} ${(-b.y).toFixed(2)})`);
    V.ball.style.opacity = b.sunk ? String(1 - b.sunk * 0.25) : '1';
    // motion trail from the last few frames (only when moving fast)
    last.push({ x: b.x, y: b.y }); if (last.length > 6) last.shift();
    V.trail.forEach((c, i) => { const p = last[last.length - 2 - i]; if (!p || !b.fast) { c.setAttribute('opacity', 0); return; } c.setAttribute('cx', p.x.toFixed(1)); c.setAttribute('cy', p.y.toFixed(1)); c.setAttribute('opacity', (0.5 - i * 0.09).toFixed(2)); });
  };
  const lampsFor = (t) => {
    const n = V.lamps.length, out = new Array(n).fill(0);
    if (state === 'attract') { const p = (t * 9) % n; for (let i = 0; i < n; i++) { const d = Math.min(Math.abs(i - p), n - Math.abs(i - p)); out[i] = d < 1 ? 1 : d < 2.2 ? 0.35 : 0; } return out; }
    const b = ballAt(t);
    if (b.ang != null || (t > RUN.release && t < 1.36)) { // lamps chase the ball round the arch
      const pos = b.ang != null ? 5 + ((180 - Math.min(180, b.ang)) / 15) : n - 1;
      for (let i = 0; i < n; i++) { const d = Math.abs(i - pos); out[i] = d < 0.8 ? 1 : d < 2.5 ? Math.max(0, 0.6 - d * 0.2) : out[i]; }
    }
    for (const h of RUN.hits) { const d = t - h.t; if (d >= 0 && d < 0.18) for (let i = 0; i < n; i++) out[i] = Math.max(out[i], (i + (h.b === 'L' ? 0 : 3)) % 3 === 0 ? 1 - d / 0.18 : 0); }
    if (t > 1.7 && t < RUN.land) for (let i = 0; i < n; i++) out[i] = Math.max(out[i], 0.22);   // game lamps on while the ball is in play
    if (t >= RUN.land) { const k = Math.floor((t - RUN.land) / 0.09); for (let i = 0; i < n; i++) out[i] = k < 6 ? (k % 2 === 0 ? 1 : 0.15) : 1; }  // landing flashes, then all lit
    return out;
  };
  const frame = (now) => {
    const t = state === 'attract' ? now / 1000 : Math.max(0, (now - t0) / 1000);
    const L = lampsFor(t); V.lamps.forEach((g, i) => g.setAttribute('opacity', L[i].toFixed(2)));
    if (state === 'run') {
      const b = ballAt(t);
      // plunger: pull back with the ball, snap forward with an overshoot
      if (t < RUN.release) placePlunger(V, b.y);
      else { const k = (t - RUN.release) / 0.12; placePlunger(V, k >= 1 ? REST : REST + 22 * Math.cos(k * Math.PI * 1.5) * (1 - k)); }
      // bumper pops, sling kick
      for (const h of RUN.hits) {
        const d = t - h.t;
        if (d >= 0 && !hitAt[h.b]) { hitAt[h.b] = 1; lastHit = h.t; shake = 1; }
        if (h.b === 'S') { const q = d >= 0 && d < 0.12 ? 1 - d / 0.12 : 0; V.rubR.setAttribute('transform', `translate(${(-4 * q).toFixed(2)} ${(-1.5 * q).toFixed(2)})`); V.slingR.setAttribute('fill', q > 0.3 ? '#ff5a3c' : '#c8321f'); continue; }
        const B = V.bumps[h.b], q = d >= 0 && d < 0.16 ? Math.sin((d / 0.16) * Math.PI) : 0, r = d >= 0 && d < 0.3 ? d / 0.3 : -1;
        B.body.setAttribute('transform', `scale(${(1 + 0.16 * q).toFixed(3)})`);
        B.cap.setAttribute('fill', q > 0.25 ? '#ffffff' : '#fff8e6');
        if (r >= 0) { B.ring.setAttribute('r', (22 + r * 20).toFixed(1)); B.ring.setAttribute('opacity', (0.9 * (1 - r)).toFixed(2)); } else B.ring.setAttribute('opacity', 0);
      }
      // flippers twitch when the ball comes near the bottom, the way a player nudges
      const fk = t > 2.55 && t < 2.7 ? Math.sin(((t - 2.55) / 0.15) * Math.PI) : 0;
      V.fL.setAttribute('transform', `rotate(${(-26 * fk).toFixed(1)} 84 376)`);
      // saucer glow when it sinks
      V.sauGlow.setAttribute('opacity', t >= RUN.sink ? String(Math.min(1, (t - RUN.sink) / 0.1) * (0.75 + 0.25 * Math.sin(t * 18))) : 0);
      // camera shake after each hit, decaying fast
      shake *= 0.82; const sx = (Math.random() - 0.5) * 5 * shake, sy = (Math.random() - 0.5) * 4 * shake;
      V.cam.setAttribute('transform', shake > 0.02 ? `translate(${sx.toFixed(2)} ${sy.toFixed(2)})` : '');
      drawBall(b, t);
      if (t >= RUN.end) { finish(); return; }
    } else { drawBall(ballAt(0), 0); placePlunger(V, REST); }
    raf = requestAnimationFrame(frame);
  };
  const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); state = 'done'; if (opt.onEnd) opt.onEnd(); };
  raf = requestAnimationFrame(frame);
  return {
    el: wrap, RUN,
    start() { if (state !== 'attract') return; state = 'run'; t0 = performance.now(); V.tileTx.textContent = 'BALL 1'; V.tile.setAttribute('fill', '#f3b530'); V.tileTx.setAttribute('fill', '#1d2340'); },
    skip() { if (done) return; if (state === 'run') { drawBall(ballAt(RUN.end), RUN.end); placePlunger(V, REST); V.lamps.forEach((g) => g.setAttribute('opacity', 1)); V.sauGlow.setAttribute('opacity', 0.8); } finish(); },
    remove() { cancelAnimationFrame(raf); wrap.remove(); },
  };
}

// one schedule of sounds for the whole run (relative seconds; the coin drop is 0)
export const RUN_SOUND = [
  [0, 'coin', 1.0], [0.16, 'slot'], [0.3, 'clunk', 0.55],
  [0.44, 'spring'], [0.56, 'click', 0.28], [0.68, 'click', 0.28], [0.8, 'click', 0.3], [0.92, 'click', 0.3], [1.02, 'click', 0.32],
  [1.1, 'thump', 0.75], [1.11, 'knock', 0.85], [1.14, 'roll', 0.55],
  [1.9, 'bell', 1046.5], [1.9, 'knock', 0.5], [2.1, 'bell', 1318.51], [2.1, 'knock', 0.5], [2.3, 'bell', 1567.98], [2.3, 'knock', 0.5],
  [2.62, 'strike', 0.35], [2.62, 'knock', 0.55], [2.6, 'flip'], [2.98, 'roll', 0.44],
  [3.42, 'clunk', 0.75], [3.44, 'knock', 0.4],
  [3.64, 'chime', 523.25, 0.34], [3.72, 'chime', 659.25, 0.32], [3.8, 'chime', 783.99, 0.32], [3.88, 'chime', 1046.5, 0.36],
];

export const INTRO_CSS = `
.ci-wrap{position:absolute;left:50%;top:206px;transform:translateX(-50%);width:min(340px,88vw,calc((100dvh - 290px) * ${(W / H).toFixed(4)}));pointer-events:none;z-index:1}
.ci-pf{display:block;width:100%;height:auto;overflow:visible;filter:drop-shadow(0 6px 0 rgba(29,35,64,.55))}
body.c-intro .c-hero .ci-wrap{animation:ciIn .55s cubic-bezier(.2,.8,.3,1) both}
@keyframes ciIn{from{opacity:0;transform:translate(-50%,24px)}to{opacity:1;transform:translate(-50%,0)}}
.ci-go{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:50;white-space:nowrap;background:var(--paper);border:3px solid var(--ink);border-radius:30px;padding:9px 24px;font:400 25px/1 Yellowtail,cursive;color:var(--red-ink);box-shadow:0 4px 0 var(--ink);cursor:pointer;animation:ciPulse 1.6s ease-in-out infinite}
@keyframes ciPulse{50%{transform:translateX(-50%) scale(1.05)}}
.ci-go.ci-run{animation:none;opacity:0;transition:opacity .2s;pointer-events:none}
body.c-intro:not(.c-run) .c-reels span{color:transparent}
body.c-drop .c-home .c-hero{animation:ciDrop .5s cubic-bezier(.3,0,.2,1) both}
@keyframes ciDrop{from{height:226px}to{height:100vh;height:100dvh}}
body.c-drop .em-paper{transition:transform .5s cubic-bezier(.3,0,.2,1)}
.ci-hit{position:fixed;inset:0;z-index:49;background:transparent;border:0;cursor:pointer;-webkit-tap-highlight-color:transparent}
`;
