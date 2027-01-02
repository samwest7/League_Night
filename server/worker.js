// League Night game server (Cloudflare Worker + one Durable Object per game room).
// Phones connect with a WebSocket to /room/<CODE>. The room runs the real game with the
// same rules engine the phones use, checks every action, runs the bots and keeps the
// game saved, so nobody's phone has to stay awake as "host".
import { Room } from './room.js';
import { Accounts } from './accounts.js';
import { handleAuth, currentUser } from './auth.js';
import { handleApi } from './api.js';
export { Room, Accounts };

const API = new Set(['/api/mboard', '/api/claim', '/api/ev', '/api/feedback', '/api/admin/feedback', '/api/admin/journeys', '/api/admin/feed', '/api/admin/usage', '/api/admin/journey', '/api/results', '/api/collect', '/api/me/stats', '/api/leaderboard', '/api/admin/summary', '/api/tables', '/api/leagues/near', '/api/league', '/api/social', '/api/profile',
  '/api/admin/leagues', '/api/admin/live', '/api/admin/testers', '/api/admin/tester', '/api/daily', '/api/daily/start', '/api/daily/finish', '/api/daily/days', '/api/weekly', '/api/slow', '/api/slow/hide', '/api/weekly/start', '/api/weekly/finish', '/api/tour', '/api/push/key', '/api/push/sub', '/api/push/unsub', '/api/push/prefs', '/api/admin/pushtest', '/api/admin/reports', '/api/admin/mod', '/api/report', '/api/admin/history', '/api/hb', '/api/admin/qr', '/api/admin/league', '/api/friends', '/api/invite', '/api/invite/drop', '/api/league/join', '/api/league/leave',
  '/api/trophies', '/api/trophies/vs', '/api/trophies/pin', // trophies (server/trophies.js)
  '/api/od', '/api/od/tonight', '/api/od/start', '/api/od/finish', '/api/admin/od', // Open Doors league nights (server/opendoors.js)
  '/api/playbooks', '/api/admin/playbooks']); // Resources > Playbooks on flippergames.ca (server/playbooks.js)
const CODE_RE = /^[A-Z0-9]{3,14}$/;

export default {
  // every 15 minutes: Open Doors reminders and results, and daily-streak nudges
  async scheduled(event, env, ctx) {
    ctx.waitUntil(env.ACCOUNTS.get(env.ACCOUNTS.idFromName('site')).cronTick(Date.now()));
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    // one address: www.flippergames.ca goes to flippergames.ca, same path and query (v0.57: Google sign-in only knows
    // (the pages themselves are static files served before the Worker runs; they move themselves, see index.html)
    // https://flippergames.ca, so a page opened on www got "Error 400: redirect_uri_mismatch"). 308 keeps a POST a POST.
    if (url.hostname.toLowerCase() === 'www.flippergames.ca') {
      return new Response(null, { status: req.method === 'GET' || req.method === 'HEAD' ? 301 : 308, headers: { Location: 'https://flippergames.ca' + url.pathname + url.search, 'Cache-Control': 'max-age=3600' } });
    }
    if (url.pathname === '/health' || url.pathname === '/api/league-night/health') {
      return Response.json({ ok: true, game: 'league-night', proto: 1 }, { headers: cors(req) });
    }
    // old or mistyped game addresses
    const low = url.pathname.toLowerCase().replace(/\/+$/, '');
    if (low === '/leaguenight' || low === '/league_night' || low === '/league-night/next' || low === '/league-night' && !url.pathname.endsWith('/')) {
      return Response.redirect(url.origin + '/league-night/' + url.search, 301);
    }
    if (API.has(url.pathname)) return handleApi(req, env, url);
    if (url.pathname.startsWith('/api/auth/') || url.pathname.startsWith('/api/me')) return handleAuth(req, env, url);
    const m = url.pathname.match(/^(?:\/api\/league-night)?\/room\/([A-Za-z0-9]{3,14})$/);
    if (m) {
      const code = m[1].toUpperCase();
      if (!CODE_RE.test(code)) return new Response('bad code', { status: 400 });
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      // tell the room who is signed in (from the site cookie), so account ids can't be faked
      const u = env.ACCOUNTS ? await currentUser(req, env).catch(() => null) : null;
      const fwd = new Request(req);
      fwd.headers.delete('X-LN-User');
      if (u) fwd.headers.set('X-LN-User', 'u' + u.id);
      return stub.fetch(fwd);
    }
    if (env.ASSETS) return env.ASSETS.fetch(req); // the website (portal and games)
    return new Response('not found', { status: 404, headers: cors(req) });
  },
};

function cors(req) {
  return { 'Access-Control-Allow-Origin': req.headers.get('Origin') || '*', 'Vary': 'Origin' };
}
