// Video modes for modern tour machines: short tap mini-games drawn on a canvas.
// Each returns {step(dt), tap(x,y), draw(g), done, frac()} where frac is 0..1 performance.
const W = 320, H = 200;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (x) => Math.max(0, Math.min(1, x));

function txt(g, s, x, y, size, col, align) { g.fillStyle = col; g.font = `${size}px Bungee, 'Arial Black', sans-serif`; g.textAlign = align || 'center'; g.fillText(s, x, y); }

function pitstop() { // tap when the marker is in the green zone, 4 tires
  let round = 0, hits = 0, m = 0, dir = 1, pause = 0, flash = null, t = 0;
  const zones = [0, 1, 2, 3].map((i) => ({ c: rnd(0.25, 0.75), w: 0.24 - i * 0.035 }));
  const res = [];
  return {
    done: false,
    step(dt) { t += dt; if (pause > 0) { pause -= dt; if (pause <= 0 && round >= 4) this.done = true; return; } const v = 0.85 + round * 0.28; m += dir * v * dt; if (m > 1) { m = 1; dir = -1; } if (m < 0) { m = 0; dir = 1; } if (t > 14) this.done = true; },
    tap() { if (pause > 0 || round >= 4) return; const z = zones[round]; const ok = Math.abs(m - z.c) < z.w / 2; res.push(ok); if (ok) hits++; flash = { ok, t: 0.35 }; round++; pause = 0.45; },
    draw(g) {
      g.fillStyle = '#1a1f2e'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#2c3247'; g.fillRect(0, 120, W, 80); for (let i = 0; i < W; i += 40) { g.fillStyle = '#ffffff22'; g.fillRect(i + 10, 158, 20, 4); }
      // car
      g.fillStyle = '#e0533f'; g.beginPath(); g.roundRect(90, 92, 140, 30, 10); g.fill(); g.fillStyle = '#ffd166'; g.fillRect(140, 80, 40, 16);
      [[100, 122], [205, 122]].forEach(([x, y], i) => { g.fillStyle = '#111'; g.beginPath(); g.arc(x + 8, y, 13, 0, 7); g.fill(); g.fillStyle = res[i] === undefined ? '#555' : res[i] ? '#5fd17a' : '#ff5a45'; g.beginPath(); g.arc(x + 8, y, 5, 0, 7); g.fill(); });
      // tire icons
      for (let i = 0; i < 4; i++) { g.strokeStyle = res[i] === undefined ? '#ffffff55' : res[i] ? '#5fd17a' : '#ff5a45'; g.lineWidth = 4; g.beginPath(); g.arc(112 + i * 32, 26, 10, 0, 7); g.stroke(); }
      if (round < 4) { const z = zones[round]; g.fillStyle = '#ffffff18'; g.fillRect(30, 48, 260, 18); g.fillStyle = '#5fd17a'; g.fillRect(30 + (z.c - z.w / 2) * 260, 48, z.w * 260, 18); g.fillStyle = '#fff'; g.fillRect(30 + m * 260 - 2, 42, 4, 30); }
      if (flash && flash.t > 0) { txt(g, flash.ok ? 'GOOD!' : 'MISS', W / 2, 190, 18, flash.ok ? '#5fd17a' : '#ff5a45'); flash.t -= 1 / 60; }
    },
    frac: () => hits / 4,
    hint: 'Tap when the white line is in the green',
  };
}

function crane() { // drop 3 containers into the ship's hold
  let drop = 0, x = 0, dir = 1, fall = null, score = 0, t = 0; const landed = [];
  const holds = [0, 1, 2].map((i) => ({ c: rnd(90, 230), w: 64 - i * 10 }));
  const cols = ['#e0533f', '#3fa7ff', '#ffd166'];
  return {
    done: false,
    step(dt) { t += dt; if (fall) { fall.y += dt * 380; if (fall.y >= 128) { const h = holds[drop]; const d = Math.abs(fall.x - h.c); const q = d < h.w / 2 ? 1 - (d / (h.w / 2)) * 0.5 : 0; score += q; landed.push({ x: fall.x, q, c: cols[drop] }); fall = null; drop++; if (drop >= 3) setTimeout(() => (this.done = true), 500); } return; } const v = 150 + drop * 55; x += dir * v * dt; if (x > 290) { x = 290; dir = -1; } if (x < 30) { x = 30; dir = 1; } if (t > 16) this.done = true; },
    tap() { if (fall || drop >= 3) return; fall = { x, y: 40 }; },
    draw(g) {
      g.fillStyle = '#10223a'; g.fillRect(0, 0, W, H); g.fillStyle = '#16456b'; g.fillRect(0, 150, W, 50);
      g.fillStyle = '#ffd166'; g.fillRect(10, 22, 300, 6); g.fillRect(14, 22, 6, 130);
      const h = holds[Math.min(drop, 2)]; g.fillStyle = '#3a2a22'; g.beginPath(); g.moveTo(h.c - 90, 140); g.lineTo(h.c + 90, 140); g.lineTo(h.c + 74, 160); g.lineTo(h.c - 74, 160); g.fill();
      if (drop < 3) { g.fillStyle = '#5fd17a44'; g.fillRect(h.c - h.w / 2, 128, h.w, 12); g.strokeStyle = '#5fd17a'; g.lineWidth = 2; g.strokeRect(h.c - h.w / 2, 128, h.w, 12); }
      landed.forEach((l, i) => { if (i === landed.length - 1 && drop < 3) return; });
      if (!fall && drop < 3) { g.strokeStyle = '#ccc'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 28); g.lineTo(x, 40); g.stroke(); g.fillStyle = cols[drop]; g.fillRect(x - 20, 40, 40, 14); }
      if (fall) { g.fillStyle = cols[drop]; g.fillRect(fall.x - 20, fall.y, 40, 14); }
      for (let i = 0; i < 3; i++) { const l = landed[i]; g.fillStyle = l ? (l.q > 0 ? '#5fd17a' : '#ff5a45') : '#ffffff33'; g.fillRect(250 + i * 20, 6, 14, 10); }
    },
    frac: () => score / 3,
    hint: 'Tap to drop the container into the hold',
  };
}

