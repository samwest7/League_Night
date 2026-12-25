// Trophy case, pinned trophies, friend compare and the trophy share picture (Sam, Dec 24).
// Kept out of app.js: app.js hands over what this needs once (initTrophies) and calls the hooks below.
import { TROPHIES, TROPHY_CATS, LOCAL_FROM, trophyOf } from '../engine/trophies.ts';

let X = null; // { esc, PF, ACCT, ui, showModal, toast, acctPost, col(), site, openProfile, shareToast, inClaude }
export function initTrophies(ctx) {
  X = ctx;
  if (typeof document !== 'undefined' && !document.getElementById('tro-css')) { const st = document.createElement('style'); st.id = 'tro-css'; st.textContent = CSS; document.head.appendChild(st); }
  if (typeof window !== 'undefined') window.__lnTro = { draw: async () => drawTrophyShare(null, await shareStats()), open: openCase };
}

const TIER = { gold: ['#f3c84b', '#a8771a'], silver: ['#e6e9ef', '#8d95a5'], bronze: ['#e3a46b', '#8f5426'], rare: ['#c9a7ff', '#6b3fb5'], plain: ['#bfe3e4', '#3f7f82'] };
const day = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
const medal = (k, cls = '') => { const t = trophyOf(k); if (!t) return ''; return `<span class="tro-m t-${t.tier} ${cls}" aria-hidden="true"><i${t.g.length > 2 ? ' class="tro-3"' : ''}>${X.esc(t.g)}</i></span>`; };
// an Open Doors prize ticket's date (the night's own date, never shifted by the phone's time zone)
const tkDay = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const pctTxt = (p, got) => p == null || (got && !p) ? '' : !p ? 'nobody yet' : p < 1 ? 'under 1% of players' : Math.round(p) + '% of players';

// ---- opening
export function openCase(id) {
  const ui = X.ui; ui.troId = id || null; ui.tro = null; ui.modal = 'trophies'; X.showModal();
  if (!X.ACCT.signedIn) { ui.tro = { guest: 1 }; X.showModal(); return; }
  fetch('/api/trophies' + (id ? '?id=' + id : ''), { credentials: 'same-origin' }).then((r) => r.json()).then((j) => { ui.tro = j.error ? { err: j.error } : j; if (ui.modal === 'trophies') X.showModal(); })
    .catch(() => { ui.tro = { err: 'Couldn\u2019t load trophies. Check your connection.' }; if (ui.modal === 'trophies') X.showModal(); });
}
function openCompare(id) {
  const ui = X.ui; ui.troVs = null; ui.troVsId = id; ui.modal = 'tcompare'; X.showModal();
  fetch('/api/trophies/vs?id=' + id, { credentials: 'same-origin' }).then((r) => r.json()).then((j) => { ui.troVs = j.error ? { err: j.error } : j; if (ui.modal === 'tcompare') X.showModal(); })
    .catch(() => { ui.troVs = { err: 'Couldn\u2019t load. Check your connection.' }; if (ui.modal === 'tcompare') X.showModal(); });
}

// ---- the profile card: name and the 3 pinned trophies (what friends and opponents see)
function cardHtml(name, pins, sub, me) {
  const slots = [0, 1, 2].map((i) => { const p = pins[i], t = p && trophyOf(p.k);
    return t ? `<div class="tro-slot">${medal(t.k, 'tro-lg')}<b>${X.esc(t.n)}</b>${t.held ? `<small>${p.held ? 'held now' : 'once held'}</small>` : ''}</div>`
      : `<div class="tro-slot empty"><span class="tro-m none"><i>+</i></span><b>${me ? 'Pin a trophy' : '\u2013'}</b></div>`; }).join('');
  return `<div class="tro-card"><div class="tro-cn">${X.esc(name)}${sub ? `<small>${sub}</small>` : ''}</div><div class="tro-slots">${slots}</div></div>`;
}
export function trophyProfileHtml(pr) {
  if (!pr || !X.site) return '';
  const pins = pr.pins || [];
  const btns = pr.limited ? '' : `<div class="tro-btns"><button class="hb sm" data-a="trocase" data-id="${pr.id}">Trophy case</button>${pr.rel && pr.rel !== 'me' ? `<button class="hb sm" data-a="trovs" data-id="${pr.id}">Compare with me</button>` : ''}</div>`;
  return (pins.length || !pr.limited ? cardHtml(pr.name, pins, '', pr.rel === 'me') : '') + btns;
}
// a way in from the collection and friends screens
export function trophyEntryHtml() { return X && X.site ? `<button class="hb tro-entry" data-a="trophies">${medal('gc')}<span>Trophy case<small>pin 3 to your profile card</small></span></button>` : ''; }

