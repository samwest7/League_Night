// New EM look (beta, hidden). Turned on with ?look=em in the address, off with ?look=off.
// Nothing here runs unless the look is on, so the current game is unchanged for everyone else.
import kitCss from './kit/league-night.css?inline';
import themeCss from './theme.css?inline';
import './bundle.js';
import { HOME_ART } from './homeArt.js';

const KEY = 'ln_look';
export const BETA = !!(import.meta.env && import.meta.env.VITE_LOOK === 'em');
export function emOn() {
  try {
    const m = /[?&#]look=(em|off)\b/.exec(location.search + location.hash);
    if (m) localStorage.setItem(KEY, m[1] === 'em' ? 'em' : '');
    // the beta and preview builds always show the new look; the old look is the main game
    if (BETA) return true;
    return localStorage.getItem(KEY) === 'em';
  } catch (e) { return false; }
}
export function setEm(on) { try { localStorage.setItem(KEY, on ? 'em' : ''); } catch (e) {} }

let applied = false;
export function applyEm() {
  if (applied) return; applied = true;
  const st = document.createElement('style'); st.id = 'em-kit'; st.textContent = kitCss; document.head.appendChild(st);
  // the game's theme goes last, after the game's own styles, so it wins
  const th = document.createElement('style'); th.id = 'em-theme'; th.textContent = themeCss; document.body.appendChild(th);
  document.body.classList.add('lk-em');
  // the opening is coming: hide the page underneath until it is up, so the old screen never flashes
  let seen = false; try { seen = sessionStorage.getItem('ln_open') === '1'; } catch (e) {}
  if (!seen) { const c = document.createElement('div'); c.id = 'em-cover'; c.style.cssText = 'position:fixed;inset:0;z-index:9998;background:#140a12'; document.body.appendChild(c); setTimeout(() => c.remove(), 4000); }
  // menus chime: a struck bell on every button press outside the table
  // only on a real press of a button (a click, not a touch or a scroll), and not while flicking through the machines
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button,a[href],[data-h],[data-a]');
    if (!b || b.disabled || b.closest('#table') || b.closest('#em-open') || b.closest('.barwall') || b.closest('.lobms')) return;
    emChime();
  }, true);
}
let chimeCtx = null;
export function emChime() {
  try {
    if (localStorage.getItem('ln_settings') && JSON.parse(localStorage.getItem('ln_settings')).sound === false) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    chimeCtx = emAudio || chimeCtx || new AC(); if (chimeCtx.state === 'suspended') chimeCtx.resume();
    const c = chimeCtx, t = c.currentTime, f = [1046.5, 1318.5, 1568][(chimeN++) % 3];
    // a struck bell: fundamental plus two inharmonic partials, fast attack, long ring
    [[1, 0.16], [2.76, 0.05], [5.4, 0.02]].forEach(([m, g]) => {
      const o = c.createOscillator(), v = c.createGain(); o.type = 'sine'; o.frequency.value = f * m;
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.004); v.gain.exponentialRampToValueAtTime(0.0001, t + (m === 1 ? 0.9 : 0.35));
      o.connect(v); v.connect(c.destination); o.start(t); o.stop(t + 1);
    });
  } catch (e) {}
}
let chimeN = 0;

