// League Night service worker: network first, so updates arrive right away when online,
// with the last good copy of the game kept for offline solo and pass & play.
const CACHE = 'league-night-v2';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './badge-96.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/admin')) return; // fonts, PeerJS, game server, live data: straight to network
  e.respondWith((async () => {
    try {
      const ctl = new AbortController();
      const t = setTimeout(() => ctl.abort(), req.mode === 'navigate' ? 4000 : 8000);
      const res = await fetch(req, { signal: ctl.signal });
      clearTimeout(t);
      if (res.ok) { const c = await caches.open(CACHE); c.put(req.mode === 'navigate' ? './' : req, res.clone()); }
      return res;
    } catch {
      const hit = await caches.match(req.mode === 'navigate' ? './' : req);
      return hit || caches.match('./') || Response.error();
    }
  })());
});

// Push notifications: friend requests, invites
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  // LN-104: Android draws the small badge from its alpha channel only, so the full-colour icon showed as a white square
  e.waitUntil(self.registration.showNotification(d.title || 'League Night', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, icon: './icon-192.png', badge: './badge-96.png', data: { url: d.url || '/league-night/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/league-night/', self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if (c.url.includes('/league-night/') && 'focus' in c) { await c.focus(); try { c.postMessage({ t: 'open', url }); } catch {} return; } }
    return self.clients.openWindow(url);
  })());
});
