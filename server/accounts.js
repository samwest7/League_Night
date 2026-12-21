// Player accounts (one Durable Object for the whole site, SQLite storage).
// Stores only the Google account id and a display name. No email.
import { DurableObject } from 'cloudflare:workers';

const SESSION_DAYS = 365;

async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const clean = (s) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff<>]/g, '').trim().slice(0, 14);

export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, google_sub TEXT UNIQUE NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL)`);
  }

  // Called after Google confirms who someone is. Returns a new session token.
  async signIn(sub, googleName) {
    const now = Date.now();
    let u = this.sql.exec('SELECT id, name FROM users WHERE google_sub = ?', sub).toArray()[0];
    if (!u) {
      const name = clean(String(googleName || '').split(/\s+/)[0]) || 'Player';
      this.sql.exec('INSERT INTO users (google_sub, name, created, seen) VALUES (?, ?, ?, ?)', sub, name, now, now);
      u = this.sql.exec('SELECT id, name FROM users WHERE google_sub = ?', sub).toArray()[0];
    } else this.sql.exec('UPDATE users SET seen = ? WHERE id = ?', now, u.id);
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    const token = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    this.sql.exec('INSERT INTO sessions (hash, user_id, created, expires) VALUES (?, ?, ?, ?)', await sha256(token), u.id, now, now + SESSION_DAYS * 864e5);
    this.sql.exec('DELETE FROM sessions WHERE expires < ?', now);
    return { token, user: { id: u.id, name: u.name } };
  }

  async whoami(token) {
    if (!token || token.length !== 64) return null;
    const r = this.sql.exec('SELECT u.id, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires > ?', await sha256(token), Date.now()).toArray()[0];
    return r ? { id: r.id, name: r.name } : null;
  }

  async rename(token, name) {
    const u = await this.whoami(token);
    const n = clean(name);
    if (!u || !n) return null;
    this.sql.exec('UPDATE users SET name = ? WHERE id = ?', n, u.id);
    return { id: u.id, name: n };
  }

  async signOut(token) {
    if (token) this.sql.exec('DELETE FROM sessions WHERE hash = ?', await sha256(token));
    return true;
  }

  async deleteMe(token) { // "delete my data"
    const u = await this.whoami(token);
    if (!u) return false;
    this.sql.exec('DELETE FROM sessions WHERE user_id = ?', u.id);
    this.sql.exec('DELETE FROM users WHERE id = ?', u.id);
    return true;
  }
}
