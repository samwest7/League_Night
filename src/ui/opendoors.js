// Open Doors (Sam, Dec 24): the weekly league night at the venue. This week's 3 machines, 2 tries each on a shared
// shuffle, the live board all evening, final results with the winner's prize ticket, and past nights.
// Kept out of app.js: app.js hands over what this needs once (initOpenDoors) and calls the hooks below.
import { OD, localMin, localDate } from '../engine/opendoors.ts';

let X = null; // { esc, PF, ACCT, ui, showModal, toast, signInBtn, openLeague, startTry(slug, slot), practise(key), site, home() }
export function initOpenDoors(ctx) {
  X = ctx;
  if (typeof document !== 'undefined' && !document.getElementById('od-css')) { const st = document.createElement('style'); st.id = 'od-css'; st.textContent = CSS; document.head.appendChild(st); }
  // the live board keeps itself up to date while it's open
  if (typeof setInterval !== 'undefined') setInterval(() => { const D = X.ui.od; if (X.ui.modal === 'od' && document.visibilityState === 'visible' && D && D.night && !D.err && ['before', 'live', 'closing'].includes(D.night.state)) loadOD(X.ui.odSlug, true); }, 20000);
  setTimeout(loadTonight, 1100);
  if (typeof setInterval !== 'undefined') setInterval(() => { if (document.visibilityState === 'visible') loadTonight(); }, 5 * 60e3);
}

// ---- times: the league's own clock (Atlantic), whatever the phone's time zone
const hm = (ms) => { const m = localMin(ms), h = m / 60 | 0, mi = m % 60; return `${(h + 11) % 12 + 1}${mi ? ':' + String(mi).padStart(2, '0') : ''} ${h >= 12 ? 'pm' : 'am'}`; };
const span = (n) => `${hm(n.start).replace(/ pm$/, '')}\u2013${hm(n.end)}`;
const dLong = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' });
const dShort = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
const dYear = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const left = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 2880 ? Math.floor(m / 1440) + ' days' : m >= 1440 ? '1 day ' + Math.floor((m - 1440) / 60) + ' h' : m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; };
const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const nowOf = (D) => Date.now() + (D && D.skew || 0); // the server's clock

// ---- loading
export function openOD(slug) {
  const ui = X.ui; ui.odSlug = slug || ui.odSlug || 'flippins'; ui.odPast = null; ui.odArm = null; ui.modal = 'od';
  if (!ui.od || ui.od.league && ui.od.league.slug !== ui.odSlug) ui.od = null;
  X.showModal(); loadOD(ui.odSlug);
}
export function loadOD(slug, quiet) {
  const ui = X.ui;
  return fetch('/api/od?slug=' + encodeURIComponent(slug || 'flippins'), { credentials: 'same-origin' }).then((r) => r.json()).then((j) => {
    if (j && !j.error) j.skew = j.now - Date.now();
    ui.od = j && !j.error ? j : { err: (j && j.error) || 'not found' };
    if (ui.modal === 'od' && !ui.odPast) X.showModal();
  }).catch(() => { if (!quiet) { ui.od = { err: 'net' }; if (ui.modal === 'od') X.showModal(); } });
}
function loadPast(date) {
  const ui = X.ui; ui.odPast = { date }; X.showModal();
  fetch('/api/od?slug=' + encodeURIComponent(ui.odSlug) + '&night=' + date, { credentials: 'same-origin' }).then((r) => r.json()).then((j) => { ui.odPast = j && j.past ? j.past : { date, err: 1 }; if (ui.modal === 'od') X.showModal(); })
    .catch(() => { ui.odPast = { date, err: 1 }; if (ui.modal === 'od') X.showModal(); });
}
// tonight's nights for the home screen card
export function loadTonight() {
  if (!X || !X.site) return;
  fetch('/api/od/tonight', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => {
    const was = JSON.stringify(X.ui.odTonight || null); X.ui.odTonight = j && j.nights ? j.nights.map((n) => Object.assign(n, { skew: j.now - Date.now() })) : [];
    if (JSON.stringify(X.ui.odTonight) !== was) X.home();
  }).catch(() => {});
}

