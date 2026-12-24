// Machine select screens: the machine's top 5 and your best right on the machine's panel, no tap needed (Sam, Dec 24).
// Your score history sits behind a small History button (the board's Your scores tab); All high scores opens the full board.
// Boards are cached for 2 minutes and fetched a moment after a machine settles, so swiping the wall doesn't spam the API.
let X = null; // { esc, PF, site, signedIn(), devId, hist(), trophy }
const CACHE = {}, TTL = 120e3;
export function initWallTop5(ctx) {
  X = ctx;
  if (typeof document !== 'undefined' && !document.getElementById('wt5-css')) { const st = document.createElement('style'); st.id = 'wt5-css'; st.textContent = CSS; document.head.appendChild(st); }
}
const sel = (mn) => `[data-wt5="${CSS_ESC(mn)}"]`;
const CSS_ESC = (s) => String(s).replace(/["\\]/g, '\\$&');
function want(mn) {
  if (!X.site) return;
  const c = CACHE[mn];
  if (c && (c.busy || Date.now() - c.at < TTL)) return;
  CACHE[mn] = Object.assign(c || {}, { busy: 1 });
  setTimeout(() => { // only if this machine is still on screen
    if (!document.querySelector(sel(mn))) { CACHE[mn].busy = 0; return; }
    fetch('/api/mboard?m=' + encodeURIComponent(mn) + '&dev=' + encodeURIComponent(X.devId() || ''), { credentials: 'same-origin' }).then((r) => r.json())
      .then((j) => { CACHE[mn] = { at: Date.now(), j }; }).catch(() => { CACHE[mn] = { at: Date.now() - TTL + 15e3, err: 1 }; })
      .finally(() => document.querySelectorAll(sel(mn)).forEach((el) => { el.innerHTML = inner(mn, el.dataset.nm); }));
  }, 250);
}
function inner(mn, name) {
  const { esc, PF } = X, c = CACHE[mn], j = c && c.j;
  const ini = (r) => esc(r.ini || String(r.name || '???').replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase().padEnd(3, '.'));
  let rows;
  if (!X.site) rows = '';
  else if (!c || (!j && !c.err)) rows = [0, 1, 2, 3, 4].map((i) => `<div class="t5r ph${i ? '' : ' gc'}"><em>${i || 'GC'}</em><b>\u00b7\u00b7\u00b7</b><span class="t5n"></span><span class="t5s">\u2013</span></div>`).join('');
  else if (c.err || j.error) rows = '<div class="t5m">Board unavailable right now</div>';
  else if (!j.top || !j.top.length) rows = '<div class="t5m">No scores yet. Be the first on the board.</div>';
  else rows = j.top.slice(0, 5).map((r, i) => `<div class="t5r${i ? '' : ' gc'}${r.me ? ' me' : ''}"><em>${i || 'GC'}</em><b>${ini(r)}</b><span class="t5n">${esc(r.name)}</span><span class="t5s">${PF(r.score, name)}</span></div>`).join('')
    + (j.rank && j.rank > 5 ? `<div class="t5m">You\u2019re #${j.rank} of ${j.of}</div>` : '');
  const loc = (X.hist()[mn] || []), lb = loc.reduce((b, x) => Math.max(b, x.s), 0), sb = j && j.mine ? j.mine.best || 0 : 0, best = Math.max(lb, sb);
  const n = Math.max(loc.length, (j && j.mine && j.mine.n) || 0);
  const mine = `<div class="wt5me"><span><small>YOUR BEST</small><b>${best ? PF(best, name) : '\u2013'}</b></span>${n ? `<button class="wt5h" data-h="mhist" data-k="${esc(mn)}">History</button>` : `<em>${X.site && !X.signedIn() ? 'not played on this phone yet' : 'not played yet'}</em>`}</div>`;
  return `${X.site ? `<div class="t5h">${X.trophy} High scores</div>${rows}` : ''}${mine}<button class="linkb mbl hsbtn wt5all" data-h="mboard" data-k="${esc(mn)}">${X.trophy}<span>All high scores</span></button>`;
}
// mn: the board's name (reworked editions have their own); name: the machine's name, for the score scale
export function wallTop5Html(mn, name) {
  if (!X) return '';
  want(mn);
  return `<div class="t5 wt5" data-wt5="${X.esc(mn)}" data-nm="${X.esc(name)}">${inner(mn, name)}</div>`;
}

// the same backglass-style board as after a machine, in both looks
const CSS = `
.wt5{margin:10px 0 4px}.wt5 .t5r.ph{opacity:.35}
.wt5 .wt5me{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding:6px 8px 2px;border-top:1px dashed #3a2a18;text-align:left}
.wt5 .wt5me span{display:flex;flex-direction:column}.wt5 .wt5me small{font:700 11px/14px 'Courier New',monospace;letter-spacing:2px;color:#ffb35c}.wt5 .wt5me b{font:700 19px/24px 'Courier New',monospace;color:#fff2c4}
.wt5 .wt5me em{font:italic 600 12px Barlow,sans-serif;color:#e8a35a}
.wt5 .wt5h{min-height:32px;padding:0 12px;border-radius:16px;border:1.5px solid #ffb35c;background:transparent;color:#ffb35c;font:700 13px Barlow,sans-serif}
.wt5 .wt5all{display:flex;margin:8px auto 0}
body.lk-em #home .wt5,body.lk-em .wt5{background:#0b0603;border:3px solid var(--ink);color:#ffb35c}
body.lk-em #home .wt5 .t5h,body.lk-em #home .wt5 .t5h *,body.lk-em #home .wt5 em,body.lk-em #home .wt5 .wt5me small{color:#ffb35c!important}
body.lk-em #home .wt5 .t5r,body.lk-em #home .wt5 .t5r b,body.lk-em #home .wt5 .t5r .t5s{color:#ff9a2e!important}
body.lk-em #home .wt5 .t5r .t5n,body.lk-em #home .wt5 .t5m,body.lk-em #home .wt5 .wt5me em{color:#e8a35a!important}
body.lk-em #home .wt5 .t5r.gc em{color:#ffd77a!important}body.lk-em #home .wt5 .t5r.me,body.lk-em #home .wt5 .t5r.me *,body.lk-em #home .wt5 .wt5me b{color:#fff2c4!important}
body.lk-em #home .wt5 .wt5h{color:#ffb35c;border-color:#ffb35c;background:transparent;box-shadow:none}
body.lk-em #home .wt5 .wt5all{color:#ffb35c}
`;
