// Sign-in addresses (v0.57: a friend on www.flippergames.ca got Google's "Error 400: redirect_uri_mismatch").
// The Worker sends www to flippergames.ca, and the sign-in start never builds Google's redirect_uri from the request's host.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleAuth } from '../server/auth.js';

const env = { GOOGLE_CLIENT_ID: 'test-client' };
const start = (u, ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1') =>
  handleAuth(new Request(u, { headers: { 'User-Agent': ua } }), env, new URL(u));

test('sign-in start on flippergames.ca sends Google the apex redirect_uri and a fresh state', async () => {
  const r = await start('https://flippergames.ca/api/auth/google/start?return=%2Fleague-night%2F');
  assert.equal(r.status, 302);
  const g = new URL(r.headers.get('location'));
  assert.equal(g.host, 'accounts.google.com');
  assert.equal(g.searchParams.get('redirect_uri'), 'https://flippergames.ca/api/auth/google/callback');
  assert.match(g.searchParams.get('state'), /^[0-9a-f]{32}\./);
  assert.match(r.headers.get('set-cookie'), /fg_state=[0-9a-f]{32};/);
  const r2 = await start('https://flippergames.ca/api/auth/google/start?return=%2Fleague-night%2F');
  assert.notEqual(new URL(r2.headers.get('location')).searchParams.get('state'), g.searchParams.get('state'));
});

test('sign-in start on www (or any other address) goes to flippergames.ca first, never to Google with www', async () => {
  for (const u of ['https://www.flippergames.ca/api/auth/google/start?return=%2Fleague-night%2F', 'https://league-night.example.workers.dev/api/auth/google/start?return=%2F']) {
    const r = await start(u);
    const loc = r.headers.get('location');
    assert.equal(r.status, 302);
    assert.ok(loc.startsWith('https://flippergames.ca/api/auth/google/start?'), loc);
    assert.ok(!/www\./.test(loc));
    assert.equal(r.headers.get('set-cookie'), null, 'no state cookie on the wrong address');
  }
});
// the Worker's www redirect itself is checked against the test server in the signin-robust walkthrough
