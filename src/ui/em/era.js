// Era display panels (new look, v0.51). The centre display shows each notice the way that machine's era would:
//   em     a lamp-lit backbox panel (player-up and ball lamps, warning bulbs, TILT / SAME PLAYER SHOOTS AGAIN /
//          GAME OVER windows, the bonus ladder); names and modes on a paper card
//   ss     a 2 x 16 fourteen-segment display in orange plasma
//   dmd    the tidied dot matrix (3x5 pixel font, icons, hurry-up bar, wipe-in)
//   modern an LCD panel (colour washes, warning pips, hurry-up ring, multiball balls, match spin)
// Ported from the era displays study (swarm/era-displays). Every panel takes the same notices:
//   panel.show({ t: 'warn'|'danger'|'tilt'|'turn'|'again'|'mode'|'mb'|'hurry'|'bonus'|'ballover'|'match', ... })
// which resolves when the notice has played, and panel.frame(label, value, k, mult) draws one frame of a bonus
// count driven from outside (the game keeps its own count, sounds, tap-to-skip and score reels).
// The panels make no sound of their own: the game's sounds (and its sound setting, fast forward and chime rules) stay in charge.
// Lamp and window labels are drawn with CSS (data-t), so unlit inserts are decoration, not text.
import ERA_CSS from './era.css?inline';

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// hurry-up values drop in clean steps, like a real machine (3 significant digits)
const qz = (v, from) => { const q = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(1, from))) - 2)); return Math.round(v / q) * q; };
let K = 1, FAST = false; // time scale (fast bots) and "no animation" (reduced motion)
const RM = () => FAST || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(16, ms * K)));

let cssIn = false;
export function eraCss() { if (cssIn) return; cssIn = true; const s = document.createElement('style'); s.id = 'em-era'; s.textContent = ERA_CSS; document.body.appendChild(s); }