// ---- modals
export function trophyModal(m) {
  const close = '<button data-a="close">Close</button>';
  if (m === 'trophies') { const T = X.ui.tro; return { k: 'tro' + (T && T.uid) + (T ? T.guest ? 'g' : 'd' : 'l'), h: `<div class="bh">${T && T.name && !T.me ? X.esc(T.name) + '\u2019s trophies' : 'Trophy case'} ${close}</div><div class="bb tro">${caseHtml(T)}</div>` }; }
  if (m === 'tcompare') { const V = X.ui.troVs; return { k: 'tvs' + X.ui.troVsId + (V ? 'd' : 'l'), h: `<div class="bh">Compare ${close}</div><div class="bb tro">${compareHtml(V)}</div>` }; }
  return null;
}
function caseHtml(T) {
  if (!T) return '<p>Loading\u2026</p>';
  if (T.err) return `<p>${X.esc(T.err)}</p>`;
  if (T.guest) {
    const c = X.col(), local = TROPHIES.filter((t) => t.local && LOCAL_FROM[t.k] && LOCAL_FROM[t.k](c));
    return `<div class="tro-guest"><span class="tro-m t-gold tro-lg"><i>\u265B</i></span><h3>Sign in to collect trophies</h3><p>Trophies come from high score boards, daily and weekly challenges, leagues and big moments. Sign in with Google to collect them, pin 3 to your profile card and compare with friends.</p>
      <button class="hb pri" data-a="trosignin">Sign in with Google</button></div>
      ${colBtn()}${local.length ? `<h3 class="lbh">On this phone</h3><p class="lbnote">Saved on this phone only. Sign in to keep and share them.</p>${local.map((t) => rowHtml(t, { got: true, local: true }, false)).join('')}` : ''}`;
  }
  const me = !!T.me, pins = T.pins || [], got = T.trophies.filter((t) => t.got);
  const by = {}; for (const t of TROPHIES) (by[t.cat] = by[t.cat] || []).push(t);
  return `${cardHtml(T.name || 'You', pins, `${got.length} of ${TROPHIES.length} trophies`, me)}
    ${me ? `<p class="lbnote tro-tip">${pins.length < 3 ? `Tap <b>Pin</b> on up to 3 trophies to show them on your profile card.` : 'Your profile card shows these 3. Tap Unpin to swap one.'}</p>
      ${X.inClaude ? '' : `<button class="hb" data-a="troshare">Share my trophies<small>picture for your group chat</small></button>`}` : `<div class="tro-btns"><button class="hb sm" data-a="trovs" data-id="${T.uid}">Compare with me</button></div>`}
    ${Object.keys(TROPHY_CATS).filter((c) => by[c]).map((c) => `<h3 class="lbh">${TROPHY_CATS[c]}</h3>${by[c].map((t) => rowHtml(t, T.trophies.find((x) => x.k === t.k) || {}, me, pins)).join('')}`).join('')}
    ${colBtn()}${T.trophies.some((t) => t.pct != null) ? '<p class="lbnote">Rarity is the share of signed-in players who have it, updated every hour.</p>' : ''}`;
}
function rowHtml(t, o, me, pins = []) {
  let st;
  if (!o.got) st = X.esc(t.d);
  else if (o.local) st = 'On this phone';
  else if (t.held) st = o.held ? `Held now on ${X.esc(o.on.join(', '))}` : `Once held on ${X.esc((o.once || []).join(', '))}`;
  else st = `Since ${day(o.first)}${o.n > 1 ? ' \u00b7 ' + o.n + '\u00d7' : ''}`;
  const pinned = pins.some((p) => p.k === t.k);
  const pin = me && o.got && !o.local ? `<button class="tro-pin${pinned ? ' on' : ''}" data-a="tropick" data-k="${t.k}" aria-pressed="${pinned}">${pinned ? 'Unpin' : 'Pin'}</button>` : '';
  return `<div class="tro-row${o.got ? ' got' : ''}${t.held && o.got && !o.held ? ' once' : ''}">${o.got ? medal(t.k) : '<span class="tro-m none"><i>?</i></span>'}<span class="tro-tx"><b>${X.esc(t.n)}${t.tier === 'rare' ? ' <em class="tro-rare">RARE</em>' : ''}</b><small>${st}</small>${o.got && t.held ? '' : ''}${pctTxt(o.pct, o.got) ? `<small class="tro-pct">${pctTxt(o.pct, o.got)}</small>` : ''}${o.tickets && o.tickets.length ? `<span class="tro-tix">${o.tickets.map((k) => `<i class="tro-tk">\u{1F39F} ${X.esc(tkDay(k.date))}${k.solo ? ' \u00b7 solo night' : ''}</i>`).join('')}</span>` : ''}</span>${pin}</div>`;
}
function compareHtml(V) {
  if (!V) return '<p>Loading\u2026</p>';
  if (V.err) return `<p>${X.esc(V.err)}</p>`;
  const A = V.a, B = V.b, rec = (r) => `${r.w}\u2013${r.l}${r.t ? '\u2013' + r.t : ''}`;
  const h2h = V.nights.w + V.nights.l + V.nights.t + V.games.w + V.games.l + V.games.t;
  const tro = (L) => L.length ? L.map((t) => medal(t.k, 'tro-sm')).join('') : '<small>none yet</small>';
  const aheadA = V.machines.filter((m) => (m.a ?? -1) > (m.b ?? -1)).length, aheadB = V.machines.filter((m) => (m.b ?? -1) > (m.a ?? -1)).length;
  return `<div class="tro-vs"><div class="tro-vh"><b>You</b><span>vs</span><b>${X.esc(B.name)}</b></div>
    <div class="tro-vrow tro-big"><span>${aheadA}</span><em>machines ahead</em><span>${aheadB}</span></div>
    <div class="tro-vrow tro-big"><span>${A.trophies.length}</span><em>trophies</em><span>${B.trophies.length}</span></div>
    <div class="tro-vt"><div>${tro(A.trophies)}</div><div>${tro(B.trophies)}</div></div>
    <h3 class="lbh">Head to head (ranked)</h3>${h2h ? `<div class="tro-vrow"><span>${rec(V.nights)}</span><em>nights</em><span>${rec({ w: V.nights.l, l: V.nights.w, t: V.nights.t })}</span></div><div class="tro-vrow"><span>${rec(V.games)}</span><em>machines</em><span>${rec({ w: V.games.l, l: V.games.w, t: V.games.t })}</span></div>` : '<p class="lbe">No ranked games together yet.</p>'}
    <h3 class="lbh">Best score per machine</h3>${V.machines.length ? `<table class="tro-vm"><tr><th>Machine</th><th>You</th><th>${X.esc(B.name)}</th></tr>${V.machines.map((m) => { const w = (m.a ?? -1) > (m.b ?? -1) ? 'a' : (m.b ?? -1) > (m.a ?? -1) ? 'b' : '';
      return `<tr><td>${X.esc(m.m)}</td><td class="${w === 'a' ? 'win' : ''}">${m.a != null ? X.PF(m.a, m.m) : '\u2013'}</td><td class="${w === 'b' ? 'win' : ''}">${m.b != null ? X.PF(m.b, m.m) : '\u2013'}</td></tr>`; }).join('')}</table>` : '<p class="lbe">No scores yet.</p>'}</div>
    <div class="tro-btns"><button class="hb sm" data-a="prof" data-id="${B.id}">\u2039 ${X.esc(B.name)}\u2019s profile</button></div>`;
}

