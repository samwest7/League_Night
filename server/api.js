// Stats, leaderboards, collectibles and analytics for flippergames.ca.
import { cookies, currentUser } from './auth.js';
import { COLLECTIBLES } from '../src/engine/game.ts';

const acct = (env) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('site'));
const json = (o, status = 200) => Response.json(o, { status, headers: { 'Cache-Control': 'no-store' } });
const KEYS = new Set(COLLECTIBLES.map((c) => c.k));
const str = (s, n = 40) => (typeof s === 'string' ? s.slice(0, n) : '');
const num = (x, lo, hi) => (Number.isFinite(+x) ? Math.max(lo, Math.min(hi, +x)) : 0);

// Weeks start Monday at midnight Atlantic Standard Time (UTC-4).
export function weekStart(now = Date.now()) {
  const t = new Date(now - 4 * 3600e3);
  const dow = (t.getUTCDay() + 6) % 7; // Monday = 0
  return Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() - dow) + 4 * 3600e3;
}

export async function handleApi(req, env, url) {
  const p = url.pathname;
  if (p === '/api/leaderboard' && req.method === 'GET') {
    const lb = await acct(env).leaderboard(weekStart());
    return json(lb);
  }
  const user = await currentUser(req, env).catch(() => null);
  if (p === '/api/me/stats' && req.method === 'GET') {
    if (!user) return json({ error: 'not signed in' }, 401);
    return json(Object.assign({ user, collectibles: COLLECTIBLES }, await acct(env).myStats(user.id)));
  }
  if (p === '/api/admin/summary' && req.method === 'GET') {
    const admins = String(env.ADMIN_USER_IDS || '1').split(',').map((x) => +x.trim());
    if (!user || !admins.includes(user.id)) return json({ error: 'not allowed', signedIn: !!user }, 403);
    return json(await acct(env).adminSummary(Date.now()));
  }
  if (req.method !== 'POST') return new Response('not found', { status: 404 });
  if (req.headers.get('Origin') !== url.origin) return new Response('bad origin', { status: 403 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: 'bad body' }, 400);
  const dev = /^p[a-z0-9]{4,12}$/.test(body.dev) ? body.dev : null;
  const uid = user ? user.id : null;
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
      players: num(r.players, 1, 4), lp: num(r.lp, 0, 30), multiballs: num(r.multiballs, 0, 50), wizards: num(r.wizards, 0, 10) });
    return json({ ok: true });
  }
  if (p === '/api/collect') {
    if (!user) return json({ error: 'not signed in' }, 401);
    const keys = (Array.isArray(body.keys) ? body.keys : []).filter((k) => KEYS.has(k)).slice(0, 40);
    return json({ collected: await acct(env).collect(user.id, keys) });
  }
  return new Response('not found', { status: 404 });
}