// ===================== EM: lamp-lit backbox panel =====================
function emPanel(host, cfg) {
  cfg = Object.assign({ players: 4, balls: 3, p: 1, ball: 1 }, cfg);
  host.classList.add('emp');
  const ins = (cls, t, extra) => `<span class="emp-ins ${cls}" data-t="${esc(t)}" ${extra || ''}></span>`;
  host.innerHTML = `
    <div class="emp-glass" aria-hidden="true">
      <div class="emp-row">
        <div class="emp-up">${Array.from({ length: cfg.players }, (_, i) => ins('emp-p', i + 1, `data-p="${i + 1}"`)).join('')}<span class="emp-lbl" data-t="UP"></span></div>
        <div class="emp-ball"><span class="emp-lbl" data-t="BALL"></span>${Array.from({ length: cfg.balls }, (_, i) => ins('emp-b', i + 1, `data-b="${i + 1}"`)).join('')}</div>
      </div>
      <div class="emp-row emp-mid">
        <span class="emp-ins emp-win emp-tilt" data-t="TILT"></span>
        <span class="emp-ins emp-win emp-sa" data-s="SAME PLAYER" data-t="SHOOTS AGAIN"></span>
        <span class="emp-ins emp-win emp-go" data-s="GAME" data-t="OVER"></span>
      </div>
      <div class="emp-row emp-bot">
        <div class="emp-dng">${[1, 2, 3].map((i) => `<span class="emp-bulb" data-w="${i}"></span>`).join('')}</div>
        <div class="emp-lad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20].map((n) => ins('emp-l', n, `data-l="${n}"`)).join('')}${ins('emp-x2', '\u00d72')}</div>
      </div>
    </div>
    <div class="emp-tag" hidden><b></b><small></small></div>`;
  const q = (s) => host.querySelector(s), qa = (s) => [...host.querySelectorAll(s)];
  const lit = (e, on, cls) => { if (e) e.classList.toggle(cls || 'on', !!on); };
  const all = () => qa('.emp-ins,.emp-bulb').forEach((e) => e.classList.remove('on', 'blink', 'half'));
  const cur = { p: cfg.p, ball: cfg.ball };
  const tag = (b, s, cls) => { const t = q('.emp-tag'); t.className = 'emp-tag' + (cls ? ' ' + cls : ''); t.querySelector('b').textContent = b; t.querySelector('small').textContent = s || ''; t.hidden = false; void t.offsetWidth; t.classList.add('in'); };
  const untag = () => { const t = q('.emp-tag'); t.classList.remove('in'); };
  const warnLamps = (n) => qa('.emp-bulb').forEach((b, i) => lit(b, i < n));
  const rest = () => { all(); lit(q(`.emp-p[data-p="${cur.p}"]`), 1); lit(q(`.emp-b[data-b="${cur.ball}"]`), 1); warnLamps(cfg.warn || 0); };
  const ladder = (units) => { // 1..10 then 20: light the lamps that make up the value
    qa('.emp-l').forEach((e) => e.classList.remove('on'));
    let v = Math.max(0, Math.round(units)); if (v >= 20) { lit(q('.emp-l[data-l="20"]'), 1); v -= 20; } if (v > 10) v = 10; if (v > 0) lit(q(`.emp-l[data-l="${v}"]`), 1);
  };
  const blinkOn = (e, ms) => { if (!e) return; e.classList.add('on', 'blink'); return wait(ms).then(() => e.classList.remove('blink')); };
  const P = {
    kind: 'em',
    frame(lab, val, k, mult) { if (q('.emp-tag').hidden || !q('.emp-tag').classList.contains('in')) { rest(); } tag(lab, val, 'gold'); lit(q('.emp-x2'), mult > 1); ladder(Math.round(20 * (1 - Math.min(1, Math.max(0, k))))); },
    async show(n) {
      switch (n.t) {
        case 'warn': { rest(); const w = Math.min(2, Math.max(1, cfg.warn || 1)); warnLamps(w); await blinkOn(q(`.emp-bulb[data-w="${w}"]`), 1500); break; }
        case 'danger': rest(); warnLamps(2); q('.emp-bulb[data-w="2"]').classList.add('blink'); q('.emp-tilt').classList.add('half'); await wait(1700); q('.emp-bulb[data-w="2"]').classList.remove('blink'); q('.emp-tilt').classList.remove('half'); break;
        case 'tilt': all(); warnLamps(3); lit(q('.emp-tilt'), 1); tag('TILT', n.sub || 'bonus lost', 'red'); await wait(1500); untag(); break;
        case 'turn': cur.p = n.p; cur.ball = n.ball || cur.ball; rest(); q(`.emp-p[data-p="${n.p}"]`)?.classList.add('blink'); tag(n.name, 'player ' + n.p + ' \u00b7 ball ' + cur.ball); await wait(1500); untag(); q(`.emp-p[data-p="${n.p}"]`)?.classList.remove('blink'); break;
        case 'again': rest(); await blinkOn(q('.emp-sa'), 1900); break;
        case 'mode': rest(); tag(n.name, n.sub || 'mode started', 'gold'); await wait(1700); untag(); break;
        case 'mb': rest(); tag('MULTIBALL', n.sub || '3 free cards', 'gold'); qa('.emp-l').forEach((e, i) => setTimeout(() => e.classList.add('on'), RM() ? 0 : i * 40 * K)); await wait(1900); qa('.emp-l').forEach((e) => e.classList.remove('on')); untag(); break;
        case 'hurry': { rest(); tag('HURRY-UP', fmt(n.from), 'gold'); const steps = RM() ? 1 : 10, t = q('.emp-tag small');
          for (let i = 0; i <= steps; i++) { const v = qz(n.from - (n.from - n.to) * i / steps, n.from); t.textContent = n.f ? n.f(v) : fmt(v); ladder(10 - Math.round(10 * i / steps)); await wait(Math.max(60, (n.secs || 2.4) * 1000 / steps)); }
          await wait(300); untag(); ladder(0); break; }
        case 'ballover': rest(); qa('.emp-b').forEach((e) => e.classList.remove('on')); await wait(250); cur.ball = n.ball; q(`.emp-b[data-b="${n.ball}"]`)?.classList.add('on', 'blink'); tag('BALL ' + n.ball, n.next ? n.next + ' is up' : 'ball over'); await wait(1300); untag(); break;
        case 'match': { all(); const g = q('.emp-go'); lit(g, 1); await wait(400);
          // the match number shows in the game-over window, like most EM backglasses
          g.dataset.s = 'MATCH'; g.classList.add('mt');
          for (let i = 0; i < 14 && !RM(); i++) { g.dataset.t = String((i * 30) % 100).padStart(2, '0'); await wait(60 + i * 9); }
          g.dataset.t = String(n.n).padStart(2, '0');
          if (n.matched && n.matched.length) { tag('MATCH!', n.matched.join(', ') + (n.credit ? ' \u00b7 ' + n.credit : ''), 'gold lft'); g.classList.add('blink'); } else tag('NO MATCH', '', 'lft');
          await wait(n.hold || 1800); break; }
      }
    },
  };
  rest(); return P;
}

