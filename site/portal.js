// flippergames.ca portal: the sun / moon switch (dark is the default) and who is signed in for the footer.
(() => {
  const root = document.documentElement, KEY = 'fg-theme';
  const set = (t) => {
    if (t === 'light') root.dataset.theme = 'light'; else delete root.dataset.theme;
    document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === (t === 'light' ? 'light' : 'dark'))));
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = t === 'light' ? '#17716f' : '#0b1022';
  };
  let cur = null; try { cur = localStorage.getItem(KEY); } catch {}
  set(cur);
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]'); if (!b) return;
    set(b.dataset.mode); try { localStorage.setItem(KEY, b.dataset.mode); } catch {}
  });
  const me = document.querySelector('[data-me]');
  if (me) fetch('/api/me', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => {
    if (j.signedIn) { me.textContent = 'Signed in as ' + (j.user && j.user.name || 'you'); me.removeAttribute('href'); }
  }).catch(() => {});
})();
