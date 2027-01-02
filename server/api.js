// Stats, leaderboards, collectibles and analytics for flippergames.ca.
import { cookies, currentUser } from './auth.js';
import * as G from '../src/engine/game.ts';
import { safeName } from './names.js';
import { replayDaily, replayRun, rulesOf } from './replay.js';
import { odDef } from '../src/engine/opendoors.ts';
import { DAILY_DEFS, weekDefsFor } from '../src/engine/challenges.ts';
export { replayDaily, replayRun };
const { COLLECTIBLES, seedOf } = G;
import qrcode from 'qrcode-generator';

const acct = (env) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('site'));
const json = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
const KEYS = new Set(COLLECTIBLES.filter((c) => !c.streak).map((c) => c.k)); // streak awards come from the server only
const STREAKS = COLLECTIBLES.filter((c) => c.streak).map((c) => [c.k, c.streak]);
const str = (s, n = 40) => (typeof s === 'string' ? s.slice(0, n) : '');
const num = (x, lo, hi) => (Number.isFinite(+x) ? Math.max(lo, Math.min(hi, +x)) : 0);

// Weeks start Monday at midnight Atlantic Standard Time (UTC-4).
export function weekStart(now = Date.now()) {
  const t = new Date(now - 4 * 3600e3);
  const dow = (t.getUTCDay() + 6) % 7; // Monday = 0
  return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - dow) + 4 * 3600e3;
}

// Months also start at midnight Atlantic time.
export function times(now = Date.now()) {
  const t = new Date(now - 4 * 3600e3);
  const ws = weekStart(now);
  return { weekStart: ws, week: Math.floor(ws / (7 * 864e5)) % 10000,
    month: Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) + 4 * 3600e3, lastMonth: Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 1) + 4 * 3600e3 };
}
// Device type from the browser's user agent, e.g. "iPhone · Safari" or "Windows · Chrome".
export function deviceOf(ua) {
  const os = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' + ((/Android[^;]*;\s*([^;)]+?)\s*(Build|\))/.exec(ua) || [])[1] && !/; wv/.test(ua) ? ' (' + /Android[^;]*;\s*([^;)]+?)\s*(Build|\))/.exec(ua)[1].slice(0, 18) + ')' : '')
    : /Macintosh/.test(ua) ? (/Mobile/.test(ua) ? 'iPad' : 'Mac') : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : 'Other';
  const br = /EdgA?\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Browser';
  return os + ' \u00b7 ' + br;
}
// A short tag for the internet connection (same tag = same network), so the raw IP address is never stored.
export async function netTag(req, env) {
  const ip = req.headers.get('CF-Connecting-IP') || '';
  if (!ip) return '';
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('fg-net:' + (env.GOOGLE_CLIENT_SECRET || 'local')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip)));
  return [...sig.slice(0, 2)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}
