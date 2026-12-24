// Google sign-in (OpenID Connect, authorization-code flow) for flippergames.ca.
// Google returns who the player is; we keep only their Google id and a display name.

const COOKIE = 'fg_sess';
const STATE = 'fg_state';

export function cookies(req) {
  const out = {};
  for (const part of (req.headers.get('Cookie') || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const acct = (env) => env.ACCOUNTS.get(env.ACCOUNTS.idFromName('site'));
export async function currentUser(req, env) {
  const t = cookies(req)[COOKIE];
  return t ? acct(env).whoami(t) : null;
}
// only a path on this site: letters, digits, - _ . / (so /league-night/index.html works too); never //host or ..
const safeReturn = (r) => (typeof r === 'string' && /^\/(?!\/)[A-Za-z0-9\-_/.]*$/.test(r) && !r.includes('..') ? r : '/');
const json = (o, status = 200, headers = {}) => Response.json(o, { status, headers: Object.assign({ 'Cache-Control': 'no-store' }, headers) });

export async function handleAuth(req, env, url) {
  const p = url.pathname;
  const redirectUri = `${url.origin}/api/auth/google/callback`;

  if (p === '/api/auth/google/start') {
    if (!env.GOOGLE_CLIENT_ID) return new Response('Google sign-in is not set up yet', { status: 503 });
    const state = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
    const ret = safeReturn(url.searchParams.get('return'));
    const g = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    g.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code', scope: 'openid profile', state, prompt: 'select_account' });
    return new Response(null, { status: 302, headers: { Location: g.toString(), 'Set-Cookie': `${STATE}=${state}.${encodeURIComponent(ret)}; Path=/api/auth; Max-Age=600; HttpOnly; Secure; SameSite=Lax` } });
  }

  if (p === '/api/auth/google/callback') {
    const [state, retEnc] = (cookies(req)[STATE] || '').split('.');
    const ret = safeReturn(decodeURIComponent(retEnc || '/'));
    const back = (q) => new Response(null, { status: 302, headers: { Location: ret + (q ? (ret.includes('?') ? '&' : '?') + q : ''), 'Set-Cookie': `${STATE}=; Path=/api/auth; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
    if (!state || url.searchParams.get('state') !== state || !url.searchParams.get('code')) return back('signin=failed');
    const tr = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
    });
    if (!tr.ok) return back('signin=failed');
    const tok = await tr.json();
    // The id_token came straight from Google over TLS in exchange for our client secret,
    // so its claims can be read directly (OpenID Connect Core 3.1.3.7).
    let claims;
    try { claims = JSON.parse(atob(tok.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return back('signin=failed'); }
    if (claims.aud !== env.GOOGLE_CLIENT_ID || !/^(https:\/\/)?accounts\.google\.com$/.test(claims.iss) || claims.exp * 1000 < Date.now() || !claims.sub) return back('signin=failed');
    const { token } = await acct(env).signIn(String(claims.sub), claims.given_name || claims.name);
    const res = back('signin=ok');
    res.headers.append('Set-Cookie', `${COOKIE}=${token}; Path=/; Max-Age=${365 * 86400}; HttpOnly; Secure; SameSite=Lax`);
    return res;
  }

  if (p === '/api/me' && req.method === 'GET') {
    const u = await currentUser(req, env);
    if (u) { u.admin = String(env.ADMIN_USER_IDS || '1').split(',').map((x) => x.trim()).includes(String(u.id)); u.tester = !!(u.tester || u.admin); }
    return json(u ? { signedIn: true, user: u, google: !!env.GOOGLE_CLIENT_ID } : { signedIn: false, google: !!env.GOOGLE_CLIENT_ID });
  }
  if (req.method !== 'POST') return new Response('not found', { status: 404 });
  // POSTs must come from our own pages
  if (req.headers.get('Origin') !== url.origin) return new Response('bad origin', { status: 403 });
  const t = cookies(req)[COOKIE];
  if (p === '/api/me/tester') { // a private tester link: whoever signs in with it can play the locked machines
    const body = await req.json().catch(() => ({}));
    const u = t ? await acct(env).claimTester(t, body.code) : null;
    return u ? json(u.error ? u : { signedIn: true, user: u }, u.error ? 400 : 200) : json({ error: 'not signed in' }, 401);
  }
  if (p === '/api/me/name') {
    const body = await req.json().catch(() => ({}));
    const u = t ? await acct(env).rename(t, body.name) : null;
    return u ? json({ signedIn: true, user: u }) : json({ error: 'not signed in' }, 401);
  }
  if (p === '/api/me/initials') {
    const body = await req.json().catch(() => ({}));
    const u = t ? await acct(env).setInitials(t, body.initials) : null;
    return u ? json({ signedIn: true, user: u }) : json({ error: 'not signed in' }, 401);
  }
  if (p === '/api/auth/signout' || p === '/api/me/delete') {
    if (t) await (p === '/api/me/delete' ? acct(env).deleteMe(t) : acct(env).signOut(t));
    return json({ signedIn: false }, 200, { 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
  }
  return new Response('not found', { status: 404 });
}
