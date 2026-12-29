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

// In-app browsers (Messenger, Facebook, Instagram, Snapchat, TikTok, LinkedIn, Line, Android WebViews): Google refuses
// sign-in inside them ("Error 403: disallowed_useragent"), and their cookies are separate from Safari's or Chrome's.
export const IN_APP = /FBAN|FBAV|FB_IAB|FBIOS|FB4A|MessengerForiOS|Messenger|Instagram|Snapchat|musical_ly|TikTok|BytedanceWebview|LinkedInApp|\bLine\/|; wv\)/i;
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64u = (t) => btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (t) => { try { return atob(String(t).replace(/-/g, '+').replace(/_/g, '/')); } catch { return ''; } };
const RETRY = 'fg_retry'; // set while the one automatic restart of a sign-in is under way
const ck = (name, val, age) => `${name}=${val}; Path=/api/auth; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const escH = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// a small page of our own instead of a dead end (same colours as the game's sign-in help)
function page(title, body, status = 200, setCookies = []) {
  const h = new Headers({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  for (const c of setCookies) h.append('Set-Cookie', c);
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escH(title)} \u00b7 Flipper Games</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1d2340;color:#1d2340;font:17px/1.45 system-ui,-apple-system,sans-serif;padding:16px;box-sizing:border-box}main{background:#f8efd8;border:3px solid #1d2340;border-radius:20px;box-shadow:0 6px 0 #0b0f22;max-width:420px;width:100%;padding:20px 20px 18px;box-sizing:border-box}h1{font-size:22px;margin:0 0 10px}p{margin:0 0 12px}.b{display:flex;align-items:center;justify-content:center;min-height:52px;border:3px solid #1d2340;border-radius:999px;background:#e0533f;color:#fff;font:700 18px system-ui,sans-serif;text-decoration:none;margin:14px 0 8px;width:100%;box-sizing:border-box;cursor:pointer}.b.alt{background:#fffaf0;color:#1d2340}.u{display:block;word-break:break-all;background:#fffaf0;border:2px dashed #1d2340;border-radius:10px;padding:8px 10px;font:600 15px ui-monospace,monospace}small{display:block;color:#5a5f78;font-size:14px}</style></head><body><main>${body}</main></body></html>`, { status, headers: h });
}
function inAppPage(origin, ret, ios) {
  const link = origin + (ret === '/' ? '/league-night/' : ret);
  return page('Open in your browser', `<h1>Open in ${ios ? 'Safari' : 'Chrome'} to sign in</h1><p>Google doesn\u2019t allow sign-in inside apps like Messenger, Facebook or Instagram. Copy this link and open it in ${ios ? 'Safari' : 'Chrome or your phone\u2019s browser'}:</p>
<span class="u" id="u">${escH(link)}</span><button class="b" id="cp" type="button">Copy link</button>
<small>${ios ? 'Or tap the \u2022\u2022\u2022 menu (or the compass) and choose Open in Safari.' : 'Or tap the \u22ee menu and choose Open in browser.'} Your guest scores on this phone stay here; sign in from the browser to keep scores on your account.</small>
<a class="b alt" href="${escH(ret === '/' ? '/league-night/' : ret)}">Back to the game</a>
<script>document.getElementById('cp').onclick=function(){var t=${JSON.stringify(link)},b=this;function ok(){b.textContent='Copied! Now open your browser'}if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,function(){sel()});else sel();function sel(){var r=document.createRange();r.selectNodeContents(document.getElementById('u'));var s=getSelection();s.removeAllRanges();s.addRange(r);try{document.execCommand('copy');ok()}catch(e){b.textContent='Press and hold the link to copy it'}}}</script>`);
}

// The one address Google knows for the callback (Google Cloud lists only https://flippergames.ca/api/auth/google/callback).
// AUTH_ORIGIN can change it; the private test server uses its own address.
export const CANON = 'https://flippergames.ca';
export const authOrigin = (env) => String(env.AUTH_ORIGIN || CANON).replace(/\/+$/, '');

