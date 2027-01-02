// Phone walkthroughs for the automatic checks. A real browser plays scripted journeys against the private
// test server (checks/wrangler.checks.jsonc) at phone and desktop sizes, saving a screenshot of each step.
// A journey fails on a browser error, a crash, a missing screen, or action buttons covered by an overlay.
//   node checks/journeys.mjs [--only name] [--base http://127.0.0.1:8787]
import { chromium } from 'playwright';
import WebSocket from 'ws';
import fs from 'node:fs';
import http from 'node:http';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg('--base', 'http://127.0.0.1:8787');
const ONLY = arg('--only', '');
const SIZE = arg('--size', ''); // e.g. --size iphone: run each chosen journey once, at that size
const RAN = new Set();
const OUT = 'checks-report', SHOTS = OUT + '/shots';
fs.mkdirSync(SHOTS, { recursive: true });
const SIZES = { iphone: { width: 390, height: 844 }, small: { width: 375, height: 667 }, tiny: { width: 360, height: 640 }, large: { width: 430, height: 932 }, desktop: { width: 1280, height: 800 }, wide: { width: 1920, height: 1080 } };
// Requests the checks can't reach in a sandbox (fonts, CDNs) are not the game's fault.
const IGNORE = /net::ERR|Failed to load resource|ERR_CONNECTION|ERR_NAME|jsdelivr|googleapis|gstatic|favicon/i;

// Each page stands for its own phone, all of them on and showing the game. Without these flags Chrome treats the pages
// it isn't painting as hidden and holds back their animation frames: a host page then never drew the join prompt, and
// waits that poll on frames never finished (friend-join, CI Dec 29).
const browser = await chromium.launch({ args: [`--host-resolver-rules=MAP flippergames.ca ${new URL(BASE).host}`, '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
const results = [];
let userN = 0;
// test sign-ins keep 4 digits. Every walkthrough that needs its own account takes it from here, so the two phone sizes
// (which start in the same millisecond) and the walkthroughs running beside them never share one. A random start keeps
// a reused test server from handing back last run's accounts.
let ACC = 1000 + Math.floor(Math.random() * 8900);
function acct(k = 1) { if (ACC + k > 9999) ACC = 1000; const n = ACC; ACC += k; return n; }

// One player: a fresh browser profile, optionally signed in as a made-up test account.
async function player(size, { signIn = null, settings = { tutDone: true, speed: 'instant' }, beta = false, intro = false, before = null, server = false } = {}) {
  const ctx = await browser.newContext({ viewport: SIZES[size], deviceScaleFactor: 1, hasTouch: !['desktop', 'wide'].includes(size), isMobile: !['desktop', 'wide'].includes(size) });
  // the site only switches on its online parts at flippergames.ca, so map that name to the test server
  // and carry the game's secure WebSocket over to the test server's plain one
  await ctx.routeWebSocket(/.*/, (ws) => {
    if (ctx._blockWs) return; // a server that never answers: the socket opens and stays silent
    const u = ws.url().replace('wss://flippergames.ca', BASE.replace(/^http/, 'ws')).replace('ws://flippergames.ca', BASE.replace(/^http/, 'ws'));
    const srv = new WebSocket(u, { headers: { Origin: 'http://flippergames.ca', Cookie: ctx._ck || '' } });
    const q = [], link = { srv, frozen: false }; (ctx._links ||= []).push(link); // journeys can cut or freeze a phone's line
    srv.on('open', () => q.splice(0).forEach((m) => srv.send(m)));
    srv.on('message', (m, bin) => { if (link.frozen) return; try { ws.send(bin ? m : m.toString()); } catch {} });
    srv.on('close', () => { try { ws.close(); } catch {} });
    srv.on('error', () => {});
    ws.onMessage((m) => { if (link.frozen) return; srv.readyState === 1 ? srv.send(m) : q.push(m); });
    ws.onClose(() => { try { srv.close(); } catch {} });
  });
  // the new look's opening plays once per visit; the walkthroughs start past it
  if (!intro) await ctx.addInitScript(() => { try { sessionStorage.setItem('ln_open', '1'); } catch (e) {} });
  const pg = await ctx.newPage();
  pg._ctx = ctx;
  pg._errs = [];
  pg.on('pageerror', (e) => pg._errs.push('error: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error' && !IGNORE.test(m.text())) pg._errs.push('console: ' + m.text().slice(0, 300)); });
  if (signIn != null) { await pg.goto(`http://flippergames.ca/api/auth/dev?u=${signIn}`); ctx._ck = (await ctx.cookies()).map((c) => `${c.name}=${c.value}`).join('; '); }
  pg._path = beta ? '/league-night-beta/' : '/league-night/';
  await pg.goto('http://flippergames.ca' + pg._path);
  // a clean profile with these settings. Since LN-142 a bot game on the site runs on the server; most walkthroughs drive a
  // phone game (the offline fallback, and the first game), so they keep bot games on the phone unless `server` is set.
  // `before` writes anything else into localStorage before the game loads (an old ln_look, say)
  await pg.evaluate(([s, b]) => { localStorage.clear(); if (s) localStorage.setItem('ln_settings', JSON.stringify(s)); for (const [k, v] of Object.entries(b || {})) localStorage.setItem(k, v); }, [settings, Object.assign(server ? {} : { ln_localbots: '1' }, before)]);
  await pg.reload();
  await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 });
  await pg.waitForTimeout(600);
  return pg;
}


// ---- contrast: every visible piece of text on a screen against what's really behind it (WCAG AA)
const AUDIT = () => {
  const P = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const L = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bot) => { const a = top[3]; return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1]; };
  const bgOf = (el) => { const stack = []; let e = el, img = false; while (e && e.nodeType === 1) { const cs = getComputedStyle(e); if (cs.backgroundImage && cs.backgroundImage !== 'none' && !/url\(/.test(cs.backgroundImage)) { const m = cs.backgroundImage.match(/rgba?\([^)]+\)/g); if (m) { stack.push(P(m[Math.floor(m.length / 2)])); img = true; } } const c = P(cs.backgroundColor); if (c && c[3] > 0) { stack.push(c); if (c[3] >= 1) break; } e = e.parentElement; } let col = [255, 255, 255, 1]; for (let i = stack.length - 1; i >= 0; i--) col = over(stack[i], col); return { col, img }; };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'SVG', 'svg', 'path'].includes(el.tagName)) continue;
    if (el.closest('svg[aria-hidden=true]')) continue; // artwork (the cabinet drawings' backglass words): hidden from readers, and drawn with fill, not color
    const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    if (!txt) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
    { const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)); const top = document.elementFromPoint(x, y); if (!top || !(el.contains(top) || top.contains(el))) continue; }
    let e = el, op = 1, hid = false; while (e && e.nodeType === 1) { const c = getComputedStyle(e); op *= +c.opacity; if (c.display === 'none') hid = true; e = e.parentElement; } if (hid || op < 0.6) continue;
    const fg = P(cs.color); if (!fg) continue; const { col: bg, img } = bgOf(el); const f2 = over(fg, bg);
    const l1 = L(f2), l2 = L(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, big = size >= 24 || (bold && size >= 18.66);
    const need = big ? 3 : 4.5;
    if (ratio < need) { const path = []; let q = el; for (let i = 0; i < 3 && q && q.nodeType === 1; i++, q = q.parentElement) path.unshift(q.tagName.toLowerCase() + (q.id ? '#' + q.id : '') + (q.classList.length ? '.' + [...q.classList].slice(0, 2).join('.') : '')); out.push({ t: txt.slice(0, 40), sel: path.join(' > '), ratio: +ratio.toFixed(2), need, img, fg: cs.color, bg: 'rgb(' + bg.slice(0, 3).map(Math.round).join(',') + ')' }); }
  }
  return out;
};

// break a phone's line on purpose: cut = the network drops (sleep, tunnel); freeze = it looks open but nothing flows (wifi to cellular)
const links = (pg) => pg._ctx._links || [];
const cut = (pg) => { for (const l of links(pg)) { try { l.srv.terminate(); } catch {} } };
const freeze = (pg) => { for (const l of links(pg)) l.frozen = true; };
const thaw = (pg) => { for (const l of links(pg)) l.frozen = false; };
const openLinks = (pg) => links(pg).filter((l) => l.srv.readyState === 1 && !l.frozen).length;
const tap = (pg, sel) => pg.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
async function must(pg, sel, what, ms = 8000) {
  try { await pg.waitForSelector(sel, { timeout: ms, state: 'attached' }); } catch { throw new Error(`${what}: never appeared (${sel})`); }
}

// a match seed that makes player `hi` match on machine `mi` (same hash as the engine's drawMatch)
function seedOf(str) { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h | 0; }
function mix32(h) { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h | 0; }
function findMatchSeed(mi, hi) { for (let x = 1; x < 1e6; x++) { const h = (k) => (mix32(seedOf(x + ':' + mi + ':' + k)) >>> 0) % 10; if (h('m') === h('p' + hi)) return x; } throw new Error('no match seed found'); }
// Plays the current game for whoever's turn it is on this phone, like a steady player would.
async function playUntil(pg, done, { limit = 2500, moves = Infinity } = {}) {
  let n = 0;
  for (let i = 0; i < limit; i++) {
    const st = await pg.evaluate(() => {
      const L = window.__ln, S = L.S, a = L.act;
      if (!S.players || S.phase === 'setup') return 'setup';
      if (L.ui && L.ui.modal === 'initials' && !window.__keepIni) { document.querySelector('#mbox [data-a=inilater]')?.click(); return 'modal'; }
      if (S.phase === 'over') return 'over';
      if (S.phase === 'between') { document.querySelector('#mbox [data-a=next], #mbox .btns button')?.click(); return 'between'; }
      const p = S.players[S.cur];
      if (L.NET.mode && p.pid !== L.NET.myId) return 'wait';
      if (p.bot) return 'bot';
      if (document.getElementById('modal').classList.contains('open')) { document.querySelector('#mbox .btns button:not(.alt), #mbox [data-a=close]')?.click(); return 'modal'; }
      if (S.lzAsk) { a('lzno'); return 'lz'; }
      if (S.trim > 0) { a('disc', [{ z: 'h', i: 0 }]); return 'trim'; }
      if (S.takes > 0) { a('takeDeck'); return 'take'; }
      const r = L.ready(); if (r.length) { a('obj', r[0]); return 'obj'; }
      if (S.drained || S.tiltWait) { a('end'); return 'end'; }
      if (S.flips < 3 && S.warn < 2) { a('flip'); return 'flip'; }
      a('drain'); return 'drain';
    });
    if (['flip', 'obj', 'take', 'end', 'drain', 'trim', 'lz'].includes(st)) n++;
    if (await done(st) || n >= moves) return st;
    await pg.waitForTimeout(st === 'wait' || st === 'bot' ? 120 : 60);
  }
  throw new Error('the game never got there (it may be stuck)');
}

// Nothing drawn over the Flip and End ball buttons while the table is showing.
async function buttonsClear(pg) {
  return pg.evaluate(() => {
    const home = document.getElementById('home'); if (!home || !home.hidden) return null;
    const btns = [...document.querySelectorAll('#app .actions button')].filter((b) => !b.hidden && b.offsetParent);
    if (!btns.length) return null;
    const vh = innerHeight;
    for (const b of btns) { const r = b.getBoundingClientRect(); if (r.bottom > vh + 2 || r.top < 0) return `the ${b.id || 'action'} button is off the screen`; }
    const ar = btns.map((b) => b.getBoundingClientRect());
    for (const el of document.querySelectorAll('#fx > *')) {
      if (el.classList.contains('redflash')) continue; // a 0.7 s red vignette on a tilt, see-through in the middle
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.2) continue;
      const r = el.getBoundingClientRect(); if (r.width < 40 || r.height < 40) continue;
      const solid = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' || cs.backgroundImage !== 'none';
      if (!solid) continue;
      for (const b of ar) { const ox = Math.min(r.right, b.right) - Math.max(r.left, b.left), oy = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top); if (ox > b.width * 0.5 && oy > b.height * 0.5) return `an overlay (${el.className}) covers the action buttons [overlay ${Math.round(r.top)}-${Math.round(r.bottom)}, buttons ${Math.round(b.top)}-${Math.round(b.bottom)}, room ${getComputedStyle(document.getElementById('fx')).getPropertyValue('--bnB')}]`; }
    }
    return null;
  });
}

// a walkthrough that fails is run once more (the GitHub runner is slower and online timings vary); both tries are reported
async function run(name, size, fn) {
  const before = results.length;
  await run1(name, size, fn);
  const r = results[results.length - 1];
  if (results.length > before && r && !r.ok && !process.env.NO_RETRY) {
    console.log(`retry ${name} (${size}) once`);
    results.pop();
    await run1(name, size, fn);
    const r2 = results[results.length - 1];
    if (r2) { r2.retried = r.error; if (r2.ok) console.log(`ok   ${name} (${size}) on the second try (first: ${r.error})`); }
  }
}
async function run1(name, size, fn) {
  if (ONLY && !name.includes(ONLY)) return;
  if (SIZE) { if (RAN.has(name)) return; RAN.add(name); size = SIZE; }
  const t0 = Date.now(), steps = [], pages = [];
  const J = {
    size,
    player: async (o) => { const p = await player(size, o); pages.push(p); return p; },
    shot: async (pg, label) => {
      const file = `${name}--${size}--${String(steps.length + 1).padStart(2, '0')}.png`;
      await pg.screenshot({ path: `${SHOTS}/${file}` });
      const cover = await buttonsClear(pg);
      steps.push({ label, file, cover });
      if (cover) throw new Error(`${label}: ${cover}`);
    },
  };
  let error = null;
  try { await Promise.race([fn(J), new Promise((_, rej) => setTimeout(() => rej(new Error('took longer than 120 s')), 120000))]); } catch (e) { error = String(e.message || e).split('\n')[0]; }
  const errs = pages.flatMap((p) => p._errs);
  if (!error && errs.length) error = errs[0];
  if (error && pages[0] && !steps.some((s) => s.label === 'at the failure')) { try { const file = `${name}--${size}--fail.png`; await pages[pages.length - 1].screenshot({ path: `${SHOTS}/${file}` }); steps.push({ label: 'at the failure', file }); } catch {} }
  for (const p of pages) await p.context().close().catch(() => {});
  results.push({ name, size, ok: !error, error, errors: errs.slice(0, 5), steps, secs: Math.round((Date.now() - t0) / 100) / 10 });
  console.log(`${error ? 'FAIL' : 'ok  '} ${name} (${size}) ${error || ''}`);
}


// home -> Tonight -> insert coin -> press start (a local night; bots: opponents, n: machines).
// Since v0.66 (LN-209, Tonight is the table): + / − Machine set 1, 3 or 5 machines, and the seats hold you and the bots
// (a bot's seat taps out, an open seat opens Fill a seat). More options opens a table with a code; Play strangers is ranked.
async function startNight(pg, { who = 'bots', bots = 2, n = 3, play = true } = {}) {
  await must(pg, '.c-play', 'the home screen');
  await tap(pg, '.c-play'); await must(pg, '.c-coinbar', 'the Tonight card');
  if (who === 'online' || who === 'quick') {
    await tap(pg, `[data-h=${who === 'online' ? 'cmore' : 'cstrangers'}]`); await must(pg, '.c-coinbar', 'the setup screen');
    if (who === 'online') { await tap(pg, `[data-cn="${n}"]`); await pg.waitForTimeout(100); }
  } else {
    for (let i = 0; i < 4; i++) {
      const cur = await pg.evaluate(() => window.__ln.ui.tn.n); if (cur === n) break;
      await tap(pg, `[data-cn="${cur < n ? { 1: 3, 3: 5 }[cur] : { 5: 3, 3: 1 }[cur]}"]`); await pg.waitForTimeout(100);
    }
    for (let i = 0; i < 4 && (await pg.evaluate(() => window.__ln.ui.tn.ps.length)) > 0; i++) { await tap(pg, '[data-cseat=ps]'); await pg.waitForTimeout(80); }
    for (let i = 0; i < 6; i++) {
      const have = await pg.evaluate(() => window.__ln.ui.tn.bots); if (have === bots) break;
      if (have > bots) await tap(pg, '[data-cseat=bot]');
      else { await tap(pg, '[data-cseat=open]'); await must(pg, '[data-h=seatbot]', 'Fill a seat'); await tap(pg, '[data-h=seatbot]'); }
      await pg.waitForTimeout(100);
    }
    const got = await pg.evaluate(() => ({ n: window.__ln.ui.tn.n, bots: window.__ln.ui.tn.bots }));
    if (got.n !== n || got.bots !== bots) throw new Error(`Tonight did not set ${n} machines and ${bots} bots: ` + JSON.stringify(got));
  }
  if (!play) return;
  await must(pg, '.c-coinbtn.start', 'PRESS START after the coin');
  await tap(pg, '[data-h=cgo]');
}
// one signed-in phone hosts a ready-up lobby from Tonight (friends online); returns the code
async function hostOnline(a) {
  await startNight(a, { who: 'online', play: false });
  await tap(a, '[data-h=cgo]');
  await a.waitForFunction(() => window.__ln.NET.code && window.__ln.NET.rdy, null, { timeout: 10000 });
  return a.evaluate(() => window.__ln.NET.code);
}
// two signed-in phones in an online lobby (host a, guest b)
async function onlinePair(J) {
  const n = 200 + ++userN * 2, a = await J.player({ signIn: n }), b = await J.player({ signIn: n + 1 });
  const code = await hostOnline(a);
  await b.evaluate((c) => { location.href = '/league-night/?join=' + c; }, code);
  await b.waitForFunction(() => window.__ln && (window.__ln.NET.lobby || []).length >= 2 && window.__ln.NET.rdy, null, { timeout: 20000 }).catch(async () => {
    const db = await b.evaluate(() => { const N = window.__ln && window.__ln.NET; return N ? { lobby: N.lobby, rdy: N.rdy, mode: N.mode, status: N.status, fail: N.fail, failCode: N.failCode } : { page: 'no game object' }; }).catch((e) => ({ err: String(e) }));
    throw new Error('the guest never saw the lobby: ' + JSON.stringify(db));
  });
  await a.waitForFunction(() => (window.__ln.NET.lobby || []).length >= 2, null, { timeout: 10000 });
  return [a, b, code];
}
// everyone coins in (a phone already in has nothing to tap), then the host gets PRESS START
async function readyBoth(a, b) {
  for (const p of [a, b]) { await p.waitForSelector('[data-h=crdy], [data-h=cunrdy], [data-h=netstart]', { timeout: 10000 }).catch(() => {}); await tap(p, '[data-h=crdy]'); await p.waitForTimeout(300); }
  await a.waitForSelector('[data-h=netstart]', { timeout: 10000, state: 'attached' }).catch(() => { throw new Error('the host never got PRESS START after everyone coined in'); });
}
async function startOnline(a, b) { await readyBoth(a, b); await tap(a, '[data-h=netstart]'); for (const p of [a, b]) await p.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 15000 }); }
const inGame = (pg) => pg.evaluate(() => window.__ln.S.players.some((p) => p.pid === window.__ln.NET.myId));
async function whoseTurn(a, b) { return (await a.evaluate(() => { const L = window.__ln; return L.S.players[L.S.cur].pid === L.NET.myId; })) ? a : b; }
// repeat one step until it says it's done, waiting for each tap to reach the server
async function settle(pg, step, max = 10) {
  for (let i = 0; i < max; i++) {
    if (!(await pg.evaluate(step))) return;
    await pg.waitForFunction(() => !window.__ln.NET.pending, null, { timeout: 8000 }); await pg.waitForTimeout(200);
  }
}

