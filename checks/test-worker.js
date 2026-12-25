// Test-only entry for the automatic checks. It is never deployed: production uses
// wrangler.jsonc (server/worker.js). It adds one thing: a sign-in for made-up test accounts,
// switched on only when the checks start the private test server with DEV_LOGIN=1.
import worker, { Room, Accounts } from '../server/worker.js';
export { Room, Accounts };
export default {
  ...worker,
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (env.DEV_LOGIN === '1' && env.CHECKS === '1' && url.pathname === '/api/auth/dev') {
      const u = String(url.searchParams.get('u') || '1').replace(/\D/g, '').slice(0, 4) || '1';
      const { token } = await env.ACCOUNTS.get(env.ACCOUNTS.idFromName('site')).signIn('checks-' + u, 'Tester' + u);
      return new Response('{"ok":1}', { headers: { 'content-type': 'application/json', 'set-cookie': `fg_sess=${token}; Path=/; HttpOnly; SameSite=Lax` } });
    }
    // the test server signs in on its own address (production uses https://flippergames.ca, see server/auth.js)
    if (env.CHECKS === '1' && !env.AUTH_ORIGIN) env = Object.create(env, { AUTH_ORIGIN: { value: url.origin, enumerable: true } });
    return worker.fetch(req, env, ctx);
  },
};