// ===================== SS: 2 x 16 alphanumeric, orange plasma =====================
// 14-segment glyphs: a b c d e f g1 g2 h i j k l m (h/j upper diagonals, k/m lower diagonals, i/l centre verticals)
const SEG = { A: 'abcefgG', B: 'abcdGil', C: 'adef', D: 'abcdil', E: 'adefg', F: 'aefg', G: 'acdefG', H: 'bcefgG', I: 'adil', J: 'bcde', K: 'efgjm', L: 'def', M: 'bcefhj', N: 'bcefhm', O: 'abcdef', P: 'abefgG', Q: 'abcdefm', R: 'abefgGm', S: 'acdfgG', T: 'ail', U: 'bcdef', V: 'efkj', W: 'bcefkm', X: 'hjkm', Y: 'hjl', Z: 'adjk', 0: 'abcdefjk', 1: 'bcj', 2: 'abdegG', 3: 'abcdG', 4: 'bcfgG', 5: 'adfgm', 6: 'acdefgG', 7: 'abc', 8: 'abcdefgG', 9: 'abcdfgG', '-': 'gG', '+': 'gGil', '*': 'gGhijklm', '/': 'jk', "'": 'i', '!': 'bc', '=': 'dgG', '\u00d7': 'hjkm', ' ': '' };
const SP = { a: 'M2 1h6l-1 1.6H3z', b: 'M8.6 1.6l.8.8v6.2l-.9.6-.7-.8V3.2z', c: 'M8.5 9.4l.9.6v6.2l-.8.8L7.8 15V10.2z', d: 'M2 17h6l-1-1.6H3z', e: 'M1.4 9.4l-.9.6v6.2l.8.8.9-2V10.2z', f: 'M1.4 1.6l-.8.8v6.2l.9.6.7-.8V3.2z',
  g: 'M1.6 9l1-.8h2.1l.5.8-.5.8H2.6z', G: 'M8.4 9l-1-.8H5.3l-.5.8.5.8h2.1z', h: 'M2.6 3.1l.9-.2 1.4 4.6-.4.9-.8-.5z', i: 'M5 2.8l.6.6v4.2l-.6.6-.6-.6V3.4z', j: 'M7.4 3.1l-.9-.2-1.4 4.6.4.9.8-.5z',
  k: 'M2.6 14.9l.9.2 1.4-4.6-.4-.9-.8.5z', l: 'M5 15.2l.6-.6v-4.2L5 9.8l-.6.6v4.2z', m: 'M7.4 14.9l-.9.2-1.4-4.6.4-.9.8.5z' };
