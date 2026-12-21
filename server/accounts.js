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
    // stats, leaderboards, collectibles, analytics
    this.sql.exec(`CREATE TABLE IF NOT EXISTS results (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, dev TEXT, mode TEXT, machine TEXT, score INTEGER, place INTEGER, players INTEGER, lp REAL)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS results_ts ON results(ts)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS nights (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, dev TEXT, mode TEXT, lp REAL, place INTEGER, players INTEGER, multiballs INTEGER, wizards INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS collect (uid INTEGER, k TEXT, ts INTEGER, PRIMARY KEY (uid, k))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, dev TEXT, v TEXT, t TEXT, d TEXT)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS events_ts ON events(ts)`);
  }

  // ---- analytics events (raw events kept 90 days)
  async logEvents(uid, dev, v, evs) {
    const now = Date.now();
    for (const e of evs) this.sql.exec('INSERT INTO events (ts, uid, dev, v, t, d) VALUES (?, ?, ?, ?, ?, ?)', now, uid, dev, v, e.t, JSON.stringify(e.d || {}).slice(0, 2000));
    if (Math.random() < 0.02) this.sql.exec('DELETE FROM events WHERE ts < ?', now - 90 * 864e5);
    return true;
  }

  // ---- results (one row per player per machine, one per player per night)
  async addResult(uid, dev, r) {
    if (r.kind === 'machine') this.sql.exec('INSERT INTO results (ts, uid, dev, mode, machine, score, place, players, lp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', Date.now(), uid, dev, r.mode, r.machine, r.score, r.place, r.players, r.lp);
    else if (r.kind === 'night') this.sql.exec('INSERT INTO nights (ts, uid, dev, mode, lp, place, players, multiballs, wizards) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', Date.now(), uid, dev, r.mode, r.lp, r.place, r.players, r.multiballs || 0, r.wizards || 0);
    return true;
  }

  async collect(uid, keys) {
    const now = Date.now();
    for (const k of keys) this.sql.exec('INSERT OR IGNORE INTO collect (uid, k, ts) VALUES (?, ?, ?)', uid, k, now);
    return this.sql.exec('SELECT k, ts FROM collect WHERE uid = ? ORDER BY ts', uid).toArray();
  }

  async myStats(uid) {
    const q = (sql, ...a) => this.sql.exec(sql, ...a).toArray();
    const nights = q('SELECT COUNT(*) n, SUM(place = 1) wins, SUM(lp) lp, SUM(multiballs) mb, SUM(wizards) wz FROM nights WHERE uid = ?', uid)[0];
    const machines = q('SELECT machine, COUNT(*) n, MAX(score) best, SUM(place = 1) wins FROM results WHERE uid = ? GROUP BY machine ORDER BY machine', uid);
    const collected = q('SELECT k, ts FROM collect WHERE uid = ? ORDER BY ts', uid);
    return { nights, machines, collected };
  }

  async leaderboard(since) {
    const q = (sql, ...a) => this.sql.exec(sql, ...a).toArray();
    const best = q(`SELECT r.machine, u.name, MAX(r.score) score FROM results r JOIN users u ON u.id = r.uid
                    WHERE r.ts >= ? AND r.uid IS NOT NULL GROUP BY r.machine, r.uid ORDER BY r.machine, score DESC`, since);
    const byMachine = {};
    for (const r of best) (byMachine[r.machine] = byMachine[r.machine] || []).length < 5 && byMachine[r.machine].push({ name: r.name, score: r.score });
    const lp = q(`SELECT u.name, SUM(n.lp) lp, COUNT(*) nights, SUM(n.place = 1) wins FROM nights n JOIN users u ON u.id = n.uid
                  WHERE n.ts >= ? GROUP BY n.uid ORDER BY lp DESC LIMIT 10`, since);
    return { since, byMachine, lp };
  }

  // ---- private dashboard for the site owner
  async adminSummary(now) {
    const q = (sql, ...a) => this.sql.exec(sql, ...a).toArray();
    const day = 864e5, d1 = now - day, d7 = now - 7 * day;
    const who = (alias) => `COALESCE(${alias}.uid, ${alias}.dev)`;
    const period = (since) => {
      const ev = q(`SELECT t, COUNT(*) n, COUNT(DISTINCT ${who('e')}) people FROM events e WHERE ts >= ? GROUP BY t`, since);
      const by = Object.fromEntries(ev.map((r) => [r.t, r]));
      const starts = (by.start || {}).n || 0, ends = (by.end || {}).n || 0;
      const len = q(`SELECT AVG(json_extract(d, '$.min')) m FROM events WHERE t = 'end' AND ts >= ?`, since)[0];
      return { opens: (by.open || {}).n || 0, people: q(`SELECT COUNT(DISTINCT ${who('e')}) n FROM events e WHERE ts >= ?`, since)[0].n,
        starts, finished: ends, finishRate: starts ? Math.round((100 * ends) / starts) : null, avgMinutes: len.m ? Math.round(len.m) : null,
        signIns: q('SELECT COUNT(*) n FROM users WHERE seen >= ?', since)[0].n };
    };
    const daily = q(`SELECT strftime('%Y-%m-%d', ts / 1000 - 4 * 3600, 'unixepoch') day, SUM(t = 'start') starts, SUM(t = 'end') finished, COUNT(DISTINCT ${who('e')}) people
                     FROM events e WHERE ts >= ? GROUP BY day ORDER BY day`, now - 14 * day);
    const modes = q(`SELECT json_extract(d, '$.mode') mode, COUNT(*) n FROM events WHERE t = 'start' AND ts >= ? GROUP BY mode ORDER BY n DESC`, d7);
    const quits = q(`SELECT json_extract(d, '$.machine') machine, json_extract(d, '$.ball') ball, COUNT(*) n FROM events WHERE t = 'quit' AND ts >= ? GROUP BY machine, ball ORDER BY n DESC LIMIT 20`, d7);
    const active = q(`SELECT COALESCE(u.name, 'Guest ' || substr(e.dev, 2, 4)) name, COUNT(*) games FROM events e LEFT JOIN users u ON u.id = e.uid
                      WHERE e.t = 'start' AND e.ts >= ? GROUP BY ${who('e')} ORDER BY games DESC LIMIT 10`, d7);
    const highs = q(`SELECT r.machine, COALESCE(u.name, 'Guest ' || substr(r.dev, 2, 4)) name, MAX(r.score) score FROM results r LEFT JOIN users u ON u.id = r.uid
                     GROUP BY r.machine ORDER BY r.machine`);
    const balance = q(`SELECT json_extract(d, '$.machine') machine, COUNT(*) balls, ROUND(AVG(json_extract(d, '$.score'))) avgBall,
                       ROUND(100.0 * SUM(json_extract(d, '$.tilt')) / COUNT(*)) tiltPct FROM events WHERE t = 'ball' AND ts >= ? GROUP BY machine ORDER BY machine`, now - 30 * day);
    const objs = q(`SELECT json_extract(e.d, '$.machine') machine, j.value obj, COUNT(*) n FROM events e, json_each(json_extract(e.d, '$.objs')) j
                    WHERE e.t = 'ball' AND e.ts >= ? GROUP BY machine, obj ORDER BY machine, n DESC`, now - 30 * day);
    const versions = q(`SELECT v, COUNT(DISTINCT ${who('e')}) people, SUM(t = 'start') starts, SUM(t = 'error') errors FROM events e WHERE ts >= ? GROUP BY v ORDER BY v DESC LIMIT 6`, d7);
    const errors = q(`SELECT ts, v, d FROM events WHERE t = 'error' ORDER BY ts DESC LIMIT 15`);
    const totals = { users: q('SELECT COUNT(*) n FROM users')[0].n, nights: q('SELECT COUNT(*) n FROM nights')[0].n, results: q('SELECT COUNT(*) n FROM results')[0].n };
    return { now, today: period(d1), week: period(d7), daily, modes, quits, active, highs, balance, objs, versions, errors, totals };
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
