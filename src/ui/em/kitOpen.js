// The opening (Sam, Dec 24): the ORIGINAL kit pinball animation (coin door, lamps come up, the ball drops
// in, bounces off the three bumpers and lands in the saucer while the reels spin to LEAGUE NIGHT), played
// on the home page itself. The kit's own stage runs unchanged (same art, same timing, same motion); it is
// placed under the home logo, and the kit's logo is hidden because the home logo's reels spin in step with
// it. The logo never moves. When it ends, the banner's bottom edge rises over the playfield.
import { playKitCues, kitMixer } from '../audio.js';

const TOP = 133;      // kit y 67 (the top of the cabinet arch) lands just under the home logo (y 84..187)
export function mountPlayfield(hero, opt) {
  opt = opt || {};
  const box = document.createElement('div'); box.className = 'ck-box';
  const dim = document.createElement('div'); dim.className = 'ck-dim';
  const host = document.createElement('div'); host.className = 'ck-host'; box.append(dim, host); hero.appendChild(box);
  const fit = () => { const k = Math.min(1, (hero.clientWidth || 390) / 390); host.style.setProperty('--ck', k.toFixed(3)); };
  fit(); addEventListener('resize', fit);
  const op = window.LeagueNightOpening.play(host, { style: 'em', wait: true, sound: false, menu: false, onDone: () => { stopDim(); if (opt.onEnd) opt.onEnd(); } });
  op.el.classList.add('ck-wrap');
  // the dark before the lamps come up, over the whole banner (the kit's own curtain only covers its stage)
  let raf = 0, t0 = 0;
  const lamp = (t) => (t < 0.5 ? 0 : t < 0.56 ? 0.6 : t < 0.62 ? 0.3 : 0.6 + 0.4 * Math.min(1, Math.max(0, (t - 0.62) / 0.33)));
  const tick = (n) => { const t = (n - t0) / 1000; dim.style.opacity = (0.92 * (1 - lamp(t))).toFixed(2); if (t < 1) raf = requestAnimationFrame(tick); else dim.style.opacity = '0'; };
  const stopDim = () => { cancelAnimationFrame(raf); dim.style.opacity = '0'; };
  return {
    el: box,
    start() {
      op.start(); t0 = performance.now() + 60; raf = requestAnimationFrame(tick);
      if (window.LeagueNightOpening && opt.sound !== false) playKitCues(window.LeagueNightOpening.cues.em, 0.06);
    },
    skip() { try { const m = kitMixer(); if (m && m.stop) m.stop(); } catch (e) {} stopDim(); op.skip(); },
    remove() { cancelAnimationFrame(raf); removeEventListener('resize', fit); op.remove(); box.remove(); },
  };
}

export const KIT_OPEN_CSS = `
.ck-box{position:absolute;inset:0;pointer-events:none;z-index:1}
.ck-host{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1;clip-path:inset(190px 0 0 0)}
.ck-host>.ck-wrap{position:absolute!important;inset:auto!important;left:50%!important;top:${TOP}px!important;width:390px!important;height:844px!important;background:transparent!important;z-index:auto!important;transform:translateX(-50%) scale(var(--ck,1));transform-origin:50% 0}
.ck-host svg>rect[width="390"][height="844"],.ck-host svg>g[fill="#f3b530"]{display:none}
.ck-host div[style*="top:372px"],.ck-host div[style*="top: 372px"],.ck-host div[style*="top:604px"],.ck-host div[style*="top: 604px"],.ck-host .ck-wrap>button{display:none!important}
.ck-dim{position:absolute;inset:0;background:#140a12;opacity:.92;pointer-events:none;z-index:0}
.c-hero .em-art{z-index:2}
body.c-in .ck-dim{opacity:0!important}
body.c-in .ck-host{opacity:0;transition:opacity .5s ease-out .3s} /* the playfield fades out as the banner rises (no hard cut, Sam) */
`;