const J_LIST = {
  'new-player': async (J) => {
    const pg = await J.player({ settings: null });
    await J.shot(pg, 'Home');
    await startNight(pg);
    // v0.72 (Sam, Jan 1): Start asks how a new player wants to learn
    await must(pg, '#mbox [data-a=tutcoach]', 'the how-to-learn sheet');
    await J.shot(pg, 'How to learn');
    await tap(pg, '#mbox [data-a=tutcoach]');
    await must(pg, '#mbox [data-a=introdone]', 'the welcome card');
    { const low = await pg.evaluate(AUDIT); if (low.length) throw new Error(`the welcome card has hard to read text: "${low[0].t}" (${low[0].ratio}:1)`); }
    await J.shot(pg, 'Welcome card');
    await tap(pg, '#mbox [data-a=introdone]'); await pg.waitForTimeout(500);
    if (!(await pg.evaluate(() => window.__ln.S.tutGame))) throw new Error('the first game is not the short tutorial game');
    await J.shot(pg, 'First game');
    // v0.71: the coach panel shows, and never covers the hand, the inlane or the buttons (Sam, Dec 31: the old tips covered the shot cards)
    await pg.waitForFunction(() => { const c = document.getElementById('tcoach'); return c && !c.hidden; }, null, { timeout: 6000 }).catch(() => { throw new Error('no coach panel in the first game'); });
    const cov = await pg.evaluate(() => {
      const r = document.getElementById('tcoach').getBoundingClientRect(), old = document.getElementById('coach');
      if (old && !old.hidden) return 'the old pointer tip is showing in the first game';
      for (const id of ['hand', 'lanewrap', 'flipBtn', 'mainBtn']) { const q = document.getElementById(id).getBoundingClientRect(); if (r.bottom > q.top + 1 && r.top < q.bottom - 1 && r.right > q.left && r.left < q.right) return 'the coach panel covers #' + id; }
      return '';
    });
    if (cov) throw new Error(cov);
    await playUntil(pg, async (st) => { if (st === 'flip' && !J._mid) { J._mid = 1; await J.shot(pg, 'Mid-game'); await pg.evaluate(() => { window.__ln.SET.speed = 'instant'; }); } return st === 'over'; });
    await must(pg, '#mbox [data-a=fullnight]', 'the full-night offer', 12000);
    await J.shot(pg, 'End of the first game');
  },
  'quick-tips': async (J) => {
    // v0.72 (Sam, Jan 1): Quick tips as I play starts the machine you picked, with a tip bubble and an arrow, not the coached game
    const pg = await J.player({ settings: null });
    await startNight(pg);
    await must(pg, '#mbox [data-a=tuttips]', 'the how-to-learn sheet');
    await tap(pg, '#mbox [data-a=tuttips]');
    await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 10000 }).catch(() => { throw new Error('Quick tips did not start a game'); });
    if (await pg.evaluate(() => window.__ln.S.tutGame)) throw new Error('Quick tips started the coached game');
    await pg.waitForFunction(() => { const t = document.querySelector('#hints .qtip'); return t && !t.hidden && document.querySelector('#hints .tarw:not([hidden])'); }, null, { timeout: 12000 }).catch(() => { throw new Error('no quick tip and arrow on the first flip'); });
    await J.shot(pg, 'First quick tip');
    const cov = await pg.evaluate(() => { const r = document.querySelector('#hints .qtip').getBoundingClientRect(); for (const id of ['flipBtn', 'mainBtn']) { const q = document.getElementById(id); if (!q || !q.offsetParent) continue; const b = q.getBoundingClientRect(); if (r.bottom > b.top + 1 && r.top < b.bottom - 1 && r.right > b.left && r.left < b.right) return 'the quick tip covers #' + id; } return ''; });
    if (cov) throw new Error(cov);
  },
  'match-initials': async (J) => {
    // a signed-in player finishes a machine: GAME OVER, the match (fixed to land on them), initials with flipper buttons, a credit, initials on the board
    const pg = await J.player({ signIn: acct() }); // a fresh account even on a reused test server
    await pg.evaluate(() => { window.__keepIni = 1; });
    await startNight(pg); await pg.waitForTimeout(800);
    const hi = await pg.evaluate(() => window.__ln.S.players.findIndex((p) => !p.bot));
    const seed = findMatchSeed(0, hi);
    await pg.evaluate((x) => { const S = window.__ln.S; S.nm = 1; S.mseed = x; }, seed);
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await must(pg, '#mbox .inid', 'the initials entry', 8000);
    await J.shot(pg, 'Initials entry');
    for (let i = 0; i < 18; i++) await pg.keyboard.press('ArrowRight');   // A -> S with the right flipper key
    await pg.keyboard.press('Enter');
    await pg.keyboard.press('a');                                         // typing a letter also works
    for (let i = 0; i < 12; i++) await tap(pg, '#mbox [data-a=inir]');    // tapping the right flipper button: A -> M
    await J.shot(pg, 'Initials: SAM');
    await tap(pg, '#mbox [data-a=inie]');
    await pg.waitForFunction(() => window.__ln.S && document.querySelector('#mbox .mstrip'), null, { timeout: 8000 }).catch(() => { throw new Error('the results never showed the match'); });
    const me = await pg.evaluate(() => fetch('/api/me', { credentials: 'same-origin' }).then((r) => r.json()));
    await pg.waitForTimeout(800);
    const me2 = await pg.evaluate(() => fetch('/api/me', { credentials: 'same-origin' }).then((r) => r.json()));
    const u = me2.user || me.user || {};
    if (u.initials !== 'SAM') throw new Error(`initials saved as "${u.initials}", not SAM`);
    if (!(u.credits >= 1)) throw new Error(`the match gave ${u.credits} credits`);
    if (!(await pg.evaluate(() => !!document.querySelector('#mbox .rrow.me .rmt')))) throw new Error('your row in the results has no MATCH tag');
    await J.shot(pg, 'Results with the match');
    // play the beat again at normal speed for pictures
    await pg.evaluate(() => { const L = window.__ln; L.SET.speed = 'normal'; L.ui.beatDone = null; L.ui.beatKey = null; L.ui.modal = null; L.render(); });
    await pg.waitForTimeout(700); await J.shot(pg, 'Game over');
    await pg.waitForTimeout(1300); await J.shot(pg, 'Match number spinning');
    await pg.waitForTimeout(1300); await J.shot(pg, 'Match: you matched');
    await pg.waitForTimeout(2200);
    await must(pg, '#modal.open #mbox [data-a=mboard]', 'the results after the beat', 8000);
    await tap(pg, '#mbox [data-a=mboard]');
    await pg.waitForFunction(() => [...document.querySelectorAll('#mbox .hsg b, #mbox .hsr b')].some((b) => b.textContent === 'SAM'), null, { timeout: 8000 }).catch(() => { throw new Error('the board does not show SAM'); });
    await J.shot(pg, 'Board with initials');
  },
  'guest-hold': async (J) => {
    // a guest who would make a board signs in afterwards: the held score goes on the board under their account
    const pg = await J.player();
    await startNight(pg); await pg.waitForTimeout(800);
    await pg.evaluate(() => { window.__ln.S.nm = 1; });
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await must(pg, '#modal .hsinv', 'the sign-in invitation', 10000);
    await J.shot(pg, 'Guest: score held');
    const hold = await pg.evaluate(() => JSON.parse(localStorage.getItem('ln_hold') || 'null'));
    if (!hold || !hold.m) throw new Error('the score was not held');
    const n = 95 + ++userN;
    await pg.goto(`http://flippergames.ca/api/auth/dev?u=${n}`); pg._ctx._ck = (await pg._ctx.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
    await pg.goto('http://flippergames.ca/league-night/');
    await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 });
    await pg.waitForFunction(() => !localStorage.getItem('ln_hold') || localStorage.getItem('ln_hold') === 'null', null, { timeout: 8000 }).catch(() => { throw new Error('the held score was never sent'); });
    await pg.waitForTimeout(800);
    const b = await pg.evaluate((m) => fetch('/api/mboard?m=' + encodeURIComponent(m), { credentials: 'same-origin' }).then((r) => r.json()), hold.m);
    if (!b.rank) throw new Error('after signing in, the held score is not on the ' + hold.m + ' board');
    await J.shot(pg, 'Signed in: held score posted');
  },
  // LN-142: a bot game on the site runs on the server. Quick Play for a signed-in player: the table is a server room, the
  // phone posts nothing itself, and the server's record puts the game on the profile and the machine's board.
  'server-night': async (J) => {
    const pg = await J.player({ server: true, signIn: acct() });
    const posts = []; pg.on('request', (r) => { if (r.url().includes('/api/results')) posts.push(r.url()); });
    await startNight(pg, { who: 'bots', bots: 1, n: 1 });
    await pg.waitForFunction(() => window.__ln.NET.mode && window.__ln.S.phase === 'play', null, { timeout: 10000 }).catch(() => { throw new Error('the game never started on the server'); });
    await J.shot(pg, 'Quick Play on the server');
    if (await pg.evaluate(() => !!window.__ln.S.offline)) throw new Error('the server game is marked offline');
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await must(pg, '#modal.open', 'the results', 15000);
    await J.shot(pg, 'Results');
    let st = null;
    for (let i = 0; i < 20 && !(st && st.machines && st.machines.length); i++) { await pg.waitForTimeout(300); st = await pg.evaluate(() => fetch('/api/me/stats', { credentials: 'same-origin' }).then((r) => r.json())); }
    const mc = st && st.machines && st.machines[0];
    if (!mc || mc.n !== 1) throw new Error('the server did not record the game once: ' + JSON.stringify(st && st.machines));
    const b = await pg.evaluate((m) => fetch('/api/mboard?m=' + encodeURIComponent(m), { credentials: 'same-origin' }).then((r) => r.json()), mc.machine);
    if (!b.rank) throw new Error('the game is not on the ' + mc.machine + ' board');
    if (posts.length) throw new Error('the phone also posted the result (' + posts.length + ' posts), so it would count twice');
  },
  // LN-123: Settings has a Notifications section (phone switch + five groups saved to the account), Friends gets Choose which,
  // and the leaderboard alert's link opens the Friends tab. The test browser has no push (http), so this phone gets a stand-in
  // service worker and push subscription that never leave the page.
  'notify-settings': async (J) => {
    const a = await J.player({ server: true, signIn: acct() });
    await a._ctx.addInitScript(() => {
      const has = () => localStorage.getItem('ln_jsub') === '1';
      const sub = { endpoint: 'https://push.invalid/ln-journey', toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'BJ', auth: 'au' } }; }, unsubscribe: async () => { localStorage.removeItem('ln_jsub'); return true; } };
      const reg = { pushManager: { getSubscription: async () => (has() ? sub : null), subscribe: async () => { localStorage.setItem('ln_jsub', '1'); return sub; } } };
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => reg, ready: Promise.resolve(reg), register: async () => reg, addEventListener() {} } });
      if (!('PushManager' in window)) window.PushManager = function () {};
      const N = function () {}; N.permission = 'granted'; N.requestPermission = async () => 'granted'; window.Notification = N;
    });
    const settings = async () => { await a.evaluate(() => { window.__ln.ui.modal = 'settings'; window.__ln.showModal(); }); await must(a, '#mbox #setnotif', 'the Notifications section in Settings'); };
    const prefs = () => a.evaluate(() => fetch('/api/push/prefs', { credentials: 'same-origin' }).then((r) => r.json()));
    const text = (sel) => a.evaluate((s) => (document.querySelector(s) || {}).textContent || '', sel);
    await a.reload(); await a.waitForFunction(() => window.__ln && document.getElementById('home')); await a.waitForTimeout(1500);
    // off on this phone: the groups show Sam's defaults (all on but Leaderboard), dimmed
    await settings();
    await must(a, '#mbox [data-a=pushon]', 'the phone switch, off');
    await must(a, '#mbox .setrow.dim [data-ng=slow].on', 'Slow games on, dimmed');
    if (await a.$('#mbox [data-ng=lb].on')) throw new Error('the Leaderboard group starts on');
    await (await a.$('#mbox #setnotif')).scrollIntoViewIfNeeded(); await J.shot(a, 'Settings: Notifications, off on this phone');
    // turn on: the groups light up
    await tap(a, '#mbox [data-a=pushon]');
    await must(a, '#mbox [data-a=pushoff].on', 'the phone switch, on');
    if (await a.$('#mbox .setrow.dim')) throw new Error('the groups are still dimmed with the phone switch on');
    // a group switch saves to the account straight away
    await tap(a, '#mbox [data-ng=slow]'); await tap(a, '#mbox [data-ng=lb]');
    await a.waitForFunction(() => fetch('/api/push/prefs', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.groups && j.groups.slow === false && j.groups.lb === true), null, { timeout: 8000, polling: 500 }).catch(() => { throw new Error('the Slow games and Leaderboard switches were not saved'); });
    await must(a, '#mbox [data-ng=lb].on', 'Leaderboard on');
    await (await a.$('#mbox #setnotif')).scrollIntoViewIfNeeded(); await J.shot(a, 'Settings: Notifications, on');
    // after a reload the choices come back from the account
    await a.reload(); await a.waitForFunction(() => window.__ln && document.getElementById('home')); await a.waitForTimeout(1500);
    await settings();
    await must(a, '#mbox [data-ng=lb].on', 'Leaderboard still on after a reload');
    if (await a.$('#mbox [data-ng=slow].on')) throw new Error('Slow games came back on after a reload');
    // Friends: the on line has Choose which, which opens Settings at Notifications
    await a.evaluate(() => { window.__ln.ui.modal = 'friends'; window.__ln.showModal(); });
    await must(a, '#mbox [data-a=pushset]', 'Choose which on the Friends sheet');
    if (!/Notifications are on\./.test(await text('#mbox .pushn'))) throw new Error('the Friends line does not say notifications are on');
    await J.shot(a, 'Friends: Choose which');
    await tap(a, '#mbox [data-a=pushset]');
    await a.waitForFunction(() => window.__ln.ui.modal === 'settings' && document.querySelector('#mbox #setnotif'), null, { timeout: 5000 }).catch(() => { throw new Error('Choose which did not open Settings'); });
    // every group off: the line says so
    const all = await a.evaluate(() => fetch('/api/push/prefs', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ groups: { friends: false, slow: false, streak: false, od: false, lb: false } }) }).then((r) => r.json()));
    if (!all.groups || Object.values(all.groups).some(Boolean)) throw new Error('turning every group off did not save');
    await a.reload(); await a.waitForFunction(() => window.__ln && document.getElementById('home')); await a.waitForTimeout(1500);
    await a.evaluate(() => { window.__ln.ui.modal = 'friends'; window.__ln.showModal(); });
    await must(a, '#mbox [data-a=pushset]', 'Choose which with every group off');
    if (!/all groups off/.test(await text('#mbox .pushn'))) throw new Error('the Friends line does not say all groups are off');
    // turn off from Settings: the Friends sheet shows the new turn-on card
    await settings(); await tap(a, '#mbox [data-a=pushoff]');
    await must(a, '#mbox [data-a=pushon]', 'the phone switch, off again');
    await a.evaluate(() => { window.__ln.ui.modal = 'friends'; window.__ln.showModal(); });
    await must(a, '#mbox .pushc [data-a=pushon]', 'the turn-on card');
    if (!/invites, your turn in slow games, your streak and Open Doors/.test(await text('#mbox .pushc'))) throw new Error('the turn-on card has the old wording');
    await J.shot(a, 'Friends: turn-on card');
    if ((await prefs()).groups.lb) throw new Error('prefs changed by turning off this phone');
    // the leaderboard alert's link opens the leaderboard on the Friends tab
    await a.goto('http://flippergames.ca/league-night/?open=lb&tab=friends');
    await a.waitForFunction(() => window.__ln && window.__ln.ui.modal === 'leaders' && window.__ln.ui.lbTab === 'f', null, { timeout: 10000 }).catch(() => { throw new Error('the alert link did not open the leaderboard Friends tab'); });
    await must(a, '#mbox .lbtabs button.on[data-v=f]', 'the Friends tab, selected');
    await J.shot(a, 'Leaderboard alert link: Friends tab');
  },
  // LN-143: a friend's status shows on home, Tonight and the Friends sheet within about 5 s, with Watch per their switches; Appear offline hides them
  'friend-status': async (J) => {
    const a = await J.player({ server: true, signIn: acct() }), b = await J.player({ server: true, signIn: acct() });
    const soc = (pg) => pg.evaluate(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()));
    const link = await a.evaluate(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => '/league-night/?friend=' + j.code + '&k=' + j.linkK));
    await b.goto('http://flippergames.ca' + link); await b.waitForTimeout(3000);
    if ((await soc(b)).friends.length !== 1) throw new Error('the friend link did not add the friend');
    await b.evaluate(() => { const ln = window.__ln; ln.ui.modal = null; ln.showModal(); ln.showHome('main'); });
    // a's settings: the Friends section with Sam's defaults
    await a.evaluate(() => { window.__ln.ui.modal = 'settings'; window.__ln.showModal(); });
    await must(a, '#mbox [data-ft=watch].on', 'Friends can watch my games, on');
    await must(a, '#mbox [data-ft=ask].on', 'Friends can ask to join, on');
    if (await a.$('#mbox [data-ft=free].on') || await a.$('#mbox [data-ft=hide].on')) throw new Error('join without asking or appear offline starts on');
    await (await a.$('#mbox [data-ft=watch]')).scrollIntoViewIfNeeded(); await J.shot(a, 'Settings: Friends');
    await a.evaluate(() => { window.__ln.ui.modal = null; window.__ln.showModal(); });
    // a starts a bot game on the server; b's home shows a's row within about 5 s of a's heartbeat
    await startNight(a, { who: 'bots', bots: 1, n: 1 });
    await a.waitForFunction(() => window.__ln.NET.mode && window.__ln.S.phase === 'play', null, { timeout: 10000 }).catch(() => { throw new Error('a\u2019s game never started on the server'); });
    const t0 = Date.now(); let srv = 0;
    for (let i = 0; i < 40 && !srv; i++) { const j = await soc(b); if ((j.live || []).some((x) => x.w === 'solo' && x.watch && x.code)) srv = Date.now() - t0; else await b.waitForTimeout(250); }
    if (!srv) throw new Error('the server never showed a\u2019s game to the friend with Watch');
    if (srv > 5500) throw new Error('a\u2019s status took ' + srv + ' ms to reach the server (about 5 s is the goal)');
    // since v0.67 home lists friends at the menus too (LN-210), so wait for the row to say a is playing
    await b.waitForFunction(() => /is playing/.test(document.querySelector('#home .c-fr')?.textContent || ''), null, { timeout: 6000 }).catch(async () => { throw new Error('the friend row never said playing on home: ' + (await b.evaluate(() => document.querySelector('#home .c-frs')?.textContent || 'no friends section'))); });
    const row = await b.$eval('#home .c-fr', (e) => e.textContent);
    if (!/is playing/.test(row) || !/ball \d of 3/.test(row)) throw new Error('the home row reads: ' + row);
    await must(b, '#home .c-fr [data-h=watch]', 'Watch on the home row');
    if (await b.$('#home .c-fr [data-h=pubjoin2]')) throw new Error('Join shows on a bot game');
    await J.shot(b, 'Home: a friend is playing');
    await b.evaluate(() => window.__ln.showHome('tonight')); await must(b, '#home .c-fr', 'the friend row on Tonight', 6000);
    await J.shot(b, 'Tonight: a friend is playing');
    await b.evaluate(() => { window.__ln.ui.modal = 'friends'; window.__ln.showModal(); });
    await b.waitForFunction(() => /ball \d/.test(document.querySelector('#mbox')?.textContent || ''), null, { timeout: 8000 }).catch(() => { throw new Error('the Friends sheet has no status line'); });
    await J.shot(b, 'Friends: status line');
    await b.evaluate(() => { window.__ln.ui.modal = null; window.__ln.showModal(); window.__ln.showHome('main'); });
    // watching off: the row stays, without Watch
    const fp = (pg, x) => pg.evaluate((x) => fetch('/api/me/fprefs', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) }).then((r) => r.json()), x);
    const r1 = await fp(a, { watch: false }); if (!r1.user || r1.user.fprefs.watch !== false) throw new Error('watch off was not saved: ' + JSON.stringify(r1));
    await b.waitForFunction(() => /is playing/.test(document.querySelector('#home .c-fr')?.textContent || '') && !document.querySelector('#home .c-fr [data-h=watch]'), null, { timeout: 9000 }).catch(() => { throw new Error('Watch still shows after a turned watching off'); });
    if ((await soc(b)).live.some((x) => x.code)) throw new Error('the table code is still sent with watching off');
    // appear offline: gone from home, offline in the list, and saved for next time
    await fp(a, { hide: true });
    await b.waitForFunction(() => !document.querySelector('#home .c-fr'), null, { timeout: 9000 }).catch(() => { throw new Error('a still shows as playing after Appear offline'); });
    const j2 = await soc(b); if (j2.friends[0].online || j2.live.length) throw new Error('a still shows online after Appear offline');
    const me = await a.evaluate(() => fetch('/api/me', { credentials: 'same-origin' }).then((r) => r.json()));
    if (!me.user.fprefs.hide || me.user.fprefs.watch) throw new Error('the switches were not kept on the account: ' + JSON.stringify(me.user.fprefs));
  },
  // LN-144: watching a friend's bot game: friends only, the Watching pill, the hand hidden until ball 1 ends,
  // the watcher eye on the player's seat, and back to the menu when the player stops sharing
  'friend-watch': async (J) => {
    const base = acct(3); // test sign-ins keep 4 digits
    const a = await J.player({ server: true, signIn: base }), b = await J.player({ server: true, signIn: base + 1 }), c = await J.player({ server: true, signIn: base + 2 });
    const link = await a.evaluate(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => '/league-night/?friend=' + j.code + '&k=' + j.linkK));
    await b.goto('http://flippergames.ca' + link);
    await b.waitForFunction(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.friends.length === 1), null, { timeout: 15000, polling: 1000 }).catch(() => { throw new Error('the friend link did not add the friend'); });
    await b.evaluate(() => { const ln = window.__ln; ln.ui.modal = null; ln.showModal(); ln.showHome('main'); });
    await startNight(a, { who: 'bots', bots: 1, n: 1 });
    await a.waitForFunction(() => window.__ln.NET.mode && window.__ln.S.phase === 'play', null, { timeout: 10000 }).catch(() => { throw new Error('a\u2019s game never started on the server'); });
    const code = await a.evaluate(() => window.__ln.NET.code);
    await b.waitForSelector('#home .c-fr [data-h=watch]', { timeout: 15000 }).catch(() => { throw new Error('no Watch on the friend row'); });
    await tap(b, '#home .c-fr [data-h=watch]');
    await b.waitForFunction(() => window.__ln.NET.spec && window.__ln.S.phase === 'play' && document.getElementById('home').hidden, null, { timeout: 12000 }).catch(() => { throw new Error('watching never opened the table'); });
    await b.waitForFunction(() => /Watching Tester/.test(document.getElementById('oprog')?.textContent || ''), null, { timeout: 5000 }).catch(() => { throw new Error('no Watching pill: ' + document.getElementById('oprog')?.textContent); });
    // a's hand stays hidden from the watcher during a's ball 1
    const hid = await b.evaluate(() => { const S = window.__ln.S, p = S.players.find((x) => !x.bot); return p.taken === 0 ? p.hand.length > 0 && p.hand.every((c) => c === '?') : null; });
    if (hid === false) throw new Error('the watcher can see the player\u2019s hand during ball 1');
    await J.shot(b, 'Watching a friend');
    // a sees the eye with b's name
    await a.waitForSelector('#players .weye', { timeout: 8000 }).catch(() => { throw new Error('the player never sees the watcher eye'); });
    const wl = await a.evaluate(() => window.__ln.NET.wl);
    if (!wl || wl.length !== 1 || !/^Tester/.test(wl[0])) throw new Error('the watcher list reads ' + JSON.stringify(wl));
    await J.shot(a, 'Your seat: someone is watching');
    // someone who isn't a friend can't watch with the code
    await c.evaluate((code) => window.__ln.watchTable(code, 'Them'), code);
    await c.waitForFunction(() => !window.__ln.NET.spec && !document.getElementById('home').hidden, null, { timeout: 10000 }).catch(() => { throw new Error('a stranger could watch a bot game by code'); });
    // a turns watching off: b goes back to the menu with a note
    await a.evaluate(() => fetch('/api/me/fprefs', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ watch: false }) }).then((r) => r.json()));
    await b.waitForFunction(() => !window.__ln.NET.spec && !document.getElementById('home').hidden, null, { timeout: 10000 }).catch(() => { throw new Error('the watcher stayed after sharing was turned off'); });
    await a.waitForFunction(() => !(window.__ln.NET.wl || []).length, null, { timeout: 8000 }).catch(() => { throw new Error('the eye stayed after the watcher left'); });
  },
  // LN-145: a friend adds a token during the host's ball 1; the host lets them in, says not now to another, and joining closes after ball 1
  // Several phones in one browser: Chrome can hold back animation frames for the pages it isn't showing (CI, Dec 29), so each
  // wait first brings its page to the front and polls on a timer, not on frames.
  'friend-join': async (J) => {
    const base = acct(3);
    const a = await J.player({ server: true, signIn: base }), b = await J.player({ server: true, signIn: base + 1 }), c = await J.player({ server: true, signIn: base + 2 });
    const link = await a.evaluate(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => '/league-night/?friend=' + j.code + '&k=' + j.linkK));
    for (const pg of [b, c]) {
      await pg.goto('http://flippergames.ca' + link);
      await pg.bringToFront(); // the page being waited on draws its frames
      await pg.waitForFunction(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.friends.length === 1), null, { timeout: 15000, polling: 1000 }).catch(() => { throw new Error('the friend link did not add the friend'); });
      await pg.evaluate(() => { const ln = window.__ln; ln.ui.modal = null; ln.showModal(); ln.showHome('main'); });
    }
    await startNight(a, { who: 'bots', bots: 1, n: 1 });
    await a.bringToFront(); // the page being waited on draws its frames
    await a.waitForFunction(() => window.__ln.NET.mode && window.__ln.S.phase === 'play', null, { timeout: 10000, polling: 250 }).catch(() => { throw new Error('a\u2019s game never started on the server'); });
    // b taps Join on the friend row: watching opens and the token goes in
    await b.bringToFront(); // the page being waited on draws its frames
    await b.waitForSelector('#home .c-fr [data-h=fjoin]', { timeout: 15000 }).catch(() => { throw new Error('no Join on the friend row'); });
    await tap(b, '#home .c-fr [data-h=fjoin]');
    await b.bringToFront(); // the page being waited on draws its frames
    await b.waitForFunction(() => window.__ln.NET.spec && window.__ln.NET.asking && !document.getElementById('joinCard')?.hidden, null, { timeout: 12000, polling: 250 }).catch(() => { throw new Error('Join never showed Asking'); });
    if (!/Asking Tester/.test(await b.evaluate(() => document.getElementById('joinCard').textContent))) throw new Error('the asking card does not name the host');
    await J.shot(b, 'Asking to join');
    await a.bringToFront(); // the page being waited on draws its frames
    await a.waitForFunction(() => !document.getElementById('joinCard')?.hidden && /wants to join/.test(document.getElementById('joinCard').textContent), null, { timeout: 8000, polling: 250 }).catch(async () => { // say what each phone saw, so a failure in CI can be traced
      const da = await a.evaluate(() => { const L = window.__ln, N = L.NET, jc = document.getElementById('joinCard'); return { mode: N.mode, spec: N.spec, me: N.myId, own: N.hp && N.hp.own, jq: N.hp && N.hp.jq, jo: N.hp && N.hp.jo, done: N.jqDone, phase: L.S.phase, cur: L.S.cur, pl: L.S.players.map((p) => [p.name, p.pid, p.bot, p.taken]), card: jc ? (jc.hidden ? 'hidden' : jc.textContent.slice(0, 60)) : 'none', modal: L.ui.modal, vis: document.visibilityState, frameWaiting: !!L.ui.rq }; });
      const db = await b.evaluate(() => { const N = window.__ln.NET; return { spec: N.spec, sid: N.sid, wAsk: N.wAsk, asking: N.asking, jo: N.hp && N.hp.jo, jids: N.hp && N.hp.jids, toast: [...document.querySelectorAll('.toast, #toast')].map((t) => t.textContent).join(' | ') }; });
      throw new Error('the host never got the join prompt: ' + JSON.stringify({ host: da, joiner: db }));
    });
    await J.shot(a, 'Host: someone wants to join');
    await tap(a, '#joinCard [data-j=in]');
    await b.bringToFront(); // the page being waited on draws its frames
    await b.waitForFunction(() => !window.__ln.NET.spec && window.__ln.S.players.length === 3 && window.__ln.S.players.some((p) => p.pid === window.__ln.NET.myId), null, { timeout: 8000, polling: 250 }).catch(() => { throw new Error('let in, but the joiner never got a seat'); });
    await a.bringToFront(); // the page being waited on draws its frames
    await a.waitForFunction(() => window.__ln.S.players.length === 3 && document.getElementById('joinCard').hidden, null, { timeout: 8000, polling: 250 }).catch(() => { throw new Error('the host\u2019s table did not add the seat'); });
    await J.shot(b, 'Joined: ball 1 comes in turn');
    // c asks too, and a says not now: c keeps watching
    await c.evaluate(() => { const ln = window.__ln; ln.socialLoad && ln.socialLoad(); });
    await c.bringToFront(); // the page being waited on draws its frames
    await c.waitForSelector('#home .c-fr [data-h=fjoin]', { timeout: 15000 }).catch(() => { throw new Error('no Join for the second friend'); });
    await tap(c, '#home .c-fr [data-h=fjoin]');
    await a.bringToFront(); // the page being waited on draws its frames
    await a.waitForFunction(() => !document.getElementById('joinCard')?.hidden && /wants to join/.test(document.getElementById('joinCard').textContent), null, { timeout: 12000, polling: 250 }).catch(() => { throw new Error('no prompt for the second ask'); });
    await tap(a, '#joinCard [data-j=no]');
    await c.bringToFront(); // the page being waited on draws its frames
    await c.waitForFunction(() => window.__ln.NET.spec && !window.__ln.NET.asking, null, { timeout: 8000, polling: 250 }).catch(() => { throw new Error('the second friend was not told not now'); });
    // a's ball 1 ends: joining closes for c, who keeps watching
    await c.bringToFront(); // the page being waited on draws its frames
    await c.waitForSelector('#watchJoin:not([hidden])', { timeout: 5000 }).catch(() => { throw new Error('no Add a token for a watching friend'); });
    await a.bringToFront();
    await playUntil(a, async () => a.evaluate(() => { const L = window.__ln, me = L.S.players.find((p) => p.pid === L.NET.myId); return !me || me.taken >= 1 || L.S.mi > 0; }), { limit: 600 });
    await c.bringToFront(); // the page being waited on draws its frames
    await c.waitForFunction(() => window.__ln.NET.hp && !window.__ln.NET.hp.jo && document.getElementById('watchJoin').hidden, null, { timeout: 10000, polling: 250 }).catch(async () => { throw new Error('Add a token stayed after the host\u2019s ball 1: ' + JSON.stringify(await a.evaluate(() => { const S = window.__ln.S; return { cur: S.cur, t: S.players.map((p) => p.taken), flips: S.flips, phase: S.phase }; }))); });
  },
  // LN-202/204: a friend watches a bots night; at the end the host taps Next game, everyone lands in the party,
  // the watcher takes a seat with INSERT COIN, and the same machine plays again with both of them
  'party': async (J) => {
    const base = acct(3);
    const a = await J.player({ server: true, signIn: base }), b = await J.player({ server: true, signIn: base + 1 });
    const link = await a.evaluate(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => '/league-night/?friend=' + j.code + '&k=' + j.linkK));
    await b.goto('http://flippergames.ca' + link);
    await b.bringToFront();
    await b.waitForFunction(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.friends.length === 1), null, { timeout: 15000, polling: 1000 }).catch(() => { throw new Error('the friend link did not add the friend'); });
    await b.evaluate(() => { const ln = window.__ln; ln.ui.modal = null; ln.showModal(); ln.showHome('main'); });
    await startNight(a, { who: 'bots', bots: 1, n: 1, play: false });
    // LN-121: a random first machine stays random on Same again (Sam, Dec 31: "new random"), so only a picked one must repeat
    const picked = await a.evaluate(() => !!window.__ln.ui.tn.q);
    await must(a, '.c-coinbtn.start', 'PRESS START after the coin');
    await tap(a, '[data-h=cgo]');
    await a.bringToFront();
    await a.waitForFunction(() => window.__ln.NET.mode && window.__ln.S.phase === 'play', null, { timeout: 10000, polling: 250 }).catch(() => { throw new Error('a\u2019s game never started on the server'); });
    const mach = await a.evaluate(() => window.__ln.S.cm ? window.__ln.S.cm.name : null);
    await b.bringToFront();
    await b.waitForSelector('#home .c-fr [data-h=watch]', { timeout: 15000 }).catch(() => { throw new Error('no Watch on the friend row'); });
    await tap(b, '#home .c-fr [data-h=watch]');
    await b.waitForFunction(() => window.__ln.NET.spec && window.__ln.S.phase === 'play', null, { timeout: 12000, polling: 250 }).catch(() => { throw new Error('watching never opened the table'); });
    await a.bringToFront();
    await playUntil(a, async (st) => st === 'over', { limit: 6000 });
    for (let i = 0; i < 60 && !(await a.evaluate(() => { document.querySelector('#mbox [data-a=inilater]')?.click(); return !!document.querySelector('#modal.open #mbox [data-a=again]'); })); i++) await a.waitForTimeout(250);
    const end = await a.evaluate(() => ({ pok: window.__ln.NET.pok, btn: document.querySelector('#mbox [data-a=again]')?.textContent, leave: document.querySelector('#mbox .rfoot [data-a=home]')?.textContent }));
    if (!end.pok || !/Next game/.test(end.btn || '') || !/Leave/.test(end.leave || '')) throw new Error('the end screen does not offer the party: ' + JSON.stringify(end));
    await J.shot(a, 'End screen: Next game');
    await tap(a, '#mbox [data-a=again]');
    await a.waitForFunction(() => window.__ln.NET.pty && !document.getElementById('home').hidden && !!document.querySelector('#home [data-h=netstart]'), null, { timeout: 10000, polling: 250 }).catch(async () => {
      const da = await a.evaluate(() => { const N = window.__ln.NET; return { pty: N.pty, rdy: N.rdy, lobby: N.lobby, own: N.lobOwner, me: N.myId, home: window.__ln.ui.home, hidden: document.getElementById('home').hidden }; });
      throw new Error('Next game did not open the party for the host: ' + JSON.stringify(da));
    });
    await J.shot(a, 'Party: the host');
    await b.bringToFront();
    await b.waitForSelector('#home [data-h=psit]', { timeout: 10000 }).catch(async () => {
      const db = await b.evaluate(() => { const N = window.__ln.NET; return { pty: N.pty, spec: N.spec, rdy: N.rdy, home: window.__ln.ui.home, hidden: document.getElementById('home').hidden, phase: window.__ln.S.phase }; });
      throw new Error('the watcher was not offered a seat in the party: ' + JSON.stringify(db));
    });
    await J.shot(b, 'Party: take a seat');
    await tap(b, '#home [data-h=psit]');
    await b.waitForFunction(() => !window.__ln.NET.spec && !!document.querySelector('#home [data-h=cunrdy]'), null, { timeout: 10000, polling: 250 }).catch(() => { throw new Error('taking a seat did not put the watcher in the next game'); });
    await a.bringToFront();
    await a.waitForFunction(() => (window.__ln.NET.lobby || []).filter((p) => p.rd).length === 2, null, { timeout: 10000, polling: 250 }).catch(() => { throw new Error('the host never saw the new seat'); });
    await tap(a, '#home [data-h=netstart]');
    for (const p of [a, b]) {
      await p.bringToFront();
      await p.waitForFunction(() => window.__ln.S.phase === 'play' && document.getElementById('home').hidden, null, { timeout: 20000, polling: 250 }).catch(() => { throw new Error('the party\u2019s next game never started'); });
    }
    const g = await b.evaluate(() => { const L = window.__ln; return { me: L.S.players.some((p) => p.pid === L.NET.myId), n: L.S.players.length, m: L.S.cm ? L.S.cm.name : null }; });
    if (!g.me || g.n !== 3) throw new Error('the next game does not seat both friends and the bot: ' + JSON.stringify(g));
    if (!g.m) throw new Error('the party\u2019s next game has no machine');
    if (picked && mach && g.m !== mach) throw new Error(`the next game is on ${g.m}, not the same machine (${mach})`);
  },
  // LN-209 Tonight is the table: Share a code from an open seat opens the party with Tonight's machine and bot, the host's coin
  // in; a friend joins with the code and coins in; the host makes it a 3 machine night (any machine they have) and presses
  // start; both play it with the bot
  'tonight-party': async (J) => {
    const base = acct(2);
    const a = await J.player({ server: true, signIn: base }), b = await J.player({ server: true, signIn: base + 1 });
    await a.bringToFront();
    await must(a, '.c-play', 'the home screen'); await tap(a, '.c-play'); await must(a, '.c-seats', 'Tonight with its seats');
    await tap(a, '[data-cseat=open]'); await must(a, '[data-h=seatcode]', 'Share a code in Fill a seat');
    await J.shot(a, 'Tonight: fill a seat');
    await tap(a, '[data-h=seatcode]');
    await a.waitForFunction(() => { const N = window.__ln.NET; return N.code && N.pty && !document.getElementById('home').hidden && !!document.querySelector('#home .c-seats [data-cseat=pbot]'); }, null, { timeout: 15000, polling: 250 }).catch(async () => {
      const d = await a.evaluate(() => { const N = window.__ln.NET; return { code: N.code, pty: N.pty, rdy: N.rdy, lobby: N.lobby, home: window.__ln.ui.home, status: N.status }; });
      throw new Error('Share a code did not open the party from Tonight: ' + JSON.stringify(d));
    });
    const st = await a.evaluate(() => { const N = window.__ln.NET; return { code: N.code, ks: N.pty.plu.ks, bots: N.lobBots, ttl: document.querySelector('#home .c-ttl').textContent, rd: (N.lobby || []).map((p) => p.rd).join() }; });
    if (st.ks.length !== 1 || st.bots !== 1 || st.ttl !== 'Tonight' || st.rd !== '1') throw new Error('the party did not open with Tonight\u2019s machine, bot and the host\u2019s coin: ' + JSON.stringify(st));
    await J.shot(a, 'Party from Tonight: the host');
    await b.bringToFront();
    await b.evaluate((u) => { location.href = u; }, b._path + '?join=' + st.code);
    await b.waitForFunction(() => window.__ln && window.__ln.NET.pty && !!document.querySelector('#home [data-h=crdy]'), null, { timeout: 20000, polling: 250 }).catch(async () => {
      const d = await b.evaluate(() => { const N = window.__ln && window.__ln.NET; return N ? { pty: N.pty, rdy: N.rdy, spec: N.spec, home: window.__ln.ui.home, status: N.status } : 'no page'; });
      throw new Error('the friend did not land in the party with a coin to put in: ' + JSON.stringify(d));
    });
    const gt = await b.evaluate(() => ({ ttl: document.querySelector('#home .c-ttl').textContent, open: [...document.querySelectorAll('#home .c-seat.open')].length, edit: !!document.querySelector('#home [data-h=pnm], #home [data-cseat=open]') }));
    if (!/\u2019s table$/.test(gt.ttl) || gt.edit) throw new Error('the guest should see the host\u2019s table, read only: ' + JSON.stringify(gt));
    await J.shot(b, 'Party from Tonight: the guest');
    await tap(b, '#home [data-h=crdy]');
    await a.bringToFront();
    await a.waitForFunction(() => (window.__ln.NET.lobby || []).filter((p) => p.rd).length === 2, null, { timeout: 10000, polling: 250 }).catch(() => { throw new Error('the host never saw the friend\u2019s coin'); });
    await tap(a, '#home [data-h=pnm][data-v="3"]');
    await b.bringToFront();
    await b.waitForFunction(() => window.__ln.NET.pty && window.__ln.NET.pty.plu.ks.length === 3 && document.querySelectorAll('#home .c-slots.n3 .c-slot').length === 3, null, { timeout: 8000, polling: 250 }).catch(() => { throw new Error('the guest never saw the 3 machine lineup'); });
    if (!(await b.evaluate(() => (window.__ln.NET.lobby || []).every((p) => p.rd)))) throw new Error('the coins came out when the host changed the machines');
    await a.bringToFront();
    await a.waitForSelector('#home [data-h=netstart]', { timeout: 10000 }).catch(() => { throw new Error('no Press start for the host'); });
    await tap(a, '#home [data-h=netstart]');
    for (const p of [a, b]) {
      await p.bringToFront();
      await p.waitForFunction(() => window.__ln.S.phase === 'play' && document.getElementById('home').hidden, null, { timeout: 20000, polling: 250 }).catch(() => { throw new Error('the party\u2019s game never started'); });
    }
    const g = await b.evaluate(() => { const L = window.__ln; return { me: L.S.players.some((p) => p.pid === L.NET.myId), n: L.S.players.length, nm: L.S.nm }; });
    if (!g.me || g.n !== 3 || g.nm !== 3) throw new Error('the game should seat both friends and the bot on 3 machines: ' + JSON.stringify(g));
  },
  // LN-210 / LN-205: a friend at the menus shows on home with Invite, and Friends is the 4th tile (Sam, Dec 31). Watching after ball 1,
  // the friend taps Play next and sees "You're up next"; the host sees who's next by the eye. Next game seats them, coin in.
  'play-next': async (J) => {
    const base = acct(2);
    const a = await J.player({ server: true, signIn: base }), b = await J.player({ server: true, signIn: base + 1 });
    const link = await a.evaluate(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => '/league-night/?friend=' + j.code + '&k=' + j.linkK));
    await b.goto('http://flippergames.ca' + link);
    await b.bringToFront();
    await b.waitForFunction(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.friends.length === 1), null, { timeout: 15000, polling: 1000 }).catch(() => { throw new Error('the friend link did not add the friend'); });
    await b.evaluate(() => { const ln = window.__ln; ln.ui.modal = null; ln.showModal(); ln.showHome('main'); });
    const fresh = async (pg, sel, what, ms = 25000) => {
      for (const t0 = Date.now(); Date.now() - t0 < ms;) { await pg.bringToFront(); await pg.evaluate(() => window.__ln.socialLoad()); if (await pg.$(sel)) return; await pg.waitForTimeout(1000); }
      throw new Error(what + ' never showed: ' + (await pg.evaluate(() => document.querySelector('#home .c-frs')?.textContent || 'no friends section')));
    };
    await a.evaluate(() => window.__ln.showHome('main'));
    await fresh(b, '#home .c-fr [data-h=fhinv]', 'the friend at the menus, with Invite,');
    const row = await b.$eval('#home .c-fr', (e) => e.textContent);
    if (!/is at the menus/.test(row)) throw new Error('the home row reads: ' + row);
    await must(b, '#home .c-tiles .c-tile[data-h=friends]', 'the Friends tile beside Leagues, Trophies and Settings');
    if ((await b.$$('#home .c-tiles .c-tile')).length !== 4) throw new Error('home should have 4 tiles in the row');
    if (await b.$('#home .c-allfr')) throw new Error('the old All friends link is still on home');
    await J.shot(b, 'Home: a friend at the menus');
    // a starts a bot game; b watches
    await startNight(a, { who: 'bots', bots: 1, n: 1 });
    await a.bringToFront();
    await a.waitForFunction(() => window.__ln.NET.mode && window.__ln.S.phase === 'play', null, { timeout: 10000, polling: 250 }).catch(() => { throw new Error('a\u2019s game never started on the server'); });
    await fresh(b, '#home .c-fr [data-h=watch]', 'Watch on the friend row');
    await tap(b, '#home .c-fr [data-h=watch]');
    await b.waitForFunction(() => window.__ln.NET.spec && window.__ln.S.phase === 'play', null, { timeout: 12000, polling: 250 }).catch(() => { throw new Error('watching never opened the table'); });
    // a plays ball 1; then b can Play next
    await a.bringToFront();
    await playUntil(a, async () => a.evaluate(() => { const L = window.__ln, p = L.S.players.find((x) => x.pid === L.NET.myId); return !!p && p.taken >= 1; }), { limit: 4000 });
    await b.bringToFront();
    await b.waitForFunction(() => { const w = document.getElementById('watchNext'); return !!w && !w.hidden; }, null, { timeout: 20000, polling: 250 }).catch(async () => {
      const db = await b.evaluate(() => { const N = window.__ln.NET; return { spec: N.spec, wAsk: N.wAsk, jo: N.hp && N.hp.jo, solo: N.hp && N.hp.solo, phase: window.__ln.S.phase }; });
      throw new Error('no Play next while watching after ball 1: ' + JSON.stringify(db));
    });
    await J.shot(b, 'Watching: Play next');
    await tap(b, '#watchNext');
    await b.waitForFunction(() => /up next/.test(document.getElementById('watchNext')?.textContent || ''), null, { timeout: 8000, polling: 250 }).catch(() => { throw new Error('Play next did not say You\u2019re up next'); });
    await J.shot(b, 'Watching: you\u2019re up next');
    await a.bringToFront();
    await a.waitForFunction(() => /next/.test(document.querySelector('#players .weye')?.textContent || ''), null, { timeout: 8000, polling: 250 }).catch(() => { throw new Error('the host does not see who\u2019s up next by the eye'); });
    await J.shot(a, 'Your seat: a friend is up next');
    // a finishes and taps Next game: b is seated with their coin in, with no more taps
    await playUntil(a, async (st) => st === 'over', { limit: 6000 });
    for (let i = 0; i < 60 && !(await a.evaluate(() => { document.querySelector('#mbox [data-a=inilater]')?.click(); return !!document.querySelector('#modal.open #mbox [data-a=again]'); })); i++) await a.waitForTimeout(250);
    await tap(a, '#mbox [data-a=again]');
    await a.waitForFunction(() => (window.__ln.NET.lobby || []).filter((p) => p.rd).length === 2, null, { timeout: 12000, polling: 250 }).catch(async () => {
      throw new Error('Next game did not seat the friend who was up next: ' + JSON.stringify(await a.evaluate(() => window.__ln.NET.lobby)));
    });
    await b.bringToFront();
    await b.waitForFunction(() => !window.__ln.NET.spec && !document.getElementById('home').hidden && !!document.querySelector('#home [data-h=cunrdy]'), null, { timeout: 10000, polling: 250 }).catch(() => { throw new Error('the friend who was up next is not in the next game with their coin in'); });
    await J.shot(b, 'Up next: seated, coin in');
  },
  // LN-207: solo while you wait. A guest in Up next plays a solo night instead and shows there as playing solo. The host's
  // next Next game brings up the party bar on the solo game: Join takes them to Up next with their coin in, and the solo
  // night waits as Resume, which picks it up where they left it.
  'solo-wait': async (J) => {
    const base = acct(2);
    const a = await J.player({ server: true, signIn: base }), b = await J.player({ server: true, signIn: base + 1 });
    await a.bringToFront();
    await must(a, '.c-play', 'the home screen'); await tap(a, '.c-play'); await must(a, '.c-seats', 'Tonight with its seats');
    await tap(a, '[data-cseat=open]'); await must(a, '[data-h=seatcode]', 'Share a code in Fill a seat');
    await tap(a, '[data-h=seatcode]');
    await a.waitForFunction(() => { const N = window.__ln.NET; return N.code && N.pty && !document.getElementById('home').hidden; }, null, { timeout: 15000, polling: 250 }).catch(() => { throw new Error('the party never opened'); });
    const code = await a.evaluate(() => window.__ln.NET.code);
    await b.bringToFront();
    await b.evaluate((u) => { location.href = u; }, b._path + '?join=' + code);
    await b.waitForFunction(() => window.__ln && window.__ln.NET.pty && !!document.querySelector('#home [data-h=psolo]'), null, { timeout: 20000, polling: 250 }).catch(async () => {
      throw new Error('no Play solo while you wait in Up next: ' + JSON.stringify(await b.evaluate(() => { const N = window.__ln && window.__ln.NET; return N ? { pty: N.pty, own: N.lobOwner, me: N.myId, spec: N.spec, home: window.__ln.ui.home } : 'no page'; })));
    });
    await J.shot(b, 'Up next: Play solo while you wait');
    await tap(b, '#home [data-h=psolo]');
    await b.waitForFunction(() => { const L = window.__ln; return L.S.phase === 'play' && L.NET.soloSet && document.getElementById('home').hidden && /sitting this one out/.test(document.getElementById('pwBar')?.textContent || ''); }, null, { timeout: 20000, polling: 250 }).catch(async () => {
      throw new Error('the solo night with the party bar never started: ' + JSON.stringify(await b.evaluate(() => ({ phase: window.__ln.S.phase, solo: !!window.__ln.NET.soloSet, bar: document.getElementById('pwBar')?.textContent || 'no bar' }))));
    });
    const solo = await b.evaluate(() => window.__ln.NET.code);
    await J.shot(b, 'Solo night with the party bar');
    await a.bringToFront();
    await a.waitForFunction(() => /Playing solo: /.test(document.querySelector('#home')?.textContent || '') && (window.__ln.NET.lobby || []).length === 1, null, { timeout: 10000, polling: 250 }).catch(async () => { throw new Error('Up next does not show the friend playing solo: ' + JSON.stringify(await a.evaluate(() => ({ ps: window.__ln.NET.ps, lob: window.__ln.NET.lobby })))); });
    await J.shot(a, 'Up next: a friend playing solo');
    await a.waitForSelector('#home [data-h=netstart]', { timeout: 10000 }).catch(() => { throw new Error('no Press start for the host'); });
    await tap(a, '#home [data-h=netstart]');
    await a.waitForFunction(() => window.__ln.S.phase === 'play' && document.getElementById('home').hidden, null, { timeout: 20000, polling: 250 }).catch(() => { throw new Error('the party\u2019s game never started'); });
    await b.bringToFront();
    await b.waitForFunction(() => /playing a game/.test(document.getElementById('pwBar')?.textContent || ''), null, { timeout: 10000, polling: 250 }).catch(() => { throw new Error('the party bar never said the party is playing'); });
    await a.bringToFront();
    await playUntil(a, async (st) => st === 'over', { limit: 6000 });
    for (let i = 0; i < 60 && !(await a.evaluate(() => { document.querySelector('#mbox [data-a=inilater]')?.click(); return !!document.querySelector('#modal.open #mbox [data-a=again]'); })); i++) await a.waitForTimeout(250);
    await tap(a, '#mbox [data-a=again]');
    await b.bringToFront();
    await b.waitForFunction(() => { const t = document.getElementById('pwBar'); return !!t && !t.hidden && /starting a game/.test(t.textContent) && !!t.querySelector('[data-pw=join]'); }, null, { timeout: 15000, polling: 250 }).catch(async () => { throw new Error('no Join on the party bar when the next game started: ' + (await b.evaluate(() => document.getElementById('pwBar')?.textContent || 'no bar'))); });
    await J.shot(b, 'Party bar: starting a game');
    await tap(b, '#pwBar [data-pw=join]');
    await b.waitForFunction(() => { const N = window.__ln.NET; return N.pty && !N.spec && !document.getElementById('home').hidden && !!document.querySelector('#home [data-h=cunrdy]'); }, null, { timeout: 20000, polling: 250 }).catch(async () => { throw new Error('Join did not seat the friend in Up next with their coin in: ' + JSON.stringify(await b.evaluate(() => ({ pty: window.__ln.NET.pty, lob: window.__ln.NET.lobby, home: window.__ln.ui.home })))); });
    await must(b, '#home [data-h=soloback]', 'Resume your solo night in Up next');
    await J.shot(b, 'Up next: back in, with Resume');
    await tap(b, '#home [data-h=soloback]');
    await b.waitForFunction((c) => { const L = window.__ln; return L.S.phase === 'play' && L.NET.code === c && document.getElementById('home').hidden; }, solo, { timeout: 20000, polling: 250 }).catch(async () => { throw new Error('Resume did not pick up the solo night: ' + JSON.stringify(await b.evaluate(() => ({ code: window.__ln.NET.code, phase: window.__ln.S.phase })))); });
    await J.shot(b, 'Solo night resumed');
  },
  // a guest's server game that would make the board: held, then claimed under their account once they sign in
  'server-guest-hold': async (J) => {
    const pg = await J.player({ server: true });
    await startNight(pg, { who: 'bots', bots: 1, n: 1 });
    await pg.waitForFunction(() => window.__ln.NET.mode && window.__ln.S.phase === 'play', null, { timeout: 10000 }).catch(() => { throw new Error('the game never started on the server'); });
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await must(pg, '#modal .hsinv', 'the sign-in invitation', 15000);
    const hold = await pg.evaluate(() => JSON.parse(localStorage.getItem('ln_hold') || 'null'));
    if (!hold || !hold.m) throw new Error('the score was not held');
    await pg.goto(`http://flippergames.ca/api/auth/dev?u=${acct()}`); pg._ctx._ck = (await pg._ctx.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
    await pg.goto('http://flippergames.ca/league-night/');
    await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 });
    await pg.waitForFunction(() => !localStorage.getItem('ln_hold') || localStorage.getItem('ln_hold') === 'null', null, { timeout: 8000 }).catch(() => { throw new Error('the held score was never sent'); });
    let b = {};
    for (let i = 0; i < 10 && !b.rank; i++) { await pg.waitForTimeout(300); b = await pg.evaluate((m) => fetch('/api/mboard?m=' + encodeURIComponent(m), { credentials: 'same-origin' }).then((r) => r.json()), hold.m); }
    if (!b.rank) throw new Error('after signing in, the held server score is not on the ' + hold.m + ' board');
    await J.shot(pg, 'Signed in: held score posted');
  },
  // no connection: the game plays on the phone at once, marked OFFLINE, and its score is sent when the phone is back online
  'server-offline': async (J) => {
    const pg = await J.player({ server: true, signIn: acct() });
    await pg._ctx.setOffline(true);
    await startNight(pg, { who: 'bots', bots: 1, n: 1 });
    await pg.waitForFunction(() => window.__ln.S.phase === 'play' && !window.__ln.NET.mode, null, { timeout: 3000 }).catch(() => { throw new Error('the offline game did not start on the phone right away'); });
    await must(pg, '.rktag', 'a tag on the scoreboard'); 
    if (!(await pg.evaluate(() => [...document.querySelectorAll('.rktag')].some((e) => /OFFLINE/.test(e.textContent))))) throw new Error('the scoreboard does not say OFFLINE');
    await J.shot(pg, 'Offline game');
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    const q = await pg.evaluate(() => JSON.parse(localStorage.getItem('ln_postq') || '[]').length);
    if (q < 2) throw new Error(`only ${q} results waiting to send (a machine and the night)`);
    await pg._ctx.setOffline(false);
    await pg.evaluate(() => window.dispatchEvent(new Event('online')));
    await pg.waitForFunction(() => JSON.parse(localStorage.getItem('ln_postq') || '[]').length === 0, null, { timeout: 10000 }).catch(() => { throw new Error('the waiting results were never sent'); });
    const st = await pg.evaluate(() => fetch('/api/me/stats', { credentials: 'same-origin' }).then((r) => r.json()));
    if (!(st.machines && st.machines.length === 1 && st.machines[0].n === 1)) throw new Error('the offline game was not recorded once: ' + JSON.stringify(st.machines));
  },
  // a server that never answers: after a few seconds the game starts on the phone instead
  'server-slow': async (J) => {
    const pg = await J.player({ server: true });
    pg._ctx._blockWs = true;
    await startNight(pg, { who: 'bots', bots: 1, n: 1 });
    await pg.waitForFunction(() => window.__ln.S.phase === 'play' && !window.__ln.NET.mode, null, { timeout: 9000 }).catch(() => { throw new Error('the game never fell back to the phone'); });
    if (!(await pg.evaluate(() => [...document.querySelectorAll('.rktag')].some((e) => /OFFLINE/.test(e.textContent))))) throw new Error('the scoreboard does not say OFFLINE');
    await playUntil(pg, async (st) => st !== 'setup', { limit: 50, moves: 3 });
  },
  'bot-night': async (J) => {
    const pg = await J.player({ settings: { tutDone: true, speed: 'normal' } });
    await startNight(pg, { play: false });
    await J.shot(pg, 'Tonight');
    await must(pg, '.c-coinbtn.start', 'PRESS START'); await tap(pg, '[data-h=cgo]'); await pg.waitForTimeout(800);
    await J.shot(pg, 'Table');
    let shots = 0;
    await playUntil(pg, async (st) => {
      if (st === 'drain' || st === 'end') { await pg.waitForTimeout(350); if (shots < 2) { shots++; await J.shot(pg, 'End of a ball: bonus count'); } }
      if (st === 'take' && shots < 3) { shots = 3; await J.shot(pg, 'The Market'); }
      return st === 'over' || shots >= 3 || (st === 'bot' && (await pg.evaluate(() => window.__ln.S.mi)) >= 1);
    }, { limit: 4000 });
    await pg.evaluate(() => { window.__ln.SET.speed = 'instant'; });
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await pg.waitForTimeout(2500);
    await must(pg, '#modal.open', 'the end-of-night results', 15000);
    await J.shot(pg, 'Results');
    // a guest's score that would make the (nearly empty) test board gets the sign-in invitation
    await must(pg, '#modal .hsinv', 'the sign-in invitation for a high score', 8000);
    // Share my night: the picture has every machine of the night, and the button hands it over (a download here)
    const nd = await pg.evaluate(() => { const d = window.__ln.nightData(); return { n: d.mach.length, pts: d.mach.every((m) => m.g != null) }; });
    if (nd.n !== 3 || !nd.pts) throw new Error(`the share picture has ${nd.n} machines${nd.pts ? '' : ' (some without points)'}, not all 3 with points`);
    const png = await pg.evaluate(async () => (await window.__ln.drawShare()).toDataURL('image/png'));
    fs.writeFileSync(`${SHOTS}/bot-night-${J.size}-share.png`, Buffer.from(png.split(',')[1], 'base64'));
    const dl = pg.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    if (!(await tap(pg, '#modal [data-a=shareres]'))) throw new Error('no Share my night button on the results');
    if (!(await dl)) throw new Error('Share my night handed over no picture');
  },
  'high-scores': async (J) => {
    // two signed-in players post scores on one machine; the board shows the grand champion and your best
    const other = await J.player({ signIn: 70 + ++userN });
    const post = (pg, score) => pg.evaluate((sc) => fetch('/api/results', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dev: 'chk', r: { kind: 'machine', mode: 'solo', machine: 'Space Cowboy', score: sc, place: 1, players: 2, lp: 7 } }) }).then((r) => r.json()), score);
    await post(other, 412);
    const pg = await J.player({ signIn: 70 + ++userN });
    await post(pg, 233);
    await pg.evaluate(() => { localStorage.setItem('ln_hist', JSON.stringify({ 'Space Cowboy': [{ s: 233, pl: 1, n: 2, m: 'solo', t: Date.now() }] })); });
    await tap(pg, '[data-h=cmachines]'); await tap(pg, '[data-cmach]'); await tap(pg, '.fpop .fly.on .fa'); await must(pg, '.fpop [data-h=mboard]', 'the Full board button on the back of the machine card');
    await pg.evaluate(() => window.__ln.openBoard('Space Cowboy'));
    await pg.waitForFunction(() => document.querySelector('.hsg') || document.querySelector('.hsd .hsm:not(.blink)'), null, { timeout: 8000 }).catch(() => {});
    const t = await pg.evaluate(() => (document.querySelector('.hsd') || {}).textContent || '');
    if (!/GRAND CHAMPION/.test(t) || !/412|4,12/.test(t)) throw new Error('the high score board is missing or wrong: ' + t.slice(0, 80));
    await pg.waitForTimeout(500);
    await J.shot(pg, 'High scores');
  },
  'pick-three': async (J) => {
    // Tonight with three machines: each slot opens All machines for that place, three different machines go in, the night starts on them
    const pg = await J.player();
    await startNight(pg, { n: 3, play: false });
    // slot 1: the machine in front of you on the wall; the picker moves on to slot 2, then Random fills slots 2 and 3
    await tap(pg, '[data-cslot="0"]'); await must(pg, '.m-scr .c-grid [data-cmach]:not(.lk)', 'All machines for slot 1'); await pg.waitForTimeout(600);
    if (!/Machine 1 of 3/.test(await pg.$eval('.m-scr .c-ttl', (e) => e.textContent))) throw new Error('the screen does not say which machine you are picking');
    await J.shot(pg, 'Picking machine 1');
    const put = async (i) => { await pg.evaluate((j) => [...document.querySelectorAll('.c-grid [data-cmach]:not(.lk)')][j].click(), i); await must(pg, '#fact [data-h=cpickput]', 'the button that puts it in the night'); await pg.waitForTimeout(700); await tap(pg, '#fact [data-h=cpickput]'); await pg.waitForTimeout(700); };
    await put(0); await pg.waitForFunction(() => window.__ln.ui.home === 'cpick' && window.__ln.ui.cSlot === 1, null, { timeout: 5000 }).catch(() => { throw new Error('the picker did not move on to slot 2'); });
    for (let i = 1; i < 3; i++) await put(i);
    await must(pg, '.l-scr .c-slots.n3', 'back on Tonight after slot 3');
    const want = await pg.evaluate(() => window.__ln.ui.tn.slots.slice(0, 3));
    if (want.filter(Boolean).length !== 3 || new Set(want).size !== 3) throw new Error('Tonight does not have 3 different machines: ' + JSON.stringify(want));
    await J.shot(pg, 'Three machines picked');
    await must(pg, '.c-coinbtn.start', 'PRESS START'); await tap(pg, '[data-h=cgo]'); await pg.waitForTimeout(800);
    const nm = await pg.evaluate(() => (window.__ln.S.mnames || []).length);
    if (nm !== 3) throw new Error(`the picked night has ${nm} machines, not 3`);
    await J.shot(pg, 'Picked night starts');
  },
  'random-reveal': async (J) => {
    // LN-121: the dice on Tonight's machine card makes it random; nobody sees the machine until the start, then the card
    // spins through names and lands on it. ln_rvl turns the reveal on for this walkthrough (the others skip it).
    const pg = await J.player({ before: { ln_rvl: '1' } });
    await startNight(pg, { n: 1, bots: 1, play: false });
    await tap(pg, '.qmf[data-h=cqpick]'); await must(pg, '.m-scr .c-grid [data-cmach]', 'All machines from the table');
    const want = await pg.evaluate(() => document.querySelector('.c-grid [data-cmach]:not(.lk)').dataset.cmach);
    await tap(pg, `[data-cmach="${want}"]`); await must(pg, '.fpop .fly.on', 'its card'); await pg.waitForTimeout(600); await tap(pg, '[data-h=cplaym]'); await must(pg, '.c-quick .qmf:not(.rnd)', 'the picked machine on the table'); await pg.waitForTimeout(600);
    await J.shot(pg, 'Picked machine with the dice');
    await tap(pg, '.qmf[data-h=cqpick]'); await must(pg, '.c-grid .pst.rnd', 'the Random tile'); await pg.waitForTimeout(600); await tap(pg, '[data-h=cqrnd]'); await pg.waitForFunction(() => window.__ln.ui.tn.q === null && document.querySelector('.qmf.rnd'), null, { timeout: 5000 }).catch(() => { throw new Error('the dice did not make the machine random'); });
    await J.shot(pg, 'Random: the mystery card');
    await must(pg, '.c-coinbtn.start', 'PRESS START after the coin');
    if (await pg.evaluate(() => window.__ln.S.phase === 'play')) throw new Error('a game was already showing before the start');
    await tap(pg, '[data-h=cgo]'); await must(pg, '#rvl', 'the mystery machine reveal');
    await J.shot(pg, 'Spinning through the wall');
    await pg.waitForFunction(() => document.querySelector('#rvl.land'), null, { timeout: 5000 }).catch(() => { throw new Error('the reveal did not land'); });
    const got = await pg.evaluate(() => ({ shown: document.querySelector('#rvl .qmt')?.textContent, real: window.__ln.S.cm && window.__ln.S.cm.name, up: document.querySelector('#rvl .rvu')?.textContent || '' }));
    if (!got.real || got.shown !== got.real) throw new Error('the reveal landed on the wrong machine: ' + JSON.stringify(got));
    if (!/up first/.test(got.up)) throw new Error('the reveal does not say who is up first: ' + got.up);
    await J.shot(pg, 'Lands on tonight\u2019s machine');
    await tap(pg, '#rvl'); await pg.waitForFunction(() => !document.getElementById('rvl'), null, { timeout: 3000 }).catch(() => { throw new Error('a tap did not skip the reveal'); });
    if (!(await pg.evaluate(() => window.__ln.S.phase === 'play'))) throw new Error('the game is not on after the reveal');
    await J.shot(pg, 'The game opens');
  },
  'city-tour': async (J) => {
    // since v0.47 City Tour only opens on the private test build (/league-night-beta/)
    const pg = await J.player({ beta: true, settings: { tutDone: true, speed: 'instant' } });
    await J.shot(pg, 'Test build home');
    await tap(pg, '[data-h=tour]'); await pg.waitForTimeout(2500);
    await J.shot(pg, 'Tour opening');
    await tap(pg, '.iskip'); await must(pg, '.tmapcard', 'the tour map');
    await pg.waitForTimeout(800);
    await J.shot(pg, 'Tour map');
    await tap(pg, '[data-h=tourcity][data-k=hfx]'); await must(pg, '[data-h=tourgo]', 'the Halifax screen');
    await J.shot(pg, 'Halifax');
    await tap(pg, '[data-h=tourgo]'); await pg.waitForTimeout(1200);
    await tap(pg, '#mbox .btns button:not(.alt)'); await pg.waitForTimeout(600);
    if (!(await pg.evaluate(() => !!window.__ln.S.tour))) throw new Error('a City Tour night did not start');
    await J.shot(pg, 'Tour night');
    await playUntil(pg, async (st) => st === 'over' || st === 'between', { limit: 4000 });
    await pg.waitForTimeout(1500);
    await J.shot(pg, 'After the first machine');
    // finish the night: the results card shows each machine's score and points, never a sum of scores
    await playUntil(pg, async (st) => st === 'over', { limit: 12000 });
    await must(pg, '#mbox .tnight', 'the night results with each machine', 15000);
    const cells = await pg.evaluate(() => document.querySelectorAll('#mbox .tnight tr.me td.tmc b').length);
    if (cells < 3) throw new Error(`night results show ${cells} machine columns, not 3`);
    await J.shot(pg, 'Night results');
  },
  challenges: async (J) => {
    const pg = await J.player({ signIn: 20 + ++userN });
    const fin = [];
    pg.on('response', async (r) => { if (/\/api\/(daily|weekly)\/finish/.test(r.url())) { try { fin.push(await r.json()); } catch {} } });
    await tap(pg, '[data-h=daily]'); await must(pg, '#mbox [data-a=dailyplay]', 'the daily challenge card');
    await J.shot(pg, 'Daily challenge');
    await tap(pg, '#mbox [data-a=dailyplay]'); await pg.waitForTimeout(1500);
    await playUntil(pg, async (st) => st === 'over');
    await pg.waitForTimeout(3000);
    await J.shot(pg, 'Daily finished');
    if (!fin.some((j) => j.ok && j.official)) throw new Error('the daily score was not accepted by the server: ' + JSON.stringify(fin).slice(0, 200));
    await tap(pg, '#mbox [data-a=home]'); await pg.waitForTimeout(600);
    await tap(pg, '[data-h=daily]'); await pg.waitForTimeout(600);
    await tap(pg, '#mbox [data-a=chtab][data-v=week]'); await must(pg, '#mbox [data-a=weekplay]', 'the weekly challenge card');
    await J.shot(pg, 'Weekly challenge');
    await tap(pg, '#mbox [data-a=weekplay]'); await pg.waitForTimeout(1500);
    await playUntil(pg, async (st) => st === 'over');
    await pg.waitForTimeout(3000);
    if (!fin.some((j) => j.ok && j.official && j.best != null)) throw new Error('the weekly score was not accepted by the server');
    await J.shot(pg, 'Weekly finished');
  },
  online: async (J) => {
    const [a, b] = await onlinePair(J);
    await J.shot(a, 'Lobby with two players');
    await startOnline(a, b);
    for (let i = 0; i < 12; i++) { for (const p of [a, b]) await playUntil(p, async (st) => st !== 'wait', { limit: 1, moves: 1 }).catch(() => {}); await a.waitForTimeout(250); }
    await J.shot(a, 'Online game');
    // one player drops and comes back
    await b.reload();
    await must(b, '[data-h=netrejoin]', 'the rejoin button after reloading', 15000);
    await tap(b, '[data-h=netrejoin]');
    await b.waitForFunction(() => window.__ln && window.__ln.S.phase === 'play' && window.__ln.NET.code, null, { timeout: 20000 }).catch(async () => { // say what the phone saw, so a failure in CI can be traced
      const db = await b.evaluate(() => { const L = window.__ln, N = L && L.NET; if (!N) return { page: 'no game object' }; return { phase: L.S.phase, code: N.code, mode: N.mode, connected: N.connected, dead: N.dead, fail: N.fail, failCode: N.failCode, status: N.status, home: L.ui.home, homeShown: !document.getElementById('home').hidden, modal: L.ui.modal, name: N.myName, toast: [...document.querySelectorAll('.toast, #toast')].map((t) => t.textContent).join(' | ') }; }).catch((e) => ({ err: String(e) }));
      const da = await a.evaluate(() => { const L = window.__ln; return { phase: L.S.phase, cur: L.S.cur, pl: (L.S.players || []).map((p) => [p.name, p.pid, p.bot, p.away, p.taken]) }; }).catch((e) => ({ err: String(e) }));
      throw new Error('the rejoined phone never got back to the table: ' + JSON.stringify({ rejoined: db, host: da }));
    });
    await J.shot(b, 'Back after reconnecting');
    // taps must still count after the reload (the server remembers our old tap count)
    const before = await b.evaluate(() => window.__ln.NET.seq);
    let moved = false;
    for (let i = 0; i < 16 && !moved; i++) {
      for (const p of [a, b]) await playUntil(p, async (st) => st !== 'wait', { limit: 1, moves: 1 }).catch(() => {});
      await a.waitForTimeout(400);
      moved = await b.evaluate((n) => { const N = window.__ln.NET; return N.seq > n && !N.q.length && !N.pending; }, before);
    }
    if (!moved) throw new Error('after reconnecting, the server did not take this phone\'s taps');
  },

  // ---- the new menus (beta build): Tonight -> pick a machine -> coin -> press start
  'match-em': async (J) => {
    // the new look: GAME OVER, the match, initials on score reels, the board, then initials and credits on the profile
    const pg = await J.player({ beta: true, signIn: acct() });
    await pg.evaluate(() => { window.__keepIni = 1; });
    await must(pg, '.c-play', 'the new home screen');
    await tap(pg, '.c-play'); await must(pg, '.c-coinbar', 'the Tonight card');
    await must(pg, '.c-coinbtn.start', 'PRESS START');
    await tap(pg, '[data-h=cgo]'); await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 });
    const hi = await pg.evaluate(() => window.__ln.S.players.findIndex((p) => !p.bot));
    await pg.evaluate((x) => { window.__ln.S.mseed = x; }, findMatchSeed(0, hi));
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await must(pg, '#mbox .inid', 'the initials entry', 8000);
    for (let i = 0; i < 9; i++) await tap(pg, '#mbox [data-a=inir]');   // J
    await tap(pg, '#mbox [data-a=inie]');
    for (let i = 0; i < 4; i++) await tap(pg, '#mbox [data-a=inil]');   // A -> W
    await tap(pg, '#mbox [data-a=inie]');
    await pg.waitForTimeout(900); await J.shot(pg, 'Initials (new look)');
    await pg.keyboard.press('s');
    await pg.waitForFunction(() => document.querySelector('#mbox .mstrip'), null, { timeout: 8000 }).catch(() => { throw new Error('the results never showed the match'); });
    await J.shot(pg, 'Results with the match (new look)');
    await pg.evaluate(() => { const L = window.__ln; L.SET.speed = 'normal'; L.ui.beatDone = null; L.ui.beatKey = null; L.ui.modal = null; L.render(); });
    await pg.waitForTimeout(700); await J.shot(pg, 'Game over (new look)');
    await pg.waitForTimeout(2600); await J.shot(pg, 'Match (new look)');
    await pg.waitForTimeout(2200);
    await must(pg, '#modal.open #mbox [data-a=mboard]', 'the results after the beat', 8000);
    await tap(pg, '#mbox [data-a=mboard]');
    await pg.waitForFunction(() => [...document.querySelectorAll('#mbox .hsg b, #mbox .hsr b')].some((b) => b.textContent === 'JWS'), null, { timeout: 8000 }).catch(() => { throw new Error('the board does not show JWS'); });
    await J.shot(pg, 'Board with initials (new look)');
    await tap(pg, '#mbox [data-a=close]'); await pg.waitForTimeout(300);
    await tap(pg, '#menuBtn'); await pg.waitForTimeout(300); await tap(pg, '#mbox [data-a=home]'); await must(pg, '.c-play', 'home again');
    await tap(pg, '[data-h=cprofile]'); await must(pg, '.c-acct', 'the profile');
    const txt = await pg.evaluate(() => document.querySelector('.c-panel').textContent);
    const st = await pg.evaluate(() => fetch('/api/me/stats', { credentials: 'same-origin' }).then((r) => r.json()));
    const games = (st.machines || []).reduce((n, m) => n + m.n, 0);
    if (!/Initials: JWS/.test(txt) || !/\u00b7 1 credit(?!s)/.test(txt) || games !== 1) throw new Error(`the profile should show initials JWS and 1 credit from 1 game: ${txt.slice(0, 120)} (games recorded: ${games})`);
    await J.shot(pg, 'Profile: initials and credits');
  },
  'release-em': async (J) => {
    // v0.47: the main game opens in the new look and City Tour says Coming soon
    const pg = await J.player();
    await must(pg, '.c-home', 'the new-look home screen');
    if (!(await pg.evaluate(() => document.body.classList.contains('lk-em')))) throw new Error('the main game did not open in the new look');
    await must(pg, '.c-tile.c-soon', 'the City Tour Coming soon card');
    if (await pg.evaluate(() => !!document.querySelector('#home [data-h=tour]'))) throw new Error('City Tour can still be opened on the main game');
    await J.shot(pg, 'Main game home: City Tour coming soon');
    await pg.evaluate(() => window.__ln && document.querySelector('.c-tile.c-soon').click());
    await pg.waitForTimeout(400);
    if (await pg.evaluate(() => !!document.querySelector('.tmapcard'))) throw new Error('the tour map opened from the Coming soon card');
    // a hand and objective tiles in the new look on the main game
    await startNight(pg);
    await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 15000 });
    await pg.waitForTimeout(1500);
    await J.shot(pg, 'Main game table: palette B cards and objectives');
  },
  // ---- v0.54: the classic look retired. Someone who had it on gets the new look, a one-time note with a feedback button,
  // and no Look switch anywhere; an old ?look=off link is tidied away too
  'look-retired': async (J) => {
    const pg = await J.player({ before: { ln_look: 'classic' } });
    await must(pg, '.coltoast.lookgone', 'the classic look retired note', 6000);
    const st = await pg.evaluate(() => ({ em: document.body.classList.contains('lk-em'), look: localStorage.getItem('ln_look'), txt: document.querySelector('.coltoast.lookgone').textContent }));
    if (!st.em || st.look !== null) throw new Error('the old classic look setting was not cleared: ' + JSON.stringify(st));
    if (!/classic look has retired/i.test(st.txt) || !/Tell Sam what you miss/.test(st.txt)) throw new Error('the note says: ' + st.txt);
    await pg.waitForTimeout(500); await J.shot(pg, 'The classic look retired: one-time note');
    await tap(pg, '.coltoast.lookgone .lg-fb'); await must(pg, '#mbox .fbb', 'Send feedback from the note');
    await J.shot(pg, 'Feedback from the note');
    await tap(pg, '#mbox [data-a=close]'); await pg.waitForTimeout(300);
    await pg.reload(); await pg.waitForFunction(() => window.__ln && document.querySelector('.c-home'), null, { timeout: 15000 }); await pg.waitForTimeout(2000);
    if (await pg.$('.coltoast.lookgone')) throw new Error('the note showed a second time');
    if (await pg.$('[data-h=emoff]')) throw new Error('the home screen still links to the classic look');
    await tap(pg, '[data-h=cprofile]'); await pg.waitForTimeout(400); await tap(pg, '[data-h=settings]'); await must(pg, '#mbox [data-sp]', 'Settings');
    if (await pg.$('#mbox [data-look]')) throw new Error('Settings still has the Look switch');
    await pg.waitForTimeout(600); await J.shot(pg, 'Settings: no Look switch');
    await pg.goto('http://flippergames.ca' + pg._path + '?look=off&from=chk'); await pg.waitForFunction(() => window.__ln && document.querySelector('.c-home'), null, { timeout: 15000 });
    await must(pg, '.coltoast.lookgone', 'the note for an old ?look=off link', 6000);
    const q = await pg.evaluate(() => location.search);
    if (q !== '?from=chk') throw new Error('the old look link was not tidied: ' + q);
  },
  'tonight-em': async (J) => {
    const pg = await J.player({ beta: true });
    await must(pg, '.c-play', 'the new home screen');
    await J.shot(pg, 'Home (new menus)');
    await tap(pg, '.c-play'); await must(pg, '.c-coinbar', 'the Tonight card with Quick Play');
    await J.shot(pg, 'Tonight');
    // LN-237: the machine's poster on Tonight opens All machines; a tile opens its card, Play this machine brings it back to the table
    await tap(pg, '.c-quick .qmf[data-h=cqpick]'); await must(pg, '.m-scr .c-grid [data-cmach]', 'All machines');
    const want = await pg.evaluate(() => document.querySelector('.c-grid [data-cmach]:not(.lk)').dataset.cmach);
    await tap(pg, `[data-cmach="${want}"]`); await must(pg, '.fpop .fly.on', 'its card'); await pg.waitForTimeout(600); await tap(pg, '[data-h=cplaym]'); await must(pg, '.c-coinbar', 'back on Tonight');
    if (!(await pg.evaluate(() => !!document.querySelector('.c-quick .qmf:not(.rnd)')))) throw new Error('Tonight does not show the picked machine');
    await must(pg, '.c-coinbtn.start', 'PRESS START after the coin');
    await J.shot(pg, 'Coin in: press start');
    await tap(pg, '[data-h=cgo]'); await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 });
    const got = await pg.evaluate(() => ({ n: (window.__ln.S.mnames || []).length, m: window.__ln.S.cm && window.__ln.S.cm.name, k: window.__ln.S.cm && window.__ln.S.cm.key, p: window.__ln.S.players.length }));
    if (got.n !== 1 || got.p !== 2 || 'o:' + got.m !== want && !want.endsWith(got.m) && got.k !== want) // since v0.48 free play's originals are the reworked editions (keys like lighthouse2) throw new Error('the night did not start with the picked machine: ' + JSON.stringify(got) + ' wanted ' + want);
    await J.shot(pg, 'Night starts on the picked machine');
    await tap(pg, '#menuBtn'); await pg.waitForTimeout(300); await tap(pg, '#mbox [data-a=home]'); await must(pg, '.c-play', 'home again');
    for (const [h, sel, label] of [['cmachines', '.c-grid', 'Machines'], ['cjoin', '#netCode', 'Join a game'], ['cprofile', '.c-list', 'Profile']]) {
      await tap(pg, `[data-h=${h}]`); await must(pg, sel, label); await J.shot(pg, label);
      if (h === 'cmachines') { await tap(pg, '[data-cmach]'); await must(pg, '[data-h=cplaym]', 'Play this machine'); await J.shot(pg, 'Machines: one picked'); await pg.waitForTimeout(600); await tap(pg, '.fx'); await pg.waitForTimeout(700); }
      await tap(pg, '.c-back'); await must(pg, '.c-play', 'home again');
    }
    await tap(pg, '[data-h=tour]'); await pg.waitForTimeout(1500);
    if (!(await pg.evaluate(() => window.__ln.ui.home === 'tour'))) throw new Error('City Tour does not open the tour straight from home');
  },
  // ---- the two machines built from real ones: open Machines, play Chalk It Up vs a bot, play a ball
  'new-machines-em': async (J) => {
    const pg = await J.player({ beta: true });
    await must(pg, '.c-play', 'the new home screen');
    await tap(pg, '[data-h=cmachines]'); await must(pg, '[data-cmach=chalkitup]', 'Chalk It Up on the Machines screen');
    if (!(await pg.evaluate(() => /NEW/.test(document.querySelector('[data-cmach=fundyfin]')?.textContent || '')))) throw new Error('Fundy Fin is not marked NEW');
    await J.shot(pg, 'Machines: the new ones first');
    await tap(pg, '[data-cmach=chalkitup]'); await must(pg, '[data-h=cplaym]', 'Play this machine');
    await J.shot(pg, 'Chalk It Up picked');
    await tap(pg, '[data-h=cplaym]'); await must(pg, '.c-coinbar', 'Tonight with Chalk It Up');
    await must(pg, '.c-coinbtn.start', 'PRESS START');
    await tap(pg, '[data-h=cgo]'); await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 });
    const nm = await pg.evaluate(() => window.__ln.S.cm && window.__ln.S.cm.name);
    if (nm !== 'Chalk It Up') throw new Error('the night started on ' + nm);
    await pg.evaluate(() => { const S = window.__ln.S; if (S.tut) S.tut = null; });
    await J.shot(pg, 'Chalk It Up: the board');
    // play the first ball: flip until it ends on its own or we stop at 2 warnings, then end it
    for (let i = 0; i < 40; i++) {
      const st = await pg.evaluate(() => { const S = window.__ln.S; return { me: !S.players[S.cur].bot, warn: S.warn, drained: S.drained, tw: S.tiltWait, ph: S.phase }; });
      if (!st.me || st.ph !== 'play') break;
      if (st.warn >= 2 || st.drained || st.tw) { const end = await pg.$('#mainBtn'); if (end) await end.click({ force: true }); await pg.waitForTimeout(600); const any = await pg.$('text=End ball anyway'); if (any) { await any.click(); await pg.waitForTimeout(800); } continue; }
      const any0 = await pg.$('text=End ball anyway'); if (any0) { await any0.click(); await pg.waitForTimeout(800); continue; }
      const f = await pg.$('#flipBtn'); if (f) await f.click({ force: true, timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(450);
    }
    await J.shot(pg, 'Chalk It Up: after a ball');
    const hand = await pg.evaluate(() => window.__ln.S.players.flatMap((p) => p.hand).concat(window.__ln.S.lane || []));
    if (!hand.length) throw new Error('no cards dealt on Chalk It Up');
  },
  // ---- v0.48: a reworked original in free play, its EM-style score reels spinning with blank leading drums, and the classic board
  'reels-em': async (J) => {
    const pg = await J.player();
    await must(pg, '.c-play', 'the new home screen');
    await tap(pg, '[data-h=cmachines]'); await must(pg, '[data-cmach=kraken2]', 'the reworked Kraken Cruise');
    if (await pg.$('[data-cmach="o:Kraken Cruise"]')) throw new Error('the classic Kraken Cruise is listed twice');
    await tap(pg, '[data-cmach=kraken2]'); await must(pg, '.fpop .mbc', 'the Classic board link');
    await tap(pg, '.fpop .mbc'); await pg.waitForFunction(() => /CLASSIC/.test(document.querySelector('#mbox .bh')?.textContent || ''), null, { timeout: 6000 });
    await J.shot(pg, 'Kraken Cruise: the classic board');
    await tap(pg, '#mbox [data-a=close]');
    await tap(pg, '[data-h=cplaym]'); await must(pg, '.c-coinbar', 'Tonight with Kraken Cruise');
    await tap(pg, '[data-h=cgo]');
    await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 });
    const ed = await pg.evaluate(() => ({ n: window.__ln.S.cm.name, ed: window.__ln.S.cm.ed }));
    if (ed.n !== 'Kraken Cruise' || ed.ed !== 2) throw new Error('free play started ' + JSON.stringify(ed));
    await pg.evaluate(() => { const S = window.__ln.S; if (S.tut) S.tut = null; });
    // v0.59: reels are for EM machines only; the reworked originals (no era) show dot-matrix digits on a dark panel
    await pg.waitForTimeout(600);
    const dm = await pg.evaluate(() => { const c = document.querySelector('#players .bsc[data-pl="0"] .bs'); return { reel: !!c.querySelector('.emreel,.reel'), era: document.body.dataset.era, bg: getComputedStyle(c).backgroundColor, font: getComputedStyle(c).fontFamily }; });
    if (dm.reel || dm.era !== 'dmd' || dm.bg !== 'rgb(20, 11, 5)' || !/Courier/.test(dm.font)) throw new Error('Kraken Cruise should show dot-matrix digits, not reels: ' + JSON.stringify(dm));
    await J.shot(pg, 'Kraken Cruise: dot-matrix score');
    await pg.evaluate(() => window.__ln.tourTest('ferry')); await pg.waitForFunction(() => window.__ln.S.phase === 'play' && window.__ln.S.cm.era === 'em', null, { timeout: 8000 });
    await pg.evaluate(() => { const L = window.__ln, S = L.S; if (S.tut) S.tut = null; S.players.forEach((p) => { p.ms = 0; }); L.ui.modal = null; L.showModal(); L.render(); });
    await must(pg, '#players .emreel .emr-d', 'spinning score reels');
    const blank = await pg.evaluate(() => document.querySelectorAll('#players .bsc[data-pl="0"] .emreel .emr-blank').length);
    if (blank < 5) throw new Error('only ' + blank + ' blank leading drums on a zero score');
    await pg.evaluate(() => { const L = window.__ln; L.S.players[0].ms += 23.25; L.render(); });
    await pg.waitForTimeout(220); await J.shot(pg, 'Score reels mid-spin');
    await pg.waitForFunction(() => { const r = document.querySelector('#players .bsc[data-pl="0"] .emreel'); return r && /^[0-9,]+ points$/.test(r.getAttribute('aria-label') || '') && !document.querySelector('#players .bsc[data-pl="0"] .emr-blur'); }, null, { timeout: 8000 });
    await pg.waitForTimeout(1500);
    const shown = await pg.evaluate(() => { const r = document.querySelector('#players .bsc[data-pl="0"] .emreel'); return [...r.querySelectorAll('.emr-d')].map((d) => d.classList.contains('emr-blank') ? '' : (d.querySelector('.emr-s').style.transform.match(/-?[0-9.]+px,0/) || ['0'])[0]).length; });
    const want = await pg.evaluate(() => (document.querySelector('#players .bsc[data-pl="0"] .emreel').getAttribute('aria-label')));
    await J.shot(pg, 'Score reels landed: ' + want);
    if (!/^23,[2-4][0-9]{2} points$/.test(want)) throw new Error('the reels landed on ' + want); // 23.25 units on an EM machine (1,000 a unit) = 23,250 plus the low 'dust' digits
  },
  // ---- bonus collect: Corner Pocket Collect banks the ball bonus on the spot (test build, where the newest machines are open)
  'collect-em': async (J) => {
    const pg = await J.player({ beta: true });
    await must(pg, '.c-play', 'the new home screen');
    await tap(pg, '[data-h=cmachines]'); await tap(pg, '[data-cmach=chalkitup]'); await must(pg, '[data-h=cplaym]', 'Play this machine');
    await tap(pg, '[data-h=cplaym]'); await tap(pg, '[data-h=cgo]');
    await pg.waitForFunction(() => window.__ln.S.phase === 'play' && !window.__ln.S.players[window.__ln.S.cur].bot, null, { timeout: 8000 });
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; if (S.tut) S.tut = null; p.hand = ['SC', 'TL']; S.lane = ['LO', 'RO']; S.laneV = [2, 3]; S.kept = 0; S.mult = 1; S.flips = 2; S.takes = 0; S.anyTime = true; L.render(); });
    await must(pg, '.tb.cl', 'the COLLECT BONUS tag');
    const before = await pg.evaluate(() => window.__ln.S.players[window.__ln.S.cur].ms);
    await pg.evaluate(() => window.__ln.act('obj', 'cp'));
    await pg.waitForFunction(() => window.__ln.S.pot === 0, null, { timeout: 6000 });
    await pg.waitForTimeout(900);
    const after = await pg.evaluate(() => window.__ln.S.players[window.__ln.S.cur].ms);
    if (after - before < 5) throw new Error(`the collect added ${after - before} units, not the 5-unit bonus`);
    await J.shot(pg, 'Bonus collected');
  },
  // ---- locked newest machines: a plain player sees padlocks; the admin's switch and a tester link open them
  'testers-em': async (J) => {
    const n = acct(2);
    const ad = await J.player({ signIn: 1 }); // the admin (account 1 on a fresh test server)
    const pg = await J.player({ signIn: n });
    await must(pg, '.c-play', 'the new home screen');
    await tap(pg, '[data-h=cmachines]'); await must(pg, '[data-cmach=chalkitup] .c-lock', 'a padlock on Chalk It Up');
    await tap(pg, '[data-cmach=chalkitup]'); await must(pg, '.c-lockmsg', 'Unlock in the City Tour');
    if (await pg.$('[data-h=cplaym]')) throw new Error('a locked machine can still be started');
    await J.shot(pg, 'Locked machines for a player');
    const uid = await pg.evaluate(() => fetch('/api/me', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.user.id));
    // the admin switches this player on
    const res = await ad.evaluate((id) => fetch('/api/admin/tester', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'add', val: String(id) }) }).then((r) => r.json()), uid);
    if (!res.ok) throw new Error('admin could not add a tester: ' + JSON.stringify(res));
    const code = await ad.evaluate(() => fetch('/api/admin/tester', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'newcode' }) }).then((r) => r.json()).then((j) => j.code));
    await ad.goto('http://flippergames.ca/admin'); await must(ad, '#tst [data-tnew]', 'the Testers panel');
    await ad.evaluate(() => document.getElementById('tst').scrollIntoView()); await J.shot(ad, 'Admin: testers and tester links');
    await pg.reload(); await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 }); await pg.waitForTimeout(1500);
    await tap(pg, '[data-h=cmachines]'); await tap(pg, '[data-cmach=chalkitup]'); await must(pg, '[data-h=cplaym]', 'Play this machine for a tester');
    await J.shot(pg, 'Tester: the machines are open');
    // a friend signs in with the tester link
    const fr = await J.player({ signIn: n + 1 });
    await fr.goto('http://flippergames.ca/league-night/?tester=' + code); await fr.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 });
    await fr.waitForFunction(() => { try { return !localStorage.getItem('ln_tester') || localStorage.getItem('ln_tester') === '\"\"'; } catch (e) { return false; } }, null, { timeout: 8000 }).catch(() => {});
    await fr.waitForTimeout(1500);
    const t = await fr.evaluate(() => fetch('/api/me', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => !!(j.user && j.user.tester)));
    if (!t) throw new Error('the tester link did not turn on tester access');
    await tap(fr, '[data-h=cmachines]'); await must(fr, '[data-cmach=sable]', 'Sable Stampede');
    if (await fr.$('[data-cmach=sable] .c-lock')) throw new Error('Sable Stampede still locked after the tester link');
    await J.shot(fr, 'Friend with the tester link');
  },
  // ---- the end-ball pop-up stays open: shoot several objectives from it, then end the ball (Sam's playtest note)
  'endball-em': async (J) => {
    const pg = await J.player({ beta: true });
    await tap(pg, '.c-play'); await must(pg, '.c-coinbar', 'Tonight');
    await pg.waitForTimeout(300); await tap(pg, '[data-h=cgo]'); await pg.waitForTimeout(1500);
    await playUntil(pg, async () => pg.evaluate(() => { const S = window.__ln.S; return S.phase === 'play' && !S.players[S.cur].bot && S.takes === 0 && !S.lzAsk; }), { limit: 600 });
    // give our player the cards for two plain objectives, with "score any time" on, so End ball asks first
    const n = await pg.evaluate(() => {
      const L = window.__ln, S = L.S, p = S.players[S.cur], m = S.cm || L.M[S.order[S.mi]];
      S.anyTime = true; S.flips = Math.max(1, S.flips || 0); const ok = [];
      for (const o of m.obj) { if (ok.length >= 2) break; if (!o.r || !o.r.length || o.r.length > 3 || p.done[o.id]) continue; p.hand = o.r.slice(); if (L.ready().includes(o.id)) ok.push(o); }
      p.hand = ok.flatMap((o) => o.r.slice()); L.render(); return L.ready().length;
    });
    if (n < 2) throw new Error(`setup gave ${n} ready objectives, need 2`);
    await pg.evaluate(() => document.getElementById('mainBtn').click());
    await must(pg, '#mbox .ecrow', 'the end-ball pop-up');
    const rows0 = await pg.evaluate(() => document.querySelectorAll('#mbox .ecrow').length);
    await J.shot(pg, 'End ball pop-up');
    await tap(pg, '#mbox .ecrow');
    await pg.waitForFunction((r0) => document.getElementById('modal').classList.contains('open') && document.querySelectorAll('#mbox .ecrow').length >= 1 && document.querySelectorAll('#mbox .ecrow').length < r0, rows0, { timeout: 8000 });
    await J.shot(pg, 'Pop-up back after one objective');
    await tap(pg, '#mbox .ecrow');
    await pg.waitForFunction(() => document.getElementById('modal').classList.contains('open') && /All shot/.test(document.getElementById('mbox').textContent), null, { timeout: 8000 });
    await J.shot(pg, 'All shot: end the ball');
    await tap(pg, '#mbox [data-a=ecend]'); await pg.waitForTimeout(800);
    if (await pg.evaluate(() => document.getElementById('modal').classList.contains('open') && /All shot/.test(document.getElementById('mbox').textContent))) throw new Error('End ball did not close the pop-up');
  },
  // ---- logo easter egg: tap the banner reels, they spin and land back on LEAGUE NIGHT
  // ---- the opening (Sam: bring back the ball plunge and bounce): plays on the home page, ends with the logo where it was
  'intro-em': async (J) => {
    const pg = await J.player({ beta: true, intro: true });
    await must(pg, '.ck-wrap', 'the opening playfield', 15000);
    const r0 = await pg.evaluate(() => { const r = document.querySelector('.c-logo').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    await J.shot(pg, 'Opening: insert coin');
    const pre = await pg.evaluate(() => [...document.querySelectorAll('.c-logo .c-reels span')].map((s) => s.textContent).join(''));
    if (pre !== 'INSERT1COIN') throw new Error('before the tap the reels read "' + pre + '", not INSERT 1COIN');
    await pg.mouse.click(20, 400); await pg.waitForTimeout(1900);
    if (!(await pg.evaluate(() => document.body.classList.contains('c-run')))) throw new Error('the ball run did not start');
    await J.shot(pg, 'Opening: the ball in play');
    await pg.waitForFunction(() => !document.body.classList.contains('c-intro'), null, { timeout: 8000 });
    await pg.waitForFunction(() => !document.querySelector('.ck-wrap') && !document.body.classList.contains('c-in'), null, { timeout: 4000 });
    const r1 = await pg.evaluate(() => { const r = document.querySelector('.c-logo').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
    if (r0.some((v, i) => Math.abs(v - r1[i]) > 0.5)) throw new Error(`the logo moved: ${r0} -> ${r1}`);
    const word = await pg.evaluate(() => [...document.querySelectorAll('.c-logo .c-reels span')].map((s) => s.textContent).join(''));
    if (word !== 'LEAGUENIGHT') throw new Error('the reels landed on ' + word);
    const h = await pg.evaluate(() => document.querySelector('.c-home .c-hero').getBoundingClientRect().height);
    if (Math.abs(h - 126) > 1) throw new Error('the banner ended at ' + h + 'px, not 126');
    const pf = await pg.evaluate(() => [...document.querySelectorAll('.ck-box,.ck-host,.ck-wrap')].filter((e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && +cs.opacity > 0.01; }).length);
    if (pf) throw new Error('playfield still visible after the menu settled');
    await J.shot(pg, 'Opening: home');
  },
  // ---- fast forward (Sam: reels kept spinning and clicking long after): skip the bots, and when control comes back
  // every reel is settled within 300 ms, nothing rings afterwards, and one summary toast replaces the stream
  'ff-em': async (J) => {
    const pg = await J.player({ settings: { tutDone: true, speed: 'normal', sound: true } });
    await must(pg, '.c-play', 'the new home screen');
    let em = false;
    for (let i = 0; i < 3 && !em; i++) em = await pg.evaluate(() => { const L = window.__ln; L.tourTest('ferry'); const S = L.S; if (S.tut) S.tut = null; L.ui.modal = null; L.showModal(); L.render(); return S.cm.era === 'em'; }); // v0.59: reels only on EM machines
    if (!em) throw new Error('no EM machine came up to test on');
    await must(pg, '#players .emreel', 'score reels');
    await playUntil(pg, async (st) => st === 'bot', { limit: 3000 });
    await pg.evaluate(() => { const s = window.EMReels.sound; window.__ffRing = 0; for (const k of ['chime', 'step', 'ring']) { const f = s[k].bind(s); s[k] = (...a) => { if (!s.muted) window.__ffRing++; return f(...a); }; } });
    await must(pg, '#skipBtn:not([hidden])', 'the fast forward button', 6000);
    await pg.evaluate(() => { window.__ffRing = 0; });
    await tap(pg, '#skipBtn');
    await J.shot(pg, 'Fast forward pressed');
    await pg.waitForFunction(() => { const S = window.__ln.S; return S.phase !== 'play' || !S.players[S.cur].bot; }, null, { timeout: 30000, polling: 10 });
    const during = await pg.evaluate(() => window.__ffRing);
    if (during) throw new Error(during + ' reel sounds played while fast forwarding');
    await pg.waitForTimeout(300);
    const st = await pg.evaluate(() => { const L = window.__ln, R = L.REELS; return { busy: Object.values(R).filter((x) => x.r.busy || x.r.queue.length).length, blur: document.querySelectorAll('#players .emr-blur').length, ff: !!L.ui.ff, muted: window.EMReels.sound.muted, snd: L.SET.sound, ring: window.__ffRing }; });
    if (st.busy || st.blur) throw new Error(`reels still rolling 300 ms after control came back: ${JSON.stringify(st)}`);
    if (st.ff) throw new Error('fast forward never finished');
    if (st.muted !== !st.snd) throw new Error('reel sound left ' + (st.muted ? 'muted' : 'on') + ' after fast forward');
    await pg.evaluate(() => { window.__ffRing = 0; }); await pg.waitForTimeout(700);
    const late = await pg.evaluate(() => window.__ffRing);
    if (late) throw new Error(late + ' reel sounds played after control came back');
    const toasts = await pg.evaluate(() => { const bots = window.__ln.S.players.filter((p) => p.bot).map((p) => p.name); return [...document.querySelectorAll('#toasts > *')].map((t) => t.textContent).filter((t) => /While you skipped/.test(t) || bots.some((n) => t.includes(n))); });
    if (toasts.length !== 1 || !/^While you skipped/.test(toasts[0])) throw new Error('wanted one summary toast after fast forward, got: ' + (toasts.join(' | ') || 'none'));
    await J.shot(pg, 'Fast forward: back to you');
  },
  // ---- Home's posters (LN-237): flicking to a machine is the pick, Play opens the table with it, Settings is one tap away
  'home-posters': async (J) => {
    const pg = await J.player({ beta: true });
    await must(pg, '.hdeck .pst.rnd.on', 'Random as the first poster');
    const mid = () => pg.evaluate(() => { const d = document.querySelector('.hdeck'), r = d.querySelector('.pst.on').getBoundingClientRect(), b = d.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - b.left - b.width / 2); });
    if (await mid() > 2) throw new Error('the first poster is not centred');
    await pg.evaluate(() => document.querySelectorAll('.hdeck .pst')[1].click()); await pg.waitForTimeout(900);
    const st = await pg.evaluate(() => ({ on: document.querySelector('.hdeck .pst.on').dataset.pk, q: window.__ln.ui.tn.q, name: document.querySelector('.hdeck .pst.on .pst-n').textContent }));
    if (!st.on || st.on !== st.q) throw new Error('the poster in the middle is not the machine Play starts: ' + JSON.stringify(st));
    if (await mid() > 2) throw new Error('the picked poster is not centred');
    const cut = await pg.evaluate(() => [...document.querySelectorAll('.pst-n')].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent));
    if (cut.length) throw new Error('names cut off on the posters: ' + cut.join(', '));
    await J.shot(pg, 'Home: a picked poster');
    await tap(pg, '.c-play'); await must(pg, '.c-quick .qmf', 'the table');
    if (!(await pg.$eval('.c-quick .qmf', (e) => e.textContent)).includes(st.name)) throw new Error('the table does not have ' + st.name);
    await tap(pg, '.c-back'); await must(pg, `.hdeck .pst.on[data-pk="${st.q}"]`, 'the same poster back on Home');
    await tap(pg, '#home [data-h=settings]'); await must(pg, '#mbox [data-sp]', 'Settings');
  },
  'logo-em': async (J) => {
    const pg = await J.player({ beta: true });
    const spun = await pg.evaluate(async () => { document.querySelector('.c-logo').click(); await new Promise((r) => setTimeout(r, 150)); return !!document.querySelector('.c-logo.cspin .c-strip') || !!window.__lnSpun; });
    if (!spun) throw new Error('tapping the logo did not spin the reels');
    await J.shot(pg, 'Logo reels spinning');
    await pg.waitForFunction(() => !document.querySelector('.c-logo.cspin'), null, { timeout: 6000 });
    const word = await pg.evaluate(() => [...document.querySelectorAll('.c-logo .c-reels span')].map((s) => s.textContent).join(''));
    if (word !== 'LEAGUENIGHT') throw new Error('the reels landed on ' + word);
  },
  // ---- contrast sweep of the new look (Sam: text contrast rough in spots). Fails on any text under WCAG AA.
  'beta-saves': async (J) => {
    // LN-244: the beta and the live game share an address, so each keeps its own saves. LN-232a: the sun and moon stick after a reload
    const pg = await J.player({ beta: true });
    await must(pg, '[data-h=cmode]', 'the sun and moon on Home');
    await tap(pg, '[data-h=cmode]');
    const beta = await pg.evaluate(() => [document.documentElement.dataset.mode, Object.keys(localStorage).filter((k) => k.slice(0, 3) === 'ln_')]);
    if (beta[0] !== 'light') throw new Error('the switch did not turn light mode on');
    if (beta[1].length) throw new Error('the beta wrote live saves: ' + beta[1].join(', '));
    await pg.reload(); await must(pg, '.c-home', 'Home after a reload');
    if (await pg.evaluate(() => document.documentElement.dataset.mode) !== 'light') throw new Error('light mode was forgotten after a reload');
    await J.shot(pg, 'Light mode kept');
    await pg.goto('http://flippergames.ca/league-night/'); await must(pg, '.c-home', 'the live game');
    if (await pg.evaluate(() => document.documentElement.dataset.mode) !== 'dark') throw new Error('the beta changed the live game\u2019s settings');
  },
  'contrast-light-em': (J) => J_LIST['contrast-em'](J, 'light'), // LN-232a: every menu in both modes
  'contrast-em': async (J, mode = 'dark') => {
    const pg = await J.player({ signIn: 600 + ++userN, beta: true, settings: { tutDone: true, speed: 'instant', mode } });
    const all = [];
    const scan = async (where) => { await pg.waitForTimeout(500); const f = await pg.evaluate(AUDIT); for (const x of f) all.push({ where, ...x }); };
    const home = async () => { await pg.evaluate(() => { window.__ln.ui.modal = null; }); await pg.goto('http://flippergames.ca' + pg._path); await pg.waitForFunction(() => window.__ln && document.querySelector('.c-home'), null, { timeout: 15000 }); await pg.waitForTimeout(500); };
    await scan('home'); await J.shot(pg, 'Home');
    if (await pg.evaluate(() => document.documentElement.dataset.mode) !== mode) throw new Error('the saved mode was not applied: ' + mode);
    await pg.evaluate(() => { window.__ln.ui.modal = 'tutask'; window.__ln.showModal(); }); await must(pg, '#mbox .tutask', 'the how-to-learn sheet'); await scan('how to learn'); await J.shot(pg, 'How to learn');
    await pg.evaluate(() => { window.__ln.ui.modal = null; window.__ln.showModal(); });
    await tap(pg, '.c-play'); await must(pg, '.c-coinbar', 'Tonight'); await scan('tonight'); await J.shot(pg, 'Tonight');
    for (const h of ['cmore', 'cstrangers']) { if (await tap(pg, `[data-h=${h}]`)) { await scan('setup ' + h); await tap(pg, '[data-h=ctonight]'); await must(pg, '.c-quick', 'back on Tonight'); } }
    if (await tap(pg, '[data-cseat=open]')) { await must(pg, '.c-sheet', 'Fill a seat'); await scan('fill a seat'); await J.shot(pg, 'Tonight: fill a seat'); await tap(pg, '[data-h=seatx]'); }
    // v0.60 Quick play: the deck, a machine card, its high scores on the back, a locked card
    await tap(pg, '.qmf[data-h=cqpick]'); await must(pg, '.m-scr .c-grid', 'All machines'); await pg.waitForTimeout(700); await scan('all machines'); await J.shot(pg, 'All machines');
    await tap(pg, '.c-grid [data-cmach]:not(.lk)'); await must(pg, '.fpop .fly.on', 'a machine card'); await pg.waitForTimeout(900); await scan('machine card');
    await tap(pg, '.fpop .fly.on .fa'); await pg.waitForTimeout(1500); await scan('machine card: high scores'); await J.shot(pg, 'Machine card: high scores');
    await tap(pg, '.fpop .fly.on .fback .fhb'); await pg.waitForTimeout(600); await tap(pg, '.fx'); await pg.waitForTimeout(700);
    if (await tap(pg, '.c-grid [data-cmach].lk')) { await pg.waitForTimeout(900); await scan('machine card: locked'); await tap(pg, '.fx'); await pg.waitForTimeout(700); }
    await tap(pg, '[data-h=ctonight]'); await must(pg, '.c-quick', 'back on Tonight');
    await home(); await tap(pg, '[data-h=cmachines]'); await pg.waitForTimeout(600); await scan('machines'); await J.shot(pg, 'Machines');
    if (await tap(pg, '[data-cmach]')) { await pg.waitForTimeout(600); await scan('machine detail'); await J.shot(pg, 'Machine detail'); }
    await home(); await tap(pg, '[data-h=cjoin]'); await pg.waitForTimeout(600); await scan('join'); await J.shot(pg, 'Join');
    await home(); await tap(pg, '[data-h=cprofile]'); await pg.waitForTimeout(600); await scan('profile'); await J.shot(pg, 'Profile');
    for (const h of ['settings', 'more']) { if (await tap(pg, `[data-h=${h}]`)) { await pg.waitForTimeout(600); await scan('settings'); await J.shot(pg, 'Settings'); break; } }
    await home(); if (await tap(pg, '[data-h=leagues]')) { await pg.waitForTimeout(1200); await scan('leagues'); await J.shot(pg, 'Leagues'); if (await tap(pg, '#mbox .lgrow, #mbox [data-a=league], #mbox .lrow')) { await pg.waitForTimeout(1000); await scan('league table'); await J.shot(pg, 'League table'); } }
    await home(); if (await tap(pg, '[data-h=friends]')) { await pg.waitForTimeout(1000); await scan('friends'); await J.shot(pg, 'Friends'); }
    await home(); if (await tap(pg, '[data-h=collection]')) { await pg.waitForTimeout(800); await scan('trophies'); await J.shot(pg, 'Trophies'); }
    await home(); if (await tap(pg, '[data-h=rules]')) { await pg.waitForTimeout(800); await scan('rules'); }
    // high scores: both boards (the reworked machine's and its classic one), both tabs, on a board with scores
    const other = await J.player({ signIn: 650 + userN });
    const post = (p, machine, score) => p.evaluate(([m, sc]) => fetch('/api/results', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dev: 'chk', r: { kind: 'machine', mode: 'solo', machine: m, score: sc, place: 1, players: 2, lp: 3 } }) }), [machine, score]);
    const boardOf = async () => { await pg.waitForFunction(() => document.querySelector('#mbox .hsd .hsg, #mbox .hsd .hsm:not(.blink)'), null, { timeout: 8000 }).catch(() => {}); };
    await home(); await tap(pg, '[data-h=cmachines]'); await pg.waitForTimeout(600);
    let found = false;
    for (let i = 0; i < 14 && !found; i++) {
      const ok = await pg.evaluate((i) => { const b = document.querySelectorAll('[data-cmach]')[i]; if (!b) return false; b.click(); return true; }, i);
      if (!ok) break; await pg.waitForTimeout(500);
      found = await pg.evaluate(() => !!document.querySelector('[data-h=mboard].mbc'));
      if (!found) { await home(); await tap(pg, '[data-h=cmachines]'); await pg.waitForTimeout(500); }
    }
    await tap(pg, '.fpop .fly.on .fa'); await pg.waitForTimeout(900); // v0.60: the high scores are on the back of the pop-up card
    const names = await pg.evaluate(() => [...document.querySelectorAll('[data-h=mboard]')].map((b) => b.dataset.k));
    // small scores, so a later guest's real score still makes these boards (bot-night's sign-in invitation)
    for (const nm of names) { await post(other, nm, 3); await post(pg, nm, 1); await post(pg, nm, 2); }
    await scan('machine detail high scores buttons'); await J.shot(pg, 'High scores buttons');
    for (const [j, sel] of ['[data-h=mboard].mbl', '[data-h=mboard].mbc'].entries()) {
      if (!(await tap(pg, sel))) { if (j === 0) throw new Error('no High scores button on the machine screen'); continue; }
      await boardOf(); await scan(j ? 'classic board' : 'high score board'); await J.shot(pg, j ? 'Classic board' : 'High score board');
      await tap(pg, '#mbox [data-a=mbtab][data-k=mine]'); await pg.waitForTimeout(400); await scan((j ? 'classic board' : 'high score board') + ': your scores'); await J.shot(pg, (j ? 'Classic board' : 'High score board') + ': your scores');
      await tap(pg, '#mbox [data-a=close]'); await pg.waitForTimeout(300);
    }
    // the challenges screen: daily and weekly tabs
    await home();
    if (!(await tap(pg, '[data-h=daily]'))) await pg.evaluate(() => { window.__ln.ui.modal = 'daily'; window.__ln.render(); });
    await pg.waitForSelector('#mbox .chtabs', { timeout: 8000 }); await pg.waitForTimeout(600); await scan('daily challenge'); await J.shot(pg, 'Daily challenge');
    await tap(pg, '#mbox [data-a=chtab][data-v=week]'); await pg.waitForTimeout(800); await pg.evaluate(() => { const d = document.querySelector('#mbox .wstrip span:not(.later)'); if (d && !document.querySelector('#mbox .wstrip .best')) d.classList.add('best'); }); await scan('weekly challenge'); await J.shot(pg, 'Weekly challenge');
    await pg.evaluate(() => { window.__ln.ui.modal = null; });
    // a night vs bots: the table, the market, the end-ball pop-up
    await home(); await tap(pg, '.c-play'); await must(pg, '.c-coinbar', 'Tonight');
    await must(pg, '.c-coinbtn.start', 'PRESS START'); await tap(pg, '[data-h=cgo]');
    await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 }).catch(() => { throw new Error('the night vs bots did not start from Tonight'); });
    await playUntil(pg, async () => pg.evaluate(() => { const L = window.__ln, S = L.S; return S.phase === 'play' && !S.players[S.cur].bot; }), { limit: 600 });
    await scan('table'); await J.shot(pg, 'Table');
    // tilt incoming (Death Save or Tilt): the small lines under both choices
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.lzAsk = { c: 'TL', w: 1 }; L.ui.lzHold = 0; L.render(); }); await pg.waitForTimeout(1500);
    await pg.evaluate(() => { window.__ln.ui.lzHold = 0; window.__ln.render(); }); await must(pg, '#mbox .lzopt.save small', 'the tilt incoming choice');
    await scan('tilt incoming'); await J.shot(pg, 'Tilt incoming');
    await pg.evaluate(() => { const L = window.__ln; L.S.lzAsk = null; L.ui.modal = null; L.render(); }); await pg.waitForTimeout(400);
    await playUntil(pg, async () => pg.evaluate(() => document.getElementById('drawer').classList.contains('open')), { limit: 800 });
    if (await pg.evaluate(() => document.getElementById('drawer').classList.contains('open'))) { await scan('market'); await J.shot(pg, 'Market'); }
    // the end of the first machine: the machine's top 5 under the results
    await pg.evaluate(() => { const d = document.getElementById('drawer'); d && d.classList.remove('open'); });
    await playUntil(pg, async (st) => st === 'between' || st === 'over', { limit: 6000 });
    for (let i = 0; i < 20 && !(await pg.evaluate(() => !!document.querySelector('#mbox .t5'))); i++) { await tap(pg, '#mbox [data-a=inilater]'); await pg.waitForTimeout(500); }
    await pg.waitForFunction(() => document.querySelector('#mbox .t5r, #mbox .t5 .t5m') && !/Loading/.test((document.querySelector('#mbox .t5') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
    await pg.evaluate(() => { const t = document.querySelector('#mbox .t5'); t && t.scrollIntoView({ block: 'center' }); });
    await scan('end of game top 5'); await J.shot(pg, 'End of game top 5');
    if (!(await pg.evaluate(() => !!document.querySelector('#mbox .t5')))) throw new Error('no top 5 under the machine results');
    // the Share my night picture: every line of text on it against what it's drawn on
    const shareShots = await pg.evaluate(async () => {
      const C = (h) => { h = h.replace('#', ''); const v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const out = {}; const had = document.body.classList.contains('lk-em');
      for (const em of [true]) {
        document.body.classList.toggle('lk-em', em);
        const c = await window.__ln.drawShare();
        const bad = c._texts.map((x) => { const a = C(x.col), b = C(x.bg); return { t: x.t, ratio: +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(2) }; }).filter((x) => x.ratio < 4.5);
        out[em ? 'em' : 'classic'] = { png: c.toDataURL('image/png'), n: c._texts.length, bad };
      }
      document.body.classList.toggle('lk-em', had); return out;
    });
    const fs3 = await import('node:fs');
    for (const [k, v] of Object.entries(shareShots)) {
      fs3.writeFileSync(`${SHOTS}/contrast-em-${J.size}-share-${k}.png`, Buffer.from(v.png.split(',')[1], 'base64'));
      if (v.n < 8) throw new Error(`the ${k} share picture has only ${v.n} lines of text`);
      for (const b of v.bad) all.push({ where: 'share picture (' + k + ')', t: b.t, ratio: b.ratio, sel: 'canvas' });
    }
    const fs2 = await import('node:fs'); fs2.writeFileSync(OUT + '/contrast-' + J.size + '.json', JSON.stringify(all, null, 1));
    if (all.length) throw new Error(`${all.length} pieces of text under WCAG AA, first: "${all[0].t}" on ${all[0].where} (${all[0].ratio}:1, ${all[0].sel})`);
  },
  // ---- ready-up: the host can't start until everyone has coined in; the last one gets a nudge
  // ---- era display panels (v0.51): one machine per era, every notice on the right panel, readable text
  'era-panels-em': async (J) => {
    const pg = await J.player({ settings: { tutDone: true, speed: 'instant', sound: true } });
    await must(pg, '.c-play', 'the new home screen');
    const ERAS = [['em', 'bridge', '.emp'], ['ss', 'garrison', '.ssp'], ['dmd', 'citadel', '.dmdp'], ['modern', 'schooner', '.lcdp']];
    const NOTES = [['warn', { t: 'warn' }], ['danger', { t: 'danger' }], ['tilt', { t: 'tilt' }], ['turn', { t: 'turn', p: 1, name: 'You', ball: 1, sub: 'your shot' }], ['again', { t: 'again' }], ['mode', { t: 'mode', name: 'Fortress Walls', sub: 'mode started' }], ['mb', { t: 'mb', sub: '+3 cards' }], ['hurry', { t: 'hurry', from: 20, to: 8, secs: 1.2 }], ['ballover', { t: 'ballover', ball: 2, next: 'Ivy' }]];
    const all = [];
    for (const [era, key, cls] of ERAS) {
      const got = await pg.evaluate((k) => { const L = window.__ln; L.tourTest(k); if (L.S.tut) L.S.tut = null; L.render(); return L.S.cm.era || 'dmd'; }, key);
      if (got !== era) throw new Error(`${key} came up as ${got}, not ${era}`);
      await pg.waitForTimeout(1500); // the first turn notice plays out
      for (const [k, n] of NOTES) {
        const ok = await pg.evaluate((n) => window.__ln.notice(n), n);
        if (!ok) throw new Error(`${era}: the ${k} notice did not show`);
        await pg.waitForTimeout(k === 'mb' || k === 'hurry' ? 450 : 300);
        const st = await pg.evaluate((cls) => { const o = document.querySelectorAll('#fx .erafx'); const e = o[o.length - 1]; if (!e) return null; const r = e.getBoundingClientRect(); return { n: o.length, era: e.dataset.era, panel: !!e.querySelector(cls), lit: e.querySelectorAll('.on,.emp-tag.in,.lcdp-card').length, say: (e.querySelector('.sr') || {}).textContent, w: r.width, top: r.top }; }, cls);
        if (!st || st.era !== era || !st.panel) throw new Error(`${era}: the ${k} notice is not on the ${era} panel: ${JSON.stringify(st)}`);
        if (st.n !== 1) throw new Error(`${era}: ${st.n} panels showing at once`);
        if (!st.lit && era !== 'dmd') throw new Error(`${era}: the ${k} notice lit nothing`);
        for (const x of await pg.evaluate(AUDIT)) if (/erafx|emp|lcdp/.test(x.sel)) all.push({ where: era + ' ' + k, ...x });
        if (['warn', 'mb'].includes(k)) await J.shot(pg, `${era}: ${k}`);
        await pg.waitForTimeout(k === 'hurry' ? 900 : 700);
      }
      // the end-of-ball bonus count runs on the panel too (the EM ladder lamps light)
      await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; L.bonusFx({ pi: S.cur, ball: 1, bonus: 12, mult: 2, obj: [{ n: 'Left Ramp', bp: 4 }, { n: 'Spinner', bp: 2 }], ms: p.ms + 12, tilt: false }); });
      await pg.waitForTimeout(700);
      const bc = await pg.evaluate((cls) => { const e = document.querySelector('#fx .erafx.bcnt2'); return e ? { panel: !!e.querySelector(cls), ladder: e.querySelectorAll('.emp-l.on').length, tag: (e.querySelector('.emp-tag b') || {}).textContent || '', lcd: (e.querySelector('.lc-top') || {}).textContent || '' } : null; }, cls);
      if (!bc || !bc.panel) throw new Error(`${era}: the bonus count is not on the ${era} panel`);
      if (era === 'em' && !bc.ladder) throw new Error('EM: the bonus ladder lamps did not light during the count');
      for (const x of await pg.evaluate(AUDIT)) if (/erafx|emp|lcdp/.test(x.sel)) all.push({ where: era + ' bonus', ...x });
      await J.shot(pg, `${era}: bonus count`);
      await pg.waitForTimeout(3500);
      // fast forward: a bot's notices stay off the panel while skipping
      const ff = await pg.evaluate(() => { const L = window.__ln, S = L.S, c = S.cur; const b = S.players.findIndex((p) => p.bot); S.cur = b; S.skip = true; const r = L.notice({ t: 'warn' }); S.skip = false; S.cur = c; return r; });
      if (ff) throw new Error(`${era}: a notice showed during fast forward`);
    }
    // the match at the end of a machine, on the EM panel's GAME OVER window
    await pg.evaluate(() => { const L = window.__ln; L.SET.speed = 'normal'; L.tourTest('bridge'); const S = L.S; S.match = { mi: S.mi, n: 7, p: S.players.map((p, i) => ({ d: i ? 3 : 7, hit: i === 0 })) }; L.beat(); });
    await pg.waitForTimeout(4200);
    const mt = await pg.evaluate(() => { const g = document.querySelector('#gobeat .emp-go'); return g ? { s: g.dataset.s, t: g.dataset.t, on: g.classList.contains('on') } : null; });
    if (!mt || mt.s !== 'MATCH' || mt.t !== '70' || !mt.on) throw new Error('the match number is not in the EM GAME OVER window: ' + JSON.stringify(mt));
    await J.shot(pg, 'EM: match');
    const fs2 = await import('node:fs'); fs2.writeFileSync(OUT + '/contrast-era-' + J.size + '.json', JSON.stringify(all, null, 1));
    if (all.length) throw new Error(`${all.length} pieces of panel text under WCAG AA, first: "${all[0].t}" on ${all[0].where} (${all[0].ratio}:1)`);
  },
  // ---- the end-of-game screen (v0.51): Send feedback and Sign in to post work, and the menu chimes still ring after it
  'endscreen-em': async (J) => {
    const pg = await J.player({ settings: { tutDone: true, speed: 'instant', sound: true } });
    await must(pg, '.c-play', 'the new home screen');
    await pg.evaluate(() => { const L = window.__ln; L.newGame(['You'], 2); if (L.S.tut) L.S.tut = null; L.S.nm = 1; });
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await must(pg, '#modal.open #mbox [data-a=fbopen]', 'the end-of-game screen', 15000);
    await J.shot(pg, 'End of game');
    const tapAt = async (sel) => { const r = await pg.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, sel); if (!r) return false; await pg.touchscreen.tap(r[0], r[1]); return true; };
    if (!(await tapAt('#mbox [data-a=fbopen]'))) throw new Error('no Send feedback link on the end-of-game screen');
    await pg.waitForTimeout(500);
    if (!(await pg.evaluate(() => !!document.querySelector('#mbox .fbb')))) throw new Error('tapping Send feedback on the end-of-game screen did nothing');
    await J.shot(pg, 'Send feedback from the end of the game');
    await tap(pg, '#mbox [data-a=close]'); await pg.waitForTimeout(400);
    if (!(await pg.evaluate(() => !!document.querySelector('#mbox [data-a=fbopen]')))) throw new Error('closing feedback did not go back to the results');
    // sign in to post: a guest's high score invitation leads to the sign-in page
    if (await pg.evaluate(() => !!document.querySelector('#mbox .hsinv [data-a=signin]'))) {
      const nav = pg.waitForRequest((r) => /\/api\/auth\/google\/start/.test(r.url()), { timeout: 5000 }).catch(() => null);
      await tapAt('#mbox .hsinv [data-a=signin]');
      if (!(await nav)) throw new Error('tapping Sign in to post it did nothing');
      await pg.goto('http://flippergames.ca' + pg._path); await pg.waitForFunction(() => window.__ln && document.querySelector('.c-home'), null, { timeout: 15000 });
    } else {
      await tap(pg, '#mbox [data-a=home]');
    }
    // menu chimes after the end-of-game screen: even if something else wakes the audio (the opening does), the master is up
    await pg.waitForTimeout(600);
    await pg.evaluate(async () => { const c = window.__ln.audioCtx(); await c.resume(); await c.suspend(); await c.resume(); });
    await pg.evaluate(() => { const c = window.__ln.audioCtx(); window.__osc = 0; const o = c.createOscillator.bind(c); c.createOscillator = (...a) => { window.__osc++; return o(...a); }; });
    await tap(pg, '.c-play'); await pg.waitForTimeout(400);
    const a = await pg.evaluate(() => ({ osc: window.__osc, st: window.__ln.audio() }));
    if (!a.osc) throw new Error('no chime on a menu button after the end-of-game screen');
    if (!a.st || a.st.state !== 'running' || !a.st.up || a.st.gain < 0.5) throw new Error('menu chime played into a muted master: ' + JSON.stringify(a.st));
  },
  // ---- challenge results (v0.51): the board shows right away, Leaderboard opens, and your score is in the top list
  'challenge-board': async (J) => {
    const other = await J.player({ signIn: 800 + ++userN });
    const pg = await J.player({ settings: { tutDone: true, speed: 'instant' } }); // a guest, like Sam's test
    await tap(pg, '[data-h=daily]'); await must(pg, '#mbox [data-a=dailyplay]', 'the daily challenge card');
    await tap(pg, '#mbox [data-a=dailyplay]'); await pg.waitForTimeout(1500);
    await playUntil(pg, async (st) => st === 'over');
    await pg.waitForFunction(() => document.querySelector('#mbox .chres .lb li.me'), null, { timeout: 15000 }).catch(() => {});
    const res = await pg.evaluate(() => ({ board: !!document.querySelector('#mbox .chres'), me: !!document.querySelector('#mbox .chres li.me'), rank: (document.querySelector('#mbox .chrank') || {}).textContent || '' }));
    if (!res.board) throw new Error('no leaderboard on the daily results');
    if (!res.me) throw new Error('your score is not in the top 5 on the daily results');
    if (!/#\d/.test(res.rank)) throw new Error('no rank on the daily results');
    await J.shot(pg, 'Daily results with the board');
    await tap(pg, '#mbox [data-a=dailyopen]'); await pg.waitForTimeout(800);
    if (!(await pg.evaluate(() => !!document.querySelector('#mbox .chtabs')))) throw new Error('the Leaderboard button on the daily results did nothing');
    const inList = await pg.evaluate(() => !!document.querySelector('#mbox .lb li.me'));
    if (!inList) throw new Error('your score shows above but is not in the top scores list');
    await J.shot(pg, 'Leaderboard from the daily results');
    // signing in afterwards puts the guest's try on the board under the account
    const n = 850 + ++userN;
    await pg.goto(`http://flippergames.ca/api/auth/dev?u=${n}`); pg._ctx._ck = (await pg._ctx.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
    await pg.goto('http://flippergames.ca' + pg._path); await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 });
    await pg.waitForFunction(() => window.__ln.ui.daily && window.__ln.ui.daily.me, null, { timeout: 10000 }).catch(() => {});
    const mine = await pg.evaluate(() => window.__ln.ui.daily || {});
    const d2 = await other.evaluate(() => fetch('/api/daily', { credentials: 'same-origin' }).then((r) => r.json()));
    if (!mine.me || !mine.me.done) throw new Error('after signing in, the guest daily try is not on the account');
    if (!d2.top.some((r) => r.score === mine.me.score)) throw new Error('after signing in, the daily try is not on the public board');
  },
  // ---- sign-in from the daily (Sam, Dec 24: "it says sign in but there's no button"). Every sign-in note is a real button;
  // tapping it goes to Google with this page as the way back; back from Google, the guest's try is on the board under the account.
  'daily-signin': async (J) => {
    const n = acct(4);
    const pg = await J.player();
    const starts = [];
    // Google can't be reached from the checks: the real start route still runs (its redirect and kept return path are checked),
    // then the "Google page" is a stand-in and the test signs in with a made-up account and comes back the way Google would.
    await pg._ctx.route('**/api/auth/google/start*', async (route) => {
      const u = new URL(route.request().url());
      const r = await route.fetch({ url: BASE + u.pathname + u.search, maxRedirects: 0 });
      // since v0.57 the way back rides in the state Google hands back (base64url after the dot), not in the cookie
      const st = new URL(r.headers().location || 'http://x/').searchParams.get('state') || '', ret = Buffer.from((st.split('.')[1] || '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
      starts.push({ status: r.status(), google: /accounts\.google\.com/.test(r.headers().location || ''), ret });
      await route.fulfill(pg._stay ? { status: 204 } : { status: 200, contentType: 'text/html', body: '<p>Google</p>' });
    });
    const realTap = async (sel, what) => { const el = await pg.$(sel); if (!el) throw new Error(`${what}: no sign-in button (${sel})`); await el.scrollIntoViewIfNeeded(); const b = await el.boundingBox(); if (!b) throw new Error(`${what}: sign-in button not visible`); await pg.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); };
    // the sign-in notes on screens a guest sees: each one has a button that really starts sign-in
    pg._stay = true;
    const check = async (what, open, sel = '#mbox .sgnb') => {
      await open(); await pg.waitForTimeout(700); const before = starts.length; await realTap(sel, what); await pg.waitForTimeout(700);
      if (starts.length !== before + 1) throw new Error(`${what}: tapping sign-in did nothing`);
    };
    const closeAll = async () => { await pg.evaluate(() => { window.__ln.ui.modal = null; document.getElementById('modal').classList.remove('open'); }); };
    await check('daily screen', () => tap(pg, '[data-h=daily]'));
    await J.shot(pg, 'Daily screen: sign-in button for a guest');
    await check('weekly screen', () => tap(pg, '#mbox [data-a=chtab][data-v=week]'));
    await closeAll(); await check('friends', () => pg.evaluate(() => { window.__ln.ui.modal = 'friends'; window.__ln.showModal(); }));
    await closeAll(); await check('trophies', () => tap(pg, '[data-h=trophycase]'), '#mbox [data-a=trosignin]');
    await closeAll(); await check('home profile', () => tap(pg, '[data-h=cprofile]'), '[data-h=signin]');
    await pg.goto('http://flippergames.ca' + pg._path); await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 }); await pg.waitForTimeout(600);
    if (starts.some((x) => !x.google || x.status !== 302 || x.ret !== pg._path)) throw new Error('sign-in start did not go to Google with the way back: ' + JSON.stringify(starts));
    // a guest plays today's daily; the results say it counted on this phone, with a sign-in button under the board
    pg._stay = false;
    await tap(pg, '[data-h=daily]'); await must(pg, '#mbox [data-a=dailyplay]', 'the daily challenge card');
    await tap(pg, '#mbox [data-a=dailyplay]'); await pg.waitForTimeout(1500);
    await playUntil(pg, async (st) => st === 'over');
    await must(pg, '#mbox .dres.ok', 'the "your score counted" line on the daily results', 15000);
    await pg.waitForFunction(() => document.querySelector('#mbox .chres .lb li.me'), null, { timeout: 15000 }).catch(() => {});
    const myScore = await pg.evaluate(() => window.__ln.S.players[0].ms);
    await J.shot(pg, 'Daily results: sign in to post');
    await realTap('#mbox .chres .sgnb', 'daily results');
    await pg.waitForFunction(() => /Google/.test(document.body.textContent) && !window.__ln, null, { timeout: 8000 }).catch(() => { throw new Error('the sign-in button on the daily results did not leave for Google'); });
    const back = starts[starts.length - 1].ret;
    await pg.goto(`http://flippergames.ca/api/auth/dev?u=${n}`); pg._ctx._ck = (await pg._ctx.cookies()).map((c) => `${c.name}=${c.value}`).join('; ');
    await pg.goto('http://flippergames.ca' + back + '?signin=ok');
    await pg.waitForFunction(() => window.__ln && window.__ln.ui.modal === 'daily' && window.__ln.ui.daily && window.__ln.ui.daily.me, null, { timeout: 15000 }).catch(() => { throw new Error('back from sign-in, the daily screen did not reopen with your try'); });
    await pg.waitForTimeout(800);
    const row = await pg.evaluate(() => { const li = document.querySelector('#mbox .lb li.me'); return li ? li.textContent : ''; });
    if (!row.includes('Tester' + n) || /not signed in/.test(row)) throw new Error('after signing in, the daily try is not on the board under the account: ' + row);
    const pub = await pg.evaluate(() => fetch('/api/daily').then((r) => r.json()));
    if (!pub.top.some((r) => r.name === 'Tester' + n && r.score === myScore)) throw new Error('the public daily board does not have the guest try under the account');
    await J.shot(pg, 'Back from sign-in: on the board');
  },
  // ---- a signed-in daily with the real speed and a trip to the menu and a reload part way: the server's replay matches the phone
  'daily-posted': async (J) => {
    const n = acct(4);
    const pg = await J.player({ signIn: n, settings: { tutDone: true, speed: 'normal' } });
    const fin = [];
    pg.on('response', async (r) => { if (/\/api\/daily\/finish/.test(r.url())) { try { fin.push(await r.json()); } catch {} } });
    await tap(pg, '[data-h=daily]'); await must(pg, '#mbox [data-a=dailyplay]', 'the daily challenge card');
    await tap(pg, '#mbox [data-a=dailyplay]'); await pg.waitForTimeout(1500);
    // play some, tapping the skip button and the recap card when they show, then leave to the menu and reload the page
    await playUntil(pg, async () => (await pg.evaluate(() => { document.querySelector('#skipBtn:not([hidden])')?.click(); document.getElementById('recapc')?.click(); return window.__ln.S.players[0].taken >= 1; })), { limit: 3000 });
    await pg.evaluate(() => window.__ln.act && document.querySelector('#mbox [data-a=close]')?.click());
    await pg.evaluate(() => { const L = window.__ln; L.ui.modal = 'menu'; L.render(); }); await pg.waitForTimeout(300);
    await pg.evaluate(() => { const b = document.querySelector('#mbox [data-a=home]'); if (b) b.click(); else { window.__ln.ui.modal = null; } });
    await pg.waitForTimeout(800); await pg.reload(); await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 }); await pg.waitForTimeout(1200);
    await tap(pg, '[data-h=daily]'); await must(pg, '#mbox [data-a=dailyresume]', 'Finish your official try, after leaving part way', 10000);
    await J.shot(pg, 'Daily: finish your official try');
    await tap(pg, '#mbox [data-a=dailyresume]'); await pg.waitForTimeout(800);
    await playUntil(pg, async (st) => { await pg.evaluate(() => document.querySelector('#skipBtn:not([hidden])')?.click()); return st === 'over'; }, { limit: 6000 });
    await must(pg, '#mbox .dres.ok', 'Posted to today\u2019s board', 20000);
    const mine = await pg.evaluate(() => window.__ln.S.players[0].ms);
    const ok = fin.find((j) => j.official);
    if (!ok) throw new Error('the daily was not accepted: ' + JSON.stringify(fin).slice(0, 200));
    if (ok.score !== mine) throw new Error(`the server's replay (${ok.score}) doesn't match the phone's score (${mine})`);
    const pub = await pg.evaluate(() => fetch('/api/daily').then((r) => r.json()));
    if (!pub.top.some((r) => r.name === 'Tester' + n && r.score === mine)) throw new Error('the signed-in daily is not on the board');
    await J.shot(pg, 'Daily posted');
  },
  // ---- live build (no City Tour yet): friends with tour progress keep playing it; new players see Coming soon
  'tour-live-em': async (J) => {
    const fresh = await J.player();
    await must(fresh, '.c-play', 'the new home screen');
    const f = await fresh.evaluate(() => ({ soon: !!document.querySelector('.c-tile.c-soon'), card: !!document.querySelector('.c-tile[data-h=tour]') }));
    if (!f.soon || f.card) throw new Error('a new player on the live build does not see City Tour coming soon: ' + JSON.stringify(f));
    await J.shot(fresh, 'No tour progress: coming soon');
    const pg = await J.player();
    await pg.evaluate(() => { localStorage.setItem('ln_tour', JSON.stringify({ v: 1, fmt: 2, ts: Date.now(), start: Date.now(), at: 'hfx', unlocked: ['hfx'], anim: null, done: 0, introSeen: 1, c: { hfx: { night: 0, pts: {}, sc: {}, log: [], qual: null, tries: 1, won: 0 } } })); });
    await pg.reload(); await pg.waitForFunction(() => window.__ln && document.querySelector('.c-play'), null, { timeout: 15000 }); await pg.waitForTimeout(600);
    if (!(await tap(pg, '.c-tile[data-h=tour]'))) throw new Error('a player with tour progress has no City Tour card on the live build');
    await pg.waitForTimeout(1500);
    const h = await pg.evaluate(() => window.__ln.ui.home);
    if (!/^tour/.test(h || '')) throw new Error('the City Tour card did not open the tour (home: ' + h + ')');
    await J.shot(pg, 'Tour progress: the tour opens');
  },
  'ready-up-em': async (J) => {
    const n = 400 + ++userN * 2, a = await J.player({ signIn: n, beta: true }), b = await J.player({ signIn: n + 1, beta: true });
    await tap(a, '.c-play'); await must(a, '.c-coinbar', 'the Tonight card');
    await tap(a, '[data-h=cmore]'); await a.waitForTimeout(200);
    await tap(a, '[data-cn="3"]'); await a.waitForTimeout(200); // a 3 machine night, so the host can change it to 1 below
    await J.shot(a, 'Tonight: more options');
    await tap(a, '[data-h=cgo]');
    await a.waitForFunction(() => window.__ln.NET.code && window.__ln.NET.rdy, null, { timeout: 10000 });
    const code = await a.evaluate(() => window.__ln.NET.code);
    await b.evaluate((c) => { location.href = '/league-night-beta/?join=' + c; }, code);
    await b.waitForFunction(() => window.__ln && (window.__ln.NET.lobby || []).length >= 2 && window.__ln.NET.rdy, null, { timeout: 20000 });
    await a.waitForFunction(() => (window.__ln.NET.lobby || []).length >= 2, null, { timeout: 10000 });
    await must(a, '.c-cstat', 'coin status on the lobby rows');
    await J.shot(a, 'Host lobby: nobody coined in');
    if (await a.evaluate(() => !!document.querySelector('[data-h=netstart]'))) throw new Error('the host can press start before anyone coined in');
    await tap(a, '[data-h=crdy]'); await a.waitForTimeout(600);
    await a.waitForFunction(() => /WAITING/.test(document.querySelector('.c-coinbtn')?.textContent || ''), null, { timeout: 6000 });
    await J.shot(a, 'Host coined in: waiting on the guest');
    await b.waitForFunction(() => /WAITING FOR YOU/.test(document.querySelector('.c-ribbon')?.textContent || ''), null, { timeout: 6000 });
    await J.shot(b, 'Guest: waiting for you');
    // the nudge (3 s on the test server)
    await b.waitForFunction(() => window.__ln.NET.nudge === window.__ln.NET.myId && /WAITING ON YOU/.test(document.querySelector('.c-ribbon')?.textContent || ''), null, { timeout: 9000 });
    await J.shot(b, 'Guest nudged');
    await tap(b, '[data-h=crdy]');
    await a.waitForFunction(() => /PRESS START/.test(document.querySelector('.c-coinbtn')?.textContent || ''), null, { timeout: 6000 });
    await J.shot(a, 'Everyone in: press start');
    await J.shot(b, 'Guest: you\u2019re in');
    // changing the lineup keeps the coins in, with a few seconds to press coin return
    await tap(a, '[data-clnm="1"]');
    await b.waitForFunction(() => window.__ln.NET.lu && window.__ln.NET.lu.nm === 1 && /LINEUP CHANGED/.test(document.querySelector('.c-ribbon')?.textContent || ''), null, { timeout: 6000 });
    if (!(await b.evaluate(() => window.__ln.NET.lobby.every((p) => p.rd)))) throw new Error('the coins came out on a lineup change');
    if (await a.evaluate(() => !!document.querySelector('[data-h=netstart]'))) throw new Error('press start showed during the coin-return window');
    await J.shot(b, 'Guest: lineup changed, coin return window');
    await J.shot(a, 'Host: giving everyone a moment');
    await a.waitForFunction(() => !!document.querySelector('[data-h=netstart]'), null, { timeout: 6000 });
    await tap(a, '[data-h=netstart]');
    for (const p of [a, b]) await p.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 15000 });
    const nm = await a.evaluate(() => (window.__ln.S.mnames || []).length || window.__ln.S.nm);
    if (nm !== 1) throw new Error(`the night has ${nm} machines, not the host's 1`);
    await J.shot(a, 'Started');
  },
  // ---- reconnects (each breaks a phone's line on purpose; the test server's idle limit is 6 s)
  'reconnect-deathsave': async (J) => {
    const [a, b] = await onlinePair(J); await startOnline(a, b);
    const me = await whoseTurn(a, b);
    await settle(me, () => window.__ln.S.takes > 0 ? (window.__ln.act('takeDeck'), true) : false);
    await me.evaluate(() => window.__ln.NET.room.cmd({ t: 'rig', top: ['LO'], warn: 2 })); await me.waitForTimeout(600);
    await me.evaluate(() => window.__ln.act('flip'));
    await me.waitForFunction(() => window.__ln.S.lzAsk, null, { timeout: 10000 }).catch(() => { throw new Error('the Death Save question never came up'); });
    await me.reload(); await me.waitForTimeout(7000); // away longer than the idle limit
    await must(me, '[data-h=netrejoin]', 'the rejoin button after reloading', 15000);
    await tap(me, '[data-h=netrejoin]');
    await me.waitForFunction(() => window.__ln?.S.lzAsk && window.__ln.NET.code, null, { timeout: 20000 }).catch(() => { throw new Error('the Death Save question was gone after coming back (a bot answered it?)'); });
    await me.waitForTimeout(1500);
    if (await me.evaluate(() => { const L = window.__ln, p = L.S.players.find((x) => x.pid === L.NET.myId); return !p || p.idle || p.bot; })) throw new Error('came back on my own turn and a bot took the ball');
    await J.shot(me, 'Death Save question after coming back');
    await me.evaluate(() => window.__ln.act('lzuse'));
    await me.waitForFunction(() => !window.__ln.S.lzAsk && !window.__ln.NET.pending, null, { timeout: 10000 }).catch(() => { throw new Error('the Death Save tap was not taken after coming back'); });
  },
  'reconnect-frozen': async (J) => {
    const [a, b] = await onlinePair(J); await startOnline(a, b);
    const n0 = links(b).length; freeze(b);
    for (let t = 0; links(b).length === n0; t += 500) { if (t > 40000) throw new Error('a frozen connection went unnoticed for 40 s'); await b.waitForTimeout(500); }
    await b.waitForFunction(() => window.__ln.NET.connected === true, null, { timeout: 25000 }).catch(() => { throw new Error('the phone never reconnected after a frozen connection'); });
    await J.shot(b, 'Back after a frozen connection');
    thaw(b); await b.waitForTimeout(2500);
    if (openLinks(b) !== 1) throw new Error(`after reconnecting the phone holds ${openLinks(b)} connections`);
    if (await b.evaluate(() => !!document.getElementById('netpill'))) throw new Error('the reconnecting sign stayed up after reconnecting');
  },
  'reconnect-lobby': async (J) => {
    const [a, b] = await onlinePair(J);
    cut(b); await b.waitForTimeout(200); cut(a);
    for (const p of [b, a]) await p.waitForFunction(() => window.__ln.NET.connected === true, null, { timeout: 20000 }).catch(() => { throw new Error('a phone did not reconnect to the lobby'); });
    await a.waitForFunction(() => (window.__ln.NET.lobby || []).length >= 2, null, { timeout: 10000 }).catch(() => { throw new Error('the guest dropped out of the lobby after both phones lost their connection'); });
    await startOnline(a, b);
    if (!(await inGame(b))) throw new Error('the guest is watching instead of playing');
  },
  'reconnect-start-blip': async (J) => {
    const [a, b] = await onlinePair(J); await readyBoth(a, b);
    cut(b); await tap(a, '[data-h=netstart]');
    await b.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 20000 });
    if (!(await inGame(b))) throw new Error('a phone that lost its connection as Start was tapped was left out of the game');
  },
  'reconnect-slow-signin': async (J) => {
    const [a, b, code] = await onlinePair(J); await startOnline(a, b);
    await b.route('**/api/me', async (r) => { await new Promise((res) => setTimeout(res, 2500)); r.continue(); });
    await b.goto('http://flippergames.ca/league-night/?join=' + code);
    await b.waitForFunction(() => window.__ln?.S.phase === 'play', null, { timeout: 25000 });
    await b.waitForTimeout(3000);
    if (!(await b.evaluate(() => /^u\d+$/.test(window.__ln.NET.myId)) && (await inGame(b)))) throw new Error('after a slow sign-in check the phone lost its seat');
  },
  'slow-lobby': async (J) => {
    const pg = await J.player({ signIn: 40 + ++userN });
    pg.on('dialog', (d) => d.accept());
    await startNight(pg, { who: 'online', play: false });
    if (!(await tap(pg, '[data-cslow="4"]'))) throw new Error('no take-your-time option on Tonight');
    await pg.waitForTimeout(300);
    await J.shot(pg, 'Take-your-time option');
    await tap(pg, '[data-h=cgo]');
    await pg.waitForFunction(() => window.__ln.NET.slow, null, { timeout: 10000 });
    await J.shot(pg, 'Take-your-time lobby');
    if (!(await tap(pg, '[data-h=lobclose]'))) throw new Error('no Close this lobby button in a take-your-time lobby');
    await pg.waitForFunction(() => !window.__ln.NET.mode, null, { timeout: 10000 });
    const list = await pg.evaluate(() => fetch('/api/slow', { credentials: 'same-origin' }).then((r) => r.json()));
    if ((list.games || []).some((g) => g.phase === 'lobby')) throw new Error('the closed lobby is still in Your games');
    await J.shot(pg, 'Lobby closed');
  },
  friends: async (J) => {
    const a = await J.player({ signIn: 50 + ++userN }), b = await J.player({ signIn: 50 + ++userN });
    const link = await a.evaluate(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => '/league-night/?friend=' + j.code + '&k=' + j.linkK));
    await b.goto('http://flippergames.ca' + link); await b.waitForTimeout(3500);
    const fr = await b.evaluate(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.friends.length));
    if (fr !== 1) throw new Error('opening a friend link did not add the friend');
    await J.shot(b, 'Friends after a friend link');
  },
  // ---- trophies: the trophy case, pinning 3 to the profile card, a friend's view and compare, the share picture
  trophies: async (J) => {
    const n = acct(3); // test accounts are 4 digits; both phone sizes start in the same second
    const a = await J.player({ signIn: n }), b = await J.player({ signIn: n + 1 });
    const post = (pg, path, body) => pg.evaluate(([u, x]) => fetch(u, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) }).then((r) => r.json()), [path, body]);
    // a plays every free play machine (one over a million) and has a jackpot and a wizard on record
    for (const m of ['Haunted Lighthouse II', 'Kraken Cruise II', 'Disco Inferno II', 'Space Cowboy II']) await post(a, '/api/results', { dev: 'ptro' + (n % 1000), r: { kind: 'machine', mode: 'solo', machine: m, score: m.startsWith('Disco') ? 140 : 30, place: 1, players: 1 } });
    await post(a, '/api/collect', { keys: ['jp', 'wz:Kraken Cruise'] });
    await post(b, '/api/results', { dev: 'ptrb' + (n % 1000), r: { kind: 'machine', mode: 'solo', machine: 'Kraken Cruise II', score: 45, place: 1, players: 1 } });
    // friends by friend link
    const link = await a.evaluate(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => '/league-night/?friend=' + j.code + '&k=' + j.linkK));
    await b.goto('http://flippergames.ca' + link); await b.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 });
    await b.waitForFunction(() => fetch('/api/social', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.friends.length === 1), null, { timeout: 15000, polling: 1000 }).catch(() => { throw new Error('the friend link did not add the friend'); });
    await b.reload(); await b.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 }); await b.waitForTimeout(1500);
    // the Trophies tile on the home screen opens the trophy case
    await a.reload(); await a.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 }); await a.waitForTimeout(1500);
    await tap(a, '[data-h=trophycase]'); await must(a, '#mbox .tro-card', 'the trophy case');
    await must(a, '#mbox [data-a=tropick][data-k=allm]', 'a Pin button on Full Lineup');
    await a.waitForTimeout(700); await J.shot(a, 'Trophy case');
    for (const k of ['allm', 'million', 'jackpot']) { await tap(a, `#mbox [data-a=tropick][data-k=${k}]`); await a.waitForTimeout(350); }
    if (await a.$$eval('#mbox .tro-card .tro-slot:not(.empty)', (l) => l.length) !== 3) throw new Error('the profile card does not show 3 pinned trophies');
    await a.waitForTimeout(800);
    const pins = await a.evaluate(() => fetch('/api/trophies', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => j.pins.map((p) => p.k)));
    if (pins.length !== 3) throw new Error('pinning 3 trophies did not save: ' + JSON.stringify(pins));
    await a.waitForTimeout(700); await J.shot(a, 'Three trophies pinned');
    // the collectibles are a button inside the case, and the Collection screen leads back
    await tap(a, '#mbox [data-a=trocol]'); await must(a, '#mbox .colg', 'the collectibles from the trophy case');
    await tap(a, '#mbox [data-a=trophies]'); await must(a, '#mbox .tro-card', 'back to the trophy case');
    // the friend sees the pinned card on a's profile, then compares
    for (let i = 0; i < 6 && !(await b.$('#mbox [data-a=prof]')); i++) { await tap(b, '#mbox [data-a=close]'); await b.waitForTimeout(i ? 1500 : 300); await tap(b, '[data-h=friends]'); await b.waitForTimeout(1000); } // the friends list loads after the home screen
    await must(b, '#mbox [data-a=prof]', 'the friend in the friends list');
    await tap(b, '#mbox [data-a=prof]'); await must(b, '#mbox .tro-card', 'the profile card');
    await b.waitForFunction(() => document.querySelectorAll('#mbox .tro-card .tro-slot:not(.empty)').length === 3, null, { timeout: 8000 }).catch(() => { throw new Error('a friend does not see the 3 pinned trophies'); });
    await b.waitForTimeout(700); await J.shot(b, 'A friend\u2019s profile card');
    await tap(b, '#mbox [data-a=trovs]'); await must(b, '#mbox .tro-vs', 'friend compare');
    await must(b, '#mbox .tro-vm td.win', 'who\u2019s ahead on a machine');
    await b.waitForTimeout(700); await J.shot(b, 'Friend compare');
    // the share picture
    const dim = await a.evaluate(async () => { const c = await window.__lnTro.draw(); const img = document.createElement('img'); img.id = 'troshot'; img.src = c.toDataURL('image/png');
      img.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;background:#000;z-index:99999'; document.body.appendChild(img); await img.decode(); return [c.width, c.height]; });
    if (dim[0] !== 1080 || dim[1] !== 1350) throw new Error('the share picture is ' + dim.join('x'));
    await J.shot(a, 'Trophy share picture');
    // a guest gets a friendly sign-in note
    const g = await J.player();
    await tap(g, '[data-h=trophycase]'); await must(g, '#mbox .tro-guest [data-a=trosignin]', 'Sign in to collect trophies');
    await must(g, '#mbox [data-a=trocol]', 'Collectibles for a guest');
    await g.waitForTimeout(700); await J.shot(g, 'Trophies for a guest');
  },
  // ---- machine select: top 5 and your best on the machine's panel without a tap; History opens your scores
  'replay-posts': async (J) => {
    // LN-101 (Bekka's missing high scores): Quick Play on the same machine twice in a row is two games. Both scores are
    // posted, and the second game's end screen shows the new best on the board (before, the replay was taken for the
    // last game and never posted)
    const n = acct(3);
    const pg = await J.player({ signIn: n, settings: { tutDone: true, speed: 'instant' } });
    const posts = [];
    pg.on('request', (r) => { if (r.method() !== 'POST' || !r.url().endsWith('/api/results')) return; try { const b = JSON.parse(r.postData() || '{}'); if (b.r && b.r.kind === 'machine') posts.push(b.r); } catch (e) {} });
    const game = async (k) => {
      await pg.evaluate(() => { const L = window.__ln; L.ui.modal = null; L.showModal(); L.ui.tn = { n: 1, slots: [], who: 'quick', bots: 1, coin: 1, q: 'cowboy2' }; L.tonightStart(true); });
      await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 }).catch(() => { throw new Error(`Quick Play game ${k} did not start`); });
      await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
      for (let i = 0; i < 60 && !(await pg.evaluate(() => { document.querySelector('#mbox [data-a=inilater]')?.click(); return !!document.querySelector('#modal.open #mbox [data-a=again]'); })); i++) await pg.waitForTimeout(250);
      await must(pg, '#modal.open #mbox [data-a=again]', `the end screen of game ${k}`, 2000);
      return pg.evaluate(() => { const S = window.__ln.S; return { m: (S.mnames || [])[0] || S.cm.name, seed: S.mseed, me: S.players.find((p) => !p.bot).ms }; });
    };
    const g1 = await game(1); await pg.waitForTimeout(600);
    const g2 = await game(2);
    if (g1.m !== g2.m) throw new Error('both games should be on the same machine: ' + JSON.stringify([g1, g2]));
    for (let i = 0; i < 30 && posts.length < 2; i++) await pg.waitForTimeout(200);
    await pg.waitForTimeout(500); // a third post would be a double count
    if (posts.length !== 2 || posts[0].score !== g1.me || posts[1].score !== g2.me) throw new Error('playing the same machine twice should post both scores: ' + JSON.stringify({ posts, g1, g2 }));
    const best = Math.max(g1.me, g2.me);
    const t5 = await pg.waitForFunction((b) => { const L = window.__ln, T = L.ui.t5 || {}; const v = Object.entries(T).find(([k]) => k.endsWith('|' + L.S.mseed + '|0')); const mine = v && v[1] && v[1].mine; return mine && mine.n === 2 && mine.best === b ? mine.best : false; }, best, { timeout: 10000 }).then((h) => h.jsonValue()).catch(() => null);
    if (t5 !== best) throw new Error(`the end screen's board should have both games and your best (${best}) after the second game`);
    await J.shot(pg, 'Quick Play replay: the second game posted and on the board');
  },
  'machine-top5': async (J) => {
    const n = acct(3); // test accounts are 4 digits; both phone sizes start in the same second
    const o = await J.player({ signIn: n }), pg = await J.player({ signIn: n + 1 });
    const post = (p, sc) => p.evaluate((x) => fetch('/api/results', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dev: 'pmt5', r: { kind: 'machine', mode: 'solo', machine: 'Space Cowboy II', score: x, place: 1, players: 1 } }) }), sc);
    await post(o, 61); await post(pg, 47);
    await pg.evaluate(() => localStorage.setItem('ln_hist', JSON.stringify({ 'Space Cowboy II': [{ s: 47, pl: 1, n: 1, m: 'solo', t: Date.now() }] })));
    await pg.reload(); await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 }); await pg.waitForTimeout(800);
    // v0.60: the tile shows the grand champion and your place; the pop-up card flips to the top 5 (all time, this week, friends)
    await tap(pg, '[data-h=cmachines]'); await must(pg, '[data-cmach=cowboy2]', 'Space Cowboy on the Machines screen');
    await pg.waitForFunction(() => /\d(st|nd|rd|th)/.test(document.querySelector('[data-cmach=cowboy2] .mrk')?.textContent || '') && /GC/.test(document.querySelector('[data-cmach=cowboy2] .mgc:not(.none)')?.textContent || ''), null, { timeout: 8000 }).catch(() => { throw new Error('the tile does not show GC and your place in the top 5'); });
    await tap(pg, '[data-cmach=cowboy2]'); await must(pg, '.fpop .fly.on[data-fk=cowboy2]', 'the machine pop-up');
    await tap(pg, '.fpop .fly.on .fa'); await must(pg, '.fpop .fly.on.flipped .fback .fbt', 'the high scores on the back of the card');
    const rows = (sel) => pg.waitForFunction((q) => document.querySelectorAll(q).length >= 2, sel, { timeout: 8000 }).then(() => true).catch(() => false);
    if (!(await rows('.fpop .fly.on .fbl li:not(.ph):not(.fbn)'))) throw new Error('the back of the card does not show the top 5 rows');
    const back = await pg.evaluate(() => ({ gc: document.querySelector('.fpop .fly.on .fbl li.gc')?.textContent || '', me: document.querySelector('.fpop .fly.on .fbl li.me')?.textContent || '', best: document.querySelector('.fpop .fly.on .fbm span')?.textContent || '' }));
    if (!/YOU/.test(back.me) || !/\d/.test(back.best) || !/\d(st|nd|rd|th)/.test(back.best)) throw new Error('your row or Your best is wrong on the back: ' + JSON.stringify(back));
    await J.shot(pg, 'Machine pop-up: high scores');
    await tap(pg, '.fpop .fly.on [data-v=week]'); if (!(await rows('.fpop .fly.on .fbl li:not(.ph):not(.fbn)'))) throw new Error('This week has no rows');
    await tap(pg, '.fpop .fly.on [data-v=friends]'); await pg.waitForFunction(() => /YOU/.test(document.querySelector('.fpop .fly.on .fbl')?.textContent || ''), null, { timeout: 5000 }).catch(() => { throw new Error('Friends does not include you'); });
    await J.shot(pg, 'Machine pop-up: friends');
    await tap(pg, '.fpop .fly.on .fbfull'); await must(pg, '#mbox .hsd, #mbox [data-a=mbtab]', 'Full board opens the high score board');
    await tap(pg, '#mbox [data-a=close]'); await pg.waitForTimeout(300);
    await tap(pg, '.fpop .fly.on .fback .fbl'); await pg.waitForFunction(() => !document.querySelector('.fpop .fly.flipped'), null, { timeout: 3000 }).catch(() => { throw new Error('BACK does not flip the card back'); });
    // a guest: the board, and a note instead of friends
    const g = await J.player();
    await tap(g, '[data-h=cmachines]'); await tap(g, '[data-cmach=cowboy2]'); await tap(g, '.fpop .fly.on .fa'); await must(g, '.fpop .fly.on .fbm', 'Your best for a guest');
    await g.waitForFunction(() => document.querySelectorAll('.fpop .fly.on .fbl li:not(.ph):not(.fbn)').length >= 2, null, { timeout: 8000 }).catch(() => { throw new Error('a guest does not see the top 5'); });
    await tap(g, '.fpop .fly.on [data-v=friends]'); await must(g, '.fpop .fly.on .fbl .fbn', 'the sign-in note on Friends');
    await J.shot(g, 'Machine pop-up for a guest');
  },
  // ---- Open Doors (v0.55): before, during and after a Thursday night, with the test server's clock set by an ln_now
  // cookie (only read when CHECKS=1). Two players post tries, the board updates, the try limit holds, the board locks
  // at 10, the winner's prize ticket is in their trophy case; a guest watches with a Sign in button; the admin overrides a pick.
  'open-doors': async (J) => {
    const k = 2 + (Math.floor(Date.now() / 60000) % 300) * 2 + (J.size === 'large' ? 1 : 0); // each size gets its own Thursday
    const D = new Date(Date.UTC(2027, 0, 7 + 7 * k)).toISOString().slice(0, 10);
    const n = acct(4);
    const setNow = async (pg, ms) => { await pg._ctx.addCookies([{ name: 'ln_now', value: String(Math.round(ms)), domain: 'flippergames.ca', path: '/' }]); };
    const reload = async (pg) => { await pg.reload(); await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 }); await pg.waitForTimeout(1500); };
    const api = (pg, path, body) => pg.evaluate(([p, b]) => fetch(p, b ? { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : { credentials: 'same-origin' }).then((r) => r.json()), [path, body || null]);
    const ad = await J.player({ signIn: 1 }); // the admin (account 1) first
    const a = await J.player({ signIn: n }), b = await J.player({ signIn: n + 1 }), g = await J.player();
    // the night's times, from the server (Thursday 8 am Atlantic is before the doors open)
    await setNow(a, Date.parse(D + 'T12:00:00Z'));
    const N = (await api(a, '/api/od?slug=flippins')).night;
    if (!N || N.date !== D || N.state !== 'before') throw new Error('Open Doors on ' + D + ' is not coming up: ' + JSON.stringify(N));
    // ---- before: the home card, the countdown and this week's 3 machines with Practise
    await reload(a);
    await must(a, '.od-home[data-h=odopen]', 'the Open Doors tonight card on the home screen');
    await J.shot(a, 'Home: Open Doors tonight');
    await tap(a, '.od-home'); await must(a, '#mbox .od-card .od-cd', 'the countdown');
    if ((await a.$$('#mbox [data-a=odprac]')).length !== 3) throw new Error('this week\u2019s 3 machines with Practise are missing');
    await must(a, '#mbox [data-a=odjoin]', 'Join the league for a signed-in player who isn\u2019t a member');
    await a.waitForTimeout(400); await J.shot(a, 'Open Doors before the night');
    await tap(a, '#mbox [data-a=odprac]'); await a.waitForTimeout(500);
    if ((await a.evaluate(() => window.__ln.ui.home)) !== 'tonight') throw new Error('Practise does not open the machine on Tonight');
    // b joins the league (with the league's join key, as the poster QR does) to get the member star
    const lg = (await api(ad, '/api/admin/leagues')).leagues.find((l) => l.slug === 'flippins');
    const jn = await api(b, '/api/league/join', { slug: 'flippins', k: lg.jkey });
    if (!jn.ok) throw new Error('joining the league failed: ' + JSON.stringify(jn));
    // ---- during: a plays try 1 on the first machine from the Leagues screen
    const live = N.start + 10 * 60e3;
    for (const p of [a, b, g, ad]) await setNow(p, live);
    await reload(a);
    await tap(a, '[data-h=leagues]'); await must(a, '#mbox [data-a=odopen]', 'Open Doors on the Leagues screen');
    await tap(a, '#mbox [data-a=odopen]'); await must(a, '#mbox .od-card.live', 'Open Doors live');
    await must(a, '#mbox [data-a=odplay][data-slot="0"]', 'Play try 1');
    await a.waitForTimeout(300); await J.shot(a, 'Open Doors live: your tries');
    const fin = [];
    a.on('response', async (r) => { if (/\/api\/od\/finish/.test(r.url())) { try { fin.push(await r.json()); } catch {} } });
    await tap(a, '#mbox [data-a=odplay][data-slot="0"]'); await must(a, '#mbox [data-a=odgo]', 'Start try 1 now');
    await tap(a, '#mbox [data-a=odgo]');
    await a.waitForFunction(() => window.__ln.S.daily && window.__ln.S.daily.kind === 'od' && window.__ln.S.phase === 'play', null, { timeout: 8000 }).catch(() => { throw new Error('the try did not start'); });
    await playUntil(a, async (st) => { await a.evaluate(() => { document.querySelector('#skipBtn:not([hidden])')?.click(); document.getElementById('recapc')?.click(); }); return st === 'over'; }, { limit: 6000 });
    await must(a, '#mbox .dres.ok', 'Posted to tonight\u2019s board', 20000);
    const aScore = await a.evaluate(() => window.__ln.S.players[0].ms);
    const okA = fin.find((j) => j.official);
    if (!okA || okA.score !== aScore) throw new Error(`the server's replay doesn't match the phone's score: ${JSON.stringify(fin).slice(0, 200)} vs ${aScore}`);
    await a.waitForTimeout(500); await J.shot(a, 'A try posted');
    await tap(a, '#mbox [data-a=odback]'); await must(a, '#mbox .od-m .od-tries', 'back on the board');
    await a.waitForFunction(() => /1\/2 left/.test(document.querySelector('#mbox .od-m .od-tries')?.textContent || ''), null, { timeout: 8000 }).catch(() => { throw new Error('the first machine does not show 1/2 tries left'); });
    // b: try 1 started and left part way (it still counts as used), try 2 played for real, then a third is refused
    const t1 = await api(b, '/api/od/start', { slug: 'flippins', slot: 0 });
    const t1a = await api(a, '/api/od?slug=flippins');
    if (!t1.ok || t1.try !== 1) throw new Error('b could not start try 1: ' + JSON.stringify(t1));
    await reload(b);
    await tap(b, '[data-h=leagues]'); await tap(b, '#mbox [data-a=odopen]'); await must(b, '#mbox [data-a=odplay][data-slot="0"]', 'b: Play try 2');
    await tap(b, '#mbox [data-a=odplay][data-slot="0"]'); await tap(b, '#mbox [data-a=odgo]');
    await b.waitForFunction(() => window.__ln.S.daily && window.__ln.S.daily.kind === 'od' && window.__ln.S.daily.t === 2, null, { timeout: 8000 }).catch(() => { throw new Error('b\u2019s try 2 did not start'); });
    await playUntil(b, async (st) => { await b.evaluate(() => { document.querySelector('#skipBtn:not([hidden])')?.click(); document.getElementById('recapc')?.click(); }); return st === 'over'; }, { limit: 6000 });
    await must(b, '#mbox .dres.ok', 'b: posted', 20000);
    const bScore = await b.evaluate(() => window.__ln.S.players[0].ms);
    const t3 = await api(b, '/api/od/start', { slug: 'flippins', slot: 0 });
    if (t3.ok || !/both tries/.test(t3.error || '')) throw new Error('a third try was not refused: ' + JSON.stringify(t3));
    await tap(b, '#mbox [data-a=odback]'); await must(b, '#mbox .od-done', 'Both tries used');
    // the board updates for everyone: a and b on the first machine, b with the member star
    await must(b, '#mbox .od-m ol.od-top li:nth-child(2)', 'two players on the first machine\u2019s board');
    await must(b, '#mbox .od-mb', 'the member star on the board');
    await b.waitForTimeout(400); await J.shot(b, 'Live board');
    if (!t1a.board) throw new Error('no board while live');
    // a guest watches and gets a Sign in button
    await reload(g);
    await tap(g, '[data-h=leagues]'); await tap(g, '#mbox [data-a=odopen]');
    await must(g, '#mbox .od-who [data-a=signin]', 'Sign in to play for a guest');
    await must(g, '#mbox ol.od-tot li', 'the standings for a guest');
    if (await g.$('#mbox [data-a=odplay]')) throw new Error('a guest sees Play buttons');
    await g.waitForTimeout(400); await J.shot(g, 'Guest watching the board');
    // ---- admin: this week's machines with override selects; pick another machine for machine 3 (nobody has played it)
    await ad.goto('http://flippergames.ca/admin'); await must(ad, '#od select[data-odpick][data-date="' + D + '"][data-slot="2"]', 'Open Doors on the admin page', 10000);
    const was = (await api(ad, '/api/od?slug=flippins')).machines[2].key;
    const pick = await ad.evaluate(([d, w]) => { const s = document.querySelector(`#od select[data-odpick][data-date="${d}"][data-slot="2"]`); const o = [...s.options].find((x) => x.value && x.value !== w); s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); return o.value; }, [D, was]);
    await ad.waitForTimeout(1200);
    const now2 = (await api(ad, '/api/od?slug=flippins')).machines[2];
    if (now2.key !== pick || now2.auto) throw new Error('the admin\u2019s pick did not stick: ' + JSON.stringify(now2));
    await ad.evaluate(() => { const h = document.getElementById('od').previousElementSibling; (h.previousElementSibling || h).scrollIntoView(); }); await ad.waitForTimeout(300);
    await J.shot(ad, 'Admin: Open Doors');
    // ---- 10 pm: closed to new tries; the board is final once no tries are still going (b's try 1 was left part way, so 10:30)
    for (const p of [a, b]) await setNow(p, N.end + 60e3);
    const late = await api(a, '/api/od/start', { slug: 'flippins', slot: 1 });
    if (late.ok || !/closed/.test(late.error || '')) throw new Error('a try started after 10 pm: ' + JSON.stringify(late));
    if ((await api(a, '/api/od?slug=flippins')).final) throw new Error('the board went final while a try could still post');
    for (const p of [a, b]) await setNow(p, N.last + 60e3);
    await reload(a);
    await tap(a, '[data-h=leagues]'); await tap(a, '#mbox [data-a=odopen]'); await must(a, '#mbox .od-ticket', 'the winner\u2019s prize ticket');
    const fs2 = await api(a, '/api/od?slug=flippins');
    const winner = aScore >= bScore ? a : b, wName = 'Tester' + (aScore >= bScore ? n : n + 1);
    if (!fs2.final || fs2.final.winner.name !== wName) throw new Error('the winner is wrong: ' + JSON.stringify(fs2.final && fs2.final.winner) + ' (a ' + aScore + ', b ' + bScore + ')');
    if (fs2.final.totals.length !== 2 || fs2.final.winner.pts !== 7 || fs2.final.totals[1].pts !== 5) throw new Error('points are wrong: ' + JSON.stringify(fs2.final.totals));
    await a.waitForTimeout(400); await J.shot(a, 'Final results and prize ticket');
    // the winner's ticket is in their trophy case
    await reload(winner);
    const tro = await api(winner, '/api/trophies');
    const w = tro.trophies.find((t) => t.k === 'od_win');
    if (!w || !w.got || !(w.tickets || []).some((t) => t.date === D)) throw new Error('no dated prize ticket in the winner\u2019s trophy case: ' + JSON.stringify(w));
    await tap(winner, '[data-h=trophycase]'); await must(winner, '#mbox .tro-tk', 'the prize ticket in the trophy case');
    await winner.evaluate(() => document.querySelector('#mbox .tro-tk').scrollIntoView({ block: 'center' })); await winner.waitForTimeout(400);
    await J.shot(winner, 'Prize ticket in the trophy case');
  },
  // ---- v0.55 (Sam): never prompt for sign-in on page load. A first visit, a friend link, and an old ?signin=ok link show
  // no pop-up over the opening; the opening plays; home has a small Sign in button for guests. A real sign-in attempt
  // that comes back signed out still explains why, after the opening.
  'no-signin-on-load': async (J) => {
    const modalOpen = (pg) => pg.evaluate(() => document.getElementById('modal').classList.contains('open'));
    const playOpening = async (pg, what) => {
      await must(pg, '.ck-wrap', what + ': the opening', 15000);
      await pg.waitForTimeout(1200);
      if (await modalOpen(pg)) throw new Error(what + ': a pop-up is open over the opening');
      await pg.mouse.click(20, 400); await pg.waitForTimeout(600);
      if (!(await pg.evaluate(() => document.body.classList.contains('c-run')))) throw new Error(what + ': the opening did not start on a tap');
      await pg.mouse.click(20, 400); // a second tap skips
      await pg.waitForFunction(() => !document.body.classList.contains('c-intro') && !document.body.classList.contains('c-in'), null, { timeout: 10000 });
      await pg.waitForTimeout(900);
    };
    // a first visit, arriving from a friend's link
    const a = await J.player({ intro: true, before: { ln_fpend: 'ABCD1234' } });
    await playOpening(a, 'first visit');
    if (await modalOpen(a)) throw new Error('first visit: a pop-up opened after the opening: ' + (await a.evaluate(() => window.__ln.ui.modal)));
    await must(a, '.c-home .c-sgnrow [data-a=signin]', 'the Sign in button on home for a guest');
    await J.shot(a, 'First visit: home with a Sign in button');
    // an old link that still says ?signin=ok, with no sign-in started from this phone
    const b = await J.player({ intro: true });
    await b.goto('http://flippergames.ca' + b._path + '?signin=ok'); await b.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 });
    await playOpening(b, 'old ?signin=ok link');
    if (await modalOpen(b)) throw new Error('old ?signin=ok link: a pop-up opened: ' + (await b.evaluate(() => window.__ln.ui.modal)));
    if (/signin=/.test(await b.evaluate(() => location.search))) throw new Error('?signin= was left in the address');
    // a real sign-in attempt that came back signed out: the help shows, but only once the opening is done
    const c = await J.player({ intro: true });
    await c.evaluate(() => localStorage.setItem('ln_sback', JSON.stringify({ m: '', t: Date.now() })));
    await c.goto('http://flippergames.ca' + c._path + '?signin=ok'); await c.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 });
    await playOpening(c, 'real attempt');
    await c.waitForFunction(() => document.getElementById('modal').classList.contains('open') && window.__ln.ui.modal === 'signinhelp', null, { timeout: 5000 }).catch(() => { throw new Error('a real sign-in attempt that came back signed out shows no help'); });
    await J.shot(c, 'Real attempt, still signed out: help after the opening');
  },
  // ---- v0.56 (Sam's approved mocks): Quick Play in one tap path, the inlane lamps on the lane's top edge, the Market without
  // dimming plus the slim scoreboard, a step chain as one tile that lights and scores, links copied on a computer, friend code copy
  'uxbatch-em': async (J) => {
    const pg = await J.player({ signIn: acct() });
    // home: every tile has its drawing, and no tile's words are cut off
    const code = await pg.evaluate(() => [...document.querySelectorAll('#home .c-tile')].filter((t) => !t.querySelector('svg') || [...t.querySelectorAll('b')].some((b) => b.scrollWidth > b.clientWidth + 1)).map((t) => t.textContent).join(', '));
    if (code) throw new Error('tiles on home without a drawing or with cut words: ' + code);
    // EM score reels: a big score (0 to 1,500,000) settles within about 2 s, and a second update mid-roll merges into it
    const reel = await pg.evaluate(async () => { const R = window.EMReels; if (!R) return { err: 'no EMReels' }; const el = document.createElement('span'); document.body.appendChild(el); const r = R.create(el, { digits: 7, fixed: 1 });
      const t0 = performance.now(); r.setScore(1500000, 1); await new Promise((res) => setTimeout(res, 300)); const p = r.setScore(1502500, 1); await p; const ms = performance.now() - t0; const v = r.value; r.destroy(); el.remove(); return { ms, v }; });
    if (reel.err || reel.v !== 1502500 || reel.ms > 2300) throw new Error('the score reels took too long or landed wrong: ' + JSON.stringify(reel));
    // the phone's Back button steps back inside the game: screens, a pop-up, and the table's pause menu
    const back = async () => { await pg.goBack({ waitUntil: 'commit', timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(400); };
    const where = () => pg.evaluate(() => ({ home: window.__ln.ui.home, hid: document.getElementById('home').hidden, modal: document.getElementById('modal').classList.contains('open') ? window.__ln.ui.modal : null, url: location.pathname }));
    await tap(pg, '.c-play'); await must(pg, '.c-quick', 'Tonight'); await pg.waitForTimeout(150);
    await tap(pg, '[data-h=cmore]'); await must(pg, '[data-cn]', 'More options'); await pg.waitForTimeout(150);
    await back(); let w = await where(); if (w.home !== 'tonight' || w.url !== pg._path) throw new Error('Back from More options did not return to Tonight: ' + JSON.stringify(w));
    await back(); w = await where(); if (w.home !== 'main' || w.url !== pg._path) throw new Error('Back from Tonight did not return home: ' + JSON.stringify(w));
    await tap(pg, '.c-foot [data-h=rules]'); await must(pg, '#modal.open', 'How to play'); await pg.waitForTimeout(200);
    await back(); w = await where(); if (w.modal || w.home !== 'main' || w.url !== pg._path) throw new Error('Back did not close the pop-up: ' + JSON.stringify(w));
    // LN-209 Tonight is the table: one random machine with the coin under it, then four seats (you and a bot), then the links
    await tap(pg, '.c-play'); await must(pg, '.c-coinbar', 'Tonight with the coin under the machines');
    const tn = await pg.evaluate(() => ({ txt: document.querySelector('.l-scr').textContent, seats: [...document.querySelectorAll('.c-seats .c-seat')].map((x) => x.className.replace('c-seat', '').trim() || 'you'), links: [...document.querySelectorAll('.c-links [data-h]')].map((b) => b.dataset.h), cw: !!document.querySelector('[data-cwho]') }));
    if (!/Change machine/.test(tn.txt) || !/Random machine · you vs 1 bot/.test(tn.txt) || !/\+ Add a machine/.test(tn.txt)) throw new Error('Tonight machines text is off: ' + tn.txt.slice(0, 160));
    if (tn.seats.length !== 4 || tn.seats.filter((x) => x === 'open').length !== 2) throw new Error('Tonight should show you, a bot and two open seats: ' + tn.seats.join());
    if (tn.links.join() !== 'cstrangers,cmore' || tn.cw) throw new Error('Tonight should end with Play strangers and More options: ' + tn.links.join());
    await J.shot(pg, 'Tonight: the table');
    // + Machine makes it a 3 machine night; someone on this phone takes a seat; then back to one machine, just you and the bot
    await tap(pg, '[data-cn="3"]'); await must(pg, '.c-quick .c-slots.n3', '3 machine slots');
    await tap(pg, '[data-cseat=open]'); await must(pg, '#seatPn', 'Fill a seat with a name box');
    await pg.fill('#seatPn', 'Jen'); await tap(pg, '[data-h=seatpass]'); await pg.waitForTimeout(150);
    const ps = await pg.evaluate(() => ({ ps: window.__ln.ui.tn.ps.join(), sub: document.querySelector('.c-coinbtn small').textContent }));
    if (ps.ps !== 'Jen' || !/you, Jen and 1 bot/.test(ps.sub)) throw new Error('someone on this phone did not take a seat: ' + JSON.stringify(ps));
    await J.shot(pg, 'Tonight: 3 machines, Jen on this phone');
    await tap(pg, '[data-cseat=ps]'); await tap(pg, '[data-cn="1"]'); await must(pg, '.c-quick .qmf', 'back to one machine');
    // one tap path: insert coin, press start (on Haunted Lighthouse: one multiball, a bonus ladder, an extra ball)
    await pg.evaluate(() => { window.__ln.ui.tn.q = 'lighthouse2'; });
    await must(pg, '.c-coinbtn.start', 'PRESS START'); await tap(pg, '[data-h=cgo]');
    await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 });
    const g = await pg.evaluate(() => ({ n: window.__ln.S.nm, p: window.__ln.S.players.length, bots: window.__ln.S.players.filter((x) => x.bot).length }));
    if (g.n !== 1 || g.p !== 2 || g.bots !== 1) throw new Error('Quick Play did not start one machine vs 1 bot: ' + JSON.stringify(g));
    await playUntil(pg, async () => pg.evaluate(() => { const S = window.__ln.S; return S.phase === 'play' && !S.players[S.cur].bot && S.takes === 0 && !S.lzAsk; }), { limit: 600 });
    await pg.evaluate(() => { const m = document.getElementById('modal'); if (m.classList.contains('open')) document.querySelector('#mbox [data-a=close], #mbox .btns button')?.click(); });
    // Back at the table opens the pause menu, and Back again resumes (the night keeps going)
    await pg.waitForTimeout(300); await back(); w = await where();
    if (w.modal !== 'menu' || !w.hid) throw new Error('Back at the table did not open the pause menu: ' + JSON.stringify(w));
    await back(); w = await where();
    if (w.modal || !w.hid || (await pg.evaluate(() => window.__ln.S.phase)) !== 'play') throw new Error('Back from the pause menu did not resume the night: ' + JSON.stringify(w));
    // the inlane: no header row; Death Save, the lamps and the bonus on the lane's top edge; a warning lights a lamp
    await pg.evaluate(() => { const L = window.__ln; L.S.warn = 1; L.render(); });
    await pg.waitForTimeout(300);
    const ln = await pg.evaluate(() => { const q = (s) => document.querySelector(s), r = (s) => q(s) && q(s).getBoundingClientRect(); const lane = r('#lane'), wm = r('#wm');
      return { head: !!q('.lanehead'), lab: !!q('#lanelab') && getComputedStyle(q('#lanelab')).position === 'absolute', inTop: ['#wm', '#dsave', '#bn'].every((s) => q('.lanetop ' + s)), lit: document.querySelectorAll('#wm i.on').length, edge: wm && lane && wm.top < lane.top && wm.bottom > lane.top, mid: wm && lane && Math.abs(wm.left + wm.width / 2 - (lane.left + lane.width / 2)) < lane.width * 0.2, lamp: q('#wm i') && q('#wm i').getBoundingClientRect().width }; });
    if (ln.head || !ln.lab) throw new Error('the inlane header row is still there');
    if (!ln.inTop || !ln.edge || !ln.mid) throw new Error('the lamps, Death Save and bonus are not on the lane top edge: ' + JSON.stringify(ln));
    if (ln.lit !== 1 || ln.lamp < 20) throw new Error('a warning did not light one big lamp: ' + JSON.stringify(ln));
    await J.shot(pg, 'Inlane: a warning lit on the lane edge');
    await pg.evaluate(() => { const L = window.__ln, p = L.S.players.find((x) => !x.bot); p.dsUsed = 1; L.render(); });
    if (!(await pg.evaluate(() => document.getElementById('dsave').classList.contains('used') && /USED/.test(document.getElementById('dsave').textContent)))) throw new Error('Death Save does not show used');
    await J.shot(pg, 'Inlane: Death Save used');
    await pg.evaluate(() => { const L = window.__ln, p = L.S.players.find((x) => !x.bot); p.dsUsed = 0; L.S.warn = 0; L.render(); });
    // lane cards nearly hand size; with cards out, the tap slot is one card-sized slot
    const lc = await pg.evaluate(() => { const L = window.__ln, S = L.S, keep = [S.lane, S.laneV, S.flips]; S.lane = ['LO', 'SC']; S.laneV = [1, 1]; S.flips = 2; L.render(); const c = document.querySelector('#lane .cardx'), h = document.querySelector('#hand .cardx'), g = document.querySelector('#lane .flipghost'); const out = { lane: c && c.offsetWidth, hand: h && h.offsetWidth, slot: g && g.offsetWidth }; [S.lane, S.laneV, S.flips] = keep; L.render(); return out; });
    if (!lc.lane || !lc.hand || lc.lane < lc.hand * 0.9 || (lc.slot && lc.slot > lc.lane * 1.2)) throw new Error('lane cards too small or the tap slot is not card sized: ' + JSON.stringify(lc));
    // a step chain is one tile: title, Step x/N, a sideways row of mini steps; lit when the current step is ready, a tap scores it
    // design "E": full width, about a normal tile's height, a sideways header with the chain's type, no title / step badge / points box
    const ch = await pg.evaluate(() => { const t = document.querySelector('#objs .tile.chain'); if (!t) return null; const n = document.querySelector('#objs .tile:not(.chain):not(.mini)'), ob = document.getElementById('objs').getBoundingClientRect();
      return { id: t.dataset.id, minis: t.querySelectorAll('.chs .chm').length, cur: !!t.querySelector('.chm.cur .os .sl'), full: t.getBoundingClientRect().width > ob.width - 4, h: t.getBoundingClientRect().height, nh: n ? n.getBoundingClientRect().height : 0, old: !!t.querySelector(':scope > .t, :scope > .pts, :scope > .k'),
        heads: [...document.querySelectorAll('#objs .tile.chain:not(.wzwait) .chl')].map((e) => [e.querySelector('b').textContent, (e.querySelector('small') || {}).textContent || '']), cube: t.querySelector('.chm.cur .os .sl').getBoundingClientRect().width }; });
    if (!ch || ch.minis < 2 || !ch.cur || !ch.full || ch.old) throw new Error('no full-width step tile with step cards: ' + JSON.stringify(ch));
    if (ch.h > ch.nh + 12 || ch.cube < 20) throw new Error('the step tile is too tall or its cubes are crushed: ' + JSON.stringify(ch));
    if (JSON.stringify(ch.heads) !== JSON.stringify([['MULTIBALL', ''], ['BONUS', ''], ['EXTRA BALL', '']])) throw new Error('Haunted Lighthouse step headers should be MULTIBALL, BONUS, EXTRA BALL with no names: ' + JSON.stringify(ch.heads));
    await pg.evaluate((id) => { const L = window.__ln, S = L.S, p = S.players.find((x) => !x.bot), o = S.cm.obj.find((x) => x.id === id); p.hand = o.r.slice(); S.flips = 0; S.sel = []; L.render(); }, ch.id);
    await must(pg, '#objs .tile.chain.ready', 'the step tile lit when its step is ready', 4000);
    const lit = await pg.evaluate(() => document.querySelector('#objs .tile.chain.ready').textContent);
    if (/claim|tap to/i.test(lit)) throw new Error('the lit step tile has an extra line: ' + lit.slice(0, 100));
    await J.shot(pg, 'Step tile lit');
    const sw = await pg.evaluate(async () => { const S = window.__ln.S, p = S.players.find((x) => !x.bot), ms = p.ms, c = document.querySelector('#objs .tile.chain.ready .chs'); if (c.scrollWidth <= c.clientWidth + 4) return 'fits'; c.scrollLeft = 60; await new Promise((r) => setTimeout(r, 60)); c.querySelector('.chm').click(); await new Promise((r) => setTimeout(r, 300)); return p.ms === ms ? 'ok' : 'scored'; });
    if (sw === 'scored') throw new Error('swiping the step row scored the objective');
    const ms0 = await pg.evaluate(() => window.__ln.S.players.find((x) => !x.bot).ms);
    await pg.waitForTimeout(400); await tap(pg, '#objs .tile.chain.ready');
    await pg.waitForFunction((m) => window.__ln.S.players.find((x) => !x.bot).ms > m, ms0, { timeout: 5000 }).catch(() => { throw new Error('tapping the lit step tile did not score the step'); });
    await pg.waitForTimeout(1200); await J.shot(pg, 'Step scored');
    // the step headers on a machine with two multiballs and several mode chains: the type plus one word each, never clipped;
    // tags never run under a points box; glows are kept inside the objectives
    const tp = await J.player();
    await tp.evaluate(() => window.__ln.tourTest('schooner')); await tp.waitForFunction(() => window.__ln.S.phase === 'play' && document.querySelector('#objs .tile.chain'), null, { timeout: 10000 });
    await tp.waitForTimeout(800);
    const sh = await tp.evaluate(() => ({ heads: [...document.querySelectorAll('#objs .tile.chain .chl')].map((e) => [e.querySelector('b').textContent, (e.querySelector('small') || {}).textContent || '']),
      clipped: [...document.querySelectorAll('#objs .tile.chain .chl')].filter((e) => { const r = e.getBoundingClientRect(), w = e.parentElement.getBoundingClientRect(); return r.height > w.height + 0.5 || r.width > w.width + 0.5 || r.left < w.left - 0.5; }).length,
      under: [...document.querySelectorAll('#objs .tile')].filter((t) => { const p = t.querySelector(':scope > .pts'); if (!p) return false; const pr = p.getBoundingClientRect(); return [...t.querySelectorAll(':scope > .k .tb')].some((b) => { const r = b.getBoundingClientRect(); return r.right > pr.left + 1 && r.bottom > pr.top + 1 && r.top < pr.bottom - 1; }); }).map((t) => t.dataset.id),
      clip: getComputedStyle(document.getElementById('objs')).clipPath }));
    const mbs = sh.heads.filter((h) => h[0] === 'MULTIBALL'), modes = sh.heads.filter((h) => h[0] === 'MODE');
    if (mbs.length !== 2 || !mbs.every((h) => /^[A-Z][a-z]+$/.test(h[1])) || mbs[0][1] === mbs[1][1]) throw new Error('two multiballs should each be named in one word: ' + JSON.stringify(sh.heads));
    if (modes.length < 2 || !modes.every((h) => h[1] && !/\s/.test(h[1])) || new Set(modes.map((h) => h[1])).size !== modes.length) throw new Error('several mode chains should each have one different word: ' + JSON.stringify(sh.heads));
    if (sh.heads.some((h) => h[0] === 'BONUS' && h[1])) throw new Error('the only bonus ladder should just say BONUS: ' + JSON.stringify(sh.heads));
    if (sh.clipped) throw new Error(sh.clipped + ' step headers are clipped');
    if (sh.under.length) throw new Error('tags run under the points box on: ' + sh.under.join(', '));
    if (!sh.clip || sh.clip === 'none') throw new Error('glows are not kept inside the objectives');
    await J.shot(tp, 'Step headers: two multiballs and several modes');
    // the Market: objectives at full brightness, no inlane row, and scrolling up slims the scoreboard to your score
    await pg.evaluate(() => { const L = window.__ln; L.S.takes = 5; L.render(); });
    await pg.waitForTimeout(2800);
    const mk = await pg.evaluate(() => ({ drawing: document.getElementById('app').classList.contains('drawing'), op: getComputedStyle(document.getElementById('machine')).opacity, lane: document.getElementById('lanewrap').hidden, room: document.getElementById('machine').scrollHeight - document.getElementById('machine').clientHeight }));
    if (!mk.drawing || mk.op !== '1' || !mk.lane) throw new Error('the Market dims the objectives or keeps the inlane row: ' + JSON.stringify(mk));
    if (mk.room > 60) {
      await pg.evaluate(() => { document.getElementById('machine').scrollTop = 200; });
      // since v0.57 the full board crossfades to a slim bar with every player's score (no layout change)
      await pg.waitForFunction(() => { const m = document.getElementById('machine'); m.dispatchEvent(new Event('scroll')); return document.getElementById('players').classList.contains('fade'); }, null, { timeout: 5000, polling: 300 }).catch(() => { throw new Error('scrolling the objectives up did not fade the scoreboard'); });
      await pg.waitForTimeout(400);
      const sl = await pg.evaluate(() => ({ chips: document.querySelectorAll('#players .bslim .sp').length, n: window.__ln.S.players.length, op: getComputedStyle(document.querySelector('#players .bslim')).opacity, menu: !!document.querySelector('#players .bslim [data-bb=menu]') }));
      if (sl.chips !== sl.n || sl.op !== '1' || !sl.menu) throw new Error('the slim bar should show every player and the menu: ' + JSON.stringify(sl));
      await J.shot(pg, 'Market: objectives scrolled, slim scoreboard');
      await pg.evaluate(() => { document.getElementById('machine').scrollTop = 0; });
      await pg.waitForFunction(() => { document.getElementById('machine').dispatchEvent(new Event('scroll')); return !document.getElementById('players').classList.contains('fade'); }, null, { timeout: 4000, polling: 300 }).catch(() => { throw new Error('the scoreboard did not open again at the top'); });
    }
    // friends: the code is selectable and has Copy; Share link copies on a computer and opens the share sheet on a phone
    const fr = await J.player({ signIn: acct() });
    await fr.evaluate(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: () => { window.__shared = (window.__shared || 0) + 1; return Promise.resolve(); } }); });
    await tap(fr, '[data-h=friends]'); await must(fr, '#mbox .fcode [data-a=fcode]', 'the friend code Copy button');
    await fr.waitForFunction(() => /^[A-Z0-9-]{3,}$/.test((document.querySelector('#mbox .fcode b') || {}).textContent || ''), null, { timeout: 8000 }).catch(() => { throw new Error('the friend code did not load'); });
    const fc = await fr.evaluate(() => { const b = document.querySelector('#mbox .fcode b'); return { code: b.textContent, sel: getComputedStyle(b).userSelect || getComputedStyle(b).webkitUserSelect }; });
    if (fc.sel !== 'text') throw new Error('the friend code cannot be selected: user-select ' + fc.sel);
    const ov = await fr.evaluate(() => { const a = document.querySelector('#mbox .fcode b').getBoundingClientRect(); return [...document.querySelectorAll('#mbox .fcode .fbtn')].some((x) => { const b = x.getBoundingClientRect(); return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2; }); });
    if (ov) throw new Error('the friend code is covered by its buttons');
    const copied = (want) => fr.waitForFunction((w) => [...document.querySelectorAll('#toasts .toast')].some((t) => /copied/i.test(t.textContent)) || ((document.querySelector('.copyfld input') || {}).value || '').includes(w), want, { timeout: 4000 }).then(() => true, () => false);
    await tap(fr, '#mbox [data-a=fcode]');
    if (!(await copied(fc.code))) throw new Error('Copy did not copy the friend code (no note, no field)');
    await fr.waitForTimeout(500); await J.shot(fr, 'Friend code copied');
    await fr.evaluate(() => { document.querySelectorAll('#toasts .toast, .copyfld').forEach((e) => e.remove()); });
    await tap(fr, '#mbox [data-a=fcopy]'); await fr.waitForTimeout(400);
    const desk = await fr.evaluate(() => window.matchMedia('(pointer: fine)').matches && !/Mobile|Android|iPhone/.test(navigator.userAgent));
    const shared = await fr.evaluate(() => window.__shared || 0);
    if (desk) { if (shared) throw new Error('Share link opened the share sheet on a computer'); if (!(await copied('?friend='))) throw new Error('Share link did not copy the link on a computer'); await J.shot(fr, 'Share link on a computer: copied'); }
    else if (shared !== 1) throw new Error('Share link did not open the share sheet on a phone');
  },
  // ---- v0.57 (Sam): the end of the night on one screen (one machine and three), score chips per era, Your scores rows,
  // lane badges, the locked wizard without a ring, a step chain lighting only its step, a tilt showing its card first,
  // the first-game pointer following a scroll
  'v057-em': async (J) => {
    const pg = await J.player({ settings: { tutDone: true, speed: 'instant' } });
    await tap(pg, '.c-play'); await must(pg, '.c-coinbar', 'Tonight'); await pg.evaluate(() => { window.__ln.ui.tn.q = 'lighthouse2'; });
    await must(pg, '.c-coinbtn.start', 'PRESS START'); await tap(pg, '[data-h=cgo]');
    await playUntil(pg, async () => pg.evaluate(() => { const S = window.__ln.S; return S.phase === 'play' && !S.players[S.cur].bot && S.takes === 0 && !S.lzAsk; }), { limit: 600 });
    await pg.evaluate(() => { const m = document.getElementById('modal'); if (m.classList.contains('open')) document.querySelector('#mbox [data-a=close], #mbox .btns button')?.click(); });
    await pg.waitForTimeout(500);
    // a warning card on this machine (shown with a red !)
    const wc = await pg.evaluate(() => ['LO', 'RO', 'DT', 'SP', 'LR', 'RR', 'SC', 'PB', 'CB', 'TL', 'KH'].find((c) => { try { const h = window.__ln.cardHtml(c); return /class="wn"/.test(h); } catch (e) { return false; } }));
    if (!wc) throw new Error('no warning card found to test with');
    // lane cards: the warning ! and the bonus value both visible; Return Lane -1 and Lazarus -2 are green and readable
    const lb = await pg.evaluate((w) => { const L = window.__ln, S = L.S, keep = [S.lane, S.laneV, S.flips]; S.lane = ['RL', w, 'LZ']; S.laneV = [125000, 250000, 1250000]; S.flips = 3; L.render();
      const P = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number), lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const out = [...document.querySelectorAll('#lane .cardx')].map((c) => { const w = c.querySelector('.wn'), v = c.querySelector('.valm'); if (!w || !v) return { miss: true }; const a = w.getBoundingClientRect(), b = v.getBoundingClientRect();
        const ov = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5; const cs = getComputedStyle(w), bg = P(cs.backgroundColor), fg = P(cs.color);
        const l1 = lum(fg), l2 = lum(bg); return { calm: w.classList.contains('calm'), ov, green: bg[1] > bg[0] + 20 && bg[1] > bg[2], ratio: (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) }; });
      [S.lane, S.laneV, S.flips] = keep; return out; }, wc);
    await J.shot(pg, 'Lane badges');
    if (lb.length !== 3 || lb.some((x) => x.miss)) throw new Error('lane cards without both badges: ' + JSON.stringify(lb));
    if (lb.some((x) => x.ov)) throw new Error('a lane card\'s bonus value covers its warning badge: ' + JSON.stringify(lb));
    if (lb.filter((x) => x.calm).some((x) => !x.green || x.ratio < 4.5)) throw new Error('Return Lane / Lazarus badges are not readable green: ' + JSON.stringify(lb));
    await pg.evaluate(() => window.__ln.render());
    // the locked wizard has no gold ring
    const wz = await pg.evaluate(() => { const t = document.querySelector('#objs .tile.next.wzt, #objs .tile.wzrow.wzwait:not(.ready)'); return t ? getComputedStyle(t).boxShadow : null; });
    if (wz == null) throw new Error('no locked wizard tile on Haunted Lighthouse');
    if (wz !== 'none') throw new Error('the locked wizard still has a ring: ' + wz);
    // a ready step chain: the tile stays paper, only the current step card is gold; a tap still scores it
    const cid = await pg.evaluate(() => document.querySelector('#objs .tile.chain').dataset.id);
    await pg.evaluate((id) => { const L = window.__ln, S = L.S, p = S.players.find((x) => !x.bot), o = S.cm.obj.find((x) => x.id === id); p.hand = o.r.slice(); S.flips = 0; S.sel = []; L.render(); }, cid);
    await must(pg, '#objs .tile.chain.ready', 'the step tile ready', 4000); await pg.waitForTimeout(300);
    const chc = await pg.evaluate(() => { const t = document.querySelector('#objs .tile.chain.ready'), P = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number), gold = ([r, g, b]) => r > 220 && g > 160 && g < 200 && b < 90;
      return { tile: gold(P(getComputedStyle(t).backgroundColor)), cur: gold(P(getComputedStyle(t.querySelector('.chm.cur')).backgroundColor)), others: [...t.querySelectorAll('.chm:not(.cur)')].some((m) => gold(P(getComputedStyle(m).backgroundColor))), tb: getComputedStyle(t).backgroundColor }; });
    await J.shot(pg, 'Step chain ready: only the step lights');
    if (chc.tile || !chc.cur || chc.others) throw new Error('a ready step chain should keep the tile white and light only the current step: ' + JSON.stringify(chc));
    // the first-game pointer stays on its target when the objectives scroll
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.tut = true; S.tutP = {}; S.tutSeen = {}; S.ballRec = { obj: [], bonus: 0 }; L.render(); });
    await pg.waitForFunction(() => { const c = document.getElementById('coach'); return c && !c.hidden && /Tap to score/.test(c.textContent); }, null, { timeout: 5000 }).catch(() => { throw new Error('the Tap to score pointer never showed'); });
    const pt = await pg.evaluate(async () => { const t = document.querySelector('#objs .tile.ready'); let sc = t.parentElement; while (sc && !(sc.scrollHeight > sc.clientHeight + 20 && /(auto|scroll)/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement; if (!sc) return { noscroll: 1 };
      const ring = () => document.querySelector('#coach .ring').getBoundingClientRect(), t0 = t.getBoundingClientRect(), r0 = ring(); sc.scrollTop += 40; await new Promise((r) => setTimeout(r, 250));
      // the ring hugs the part of the objective still in view, so compare bottom edges (the top may be clipped by the scroll)
      const t1 = t.getBoundingClientRect(), r1 = ring(), hid = document.getElementById('coach').hidden; return { moved: t0.top - t1.top, before: r0.bottom - t0.bottom, after: r1.bottom - t1.bottom, hid, vis: t1.bottom > sc.getBoundingClientRect().top + 12 }; });
    await J.shot(pg, 'Pointer after scrolling the objectives');
    if (!pt.noscroll && pt.moved > 4 && !pt.hid && Math.abs(pt.after - pt.before) > 6) throw new Error('the pointer stayed put while its objective scrolled: ' + JSON.stringify(pt));
    if (!pt.noscroll && pt.moved > 4 && !pt.vis && !pt.hid) throw new Error('the pointer points at an objective scrolled out of sight: ' + JSON.stringify(pt));
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.tut = null; L.render(); });
    // a flip that tilts: first the card in the lane (bonus still showing), then the tilt
    await pg.evaluate((w) => { const L = window.__ln, S = L.S, p = S.players.find((x) => !x.bot); p.dsUsed = 1; S.warn = 2; S.drained = false; S.takes = 0; S.lane = ['SC']; S.laneV = [50000]; S.flips = 1; S.pot = 50000; S.deck.push(w); L.render(); }, wc);
    await pg.waitForTimeout(400);
    const t0 = await pg.evaluate(() => { window.__ln.act('flip'); return performance.now(); });
    await pg.waitForTimeout(150);
    const early = await pg.evaluate(() => ({ stamp: !!document.querySelector('#fx .stamp'), card: document.querySelectorAll('#lane .cardx').length, newc: !!document.querySelector('#lane .cardx.new'), tilted: window.__ln.S.tilted }));
    await J.shot(pg, 'Tilting flip: the card first');
    const st = await pg.waitForFunction(() => document.querySelector('#fx .stamp') && performance.now(), null, { timeout: 4000 }).then((h) => h.jsonValue()).catch(() => null);
    if (!early.tilted) throw new Error('the rigged flip did not tilt');
    if (early.stamp || !early.newc || early.card < 2) throw new Error('the tilt came before the flipped card showed in the lane: ' + JSON.stringify(early));
    if (!st) throw new Error('the tilt never showed after the card');
    if (st - t0 < 700) throw new Error(`the tilt showed ${Math.round(st - t0)} ms after the flip, before the card had landed`);
    await J.shot(pg, 'Tilt after the card');
  },
  // LN-122: the results sheet slides down to show the final board and scores (look only), and a tap on it brings it back
  'end-peek-em': async (J) => {
    const pg = await J.player({ settings: { tutDone: true, speed: 'instant' } });
    await must(pg, '.c-play', 'the home screen');
    await pg.evaluate(() => { const L = window.__ln; L.newGame(['You'], 1); if (L.S.tut) L.S.tut = null; L.S.nm = 1; });
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await must(pg, '#modal.open #mbox .rgrab[data-a=respeek]', 'the results sheet with its slide-down handle', 15000);
    await pg.waitForTimeout(450);
    const at = (sel) => pg.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.top, r.bottom]; }, sel);
    const g = await at('#mbox .rgrab');
    await pg.touchscreen.tap(g[0], g[1]);
    await pg.waitForTimeout(700); // past the slide
    const down = await pg.evaluate(() => {
      const m = document.getElementById('modal'), b = document.getElementById('mbox'), r = b.getBoundingClientRect();
      const tile = document.querySelector('#objs .tile'), tr = tile && tile.getBoundingClientRect();
      // the board shows, and a tap on it lands on nothing that does anything
      const hit = tr ? document.elementFromPoint(tr.left + tr.width / 2, Math.min(tr.top + tr.height / 2, r.top - 4)) : null;
      const mb = document.getElementById('menuBtn').getBoundingClientRect(), hitMenu = document.elementFromPoint(mb.left + mb.width / 2, mb.top + mb.height / 2);
      return { peek: m.classList.contains('peek'), sheetTop: r.top, h: innerHeight, label: (b.querySelector('.rgrab') || {}).textContent || '',
        tileSeen: !!tr && tr.top < r.top, hitLive: !!hit && !!hit.closest('button,[data-a],.tile,.cardx,#hand,#table'), menuLive: !!hitMenu && !!hitMenu.closest('#menuBtn'),
        inert: ['#objs', '#table', '#players'].every((q) => document.querySelector(q).inert), backdrop: getComputedStyle(m).backgroundColor };
    });
    await J.shot(pg, 'Results slid down: the final board');
    if (!down.peek) throw new Error('tapping the handle did not slide the results down');
    if (down.sheetTop < down.h - 150) throw new Error(`the results sheet only slid to ${Math.round(down.sheetTop)} of ${down.h} px: the board stays covered`);
    if (!/Back to results/.test(down.label)) throw new Error('the lowered sheet should say Back to results: ' + JSON.stringify(down.label));
    if (!down.tileSeen) throw new Error('the board is not showing above the lowered sheet');
    if (down.hitLive || down.menuLive || !down.inert) throw new Error('the board can still be tapped while the results are down: ' + JSON.stringify(down));
    if (!/rgba\(0, 0, 0, 0\)|transparent/.test(down.backdrop)) throw new Error('the dark backdrop stays over the board: ' + down.backdrop);
    // a tap on the lowered sheet brings the results back, with Play again / Main menu tappable again
    const s2 = await at('#mbox .rgrab');
    await pg.touchscreen.tap(s2[0], Math.min(s2[1], down.h - 8));
    await pg.waitForTimeout(700);
    const up = await pg.evaluate(() => { const m = document.getElementById('modal'), h = document.querySelector('#mbox .rfoot [data-a=home]'), r = h.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { peek: m.classList.contains('peek'), homeIn: r.bottom <= innerHeight && r.top >= 0, hit: !!e && !!e.closest('.rfoot'), inert: !!document.getElementById('objs').inert }; });
    await J.shot(pg, 'Results back up');
    if (up.peek || !up.homeIn || !up.hit || up.inert) throw new Error('tapping the lowered sheet did not bring the results back: ' + JSON.stringify(up));
    // a swipe down on the header lowers it too
    const hd = await at('#mbox>.bh');
    await pg.evaluate(([x, y]) => { const t = document.querySelector('#mbox>.bh'), o = { bubbles: true, pointerId: 1, pointerType: 'touch', clientX: x };
      t.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientY: y })); t.dispatchEvent(new PointerEvent('pointerup', { ...o, clientY: y + 80 })); }, hd);
    await pg.waitForTimeout(600);
    if (!(await pg.evaluate(() => document.getElementById('modal').classList.contains('peek')))) throw new Error('a swipe down on the results header did not lower the sheet');
    // the next screen never opens lowered: Main menu from the raised sheet leaves nothing inert behind
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(500);
    if (await pg.evaluate(() => document.getElementById('modal').classList.contains('peek'))) throw new Error('Escape did not bring the results back');
    await tap(pg, '#mbox .rfoot [data-a=home]');
    await must(pg, '.c-play', 'the home screen after Main menu', 8000);
    const left = await pg.evaluate(() => ({ inert: ['#objs', '#table', '#players'].some((q) => document.querySelector(q).inert), cls: document.body.classList.contains('respeek') }));
    if (left.inert || left.cls) throw new Error('the board stayed look-only after leaving the results: ' + JSON.stringify(left));
  },
  'endnight-em': async (J) => {
    const pg = await J.player({ settings: { tutDone: true, speed: 'instant' } });
    await must(pg, '.c-play', 'the home screen');
    await pg.evaluate(() => { const L = window.__ln; L.newGame(['You'], 1); if (L.S.tut) L.S.tut = null; L.S.nm = 1; });
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await must(pg, '#modal.open #mbox .rfoot [data-a=home]', 'the end-of-night screen with its button footer', 15000);
    await pg.waitForTimeout(450); // past the box's opening animation, well before the board arrives
    const foot0 = await pg.evaluate(() => { const r = document.querySelector('#mbox .rfoot [data-a=home]').getBoundingClientRect(); return [r.top, r.left]; });
    // the top of the board arrives 1.4 s or more after the results (after the score post): nothing may move. v0.62 (LN-106): wait for
    // the board itself, not a fixed 2.2 s, so the check never lands mid-redraw
    await pg.waitForFunction(() => { const t = window.__ln.ui.t5; return t && Object.keys(t).length && Object.values(t).every((v) => v !== null); }, null, { timeout: 12000 }).catch(() => {});
    await pg.waitForTimeout(400);
    const look = () => pg.evaluate(() => { const bb = document.querySelector('#mbox .bb'), m = document.getElementById('modal'), h = document.querySelector('#mbox .rfoot [data-a=home]'), ag = document.querySelector('#mbox .rfoot [data-a=again]'), r = h.getBoundingClientRect(), ra = ag.getBoundingClientRect();
      const hit = (q) => { const e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return !!e && !!e.closest('.rfoot'); };
      return { bbScroll: bb.scrollHeight - bb.clientHeight, modalScroll: m.scrollHeight - m.clientHeight, homeIn: r.bottom <= innerHeight && r.top >= 0, againIn: ra.bottom <= innerHeight, hit: hit(r) && hit(ra), home: [r.top, r.left], standings: !!document.querySelector('#mbox .rboard.sm'), heads: [...document.querySelectorAll('#mbox .rsub')].map((e) => e.textContent), rlpBig: !!document.querySelector('#mbox .rlp.big'), t5rows: document.querySelectorAll('#mbox .t5r').length, slim: [...document.querySelectorAll('#mbox .rslim button')].map((b) => b.dataset.a) }; });
    const one = await look();
    await J.shot(pg, 'One machine: everything on one screen');
    if (one.standings) throw new Error('a one-machine night still shows the final standings');
    if (!/^Final scores/.test(one.heads[0] || '')) throw new Error('a one-machine night should head its scores Final scores: ' + JSON.stringify(one.heads));
    if (one.bbScroll > 1 || one.modalScroll > 1) throw new Error('the one-machine end screen scrolls: ' + JSON.stringify(one));
    if (!one.homeIn || !one.againIn || !one.hit) throw new Error('Play again / Main menu are not both on screen and tappable: ' + JSON.stringify(one));
    if (Math.abs(one.home[0] - foot0[0]) > 1) throw new Error(`Main menu moved ${Math.round(one.home[0] - foot0[0])} px when the board arrived`);
    if (!one.slim.includes('mboard') || !one.slim.includes('fbopen')) throw new Error('the High scores / Feedback row is missing: ' + JSON.stringify(one.slim));
    // three machines, three players: compact standings first, still no scroll
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.nm = 3; S.mnames = [L.M[0].name, L.M[1].name, S.cm.name]; while (S.players.length < 3) { const q = structuredClone(S.players[S.players.length - 1]); q.name = 'Rookie'; q.pid = null; q.color = '#b9a4ff'; S.players.push(q); S.res.push({ name: 'Rookie', color: '#b9a4ff', ms: 1000, place: 3, g: 1 }); } S.players.forEach((p, i) => { p.lp = 15 - i * 4; p.wins = 2 - Math.min(i, 2); });
      // v0.62 (LN-106): a fixed board where you rank #12, so the layout no longer depends on other runs' scores on the test server
      const t5 = L.ui.t5 || (L.ui.t5 = {}); for (const k of Object.keys(t5)) t5[k] = { top: ['AAA', 'BBB', 'CCC', 'DDD', 'EEE'].map((ini, i) => ({ ini, name: 'Player ' + ini, score: 900000 - i * 100000 })), rank: 12, of: 30 };
      L.showModal(); });
    await pg.waitForTimeout(500);
    const three = await look();
    const rk = await pg.evaluate(() => document.querySelector('#mbox .t5.cpt .t5h .t5rk')?.textContent || '');
    if (!/#12/.test(rk)) throw new Error('the compact board should show your rank in its header: ' + JSON.stringify(rk));
    await J.shot(pg, 'Three machines: standings and the last machine, no scroll');
    if (!three.standings || !/^Final standings · 3 machines/.test(three.heads[0] || '') || !/^Last machine/.test(three.heads[1] || '')) throw new Error('a 3-machine night should show Final standings then Last machine: ' + JSON.stringify(three.heads));
    if (three.rlpBig) throw new Error('the standings points still use the action-button class "big"');
    const rowH = await pg.evaluate(() => Math.max(...[...document.querySelectorAll('#mbox .rboard.sm .rrow')].map((r) => r.getBoundingClientRect().height)));
    if (rowH > 44) throw new Error(`standings rows are ${Math.round(rowH)} px tall (should be compact)`);
    if (three.bbScroll > 1 || three.modalScroll > 1) throw new Error('the 3-machine end screen scrolls: ' + JSON.stringify(three));
    if (!three.homeIn || !three.hit) throw new Error('the buttons are not on screen and tappable on a 3-machine night: ' + JSON.stringify(three));
    // four players: may scroll inside, but the page never does and the buttons stay put
    await pg.evaluate(() => { const L = window.__ln, S = L.S, q = structuredClone(S.players[1]); q.name = 'Bekka'; q.pid = null; q.color = '#e0533f'; q.lp = 2; S.players.push(q); S.res.push({ name: 'Bekka', color: '#e0533f', ms: 900, place: 4, g: 0 }); L.showModal(); });
    await pg.waitForTimeout(400);
    const four = await look();
    await J.shot(pg, 'Four players');
    if (four.modalScroll > 1 || !four.homeIn || !four.hit) throw new Error('with four players the page scrolls or the buttons are off screen: ' + JSON.stringify(four));
    // the score chip on every era is readable (the EM chip used to be navy on black: a "black box" on iPhones)
    // v0.62 (LN-106): read see-through colours properly (rgba and color(srgb ... / a), as color-mix gives) and lay them over what is behind;
    // the old reader took only the first three numbers, so a 16% gold row read as near-black
    const chips = await pg.evaluate(async () => {
      const P = (c) => { const m = c.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.e-]+))?\)/); if (m) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] === undefined ? 1 : +m[4]]; const n = (c.match(/[\d.]+/g) || ['0', '0', '0', '0']).map(Number); return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1]; };
      const over = (top, bot) => [0, 1, 2].map((i) => top[i] * top[3] + bot[i] * (1 - top[3]));
      const bgOf = (el) => { const layers = []; for (let q = el; q; q = q.parentElement) { const c = P(getComputedStyle(q).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] >= 1) break; } let b = [255, 255, 255]; for (let i = layers.length - 1; i >= 0; i--) b = over(layers[i], b); return b; };
      const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const was = document.body.dataset.era, out = {};
      for (const e of ['em', 'ss', 'dmd', 'modern']) { document.body.dataset.era = e; await new Promise((r) => setTimeout(r, 450)); const c = document.querySelector('#mbox .rsc'), bg = bgOf(c), fg = over(P(getComputedStyle(c).color), bg), l1 = lum(fg), l2 = lum(bg); out[e] = +((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2); }
      document.body.dataset.era = was; return out; });
    if (Object.values(chips).some((r) => r < 3)) throw new Error('a score chip is unreadable on some era (contrast): ' + JSON.stringify(chips));
    // tapping Main menu where the finger is lands on Main menu
    const r = await pg.evaluate(() => { const q = document.querySelector('#mbox .rfoot [data-a=home]').getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
    await pg.touchscreen.tap(r[0], r[1]); await must(pg, '.c-play', 'the home screen after tapping Main menu', 5000);
    // Your scores on a board: Best / Average / Games rows, a billion-point best still fits
    await pg.evaluate(() => window.__ln.openBoard(window.__ln.M[0].name)); await pg.waitForFunction(() => window.__ln.ui.mb, null, { timeout: 8000 }).catch(() => {});
    await pg.evaluate(() => { const L = window.__ln, now = Date.now(); L.ui.mb = { top: [], mine: { n: 3, best: 1234567890120, avg: 987654321000, last: [{ s: 1234567890120, t: now, m: 'solo', pl: 1 }, { s: 5000, t: now - 9e7, m: 'solo', pl: 2 }] } }; L.ui.mbTab = 'mine'; L.showModal(); });
    await must(pg, '#mbox .mbstats', 'the Your scores tab');
    const ys = await pg.evaluate(() => [...document.querySelectorAll('#mbox .mbstats > div')].map((d) => { const b = d.querySelector('b'), dr = d.getBoundingClientRect(), br = b.getBoundingClientRect(); return { out: br.right > dr.right + 0.5 || br.left < dr.left - 0.5, w: Math.round(dr.width) }; }));
    await J.shot(pg, 'Your scores: Best, Average, Games');
    if (ys.length !== 3 || ys.some((x) => x.out)) throw new Error('a Your scores number spills out of its row: ' + JSON.stringify(ys));
  },
  // ---- v0.57 sign-in: an in-app browser gets "open in Safari"; a callback without its state restarts once, then a Try again page
  'signin-robust': async (J) => {
    const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 [FBAN/MessengerForiOS;FBAV/475.0.0.43.109;FBBV/650000000;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/en_US;FBOP/5]';
    const ctx = await browser.newContext({ viewport: SIZES[J.size], deviceScaleFactor: 1, hasTouch: true, isMobile: true, userAgent: UA });
    try {
      await ctx.addInitScript(() => { try { sessionStorage.setItem('ln_open', '1'); } catch (e) {} });
      const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
      await pg.goto('http://flippergames.ca/league-night/'); await pg.evaluate(() => { localStorage.clear(); localStorage.setItem('ln_settings', JSON.stringify({ tutDone: true, speed: 'instant' })); }); await pg.reload();
      await pg.waitForFunction(() => window.__ln && document.getElementById('home'), null, { timeout: 15000 }); await pg.waitForTimeout(800);
      let went = false; pg.on('request', (r) => { if (/\/api\/auth\/google\/start/.test(r.url())) went = true; });
      await pg.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'signin'; b.id = 'tsi'; document.body.appendChild(b); b.click(); });
      await pg.waitForTimeout(600);
      const m = await pg.evaluate(() => ({ modal: window.__ln.ui.modal, txt: (document.querySelector('#mbox') || {}).textContent || '' }));
      await pg.screenshot({ path: `${SHOTS}/signin-robust--${J.size}--inapp.png` });
      if (went || m.modal !== 'inapp' || !/Safari/.test(m.txt) || !/Messenger/.test(m.txt)) throw new Error('inside Messenger, Sign in should explain how to open Safari instead of going to Google: ' + JSON.stringify({ went, modal: m.modal }));
      if (!(await pg.evaluate(() => !!document.querySelector('#mbox [data-a=inappcopy]')))) throw new Error('the in-app note has no Copy link button');
      if (errs.length) throw new Error('page error: ' + errs[0]);
    } finally { await ctx.close(); }
    // the server side, with plain requests
    const g = (path, headers = {}) => fetch(BASE + path, { redirect: 'manual', headers });
    const ret = Buffer.from('/league-night/').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    let r = await g('/api/auth/google/start?return=%2Fleague-night%2F', { 'User-Agent': UA });
    if (r.status !== 200 || !/Open in Safari/.test(await r.text())) throw new Error('the sign-in start inside Messenger should be an "Open in Safari" page, got ' + r.status);
    r = await g('/api/auth/google/start?return=%2Fleague-night%2F', { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1' });
    const loc = r.headers.get('location') || '', sc = r.headers.get('set-cookie') || '';
    if (r.status !== 302 || !/accounts\.google\.com/.test(loc) || !/state=[0-9a-f]{32}\./.test(loc) || !/fg_state=[0-9a-f]{32};/.test(sc)) throw new Error('a normal sign-in start should send to Google with a fresh state: ' + r.status + ' ' + loc.slice(0, 80) + ' / ' + sc.slice(0, 80));
    r = await g(`/api/auth/google/callback?state=0123.${ret}&code=x`);
    if (r.status !== 302 || !/^\/api\/auth\/google\/start\?retry=1&return=%2Fleague-night%2F/.test(r.headers.get('location') || '') || !/fg_retry=1/.test(r.headers.get('set-cookie') || '')) throw new Error('a callback without its state should start sign-in again once: ' + r.status + ' ' + r.headers.get('location'));
    r = await g(`/api/auth/google/callback?state=0123.${ret}&code=x`, { Cookie: 'fg_retry=1; fg_state=9999' });
    const body = await r.text();
    if (r.status !== 400 || !/Try again/.test(body) || !/\/api\/auth\/google\/start\?return=%2Fleague-night%2F/.test(body)) throw new Error('a second failed callback should show a Try again page: ' + r.status);
    r = await g(`/api/auth/google/callback?state=0123.${ret}&error=access_denied`);
    if (r.status !== 302 || r.headers.get('location') !== '/league-night/?signin=cancelled') throw new Error('cancelling at Google should go back to the game: ' + r.headers.get('location'));
    // www.flippergames.ca: every request goes to flippergames.ca with the same path (GET 301, POST 308)
    const viaWww = (path, method = 'GET') => new Promise((res, rej) => { const u = new URL(BASE); const q = http.request({ host: u.hostname, port: u.port, path, method, headers: { Host: 'www.flippergames.ca' } }, (x) => { x.resume(); res({ status: x.statusCode, loc: x.headers.location || '' }); }); q.on('error', rej); q.end(); });
    // the Worker answers /api on www with a redirect; pages are static files served before the Worker, so they move themselves
    let w = await viaWww('/api/me');
    if (w.status !== 301 || w.loc !== 'https://flippergames.ca/api/me') throw new Error('www.flippergames.ca/api did not redirect to flippergames.ca: ' + JSON.stringify(w));
    const pageJs = await (await fetch(BASE + '/league-night/')).text();
    if (!/location\.hostname==="www\.flippergames\.ca"\)location\.replace\("https:\/\/flippergames\.ca"/.test(pageJs)) throw new Error('the game page does not move itself off www');
    w = await viaWww('/api/feedback', 'POST');
    if (w.status !== 308 || w.loc !== 'https://flippergames.ca/api/feedback') throw new Error('a POST on www did not get a 308 to flippergames.ca: ' + JSON.stringify(w));
    w = await viaWww('/api/auth/google/start?return=%2Fleague-night%2F');
    if (/accounts\.google|www\./.test(w.loc.replace('https://flippergames.ca', ''))) throw new Error('sign-in started on www went to Google: ' + w.loc);
    const pg2 = await J.player({});
    await pg2.route('**/api/auth/google/callback*', async (rt) => { const x = await g(`/api/auth/google/callback?state=0123.${ret}&code=x`, { Cookie: 'fg_retry=1' }); rt.fulfill({ status: x.status, headers: { 'content-type': 'text/html' }, body: await x.text() }); });
    await pg2.goto('http://flippergames.ca/api/auth/google/callback?state=x&code=y'); await J.shot(pg2, 'Sign-in did not finish: Try again page');
  },
  // ---- v0.57 online idle turns: a phone that shows the game is never taken over (it gets a "your turn" ping); a hidden one is
  'idle-visible': async (J) => {
    const [a, b] = await onlinePair(J); await startOnline(a, b);
    const me = await whoseTurn(a, b);
    await me.waitForTimeout(9500); // longer than the test server's idle limit (6 s) plus its hidden wait
    const s1 = await me.evaluate(() => { const L = window.__ln, p = L.S.players.find((x) => x.pid === L.NET.myId); return { mine: L.S.players[L.S.cur].pid === L.NET.myId, bot: !!p.bot, idle: !!p.idle, ping: !!(L.ui.tnUntil) }; });
    await J.shot(me, 'Still my turn while the game is on screen');
    if (!s1.mine || s1.bot || s1.idle) throw new Error('a bot took the turn of a phone that shows the game: ' + JSON.stringify(s1));
    if (!s1.ping) throw new Error('no "your turn" ping after a quiet spell');
    // the page goes to the background: after the idle limit and a few seconds hidden, a bot plays the turn
    await me.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await me.waitForFunction(() => { const L = window.__ln, p = L.S.players.find((x) => x.pid === L.NET.myId); return p && p.idle; }, null, { timeout: 12000 }).catch(() => { throw new Error('a hidden phone was never taken over'); });
    await me.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await me.waitForTimeout(800); await J.shot(me, 'Back: a bot is playing my turn');
    await me.evaluate(() => window.__ln.NET.room.cmd({ t: 'back' }));
    await me.waitForFunction(() => { const L = window.__ln, p = L.S.players.find((x) => x.pid === L.NET.myId); return p && !p.idle; }, null, { timeout: 8000 }).catch(() => { throw new Error('I\u2019m back did not take the turn back'); });
  },
  // ---- v0.57 (Sam's fade "B", the EB lamp, no machine counter): the board crossfades to a slim bar (opacity only, no
  // layout change); one row for 2 players, the board's corners as a 2x2 grid for 4; the EB lamp is hidden until lit
  'board-fade-em': async (J) => {
    const pg = await J.player({ settings: { tutDone: true, speed: 'instant' } });
    for (const bots of [1, 3]) {
      if (bots === 3) { await pg.evaluate(() => { window.__ln.ui.modal = null; }); await tap(pg, '#menuBtn'); await pg.waitForTimeout(300); await tap(pg, '#mbox [data-a=home]'); await must(pg, '.c-play', 'home again'); }
      await startNight(pg, { n: 1, bots });
      await playUntil(pg, async () => pg.evaluate(() => { const S = window.__ln.S; return S.phase === 'play' && !S.players[S.cur].bot && S.takes === 0 && !S.lzAsk; }), { limit: 600 });
      await pg.evaluate(() => { const m = document.getElementById('modal'); if (m.classList.contains('open')) document.querySelector('#mbox [data-a=close], #mbox .btns button')?.click(); });
      await pg.waitForTimeout(600);
      const ball = await pg.evaluate(() => document.querySelector('#players .bball').textContent);
      if (/\d+\s*\/\s*\d+/.test(ball)) throw new Error('the scoreboard still shows the machine counter: ' + ball);
      // EB lamps (v0.61, Sam): only a player holding an unused extra ball shows one. Player 0 earned (shown), 1 used, 2 nothing, 3 lit: all hidden
      const eb = await pg.evaluate(() => { const L = window.__ln, P = L.S.players; P.forEach((p) => { p.done.el = 0; p.done.eb = 0; p.ebUsed = 0; }); P[0].done.el = 1; P[0].done.eb = 1; P[1].done.el = 1; P[1].done.eb = 1; P[1].ebUsed = 1; if (P[3]) P[3].done.el = 1; L.render();
        return P.map((p, i) => { const c = document.querySelector(`#players .bsc[data-pl="${i}"] .eba`); return c ? c.className.replace('eba', '').trim() : ''; }); });
      const want = ['earned', '', '', ''].slice(0, bots + 1);
      if (JSON.stringify(eb) !== JSON.stringify(want)) throw new Error('EB lamps should be ' + JSON.stringify(want) + ': ' + JSON.stringify(eb));
      const sk = await pg.evaluate(() => Math.min(...[...document.querySelectorAll('#players .bsc .dsb')].map((d) => d.getBoundingClientRect().width)));
      if (sk < 6) throw new Error('a Death Save skull is squeezed to ' + sk + ' px');
      await J.shot(pg, `${bots + 1} players: EB lamps`);
      // scroll: the board fades to the slim bar; nothing changes size and nothing animates height
      const before = await pg.evaluate(() => ({ h: document.querySelector('#players .bbx').getBoundingClientRect().height, pad: getComputedStyle(document.getElementById('machine')).paddingTop }));
      const room = await pg.evaluate(() => { const m = document.getElementById('machine'); return m.scrollHeight - m.clientHeight; });
      if (room < 260) { await pg.evaluate(() => { document.getElementById('objs').style.paddingBottom = '600px'; }); } // v0.59: room to scroll 200px on any board (one-line reward boxes made tiles shorter)
      // v0.61: a turn banner or bonus count that lands just now (turnFx after the last bot ball's bonus count) holds the full board
      // for 2.5 s on purpose and swallows the scroll; wait for any such hold to pass and scroll again (up to 4 tries) instead of failing
      for (let k = 0; k < 4; k++) {
        // v0.62 (LN-106): a turn banner that waits for a bonus count runs ~380 ms after it (ui.turnAt) and sets a fresh 2.5 s hold, which
        // un-faded the board mid-check; keep waiting until no hold, bonus count or queued turn banner is left
        await pg.evaluate(() => { const ui = window.__ln.ui; return new Promise((res) => { const go = () => { const t = Math.max((ui.slimHold || 0) - Date.now(), (ui.bonusUntil || 0) + 430 - Date.now(), ui.turnAt ? ui.turnAt + 50 - Date.now() : 0); if (t > 0) setTimeout(go, t + 50); else res(); }; go(); }); });
        await pg.evaluate(() => { window.__anims = []; const m = document.getElementById('machine'); m.scrollTop = 0; m.dispatchEvent(new Event('scroll')); m.scrollTop = 200; m.dispatchEvent(new Event('scroll')); window.__anims = document.getAnimations().map((a) => { try { return Object.keys((a.effect.getKeyframes() || [])[0] || {}).join(','); } catch (e) { return ''; } }); });
        if (await pg.waitForFunction(() => document.getElementById('players').classList.contains('fade'), null, { timeout: 1200 }).then(() => true).catch(() => false)) break; // the fade can start a frame late on a busy machine
      }
      await pg.waitForTimeout(450);
      const after = await pg.evaluate(() => ({ fade: document.getElementById('players').classList.contains('fade'), h: document.querySelector('#players .bbx').getBoundingClientRect().height, pad: getComputedStyle(document.getElementById('machine')).paddingTop, full: getComputedStyle(document.querySelector('#players .bbx')).opacity, slim: getComputedStyle(document.querySelector('#players .bslim')).opacity, grid: document.querySelector('#players .bslim').classList.contains('g2'), order: [...document.querySelectorAll('#players .bslim .sp')].map((e) => +e.dataset.pl), anims: window.__anims, lamps: document.querySelectorAll('#players .bslim .eba').length, hit: (() => { const r = document.querySelector('#players .bslim').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.bottom + 30); return e ? !e.closest('#players') : false; })() }));
      await J.shot(pg, `${bots + 1} players: scrolled, slim bar`);
      if (!after.fade || after.full !== '0' || after.slim !== '1') throw new Error('scrolling did not crossfade the board to the slim bar: ' + JSON.stringify(after));
      if (Math.abs(after.h - before.h) > 0.5 || after.pad !== before.pad) throw new Error('the board or the objectives changed size on scroll: ' + JSON.stringify({ before, after }));
      if (after.anims.some((k) => /height/.test(k))) throw new Error('something animates height on scroll: ' + after.anims.join(' | '));
      if (bots === 1 && (after.grid || after.order.length !== 2)) throw new Error('2 players should share one row: ' + JSON.stringify(after));
      if (bots === 3) { const first = await pg.evaluate(() => { const S = window.__ln.S, n = S.players.length; return ((S.mi % n) + n) % n; }); const want4 = [0, 2, 1, 3].map((i) => (first + i) % 4); if (!after.grid || JSON.stringify(after.order) !== JSON.stringify(want4)) throw new Error('4 players should be a 2x2 grid in the board\u2019s corner order: ' + JSON.stringify(after)); }
      if (after.lamps !== 1) throw new Error('the slim bar should carry the EB lamp too (only the earned one): ' + after.lamps);
      if (!after.hit) throw new Error('taps under the slim bar do not reach the objectives');
      await pg.evaluate(() => { const m = document.getElementById('machine'); m.scrollTop = 0; m.dispatchEvent(new Event('scroll')); });
      await pg.waitForFunction(() => !document.getElementById('players').classList.contains('fade'), null, { timeout: 4000 }).catch(() => { throw new Error('the board did not fade back at the top'); });
      await pg.evaluate(() => { document.getElementById('objs').style.paddingBottom = ''; });
    }
  },
  // v0.58 step rows (design guide "Step rows: rules for building objectives"): on every machine, every objective shows exactly once
  // (fresh, mid-multiball, after the multiball), and a board screenshot per machine for the report
  'rows-all': async (J) => {
    const pg = await J.player();
    const COUNT = () => { const d = document.createElement('div'); d.innerHTML = window.__ln.objHtml(); const c = {};
      d.querySelectorAll('[data-sid]').forEach((e) => { c[e.dataset.sid] = (c[e.dataset.sid] || 0) + 1; });
      d.querySelectorAll('.tile:not(.chain)[data-id], .tile[data-pid]').forEach((e) => { const k = e.dataset.id || e.dataset.pid; c[k] = (c[k] || 0) + 1; for (const x of (e.dataset.inc || '').split(',').filter(Boolean)) c[x] = (c[x] || 0) + 1; });
      return window.__ln.S.cm.obj.filter((o) => c[o.id] !== 1).map((o) => `${o.id}\u00d7${c[o.id] || 0}`); };
    const bad = [];
    for (const w of ['classic', 'ed2', 'tour']) {
      const n = await pg.evaluate((w) => window.__ln.boardTest(w, 0), w);
      for (let i = 0; i < n; i++) {
        const name = await pg.evaluate(([w, i]) => { window.__ln.boardTest(w, i); const S = window.__ln.S; S.takes = 0; window.__ln.render(); document.getElementById('machine').scrollTop = 0; return S.cm.board || S.cm.name; }, [w, i]);
        await pg.waitForTimeout(150);
        const fresh = await pg.evaluate(COUNT);
        // v0.59 (Sam): the wizard is the last thing on the board, and no half tile sits alone beside an empty slot while another
        // half tile (not the wizard) comes later; the machine map shows the deck (classics: the standard deck)
        fresh.push(...(await pg.evaluate(() => { const L = window.__ln, S = L.S, wid = new Set(S.cm.obj.filter((o) => o.needs && !o.mini).map((o) => o.id)), out = [];
          const kids = [...document.getElementById('objs').children], isWz = (e) => wid.has(e.dataset.id) || wid.has(e.dataset.pid), full = (e) => e.classList.contains('chain') || e.classList.contains('full');
          if (wid.size && !isWz(kids[kids.length - 1])) out.push('the wizard is not the last tile');
          let odd = false; kids.forEach((e, i) => { if (full(e)) { if (odd && kids.slice(i + 1).some((x) => !full(x) && !isWz(x))) out.push('a half tile sits alone before ' + ((e.querySelector('.chl b') || {}).textContent || 'a full row')); odd = false; } else odd = !odd; });
          L.ui.modal = 'map'; L.showModal(); const d = document.querySelector('#mbox .deckl'); if (!d || d.children.length < 9) out.push('the machine map has no deck'); L.ui.modal = null; L.showModal();
          return out; })));
        // v0.61 (Sam): an EM / SS finale is a Special: the last row is the SPECIAL row (LIGHTS AT n/N), and no Wizard text anywhere on the board
        fresh.push(...(await pg.evaluate(() => { const S = window.__ln.S; if (!['em', 'ss'].includes(S.cm.era) || !S.cm.obj.some((o) => o.needs && !o.mini)) return [];
          const objs = document.getElementById('objs'), last = objs.lastElementChild, out = [];
          if (!last || !last.classList.contains('sprow') || (last.querySelector('.chl b') || {}).textContent !== 'SPECIAL' || !/^LIGHTS AT \d+\/\d+$/.test((last.querySelector('.spq .rh') || {}).textContent || '')) out.push('the last row is not the SPECIAL row');
          if (/wizard/i.test(objs.textContent)) out.push('the word Wizard is on an ' + S.cm.era.toUpperCase() + ' board'); return out; })));
        // v0.59: a wizard multiball waits as the two-line row with its three step cards inside the width
        fresh.push(...(await pg.evaluate(() => { const S = window.__ln.S; if (!S.cm.obj.some((o) => o.needs && !o.mini && S.cm.obj.some((x) => x.jp && x.jpOf === o.id))) return []; const t = document.querySelector('#objs .tile.wzrow.wzwait'); if (!t) return ['no two-line wizard row'];
          const tr = t.getBoundingClientRect(), ms = [...t.querySelectorAll('.wzc .chm')]; return ms.length !== 3 ? ['wizard row has ' + ms.length + ' step cards'] : ms.some((m) => m.getBoundingClientRect().right > tr.right + 0.5 || m.querySelector('.os,.mos').getBoundingClientRect().right > m.getBoundingClientRect().right + 0.5) ? ['wizard step cards do not fit the width'] : []; })));
        await J.shot(pg, `Board: ${name}`);
        // mid-multiball: the first multiball row started, two jackpots in (the super lit where there is one)
        const mid = await pg.evaluate((C) => { const L = window.__ln, S = L.S, p = S.players.find((x) => !x.bot); const m = S.cm, mb = m.obj.find((o) => o.mb); if (!mb) return null;
          let o = mb; const chain = []; while (o) { chain.unshift(o); o = o.after && m.obj.find((x) => x.id === o.after); } chain.forEach((x) => { p.done[x.id] = 1; });
          p.mbLeft = 1; S.mbOn = { [mb.id]: 1 }; S.mbId = mb.id; S.jpN = { [mb.id]: 2 }; S.sjN = { [mb.id]: 0 }; L.render(); return new Function('return (' + C + ')()')(); }, COUNT.toString());
        const post = await pg.evaluate((C) => { const L = window.__ln, S = L.S, p = S.players.find((x) => !x.bot); if (!p.mbLeft) return null; L.resetMbRows(); p.mbLeft = 0; S.mbOn = {}; L.render(); return new Function('return (' + C + ')()')(); }, COUNT.toString());
        // the wizard multiball running (machines whose wizard has jackpots)
        const wzr = await pg.evaluate((C) => { const L = window.__ln, S = L.S, p = S.players.find((x) => !x.bot); const w = S.cm.obj.find((o) => o.needs && !o.mini && S.cm.obj.some((x) => x.jp && x.jpOf === o.id)); if (!w) return null;
          p.done[w.id] = 1; p.mbLeft = 1; S.mbOn = { [w.id]: 1 }; S.jpN = { [w.id]: 1 }; S.sjN = { [w.id]: 0 }; L.render(); const r = new Function('return (' + C + ')()')(); const top = document.querySelector('#objs > .tile'); if (!top || !top.classList.contains('wzrow')) r.push('wizard row not at the top'); return r; }, COUNT.toString());
        if (wzr) { await pg.evaluate(() => { document.getElementById('machine').scrollTop = 0; }); await pg.waitForTimeout(100); if (i === 0 || name === 'Rocket Speedway') await J.shot(pg, `Wizard running: ${name}`); }
        for (const [st, r] of [['fresh', fresh], ['mid-multiball', mid], ['after multiball', post], ['wizard running', wzr]]) if (r && r.length) bad.push(`${name} (${st}): ${r.join(', ')}`);
      }
    }
    if (bad.length) throw new Error('objectives not shown exactly once: ' + bad.join(' | '));
  },
  // v0.59 (Sam's option 2): the reward box is one line, a mode's bonus is a red line under the name, tags stack beside the shots or
  // take their own line under them; nothing on a half tile overlaps at 360, 390 and 412px; five shots fit a half tile
  'tile-tags': async (J) => {
    const pg = await J.player();
    const OV = () => { const ov = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5; const bad = [];
      document.querySelectorAll('#objs .tile.ftl').forEach((t) => { const tags = [...t.querySelectorAll('.ft>.k>*')].map((e) => e.getBoundingClientRect()), cubes = [...t.querySelectorAll('.ft>.os .sl')].map((e) => e.getBoundingClientRect()), pts = t.querySelector(':scope>.pts').getBoundingClientRect(), tr = t.getBoundingClientRect(), nm = t.dataset.id;
        if (t.querySelector('.pts em')) bad.push(nm + ': reward box still has the bonus in it');
        tags.forEach((a, i) => { if (ov(a, pts)) bad.push(nm + ' tag/points'); cubes.forEach((c) => { if (ov(a, c)) bad.push(nm + ' tag/cube'); }); tags.forEach((c, j) => { if (j > i && ov(a, c)) bad.push(nm + ' tag/tag'); }); if (a.right > tr.right) bad.push(nm + ' tag outside'); });
        cubes.forEach((c) => { if (ov(c, pts)) bad.push(nm + ' cube/points'); if (c.right > tr.right - 2) bad.push(nm + ' cube outside'); }); }); return bad; };
    const bad = [];
    for (const k of ['fog', 'garrison']) for (const w of [360, 390, 412]) {
      await pg.setViewportSize({ width: w, height: 844 });
      await pg.evaluate((k) => window.__ln.tourTest(k), k);
      await pg.waitForFunction(() => window.__ln.S.phase === 'play' && document.querySelector('#objs .tile'), null, { timeout: 10000 });
      await pg.evaluate(() => { const L = window.__ln, S = L.S; S.cur = S.players.findIndex((p) => !p.bot); S.takes = 0; S.flips = 1; S.skillLive = true; L.ui.modal = null; L.showModal(); L.render(); document.getElementById('machine').scrollTop = 0; });
      await pg.waitForTimeout(500);
      const r = await pg.evaluate(OV); if (r.length) bad.push(`${k} ${w}px: ${r.join(', ')}`);
      if (k === 'fog') { const sub = await pg.evaluate(() => { const t = document.querySelector('#objs .tile.ftl[data-id=m1]'); return t && t.querySelector('.bsub') ? { txt: t.querySelector('.bsub').textContent, pts: t.querySelector('.pts').textContent } : null; }); if (!sub || !/^\+\S+ bonus$/.test(sub.txt) || /bonus/.test(sub.pts)) bad.push('Lost in the Fog: no red bonus line under the name: ' + JSON.stringify(sub)); }
      if (w === 390) await J.shot(pg, `Tile tags: ${k}`);
    }
    // v0.59 (Sam's turn highlight A): the gold frame follows whoever's turn it is; your own box keeps only a light gold name
    const hl = async (c) => pg.evaluate((c) => { const L = window.__ln, S = L.S; S.cur = c; S.phase = 'play'; L.render(); const me = S.players.findIndex((p) => !p.bot), on = document.querySelector(`#players .bsc[data-pl="${c}"]`), mine = document.querySelector(`#players .bsc[data-pl="${me}"]`);
      return { on: on.classList.contains('on'), onShadow: getComputedStyle(on).boxShadow, me: me === c ? null : { shadow: getComputedStyle(mine).boxShadow, bg: getComputedStyle(mine).backgroundColor, name: getComputedStyle(mine.querySelector('.bn')).color } }; }, c);
    const bot = await pg.evaluate(() => window.__ln.S.players.findIndex((p) => p.bot)); const hb = await hl(bot);
    if (!hb.on || !/243, 181, 48/.test(hb.onShadow) || /243, 181, 48/.test(hb.me.shadow) || hb.me.bg !== 'rgb(11, 14, 29)' || hb.me.name !== 'rgb(255, 224, 138)') throw new Error('on a bot\'s turn the gold frame should be on the bot and only your name gold: ' + JSON.stringify(hb));
    await pg.waitForTimeout(300); await J.shot(pg, 'Turn highlight: a bot is up');
    const hm = await hl(await pg.evaluate(() => window.__ln.S.players.findIndex((p) => !p.bot))); if (!hm.on || !/243, 181, 48/.test(hm.onShadow)) throw new Error('on your turn the gold frame should be on you: ' + JSON.stringify(hm));
    // five shots (the most an objective may have) fit a half tile at 360px
    await pg.setViewportSize({ width: 360, height: 844 });
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.cm.obj.find((o) => o.id === 'm1').r = ['LO', 'LR', 'RR', 'RO', 'SC']; L.render(); });
    await pg.waitForTimeout(400);
    const r5 = await pg.evaluate(OV); if (r5.length) bad.push('five shots at 360px: ' + r5.join(', '));
    await J.shot(pg, 'Tile tags: five shots in a half tile at 360px');
    if (bad.length) throw new Error('objective tiles overlap: ' + bad.join(' | '));
  },
  // v0.58 Rocket Speedway: one Green row through the super, it stays during the multiball with x n, both lit = tap the step,
  // it resets after the ball; Restart has its own row and jackpot; the bank chooser; the tilt guard
  'mb-banner': async (J) => {
    // v0.62 (Sam): a multiball shows the full-screen MULTIBALL banner and the scoreboard panel's call-out, and the banner
    // and its bouncing balls stay clear of the buttons at the bottom, like the other banners
    const pg = await J.player({ settings: { tutDone: true } });
    await pg.evaluate(() => window.__ln.tourTest('speedway'));
    await pg.waitForFunction(() => window.__ln.S.phase === 'play' && document.querySelector('#objs .tile.chain'), null, { timeout: 10000 });
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.cur = S.players.findIndex((p) => !p.bot); S.takes = 0; S.flips = 1; const p = S.players[S.cur]; p.done.q1 = 1; p.done.q2 = 1; p.hand = ['LR', 'RR']; L.ui.modal = null; L.showModal(); L.render(); document.getElementById('machine').scrollTop = 0; });
    await pg.waitForTimeout(600);
    await tap(pg, '#objs .tile.chain.ready');
    let hero = false, panel = false, shot = false;
    for (let i = 0; i < 40 && !(hero && panel && shot); i++) {
      const s = await pg.evaluate(() => {
        const btns = [...document.querySelectorAll('#app .actions button')].filter((b) => !b.hidden && b.offsetParent).map((b) => b.getBoundingClientRect().top);
        const top = btns.length ? Math.min(...btns) : innerHeight;
        const h = [...document.querySelectorAll('#fx .hero:not(.quiet)')].find((e) => /MULTIBALL/.test(e.textContent));
        const host = document.querySelector('#fx .erafx .erahost');
        const over = [h, ...document.querySelectorAll('#fx .ballp')].filter(Boolean).map((e) => ({ c: e.className, b: Math.round(e.getBoundingClientRect().bottom) })).filter((x) => x.b > top + 2);
        return { hero: !!h, panel: !!host && /multiball/i.test(host.textContent || ''), over, top: Math.round(top) };
      });
      if (s.over.length) throw new Error(`the multiball banner reaches the buttons (buttons start at ${s.top}): ` + JSON.stringify(s.over));
      hero = hero || s.hero; panel = panel || s.panel;
      if (s.hero && !shot) { await J.shot(pg, 'Multiball: full-screen banner above the buttons, call-out in the scoreboard'); shot = true; }
      await pg.waitForTimeout(100);
    }
    if (!hero) throw new Error('no full-screen MULTIBALL banner after shooting the multiball');
    if (!panel) throw new Error('the scoreboard panel did not call out the multiball');
  },
  'rows-speedway': async (J) => {
    const pg = await J.player();
    await pg.evaluate(() => window.__ln.tourTest('speedway'));
    await pg.waitForFunction(() => window.__ln.S.phase === 'play' && document.querySelector('#objs .tile.chain'), null, { timeout: 10000 });
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.cur = S.players.findIndex((p) => !p.bot); S.takes = 0; S.flips = 1; L.ui.modal = null; L.showModal(); L.render(); document.getElementById('machine').scrollTop = 0; });
    await pg.waitForTimeout(300);
    const rows = await pg.evaluate(() => [...document.querySelectorAll('#objs .tile.chain')].filter((t) => /MULTIBALL/.test(t.querySelector('.chl').textContent)).map((t) => [t.querySelector('.chl small') ? t.querySelector('.chl small').textContent : '', [...t.querySelectorAll('.chm')].map((m) => m.querySelector('.chn').textContent.replace('\u2713 ', ''))]));
    if (JSON.stringify(rows) !== JSON.stringify([['Green', ['Qualify', 'Pole Position', 'Green Flag', 'Draft Jackpot', 'Super Jackpot']], ['Pace', ['Caution Flag', 'Pace Car', 'Pace Car Jackpot']]])) throw new Error('Rocket Speedway multiball rows are wrong: ' + JSON.stringify(rows));
    await J.shot(pg, 'Speedway: one Green row, one Pace Car row');
    const green = () => pg.evaluate(() => { const t = document.querySelector('#objs .tile.chain'); return { cls: t.className, steps: [...t.querySelectorAll('.chm')].map((m) => [m.dataset.sid, m.classList.contains('done') ? 'done' : m.classList.contains('cur') ? 'cur' : 'next', m.classList.contains('rdy') ? 1 : 0, ((m.querySelector('.cht') || {}).textContent || '') + '|' + ((m.querySelector('.jpc') || {}).textContent || ''), m.querySelector('.jpc.ok') ? 1 : 0]), n: document.querySelectorAll('#objs .tile.chain').length }; });
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.done.q1 = 1; p.done.q2 = 1; p.hand = ['LR', 'RR']; L.act('obj', 'mb'); });
    await pg.waitForTimeout(1800);
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['LR', 'RR', 'SP']; L.ui.modal = null; L.showModal(); L.render(); document.getElementById('machine').scrollTop = 0; });
    await pg.waitForTimeout(300);
    let g = await green();
    if (g.steps.slice(0, 3).some((x) => x[1] !== 'done') || g.steps[3][1] !== 'cur' || g.steps[3][3] !== '|' || g.steps[4][1] !== 'next' || g.steps[4][3] !== '|') throw new Error('during the multiball the Green row should keep its steps done with the jackpot current and no tags: ' + JSON.stringify(g));
    await J.shot(pg, 'Speedway: multiball live, Draft Jackpot in the same row');
    for (let k = 0; k < 2; k++) { await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['LR', 'RR']; L.render(); }); await pg.waitForTimeout(150); await tap(pg, '#objs .tile.chain.ready'); await pg.waitForTimeout(1700);
      if (!k) { await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['LR', 'RR', 'SP']; L.ui.modal = null; L.showModal(); L.render(); document.getElementById('machine').scrollTop = 0; const c = document.querySelector('#objs .chs'), m = c.querySelector('.chm[data-sid=jp]'); c.scrollLeft = m.offsetLeft - c.offsetLeft - 22; }); await pg.waitForTimeout(300);
        g = await green(); if (g.steps[3][3] !== '|\u00d72' || g.steps[4][3] !== '|1/2 JPs' || g.steps[4][4]) throw new Error('after one jackpot: x2 on the jackpot, 1/2 JPs on the super: ' + JSON.stringify(g));
        await J.shot(pg, 'Speedway: Draft Jackpot x2, Super 1/2 JPs'); } }
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['LR', 'RR', 'UF', 'TY', 'LO']; L.ui.modal = null; L.showModal(); L.render(); document.getElementById('machine').scrollTop = 0; });
    await pg.waitForTimeout(400);
    g = await green();
    if (!/pick/.test(g.cls) || g.steps[3][2] !== 1 || g.steps[4][2] !== 1 || g.steps[3][3] !== '|\u00d73' || g.steps[4][3] !== '|2/2 JPs' || !g.steps[4][4]) throw new Error('jackpot x3 and the super should both be lit in the row: ' + JSON.stringify(g));
    await J.shot(pg, 'Speedway: jackpot x3 and super both lit, tap a step card');
    const ms0 = await pg.evaluate(() => window.__ln.S.players[window.__ln.S.cur].ms);
    await pg.evaluate(() => { const t = document.querySelector('#objs .tile.chain.pick'); t.querySelector('.chlw').click(); });
    await pg.waitForTimeout(400);
    if ((await pg.evaluate(() => window.__ln.S.players[window.__ln.S.cur].ms)) !== ms0) throw new Error('a tap on the row (not on a step card) scored while two steps were lit');
    await tap(pg, '#objs .chm.rdy[data-id="sj"]'); await pg.waitForTimeout(1800);
    const after = await pg.evaluate(() => ({ sjN: window.__ln.S.sjN.mb, jpN: window.__ln.S.jpN.mb }));
    if (after.sjN !== 1 || after.jpN !== 0) throw new Error('tapping the super step card did not collect the super: ' + JSON.stringify(after));
    await pg.evaluate(() => { const L = window.__ln; L.render(); document.getElementById('machine').scrollTop = 0; }); await pg.waitForTimeout(300);
    await J.shot(pg, 'Speedway: super collected, jackpots back to x1');
    // the ball ends: the Green row starts again
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.drained = true; L.act('end'); });
    await pg.waitForTimeout(600);
    const reset = await pg.evaluate(() => { const S = window.__ln.S, p = S.players.find((x) => !x.bot); return { q1: !!p.done.q1, q2: !!p.done.q2, mb: !!p.done.mb, ever: !!(p.ever && p.ever.mb) }; });
    if (reset.q1 || reset.q2 || reset.mb || !reset.ever) throw new Error('the Green row did not start again after the multiball ball: ' + JSON.stringify(reset));
    // Restart: its own row with its own jackpot
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.cur = S.players.findIndex((p) => !p.bot); const p = S.players[S.cur]; S.drained = false; S.tilted = false; S.tiltWait = false; S.takes = 0; S.flips = 1; S.recap = null; p.hand = ['DT', 'DT', 'TY']; L.act('obj', 'c1'); });
    await pg.waitForTimeout(1500);
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['UF', 'TY', 'RR']; L.act('obj', 'mb2'); });
    await pg.waitForTimeout(1800);
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['UF', 'LR']; L.ui.modal = null; L.showModal(); L.render(); document.getElementById('machine').scrollTop = 0; });
    await pg.waitForTimeout(300);
    const rs = await pg.evaluate(() => { const t = [...document.querySelectorAll('#objs .tile.chain')][1]; return { ready: t.classList.contains('ready'), id: t.dataset.id, txt: t.textContent }; });
    if (!rs.ready || rs.id !== 'jp2') throw new Error('the Pace Car row should light its own jackpot: ' + JSON.stringify(rs));
    await J.shot(pg, 'Speedway: Pace Car multiball with its own jackpot');
    // the wizard is a multiball: once started it's a full-width row at the top with its jackpot and super
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.ever = Object.assign(p.ever || {}, { mb2: 1, b3: 1 }); p.done.ps = 1; p.done.rc = 1; p.hand = ['LO', 'LR', 'RR', 'RO', 'TY']; L.render(); });
    await pg.waitForTimeout(200);
    // v0.59 (Sam's option B): before it runs, the wizard is a two-line row: n/N with a chip per mode, then the start, Jackpot and
    // Super cards side by side (no swiping); the start lights when every mode is done, the jackpots stay locked
    const wt = await pg.evaluate(() => { const t = document.querySelector('#objs .tile.wzrow.wzwait'); if (!t) return null; const m = document.getElementById('machine'); m.scrollTop += t.getBoundingClientRect().top - m.getBoundingClientRect().top - 150; const c = t.querySelector('.wzc'), tr = t.getBoundingClientRect();
      return { ready: t.classList.contains('ready'), id: t.dataset.id, req: t.querySelector('.wzreq .rh').textContent, chips: [...t.querySelectorAll('.wzreq .rl span')].map((s) => s.className + ':' + s.textContent), steps: [...t.querySelectorAll('.chm')].map((m) => m.dataset.sid + ':' + m.className.replace('chm ', '') + ':' + m.querySelector('.chn').textContent), fit: c.scrollWidth <= c.clientWidth + 1 && [...t.querySelectorAll('.chm')].every((m) => m.getBoundingClientRect().right <= tr.right) }; });
    if (!wt || !wt.ready || wt.id !== 'wz' || wt.req !== '4/4' || wt.chips.length !== 4 || wt.chips.some((x) => !/^ok:\u2713/.test(x)) || JSON.stringify(wt.steps) !== JSON.stringify(['wz:cur rdy mbst:Checkered Flag', 'wj:next lk:Jackpot', 'ws:next lk:Super']) || !wt.fit) throw new Error('the ready wizard should be the two-line row: 4/4, every mode ticked, the start lit, Jackpot and Super locked, all in the width: ' + JSON.stringify(wt));
    await pg.waitForTimeout(300); { const f = await pg.evaluate(AUDIT); const wb = f.filter((x) => /wz|chm|wzreq|rl/.test(x.sel)); if (wb.length) throw new Error('the wizard row has text under WCAG AA: ' + JSON.stringify(wb)); }
    await J.shot(pg, 'Speedway: wizard ready (two-line row)');
    await tap(pg, '#objs .tile.wzrow.wzwait.ready'); await pg.waitForTimeout(1900);
    if (!(await pg.evaluate(() => { const S = window.__ln.S; return !!(S.mbOn && S.mbOn.wz); }))) throw new Error('tapping the lit wizard row did not start the wizard multiball');
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['LO', 'RO']; L.ui.modal = null; L.showModal(); L.render(); }); await pg.waitForTimeout(150);
    await tap(pg, '#objs .tile.chain.wzrow.ready'); await pg.waitForTimeout(1800);
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['LO', 'RO', 'TY']; L.ui.modal = null; L.showModal(); L.render(); document.getElementById('machine').scrollTop = 0; const c = document.querySelector('#objs .wzrow .chs'), m = c.querySelector('.chm[data-sid=wj]'); c.scrollLeft = m.offsetLeft - c.offsetLeft - 22; }); await pg.waitForTimeout(300);
    const wr = await pg.evaluate(() => { const t = document.querySelector('#objs > .tile'); return { wz: t.classList.contains('wzrow'), head: t.querySelector('.chl').textContent, steps: [...t.querySelectorAll('.chm')].map((m) => m.dataset.sid + ':' + (m.classList.contains('done') ? 'done' : m.classList.contains('cur') ? 'cur' : 'next') + ':' + ((m.querySelector('.jpc') || {}).textContent || '')) }; });
    if (!wr.wz || !/WIZARD/i.test(wr.head) || JSON.stringify(wr.steps) !== JSON.stringify(['wz:done:', 'wj:cur:\u00d72', 'ws:next:1/2 JPs'])) throw new Error('the running wizard should be the top row: start done, Wizard Jackpot x2, Wizard Super 1/2 JPs: ' + JSON.stringify(wr));
    await J.shot(pg, 'Speedway: wizard multiball running at the top');
    // bank chooser: two different sets of 3 could pay for Qualify (one Toy)
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['PB', 'PB', 'PB', 'DT', 'DT', 'DT']; S.lane = []; S.laneV = []; L.render(); });
    await pg.waitForTimeout(200);
    await tap(pg, '#objs .tile.chain.ready[data-id="q1"]');
    await must(pg, '#mbox .bkopt[data-bt]', 'the bank chooser', 4000);
    const opts = await pg.evaluate(() => [...document.querySelectorAll('#mbox .bkopt[data-bt]')].map((e) => [e.dataset.bt, e.classList.contains('best') ? 1 : 0]));
    if (opts.length !== 2 || opts.filter((x) => x[1]).length !== 1) throw new Error('the bank chooser should offer both sets with one recommended: ' + JSON.stringify(opts));
    await J.shot(pg, 'Bank shot: choose which 3 cards');
    const pickT = opts.find((x) => !x[1])[0];
    // LN-102: a real tap on the option's card pictures (most of the option), not a click sent to the option itself
    const at = await pg.evaluate((t) => { const e = document.querySelector(`#mbox .bkopt[data-bt="${t}"] .bkrow`); if (!e) return null; e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, pickT);
    if (!at) throw new Error('the bank option has no card pictures');
    await pg.mouse.click(at[0], at[1]); await pg.waitForTimeout(1500);
    const hand = await pg.evaluate(() => window.__ln.S.players[window.__ln.S.cur].hand.slice());
    if (hand.includes(pickT) || hand.length !== 3) throw new Error(`picking the ${pickT} set did not trade those cards: ` + JSON.stringify(hand));
    // tilt guard: after a tilt a tap on a Return Lane does nothing and the card stays
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur]; p.hand = ['RL', 'LZ', 'TY']; S.warn = 3; S.tilted = true; S.tiltWait = true; S.drained = true; L.render(); });
    await pg.waitForTimeout(200);
    const arrows = await pg.evaluate(() => document.querySelectorAll('#hand .cardx.suggest').length);
    await tap(pg, '#hand .cardx[data-i="0"]'); await pg.waitForTimeout(300);
    const kept = await pg.evaluate(() => ({ hand: window.__ln.S.players[window.__ln.S.cur].hand.slice(), sel: window.__ln.S.sel.length }));
    if (arrows || kept.hand.length !== 3 || kept.sel) throw new Error('after a tilt the hand should be locked (no arrows, no use, no select): ' + JSON.stringify({ arrows, kept }));
    await J.shot(pg, 'Tilt: hand taps do nothing, Return Lane kept');
  },
  // ---- v0.60 Quick play (Sam's design 2): the flyer deck, the dock's bots and coin, Random that stays random, era chips,
  // locked tour machines that can't start, the high scores on the back of a card, all on one screen with no scrolling
  'quick-deck': async (J) => {
    const pg = await J.player({ beta: true });
    await tap(pg, '.c-play'); await must(pg, '.c-quick .qmf.rnd', 'Random on the table'); await pg.waitForTimeout(600);
    await tap(pg, '.c-quick .qmf'); await must(pg, '.m-scr .c-grid .pst.rnd.sel', 'All machines with Random picked'); await pg.waitForTimeout(600);
    await J.shot(pg, 'All machines');
    // a tile grows into its card: on one screen, no page scroll, the button inside the window, nothing left behind by the animation
    const k = await pg.evaluate(() => document.querySelector('.c-grid [data-cmach]:not(.lk)').dataset.cmach);
    await tap(pg, `[data-cmach="${k}"]`); await must(pg, `.fpop .fly.on[data-fk="${k}"]`, 'the card for the tile you tapped'); await pg.waitForTimeout(700);
    const fit = await pg.evaluate(() => { const c = document.querySelector('#fact .c-btn').getBoundingClientRect(), f = document.querySelector('.fdeck .fly.on').getBoundingClientRect(), b = document.querySelector('.fdeck .fly.on .fbd').getBoundingClientRect(), t = document.querySelector('.fpop .c-top').getBoundingClientRect(); return { btn: c.bottom <= innerHeight && c.top >= f.bottom - 1, card: f.top >= t.bottom - 1, mid: Math.abs(f.left + f.width / 2 - innerWidth / 2) < 3, text: b.top > f.top + 60, left: document.querySelectorAll('.g-old,.g-fly,.g-hide').length }; });
    if (!fit.btn || !fit.card || !fit.mid || !fit.text || fit.left) throw new Error('the card does not fit the screen: ' + JSON.stringify(fit));
    await J.shot(pg, 'A machine card');
    // flip it to its high scores and back
    await tap(pg, '.fdeck .fly.on .fa'); await must(pg, '.fdeck .fly.on.flipped .fback .fbt [aria-selected=true]', 'the high scores on the back'); await pg.waitForTimeout(700);
    await J.shot(pg, 'Machine card: high scores');
    await tap(pg, '.fdeck .fly.on .fback .fbl'); await pg.waitForFunction(() => !document.querySelector('.fdeck .fly.flipped'), null, { timeout: 3000 }).catch(() => { throw new Error('a tap did not flip the card back'); });
    // swipe to the next machine, then All machines: back on the grid, that tile in view
    const k2 = await pg.evaluate(() => { const n = document.querySelector('.fdeck .fly.on').nextElementSibling; n.querySelector('.fbd').click(); return n.dataset.fk; });
    await pg.waitForFunction((x) => document.querySelector('.fdeck .fly.on')?.dataset.fk === x, k2, { timeout: 5000 }); await pg.waitForTimeout(900);
    await tap(pg, '.fx'); await pg.waitForFunction(() => !document.querySelector('.fpop'), null, { timeout: 3000 }).catch(() => { throw new Error('All machines did not go back to the grid'); }); await pg.waitForTimeout(700);
    if (!(await pg.evaluate((x) => { const r = document.querySelector(`[data-cmach="${x}"]`).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; }, k2))) throw new Error('the machine you left is not in view on the grid');
    // eras filter the grid, Random stays first
    await tap(pg, '[data-cera=em]'); const eras = await pg.evaluate(() => [...document.querySelectorAll('.c-grid [data-cmach]')].map((f) => window.__ln.tnEntry(f.dataset.cmach).era));
    if (!eras.length || eras.some((e) => e !== 'em') || !(await pg.$('.c-grid .pst.rnd:first-child'))) throw new Error('EM did not filter the grid: ' + JSON.stringify(eras));
    await tap(pg, '[data-cera=all]');
    const cut = await pg.evaluate(() => [...document.querySelectorAll('.c-grid .pst-n')].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent)); if (cut.length) throw new Error('names cut off in the grid: ' + cut.join(', '));
    // Play this machine: the table has it, and the night starts on it
    await tap(pg, `[data-cmach="${k}"]`); await must(pg, '[data-h=cplaym]', 'Play this machine'); await pg.waitForTimeout(700); await tap(pg, '[data-h=cplaym]');
    await must(pg, `.c-quick .qmf[data-mp="${k}"]`, 'the picked machine on the table'); await pg.waitForTimeout(700);
    await must(pg, '.c-coinbtn.start', 'PRESS START'); await tap(pg, '[data-h=cgo]'); await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 });
    const got = await pg.evaluate(() => ({ k: window.__ln.S.cm.key, n: window.__ln.S.cm.name, p: window.__ln.S.players.length, m: (window.__ln.S.mnames || []).length }));
    if (got.k !== k || got.p !== 2 || got.m !== 1) throw new Error('the night did not start on the picked machine vs 1 bot: ' + JSON.stringify(got) + ' wanted ' + k);
  },
  // the five newest machines (newMachines.ts): on the beta only, and played on this phone even when bot games go to the server
  'new-five': async (J) => {
    const keys = ['hoops', 'pins', 'hurry', 'falls', 'pond'];
    const pg = await J.player({ beta: true, server: true, signIn: 780 + ++userN });
    const posts = []; pg.on('request', (r) => { if (r.url().includes('/api/results')) posts.push(r.url()); });
    const posters = await pg.evaluate(() => [...document.querySelectorAll('.hdeck [data-pk]')].map((p) => p.dataset.pk));
    if (keys.some((k) => !posters.includes(k))) throw new Error('not all five are among the posters on Home: ' + JSON.stringify(posters));
    await tap(pg, '#home [data-h=cmachines]'); await must(pg, '.m-scr .c-grid [data-cmach]', 'All machines'); await pg.waitForTimeout(700);
    for (const k of keys) {
      await must(pg, `.c-grid [data-cmach="${k}"] .mbg.new`, k + ' in the grid, marked NEW');
      await tap(pg, `.c-grid [data-cmach="${k}"]`); await must(pg, `.fpop .fly.on[data-fk="${k}"]`, 'the card for ' + k); await pg.waitForTimeout(700);
      await J.shot(pg, 'New machine card: ' + k);
      await tap(pg, '.fx'); await pg.waitForFunction(() => !document.querySelector('.fpop'), null, { timeout: 3000 }); await pg.waitForTimeout(700);
    }
    await tap(pg, '.c-grid [data-cmach="falls"]'); await must(pg, '[data-h=cplaym]', 'Play this machine'); await pg.waitForTimeout(700); await tap(pg, '[data-h=cplaym]');
    await must(pg, '.c-quick .qmf[data-mp="falls"]', 'the picked machine on the table'); await pg.waitForTimeout(700);
    await tap(pg, '[data-h=cgo]'); await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 });
    await pg.waitForTimeout(1500);
    const got = await pg.evaluate(() => ({ k: window.__ln.S.cm.key, net: window.__ln.NET.mode || null }));
    if (got.k !== 'falls' || got.net) throw new Error('the night did not start on this phone on Reversing Falls: ' + JSON.stringify(got));
    await J.shot(pg, 'Reversing Falls table');
    await playUntil(pg, async (st) => st === 'over', { limit: 6000 });
    await pg.waitForTimeout(2500);
    if (posts.length) throw new Error('a new machine\u2019s score was posted (' + posts.length + ' posts)');
    const live = await J.player();
    const onHome = await live.evaluate(() => [...document.querySelectorAll('.hdeck [data-pk]')].map((p) => p.dataset.pk));
    await tap(live, '#home [data-h=cmachines]'); await must(live, '.m-scr .c-grid [data-cmach]', 'All machines on the live game');
    const listed = await live.evaluate((ks) => ks.filter((k) => document.querySelector(`.c-grid [data-cmach="${k}"]`) || window.__ln.tnEntry(k)), keys);
    if (listed.length || keys.some((k) => onHome.includes(k))) throw new Error('the live game lists new machines: ' + JSON.stringify([listed, onHome]));
  },
  'quick-random': async (J) => {
    // Random stays random: pick it, three bots from the dock's seats, start; the slot is still random afterwards
    const pg = await J.player();
    await tap(pg, '.c-play'); await must(pg, '.c-quick', 'Tonight');
    await tap(pg, '.qmf[data-h=cqpick]'); await must(pg, '.c-grid .pst.rnd', 'All machines'); await pg.waitForTimeout(600);
    await tap(pg, '.c-grid .pst.rnd'); await must(pg, '.c-quick .qmf.rnd', 'Random on the table'); await pg.waitForTimeout(600);
    for (const n of [2, 3]) { await tap(pg, '[data-cseat=open]'); await must(pg, '[data-h=seatbot]', 'Fill a seat'); await tap(pg, '[data-h=seatbot]'); await pg.waitForFunction((x) => window.__ln.ui.tn.bots === x, n, { timeout: 3000 }); }
    await J.shot(pg, 'Random vs 3 bots');
    await must(pg, '.c-coinbtn.start', 'PRESS START'); await tap(pg, '[data-h=cgo]');
    await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 }).catch(() => { throw new Error('the random night did not start'); });
    const got = await pg.evaluate(() => ({ p: window.__ln.S.players.length, m: (window.__ln.S.mnames || []).length, q: window.__ln.ui.tn.q, saved: JSON.parse(localStorage.getItem('ln_tonight') || '{}').q ?? null }));
    if (got.p !== 4 || got.m !== 1 || got.q !== null) throw new Error('Random vs 3 bots did not start or did not stay random: ' + JSON.stringify(got));
  },
  // v0.61 (Sam's Special option A): Uptown Steps (EM) shows its Special as the last full-width row: LIGHTS AT 0/3 with a chip per
  // objective, the step card with a dark SPECIAL lamp and +1 CREDIT; lit and payable it turns gold with the lamp on; collecting it
  // scores, says +1 CREDIT, puts a credit on this phone's coin bar (PRESS START spends it) and relights (its objectives un-tick)
  'special-em': async (J) => {
    const pg = await J.player({ beta: true });
    await pg.evaluate(() => window.__ln.tourTest('steps'));
    await pg.waitForFunction(() => window.__ln.S.phase === 'play' && document.querySelector('#objs .tile'), null, { timeout: 10000 });
    const setup = () => { const L = window.__ln, S = L.S; S.cur = S.players.findIndex((p) => !p.bot); S.takes = 0; S.flips = 1; L.ui.modal = null; L.showModal(); L.render(); };
    await pg.evaluate(setup); await pg.waitForTimeout(400);
    const look = () => { const objs = document.getElementById('objs'), row = objs.querySelector('.tile.sprow'), last = objs.lastElementChild;
      return { row: !!row, last: !!row && last === row, lab: row && row.querySelector('.chl b').textContent, req: row && row.querySelector('.spq .rh').textContent, chips: row ? [...row.querySelectorAll('.spq .c')].map((c) => c.textContent) : [], ok: row ? row.querySelectorAll('.spq .c.ok').length : 0,
        sid: objs.querySelectorAll('[data-sid=wz]').length, ids: objs.querySelectorAll('[data-id=wz]').length, lamp: row && row.querySelector('.lamp') ? row.querySelector('.lamp').classList.contains('on') : null, cr: row ? /\+1 CREDIT/.test(row.textContent) : false,
        ready: row ? row.classList.contains('ready') : false, rdy: row ? !!row.querySelector('.chm.rdy[data-sid=wz]') : false, gold: row && row.querySelector('.chm.rdy') ? getComputedStyle(row.querySelector('.chm.rdy')).backgroundColor : '', wizard: /wizard/i.test(objs.textContent) }; };
    const scrollRow = async () => { await pg.evaluate(() => { const r = document.querySelector('#objs .sprow'); if (r) r.scrollIntoView({ block: 'center' }); }); await pg.waitForTimeout(250); };
    let a = await pg.evaluate(look); await scrollRow();
    if (!a.row || !a.last) throw new Error('the Special is not the last row on the board: ' + JSON.stringify(a));
    if (a.lab !== 'SPECIAL' || a.req !== 'LIGHTS AT 0/3' || a.chips.length !== 3 || a.ok || a.lamp !== false || !a.cr || a.ready) throw new Error('unlit Special row is wrong: ' + JSON.stringify(a));
    if (a.sid !== 1 || a.ids !== 1) throw new Error('the Special is not shown exactly once: ' + JSON.stringify(a));
    if (a.wizard) throw new Error('the word Wizard is on an EM board');
    await J.shot(pg, 'Special 0/3 (unlit)');
    // lit and payable: every objective it needs done, its shots in hand
    await pg.evaluate(() => { const L = window.__ln, S = L.S, p = S.players[S.cur], o = S.cm.obj.find((x) => x.id === 'wz'); for (const k of ['s1', 's2', 's3', 's4', 'm1', 'm2', 'r2']) p.done[k] = 1; p.hand = o.r.slice(); S.lane = []; S.laneV = []; L.render(); });
    await pg.waitForTimeout(300); a = await pg.evaluate(look); await scrollRow();
    if (a.req !== 'LIGHTS AT 3/3' || a.ok !== 3 || !a.lamp || !a.ready || !a.rdy) throw new Error('lit Special row is wrong: ' + JSON.stringify(a));
    if (!/rgb\(2[34]\d, 1[6-9]\d, [3-7]\d\)/.test(a.gold)) throw new Error('the lit Special card is not gold: ' + a.gold);
    const bad = await pg.evaluate((src) => new Function('return (' + src + ')()')(), AUDIT.toString().replace("'body *'", "'#objs .sprow *'"));
    if (bad.length) throw new Error('Special row text under WCAG AA: ' + JSON.stringify(bad.slice(0, 3)));
    await J.shot(pg, 'Special lit (gold, lamp on)');
    const ms0 = await pg.evaluate(() => window.__ln.S.players[window.__ln.S.cur].ms);
    await tap(pg, '#objs .tile.sprow.ready');
    await pg.waitForFunction(() => { const S = window.__ln.S; return S.players[S.cur].spcN === 1; }, null, { timeout: 6000 }).catch(() => { throw new Error('tapping the lit Special did not collect it'); });
    await pg.waitForFunction(() => /\+1 CREDIT/.test(document.getElementById('fx').textContent), null, { timeout: 5000 }).catch(() => { throw new Error('no +1 CREDIT call-out after collecting'); });
    const after = await pg.evaluate(() => { const S = window.__ln.S, p = S.players[S.cur]; return { gain: p.ms, bank: localStorage.getItem('ln_spcr'), done: Object.keys(p.done).sort().join(',') }; });
    if (after.gain - ms0 !== 28 || after.bank !== '1') throw new Error('collecting the Special: ' + JSON.stringify(after) + ' from ' + ms0);
    if (!/r2/.test(after.done) || !/s3/.test(after.done) || /s4|m1|m2/.test(after.done)) throw new Error('relight should un-tick only Fort Howe Lookout, Double Bonus and City Market: ' + after.done);
    await pg.waitForTimeout(1600); await pg.evaluate(() => window.__ln.render()); a = await pg.evaluate(look); await scrollRow();
    if (a.req !== 'LIGHTS AT 0/3' || a.ok || a.lamp || a.ready || a.sid !== 1) throw new Error('after collecting, the Special should relight from 0/3: ' + JSON.stringify(a));
    await J.shot(pg, 'Special collected: relights at 0/3');
    // the credit waits on the coin bar: Tonight shows it and PRESS START spends it
    await tap(pg, '#menuBtn'); await pg.waitForTimeout(300); await tap(pg, '#mbox [data-a=home]'); await must(pg, '.c-play', 'home again');
    await tap(pg, '.c-play'); await must(pg, '.c-coinbar', 'Tonight');
    const cb = await pg.evaluate(() => ({ n: (document.querySelector('.l-start .l-won')?.textContent.match(/\d+/) || [''])[0], start: !!document.querySelector('.l-start .c-coinbtn.start[data-h=cgo]') }));
    if (cb.n !== '1' || !cb.start) throw new Error('the won credit is not shown by Press start: ' + JSON.stringify(cb));
    await J.shot(pg, 'Tonight: the credit is in');
    await tap(pg, '[data-h=cgo]'); await pg.waitForFunction(() => window.__ln.S.phase === 'play', null, { timeout: 8000 });
    if ((await pg.evaluate(() => localStorage.getItem('ln_spcr'))) !== '0') throw new Error('PRESS START did not spend the won credit');
  },
  // v0.61: DSEG7 has no letters (and a hairline dot), so short scores like 46.6M put the dot and the unit in the UI font. No
  // element drawn in DSEG7 may hold a letter: the Machines tiles' GC, the flyer front's Grand Champion and the Tonight machine card
  'gc-seg': async (J) => {
    const pg = await J.player({ signIn: 760 + ++userN, beta: true });
    const post = (machine, score) => pg.evaluate(([m, sc]) => fetch('/api/results', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dev: 'chk', r: { kind: 'machine', mode: 'solo', machine: m, score: sc, place: 1, players: 2, lp: 3 } }) }), [machine, score]);
    await post('Chalk It Up', 4660); // a board no other walkthrough uses: 46.6M on a solid-state machine
    const SEG = () => { const out = []; for (const el of document.querySelectorAll('body *')) { if (el.closest('svg')) continue; const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(''); if (!/[A-Za-z]/.test(own)) continue;
      if (/DSEG7/i.test(getComputedStyle(el).fontFamily)) out.push(own.trim().slice(0, 20) + ' in ' + el.tagName.toLowerCase() + '.' + [...el.classList].join('.')); } return out; };
    const bad = [];
    const scan = async (where, sel) => { await pg.waitForFunction((s) => document.querySelector(s), sel, { timeout: 8000 }).catch(() => { throw new Error(where + ': no Grand Champion score shown (' + sel + ')'); });
      for (const x of await pg.evaluate(SEG)) bad.push(where + ': ' + x);
      const t = await pg.evaluate((s) => document.querySelector(s).textContent, sel); if (!/^\d[\d,]*(\.\d+)?[KMB]?$/.test(t)) bad.push(where + ': GC reads ' + t); };
    await pg.evaluate(() => { window.__ln.ui.mbCt = 0; });
    await tap(pg, '[data-h=cmachines]'); await scan('Machines tiles', '[data-cmach=chalkitup] .mgc em'); await J.shot(pg, 'Machines: GC on the tiles');
    await tap(pg, '[data-cmach=chalkitup]'); await scan('Machines pop-up', '.fpop .fly.on .fgc b'); await J.shot(pg, 'Machines pop-up: Grand Champion');
        if (bad.length) throw new Error('letters drawn in the 7-segment font: ' + bad.join(' | '));
  },
  // v0.61 (Sam): the bonus pill (BONUS small on top, value and xN under it) never slides under the warning lamps capsule at 360,
  // 390 and 412px, for values up to 999.9M x5 (Container Port, modern units) and a bonus with its max (Uptown Steps, EM)
  'bonus-fit': async (J) => {
    const pg = await J.player();
    const bad = [];
    for (const [k, pots] of [['port', [0, 9, 450, 3999.6]], ['steps', [3, 12]]]) {
      await pg.evaluate((k) => window.__ln.tourTest(k), k);
      await pg.waitForFunction(() => window.__ln.S.phase === 'play' && document.querySelector('#objs .tile'), null, { timeout: 10000 });
      await pg.evaluate(() => { const L = window.__ln, S = L.S; S.cur = S.players.findIndex((p) => !p.bot); S.takes = 0; S.flips = 1; L.ui.modal = null; L.showModal(); L.render(); });
      for (const w of [360, 390, 412]) {
        await pg.setViewportSize({ width: w, height: 844 });
        for (const pot of pots) for (const m of [1, 5]) {
          const r = await pg.evaluate(([pot, m]) => { const L = window.__ln, S = L.S; S.lane = ['LO']; S.laneV = [pot]; S.kept = 0; S.pot = pot; S.mult = m; S.atMax = 0; L.render(); const bn = document.getElementById('bn'); bn.classList.remove('pop'); bn.getAnimations().forEach((a) => a.finish());
            const a = bn.getBoundingClientRect(), c = document.querySelector('.lanetop .lmid').getBoundingClientRect(), wm = document.getElementById('wm').getBoundingClientRect(), lw = document.getElementById('lanewrap').getBoundingClientRect();
            return { t: bn.textContent, gap: a.left - Math.max(c.right, wm.right), out: a.right - lw.right }; }, [pot, m]);
          if (r.gap < 2 || r.out > 0.5) bad.push(`${k} ${w}px "${r.t}": gap ${r.gap.toFixed(1)}px to the lamps, ${r.out.toFixed(1)}px past the edge`);
        }
        if (k === 'port' && w === 390) await J.shot(pg, 'Bonus 999.9M x5 at 390px');
      }
    }
    if (bad.length) throw new Error('the bonus pill hits the warning lamps: ' + bad.join(' | '));
  },
  // v0.61 (Sam's option A): EM reels get cream commas every 3 places (none before missing leading drums); scores still fit their boxes
  'em-commas': async (J) => {
    const pg = await J.player({ beta: true });
    await pg.evaluate(() => window.__ln.tourTest('ferry'));
    await pg.waitForFunction(() => window.__ln.S.phase === 'play' && document.querySelector('#players .emreel'), null, { timeout: 10000 });
    await pg.evaluate(() => { const L = window.__ln, S = L.S; S.cur = S.players.findIndex((p) => !p.bot); S.takes = 0; L.ui.modal = null; L.showModal(); S.players.forEach((p, i) => { p.ms = [9876.54, 0.5, 2345.01, 45.6][i % 4]; }); L.render(); });
    await pg.waitForTimeout(2600); await pg.evaluate(() => window.__ln.render()); await pg.waitForTimeout(400);
    const r = await pg.evaluate(() => window.__ln.S.players.map((p, i) => { const c = document.querySelector(`#players .bsc[data-pl="${i}"]`), bs = c.querySelector('.bs'), er = c.querySelector('.emreel'); const cr = c.getBoundingClientRect(), br = bs.getBoundingClientRect(), rr = er.getBoundingClientRect();
      return { lbl: er.getAttribute('aria-label'), cm: er.querySelectorAll('.emr-c:not(.emr-blank)').length, over: Math.max(br.right - cr.right, rr.right - cr.right, cr.left - br.left, cr.left - rr.left) }; }));
    // the low digits wiggle (the game's 'dust' 10s), so the check goes by digit count: 7 digits = 2 commas, 5 = 1, 3 = none
    const bad = [], nd = r.map((x) => (x.lbl.match(/\d/g) || []).length).sort().join(',');
    if (nd !== '3,5,7,7') bad.push('scores are not 3, 5, 7 and 7 digits: ' + r.map((x) => x.lbl).join(' / '));
    for (const x of r) { const d = (x.lbl.match(/\d/g) || []).length; if (x.cm !== Math.floor((d - 1) / 3)) bad.push(`${x.lbl}: ${x.cm} commas`); if (x.over > 0.5) bad.push(`${x.lbl} runs ${x.over.toFixed(1)}px past its box`); }
    // the slim bar's static reels carry the same commas
    await pg.evaluate(() => { const m = document.getElementById('machine'); document.getElementById('objs').style.paddingBottom = '600px'; window.__ln.ui.slimHold = 0; m.scrollTop = 300; m.dispatchEvent(new Event('scroll')); });
    await pg.waitForTimeout(700);
    const slim = await pg.evaluate(() => [...document.querySelectorAll('#players .bslim .sp')].map((e) => e.querySelectorAll('.reel .rc').length).sort().join(','));
    if (slim !== '0,1,2,2') bad.push('slim bar commas ' + slim);
    await J.shot(pg, 'EM reels with commas (slim bar)');
    await pg.evaluate(() => { const m = document.getElementById('machine'); m.scrollTop = 0; m.dispatchEvent(new Event('scroll')); }); await pg.waitForTimeout(700);
    await J.shot(pg, 'EM reels with commas');
    if (bad.length) throw new Error('EM reel commas: ' + bad.join(' | '));
  },
  'machines-popup': async (J) => {
    // Machines: a tile opens the flyer pop-up; swipe to the next machine; Play this machine goes to Tonight with it
    const pg = await J.player({ beta: true });
    await tap(pg, '[data-h=cmachines]'); await must(pg, '.c-grid .c-mc .mw svg', 'the machine tiles with art');
    await J.shot(pg, 'Machines: tiles');
    const first = await pg.evaluate(() => document.querySelectorAll('.c-grid [data-cmach]')[3].dataset.cmach);
    await tap(pg, `[data-cmach="${first}"]`); await must(pg, `.fpop .fly.on[data-fk="${first}"]`, 'the pop-up on the tapped machine');
    // LN-237: one way back to the grid, big enough to tap and on screen
    const fx = await pg.evaluate(() => { const L = document.querySelectorAll('.fpop .c-back'), r = L[0] && L[0].getBoundingClientRect(); return { n: L.length, t: L[0]?.textContent || '', ok: !!r && r.height >= 44 && r.top >= 0 && r.left >= 0 }; });
    if (fx.n !== 1 || !/All machines/.test(fx.t) || !fx.ok) throw new Error('the All machines button is missing or too small: ' + JSON.stringify(fx));
    await J.shot(pg, 'Machines: pop-up');
    // swipe: scroll the deck to the next card
    await pg.evaluate(() => { const d = document.querySelector('.fpop .fdeck'), c = d.querySelector('.fly.on').nextElementSibling; d.scrollLeft = c.offsetLeft - (d.clientWidth - c.offsetWidth) / 2; });
    await pg.waitForFunction((f) => window.__ln.ui.cMach && window.__ln.ui.cMach !== f, first, { timeout: 5000 }).catch(() => { throw new Error('swiping did not move to the next machine'); });
    const next = await pg.evaluate(() => window.__ln.ui.cMach);
    const act = await pg.evaluate(() => document.querySelector('#fact [data-h=cplaym]')?.dataset.k || (document.querySelector('#fact .c-lockmsg') ? 'locked' : ''));
    if (act !== next && act !== 'locked') throw new Error('the play button is not for the machine in the middle: ' + act + ' vs ' + next);
    await J.shot(pg, 'Machines: swiped to the next machine');
    await tap(pg, '.fpop [data-h=cmclose]'); await pg.waitForFunction(() => !document.querySelector('.fpop'), null, { timeout: 3000 }).catch(() => { throw new Error('the close button did not close the pop-up'); });
    await tap(pg, '[data-cmach=lighthouse2]'); await must(pg, '.fpop .fly.on[data-fk=lighthouse2]', 'Haunted Lighthouse pop-up');
    await tap(pg, '#fact [data-h=cplaym]'); await must(pg, '.c-quick .qmf:not(.rnd)', 'Tonight with the machine card');
    const q = await pg.evaluate(() => ({ q: window.__ln.ui.tn.q, t: document.querySelector('.c-quick .qmf .qmt').textContent, sub: document.querySelector('.c-coinbtn small').textContent }));
    if (q.q !== 'lighthouse2' || q.t !== 'Haunted Lighthouse' || !q.sub.startsWith('Haunted Lighthouse')) throw new Error('Play this machine did not set Tonight: ' + JSON.stringify(q));
    await J.shot(pg, 'Tonight with the picked machine');
  },
  // LN-108 (Sam's Dec 29 playtest: a friend who joined on an iPhone heard no flips). iPhone Safari only wakes sound inside a tap, and a
  // request made outside a tap can wait for ever. This browser is made to act the same way: a sound from the server asks for audio
  // outside a tap, then a real tap on a menu button must wake the audio and play its chime.
  'audio-wake': async (J) => {
    const pg = await J.player();
    await must(pg, '.c-play', 'the home screen');
    await pg.evaluate(async () => { const c = window.__ln.audioCtx(); await c.resume(); await c.suspend();
      const res = c.resume.bind(c); c.resume = () => { const e = window.event; return e && e.isTrusted && ['touchend', 'pointerup', 'click', 'keydown'].includes(e.type) ? res() : new Promise(() => {}); }; // only inside a real tap, like iOS (Playwright's evaluate counts as user activation, so userActivation can't tell)
      window.__osc = 0; const o = c.createOscillator.bind(c); c.createOscillator = (...a) => { window.__osc++; return o(...a); };
      window.__ln.snd('obj'); });
    await pg.waitForTimeout(900);
    const before = await pg.evaluate(() => ({ osc: window.__osc, st: window.__ln.audio() }));
    if (before.osc || !before.st || before.st.state === 'running') throw new Error('sound woke outside a tap, so this check tests nothing: ' + JSON.stringify(before));
    const r = await pg.evaluate(() => { const e = document.querySelector('.c-play'); e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; });
    await pg.touchscreen.tap(r[0], r[1]); await pg.waitForTimeout(500);
    const a = await pg.evaluate(() => ({ osc: window.__osc, st: window.__ln.audio() }));
    if (!a.st || a.st.state !== 'running' || !a.st.up) throw new Error('a tap did not wake the sound: ' + JSON.stringify(a.st));
    await pg.evaluate(() => window.__ln.snd('obj')); await pg.waitForTimeout(300); // the bell from before the tap was dropped (too old); a new one plays now
    if (!(await pg.evaluate(() => window.__osc))) throw new Error('no chime once the tap woke the sound');
  },
  // LN-109 (Sam's Dec 29 playtest: on Headliner Set five shot cubes and the WIZARD tag shared a line and the cubes shrank and overlapped).
  // On every machine at the smallest phone: every shot cube is square (none narrower than the rest), none overlap, and each stays inside
  // its card or tile. Fresh board, mid-multiball and wizard running.
  'shot-cubes': async (J) => {
    const pg = await J.player();
    const CUBES = () => { const out = [];
      document.querySelectorAll('#objs .os, #objs .mos').forEach((g) => { const box = g.closest('.chm, .tile'); if (!box) return; const br = box.getBoundingClientRect(), nm = box.dataset.sid || box.dataset.id || box.dataset.pid || '?';
        const cs = [...g.querySelectorAll(':scope>.sl')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
        cs.forEach((r, i) => { const q = cs[i - 1];
          if (r.width < r.height - 1) out.push(`${nm} cube ${i + 1} squished (${r.width.toFixed(1)} wide, ${r.height.toFixed(1)} tall)`);
          if (q && r.left < q.right - 0.5 && r.top < q.bottom - 0.5 && r.bottom > q.top + 0.5) out.push(`${nm} cubes ${i} and ${i + 1} overlap`);
          if (r.right > br.right + 0.5) out.push(`${nm} cube ${i + 1} outside its card`); }); });
      return [...new Set(out)]; };
    const bad = [];
    for (const w of ['classic', 'ed2', 'tour']) {
      const n = await pg.evaluate((w) => window.__ln.boardTest(w, 0), w);
      for (let i = 0; i < n; i++) {
        const name = await pg.evaluate(([w, i]) => { window.__ln.boardTest(w, i); const S = window.__ln.S; S.takes = 0; window.__ln.render(); document.getElementById('machine').scrollTop = 0; return S.cm.board || S.cm.name; }, [w, i]);
        await pg.waitForTimeout(120);
        const fresh = await pg.evaluate(CUBES);
        if (await pg.evaluate(() => window.__ln.S.cm.obj.some((o) => o.n === 'Headliner Set'))) {
          await pg.evaluate(() => { const t = document.querySelector('#objs .tile.wzrow') || document.getElementById('objs').lastElementChild; if (t) t.scrollIntoView({ block: 'end' }); }); await pg.waitForTimeout(100);
          await J.shot(pg, `Headliner Set at the smallest phone: ${name}`);
        }
        const mid = await pg.evaluate((C) => { const L = window.__ln, S = L.S, p = S.players.find((x) => !x.bot), m = S.cm, mb = m.obj.find((o) => o.mb); if (!mb) return null;
          let o = mb; while (o) { p.done[o.id] = 1; o = o.after && m.obj.find((x) => x.id === o.after); }
          p.mbLeft = 1; S.mbOn = { [mb.id]: 1 }; S.mbId = mb.id; S.jpN = { [mb.id]: 2 }; S.sjN = { [mb.id]: 0 }; L.render(); return new Function('return (' + C + ')()')(); }, CUBES.toString());
        const wzr = await pg.evaluate((C) => { const L = window.__ln, S = L.S, p = S.players.find((x) => !x.bot); if (p.mbLeft) { L.resetMbRows(); p.mbLeft = 0; S.mbOn = {}; }
          const w = S.cm.obj.find((o) => o.needs && !o.mini && S.cm.obj.some((x) => x.jp && x.jpOf === o.id)); if (!w) return null;
          p.done[w.id] = 1; p.mbLeft = 1; S.mbOn = { [w.id]: 1 }; S.jpN = { [w.id]: 1 }; S.sjN = { [w.id]: 0 }; L.render(); return new Function('return (' + C + ')()')(); }, CUBES.toString());
        for (const [st, r] of [['fresh', fresh], ['mid-multiball', mid], ['wizard running', wzr]]) if (r && r.length) bad.push(`${name} (${st}): ${r.join(', ')}`);
      }
    }
    if (bad.length) throw new Error('squished shot cubes: ' + bad.join(' | '));
  },
  admin: async (J) => {
    const pg = await J.player({ signIn: 1 });
    await pg.goto('http://flippergames.ca/admin'); await pg.waitForTimeout(3500);
    for (const s of ['#feed', '#jny', '#use']) await must(pg, s, 'dashboard section ' + s);
    await J.shot(pg, 'Dashboard');
    await pg.goto('http://flippergames.ca/admin/watch/'); await pg.waitForTimeout(2500);
    await J.shot(pg, 'Watch all tables');
  },
};