function regatta() { // steer between 3 lanes, grab buoys, dodge rocks
  let lane = 1, t = 0, spawnT = 0, got = 0, buoys = 0, rocks = 0, shake = 0; const obj = [];
  return {
    done: false,
    step(dt) { t += dt; spawnT -= dt; const sp = 110 + t * 9; if (spawnT <= 0 && t < 9.2) { spawnT = 0.55; const rock = Math.random() < 0.35; obj.push({ l: Math.floor(Math.random() * 3), y: -12, rock }); if (!rock) buoys++; }
      obj.forEach((o) => { o.y += sp * dt; if (!o.hit && o.y > 150 && o.y < 176 && o.l === lane) { o.hit = 1; if (o.rock) { rocks++; shake = 0.3; } else got++; } });
      if (shake > 0) shake -= dt; if (t > 10.4) this.done = true; },
    tap(x) { lane = Math.max(0, Math.min(2, lane + (x < W / 2 ? -1 : 1))); },
    draw(g) {
      const sx = shake > 0 ? rnd(-3, 3) : 0; g.fillStyle = '#0d4a63'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 12; i++) { g.strokeStyle = '#ffffff14'; g.beginPath(); const y = (i * 22 + t * 60) % 220 - 10; g.moveTo(0, y); g.quadraticCurveTo(80, y - 6, 160, y); g.quadraticCurveTo(240, y + 6, 320, y); g.stroke(); }
      const lx = (l) => 70 + l * 90 + sx;
      obj.forEach((o) => { if (o.hit && !o.rock) return; if (o.rock) { g.fillStyle = '#5a5248'; g.beginPath(); g.ellipse(lx(o.l), o.y, 16, 10, 0, 0, 7); g.fill(); } else { g.fillStyle = '#ffd166'; g.beginPath(); g.arc(lx(o.l), o.y, 8, 0, 7); g.fill(); g.fillStyle = '#e0533f'; g.fillRect(lx(o.l) - 1, o.y - 18, 2, 12); g.beginPath(); g.moveTo(lx(o.l) + 1, o.y - 18); g.lineTo(lx(o.l) + 10, o.y - 14); g.lineTo(lx(o.l) + 1, o.y - 10); g.fill(); } });
      const bx = lx(lane); g.fillStyle = '#f3e4c4'; g.beginPath(); g.moveTo(bx, 148); g.lineTo(bx + 12, 178); g.lineTo(bx - 12, 178); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(bx + 1, 130); g.lineTo(bx + 1, 168); g.lineTo(bx + 18, 164); g.fill();
      txt(g, `${got}`, 300, 22, 16, '#ffd166', 'right');
    },
    frac: () => clamp(buoys ? got / buoys - rocks * 0.15 : 0),
    hint: 'Tap left or right to steer. Grab buoys, miss rocks',
  };
}