export async function handleAuth(req, env, url) {
  const p = url.pathname;
  const origin = authOrigin(env);
  const redirectUri = `${origin}/api/auth/google/callback`; // never built from the request's host (www.flippergames.ca broke sign-in)
  const ua = req.headers.get('User-Agent') || '';

  if (p === '/api/auth/google/start') {
    if (!env.GOOGLE_CLIENT_ID) return new Response('Google sign-in is not set up yet', { status: 503 });
    // started on another address (www., an old link): start again on the real one, so the state cookie lives where Google returns
    if (url.origin !== origin) return new Response(null, { status: 302, headers: { Location: origin + url.pathname + url.search, 'Cache-Control': 'no-store' } });
    const ret = safeReturn(url.searchParams.get('return'));
    // inside Messenger / Instagram / Facebook: Google would refuse, so say how to open the game in a real browser instead
    if (IN_APP.test(ua)) return inAppPage(origin, ret, /iPhone|iPad|iPod/.test(ua));
    // a fresh state every time (it also overwrites any stale one). The return path rides in the state Google hands back,
    // so even a callback that arrives without our cookie (sign-in finished in another browser) can send the player home.
    const nonce = hex(16), state = nonce + '.' + b64u(ret);
    const g = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    g.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: 'code', scope: 'openid profile', state, prompt: 'select_account' });
    const h = new Headers({ Location: g.toString(), 'Cache-Control': 'no-store' });
    h.append('Set-Cookie', ck(STATE, nonce, 900));
    if (url.searchParams.get('retry') !== '1') h.append('Set-Cookie', ck(RETRY, '', 0)); // a sign-in the player started: the automatic restart is available again
    return new Response(null, { status: 302, headers: h });
  }

  if (p === '/api/auth/google/callback') {
    const c = cookies(req);
    const [cn, oldRet] = (c[STATE] || '').split('.'); // (cookies from before v0.57 carried the return path after a dot)
    const [sn, sr] = String(url.searchParams.get('state') || '').split('.');
    const ret = safeReturn(sr ? unb64u(sr) : decodeURIComponent(oldRet || '/'));
    const done = [ck(STATE, '', 0), ck(RETRY, '', 0)];
    const back = (q, extra = []) => { const h = new Headers({ Location: ret + (q ? (ret.includes('?') ? '&' : '?') + q : ''), 'Cache-Control': 'no-store' }); for (const x of [...done, ...extra]) h.append('Set-Cookie', x); return new Response(null, { status: 302, headers: h }); };
    // Something went wrong on our side of the hand-off (no state cookie: sign-in began in another app or browser, cookies
    // blocked, or an old Google page reopened; or the code was already used). Already signed in: nothing to fix. Otherwise
    // start again once by ourselves, and if that fails too, a page that says why with a Try again button (never a dead end).
    const fail = async (why) => {
      if (await currentUser(req, env).catch(() => null)) return back('signin=ok');
      if (!c[RETRY]) { const h = new Headers({ Location: `/api/auth/google/start?retry=1&return=${encodeURIComponent(ret)}`, 'Cache-Control': 'no-store' }); h.append('Set-Cookie', ck(STATE, '', 0)); h.append('Set-Cookie', ck(RETRY, '1', 300)); return new Response(null, { status: 302, headers: h }); }
      const ios = /iPhone|iPad|iPod/.test(ua);
      return page('Sign-in didn\u2019t finish', `<h1>Sign-in didn\u2019t finish</h1><p>Google sent you back, but this browser didn\u2019t have the sign-in we started${why === 'code' ? ' (it had already been used)' : ''}. That happens when sign-in starts in one app, like Messenger, and finishes in another, or when this browser blocks cookies.</p>
<a class="b" href="/api/auth/google/start?return=${encodeURIComponent(ret)}">Try again</a><a class="b alt" href="${escH(ret === '/' ? '/league-night/' : ret)}">Back to the game</a>
<small>Still stuck? Open <b>flippergames.ca/league-night</b> in ${ios ? 'Safari' : 'Chrome'} (not inside Messenger or Instagram) and tap Sign in there.${ios ? ' If it keeps failing, check Settings \u203a Safari: \u201cBlock All Cookies\u201d must be off.' : ''}</small>`, 400, done);
    };
    const err = url.searchParams.get('error');
    if (err) return back(err === 'access_denied' ? 'signin=cancelled' : 'signin=failed'); // the player cancelled at Google, or Google refused
    if (!cn || !sn || cn !== sn || !url.searchParams.get('code')) return fail('state');
    const tr = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
    });
    if (!tr.ok) return fail('code');
    const tok = await tr.json();
    // The id_token came straight from Google over TLS in exchange for our client secret,
    // so its claims can be read directly (OpenID Connect Core 3.1.3.7).
    let claims;
    try { claims = JSON.parse(atob(tok.id_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return back('signin=failed'); }
    if (claims.aud !== env.GOOGLE_CLIENT_ID || !/^(https:\/\/)?accounts\.google\.com$/.test(claims.iss) || claims.exp * 1000 < Date.now() || !claims.sub) return back('signin=failed');
    const { token } = await acct(env).signIn(String(claims.sub), claims.given_name || claims.name);
    return back('signin=ok', [`${COOKIE}=${token}; Path=/; Max-Age=${365 * 86400}; HttpOnly; Secure; SameSite=Lax`]);
  }

  if (p === '/api/me' && req.method === 'GET') {
    const u = await currentUser(req, env);
    if (u) { u.admin = String(env.ADMIN_USER_IDS || '1').split(',').map((x) => x.trim()).includes(String(u.id)); u.tester = !!(u.tester || u.admin); }
    const stale = !u && cookies(req)[COOKIE]; // a session that no longer exists (signed out elsewhere, deleted): forget it
    return json(u ? { signedIn: true, user: u, google: !!env.GOOGLE_CLIENT_ID } : { signedIn: false, google: !!env.GOOGLE_CLIENT_ID }, 200, stale ? { 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } : {});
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
  if (p === '/api/me/fprefs') { // the four Friends switches
    const body = await req.json().catch(() => ({}));
    const u = t ? await acct(env).setFprefs(t, body) : null;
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