const SEGS = Object.keys(SP);
const segChar = () => `<svg viewBox="0 0 10.4 18.6" class="ssc">${SEGS.map((k) => `<path d="${SP[k]}"/>`).join('')}</svg>`;
const asc = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2019\u2018]/g, "'").toUpperCase();
function ssPanel(host, cfg) {
  const cols = 16;
  host.classList.add('ssp');
  host.innerHTML = `<div class="ssp-glass" aria-hidden="true"><div class="ssp-line"></div><div class="ssp-line"></div></div>`;
  const lines = [...host.querySelectorAll('.ssp-line')];
  lines.forEach((ln) => { ln.innerHTML = segChar().repeat(cols); });
  const cells = lines.map((ln) => [...ln.querySelectorAll('.ssc')].map((svg) => [...svg.querySelectorAll('path')]));
  const shown = [[], []];
  const pad = (t, al) => { t = asc(t); if (t.length >= cols) return t.slice(0, cols); const sp = cols - t.length; return al === 'l' ? t + ' '.repeat(sp) : ' '.repeat(Math.floor(sp / 2)) + t + ' '.repeat(Math.ceil(sp / 2)); };
  const put = (i, t, al) => { const s = pad(t, al); for (let k = 0; k < cols; k++) { const c = s[k] === ',' ? ' ' : s[k]; if (shown[i][k] === c) continue; shown[i][k] = c;
    const on = SEG[c] != null ? SEG[c] : ''; cells[i][k].forEach((pth, j) => pth.classList.toggle('on', on.includes(SEGS[j]))); } };
  const set = (a, b) => { put(0, a); put(1, b); };
  const blink = (on) => host.classList.toggle('ssp-blink', on);
  const wipe = async (a, b) => { if (RM()) { set(a, b); return; } for (let i = 1; i <= cols; i += 2) { put(0, pad(a).slice(0, i), 'l'); put(1, pad(b).slice(0, i), 'l'); await wait(16); } set(a, b); };
  const nfmt = (n) => fmt(n).replace(/,/g, ' ');
  set(cfg.machine || '', 'BALL ' + (cfg.ball || 1));
  return {
    kind: 'ss',
    frame(lab, val, k, mult) { blink(false); set(lab, String(val).replace(/,/g, ' ')); },
    async show(n) {
      blink(false);
      switch (n.t) {
        case 'warn': await wipe('WARNING', 'CAREFUL'); blink(true); await wait(1400); break;
        case 'danger': await wipe('DANGER', 'NEXT ONE TILTS'); blink(true); await wait(1600); break;
        case 'tilt': set('TILT', ''); blink(true); await wait(700); set('TILT', n.sub || 'BONUS LOST'); await wait(1000); break;
        case 'turn': await wipe('PLAYER ' + n.p, n.name + '  BALL ' + (n.ball || 1)); await wait(1400); break;
        case 'again': await wipe('SHOOT', 'AGAIN'); blink(true); await wait(1700); break;
        case 'mode': await wipe(n.name, 'MODE STARTED'); await wait(400); blink(true); await wait(1200); break;
        case 'mb': for (let i = 0; i < (RM() ? 0 : 6); i++) { set(i % 2 ? '' : 'MULTIBALL', i % 2 ? 'MULTIBALL' : ''); await wait(170); } set('MULTIBALL', n.sub || '3 FREE CARDS'); await wait(1200); break;
        case 'hurry': { const steps = RM() ? 1 : 24; for (let i = 0; i <= steps; i++) { const v = qz(n.from - (n.from - n.to) * i / steps, n.from); set('HURRY UP', n.f ? n.f(v) : nfmt(v)); await wait(Math.max(40, (n.secs || 2.4) * 1000 / steps)); } await wait(300); break; }
        case 'ballover': await wipe('BALL ' + n.ball, n.next ? n.next + ' UP' : 'BALL OVER'); await wait(1300); break;
        case 'match': { for (let i = 0; i < 12 && !RM(); i++) { set('MATCH', String((i * 30) % 100).padStart(2, '0')); await wait(70 + i * 8); }
          const m = n.matched && n.matched.length; set('MATCH ' + String(n.n).padStart(2, '0'), m ? n.matched[0] + ' MATCHED' : 'GAME OVER'); if (m) blink(true); await wait(n.hold || 1800); break; }
      }
    },
  };
}