// The opening: waits on "Tap to insert coin" (that tap also unlocks sound), once per visit.
export let emAudio = null;
export function emOpening(done) {
  let seen = false; try { seen = sessionStorage.getItem('ln_open') === '1'; } catch (e) {}
  if (seen || !window.LeagueNightOpening) { const c = document.getElementById('em-cover'); if (c) c.remove(); done(); return; }
  const home = document.querySelector('.em-home'); if (home) home.classList.add('em-intro');
  const cov = document.getElementById('em-cover');
  const op = window.LeagueNightOpening.play(document.body, {
    menu: false,
    onDone: () => {
      emAudio = op.ctx || null;
      try { sessionStorage.setItem('ln_open', '1'); } catch (e) {}
      done();
      handOff(op);
    },
  });
  op.el.id = 'em-open'; if (cov) setTimeout(() => cov.remove(), 30);
}
// The opening's last frame glides into the home screen's header, then the buttons rise in.
function handOff(op) {
  const home = document.querySelector('.em-home');
  const from = op.el.querySelector('[style*="top: 372px"]') || op.el.querySelector('div > div:nth-child(2)');
  const to = home && home.querySelector('.em-art [role=img]');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finish = () => { if (home) { home.classList.remove('em-intro'); home.classList.add('em-in'); setTimeout(() => home.classList.remove('em-in'), 1200); } };
  if (!from || !to || still) { finish(); return; }
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const k = b.width / a.width, dx = b.left - a.left * k, dy = b.top - a.top * k;
  const w = op.el; w.style.transformOrigin = '0 0'; w.style.background = 'transparent';
  // keep only the part that becomes the header: everything below the red line is cut away as it shrinks
  const hero = home.querySelector('.em-hero').getBoundingClientRect();
  const cut = Math.max(0, w.clientHeight - (hero.bottom - dy) / k);
  w.style.clipPath = 'inset(0 0 0 0)';
  w.style.transition = 'transform .7s cubic-bezier(.3,.1,.2,1), clip-path .7s cubic-bezier(.3,.1,.2,1)';
  requestAnimationFrame(() => requestAnimationFrame(() => { w.style.transform = `translate(${dx}px,${dy}px) scale(${k})`; w.style.clipPath = `inset(0 0 ${cut}px 0)`; }));
  setTimeout(() => { w.style.transition = 'opacity .25s'; w.style.opacity = '0'; finish(); }, 720);
  setTimeout(() => op.remove(), 1000);
}
export function emSound(name) { try { if (emAudio && window.LeagueNight) window.LeagueNight.playSound(emAudio, name); } catch (e) {} }

const B = (label, h, kind, extra) => `<button type="button" class="ln-btn${kind ? ' ln-btn--' + kind : ''} em-b" data-h="${h}"${extra || ''}>${label}</button>`;

// Main menu in the new look. `x` carries the bits the game already knows how to draw.
export function emHomeHtml(x) {
  const resume = x.resume ? `<button type="button" class="em-resume" data-h="${x.resume.h}">
      <svg width="52" height="36" viewBox="-54 -1 108 68" aria-hidden="true"><rect x="-52" y="0" width="104" height="66" fill="#8fd0cc" stroke="#c9ced6" stroke-width="4"/><path d="M-50 44 q8 -7 17 0 t17 0 t17 0 t17 0 t17 0 t15 0 V64 H-50 Z" fill="#17777a"/><path d="M-28 30 H28 L22 44 H-22 Z" fill="#c8321f" stroke="#1d2340" stroke-width="2"/><rect x="-16" y="20" width="32" height="10" fill="#f3b530" stroke="#1d2340" stroke-width="2"/><rect x="-4" y="9" width="8" height="11" fill="#c8321f" stroke="#1d2340" stroke-width="2"/></svg>
      <span><b>${x.resume.t}</b>${x.resume.s}</span></button>${x.resume.discard ? `<button type="button" class="em-link" data-h="${x.resume.discard}">Discard it</button>` : ''}` : '';
  return `<div class="em-home">
  <div class="em-hero" aria-hidden="true"><div class="em-art">${HOME_ART}</div></div>
  <h1 class="em-sr">League Night</h1>
  <div class="em-paper"><div class="em-stack">
    ${resume}
    ${B('Play', 'play', '', ' style="height:60px;border-radius:30px;font-size:25px"')}
    ${B('City Tour', 'testbench', 'gold', ' style="height:50px;border-radius:25px;font-size:20px"')}
    <div class="em-row">${x.daily ? B('Challenges' + (x.streak ? ` <span class="em-badge">${x.streak}</span>` : ''), 'daily', 'cream') : ''}${x.site ? B('Friends' + (x.friendBadge ? ` <span class="em-badge">${x.friendBadge}</span>` : ''), 'friends', 'cream') : ''}</div>
    ${x.site ? `<div class="em-row">${B('Leagues', 'leagues', 'cream')}${B('Trophies', 'collection', 'cream')}</div>` : ''}
    <div class="em-row">${B('How to play', 'rules', 'cream')}${B('Settings', 'more', 'cream')}</div>
    <div class="em-row em-small">${x.site ? B('Leaderboard', 'leaders', 'cream') : ''}${B('Send feedback', 'fbhome', 'cream')}</div>
    ${x.extra || ''}
    <p class="em-foot">Beta, version ${x.ver}. <button type="button" class="em-lnk" data-h="changes">What\u2019s new</button></p>
    <p class="em-foot em-foot2">New look beta. ${BETA ? (location.hostname.endsWith('flippergames.ca') ? '<a class="em-lnk" href="/league-night/">Open the main game</a>' : '') : '<button type="button" class="em-lnk" data-h="emoff">Back to the old look</button>'}</p>
  </div></div>
  <div class="em-rail l"></div><div class="em-rail r"></div></div>`;
}