// sign in the admin first, so it gets account 1 on the fresh test server
await run('admin', 'desktop', J_LIST.admin);
// small and large phones run side by side; each journey uses its own test accounts
for (const name of ['release-em', 'home-posters', 'look-retired', 'new-player', 'quick-tips', 'bot-night', 'match-initials', 'guest-hold', 'pick-three', 'random-reveal', 'high-scores', 'city-tour', 'challenges', 'online', 'slow-lobby', 'friends', 'tonight-em', 'new-machines-em', 'ready-up-em', 'match-em', 'contrast-em', 'contrast-light-em', 'beta-saves', 'endball-em', 'intro-em', 'logo-em', 'reels-em', 'ff-em', 'collect-em', 'testers-em', 'era-panels-em', 'endscreen-em', 'challenge-board', 'daily-signin', 'daily-posted', 'tour-live-em', 'trophies', 'machine-top5', 'open-doors', 'no-signin-on-load', 'uxbatch-em', 'v057-em', 'endnight-em', 'signin-robust', 'board-fade-em', 'quick-deck', 'new-five', 'quick-random', 'machines-popup', 'special-em', 'gc-seg', 'em-commas', 'replay-posts', 'server-night', 'server-guest-hold', 'server-offline', 'server-slow', 'friend-status', 'notify-settings', 'friend-watch', 'friend-join', 'party', 'tonight-party', 'play-next', 'solo-wait', 'end-peek-em'])
  await Promise.all([run(name, 'small', J_LIST[name]), run(name, 'large', J_LIST[name])]);