// ===================== DMD: tidied dot matrix =====================
// 3x5 font for small text; big text is drawn with Jost on a 128x32 grid and thresholded into dots.
const F35 = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111101101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101101111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110', ' ': '000000000000000', '.': '000000000000010', ',': '000000000010100', '!': '010010010000010', ':': '000010000010000', '-': '000000111000000', '+': '000010111010000', '\u00d7': '000101010101000', "'": '010010000000000', '\u00b7': '000000010000000' };
function dmdPanel(host, cfg) {
  const w = 128, h = 32, pitch = 2;
  host.classList.add('dmdp');
  const cv = el('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1);
  const W = w * pitch, H = h * pitch; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const gl = host.appendChild(el('div', 'dmdp-glass')); gl.setAttribute('aria-hidden', 'true'); gl.appendChild(cv);
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const buf = new Uint8Array(w * h);
  const off = document.createElement('canvas'); off.width = w; off.height = h; const oc = off.getContext('2d', { willReadFrequently: true });
  const spr = [0, 1, 2, 3].map((b) => { const c = document.createElement('canvas'), p = pitch * dpr; c.width = c.height = Math.ceil(p); const x = c.getContext('2d');
    x.fillStyle = ['rgba(255,140,40,.10)', 'rgba(255,150,50,.42)', 'rgba(255,165,60,.75)', '#ffb347'][b]; x.beginPath(); x.arc(p / 2, p / 2, p * 0.42, 0, Math.PI * 2); x.fill(); return c; });
  const clear = () => buf.fill(0);
  const px = (x, y, b) => { if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = Math.max(buf[y * w + x], b); };
  const small = (t, x, y, b = 3, al) => { t = asc(t); const tw = t.length * 4 - 1; if (al === 'c') x = Math.round(x - tw / 2); else if (al === 'r') x = x - tw;
    [...t].forEach((ch, i) => { const g = F35[ch] || F35[' ']; for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r * 3 + c] === '1') px(x + i * 4 + c, y + r, b); }); };
  const big = (t, cx, cy, size = 15, b = 3) => { oc.clearRect(0, 0, w, h); oc.fillStyle = '#fff'; oc.textAlign = 'center'; oc.textBaseline = 'middle';
    let s = size; oc.font = `700 ${s}px Jost, sans-serif`; while (oc.measureText(t).width > w - 6 && s > 8) { s--; oc.font = `700 ${s}px Jost, sans-serif`; }
    oc.fillText(t, cx, cy); const d = oc.getImageData(0, 0, w, h).data; for (let i = 0; i < buf.length; i++) { const a = d[i * 4 + 3]; if (a > 150) buf[i] = Math.max(buf[i], b); else if (a > 70) buf[i] = Math.max(buf[i], 1); } };
  const frame = (x0, y0, x1, y1, b = 2) => { for (let x = x0; x <= x1; x++) { px(x, y0, b); px(x, y1, b); } for (let y = y0; y <= y1; y++) { px(x0, y, b); px(x1, y, b); } };
  const skull = (x, y, b = 3) => { ['01110', '11111', '10101', '11111', '01010'].forEach((r, j) => [...r].forEach((c, i) => c === '1' && px(x + i, y + j, b))); };
  const ball = (x, y, b = 3) => { ['0110', '1111', '1111', '0110'].forEach((r, j) => [...r].forEach((c, i) => c === '1' && px(x + i, Math.round(y) + j, b))); };
  const bg = document.createElement('canvas'); bg.width = W * dpr; bg.height = H * dpr; { const b = bg.getContext('2d'); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) b.drawImage(spr[0], x * pitch * dpr, y * pitch * dpr); }
  const draw = () => { ctx.clearRect(0, 0, W, H); ctx.drawImage(bg, 0, 0, W, H); for (let i = 0; i < buf.length; i++) { const v = buf[i]; if (v) ctx.drawImage(spr[v], (i % w) * pitch, Math.floor(i / w) * pitch, pitch, pitch); } };
  const show = (fn) => { clear(); fn(); draw(); };
  const wipeIn = async (fn) => { if (RM()) { show(fn); return; } clear(); fn(); const full = buf.slice(); for (let c = 0; c <= w; c += 8) { buf.fill(0); for (let y = 0; y < h; y++) for (let x = 0; x < Math.min(c, w); x++) buf[y * w + x] = full[y * w + x]; for (let y = 0; y < h; y++) px(Math.min(c, w - 1), y, 2); draw(); await wait(16); } buf.set(full); draw(); };
  const flash = async (fn, n = 3, ms = 160) => { if (RM()) { show(fn); return; } for (let i = 0; i < n; i++) { clear(); draw(); await wait(ms * 0.5); show(fn); await wait(ms); } };
  show(() => { small(cfg.machine || '', 64, 4, 2, 'c'); big('BALL ' + (cfg.ball || 1), 64, 19, 13, 3); });
  return {
    kind: 'dmd',
    frame(lab, val, k, mult) { show(() => { small(lab, 64, 3, mult > 1 ? 3 : 2, 'c'); big(String(val), 64, 17, 15); const bw = Math.round(120 * Math.min(1, Math.max(0, k))); for (let x = 0; x < bw; x++) px(4 + x, 29, 1); }); },
    async show(n) {
      switch (n.t) {
        case 'warn': await wipeIn(() => { frame(0, 0, 127, 31, 1); skull(6, 13); big('WARNING', 66, 14, 15); small('CAREFUL', 66, 24, 2, 'c'); }); await wait(1400); break;
        case 'danger': await flash(() => { frame(0, 0, 127, 31, 3); frame(2, 2, 125, 29, 1); skull(6, 13); skull(117, 13); big('DANGER', 64, 13, 16); small('NEXT ONE TILTS', 64, 24, 3, 'c'); }, 4, 170); await wait(900); break;
        case 'tilt': await flash(() => { big('TILT', 64, 13, 22); small(n.sub || 'BONUS LOST', 64, 25, 2, 'c'); }, 3, 220); await wait(800); break;
        case 'turn': await wipeIn(() => { small('PLAYER ' + n.p, 64, 3, 2, 'c'); big(asc(n.name), 64, 16, 15); small('BALL ' + (n.ball || 1), 64, 25, 2, 'c'); }); await wait(1400); break;
        case 'again': await flash(() => { big('SHOOT AGAIN', 64, 15, 15); }, 3, 200); await wait(1000); break;
        case 'mode': await wipeIn(() => { small('MODE STARTED', 64, 3, 2, 'c'); big(asc(n.name), 64, 17, 15); frame(10, 27, 117, 27, 1); }); await wait(1500); break;
        case 'mb': { const N = RM() ? 1 : 18; for (let i = 0; i < N; i++) { show(() => { big('MULTIBALL', 64, 13, 16); for (let k = 0; k < 3; k++) ball(48 + k * 12, 24 - Math.abs(Math.sin((i + k * 2) * 0.6)) * 3); }); await wait(70); } await wait(800); break; }
        case 'hurry': { const steps = RM() ? 1 : 30; for (let i = 0; i <= steps; i++) { const v = qz(n.from - (n.from - n.to) * i / steps, n.from); show(() => { small('HURRY-UP', 64, 2, 2, 'c'); big(n.f ? n.f(v) : fmt(v), 64, 15, 15); const bw = Math.round(120 * (1 - i / steps)); for (let x = 0; x < bw; x++) { px(4 + x, 26, 2); px(4 + x, 27, 2); } }); await wait(Math.max(40, (n.secs || 2.4) * 1000 / steps)); } await wait(300); break; }
        case 'ballover': await wipeIn(() => { big('BALL ' + n.ball, 64, 13, 16); small(n.next ? n.next + ' IS UP' : 'BALL OVER', 64, 25, 2, 'c'); }); await wait(1300); break;
        case 'match': { for (let i = 0; i < 12 && !RM(); i++) { show(() => { small('MATCH', 64, 3, 2, 'c'); big(String((i * 30) % 100).padStart(2, '0'), 64, 17, 18); }); await wait(70 + i * 8); }
          const m = n.matched && n.matched.length; const f = () => { small(m ? 'MATCH!' : 'NO MATCH', 64, 3, 3, 'c'); big(String(n.n).padStart(2, '0'), 64, 15, 18); small(m ? n.matched[0] + ' MATCHED' : 'GAME OVER', 64, 26, 2, 'c'); };
          if (m) await flash(f, 3, 200); else show(f); await wait(n.hold || 1800); break; }
      }
    },
  };
}