// friend links carry a short signature, so a link from a friend adds you both at once
// (sharing your link is your yes) while a guessed code still only sends a request
export async function friendSig(env, code) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('fg-friend:' + (env.GOOGLE_CLIENT_SECRET || 'local')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(String(code).toUpperCase())));
  return [...sig.slice(0, 5)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// Test server only (checks/run.sh sets CHECKS=1): the walkthroughs set the clock with an ln_now cookie, so they can play
// an Open Doors night at 7 pm and see it lock at 10. Never read in production.
export function nowOf(req, env) {
  if (env.CHECKS !== '1') return Date.now();
  const m = /(?:^|;\s*)ln_now=(\d{12,14})/.exec(req.headers.get('Cookie') || '');
  return m ? +m[1] : Date.now();
}
const isAdmin = (env, user) => !!user && String(env.ADMIN_USER_IDS || '1').split(',').map((x) => +x.trim()).includes(user.id);

export async function handleApi(req, env, url) {
  const p = url.pathname;
  if (p === '/api/tables' && req.method === 'GET') return json({ tables: (await acct(env).pubList(Date.now())).filter((t) => t.humans < 4) });
  const user = await currentUser(req, env).catch(() => null);
  if (p === '/api/leaderboard' && req.method === 'GET') {
    const lb = await acct(env).leaderboard(weekStart());
    if (user) lb.friends = await acct(env).friendsBoard(user.id, weekStart());
    return json(lb);
  }
  if (p === '/api/mboard' && req.method === 'GET') { // all-time best per player on one machine
    const m = String(url.searchParams.get('m') || '').slice(0, 40);
    const dev = String(url.searchParams.get('dev') || '').slice(0, 40);
    if (!m) return json({ error: 'no machine' }, 400);
    return json(await acct(env).machineBoard(m, user ? user.id : null, dev, url.searchParams.get('full') === '1' ? weekStart() : null));
  }
  if (p === '/api/tour') { // City Tour save: signed-in players only
    if (!user) return json({ error: 'sign in' }, 401);
    if (req.method === 'GET') return json(await acct(env).tourGet(user.id));
    if (req.method === 'DELETE') return json({ ok: await acct(env).tourDel(user.id) });
    if (req.method === 'POST') {
      const txt = await req.text();
      if (txt.length > 40000) return json({ error: 'too big' }, 413);
      let d; try { d = JSON.parse(txt); } catch (e) { return json({ error: 'bad json' }, 400); }
      if (!d || typeof d !== 'object' || d.v !== 1) return json({ error: 'bad save' }, 400);
      return json({ ok: await acct(env).tourPut(user.id, d) });
    }
  }
  if (p === '/api/daily' && req.method === 'GET' && url.searchParams.get('today')) return json({ day: dailyDay() });
  if (p === '/api/daily' && req.method === 'GET' && url.searchParams.get('day')) { // a past day's board
    const day = String(url.searchParams.get('day'));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > dailyDay()) return json({ error: 'bad day' }, 400);
    const dev = /^p[a-z0-9]{4,12}$/.test(url.searchParams.get('dev') || '') ? url.searchParams.get('dev') : null;
    return json(Object.assign(await acct(env).dailyBoard(day, user ? 'u' + user.id : dev), { machine: dayDef(day).name }));
  }
  if (p === '/api/daily/days' && req.method === 'GET') {
    const dev = /^p[a-z0-9]{4,12}$/.test(url.searchParams.get('dev') || '') ? url.searchParams.get('dev') : null;
    const days = await acct(env).dailyDays(user ? 'u' + user.id : dev, dailyDay());
    return json({ days: days.map((d) => Object.assign(d, { machine: dayDef(d.day).name })) });
  }
  if (p === '/api/slow' && req.method === 'GET') return json(user ? { games: await acct(env).slowMine(user.id) } : { games: [] });
  if (p === '/api/weekly' && req.method === 'GET') {
    const dev = /^p[a-z0-9]{4,12}$/.test(url.searchParams.get('dev') || '') ? url.searchParams.get('dev') : null;
    let wk = String(url.searchParams.get('week') || weekKey());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(wk) || wk > weekKey()) wk = weekKey();
    const b = await acct(env).weeklyBoard(wk, user ? 'u' + user.id : dev, dailyDay());
    const out = Object.assign(b, { machine: weekDefs()[weekMachine(wk)].name, tries: WEEK_TRIES, current: wk === weekKey(), ends: weekEnds(wk), today: dailyDay() });
    if (!url.searchParams.get('week')) out.weeks = (await acct(env).weeklyWeeks(user ? 'u' + user.id : dev, wk)).map((w) => Object.assign(w, { machine: weekDefs()[weekMachine(w.week)].name }));
    return json(out);
  }
  if (p === '/api/daily' && req.method === 'GET') { // today's challenge: machine, leaderboard, your result and streak
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Halifax', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now());
    const dev = /^p[a-z0-9]{4,12}$/.test(url.searchParams.get('dev') || '') ? url.searchParams.get('dev') : null;
    const who = user ? 'u' + user.id : dev;
    const claim = user && dev ? await acct(env).dailyClaim(day, dev, user.id, safeName(String(user.name || 'Player').slice(0, 20)) || 'Player') : null;
    return json(Object.assign(await acct(env).dailyBoard(day, who), { machine: dayDef(day).name }, claim ? { claim } : {}));
  }
  if (p === '/api/leagues/near' && req.method === 'GET') { // the location is only compared, never stored
    const lat = +url.searchParams.get('lat'), lng = +url.searchParams.get('lng');
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return json({ error: 'bad location' }, 400);
    return json({ leagues: await acct(env).leaguesNear(lat, lng) });
  }
  if (p === '/api/league' && req.method === 'GET') {
    const lg = await acct(env).leaguePage(url.searchParams.get('slug'), user ? user.id : null, times());
    return lg ? json(lg) : json({ error: 'not found' }, 404);
  }
  if (p === '/api/push/key' && req.method === 'GET') {
    const st = user ? await acct(env).pushStatus(user.id) : null;
    return json(Object.assign({ key: await acct(env).pushKey(), on: st ? st.n : 0 }, st ? { groups: st.groups } : {}));
  }
  if (p === '/api/push/prefs' && req.method === 'GET') return user ? json(await acct(env).pushGroups(user.id)) : json({ error: 'Sign in first.' }, 401);
  if (req.method === 'GET' && (p === '/api/social' || p === '/api/profile')) {
    if (!user) return json({ error: 'not signed in' }, 401);
    if (p === '/api/social') { const so = await acct(env).social(user.id, Date.now()); if (so && so.code) so.linkK = await friendSig(env, so.code); return json(so); }
    const pr = await acct(env).profile(user.id, +url.searchParams.get('id') || user.id);
    if (pr) pr.pins = await acct(env).trophyPins(pr.id); // the 3 pinned trophies show on the profile card for anyone
    return pr ? json(pr) : json({ error: 'not found' }, 404);
  }
  if (req.method === 'GET' && (p === '/api/trophies' || p === '/api/trophies/vs')) { // trophy case and friend compare: signed-in players
    if (!user) return json({ error: 'not signed in' }, 401);
    const c = { now: Date.now(), today: dailyDay(), week: weekKey(), t: times() }, id = +url.searchParams.get('id') || user.id;
    return json(p === '/api/trophies' ? await acct(env).trophies(user.id, id, c) : await acct(env).trophyVs(user.id, id, c));
  }
  if (p === '/api/od' && req.method === 'GET') { // Open Doors: this week's night, machines, your tries and the live board (anyone can watch)
    const past = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('night') || '') ? url.searchParams.get('night') : null;
    const st = await acct(env).odState(str(url.searchParams.get('slug') || 'flippins', 30).toLowerCase(), user ? user.id : null, nowOf(req, env), past);
    return st ? json(st) : json({ error: 'not found' }, 404);
  }
  if (p === '/api/od/tonight' && req.method === 'GET') return json({ now: nowOf(req, env), nights: await acct(env).odTonight(nowOf(req, env)) });
  // Resources > Playbooks: everyone gets the shared ones; an admin gets all of them (server/playbooks.js)
  if (p === '/api/playbooks' && req.method === 'GET') { const admin = isAdmin(env, user); return json({ playbooks: await acct(env).pbList(admin), admin, signedIn: !!user }); }
  if (p.startsWith('/api/admin/') && !isAdmin(env, user)) return json({ error: 'not allowed', signedIn: !!user }, 403);
  if (p === '/api/admin/live' && req.method === 'GET') return json(Object.assign(await acct(env).adminLive(Date.now()), { myNet: await netTag(req, env) }));
  if (p === '/api/admin/history' && req.method === 'GET') return json(await acct(env).adminHistory(Date.now(), url.searchParams.get('range')));
  if (p === '/api/admin/reports' && req.method === 'GET') return json({ reports: await acct(env).adminReports() });
  if (p === '/api/admin/feed' && req.method === 'GET') return json(await acct(env).adminFeed(Date.now(), Object.fromEntries(COLLECTIBLES.map((c) => [c.k, c.n]))));
  if (p === '/api/admin/usage' && req.method === 'GET') return json(await cfUsage(env));
  if (p === '/api/admin/journeys' && req.method === 'GET') {
    const span = { '24h': 1, '7d': 7, '30d': 30, '90d': 90 }[url.searchParams.get('range')] || 7;
    return json(await acct(env).adminJourneys(Date.now(), span));
  }
  if (p === '/api/admin/journey' && req.method === 'GET') return json(await acct(env).adminJourney(str(url.searchParams.get('who'), 20)));
  if (p === '/api/admin/feedback' && req.method === 'GET') return json({ feedback: await acct(env).adminFeedback() });
  if (p === '/api/admin/playbooks' && req.method === 'POST') {
    if (req.headers.get('Origin') !== url.origin) return json({ error: 'bad origin' }, 403);
    const b = await req.json().catch(() => ({}));
    return json(b.op === 'delete' ? await acct(env).pbDelete(str(b.id, 16)) : await acct(env).pbSave(b, Date.now()));
  }
  if (p === '/api/admin/feedback' && req.method === 'POST') { if (req.headers.get('Origin') !== url.origin) return json({ error: 'bad origin' }, 403); const b = await req.json().catch(() => ({})); return json({ ok: await acct(env).feedbackDone(num(b.id, 0, 1e9), !!b.done) }); }
  if (p === '/api/admin/testers' && req.method === 'GET') return json(Object.assign(await acct(env).adminTesters(), { origin: url.origin }));
  if (p === '/api/admin/leagues' && req.method === 'GET') return json({ leagues: await acct(env).adminLeagues(), origin: url.origin });
  if (p === '/api/admin/od' && req.method === 'GET') return json({ now: nowOf(req, env), leagues: await acct(env).odAdmin(nowOf(req, env)) });
  if (p === '/api/admin/qr' && req.method === 'GET') {
    const qr = qrcode(0, 'M'); qr.addData(String(url.searchParams.get('u') || '').slice(0, 300)); qr.make();
    return new Response(qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true }), { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' } });
  }
  if (p === '/api/me/stats' && req.method === 'GET') {
    if (!user) return json({ error: 'not signed in' }, 401);
    return json(Object.assign({ user, collectibles: COLLECTIBLES }, await acct(env).myStats(user.id)));
  }
  if (p === '/api/admin/summary' && req.method === 'GET') {
    const span = { '24h': 1, '7d': 7, '30d': 30, '90d': 90, '1y': 365 }[url.searchParams.get('range')] || 7;
    return json(await acct(env).adminSummary(Date.now(), Date.now() - span * 864e5));
  }
  if (req.method !== 'POST') return new Response('not found', { status: 404 });
  if (req.headers.get('Origin') !== url.origin) return new Response('bad origin', { status: 403 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: 'bad body' }, 400);
  const dev = /^p[a-z0-9]{4,12}$/.test(body.dev) ? body.dev : null;
  const uid = user ? user.id : null;
  if (p === '/api/feedback') {
    const f = { rating: num(body.rating, 0, 5), cat: str(body.cat, 12), text: String(body.text || '').slice(0, 1000), ctx: {} };
    const c = body.ctx && typeof body.ctx === 'object' ? body.ctx : {};
    for (const k of ['v', 'where', 'mode', 'machine', 'machines', 'score', 'place', 'tour', 'tut', 'w', 'ua']) if (c[k] != null) f.ctx[k] = String(c[k]).slice(0, 160);
    f.ctx.dev = deviceOf(req.headers.get('User-Agent') || '');
    f.ctx.city = [req.cf && req.cf.city, req.cf && (req.cf.regionCode || req.cf.country)].filter(Boolean).join(', ').slice(0, 40);
    if (!f.rating && !f.text.trim()) return json({ ok: false, error: 'empty' }, 400);
    return json(await acct(env).addFeedback(uid, dev, f));
  }
  if (p === '/api/daily/start') { // a daily played on the phone: the server hands out today's game and keeps who got the first try
    const who = user ? 'u' + user.id : dev;
    if (!who) return json({ error: 'no device' }, 400);
    const day = dailyDay(), mi = (seedOf('m' + day) >>> 0) % DAILY_DEFS.length, tok = 'P' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    const nm = safeName(String((user && user.name) || body.nm || 'Player').slice(0, 20)) || 'Player';
    const { official } = await acct(env).dailyStart(day, who, uid, nm, tok);
    return json({ ok: true, day, mi, official, tok });
  }
  if (p === '/api/slow/hide') { if (!user) return json({ error: 'Sign in first.' }, 401); return json({ ok: await acct(env).slowLeave(user.id, str(body.code, 14)) }); }
  if (p === '/api/weekly/start') {
    const who = user ? 'u' + user.id : dev;
    if (!who) return json({ error: 'no device' }, 400);
    const wk = weekKey(), tok = 'W' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    const nm = safeName(String((user && user.name) || body.nm || 'Player').slice(0, 20)) || 'Player';
    const r = await acct(env).weeklyStart(wk, who, uid, nm, tok, dailyDay());
    return json({ ok: true, week: wk, mi: weekMachine(wk), official: r.official, tok: r.official ? tok : null });
  }
  if (p === '/api/weekly/finish') {
    const who = user ? 'u' + user.id : dev, tok = str(body.tok, 14);
    const run = who && tok ? await acct(env).weeklyRun(who, tok) : null;
    if (!run || run.done) return json({ ok: true, official: false, why: run ? 'played' : 'none' });
    const ed = body.ed === 2 ? 2 : 1; // v0.59: the edition the phone played (older phones send none: the classics)
    const score = replayRun({ seed: seedOf('w' + run.week), mdefs: weekDefsFor(ed), mi: weekMachine(run.week), balls: 1, daily: { day: run.week, kind: 'week', official: true }, rv: rulesOf(body.rv) }, body.log);
    if (score == null) return json({ ok: false, error: 'That game didn\u2019t check out, so it wasn\u2019t counted.' });
    return json(Object.assign({ ok: true, official: true, score }, await acct(env).weeklyFinish(run.week, who, tok, score)));
  }
  if (p === '/api/daily/finish') { // replay the taps on the server, so only the real score counts
    let who = user ? 'u' + user.id : dev;
    const tok = str(body.tok, 14);
    let row = who && tok ? await acct(env).dailyRow(who, tok) : null;
    // started as a guest on this phone, signed in before the end: finish it as the guest's try, then move it to the account
    let moveTo = null;
    if (!row && user && dev && tok) { row = await acct(env).dailyRow(dev, tok); if (row) { who = dev; moveTo = user; } }
    if (!row) return json({ ok: true, official: false, why: who ? await acct(env).dailyWhy(dailyDay(), who) : 'none' });
    if (row.done) return json({ ok: true, official: false, why: 'played' });
    const score = replayDaily(row.day, body.log, body.ed === 2 ? 2 : 1, rulesOf(body.rv)); // v0.59: the edition the phone played (older phones send none: the classics)
    if (score == null) return json({ ok: false, official: false, why: 'check', error: 'That game didn\u2019t check out, so it wasn\u2019t counted.' });
    await acct(env).dailyFinish(row.day, who, tok, score);
    if (moveTo && await acct(env).dailyClaim(row.day, dev, moveTo.id, safeName(String(moveTo.name || 'Player').slice(0, 20)) || 'Player') === 'moved') who = 'u' + moveTo.id;
    const aw = await acct(env).streakAwards(who, uid, row.day, STREAKS);
    return json({ ok: true, official: true, score, streak: aw.streak, earned: aw.earned });
  }
  if (p === '/api/ev') {
    const evs = (Array.isArray(body.events) ? body.events : []).slice(0, 40)
      .filter((e) => e && /^[a-z]{2,12}$/.test(e.t)).map((e) => ({ t: e.t, d: e.d && typeof e.d === 'object' ? e.d : {} }));
    if (evs.length) await acct(env).logEvents(uid, dev, str(body.v, 10), evs);
    return json({ ok: true });
  }
  if (p === '/api/results') {
    const r = body.r || {};
    const kind = r.kind === 'night' ? 'night' : r.kind === 'machine' ? 'machine' : null;
    if (!kind) return json({ error: 'bad result' }, 400);
    await acct(env).addResult(uid, dev, { kind, mode: str(r.mode, 8), machine: str(r.machine), score: num(r.score, 0, 1e5), place: num(r.place, 1, 4),
      players: num(r.players, 1, 4), lp: num(r.lp, 0, 30), multiballs: num(r.multiballs, 0, 50), wizards: num(r.wizards, 0, 10), matched: r.matched === 1 || r.matched === true,
      // LN-142: a game played with no signal posts later and keeps the time it was played (up to a week back, never ahead)
      ts: Number.isFinite(+r.at) ? Math.max(Date.now() - 7 * 864e5, Math.min(Date.now(), +r.at)) : Date.now() });
    return json({ ok: true });
  }
  if (p === '/api/claim') { // a guest's held high score, posted once they sign in
    if (!user) return json({ error: 'Sign in first.' }, 401);
    return json(await acct(env).claimResult(user.id, dev, str(body.machine), num(body.score, 0, 1e5)));
  }
  if (p === '/api/hb') { // "I'm here" every minute while the game is open
    if (!dev) return json({ ok: false });
    const d = body.d && typeof body.d === 'object' ? body.d : null;
    const clip = d && { v: str(body.v, 10), w: str(d.w, 10), code: str(d.code, 14), m: str(d.m), mi: num(d.mi, 0, 4), nm: num(d.nm, 0, 5), ball: num(d.ball, 0, 9), sc: num(d.sc, 0, 1e5), n: num(d.n, 0, 4), bots: num(d.bots, 0, 4), pwa: d.pwa ? 1 : 0,
      ...(d.daily ? { daily: 1 } : {}), ...(d.tour && typeof d.tour === 'object' ? { tour: { c: str(d.tour.c, 30), nt: num(d.tour.nt, 0, 99) } } : {}),
      ...(d.pty && typeof d.pty === 'object' ? { pty: { h: str(d.pty.h, 14), me: d.pty.me ? 1 : 0 } } : {}), // LN-206: in whose party
      dev: deviceOf(req.headers.get('User-Agent') || ''), city: [req.cf && req.cf.city, req.cf && (req.cf.regionCode || req.cf.country)].filter(Boolean).join(', ').slice(0, 40), net: await netTag(req, env) };
    await acct(env).heartbeat(dev, uid, clip);
    return json({ ok: true });
  }
  if (p === '/api/admin/tester') return json(await acct(env).adminTester(str(body.op, 8), body.val));
  if (p === '/api/admin/mod') return json(await acct(env).adminMod(str(body.op, 8), +body.uid, +body.id));
  if (p === '/api/report') return json(user ? await acct(env).report(user.id, +body.id, str(body.reason, 300)) : { error: 'Sign in first.' }, user ? 200 : 401);
  if (p === '/api/admin/od') return json(await acct(env).odAdminSet(body));
  if (p === '/api/od/start') { // an Open Doors try: signed-in players only; the try counts as used from here
    if (!user) return json({ error: 'Sign in to play Open Doors.' }, 401);
    const tok = 'O' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    return json(await acct(env).odStart(str(body.slug, 30).toLowerCase(), num(body.slot, 0, 9) | 0, user.id, safeName(String(user.name || 'Player').slice(0, 20)) || 'Player', nowOf(req, env), tok));
  }
  if (p === '/api/od/finish') { // replay the taps with the try's shared shuffle, so only the real score counts
    if (!user) return json({ error: 'Sign in first.' }, 401);
    const tok = str(body.tok, 14), run = tok ? await acct(env).odRun(tok, user.id) : null;
    if (!run) return json({ ok: true, official: false, why: 'none' });
    if (run.done) return json({ ok: true, official: false, why: 'played' });
    const def = odDef(run.mkey);
    const score = def ? replayRun({ seed: run.seed, mi: 0, mdefs: [def], daily: { day: run.date, kind: 'od', official: true }, rv: rulesOf(body.rv) }, body.log) : null;
    if (score == null) return json({ ok: false, official: false, why: 'check', error: 'That game didn\u2019t check out, so it wasn\u2019t counted.' });
    return json(await acct(env).odFinish(tok, user.id, score, nowOf(req, env)));
  }
  if (p === '/api/admin/league') {
    if (body.op === 'kick') return json(await acct(env).adminLeagueKick(str(body.slug), +body.uid));
    return json(await acct(env).adminLeagueSave(body));
  }
  if (p === '/api/push/sub' || p === '/api/push/unsub') {
    if (!user) return json({ error: 'Sign in first.' }, 401);
    const sb = body.sub || {};
    if (typeof sb.endpoint !== 'string' || !/^https:\/\//.test(sb.endpoint) || sb.endpoint.length > 600) return json({ error: 'bad subscription' }, 400);
    if (p === '/api/push/unsub') return json(await acct(env).pushUnsub(user.id, sb.endpoint));
    const k = sb.keys || {};
    if (typeof k.p256dh !== 'string' || typeof k.auth !== 'string' || k.p256dh.length > 120 || k.auth.length > 40) return json({ error: 'bad keys' }, 400);
    return json(await acct(env).pushSub(user.id, { endpoint: sb.endpoint, p256dh: k.p256dh, auth: k.auth }));
  }
  if (p === '/api/push/prefs') { // LN-191: the five group switches, saved to the account
    if (!user) return json({ error: 'Sign in first.' }, 401);
    const g = body.groups && typeof body.groups === 'object' ? body.groups : {};
    return json(await acct(env).pushSetGroups(user.id, g));
  }
  if (p === '/api/admin/pushtest') return json({ sent: await acct(env).notify(user.id, { title: 'League Night', body: 'Notifications are working \u{1F3B1}', url: '/league-night/', tag: 'test' }) });
  if (['/api/friends', '/api/invite', '/api/invite/drop', '/api/league/join', '/api/league/leave'].includes(p)) {
    if (!user) return json({ error: 'Sign in first.' }, 401);
    const A = acct(env);
    if (p === '/api/friends') { const code = str(body.code, 8); const direct = !!(code && body.k && String(body.k) === await friendSig(env, code)); return json(await A.friendOp(user.id, str(body.op, 10), { id: body.id, code, direct })); }
    if (p === '/api/invite') return json(/^[A-Z0-9]{3,14}$/.test(body.room) ? await A.invite(user.id, +body.to, body.room) : { error: 'bad room' });
    if (p === '/api/invite/drop') return json({ ok: await A.dropInvite(user.id, +body.id) });
    if (p === '/api/league/join') return json(await A.leagueJoin(user.id, str(body.slug), Number.isFinite(body.lat) ? body.lat : NaN, Number.isFinite(body.lng) ? body.lng : NaN, str(body.k, 20)));
    return json(await A.leagueLeave(user.id, str(body.slug)));
  }
  if (p === '/api/trophies/pin') {
    if (!user) return json({ error: 'Sign in first.' }, 401);
    return json(await acct(env).trophySetPins(user.id, Array.isArray(body.keys) ? body.keys.slice(0, 3).map((k) => str(k, 20)) : null, { now: Date.now(), today: dailyDay(), week: weekKey(), t: times() }));
  }
  if (p === '/api/collect') {
    if (!user) return json({ error: 'not signed in' }, 401);
    const keys = (Array.isArray(body.keys) ? body.keys : []).filter((k) => KEYS.has(k)).slice(0, 40);
    return json({ collected: await acct(env).collect(user.id, keys) });
  }
  return new Response('not found', { status: 404 });
}

const dailyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Halifax', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now());

// ---- weekly challenge: one ball on one machine, the same deck order for everyone, one official try a day, best counts
const WEEK_TRIES = 7; // one official try a day
const weekDefs = () => weekDefsFor(2); // v0.59: the reworked originals (same order and length as the classics, so the week's machine index is unchanged)
const dayDef = (day) => DAILY_DEFS[(seedOf('m' + day) >>> 0) % DAILY_DEFS.length];
// the Monday (Halifax time) that starts the week
function weekKey(t = Date.now()) {
  const d = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Halifax' }).format(t) + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
const weekMachine = (wk) => (seedOf('wm' + wk) >>> 0) % weekDefs().length;
const weekEnds = (wk) => { const d = new Date(wk + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10); };

// ---- free-plan usage (admin): Cloudflare's own analytics, read with a read-only token
const CF_ACCOUNT = 'abface02f4f00506fdc7b3cc08af711a';
const FREE = { workerReq: 100000, doReq: 100000, doGBs: 13000, rowsRead: 5000000, rowsWritten: 100000, storageGB: 5 };
let usageCache = null;
async function cfUsage(env) {
  if (!env.CF_ANALYTICS_TOKEN) return { connected: false, free: FREE };
  if (usageCache && Date.now() - usageCache.at < 5 * 60e3) return usageCache.v;
  const since = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const query = `query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){
    w:workersInvocationsAdaptive(limit:200,filter:{date_geq:$d}){sum{requests errors} dimensions{date}}
    r:durableObjectsInvocationsAdaptiveGroups(limit:200,filter:{date_geq:$d}){sum{requests} dimensions{date}}
    p:durableObjectsPeriodicGroups(limit:200,filter:{date_geq:$d}){sum{activeTime rowsRead rowsWritten} dimensions{date}}
    s:durableObjectsSqlStorageGroups(limit:1,filter:{date_geq:$d},orderBy:[date_DESC]){max{storedBytes} dimensions{date}}
  }}}`;
  try {
    const res = await fetch('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', headers: { Authorization: 'Bearer ' + env.CF_ANALYTICS_TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables: { a: CF_ACCOUNT, d: since } }) });
    const j = await res.json();
    const acc = j && j.data && j.data.viewer && j.data.viewer.accounts && j.data.viewer.accounts[0];
    if (!acc) return { connected: true, error: (j.errors && j.errors[0] && j.errors[0].message) || 'No data', free: FREE };
    const days = {};
    const day = (d) => (days[d] = days[d] || { date: d, workerReq: 0, errors: 0, doReq: 0, doGBs: 0, rowsRead: 0, rowsWritten: 0 });
    for (const x of acc.w || []) { day(x.dimensions.date).workerReq += x.sum.requests; days[x.dimensions.date].errors += x.sum.errors; }
    for (const x of acc.r || []) day(x.dimensions.date).doReq += x.sum.requests;
    for (const x of acc.p || []) { const o = day(x.dimensions.date); o.doGBs += (x.sum.activeTime / 1e6) * 0.128; o.rowsRead += x.sum.rowsRead; o.rowsWritten += x.sum.rowsWritten; }
    const list = Object.values(days).sort((a, b) => (a.date < b.date ? 1 : -1));
    const storageGB = acc.s && acc.s[0] ? acc.s[0].max.storedBytes / 1e9 : null;
    const v = { connected: true, today: new Date().toISOString().slice(0, 10), days: list, storageGB, free: FREE, at: Date.now() };
    usageCache = { at: Date.now(), v };
    return v;
  } catch (e) { return { connected: true, error: String(e).slice(0, 200), free: FREE }; }
}