// ---- home screen card on the night: "Open Doors tonight 7-10"
export function odHomeHtml() {
  const L = (X && X.ui.odTonight) || [];
  const n = L.find((x) => x.state !== 'off');
  if (!n) return '';
  const sub = n.state === 'before' ? `${X.esc(n.venue.split(',')[0])} \u00b7 starts in ${left(n.start - Date.now() - n.skew)}` : n.state === 'live' ? `Live now \u00b7 ${left(n.end - Date.now() - n.skew)} left \u00b7 tap to play` : n.state === 'closing' ? 'Last scores coming in' : 'Results are in';
  return `<button class="c-card od-home" data-h="odopen" data-slug="${X.esc(n.slug)}"><span class="od-dot${n.state === 'live' ? ' on' : ''}"></span><span><b>Open Doors tonight ${span(n)}</b><small>${sub}</small></span><span class="go">\u203a</span></button>`;
}
// the way in from the Leagues screen and the league page
export function odEntryHtml(slug, night) {
  return `<button class="hb pri od-entry" data-a="odopen" data-slug="${X.esc(slug)}">Open Doors<small>league night${night ? ' \u00b7 ' + X.esc(night) : ''} \u00b7 anyone signed in can play</small></button>`;
}

// ---- the screen
export function odModal(m) {
  if (m !== 'od') return null;
  const ui = X.ui, D = ui.od, P = ui.odPast;
  const k = 'od' + (ui.odSlug || '') + (P ? 'p' + P.date : '') + (D ? D.err ? 'e' : 'd' : 'l');
  return { k, h: `<div class="bh">Open Doors <button data-a="close">Close</button></div><div class="bb od">${P ? pastHtml(P) : bodyHtml(D)}</div>` };
}
function bodyHtml(D) {
  if (!D) return '<p>Loading\u2026</p>';
  if (D.err) return `<p>${D.err === 'net' ? 'Couldn\u2019t load Open Doors. Check your connection.' : 'No Open Doors here.'}</p>`;
  const n = D.night, lg = D.league;
  const head = `<p class="lbnote od-where">${X.esc(lg.venue)}</p>`;
  if (!n) return head + '<p>This league doesn\u2019t have a league night set yet.</p>';
  const ms = D.machines || [], now = nowOf(D);
  let card = '', body = '';
  if (n.state === 'off') {
    const nx = n.next;
    card = `<div class="od-card"><em class="od-tag">NO NIGHT THIS WEEK</em><b>${nx ? 'Next: ' + X.esc(dLong(nx.date)) : 'No nights scheduled'}</b><span>${n.why === 'skip' ? `No Open Doors on ${X.esc(dShort(n.date))}.` : 'Open Doors hasn\u2019t started yet.'}${nx ? ` Doors open ${span(nx)} at the bar.` : ''}</span></div>`;
    body = ms.length ? machinesHtml(D, 'before') : nx ? `<p class="lbnote">This week\u2019s 3 machines are announced on the Monday before, so you can practise them in free play.</p>` : '';
  } else {
    const tonight = n.date === localDate(now);
    if (n.state === 'before') card = `<div class="od-card"><em class="od-tag">${tonight ? 'TONIGHT' : 'THIS WEEK'}</em><b>${X.esc(dLong(n.date))} \u00b7 ${span(n)}</b><span>Doors open in <strong class="od-cd">${left(n.start - now)}</strong>. Practise this week\u2019s machines in free play.</span></div>`;
    else if (n.state === 'live') card = `<div class="od-card live"><em class="od-tag"><i class="od-dot on"></i>LIVE NOW</em><b>Doors close at ${hm(n.end)}</b><span><strong class="od-cd">${left(n.end - now)}</strong> left \u00b7 ${OD.tries} tries a machine, your best counts</span></div>`;
    else if (n.state === 'closing') card = `<div class="od-card"><em class="od-tag">DOORS CLOSED</em><b>Last scores coming in</b><span>Tries started before ${hm(n.end)} can still post until ${hm(n.last)}. Final results right after.</span></div>`;
    else card = D.final ? ticketHtml(D.final, n.date) : '';
    body = (n.state === 'done' && D.final ? podiumHtml(D.final) : '') + machinesHtml(D, n.state) + totalsHtml(D, n.state);
  }
  const who = !D.signedIn ? `<div class="od-who"><p>Sign in to play your tries. Anyone can watch the board.</p>${X.signInBtn('Sign in to play')}</div>`
    : !D.member ? `<div class="od-who"><p>Not in the league yet? You can still play. Members get a \u2605 on the board, season standings and local achievements.</p><button class="hb" data-a="odjoin" data-slug="${X.esc(lg.slug)}">Join the league<small>${X.esc(lg.name)}</small></button></div>` : '';
  const rules = `<details class="od-rules"><summary>How Open Doors works</summary><p>Every ${n ? X.esc(dLong(n.date).split(',')[0]) : 'week'} ${span(n.state === 'off' && n.next ? n.next : n)} at ${X.esc(lg.venue.split(',')[0])}: 3 machines, announced Monday. You get ${OD.tries} tries on each, and your best counts. Everyone\u2019s try 1 on a machine has the same shuffle; try 2 is a new one. A try you leave part way still counts as used.</p><p>Each machine pays ${OD.pts.join(', ')} pts for 1st, 2nd and 3rd, and ${OD.rest} pt to everyone else who posts. A tie goes to whoever posted first. Most pts over the 3 machines wins the night and a dated prize ticket for their trophy case.</p></details>`;
  const past = D.pastNights && D.pastNights.length ? `<h3 class="lbh">Past nights</h3><div class="pastl">${D.pastNights.map((p) => `<button class="pastr" data-a="odpast" data-v="${p.date}"><span class="pd"><b>${X.esc(dShort(p.date))}</b><small>${p.players} played</small></span><span class="pw">${p.winner ? `\u{1F3C6} ${X.esc(p.winner)} <b>${p.pts} pts</b>` : ''}</span><i>\u203a</i></button>`).join('')}</div>` : '';
  return head + card + who + body + rules + past;
}
const badge = (r) => r.member ? '<i class="od-mb" title="League member" aria-label="league member">\u2605</i>' : '';
function machinesHtml(D, state) {
  const ms = D.machines || [];
  if (!ms.length) return '';
  const mine = (D.me && D.me.tries) || [], ui = X.ui;
  const rowsOf = (slot) => (D.board && D.board.machines[slot] && D.board.machines[slot].rows) || [];
  return `<h3 class="lbh">${state === 'done' ? 'Machines' : 'This week\u2019s machines'}</h3><div class="od-ms">${ms.map((m) => {
    const t = mine[m.slot] || { used: 0, left: OD.tries, best: null }, rows = rowsOf(m.slot), me = rows.find((r) => r.me);
    let act = '';
    if (state === 'before' || state === 'off') act = `<button class="od-btn" data-a="odprac" data-k="${X.esc(m.key)}">Practise</button>`;
    else if (state === 'live' && D.signedIn) act = t.left ? (ui.odArm === m.slot ? `<button class="od-btn go" data-a="odgo" data-slot="${m.slot}">Start try ${t.used + 1} now</button>` : `<button class="od-btn pri" data-a="odplay" data-slot="${m.slot}">Play try ${t.used + 1}</button>`) : '<span class="od-done">Both tries used</span>';
    const tries = D.signedIn && (state === 'live' || state === 'closing') ? `<span class="od-tries" aria-label="${t.left} of ${OD.tries} tries left">${Array.from({ length: OD.tries }, (_, i) => `<i class="${i < t.used ? 'used' : ''}"></i>`).join('')} ${t.left}/${OD.tries} left</span>` : '';
    const best = t.best != null ? `<span class="od-best">Your best <b>${X.PF(t.best, m.name)}</b>${me ? ` \u00b7 ${ord(me.place)}` : ''}</span>` : '';
    const top = state === 'before' || state === 'off' ? '' : rows.length ? `<ol class="od-top">${rows.slice(0, 3).map((r) => `<li${r.me ? ' class="me"' : ''}><i class="od-pl">${r.place}</i><span>${X.esc(r.name)}${badge(r)}</span><b>${X.PF(r.score, m.name)}</b><em>${r.pts} pts</em></li>`).join('')}${me && me.place > 3 ? `<li class="me"><i class="od-pl">${me.place}</i><span>${X.esc(me.name)}${badge(me)}</span><b>${X.PF(me.score, m.name)}</b><em>${me.pts} pts</em></li>` : ''}</ol>${rows.length > 3 ? `<small class="od-more">${rows.length} posted</small>` : ''}` : '<p class="lbe">No scores yet.</p>';
    const arm = ui.odArm === m.slot && state === 'live' ? `<p class="od-arm">Try ${t.used + 1} of ${OD.tries}. Leaving part way still uses it.</p>` : '';
    return `<div class="od-m"><div class="od-mh"><span class="od-mn"><b>${X.esc(m.name)}</b><small>${m.year ? m.year + ' \u00b7 ' : ''}${({ em: 'EM', ss: 'Solid state', dmd: 'Dot matrix', modern: 'Modern' })[m.era] || ''}</small></span>${act}</div>${arm}${tries || best ? `<div class="od-me">${tries}${best}</div>` : ''}${top}</div>`;
  }).join('')}</div>`;
}
function totalsHtml(D, state) {
  if (state === 'before' || !D.board) return '';
  const T = D.board.totals || [];
  return `<h3 class="lbh">${state === 'done' ? 'Final standings' : 'Tonight\u2019s standings'}</h3>${T.length ? `<ol class="od-tot">${T.map((r) => `<li${r.me ? ' class="me"' : ''}><i class="od-pl">${r.place}</i><span>${X.esc(r.name)}${badge(r)}</span><small>${r.places.map((p) => p ? ord(p) : '\u2013').join(' \u00b7 ')}</small><b>${r.pts} pts</b></li>`).join('')}</ol>` : '<p class="lbe">No scores yet tonight.</p>'}${T.some((r) => r.member) ? '<p class="lbnote">\u2605 league member</p>' : ''}`;
}
function ticketHtml(F, date) {
  const w = F.winner;
  if (!w) return `<div class="od-card"><em class="od-tag">FINAL</em><b>No scores tonight</b><span>Nobody posted a try this week.</span></div>`;
  return `<div class="od-ticket"><div class="od-tl"><small>PRIZE TICKET</small><b>OPEN DOORS</b><span>${X.esc(dYear(date))}</span></div><div class="od-tr"><small>WINNER</small><b>${X.esc(w.name)}</b><span>${w.pts} pts${F.solo ? ' \u00b7 solo night' : ''}</span></div></div>`;
}
function podiumHtml(F) {
  const p = (F.podium || []).slice(1);
  return p.length ? `<div class="od-pod">${p.map((r) => `<span><i>${ord(r.place)}</i>${X.esc(r.name)}${badge(r)} <b>${r.pts} pts</b></span>`).join('')}</div>` : '';
}
function pastHtml(P) {
  const back = '<button class="linkb" data-a="odback2">\u2039 This week</button>';
  if (!P.winner && !P.err && !P.totals) return back + '<p>Loading\u2026</p>';
  if (P.err) return back + '<p>Couldn\u2019t load that night.</p>';
  return `${back}${ticketHtml(P, P.date)}${podiumHtml(P)}<h3 class="lbh">Machines</h3><div class="od-ms">${(P.machines || []).map((m) => `<div class="od-m"><div class="od-mh"><span class="od-mn"><b>${X.esc(m.name)}</b></span></div>${m.rows.length ? `<ol class="od-top">${m.rows.map((r) => `<li><i class="od-pl">${r.place}</i><span>${X.esc(r.name)}${badge(r)}</span><b>${X.PF(r.score, m.name)}</b><em>${r.pts} pts</em></li>`).join('')}</ol>` : '<p class="lbe">No scores.</p>'}</div>`).join('')}</div>
    <h3 class="lbh">Final standings</h3><ol class="od-tot">${(P.totals || []).map((r) => `<li><i class="od-pl">${r.place}</i><span>${X.esc(r.name)}${badge(r)}</span><b>${r.pts} pts</b></li>`).join('')}</ol>`;
}