// ===================== Modern: LCD panel =====================
const ICON = {
  warn: '<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M12 10v5M12 18v.4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  skull: '<svg viewBox="0 0 24 24"><path d="M12 3c-5 0-8 3.4-8 7.6 0 2.6 1.3 4.4 3 5.4V20h10v-4c1.7-1 3-2.8 3-5.4C20 6.4 17 3 12 3z" fill="currentColor"/><circle cx="8.8" cy="11" r="2" fill="#0b1020"/><circle cx="15.2" cy="11" r="2" fill="#0b1020"/></svg>',
  ball: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#c8d0da"/><circle cx="9.5" cy="9" r="3" fill="#fff" opacity=".85"/></svg>',
};
function lcdPanel(host, cfg) {
  host.classList.add('lcdp'); host.style.setProperty('--acc', cfg.accent || '#38d0ff');
  host.innerHTML = `<div class="lcdp-glass"><div class="lcdp-stage"></div></div>`;
  const stage = host.querySelector('.lcdp-stage');
  const put = (html, cls) => { const c = el('div', 'lcdp-card ' + (cls || ''), html); stage.querySelectorAll('.lcdp-card').forEach((o) => { o.classList.add('out'); setTimeout(() => o.remove(), 300); }); stage.appendChild(c); return c; };
  let bc = null;
  put(`<div class="lc-top">${esc(cfg.machine || '')}</div><div class="lc-big lc-dim">Ball ${cfg.ball || 1}</div>`, 'rest');
  return {
    kind: 'modern',
    frame(lab, val, k, mult) { if (!bc || !bc.isConnected) bc = put(`<div class="lc-top"></div><div class="lc-big gold lc-num"></div><div class="lc-bar"><i></i></div>`, 'gold'); bc.querySelector('.lc-top').textContent = lab; bc.querySelector('.lc-num').textContent = val; bc.querySelector('.lc-bar i').style.width = Math.round(100 * Math.min(1, Math.max(0, k))) + '%'; bc.classList.toggle('pop', mult > 1); },
    async show(n) {
      let c;
      switch (n.t) {
        case 'warn': put(`<div class="lc-ico amber">${ICON.warn}</div><div class="lc-big amber">Warning</div><div class="lc-pips"><i class="on"></i><i></i><i></i></div>`, 'amber'); await wait(1600); break;
        case 'danger': put(`<div class="lc-ico red pulse">${ICON.skull}</div><div class="lc-big red">Danger</div><div class="lc-sub">next warning tilts</div><div class="lc-pips red"><i class="on"></i><i class="on"></i><i class="blink"></i></div>`, 'red'); await wait(1800); break;
        case 'tilt': put(`<div class="lc-big red huge glitch">TILT</div><div class="lc-sub">${esc(n.sub || 'bonus lost')}</div>`, 'red tilt'); await wait(1600); break;
        case 'turn': put(`<div class="lc-top">Player ${n.p} \u00b7 Ball ${n.ball || 1}</div><div class="lc-big" style="color:${esc(n.color || 'var(--acc)')}">${esc(n.name)}</div><div class="lc-sub">${esc(n.sub || 'your shot')}</div>`, 'slide'); await wait(1500); break;
        case 'again': put(`<div class="lc-big gold">Shoot again</div><div class="lc-sub">extra ball</div>`, 'gold shine'); await wait(1800); break;
        case 'mode': put(`<div class="lc-top">Mode started</div><div class="lc-big gold">${esc(n.name)}</div><div class="lc-sub">${esc(n.sub || '')}</div>`, 'gold shine'); await wait(1800); break;
        case 'mb': put(`<div class="lc-balls">${ICON.ball}${ICON.ball}${ICON.ball}</div><div class="lc-big acc">Multiball</div><div class="lc-sub">${esc(n.sub || '3 free cards')}</div>`, 'acc'); await wait(2000); break;
        case 'hurry': { c = put(`<div class="lc-ring"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="19" class="bg"/><circle cx="22" cy="22" r="19" class="fg"/></svg></div><div class="lc-top">Hurry-up</div><div class="lc-big gold lc-num">${fmt(n.from)}</div>`, 'gold hurry');
          const num = c.querySelector('.lc-num'), fg = c.querySelector('.fg'), L = 2 * Math.PI * 19, dur = (n.secs || 2.4) * 1000 * K; fg.style.strokeDasharray = L;
          if (RM()) { num.textContent = n.f ? n.f(n.to) : fmt(n.to); fg.style.strokeDashoffset = L; await wait(800); break; }
          await new Promise((res) => { const t0 = performance.now(); const f = (now) => { const k = Math.min(1, (now - t0) / dur), v = qz(n.from - (n.from - n.to) * k, n.from); num.textContent = n.f ? n.f(v) : fmt(v); fg.style.strokeDashoffset = (L * k).toFixed(1); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
          await wait(400); break; }
        case 'ballover': put(`<div class="lc-top">Ball over</div><div class="lc-big">Ball ${n.ball}</div><div class="lc-sub">${n.next ? esc(n.next) + ' is up' : ''}</div>`, 'slide'); await wait(1300); break;
        case 'match': { c = put(`<div class="lc-top">Match</div><div class="lc-big lc-num huge">00</div><div class="lc-sub lc-who"></div>`, 'acc');
          const num = c.querySelector('.lc-num'); for (let i = 0; i < 14 && !RM(); i++) { num.textContent = String((i * 30) % 100).padStart(2, '0'); await wait(55 + i * 8); }
          num.textContent = String(n.n).padStart(2, '0'); const m = n.matched && n.matched.length; c.querySelector('.lc-who').textContent = m ? n.matched.join(', ') + ' matched' + (n.credit ? ' \u00b7 ' + n.credit : '') : 'no match'; if (m) c.classList.add('pop', 'gold');
          await wait(n.hold || 1800); break; }
      }
    },
  };
}

const MAKE = { em: emPanel, ss: ssPanel, dmd: dmdPanel, modern: lcdPanel };
// Make a panel for an era inside host. cfg: { machine, players, balls, p, ball, warn, accent }
export function eraPanel(era, host, cfg) { eraCss(); return (MAKE[era] || MAKE.dmd)(host, cfg || {}); }
// k: time scale (1 = normal, smaller for fast bots); fast: draw final frames only (reduced motion / instant)
export function eraTiming(k, fast) { K = k || 1; FAST = !!fast; }
export const ERA_KINDS = Object.keys(MAKE);
