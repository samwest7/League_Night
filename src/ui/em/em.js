// The game's look (the EM-era kit: cream paper, ink, teal). Since v0.54 it is the only look; the classic look retired.
import kitCss from './kit/league-night.css?inline';
import themeCss from './theme.css?inline';
import './bundle.js';
import { INTRO_CSS } from './intro.js';
import { mountPlayfield, KIT_OPEN_CSS } from './kitOpen.js';
import { audioCtx, audioOut, withAudio, kitMixer } from '../audio.js';

// the test build (/league-night-beta/): City Tour unlocked
export const TOUR_ON = !!(import.meta.env && import.meta.env.VITE_TOUR === '1');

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
// v0.51: the bell counter went missing in batch 2 (v0.49), so every menu chime threw inside withAudio and was silent
let chimeN = 0;
export function emChime() {
  try { if (localStorage.getItem('ln_settings') && JSON.parse(localStorage.getItem('ln_settings')).sound === false) return; } catch (e) {}
  withAudio((c) => {
    const t = c.currentTime + 0.01, f = [1046.5, 1318.5, 1568][(chimeN++) % 3], out = audioOut();
    // a struck bell: fundamental plus two inharmonic partials, fast attack, long ring
    [[1, 0.16], [2.76, 0.05], [5.4, 0.02]].forEach(([m, g]) => {
      const o = c.createOscillator(), v = c.createGain(); o.type = 'sine'; o.frequency.value = f * m;
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.004); v.gain.exponentialRampToValueAtTime(0.0001, t + (m === 1 ? 0.9 : 0.35));
      o.connect(v); v.connect(out); o.start(t); o.stop(t + 1);
    });
  });
}
// The opening (Sam, Dec 24): it plays on the home page itself. The banner fills the screen with the little
// playfield under the logo (intro.js); a tap drops the coin, the plunger fires, the ball orbits, pops the
// bumpers and sinks in the saucer while the reels land on LEAGUE NIGHT where they already sit, then the
// banner's bottom edge rises over the playfield to its normal height. The logo never moves or rescales.
export let emAudio = null;
const sndOn = () => { try { const v = localStorage.getItem('ln_settings'); return !(v && JSON.parse(v).sound === false); } catch (e) { return true; } };
function audio() { if (!sndOn()) return null; emAudio = audioCtx(); return emAudio; }
function play(ev) { if (!sndOn() || !window.LeagueNightOpening) return; withAudio((c) => { const k = kitMixer(); if (k) k.run(ev, c.currentTime + 0.02); }); }
const STRIP = 'ABCDEFGHIJKLMNOPRSTUVWXYZ';
// Spin the logo's reels like a slot machine; they stop left to right, top row then bottom, and land on the
// letters they started with. Returns a promise for when the last reel settles. Easter egg hook: emLogo.onTap.
export const emLogo = { onTap: null, busy: false };
export function emSpinReels(logo, opt) {
  opt = opt || {};
  const cells = logo ? [...logo.querySelectorAll('.c-reels span')] : [];
  if (!cells.length || emLogo.busy) return Promise.resolve();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  emLogo.busy = true; logo.classList.add('cspin'); try { window.__lnSpun = (window.__lnSpun || 0) + 1; } catch (e) {}
  const H = cells[0].getBoundingClientRect().height || 38, base = opt.base || 650, step = opt.step || 115;
  const ev = [], done = [];
  cells.forEach((el, i) => {
    const fin = el.dataset.l || el.textContent; el.dataset.l = fin;
    const n = 14 + i * 2, seq = [];
    for (let k = 0; k < n; k++) seq.push(STRIP[(Math.random() * STRIP.length) | 0]);
    seq.push(fin);
    el.innerHTML = `<i class="c-strip">${seq.map((c) => `<b>${c}</b>`).join('')}</i>`;
    const strip = el.firstChild, end = -(seq.length - 1) * H, t = base + i * step;
    const an = strip.animate([{ transform: 'translateY(0)', filter: 'blur(1.2px)' }, { offset: 0.8, filter: 'blur(1px)' }, { transform: `translateY(${end}px)`, filter: 'blur(0)' }],
      { duration: t, easing: opt.easing || 'cubic-bezier(.2,.62,.28,1.06)', fill: 'forwards' });
    ev.push([t / 1000 - 0.03, 'knock', 0.35 + (i % 2) * 0.1], [t / 1000 - 0.02, 'click', 0.5]);
    done.push(an.finished.catch(() => {}).then(() => { el.textContent = fin; el.classList.add('cland'); setTimeout(() => el.classList.remove('cland'), 260); }));
  });
  for (let k = 0; k < base / 1000 + cells.length * step / 1000; k += 0.055) ev.push([k, 'click', opt.ratchet || 0.12]); // the spin's ratchet
  if (!opt.quiet) play(ev);
  return Promise.all(done).then(() => { emLogo.busy = false; logo.classList.remove('cspin'); if (opt.win !== false) play([[0, 'chime', 783.99, 0.22], [0.1, 'chime', 1046.5, 0.25], [0.2, 'chime', 1318.51, 0.28]]); });
}
// tap the banner logo: spin (or whatever a later easter egg wants)
document.addEventListener('click', (e) => {
  const logo = e.target.closest && e.target.closest('.c-logo'); if (!logo || document.body.classList.contains('c-intro')) return;
  if (held) { held = false; return; }
  if (emLogo.onTap && emLogo.onTap(logo, e) === true) return;
  emSpinReels(logo);
});
export function emOpening(done, o) {
  o = o || {};
  let seen = false; try { seen = !o.replay && sessionStorage.getItem('ln_open') === '1'; } catch (e) {}
  if (o.replay && (document.body.classList.contains('c-intro') || document.body.classList.contains('c-in'))) return;
  const cov = () => { const c = document.getElementById('em-cover'); if (c) c.remove(); };
  const hero = document.querySelector('.c-home .c-hero');
  if (seen || !hero || matchMedia('(prefers-reduced-motion: reduce)').matches) { cov(); try { sessionStorage.setItem('ln_open', '1'); } catch (e) {} done(); return; }
  const B = document.body; B.classList.add('c-intro'); if (o.replay) B.classList.add('c-drop');
  // the playfield under the logo; a full-screen tap target and the "insert coin" pill
  let gone = false, started = false;
  const pf = mountPlayfield(hero, { onEnd: () => finish(), sound: sndOn() });
  const hit = document.createElement('button'); hit.type = 'button'; hit.className = 'ci-hit'; hit.setAttribute('aria-label', 'Tap to insert coin');
  const go = document.createElement('div'); go.className = 'ci-go'; go.textContent = 'Tap to insert coin';
  B.append(hit, go); cov();
  // before the coin: the reels read INSERT / 1COIN (Sam), then the coin spins them to LEAGUE NIGHT
  const insertCoin = () => { const cells = [...document.querySelectorAll('.c-home .c-reels span')]; const w = 'INSERT1COIN';
    if (cells.length !== w.length) return; cells.forEach((c, i) => { if (!c.dataset.l) c.dataset.l = c.textContent; if (!c.querySelector('.c-strip')) c.textContent = w[i]; }); };
  insertCoin();
  // a home re-render mid-intro would drop the playfield: put it back in the new banner
  const reattach = () => { if (gone) return; if (!pf.el.isConnected) { const h = document.querySelector('.c-home .c-hero'); if (h) h.appendChild(pf.el); } };
  const mo = new MutationObserver(reattach); const homeEl = document.getElementById('home'); if (homeEl) mo.observe(homeEl, { childList: true, subtree: true }); // same frame, before paint
  const keep = setInterval(reattach, 120);
  const finish = () => {
    if (gone) return; gone = true; clearInterval(keep); mo.disconnect(); try { sessionStorage.setItem('ln_open', '1'); } catch (e) {}
    document.querySelectorAll('.c-reels .c-strip').forEach((st) => st.getAnimations().forEach((an) => { try { an.finish(); } catch (e) {} }));
    hit.remove(); go.remove();
    B.classList.add('c-in'); B.classList.remove('c-intro', 'c-run', 'c-drop');
    setTimeout(() => { B.classList.remove('c-in'); pf.remove(); document.dispatchEvent(new Event('em-intro-done')); }, 1300); done();
  };
  const begin = () => {
    started = true; go.classList.add('ci-run'); hit.setAttribute('aria-label', 'Skip the opening'); audio();
    pf.start(); B.classList.add('c-run');
    // the reels spin from the coin and land in the kit's rhythm: LEAGUE from 1.35 s, NIGHT from 2.02 s
    const logo = document.querySelector('.c-logo'); if (logo) logo.classList.add('clit');
    emSpinReels(logo, { base: 1350, step: 110, win: false, quiet: true, easing: 'cubic-bezier(.3,.5,.3,1.04)' });
  };
  hit.addEventListener('click', () => { if (started) { pf.skip(); return; } begin(); }); // a second tap skips
  if (o.replay) { go.remove(); setTimeout(() => { if (!gone && !started) begin(); }, 520); }
}
// Easter egg: press and hold the banner logo to drop the playfield back down and play a ball (no coin needed)
let holdT = 0, held = false;
document.addEventListener('pointerdown', (e) => {
  const logo = e.target.closest && e.target.closest('.c-home .c-logo'); if (!logo || document.body.classList.contains('c-intro')) return;
  clearTimeout(holdT); held = false;
  holdT = setTimeout(() => { held = true; emOpening(() => {}, { replay: true }); }, 650);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => document.addEventListener(n, () => clearTimeout(holdT)));
export function emSound(name) { if (!sndOn() || !window.LeagueNightOpening) return; withAudio((c) => { const k = kitMixer(), ev = window.LeagueNightOpening.game[name]; if (k && ev) k.run(ev, c.currentTime + 0.03); }); }

// Styles for the parts of the new look that live in the game, not in the kit.
export const EM_CSS = INTRO_CSS + KIT_OPEN_CSS + `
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


/* the opening on the home page (no shift, no rescale) */
.c-logo{cursor:pointer;-webkit-tap-highlight-color:transparent}
.c-reels span{position:relative;overflow:hidden}
.c-strip{position:absolute;left:0;right:0;top:0;display:block;font-style:normal;will-change:transform}
.c-strip b{display:block;height:38px;font-weight:400}
.c-reels span.cland{animation:cLand .26s ease-out}
@keyframes cLand{0%{box-shadow:inset 0 5px 4px -3px rgba(40,20,5,.65),inset 0 -5px 4px -3px rgba(40,20,5,.65),0 0 0 2px #ffd166}100%{box-shadow:inset 0 5px 4px -3px rgba(40,20,5,.65),inset 0 -5px 4px -3px rgba(40,20,5,.65)}}
.c-logo.clit{animation:cLit 1.6s steps(8) 1}
@keyframes cLit{0%,100%{box-shadow:0 0 0 3px var(--ink)}12%,37%,62%,87%{box-shadow:0 0 0 3px var(--ink),0 0 18px 4px #ffd166}}
body.c-intro .c-home .c-hero{height:100vh;height:100dvh}
body.c-intro .c-tb{opacity:0}
body.c-intro .em-paper{transform:translateY(100vh)}
body.c-in .c-home .c-hero{animation:cRaise .75s cubic-bezier(.45,0,.2,1) both}
@keyframes cRaise{from{height:100vh;height:100dvh}to{height:226px}}
body.c-in .c-tb{animation:cFade .5s .5s both}@keyframes cFade{from{opacity:0}to{opacity:1}}
body.c-in .em-paper{animation:emRise .6s .35s cubic-bezier(.2,.7,.3,1) both}
body.c-in .em-stack>*{animation:emRise .5s cubic-bezier(.2,.7,.3,1) both}
body.c-in .em-stack>*:nth-child(1){animation-delay:.45s}body.c-in .em-stack>*:nth-child(2){animation-delay:.52s}body.c-in .em-stack>*:nth-child(3){animation-delay:.59s}body.c-in .em-stack>*:nth-child(n+4){animation-delay:.66s}
@keyframes cPulse{50%{transform:scale(1.05)}}
@media (prefers-reduced-motion:reduce){body.c-in .c-home .c-hero,body.c-in .em-paper,body.c-in .em-stack>*{animation:none}}

/* ---- new menus (direction C) ---- */
.c-home .c-hero{height:226px;background:repeating-conic-gradient(from 0deg at 50% 14%,#17777a 0deg 9deg,#1f8a8a 9deg 18deg)}
.c-hero .em-art{position:absolute;left:50%;top:84px;width:auto;height:auto;margin:0;transform:translateX(-50%)}
.c-logo{background:var(--ink);border:3px solid var(--chrome,#c9ced6);box-shadow:0 0 0 3px var(--ink);border-radius:14px;padding:8px 10px;display:flex;flex-direction:column;gap:5px;align-items:center}
.c-reels{display:flex;gap:4px}
.c-reels span{width:31px;height:38px;border-radius:4px;background:var(--cream);box-shadow:inset 0 5px 4px -3px rgba(40,20,5,.65),inset 0 -5px 4px -3px rgba(40,20,5,.65);font:400 26px/38px 'Alfa Slab One',serif;text-align:center;color:var(--ink)}
.c-reels span:nth-child(even){color:var(--red)}
.c-tb{position:absolute;top:16px;left:18px;right:18px;display:flex;justify-content:space-between;align-items:center;z-index:2}
.c-avatar{display:flex;align-items:center;gap:6px;background:var(--paper);border:2.5px solid var(--ink);border-radius:20px;padding:3px 10px 3px 3px;font:700 13px Jost,sans-serif;color:var(--ink);box-shadow:0 3px 0 var(--ink);cursor:pointer;max-width:60%;overflow:hidden;white-space:nowrap}
.c-avatar i{width:26px;height:26px;flex:none;border-radius:50%;background:var(--gold);border:2px solid var(--ink);font:400 11px/22px 'Alfa Slab One',serif;text-align:center;font-style:normal}
.c-iconbtn{flex:none;width:38px;height:38px;min-width:38px;min-height:38px;max-height:38px;aspect-ratio:1;box-sizing:border-box;border-radius:50%;background:var(--paper);border:2.5px solid var(--ink);box-shadow:0 3px 0 var(--ink);display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
.c-stack{padding:16px 20px 0;gap:11px}
.c-play{display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;min-height:64px;border:3px solid var(--ink);border-radius:32px;background:var(--red);color:var(--ivory);font:700 26px/26px Jost,sans-serif;box-shadow:0 4px 0 var(--ink);cursor:pointer;padding:6px 18px}
.c-play small{display:block;font:500 13px/16px Jost,sans-serif;opacity:.92;margin-top:2px}
.c-play:active,.c-card:active,.c-tile:active,.c-btn:active{transform:translateY(3px);box-shadow:none}
.c-card{display:flex;align-items:center;gap:11px;border:3px solid var(--ink);border-radius:16px;background:var(--paper);padding:9px 12px;box-shadow:0 4px 0 var(--ink);text-align:left;cursor:pointer;width:100%;color:var(--ink);font-family:Jost,sans-serif}
.c-card b{display:block;font:400 18px/21px 'Alfa Slab One',serif}
.c-card small{display:block;font:500 13px/16px Jost,sans-serif;color:var(--muted)}
.c-card .go,.c-li .go{display:inline-block;background:none;box-shadow:none;color:inherit}
.c-card .go{margin-left:auto;font:400 22px 'Alfa Slab One',serif;font-style:normal}
.c-card.gold{background:var(--gold)}.c-card.gold small{color:var(--ink)}
.c-card.ink{background:var(--ink);color:var(--ivory)}.c-card.ink small{color:#d9d2bd}
.c-card.c-soon{cursor:default;opacity:.92}.c-card.c-soon:active{transform:none;box-shadow:0 4px 0 var(--ink)}.c-soonb{margin-left:auto;flex:0 0 auto;background:var(--ink);color:var(--ivory);font:700 11px/1 Jost,sans-serif;letter-spacing:1px;text-transform:uppercase;border-radius:999px;padding:6px 9px;white-space:nowrap}
.c-card svg{flex:none}
.c-half{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.c-half .c-card{flex-direction:column;align-items:flex-start;gap:3px;padding:9px 11px}
.c-half .c-card b{font-size:16px;line-height:19px}
.c-badge{display:inline-block;min-width:20px;height:20px;border-radius:10px;background:var(--red);color:var(--ivory);font:700 12px/16px Jost,sans-serif;text-align:center;border:2px solid var(--ink);padding:0 4px;vertical-align:2px}
.c-badge.gold{background:var(--gold);color:var(--ink)}
.c-tiles{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px}
.c-tile{display:flex;flex-direction:column;align-items:center;gap:3px;background:var(--paper);border:2.5px solid var(--ink);border-radius:14px;padding:7px 2px 6px;font:700 12px Jost,sans-serif;color:var(--ink);box-shadow:0 3px 0 var(--ink);cursor:pointer;position:relative}
.c-tile .c-badge{position:absolute;top:-7px;right:-5px}
.c-live{display:flex;align-items:center;gap:8px;border:2.5px dashed var(--ink);border-radius:14px;padding:6px 10px;font:600 13px Jost,sans-serif;background:none;color:var(--ink);width:100%;text-align:left}
.c-live>i{width:10px;height:10px;border-radius:50%;background:var(--green,#3b8545);border:2px solid var(--ink);flex:none}
.c-live .c-mini{margin-left:auto}
.c-foot{display:flex;justify-content:center;gap:14px;font:600 12.5px Jost,sans-serif;color:var(--muted);margin:0}
.c-foot .em-lnk{color:var(--muted);text-decoration:none}.c-foot .em-lnk:last-child{color:var(--red-ink,#a3230f);text-decoration:underline}
.c-map{height:46px;border-radius:9px;border:2.5px solid var(--ink);background:#8fd0cc;overflow:hidden;flex:none;width:86px;display:block}
.c-mini{font:700 13px Jost,sans-serif;background:var(--paper);color:var(--ink);border:2.5px solid var(--ink);border-radius:16px;padding:5px 12px;box-shadow:0 2px 0 var(--ink);cursor:pointer}
.c-mini:disabled{opacity:.45;box-shadow:none}
.c-frs{margin-top:6px}
.c-frdim{border-style:dotted}.c-frdim>i{background:var(--paper)}.c-frdim .c-frt b{font-weight:500;color:#6b5644}
.c-mini .c-badge{margin-left:4px;vertical-align:0}
.wnext small{font-weight:500}
.pwbar{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 6px);transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:8px;max-width:calc(100% - 16px);background:#fff7e6;color:#1d2240;border:2.5px solid #1d2240;border-radius:14px;padding:5px 8px 5px 12px;font:500 13px Jost,sans-serif;box-shadow:0 3px 0 #1d2240}.pwbar[hidden]{display:none}.pwbar b{font-weight:700}.pwbar.go{background:#ffd84a}.pwbar button{border:2px solid #1d2240;border-radius:10px;background:#1d2240;color:#fff7e6;font:700 13px Jost,sans-serif;padding:3px 10px;cursor:pointer;white-space:nowrap}.pwbar button.alt{background:transparent;color:#1d2240}
.weye{display:inline-flex;align-items:center;gap:3px;margin-left:6px;background:#fff7e6;color:#1d2240;border:2px solid #1d2240;border-radius:12px;padding:0 7px;font:700 12px Jost,sans-serif;line-height:18px;vertical-align:middle;letter-spacing:0}
.cardx.cback{background:repeating-linear-gradient(135deg,#2a3a6a 0 8px,#22305a 8px 16px);border:2.5px solid #1a8f8f;box-shadow:none}
.cbpill{position:absolute;z-index:30;left:50%;top:50%;transform:translate(-50%,-50%);background:var(--paper,#fff7e6);color:var(--ink,#1d2240);border-radius:18px;padding:8px 18px;font:600 15px Jost,sans-serif;white-space:nowrap;box-shadow:0 2px 0 rgba(0,0,0,.25)}
#watchStop small,#watchJoin small{display:block}
#watchStop:not(.half){flex:1 1 100%}
.jcard{position:fixed;left:12px;right:12px;z-index:60;max-width:520px;margin:0 auto;background:var(--paper,#fff7e6);color:var(--ink,#1d2240);border-radius:22px;padding:18px 18px 16px;box-shadow:0 6px 0 rgba(0,0,0,.25),0 10px 30px rgba(0,0,0,.35)}
.jcard h3{margin:0 0 6px;font:600 24px Jost,sans-serif}
.jcard p{margin:0 0 14px;font:400 16px/1.45 Jost,sans-serif;opacity:.8}
.jcard .jbtns{display:flex;gap:12px}
.jcard .jbtns button{flex:1;padding:14px;border-radius:16px;font:600 19px Jost,sans-serif;border:3px solid var(--ink,#1d2240);background:#fff;color:var(--ink,#1d2240)}
.jcard .jbtns .pri{background:#c8361f;color:#fff;border-color:#8a2414}
.jcard .jbar{margin-top:14px;height:8px;border-radius:4px;background:#e8dcc6;overflow:hidden}
.jcard .jbar i{display:block;height:100%;background:#c8361f;animation:jqbar linear forwards}
@keyframes jqbar{from{width:100%}to{width:0}}
#oprog .wpill{color:var(--ink,#1d2240)}
.bsc .weye{position:absolute;right:6px;bottom:6px;margin:0}
.wpill{display:inline-flex;align-items:center;gap:6px;background:var(--paper,#fff7e6);color:var(--ink);border:2.5px solid var(--ink);border-radius:16px;padding:3px 12px;font:600 14px Jost,sans-serif;white-space:nowrap}
.c-live.c-fr{padding:9px 12px;margin-top:8px;font-size:14px}
.c-frt{display:flex;flex-direction:column;line-height:1.25;min-width:0}
.c-frt b{font-weight:600}
.c-frt small{color:#6b5644;font-size:12.5px;font-weight:500}
.c-frb{margin-left:auto;display:flex;gap:6px;flex:none}.c-live .c-frb .c-mini{margin-left:0}
.c-mini.gold,.fbtn.gold{background:var(--gold,#f3b530);color:var(--ink)}
/* screens on teal */
body.lk-em #home .c-scr{min-height:100%;padding:14px 18px 26px;display:flex;flex-direction:column;gap:11px;max-width:460px;margin:0 auto}
.c-scr.rays{background:repeating-conic-gradient(from 0deg at 50% 14%,#17777a 0deg 9deg,#1f8a8a 9deg 18deg)}
body.lk-em #home:has(.c-scr){background:repeating-conic-gradient(from 0deg at 50% 14%,#17777a 0deg 9deg,#1f8a8a 9deg 18deg)}
.c-top{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:34px}
.c-back{font:700 14px Jost,sans-serif;color:var(--ink);background:var(--paper);border:2.5px solid var(--ink);border-radius:18px;padding:5px 12px;box-shadow:0 3px 0 var(--ink);cursor:pointer}
.c-kick{font:700 11px Jost,sans-serif;letter-spacing:2.5px;color:var(--ivory)}
.c-ttl{font:400 40px/1 Yellowtail,cursive;color:var(--ivory);text-shadow:0 3px 0 var(--ink);margin:-6px 0 0;text-align:center}
.c-onteal{color:var(--ivory);text-align:center;font:500 13px/17px Jost,sans-serif;margin:0}
.em-lnk.light{color:var(--ivory)}
.c-panel{background:var(--cream);border:3px solid var(--ink);border-radius:16px;padding:11px 12px;box-shadow:0 4px 0 var(--ink);color:var(--ink);display:flex;flex-direction:column;gap:8px}
.c-ph{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.c-ph b{font:400 15px 'Alfa Slab One',serif;letter-spacing:1.5px}
.c-ph small{font:600 12px Jost,sans-serif;color:var(--muted)}
.c-ph .em-lnk{font:600 13px Jost,sans-serif}
.c-note{font:500 12.5px/16px Jost,sans-serif;color:var(--muted);margin:0}
.c-seg{display:flex;border:3px solid var(--ink);border-radius:24px;overflow:hidden;background:var(--paper);flex:1}
.c-seg button{flex:1;border:0;background:none;text-align:center;font:700 15px Jost,sans-serif;color:var(--ink);min-height:38px;cursor:pointer;padding:0 4px;border-radius:0!important;box-shadow:none!important;margin:0}
.c-seg>*+*{border-left:2px solid rgba(29,35,64,.25)!important}.c-seg>.on+*{border-color:transparent!important}.c-seg>.on{border-left-color:transparent!important}
.c-scr>.c-seg{flex:none}
.c-seg .on{background:var(--ink);color:var(--ivory)}
.c-seg button:disabled{opacity:.35}
.c-row{display:flex;gap:8px;align-items:center}
.c-row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}.c-row2>:only-child{grid-column:1/-1}
.c-lbl{font:700 11px Jost,sans-serif;letter-spacing:1px;text-transform:uppercase;color:var(--muted)}
.c-in{width:100%;font:600 16px Jost,sans-serif;border:2.5px solid var(--ink);border-radius:12px;padding:8px 11px;background:var(--paper);color:var(--ink);box-sizing:border-box}
.c-in.code{text-transform:uppercase;letter-spacing:2px;font-family:'Alfa Slab One',serif}
.c-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border:3px solid var(--ink);border-radius:22px;background:var(--red);color:var(--ivory);font:700 16px Jost,sans-serif;box-shadow:0 3px 0 var(--ink);padding:4px 16px;cursor:pointer;white-space:nowrap}
.c-btn.cream{background:var(--paper);color:var(--ink)}
.c-slots{display:flex;gap:7px}
.c-slots.n5{gap:4px}
.c-slot{flex:1;min-width:0;border:2.5px solid var(--ink);border-radius:11px;background:var(--paper);overflow:hidden;position:relative;cursor:pointer;padding:0;text-align:center;color:var(--ink)}
.c-slot .gl{height:66px;display:flex;align-items:flex-end;justify-content:center;background:#2b2f45;border-bottom:2.5px solid var(--ink);overflow:hidden}
.c-slot .gl svg{height:112px;width:auto;display:block;margin-bottom:-46px}
.c-slots.n5 .c-slot .gl{height:54px}.c-slots.n5 .c-slot .gl svg{height:92px;margin-bottom:-38px}
.c-slot.rnd .gl{align-items:center;background:repeating-linear-gradient(45deg,#e9dfc2 0 8px,#f3ead0 8px 16px)}
.c-slot .nm{font:400 11.5px/13px 'Alfa Slab One',serif;padding:4px 3px 1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-slot .gc{font:600 10px/12px Jost,sans-serif;color:var(--muted);padding:0 3px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.c-slot .no{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:9px;background:var(--gold);border:2px solid var(--ink);font:700 10px/14px Jost,sans-serif;z-index:1}
.c-qslot.rnd .gl{height:70px;align-items:center}.c-qslot.rnd .gl svg{height:54px;width:54px;margin:0}
.c-quick .c-coinbar{margin-top:4px}.c-qbots{margin:0 0 2px}
.c-dice{display:inline-block;flex:none;border:3px solid var(--ink);border-radius:9px;background:var(--paper);position:relative;box-shadow:0 3px 0 var(--ink);box-sizing:border-box}
.c-dice i{position:absolute;width:7px;height:7px;border-radius:50%;background:var(--ink)}
.c-btn .c-dice{box-shadow:none;border-width:2px;border-radius:6px}.c-btn .c-dice i{width:4px;height:4px;margin:1.5px}
.c-who{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.c-wchip{border:2.5px solid var(--ink);border-radius:12px;background:var(--paper);color:var(--ink);padding:7px 8px;display:flex;gap:7px;align-items:center;text-align:left;cursor:pointer;min-height:48px;font-family:Jost,sans-serif}
.c-wchip svg{flex:none}.c-wchip b{display:block;font:700 14px/16px Jost,sans-serif}.c-wchip small{display:block;font:500 11px/13px Jost,sans-serif;color:var(--muted)}
.c-wchip.on{background:var(--ink);color:var(--ivory)}.c-wchip.on small{color:#d9d2bd}
/* LN-209 Tonight is the table: machines, credits, then four seats; an open seat opens Fill a seat */
.c-mbtns{display:flex;gap:6px}.c-mbtns .c-mini{padding:4px 10px}
.c-seats{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.c-seat{border:2.5px solid var(--ink);border-radius:12px;background:var(--paper);color:var(--ink);padding:7px 9px;display:flex;flex-direction:column;align-items:flex-start;gap:1px;text-align:left;min-height:52px;font-family:Jost,sans-serif;cursor:pointer;position:relative}
.c-seat b{font:700 14px/17px Jost,sans-serif;display:flex;align-items:center;gap:6px}.c-seat small{font:500 11.5px/14px Jost,sans-serif;color:var(--muted)}
.c-seat .c-pdot{width:11px;height:11px;flex:none}
.c-seat.open{border-style:dashed;background:transparent;justify-content:center;color:var(--muted)}.c-seat.open b{color:var(--ink)}
.c-seat.coinin{border-color:var(--green,#3b8545);background:#e3f2d9;padding-right:44px}.c-seat.coinin small{color:var(--green,#3b8545);font-weight:700}
.c-seat.coinin::after{content:'';position:absolute;right:8px;top:50%;margin-top:-16px;width:32px;height:32px;background:url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2032%2032%22%3E%3Ccircle%20cx%3D%2216%22%20cy%3D%2216%22%20r%3D%2215%22%20fill%3D%22%23e8b84a%22%20stroke%3D%22%231d2340%22%20stroke-width%3D%222%22/%3E%3Ccircle%20cx%3D%2216%22%20cy%3D%2216%22%20r%3D%2210.5%22%20fill%3D%22%23f6d57c%22%20stroke%3D%22%238a6a2a%22%20stroke-width%3D%221.5%22/%3E%3Cpolygon%20points%3D%2216.0%2C10.0%2017.7%2C14.1%2022.1%2C14.4%2018.8%2C17.3%2019.8%2C21.6%2016.0%2C19.3%2012.2%2C21.6%2013.2%2C17.3%209.9%2C14.4%2014.3%2C14.1%22%20fill%3D%22%23e8b84a%22%20stroke%3D%22%23a87e2c%22%20stroke-width%3D%221.2%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E") center/contain no-repeat}
.c-seat.coinin[data-cseat]{padding-right:9px}.c-seat.coinin[data-cseat]::after{top:6px;margin-top:0;width:22px;height:22px}
.c-seat.inv small{color:var(--red)}
.c-seat[disabled]{cursor:default}
.c-sheet{border:2.5px solid var(--ink);border-radius:14px;background:var(--paper);padding:8px 10px;display:flex;flex-direction:column;gap:6px}
.c-sheet .c-ph b{font-size:13px}
.c-srow{display:flex;align-items:center;gap:9px;border:0;border-top:1.5px dotted #1d234044;background:none;color:var(--ink);padding:7px 2px;text-align:left;font-family:Jost,sans-serif;cursor:pointer;width:100%}
.c-srow:first-of-type{border-top:0}.c-srow b{display:block;font:700 14px/17px Jost,sans-serif}.c-srow small{display:block;font:500 11.5px/14px Jost,sans-serif;color:var(--muted)}
.c-srow svg{flex:none}.c-srow .odot{flex:none}
.c-links{display:flex;flex-direction:column;align-items:center;gap:4px}
.c-links{flex-direction:row;justify-content:center;flex-wrap:wrap;gap:8px}.c-links button{background:var(--paper);border:2.5px solid var(--ink);border-radius:18px;box-shadow:0 3px 0 var(--ink);color:var(--ink);font:700 13.5px Jost,sans-serif;cursor:pointer;padding:6px 13px}

.c-coinbar{background:var(--ink);border:3px solid var(--ink);border-radius:18px;padding:9px 10px 9px 12px;display:flex;align-items:center;gap:10px;box-shadow:0 4px 0 #0b0e1c;position:relative}
.c-plate{width:38px;height:52px;border-radius:7px;background:linear-gradient(#e6e9ee,#b9bfc8);border:2.5px solid #0b0e1c;position:relative;flex:none}
.c-plate::before{content:'';position:absolute;left:50%;top:9px;width:5px;height:22px;margin-left:-2.5px;border-radius:3px;background:#0b0e1c}
.c-plate::after{content:'25\\00a2';position:absolute;bottom:3px;left:0;right:0;text-align:center;font:700 9px Jost,sans-serif;color:var(--ink)}
.c-plate.lit::before{background:var(--gold-lit,#ffcf4d);box-shadow:0 0 8px #ffcf4d}
.c-credits{flex:1;color:var(--ivory);min-width:0}
.c-credits small{display:block;font:700 10px Jost,sans-serif;letter-spacing:2px;opacity:.75}
.c-credits b{font:400 26px/1 'Alfa Slab One',serif;color:#ff6a3a}
.c-credits em{display:block;font:500 11px/13px Jost,sans-serif;font-style:normal;opacity:.85}
.c-coinbtn{border:3px solid #0b0e1c;border-radius:26px;background:var(--gold);color:var(--ink);font:400 17px 'Alfa Slab One',serif;padding:0 16px;min-height:50px;box-shadow:0 4px 0 #000;cursor:pointer;letter-spacing:.5px;white-space:nowrap}
.c-coinbtn.start{background:var(--red);color:var(--ivory)}
.c-coinbtn.quiet{background:#d8d0ba;color:var(--muted);animation:none}
.c-coinbtn:disabled{cursor:default}
.c-coinbtn:active:not(:disabled){transform:translateY(3px);box-shadow:none}
.c-coinbtn.pulse{animation:cPulse 1.1s ease-in-out infinite}
@keyframes cPulse{0%,100%{box-shadow:0 4px 0 #000,0 0 0 0 #ffcf4daa}50%{box-shadow:0 4px 0 #000,0 0 0 9px #ffcf4d00}}
.c-coin{position:absolute;width:26px;height:26px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff3b0,#e2a52a 60%,#9a6a10);border:2px solid #0b0e1c;left:18px;top:-40px;opacity:0;pointer-events:none}
.c-coin.drop{animation:cDrop .45s cubic-bezier(.5,0,.8,.4) forwards}
@keyframes cDrop{0%{opacity:1;transform:translateY(0) rotateY(0)}80%{opacity:1;transform:translateY(52px) rotateY(80deg)}100%{opacity:0;transform:translateY(60px) rotateY(90deg)}}
.c-prow{display:flex;align-items:center;gap:9px;padding:6px 2px;border-top:1.5px dotted #1d234044}
.c-ph+.c-prow{border-top:0}
.c-pdot{width:14px;height:14px;border-radius:50%;border:2px solid var(--ink);flex:none}
.c-pn{flex:1;font:700 15px Jost,sans-serif;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.c-pn small{font:500 12px Jost,sans-serif;color:var(--muted)}
.c-cstat{display:flex;align-items:center;gap:5px;font:700 11px Jost,sans-serif;letter-spacing:1px;border-radius:12px;padding:3px 8px 3px 4px;border:2px solid var(--ink);flex:none}
.c-cstat i{width:16px;height:16px;border-radius:50%;border:2px solid var(--ink);background:#d8d0ba}
.c-cstat.rdy{background:var(--green,#3b8545);color:var(--ivory)}.c-cstat.rdy i{background:radial-gradient(circle at 35% 35%,#fff3b0,#e2a52a 60%,#9a6a10)}
.c-cstat.wait{background:var(--paper);color:var(--muted)}
.c-cstat.you{background:var(--red);color:var(--ivory);animation:cBlink 1s steps(2) infinite}
@keyframes cBlink{50%{background:#a3230f}}
.c-ribbon{background:var(--red);color:var(--ivory);border:3px solid var(--ink);border-radius:12px;text-align:center;padding:7px 10px;font:400 19px 'Alfa Slab One',serif;letter-spacing:1px;box-shadow:0 4px 0 var(--ink)}
.c-ribbon small{display:block;font:600 12.5px Jost,sans-serif;letter-spacing:0}
.c-ribbon.ok{background:var(--green,#3b8545)}.c-ribbon.calm{background:var(--paper);color:var(--ink)}
.c-ribbon.shake{animation:cShake .5s 3}
@keyframes cShake{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
.c-code{font:400 40px/1 'Alfa Slab One',serif;color:var(--gold);text-shadow:0 3px 0 var(--ink);letter-spacing:4px;text-align:center}
.c-ph .c-code{font-size:24px;letter-spacing:3px;color:var(--red);text-shadow:none}
.c-seat .c-cstat{margin-top:3px}
.c-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.c-mc{background:var(--paper);border:2.5px solid var(--ink);border-radius:12px;padding:4px 4px 6px;color:var(--ink);cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:1px;box-shadow:0 3px 0 var(--ink);min-width:0}
.c-mc svg{width:72px;height:auto}
.c-mc b{font:400 12px/14px 'Alfa Slab One',serif;text-align:center;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.c-mc small{font:600 10px Jost,sans-serif;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.c-mc.on{background:var(--gold)}.c-mc.on small{color:var(--ink)}
.c-msel .bwt b{font:400 19px 'Alfa Slab One',serif;display:block}.c-msel .bwt small{color:var(--muted);font:600 12px Jost,sans-serif}.c-msel p{margin:4px 0;font:500 14px/19px Jost,sans-serif}
.c-msel .bwf{display:flex;flex-wrap:wrap;gap:5px}.c-msel .bwf span{font:700 11px Jost,sans-serif;border:2px solid var(--ink);border-radius:10px;padding:2px 7px;background:var(--paper)}
.c-list{border:3px solid var(--ink);border-radius:14px;background:var(--paper);overflow:hidden;box-shadow:0 4px 0 var(--ink)}
.c-li{display:flex;align-items:center;gap:10px;padding:9px 12px;border:0;border-top:2px solid var(--rule,#dccfa6);font:700 15px Jost,sans-serif;cursor:pointer;width:100%;background:none;color:var(--ink);text-align:left}
.c-li:first-child{border-top:0}.c-li b{display:block;font:700 15px Jost,sans-serif}.c-li small{display:block;font:500 12px Jost,sans-serif;color:var(--muted)}
.c-li .go{margin-left:auto;font:400 16px 'Alfa Slab One',serif;font-style:normal}
.c-acct b{display:block;font:400 19px 'Alfa Slab One',serif}.c-acct small{color:var(--muted);font:600 12px Jost,sans-serif}
.c-scr .barwall{margin:0 -18px}
.barwall .bwrow.spin{animation:cSpin .65s cubic-bezier(.3,.6,.4,1)}
@keyframes cSpin{0%{transform:translateX(0)}40%{transform:translateX(-60px);filter:blur(2px)}100%{transform:none}}
.c-panel .gsign{background:var(--paper)!important;color:var(--ink)!important;opacity:1!important;border:2.5px solid var(--ink)!important;width:100%}
.c-panel .gsign small{color:var(--muted)!important}
.c-scr .playcard,.c-scr .livebox,.c-scr .pushc,.c-scr .lbnote{margin:0}
@media (prefers-reduced-motion:reduce){.c-coinbtn.pulse,.c-cstat.you,.c-ribbon.shake,.barwall .bwrow.spin{animation:none}}
`;
