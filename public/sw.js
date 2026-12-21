// League Night service worker: network first, so updates arrive right away when online,
// with the last good copy of the game kept for offline solo and pass & play.
const CACHE = 'league-night-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return; // fonts, PeerJS, game server: straight to network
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
