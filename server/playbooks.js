// Resources > Playbooks (flippergames.ca/resources/): Sam's notes for the machines at Flippins.
// The repo is public, so the notes live on the server, never in site/. Only admins see them all and can edit;
// everyone else sees only the ones marked "Show to everyone" (none at first, so visitors see "Coming soon").
// Stored as one JSON list in the Accounts kv table (no schema change).
const KEY = 'playbooks';
const ERAS = ['old', 'mid', 'modern'];
const clip = (s, n) => String(s == null ? '' : s).replace(/\r\n?/g, '\n').slice(0, n);

function all(db) {
  const r = db.q('SELECT v FROM kv WHERE k = ?', KEY)[0];
  try { const l = r ? JSON.parse(r.v) : []; return Array.isArray(l) ? l : []; } catch { return []; }
}
function put(db, list) { db.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v', KEY, JSON.stringify(list)); }
const sorted = (l) => l.slice().sort((a, b) => ERAS.indexOf(a.era) - ERAS.indexOf(b.era) || a.machine.localeCompare(b.machine));

export function pbList(db, admin) { return sorted(all(db).filter((p) => admin || p.shared)); }

export function pbSave(db, b, now) {
  const machine = clip(b.machine, 40).trim();
  if (!machine) return { ok: false, error: 'Give the playbook a machine name.' };
  const list = all(db);
  const id = /^[a-z0-9]{6,16}$/.test(b.id || '') ? b.id : null;
  const row = { id: id || crypto.randomUUID().replace(/-/g, '').slice(0, 10), machine, era: ERAS.includes(b.era) ? b.era : 'modern', notes: clip(b.notes, 20000), shared: !!b.shared, ts: now };
  const i = id ? list.findIndex((p) => p.id === id) : -1;
  if (id && i < 0) return { ok: false, error: 'That playbook was deleted.' };
  if (i >= 0) list[i] = row; else { if (list.length >= 200) return { ok: false, error: 'That is 200 playbooks, the most this page keeps.' }; list.push(row); }
  put(db, list);
  return { ok: true, playbook: row };
}

export function pbDelete(db, id) { put(db, all(db).filter((p) => p.id !== id)); return { ok: true }; }