// the collectibles (the old Collection screen) live behind a button in the trophy case
const colBtn = () => `<button class="hb" data-a="trocol">Collectibles<small>${Object.keys(X.col()).length} collected</small></button>`;
// ---- taps (return true when handled)
export function trophyClick(a, b) {
  if (!X || !/^tro/.test(a)) return false;
  const ui = X.ui;
  if (a === 'trophies') openCase(null);
  else if (a === 'trocase') openCase(+b.dataset.id || null);
  else if (a === 'trovs') openCompare(+b.dataset.id);
  else if (a === 'trosignin') location.href = '/api/auth/google/start?return=' + encodeURIComponent(location.pathname);
  else if (a === 'troshare') shareTrophies();
  else if (a === 'trocol') X.openCollection();
  else if (a === 'tropick') {
    const T = ui.tro; if (!T || !T.me) return true;
    const k = b.dataset.k; let keys = (T.pins || []).map((p) => p.k);
    if (keys.includes(k)) keys = keys.filter((x) => x !== k);
    else { if (keys.length >= 3) { X.toast('You can pin 3. Unpin one first.'); return true; } keys.push(k); }
    const tr = T.trophies; T.pins = keys.map((x) => { const t = tr.find((y) => y.k === x); return { k: x, held: t && t.held }; }); X.showModal();
    X.acctPost('/api/trophies/pin', { keys }).then((j) => { if (j.error) X.toast(j.error); }).catch(() => X.toast('Couldn\u2019t save your pins'));
  }
  return true;
}