// ---- taps (return true when handled)
export function odClick(a, b) {
  if (!X || !/^od/.test(a)) return false;
  const ui = X.ui;
  if (a === 'odopen') openOD(b.dataset.slug);
  else if (a === 'odplay') { ui.odArm = +b.dataset.slot; X.showModal(); }
  else if (a === 'odgo') { ui.odArm = null; X.startTry(ui.odSlug, +b.dataset.slot); }
  else if (a === 'odprac') X.practise(b.dataset.k);
  else if (a === 'odjoin') X.openLeague(b.dataset.slug);
  else if (a === 'odpast') loadPast(b.dataset.v);
  else if (a === 'odback2') { ui.odPast = null; X.showModal(); }
  else return false;
  return true;
}

const CSS = `
#mbox .bb.od .od-where{margin:0 0 8px}
#mbox .bb.od .od-card{background:var(--ink);color:var(--ivory);border-radius:14px;padding:12px 14px;margin:4px 0 12px;display:flex;flex-direction:column;gap:4px}
#mbox .bb.od .od-card b{font:var(--fsw) 20px/24px var(--fs);color:var(--gold-lit,#ffcf4d)!important}
#mbox .bb.od .od-card span{display:block;font-size:14px;line-height:19px;color:#f1e3c8!important}
#mbox .bb.od .od-card strong{color:#fff!important}
#mbox .bb.od .od-tag{align-self:flex-start;font:700 11px/1 var(--fb);letter-spacing:1.5px;font-style:normal;background:var(--gold);color:var(--ink)!important;border-radius:999px;padding:5px 9px;display:inline-flex;align-items:center;gap:6px}
#mbox .bb.od .od-card.live .od-tag{background:var(--red);color:var(--ivory)!important}
.od-dot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#9b937c;flex:none}
.od-dot.on{background:#3fe07a;box-shadow:0 0 0 3px #3fe07a44;animation:odp 1.4s ease-in-out infinite}
@keyframes odp{50%{box-shadow:0 0 0 6px #3fe07a11}}
#mbox .bb.od .od-who{border:2px dashed var(--rule);border-radius:12px;padding:8px 10px 10px;margin:0 0 10px}
#mbox .bb.od .od-who p{margin:0 0 8px;font-size:14px;color:var(--tx)}
#mbox .bb.od .od-who .hb{flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:0;min-height:52px}
#mbox .bb.od .od-who .hb small{display:block;font-size:12px;font-weight:500}
.od-ms{display:flex;flex-direction:column;gap:10px}
#mbox .bb.od .od-m{background:var(--paper);border:2.5px solid var(--edge);border-radius:14px;padding:9px 11px;box-shadow:0 3px 0 var(--drop)}
.od-mh{display:flex;align-items:center;gap:8px}
.od-mn{flex:1;min-width:0;display:flex;flex-direction:column}
#mbox .bb.od .od-mn b{font:var(--fsw) 17px/20px var(--fs);color:var(--tx)}
#mbox .bb.od .od-mn small{font-size:12px;color:var(--muted)}
#mbox .bb.od .od-btn{flex:none;min-height:40px;padding:0 14px;border:2.5px solid var(--edge);border-radius:20px;background:var(--paper);color:var(--tx);font:700 14px var(--fb);box-shadow:0 3px 0 var(--drop);cursor:pointer}
#mbox .bb.od .od-btn.pri{background:var(--gold);color:var(--ink)}
#mbox .bb.od .od-btn.go{background:var(--red);color:var(--ivory)}
.od-btn:active{transform:translateY(2px);box-shadow:none!important}
#mbox .bb.od .od-done{font-size:13px;font-weight:700;color:var(--muted)}
#mbox .bb.od .od-arm{margin:6px 0 0;font-size:13px;color:var(--tx)}
#mbox .bb.od .od-me{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;margin-top:6px;font-size:13px;color:var(--tx)}
.od-tries{display:inline-flex;align-items:center;gap:4px;font-weight:700}
.od-tries i{width:11px;height:11px;border-radius:50%;border:2px solid var(--edge);background:var(--gold);color:var(--ink)}.od-tries i.used{background:transparent}
.od-best b{font-variant-numeric:tabular-nums}
#mbox .bb.od ol.od-top,#mbox .bb.od ol.od-tot{margin:6px 0 0;padding:0;list-style:none}
#mbox .bb.od ol.od-top li,#mbox .bb.od ol.od-tot li{display:flex;align-items:baseline;gap:6px;padding:4px 0;border-bottom:1px dashed var(--rule);font-size:14px;color:var(--tx)}
#mbox .bb.od .od-pl{font-style:normal;font-weight:700;min-width:18px;color:var(--tx)}
#mbox .bb.od ol li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--tx)}
#mbox .bb.od ol li b{font-variant-numeric:tabular-nums;color:var(--tx)}
#mbox .bb.od ol.od-top li em{font-style:normal;font-size:12px;font-weight:700;color:var(--red-ink,#a3230f);min-width:38px;text-align:right}
#mbox .bb.od ol.od-tot li small{font-size:12px;color:var(--muted)}
#mbox .bb.od ol li.me span,#mbox .bb.od ol li.me b{font-weight:700}
#mbox .bb.od ol li.me{background:#f3b53022}
#mbox .bb.od .od-more{display:block;margin-top:3px;font-size:12px;color:var(--muted)}
#mbox .bb.od .od-mb{font-style:normal;color:var(--red-ink,#a3230f);margin-left:4px;font-size:12px}
#mbox .bb.od .od-ticket{display:flex;margin:4px 0 10px;border-radius:12px;overflow:hidden;border:3px solid var(--edge);box-shadow:0 4px 0 var(--drop);background:var(--gold);color:var(--ink)}
#mbox .bb.od .od-tl,#mbox .bb.od .od-tr{display:flex;flex-direction:column;justify-content:center;gap:2px;padding:10px 12px;color:var(--tx)}
#mbox .bb.od .od-tl{flex:0 0 40%;border-right:3px dashed var(--edge);background:var(--gold-lit,#ffcf4d);color:var(--ink)}
#mbox .bb.od .od-tr{flex:1;min-width:0}
#mbox .bb.od .od-ticket small{font:700 10px/1 var(--fb);letter-spacing:1.6px;color:var(--tx)}
#mbox .bb.od .od-tl b{font:var(--fsw) 15px/18px var(--fs);color:var(--tx)}
#mbox .bb.od .od-tr b{font:var(--fsw) 19px/23px var(--fs);color:var(--tx);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mbox .bb.od .od-ticket span{font-size:13px;font-weight:600;color:var(--tx)}
#mbox .bb.od .od-pod{display:flex;flex-direction:column;gap:4px;margin:0 0 6px}
#mbox .bb.od .od-pod span{font-size:14px;color:var(--tx)}#mbox .bb.od .od-pod i{font-style:normal;font-weight:700;display:inline-block;min-width:34px}
#mbox .bb.od .od-rules{margin:12px 0 4px;font-size:14px;color:var(--tx)}.od-rules summary{font-weight:700;cursor:pointer}#mbox .bb.od .od-rules p{margin:6px 0;color:var(--tx)}
.c-card.od-home{background:var(--ink)!important;color:var(--ivory)!important}.c-card.od-home b{color:var(--gold-lit,#ffcf4d)}.c-card.od-home small{color:#e6dcc4!important}
.hb.od-entry{margin-bottom:8px}
#mbox .bb.od .pastr .pw b{color:var(--red-ink,#a3230f)}
`;