function forage() { // whack-a-mole: tap fiddleheads, not skunk cabbage
  let t = 0, spawnT = 0.3, good = 0, hit = 0, bad = 0; const cells = Array(9).fill(null); const pops = [];
  const cx = (i) => 70 + (i % 3) * 90, cy = (i) => 40 + Math.floor(i / 3) * 60;
  return {
    done: false,
    step(dt) { t += dt; spawnT -= dt; if (spawnT <= 0 && t < 9.4) { spawnT = Math.max(0.38, 0.62 - t * 0.025); const free = cells.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0); if (free.length) { const i = free[Math.floor(Math.random() * free.length)]; const skunk = Math.random() < 0.2; cells[i] = { skunk, life: Math.max(0.6, 0.95 - t * 0.03) }; if (!skunk) good++; } }
      cells.forEach((c, i) => { if (c) { c.life -= dt; if (c.life <= 0) cells[i] = null; } }); pops.forEach((p) => (p.t -= dt)); if (t > 10.2) this.done = true; },
    tap(x, y) { for (let i = 0; i < 9; i++) { const c = cells[i]; if (c && Math.abs(x - cx(i)) < 40 && Math.abs(y - cy(i)) < 28) { if (c.skunk) bad++; else hit++; pops.push({ x: cx(i), y: cy(i), ok: !c.skunk, t: 0.4 }); cells[i] = null; return; } } },
    draw(g) {
      g.fillStyle = '#1d3a1f'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 9; i++) { g.fillStyle = '#2b1d12'; g.beginPath(); g.ellipse(cx(i), cy(i) + 14, 30, 9, 0, 0, 7); g.fill(); const c = cells[i]; if (!c) continue;
        if (c.skunk) { g.fillStyle = '#e8d24a'; g.beginPath(); g.ellipse(cx(i), cy(i), 12, 18, 0, 0, 7); g.fill(); g.fillStyle = '#5a8a2a'; g.fillRect(cx(i) - 2, cy(i) + 6, 4, 10); }
        else { const x = cx(i), y = cy(i); g.strokeStyle = '#7fd14a'; g.lineCap = 'round'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x - 2, y + 14); g.quadraticCurveTo(x - 6, y + 2, x - 4, y - 6); g.stroke();
          g.lineWidth = 4; g.beginPath(); for (let a = 0; a <= Math.PI * 3.2; a += 0.15) { const r = 10 - a * 2.4; const px = x + 3 + Math.cos(Math.PI + a) * r, py = y - 6 + Math.sin(Math.PI + a) * r; a ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke();
          g.fillStyle = '#5aa834'; [[-9, 6], [4, 9]].forEach(([dx, dy]) => { g.beginPath(); g.ellipse(x + dx, y + dy, 4, 2, dx < 0 ? -0.6 : 0.6, 0, 7); g.fill(); }); } }
      pops.forEach((p) => { if (p.t > 0) txt(g, p.ok ? '+1' : 'YUCK', p.x, p.y - 20, 12, p.ok ? '#7fd14a' : '#ff5a45'); });
      txt(g, `${hit}`, 306, 22, 16, '#7fd14a', 'right');
    },
    frac: () => clamp(good ? hit / good - bad * 0.12 : 0),
    hint: 'Tap the fiddleheads. Leave the skunk cabbage',
  };
}

export const VIDEO_GAMES = { pitstop, crane, regatta, forage };

// Runs a video mode in an overlay. Calls done(frac) at the end.
export function runVideoMode(kind, title, value, onDone, fmt) {
  const make = VIDEO_GAMES[kind] || pitstop; const game = make();
  const ov = document.createElement('div'); ov.className = 'vmode';
  ov.innerHTML = `<div class="vpanel"><div class="vhead"><span class="vtag">VIDEO MODE</span><b>${title}</b></div><div class="vscreen"><canvas width="${W * 2}" height="${H * 2}"></canvas><div class="vcount">3</div></div><div class="vhint">${game.hint}</div><button class="vskip">Skip (no bonus)</button></div>`;
  document.body.appendChild(ov);
  const cv = ov.querySelector('canvas'), g = cv.getContext('2d'); g.scale(2, 2);
  const cnt = ov.querySelector('.vcount'); let phase = 'count', cd = 3, last = performance.now(), ended = false;
  const finish = (frac) => { if (ended) return; ended = true; const award = Math.round(value * 1.5 * clamp(frac));
    cnt.innerHTML = `<small>${frac >= 0.75 ? 'GREAT RUN' : frac >= 0.4 ? 'NICE' : 'DONE'}</small>+${award ? (fmt ? fmt(award) : award * 10 + 'K') : '0'}`; cnt.className = 'vcount res'; ov.querySelector('.vskip').textContent = 'Continue';
    ov.querySelector('.vskip').onclick = close; setTimeout(close, 2200); function close() { if (!ov.isConnected) return; ov.classList.add('out'); setTimeout(() => ov.remove(), 250); onDone(award); } };
  ov.querySelector('.vskip').onclick = () => finish(0);
  const pt = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (phase === 'play') { const [x, y] = pt(e); game.tap(x, y); } });
  const loop = (now) => { if (ended || !ov.isConnected) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (phase === 'count') { cd -= dt; cnt.textContent = cd > 0 ? Math.ceil(cd) : 'GO!'; if (cd <= -0.4) { phase = 'play'; cnt.style.display = 'none'; } game.draw(g); }
    else { game.step(dt); game.draw(g); if (game.done) { cnt.style.display = ''; finish(game.frac()); return; } }
    requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
