// Crash reports: every uncaught error, unhandled promise and swallowed-but-unexpected error goes to the
// console and, on flippergames.ca, to /api/ev as an 'error' event (the admin page lists them).
// Imported first in main.js so it hears errors from the very first line of the game.
// Each different error is sent once, and at most 10 a visit. app.js fills RC (version, screen, device id).
export const RC = { v: '', scr: () => '', dev: () => null, on: /(^|\.)flippergames\.ca$/.test(location.hostname) };
const seen = new Set();
const Q = [];
let sent = 0, T = 0;
// noise from the browser itself, not the game
const NOISE = /ResizeObserver loop|^Script error\.?$/;

export function reportErr(w, e) {
  try {
    const m = String((e && e.message) || e || '').slice(0, 200);
    if (NOISE.test(m)) return;
    console.error('[' + w + ']', e);
    const key = w + '|' + m;
    if (seen.has(key) || sent >= 10) return;
    seen.add(key); sent++;
    const s = String((e && e.stack) || '').split('\n').slice(0, 4).map((l) => l.trim().slice(0, 160)).join('\n');
    let scr = '';
    try { scr = String(RC.scr() || '').slice(0, 40); } catch (x) {}
    Q.push({ t: 'error', d: { w: String(w).slice(0, 40), m, s, v: RC.v, scr } });
    if (!T) T = setTimeout(flush, 3000);
  } catch (x) {}
}

function flush(beacon) {
  clearTimeout(T); T = 0;
  if (!Q.length || !RC.on) return;
  let dev = null;
  try { dev = RC.dev(); } catch (x) {}
  const body = JSON.stringify({ dev, v: RC.v, events: Q.splice(0, 10) });
  try {
    if (beacon && navigator.sendBeacon) { navigator.sendBeacon('/api/ev', new Blob([body], { type: 'application/json' })); return; }
    fetch('/api/ev', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' }, body }).catch(() => {});
  } catch (x) {}
}

// a fetch that resolves null when the network fails (offline, server down, not JSON), so the .then() that draws
// the result has no blanket catch: an error while drawing is a bug, and reaches the reporter
export function getJSON(url, opt) {
  return fetch(url, { credentials: 'same-origin', ...(opt || {}) }).then((r) => r.json()).catch(() => null);
}

try {
  window.addEventListener('error', (e) => reportErr('window', e.error || { message: e.message, stack: String(e.filename || '').split('/').pop() + ':' + e.lineno }));
  window.addEventListener('unhandledrejection', (e) => reportErr('promise', e.reason));
  window.addEventListener('pagehide', () => flush(true));
} catch (x) {}