// ---- share picture (1080x1350, like Share my night): the 3 pinned trophies, the name and a couple of numbers
export async function drawTrophyShare(T, stats) {
  T = T || X.ui.tro; stats = stats || {};
  try { await Promise.race([Promise.all(['400 60px "Alfa Slab One"', '400 60px Yellowtail', '700 40px Jost', '600 30px Jost'].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1500))]); } catch (e) {}
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const C = { bg: '#1d2340', card: '#f6ecd6', ink: '#1d2340', sub: '#4a4f6a', hi: '#b3261e', gold: '#e8b84a', row: '#fffaf0', brand: 'Yellowtail', head: '"Alfa Slab One"', body: 'Jost' };
  const F = (wt, sz, fam) => (g.font = `${wt} ${sz}px ${fam},system-ui,sans-serif`);
  const T_ = (t, x, y, col, al) => { g.fillStyle = col; g.textAlign = al || 'center'; g.fillText(t, x, y); };
  const fit = (t, max) => { t = String(t); while (t.length > 3 && g.measureText(t).width > max) t = t.slice(0, -2) + '\u2026'; return t; };
  const fitF = (t, max, wt, sz, min, fam) => { for (; sz > min; sz -= 2) { F(wt, sz, fam); if (g.measureText(t).width <= max) return t; } F(wt, min, fam); return fit(t, max); }; // shrink before cutting
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2, 250); for (let i = 0; i < 24; i++) { g.rotate(Math.PI / 12); g.fillStyle = i % 2 ? '#262d52' : C.bg; g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, -1400); g.lineTo(90, -1400); g.fill(); } g.restore();
  rr(50, 50, W - 100, H - 100, 40); g.fillStyle = C.card; g.fill(); g.lineWidth = 10; g.strokeStyle = C.ink; g.stroke();
  { g.save(); rr(50, 50, W - 100, H - 100, 40); g.clip(); g.fillStyle = C.hi; g.fillRect(50, 50, W - 100, 190); g.restore(); g.fillStyle = C.ink; g.fillRect(50, 236, W - 100, 8); F(400, 124, C.brand); T_('League Night', W / 2, 175, '#fff3e0'); }
  F(600, 34, C.body); T_('TROPHY CASE', W / 2, 300, C.sub);
  T_(fitF(T.name || 'Player', W - 220, 400, 92, 60, C.head), W / 2, 410, C.ink);
  const got = T.trophies.filter((t) => t.got), pins = (T.pins && T.pins.length ? T.pins : got.slice(0, 3).map((t) => ({ k: t.k, held: t.held }))).slice(0, 3);
  // the three medals
  const cx = [W / 2 - 300, W / 2, W / 2 + 300], cy = 640, R = 120;
  for (let i = 0; i < 3; i++) {
    const p = pins[i], t = p && trophyOf(p.k), o = p && T.trophies.find((x) => x.k === p.k);
    g.save(); g.translate(cx[i], cy);
    if (!t) { g.setLineDash([16, 12]); g.lineWidth = 6; g.strokeStyle = C.sub; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke(); g.restore(); continue; }
    const [hi, lo] = TIER[t.tier] || TIER.plain;
    // ribbon
    g.fillStyle = C.hi; g.beginPath(); g.moveTo(-60, -R - 60); g.lineTo(-20, -R + 30); g.lineTo(20, -R + 30); g.lineTo(60, -R - 60); g.closePath(); g.fill();
    const gr = g.createRadialGradient(-35, -40, 10, 0, 0, R); gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, hi); gr.addColorStop(1, lo);
    g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fillStyle = gr; g.fill(); g.lineWidth = 8; g.strokeStyle = C.ink; g.stroke();
    g.beginPath(); g.arc(0, 0, R - 22, 0, Math.PI * 2); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.25)'; g.stroke();
    F(400, t.g.length > 2 ? 70 : 104, C.head); g.textBaseline = 'middle'; T_(t.g, 0, 6, '#1d2340'); g.textBaseline = 'alphabetic';
    g.restore();
    T_(fitF(t.n, 280, 700, 38, 26, C.body), cx[i], cy + R + 70, C.ink);
    F(600, 28, C.body); T_(fit(t.held ? (p.held ? 'held now' : 'once held') : o && o.first ? 'since ' + day(o.first) : '', 280), cx[i], cy + R + 112, C.sub);
    if (o && pctTxt(o.pct, true)) { F(700, 26, C.body); T_(fit(pctTxt(o.pct, true), 280), cx[i], cy + R + 150, C.hi); }
  }
  // headline numbers
  const nums = [[String(got.length), 'trophies'], ...(stats.rating ? [[String(stats.rating), 'rating']] : []), ...(stats.best ? [[stats.best, 'best score']] : [])].slice(0, 3);
  const bw = 880 / nums.length;
  nums.forEach(([v, l], i) => { const x = 100 + i * bw; rr(x + 8, 990, bw - 16, 150, 22); g.fillStyle = C.row; g.fill(); g.lineWidth = 4; g.strokeStyle = C.ink; g.stroke();
    T_(fitF(v, bw - 50, 400, 60, 34, C.head), x + bw / 2, 1070, C.ink); F(700, 28, C.body); T_(l.toUpperCase(), x + bw / 2, 1114, C.sub); });
  F(400, 40, C.head); T_('flippergames.ca/league-night', W / 2, H - 110, C.hi);
  F(600, 26, C.body); T_('A pinball league in a deck of cards', W / 2, H - 72, C.sub);
  return c;
}
// headline numbers for the picture: rating (once you've played ranked) and your best score
async function shareStats() {
  try { const pr = await fetch('/api/profile', { credentials: 'same-origin' }).then((r) => r.json()); const b = (pr.best || []).slice().sort((x, y) => y.score - x.score)[0];
    return { rating: pr.ranked && pr.ranked.rgames ? pr.ranked.rating : null, best: b ? X.PF(b.score, b.machine) : null }; } catch (e) { return {}; }
}
async function shareTrophies() {
  const ui = X.ui; if (ui.troSharing) return; ui.troSharing = 1;
  try {
    const T = ui.tro; if (!T || !T.me) return;
    const c = await drawTrophyShare(T, await shareStats()); const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const f = new File([blob], 'league-night-trophies.png', { type: 'image/png' }), text = 'My League Night trophies! flippergames.ca/league-night';
    if (!(X.isDesktop && X.isDesktop()) && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], text, title: 'League Night' }); } catch (e) {} return; }
    let copied = false; try { if (navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); copied = true; } } catch (e) {}
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'league-night-trophies.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    X.shareToast(copied ? 'Picture copied and saved. Paste it into your group chat.' : 'Picture saved. Add it to your group chat.');
  } catch (e) { X.shareToast('Couldn\u2019t make the picture this time'); } finally { ui.troSharing = 0; }
}

