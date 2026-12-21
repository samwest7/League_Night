// League Night game server (Cloudflare Worker + one Durable Object per game room).
// Phones connect with a WebSocket to /room/<CODE>. The room runs the real game with the
// same rules engine the phones use, checks every action, runs the bots and keeps the
// game saved, so nobody's phone has to stay awake as "host".
import { Room } from './room.js';
export { Room };

const CODE_RE = /^[A-Z0-9]{3,14}$/;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/' || url.pathname === '/health') {
      return Response.json({ ok: true, game: 'league-night', proto: 1 }, { headers: cors(req) });
    }
    const m = url.pathname.match(/^\/room\/([A-Za-z0-9]{3,14})$/);
    if (m) {
      const code = m[1].toUpperCase();
      if (!CODE_RE.test(code)) return new Response('bad code', { status: 400 });
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
      return stub.fetch(req);
    }
    return new Response('not found', { status: 404, headers: cors(req) });
  },
};

function cors(req) {
  return { 'Access-Control-Allow-Origin': req.headers.get('Origin') || '*', 'Vary': 'Origin' };
}