await run('bot-night', 'desktop', J_LIST['bot-night']);
await run('uxbatch-em', 'desktop', J_LIST['uxbatch-em']);
await run('contrast-em', 'desktop', J_LIST['contrast-em']);
await run('contrast-em', 'wide', J_LIST['contrast-em']);
// reconnect walkthroughs: one size, one at a time (each breaks connections on purpose)
// v0.58: step rows on every machine (one size, the report's board screenshots) and the Rocket Speedway walkthrough
for (const name of ['rows-all', 'rows-speedway', 'tile-tags', 'bonus-fit', 'mb-banner']) await run(name, 'iphone', J_LIST[name]);
// v0.60 Quick play must fit the smallest phone we support without scrolling
await run('quick-deck', 'tiny', J_LIST['quick-deck']);
// LN-109: shot cubes keep their size on every machine at the smallest phone; LN-108: a tap wakes sound that couldn't wake outside one
await run('shot-cubes', 'tiny', J_LIST['shot-cubes']);
await run('audio-wake', 'small', J_LIST['audio-wake']);
for (const name of ['idle-visible', 'reconnect-deathsave', 'reconnect-frozen', 'reconnect-lobby', 'reconnect-start-blip', 'reconnect-slow-signin']) await run(name, 'small', J_LIST[name]);
await browser.close();
fs.writeFileSync(OUT + '/journeys.json', JSON.stringify(results, null, 1));
const bad = results.filter((r) => !r.ok);
console.log(`journeys: ${results.length - bad.length} of ${results.length} passed`);
process.exit(bad.length ? 1 : 0);