// Styles for the parts of the new look that live in the game, not in the kit.
export const EM_CSS = `
body.lk-em{background:var(--teal)}
body.lk-em #home{background:var(--cream);font-family:Jost,sans-serif;color:var(--ink)}
.em-home{position:relative;min-height:100%;background:var(--cream)}
.em-hero{position:relative;height:350px;overflow:hidden;background:#17777a}
.em-art{position:absolute;left:50%;top:0;width:390px;height:844px;margin-left:-195px}
.em-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.em-paper{position:relative;border-top:8px solid var(--red);background:var(--cream);padding-bottom:28px}
.em-paper::before{content:'';position:absolute;left:0;right:0;top:4px;height:3px;background:var(--ink)}
.em-stack{max-width:420px;margin:0 auto;padding:24px 26px 0;display:flex;flex-direction:column;gap:13px}
.em-row{display:flex;gap:10px}.em-row:empty{display:none}
.em-row .ln-btn{flex:1;height:48px;border-radius:24px;font-size:17px;padding:0 10px;min-width:0}
.em-small .ln-btn{height:40px;font-size:15px}
.em-b{width:100%}
.em-badge{display:inline-block;min-width:20px;height:20px;border-radius:10px;background:var(--red);color:var(--ivory);font-size:12px;line-height:20px;vertical-align:2px;border:2px solid var(--ink)}
.em-resume{display:flex;align-items:center;gap:12px;min-height:62px;border-radius:14px;border:3px solid var(--ink);background:var(--ink);color:var(--ivory);padding:6px 14px;text-align:left;font:500 14px/19px Jost,sans-serif;cursor:pointer}
.em-resume svg{flex:none}.em-resume b{display:block;font:400 17px/22px 'Alfa Slab One',serif}
.em-link{background:none;border:0;color:var(--red-ink);font:600 14px Jost,sans-serif;text-decoration:underline;margin-top:-6px;cursor:pointer}
.em-foot{text-align:center;font:600 14px/18px Jost,sans-serif;color:var(--muted);margin:4px 0 0}.em-foot2{font-weight:500;font-size:13px;margin-top:-6px}
.em-lnk{background:none;border:0;padding:0;font:inherit;color:var(--red-ink);text-decoration:underline;cursor:pointer}
.em-rail{position:fixed;top:0;bottom:0;width:8px;background:repeating-linear-gradient(90deg,#7d4a22 0 3px,#935a2c 3px 6px,#86501f 6px 8px);z-index:5;pointer-events:none}
.em-rail.l{left:0;border-right:2px solid #3a200d}.em-rail.r{right:0;border-left:2px solid #3a200d}
.em-extra{display:flex;flex-direction:column;gap:10px}
.em-intro .em-paper{transform:translateY(100vh)}
.em-in .em-paper{animation:emRise .5s cubic-bezier(.2,.7,.3,1) both}
.em-in .em-stack>*{animation:emRise .5s cubic-bezier(.2,.7,.3,1) both}
.em-in .em-stack>*:nth-child(2){animation-delay:.08s}.em-in .em-stack>*:nth-child(3){animation-delay:.16s}.em-in .em-stack>*:nth-child(4){animation-delay:.24s}.em-in .em-stack>*:nth-child(5){animation-delay:.32s}.em-in .em-stack>*:nth-child(n+6){animation-delay:.4s}
@keyframes emRise{from{transform:translateY(60px);opacity:0}to{transform:none;opacity:1}}
@media (prefers-reduced-motion:reduce){.em-in .em-paper,.em-in .em-stack>*{animation:none}}
.em-extra .hb,.em-extra .instb{font-family:Jost,sans-serif}
`;