// Classic look first (dark box), then the new look (cream paper, ink outlines)
const CSS = `
.tro-tix{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.tro-tk{font-style:normal;font:700 12px/1 Jost,system-ui,sans-serif;background:var(--gold,#f3b530);color:var(--ink,#1d2340);border:2px dashed var(--ink,#1d2340);border-radius:6px;padding:4px 7px}
.tro-m{--hi:#e6e9ef;--lo:#8d95a5;flex:none;position:relative;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 35% 30%,#fff 0 8%,var(--hi) 30%,var(--lo) 100%);border:2.5px solid #e7b84a;box-shadow:0 2px 0 rgba(0,0,0,.35)}
.tro-m i{font:400 19px/1 Bungee,'Alfa Slab One',serif;font-style:normal;color:#1d2340}.tro-m i.tro-3{font-size:12px;letter-spacing:-.02em}
.tro-m.tro-lg{width:64px;height:64px}.tro-m.tro-lg i{font-size:28px}.tro-m.tro-lg i.tro-3{font-size:17px}.tro-m.tro-sm{width:30px;height:30px;border-width:2px;margin:2px}.tro-m.tro-sm i{font-size:13px}.tro-m.tro-sm i.tro-3{font-size:8.5px}
.tro-m.none{background:transparent;border:2.5px dashed #8a776b;box-shadow:none}.tro-m.none i{color:#8a776b}
${Object.entries(TIER).map(([k, [h, l]]) => `.tro-m.t-${k}{--hi:${h};--lo:${l}}`).join('')}
.tro-card{border:2px solid #e7b84a;border-radius:16px;padding:12px 10px 10px;margin:4px 0 10px;background:linear-gradient(160deg,#3b221d,#2a1612)}
.tro-cn{font:400 22px/1.1 Bungee,sans-serif;color:#ffd77a;text-align:center}.tro-cn small{display:block;font:600 13px Barlow,system-ui,sans-serif;color:#d9c7b2;margin-top:3px}
.tro-slots{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px}.tro-slot{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px;min-width:0}
.tro-slot b{font:700 13px/1.15 'Barlow Condensed',Barlow,sans-serif;color:#fff3d6}.tro-slot small{font-size:11px;color:#d9c7b2}.tro-slot.empty b{color:#8a776b;font-weight:600}
.tro-btns{display:flex;gap:8px;margin:4px 0 8px}.tro-btns .hb{flex:1;margin:0}
.tro-row{display:flex;align-items:center;gap:10px;padding:8px 2px;border-bottom:1px solid #ffffff14}.tro-row:not(.got){opacity:.62}.tro-row.once .tro-m{filter:saturate(.35)}
.tro-tx{flex:1;min-width:0;display:flex;flex-direction:column}.tro-tx b{font:700 16px/1.15 Barlow,system-ui,sans-serif;color:#fff3d6}.tro-tx small{font-size:12.5px;line-height:1.3;color:#d9c7b2}.tro-tx .tro-pct{color:#ffd77a;font-weight:600}
.tro-rare{font:800 10px Barlow,sans-serif;font-style:normal;background:#6b3fb5;color:#fff;border-radius:6px;padding:1px 5px;vertical-align:2px}
.tro-pin{flex:none;min-width:64px;min-height:36px;border-radius:18px;border:2px solid #e7b84a;background:transparent;color:#ffd77a;font:700 14px Barlow,sans-serif}.tro-pin.on{background:#e7b84a;color:#1a0b08}
.tro-entry{display:flex;align-items:center;gap:10px;text-align:left}.tro-entry>span{display:flex;flex-direction:column}
.tro-guest{text-align:center;padding:4px 4px 8px}.tro-guest h3{margin:8px 0 4px}.tro-guest .tro-m{margin:0 auto}
.tro-vh{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;text-align:center;gap:6px;font:400 18px Bungee,sans-serif;color:#ffd77a}.tro-vh span{font:600 13px Barlow,sans-serif;color:#d9c7b2}
.tro-vrow{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;text-align:center;padding:5px 0;border-bottom:1px solid #ffffff14}.tro-vrow em{font-style:normal;font-size:13px;color:#d9c7b2}.tro-vrow span{font:700 17px Barlow,sans-serif;color:#fff3d6}.tro-vrow.tro-big span{font:400 24px Bungee,sans-serif}
.tro-vt{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0}.tro-vt>div{display:flex;flex-wrap:wrap;justify-content:center;align-content:flex-start}.tro-vt small{color:#d9c7b2}
.tro-vm{width:100%;border-collapse:collapse;font-size:14px}.tro-vm th{text-align:left;font-size:12px;color:#d9c7b2;padding:4px}.tro-vm td{padding:6px 4px;border-bottom:1px solid #ffffff14}.tro-vm td:not(:first-child),.tro-vm th:not(:first-child){text-align:right;white-space:nowrap}.tro-vm td.win{color:#1a0b08;background:#e7b84a;font-weight:700;border-radius:6px}
body.lk-em .tro-m{border-color:var(--ink);box-shadow:0 2px 0 var(--ink)}body.lk-em .tro-m i{font-family:'Alfa Slab One',serif}body.lk-em .tro-m.none{border-color:var(--muted,#6b6f86)}body.lk-em .tro-m.none i{color:var(--muted,#6b6f86)}
body.lk-em .tro-card{background:var(--paper,#fffaf0);border:3px solid var(--ink);box-shadow:0 4px 0 var(--ink)}body.lk-em .tro-cn{font:400 26px/1.1 'Alfa Slab One',serif;color:var(--ink)}body.lk-em .tro-cn small{font:500 14px Jost,sans-serif;color:var(--muted,#4a4f6a)}
body.lk-em .tro-slot b{font:600 13px/1.15 Jost,sans-serif;color:var(--ink)}body.lk-em .tro-slot small{color:var(--muted,#4a4f6a)}body.lk-em .tro-slot.empty b{color:var(--muted,#4a4f6a)}
body.lk-em .tro-row{border-bottom:2px solid var(--rule,#d8c8a4)}body.lk-em .tro-tx b{font:600 16px/1.2 Jost,sans-serif;color:var(--ink)}body.lk-em .tro-tx small{color:var(--muted,#4a4f6a)}body.lk-em .tro-tx .tro-pct{color:var(--red,#b3261e)}
body.lk-em .tro-row:not(.got){opacity:1}body.lk-em .tro-row:not(.got) .tro-tx b{color:var(--muted,#4a4f6a)}
body.lk-em .tro-pin{border:2.5px solid var(--ink);color:var(--ink);background:var(--paper,#fffaf0);font:700 14px Jost,sans-serif;box-shadow:0 2px 0 var(--ink)}body.lk-em .tro-pin.on{background:var(--gold,#e8b84a);color:var(--ink)}
body.lk-em .tro-vh{font:400 20px 'Alfa Slab One',serif;color:var(--ink)}body.lk-em .tro-vh span,body.lk-em .tro-vrow em,body.lk-em .tro-vt small,body.lk-em .tro-vm th{color:var(--muted,#4a4f6a)}
body.lk-em .tro-vrow,body.lk-em .tro-vm td{border-bottom:2px solid var(--rule,#d8c8a4)}body.lk-em .tro-vrow span{color:var(--ink);font-family:Jost,sans-serif}body.lk-em .tro-vrow.tro-big span{font:400 24px 'Alfa Slab One',serif}
body.lk-em .tro-vm td.win{background:var(--gold,#e8b84a);color:var(--ink)}
`;
