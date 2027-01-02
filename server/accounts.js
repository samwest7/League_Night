// Player accounts (one Durable Object for the whole site, SQLite storage).
// Stores only the Google account id and a display name. No email.
import { DurableObject } from 'cloudflare:workers';
import { safeName } from './names.js';
import { makeVapid, sendPush } from './push.js';
import { trophySchema, trophyTouch, trophyCase, pinsOf, trophyPin, trophyCompare } from './trophies.js';
import { odSchema, odState, odTonight, odStart, odRun, odFinish, odCron, odAdmin, odAdminSet } from './opendoors.js';
import { notifySchema, groupsOf, setGroups, groupOn, lbAlert } from './notify.js';
import { weekStart } from './api.js';

const SESSION_DAYS = 365;
const rnd = (n) => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(n))].map((b) => A[b % A.length]).join(''); };
function km(a, b, c, d) { const r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }

async function sha256(s) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const clean = (s) => safeName(String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff<>]/g, '').trim().slice(0, 14), '');

// Friends switches, with Sam's defaults (Dec 27): friends can watch and ask to join; nobody joins without asking; not hidden
const FP_DEF = { watch: true, ask: true, free: false, hide: false };
function fpOf(txt) { let o = {}; try { o = JSON.parse(txt || '{}') || {}; } catch {} const f = {}; for (const k of Object.keys(FP_DEF)) f[k] = typeof o[k] === 'boolean' ? o[k] : FP_DEF[k]; return f; }
// What a friend's phone last said it was doing, as one plain status (the heartbeat's d)
function liveSt(d) {
  const st = { w: d.w };
  if (d.m) st.m = String(d.m).slice(0, 40);
  if (d.mi != null) st.mi = d.mi | 0;
  if (d.nm) st.nm = d.nm | 0;
  if (d.ball) st.ball = d.ball | 0;
  if (d.n) st.n = d.n | 0;
  if (d.tour && typeof d.tour === 'object') st.tour = { c: String(d.tour.c || '').slice(0, 30), nt: d.tour.nt | 0 };
  if (d.daily) st.daily = 1;
  if (d.pty && typeof d.pty === 'object') st.pty = { h: clean(d.pty.h) || 'A friend', me: d.pty.me ? 1 : 0 }; // LN-206: in a party (whose), between games when w is lobby
  return st;
}

export class Accounts extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, google_sub TEXT UNIQUE NOT NULL, name TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL)`);
    // stats, leaderboards, collectibles, analytics
    this.sql.exec(`CREATE TABLE IF NOT EXISTS results (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, dev TEXT, mode TEXT, machine TEXT, score INTEGER, place INTEGER, players INTEGER, lp REAL)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS results_ts ON results(ts)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS results_mu ON results(machine, uid)`); // boards and each player's history per machine
    this.sql.exec(`CREATE TABLE IF NOT EXISTS nights (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, dev TEXT, mode TEXT, lp REAL, place INTEGER, players INTEGER, multiballs INTEGER, wizards INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS collect (uid INTEGER, k TEXT, ts INTEGER, PRIMARY KEY (uid, k))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, dev TEXT, v TEXT, t TEXT, d TEXT)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS events_ts ON events(ts)`);
    // Jan 2: the dashboard's feed and chart read every event each minute and used up the free plan's daily reads.
    // These let them read only the kinds of events they show, and each device's first visit in one step.
    this.sql.exec(`CREATE INDEX IF NOT EXISTS events_t_ts ON events(t, ts)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS events_open_dev ON events(dev, ts) WHERE t = 'open'`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS collect_ts ON collect(ts)`);
    this.sql.exec(`CREATE INDEX IF NOT EXISTS results_uid ON results(uid, machine)`); // a player's own scores (profile, stats, compare)
    // community: ranked results, friends, invites, leagues, public tables
    for (const q of ['ALTER TABLE users ADD COLUMN banned INTEGER DEFAULT 0', 'ALTER TABLE users ADD COLUMN rating REAL DEFAULT 1000',
      'ALTER TABLE users ADD COLUMN rgames INTEGER DEFAULT 0', 'ALTER TABLE users ADD COLUMN leaves INTEGER DEFAULT 0',

      'ALTER TABLE results ADD COLUMN ranked INTEGER DEFAULT 0', 'ALTER TABLE nights ADD COLUMN ranked INTEGER DEFAULT 0', 'ALTER TABLE users ADD COLUMN code TEXT',
      'ALTER TABLE users ADD COLUMN initials TEXT', 'ALTER TABLE users ADD COLUMN credits INTEGER DEFAULT 0', 'ALTER TABLE results ADD COLUMN matched INTEGER DEFAULT 0', 'ALTER TABLE users ADD COLUMN tester INTEGER DEFAULT 0', 'ALTER TABLE users ADD COLUMN fprefs TEXT']) { try { this.sql.exec(q); } catch {} }
    this.sql.exec(`CREATE UNIQUE INDEX IF NOT EXISTS users_code ON users(code)`);
    // testers: players who can play machines that are still locked (switched on by the admin, or by a private tester link)
    this.sql.exec(`CREATE TABLE IF NOT EXISTS tester_codes (code TEXT PRIMARY KEY, created INTEGER, uses INTEGER DEFAULT 0, revoked INTEGER DEFAULT 0)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS friends (a INTEGER, b INTEGER, ts INTEGER, PRIMARY KEY (a, b))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS freq (src INTEGER, dst INTEGER, ts INTEGER, PRIMARY KEY (src, dst))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS invites (id INTEGER PRIMARY KEY AUTOINCREMENT, src INTEGER, dst INTEGER, room TEXT, ts INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS leagues (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE, name TEXT, venue TEXT, lat REAL, lng REAL, radius REAL, night TEXT, goal_n INTEGER, jkey TEXT, created INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS tour (uid INTEGER PRIMARY KEY, data TEXT, ts INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS slow_games (code TEXT PRIMARY KEY, info TEXT, ts INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS slow_members (code TEXT, uid INTEGER, PRIMARY KEY (code, uid))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS weeklies (week TEXT, who TEXT, uid INTEGER, name TEXT, best INTEGER DEFAULT 0, tries INTEGER DEFAULT 0, done INTEGER DEFAULT 0, ts INTEGER, PRIMARY KEY (week, who))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS weekly_runs (tok TEXT PRIMARY KEY, week TEXT, who TEXT, done INTEGER DEFAULT 0, ts INTEGER)`);
    for (const q of ['ALTER TABLE weekly_runs ADD COLUMN day TEXT', 'ALTER TABLE weekly_runs ADD COLUMN score INTEGER']) { try { this.sql.exec(q); } catch {} }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS dailies (day TEXT, who TEXT, uid INTEGER, name TEXT, code TEXT, score INTEGER DEFAULT 0, done INTEGER DEFAULT 0, ts INTEGER, PRIMARY KEY (day, who))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS pushsubs (endpoint TEXT PRIMARY KEY, uid INTEGER, p256dh TEXT, auth TEXT, ts INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS blocks (a INTEGER, b INTEGER, ts INTEGER, PRIMARY KEY (a, b))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY AUTOINCREMENT, src INTEGER, dst INTEGER, reason TEXT, ts INTEGER, done INTEGER DEFAULT 0)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, uid INTEGER, dev TEXT, rating INTEGER, cat TEXT, text TEXT, ctx TEXT, done INTEGER DEFAULT 0)`);
    for (const q of ['ALTER TABLE leagues ADD COLUMN night_dow INTEGER', 'ALTER TABLE leagues ADD COLUMN night_min INTEGER']) { try { this.sql.exec(q); } catch {} }
    this.sql.exec(`CREATE TABLE IF NOT EXISTS lmembers (lid INTEGER, uid INTEGER, ts INTEGER, PRIMARY KEY (lid, uid))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS pub (code TEXT PRIMARY KEY, info TEXT, ts INTEGER)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS live (who TEXT PRIMARY KEY, uid INTEGER, ts INTEGER, d TEXT)`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS livegames (code TEXT PRIMARY KEY, info TEXT, ts INTEGER)`);
    // history for the dashboard graph: who was around each hour, and which online tables were running
    this.sql.exec(`CREATE TABLE IF NOT EXISTS seen_hour (hour INTEGER, who TEXT, w TEXT, PRIMARY KEY (hour, who, w))`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS game_hour (hour INTEGER, code TEXT, ranked INTEGER, PRIMARY KEY (hour, code))`);
    if (!this.sql.exec('SELECT COUNT(*) n FROM leagues').toArray()[0].n) {
      this.sql.exec('INSERT INTO leagues (slug, name, venue, lat, lng, radius, night, goal_n, jkey, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        'flippins', 'Flippins League', 'Flippins Bar/Arcade, 375 King St, Fredericton', 45.9612, -66.6423, 200, 'Thursdays 7 pm', 100, rnd(10), Date.now());
    }
    trophySchema(this.sql); // trophies: server/trophies.js
    this.ensureSchedule();
    odSchema(this.sql); // Open Doors league nights: server/opendoors.js
    notifySchema(this.sql); // notification groups (LN-123): server/notify.js
  }
  q(sql, ...a) { return this.sql.exec(sql, ...a).toArray(); }
  ensureSchedule() { this.sql.exec("UPDATE leagues SET night_dow = 4, night_min = 1140 WHERE slug = 'flippins' AND night_dow IS NULL"); }

  // ---- games recorded by the game server (the only ones that count for leaderboards)
  async recordMachine(g) {
    const now = Date.now();
    for (const p of g.players) if (p.uid || p.dev) { // a guest in a server solo game is kept by device, so claimResult can move it to their account
      this.sql.exec('INSERT INTO results (ts, uid, dev, mode, machine, score, place, players, lp, ranked, matched) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        now, p.uid || null, p.uid ? null : String(p.dev).slice(0, 40), g.mode || 'online', String(g.machine).slice(0, 40), Math.round((+p.score || 0) * 4) / 4, p.place | 0, g.n | 0, +p.lp || 0, g.ranked ? 1 : 0, p.matched ? 1 : 0);
      if (p.matched && p.uid) this.sql.exec('UPDATE users SET credits = COALESCE(credits, 0) + 1 WHERE id = ?', p.uid); // the room's own match draw: the server's record is the truth
      if (p.uid) this.ctx.waitUntil(this.lbPassed(p.uid, String(g.machine).slice(0, 40), Math.round((+p.score || 0) * 4) / 4, now).catch(() => {}));
    }
    trophyTouch(this, String(g.machine).slice(0, 40));
    return true;
  }
  async recordNight(g) {
    const now = Date.now();
    for (const p of g.players) if (p.uid) this.sql.exec('INSERT INTO nights (ts, uid, dev, mode, lp, place, players, multiballs, wizards, ranked) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)',
      now, p.uid, g.mode || 'online', +p.lp || 0, p.place | 0, g.n | 0, p.mb | 0, p.wz | 0, g.ranked ? 1 : 0);
    if (!g.ranked) return { ok: true };
    // Rating (Elo, every pair of people at the table; leaving counts as last place)
    const ps = g.players.filter((p) => p.uid);
    const R = Object.fromEntries(ps.map((p) => [p.uid, (this.q('SELECT rating FROM users WHERE id = ?', p.uid)[0] || {}).rating || 1000]));
    const K = 32 / Math.max(1, ps.length - 1), deltas = {};
    for (const a of ps) {
      let dl = 0;
      for (const b of ps) if (a !== b) { const sc = a.place < b.place ? 1 : a.place === b.place ? 0.5 : 0; dl += K * (sc - 1 / (1 + 10 ** ((R[b.uid] - R[a.uid]) / 400))); }
      deltas[a.uid] = Math.round(dl);
    }
    const ratings = {};
    for (const p of ps) {
      this.sql.exec('UPDATE users SET rating = ?, rgames = rgames + 1, leaves = leaves + ? WHERE id = ?', R[p.uid] + deltas[p.uid], p.left ? 1 : 0, p.uid);
      ratings[p.uid] = Math.round(R[p.uid] + deltas[p.uid]);
    }
    return { ok: true, deltas, ratings };
  }

  // ---- City Tour progress (one save per account)
  async tourGet(uid) { const r = this.q('SELECT data, ts FROM tour WHERE uid = ?', uid)[0]; return r ? { data: JSON.parse(r.data), ts: r.ts } : { data: null, ts: 0 }; }
  async tourPut(uid, data) { this.sql.exec('INSERT INTO tour (uid, data, ts) VALUES (?, ?, ?) ON CONFLICT(uid) DO UPDATE SET data = excluded.data, ts = excluded.ts', uid, JSON.stringify(data), Date.now()); return true; }
  async tourDel(uid) { this.sql.exec('DELETE FROM tour WHERE uid = ?', uid); return true; }

  // ---- daily challenge: the first table someone starts each day is their official try
  async dailyStart(day, who, uid, name, code) {
    this.sql.exec('INSERT OR IGNORE INTO dailies (day, who, uid, name, code, ts) VALUES (?, ?, ?, ?, ?, ?)', day, who, uid, name, code, Date.now());
    const r = this.q('SELECT code FROM dailies WHERE day = ? AND who = ?', day, who)[0];
    return { official: !!r && r.code === code };
  }
  // a guest who signs in after today's official try: the finished try moves to their account (once, and only if
  // the account has no try of its own today), so it goes on the board under their name
  // Returns 'moved', 'had' (the account already has today's try, so the guest one stays off the board) or null (nothing to move).
  async dailyClaim(day, dev, uid, name) {
    const who = 'u' + uid;
    if (!this.q('SELECT 1 FROM dailies WHERE day = ? AND who = ? AND uid IS NULL AND done = 1', day, dev).length) return null;
    if (this.q('SELECT 1 FROM dailies WHERE day = ? AND who = ?', day, who).length) return 'had';
    this.sql.exec('UPDATE dailies SET who = ?, uid = ?, name = ? WHERE day = ? AND who = ? AND uid IS NULL AND done = 1', who, uid, name, day, dev);
    return 'moved';
  }
  // why a finished try didn't count: today's official try was another game, or there's no such try for this player
  async dailyWhy(day, who) { const r = this.q('SELECT done FROM dailies WHERE day = ? AND who = ?', day, who)[0]; return r ? (r.done ? 'played' : 'other') : 'none'; }
  async dailyRow(who, code) { return this.q('SELECT day, done FROM dailies WHERE who = ? AND code = ? ORDER BY ts DESC LIMIT 1', who, code)[0] || null; }
  // daily streak collectibles are only given by the server, when a daily is finished
  async streakAwards(who, uid, day, steps) {
    const n = this.streakOf(who, day), out = [];
    for (const [k, need] of steps) if (n >= need) {
      if (uid) { const had = this.q('SELECT 1 FROM collect WHERE uid = ? AND k = ?', uid, k).length; if (!had) { this.sql.exec('INSERT OR IGNORE INTO collect (uid, k, ts) VALUES (?, ?, ?)', uid, k, Date.now()); out.push(k); } }
      else out.push(k);
    }
    return { streak: n, earned: out };
  }
  async dailyFinish(day, who, code, score) {
    this.sql.exec('UPDATE dailies SET score = ?, done = 1, ts = ? WHERE day = ? AND who = ? AND code = ? AND done = 0', Math.round((+score || 0) * 4) / 4, Date.now(), day, who, code);
    return true;
  }
  streakOf(who, today) {
    const days = this.q('SELECT day FROM dailies WHERE who = ? AND done = 1 ORDER BY day DESC LIMIT 400', who).map((r) => r.day);
    let n = 0, d = new Date(today + 'T12:00:00Z');
    if (days[0] !== today) d = new Date(d.getTime() - 864e5); // today not played yet: the streak runs to yesterday
    for (const day of days) { const want = d.toISOString().slice(0, 10); if (day === want) { n++; d = new Date(d.getTime() - 864e5); } else if (day < want) break; }
    return n;
  }
  // ---- take-your-time games: the list each player sees under "Your games"
  async slowSet(code, info, uids) {
    this.sql.exec('INSERT OR REPLACE INTO slow_games (code, info, ts) VALUES (?, ?, ?)', code, JSON.stringify(info), Date.now());
    this.sql.exec('DELETE FROM slow_members WHERE code = ?', code);
    for (const u of uids) this.sql.exec('INSERT OR IGNORE INTO slow_members (code, uid) VALUES (?, ?)', code, u);
    return true;
  }
  async slowMine(uid) {
    const now = Date.now();
    if (Math.random() < 0.05) { this.sql.exec("DELETE FROM slow_members WHERE code IN (SELECT code FROM slow_games WHERE ts < ?)", now - 14 * 864e5); this.sql.exec('DELETE FROM slow_games WHERE ts < ?', now - 14 * 864e5); }
    return this.q('SELECT g.code, g.info, g.ts FROM slow_members m JOIN slow_games g ON g.code = m.code WHERE m.uid = ? ORDER BY g.ts DESC LIMIT 20', uid)
      .map((r) => Object.assign(JSON.parse(r.info), { code: r.code, ts: r.ts }))
      .filter((g) => g.phase !== 'closed' && (g.phase !== 'over' || now - g.ts < 3 * 864e5));
  }
  async slowLeave(uid, code) { this.sql.exec('DELETE FROM slow_members WHERE code = ? AND uid = ?', code, uid); return true; }
  async dailyDays(who, today) { // the last 30 days that had players, newest first
    const days = this.q('SELECT day, COUNT(*) n FROM dailies WHERE done = 1 AND day < ? GROUP BY day ORDER BY day DESC LIMIT 30', today);
    return days.map((d) => {
      const top = this.q('SELECT x.name, x.score FROM dailies x JOIN users u ON u.id = x.uid WHERE x.day = ? AND x.done = 1 AND u.banned = 0 ORDER BY x.score DESC, x.ts LIMIT 1', d.day)[0] || null;
      const me = who ? this.q('SELECT score FROM dailies WHERE day = ? AND who = ? AND done = 1', d.day, who)[0] : null;
      return { day: d.day, players: d.n, top, me: me ? me.score : null };
    });
  }
  async weeklyStart(week, who, uid, name, tok, day) { // one official try a day; the best of the week counts
    this.sql.exec('INSERT OR IGNORE INTO weeklies (week, who, uid, name, ts) VALUES (?, ?, ?, ?, ?)', week, who, uid, name, Date.now());
    if (this.q('SELECT 1 FROM weekly_runs WHERE week = ? AND who = ? AND day = ?', week, who, day).length) return { official: false };
    this.sql.exec('UPDATE weeklies SET tries = tries + 1, name = ?, uid = ? WHERE week = ? AND who = ?', name, uid, week, who);
    this.sql.exec('INSERT INTO weekly_runs (tok, week, who, ts, day) VALUES (?, ?, ?, ?, ?)', tok, week, who, Date.now(), day);
    return { official: true };
  }
  async weeklyRun(who, tok) { return this.q('SELECT week, done FROM weekly_runs WHERE tok = ? AND who = ?', tok, who)[0] || null; }
  async weeklyFinish(week, who, tok, score) {
    this.sql.exec('UPDATE weekly_runs SET done = 1, score = ? WHERE tok = ?', Math.round((+score || 0) * 4) / 4, tok);
    const r = this.q('SELECT best, done FROM weeklies WHERE week = ? AND who = ?', week, who)[0];
    const better = !r.done || score > r.best;
    if (better) this.sql.exec('UPDATE weeklies SET best = ?, done = 1, ts = ? WHERE week = ? AND who = ?', Math.round((+score || 0) * 4) / 4, Date.now(), week, who);
    return { best: better ? score : r.best, newBest: better };
  }
  async weeklyBoard(week, who, today) {
    const top = this.q(`SELECT x.who, x.name, x.best AS score, x.uid FROM weeklies x JOIN users u ON u.id = x.uid WHERE x.week = ? AND x.done = 1 AND u.banned = 0 ORDER BY x.best DESC, x.ts LIMIT 20`, week);
    const runsOf = (w) => this.q('SELECT day, score, done FROM weekly_runs WHERE week = ? AND who = ? AND day IS NOT NULL ORDER BY day', week, w).map((r) => ({ day: r.day, score: r.done ? r.score : null }));
    for (const r of top) { r.runs = runsOf(r.who); delete r.who; }
    const me = who ? this.q('SELECT best, tries, done FROM weeklies WHERE week = ? AND who = ?', week, who)[0] || null : null;
    const rank = me && me.done ? this.q('SELECT COUNT(*) n FROM weeklies x JOIN users u ON u.id = x.uid WHERE x.week = ? AND x.done = 1 AND x.best > ?', week, me.best)[0].n + 1 : null;
    const players = this.q('SELECT COUNT(*) n FROM weeklies WHERE week = ? AND done = 1', week)[0].n;
    const runs = who ? runsOf(who) : [];
    return { week, top, me: me ? { best: me.done ? me.best : null, used: runs.length, rank, runs, today: runs.some((r) => r.day === today) } : null, players };
  }
  async weeklyWeeks(who, cur) {
    return this.q('SELECT week, COUNT(*) n FROM weeklies WHERE done = 1 AND week < ? GROUP BY week ORDER BY week DESC LIMIT 12', cur).map((w) => {
      const top = this.q('SELECT x.name, x.best AS score FROM weeklies x JOIN users u ON u.id = x.uid WHERE x.week = ? AND x.done = 1 AND u.banned = 0 ORDER BY x.best DESC, x.ts LIMIT 1', w.week)[0] || null;
      const me = who ? this.q('SELECT best FROM weeklies WHERE week = ? AND who = ? AND done = 1', w.week, who)[0] : null;
      return { week: w.week, players: w.n, top, me: me ? me.best : null };
    });
  }
  async dailyBoard(day, who) {
    const top = this.q(`SELECT x.name, x.score, x.uid FROM dailies x JOIN users u ON u.id = x.uid WHERE x.day = ? AND x.done = 1 AND u.banned = 0 ORDER BY x.score DESC, x.ts LIMIT 20`, day);
    const me = who ? this.q('SELECT score, done, code FROM dailies WHERE day = ? AND who = ?', day, who)[0] || null : null;
    const rank = me && me.done ? this.q('SELECT COUNT(*) n FROM dailies x JOIN users u ON u.id = x.uid WHERE x.day = ? AND x.done = 1 AND x.score > ?', day, me.score)[0].n + 1 : null;
    const players = this.q('SELECT COUNT(*) n FROM dailies WHERE day = ? AND done = 1', day)[0].n;
    return { day, top, me: me ? { score: me.score, done: !!me.done, started: true, rank } : null, players, streak: who ? this.streakOf(who, day) : 0 };
  }

  // ---- timed jobs (every 15 minutes): Open Doors reminders and results, and daily-streak nudges
  async cronTick(now) {
    this.ensureSchedule();
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Halifax', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(now).map((x) => [x.type, x.value]));
    const today = `${parts.year}-${parts.month}-${parts.day}`, mins = +parts.hour * 60 + +parts.minute;
    const once = (k) => { if (this.q('SELECT 1 FROM kv WHERE k = ?', k)[0]) return false; this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?)', k, String(now)); return true; };
    // league nights are Open Doors now: the hour-before reminder, Monday's machines and the results (server/opendoors.js)
    let sent = await odCron(this, now, once);
    if (mins >= 19 * 60 && mins < 19 * 60 + 15 && once('dsrem:' + today)) {
      const yest = new Date(new Date(today + 'T12:00:00Z').getTime() - 864e5).toISOString().slice(0, 10);
      for (const r of this.q(`SELECT DISTINCT x.uid FROM dailies x WHERE x.day = ? AND x.done = 1 AND x.uid IS NOT NULL AND x.uid NOT IN (SELECT uid FROM dailies WHERE day = ? AND uid IS NOT NULL)`, yest, today)) {
        const st = this.streakOf('u' + r.uid, today);
        if (st >= 2) sent += await this.notify(r.uid, { title: `Keep your ${st}-day streak`, body: 'Today\u2019s daily challenge is waiting.', url: '/league-night/?open=daily', tag: 'daily' }, 'streak');
      }
    }
    return { sent };
  }

  // ---- Open Doors (server/opendoors.js)
  async odState(slug, uid, now, past) { return odState(this, slug, uid, now, past); }
  async odTonight(now) { return odTonight(this, now); }
  async odStart(slug, slot, uid, name, now, tok) { return odStart(this, slug, slot, uid, name, now, tok); }
  async odRun(tok, uid) { return odRun(this, tok, uid); }
  async odFinish(tok, uid, score, now) { return odFinish(this, tok, uid, score, now); }
  async odAdmin(now) { return odAdmin(this, now); }
  async odAdminSet(b) { return odAdminSet(this, b); }

  // ---- friends
  myCode(uid) {
    const r = this.q('SELECT code FROM users WHERE id = ?', uid)[0];
    if (!r) return null;
    if (r.code) return r.code;
    for (let i = 0; i < 20; i++) { const c = rnd(6); try { this.sql.exec('UPDATE users SET code = ? WHERE id = ?', c, uid); return c; } catch {} }
    return null;
  }
  blocked(a, b) { return !!this.q('SELECT 1 FROM blocks WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', a, b, b, a)[0]; }
  banned(uid) { return !!(this.q('SELECT banned FROM users WHERE id = ?', uid)[0] || {}).banned; }
  areFriends(a, b) { return !!this.q('SELECT 1 FROM friends WHERE a = ? AND b = ?', a, b)[0]; }
  shareLeague(a, b) { return !!this.q('SELECT 1 FROM lmembers x JOIN lmembers y ON x.lid = y.lid WHERE x.uid = ? AND y.uid = ?', a, b)[0]; }
  async social(uid, now) {
    this.sql.exec('UPDATE users SET seen = ? WHERE id = ?', now, uid);
    this.sql.exec('DELETE FROM invites WHERE ts < ?', now - 30 * 60e3);
    // a friend's status (menu, lobby, a machine and ball, City Tour), unless they chose Appear offline
    const stOf = {};
    for (const r of this.q(`SELECT l.uid, l.d FROM live l JOIN friends f ON f.b = l.uid WHERE f.a = ? AND l.ts > ? ORDER BY l.ts`, uid, now - 150e3)) { try { stOf[r.uid] = liveSt(JSON.parse(r.d)); } catch {} }
    const friends = this.q(`SELECT u.id, u.name, u.seen, u.fprefs FROM friends f JOIN users u ON u.id = f.b WHERE f.a = ? ORDER BY u.seen DESC`, uid)
      .map((f) => { const hide = fpOf(f.fprefs).hide, online = !hide && now - f.seen < 150e3; return Object.assign({ id: f.id, name: f.name, online, seen: hide ? 0 : f.seen }, online && stOf[f.id] ? { st: stOf[f.id] } : {}); })
      .sort((a, b) => (b.online - a.online) || (b.seen - a.seen));
    const requests = this.q('SELECT u.id, u.name FROM freq r JOIN users u ON u.id = r.src WHERE r.dst = ? ORDER BY r.ts', uid);
    const sent = this.q('SELECT u.id, u.name FROM freq r JOIN users u ON u.id = r.dst WHERE r.src = ? ORDER BY r.ts', uid);
    const invites = this.q(`SELECT i.id, i.room, i.ts, u.name FROM invites i JOIN users u ON u.id = i.src WHERE i.dst = ? AND i.ts > ? ORDER BY i.ts DESC LIMIT 5`, uid, now - 15 * 60e3);
    const me = this.q('SELECT ROUND(rating) rating, rgames, leaves FROM users WHERE id = ?', uid)[0] || {};
    const leagues = this.q('SELECT l.slug, l.name FROM lmembers m JOIN leagues l ON l.id = m.lid WHERE m.uid = ?', uid);
    const blocked = this.q('SELECT u.id, u.name FROM blocks b JOIN users u ON u.id = b.b WHERE b.a = ?', uid);
    const live = this.q(`SELECT u.id, u.name, u.fprefs, l.d, l.ts, (SELECT 1 FROM friends f WHERE f.a = ?1 AND f.b = u.id) fr
      FROM live l JOIN users u ON u.id = l.uid WHERE l.ts > ?2 AND l.uid != ?1 AND u.banned = 0
      AND (l.uid IN (SELECT b FROM friends WHERE a = ?1) OR l.uid IN (SELECT y.uid FROM lmembers x JOIN lmembers y ON x.lid = y.lid WHERE x.uid = ?1))
      AND l.uid NOT IN (SELECT b FROM blocks WHERE a = ?1) ORDER BY l.ts DESC LIMIT 12`, uid, now - 150e3)
      .map((r) => {
        const d = JSON.parse(r.d), fp = fpOf(r.fprefs), fr = !!r.fr, game = d.w === 'online' || d.w === 'solo';
        if (fp.hide) return null; // Appear offline
        // buttons only for friends, as each allows (league members show without them); the code is only sent with a button
        const watch = fr && fp.watch && game && !!d.code;
        // LN-145: joining a bot game goes through watching it, so it needs both switches. It can be joined while their ball 1 on the first machine is going and a seat is free or a bot can give one up
        const sj = fr && fp.watch && (fp.ask || fp.free) && d.w === 'solo' && !!d.code && (d.mi | 0) === 0 && (d.ball | 0) <= 1 && !d.tour && !d.daily && ((d.n | 0) < 4 || (d.bots | 0) > 0);
        const join = sj || (fr && fp.ask && d.w === 'lobby' && !!d.code && !((d.n | 0) >= 4));
        // LN-206: a party between games can be watched (and a watcher can coin in); LN-205: past ball 1, Play next queues for the next game
        const pw = fr && fp.watch && d.w === 'lobby' && !!d.pty && !!d.code;
        const pn = fr && fp.watch && (fp.ask || fp.free) && (d.w === 'solo' || (d.w === 'online' && !!d.pty)) && !!d.code && !sj && !d.tour && !d.daily;
        return Object.assign({ id: r.id, name: r.name, rel: fr ? 'friend' : 'league', code: watch || join || pw || pn ? String(d.code) : '', watch: watch || pw, join, sj: sj ? 1 : 0, pn: pn ? 1 : 0, m: d.m, mi: d.mi, ball: d.ball }, liveSt(d));
      })
      .filter((x) => x && x.w !== 'menu');
    return { code: this.myCode(uid), friends, requests, sent, invites, leagues, blocked, live, banned: this.banned(uid), rating: me.rating, rgames: me.rgames, leaves: me.leaves };
  }
  async friendOp(uid, op, arg) {
    let id = +arg.id || 0;
    if (op === 'add') {
      if (arg.code) { const r = this.q('SELECT id FROM users WHERE code = ?', String(arg.code).toUpperCase())[0]; if (!r) return { error: 'No player has that friend code.' }; id = r.id; }
      if (!id || id === uid || !this.q('SELECT 1 FROM users WHERE id = ?', id)[0]) return { error: 'Player not found.' };
      if (this.banned(uid)) return { error: 'Your account can\u2019t add friends right now.' };
      if (this.blocked(uid, id)) return { ok: true, sent: true }; // quietly ignored
      if (this.areFriends(uid, id)) return { ok: true, already: true };
      if (arg.direct) { // from their own link: friends straight away
        const now = Date.now();
        this.sql.exec('INSERT OR IGNORE INTO friends (a, b, ts) VALUES (?, ?, ?)', uid, id, now);
        this.sql.exec('INSERT OR IGNORE INTO friends (a, b, ts) VALUES (?, ?, ?)', id, uid, now);
        this.sql.exec('DELETE FROM freq WHERE (src = ? AND dst = ?) OR (src = ? AND dst = ?)', id, uid, uid, id);
        this.ctx.waitUntil(this.notify(id, { title: 'New friend', body: this.nameOf(uid) + ' added you with your friend link', url: '/league-night/?open=friends', tag: 'facc' }, 'friends'));
        return { ok: true, friends: true, name: this.nameOf(id) };
      }
      if (this.q('SELECT 1 FROM freq WHERE src = ? AND dst = ?', id, uid)[0]) op = 'accept'; // they asked first
      else {
        this.sql.exec('INSERT OR IGNORE INTO freq (src, dst, ts) VALUES (?, ?, ?)', uid, id, Date.now());
        this.ctx.waitUntil(this.notify(id, { title: 'Friend request', body: this.nameOf(uid) + ' wants to be friends on League Night', url: '/league-night/?open=friends', tag: 'freq' }, 'friends'));
        return { ok: true, sent: true };
      }
    }
    if (op === 'accept') {
      if (!this.q('SELECT 1 FROM freq WHERE src = ? AND dst = ?', id, uid)[0]) return { error: 'No request.' };
      const now = Date.now();
      this.sql.exec('INSERT OR IGNORE INTO friends (a, b, ts) VALUES (?, ?, ?)', uid, id, now);
      this.sql.exec('INSERT OR IGNORE INTO friends (a, b, ts) VALUES (?, ?, ?)', id, uid, now);
      this.sql.exec('DELETE FROM freq WHERE (src = ? AND dst = ?) OR (src = ? AND dst = ?)', id, uid, uid, id);
      this.ctx.waitUntil(this.notify(id, { title: 'New friend', body: this.nameOf(uid) + ' accepted your friend request', url: '/league-night/?open=friends', tag: 'facc' }, 'friends'));
      return { ok: true, friends: true };
    }
    if (op === 'decline') { this.sql.exec('DELETE FROM freq WHERE src = ? AND dst = ?', id, uid); return { ok: true }; }
    if (op === 'cancel') { this.sql.exec('DELETE FROM freq WHERE src = ? AND dst = ?', uid, id); return { ok: true }; }
    if (op === 'block') {
      this.sql.exec('INSERT OR IGNORE INTO blocks (a, b, ts) VALUES (?, ?, ?)', uid, id, Date.now());
      this.sql.exec('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', uid, id, id, uid);
      this.sql.exec('DELETE FROM freq WHERE (src = ? AND dst = ?) OR (src = ? AND dst = ?)', uid, id, id, uid);
      this.sql.exec('DELETE FROM invites WHERE (src = ? AND dst = ?) OR (src = ? AND dst = ?)', uid, id, id, uid);
      return { ok: true, blocked: true };
    }
    if (op === 'unblock') { this.sql.exec('DELETE FROM blocks WHERE a = ? AND b = ?', uid, id); return { ok: true }; }
    if (op === 'remove') { this.sql.exec('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', uid, id, id, uid); return { ok: true }; }
    return { error: 'Unknown action.' };
  }
  async invite(uid, to, room) {
    if (!this.areFriends(uid, to)) return { error: 'You can only invite friends.' };
    if (this.banned(uid)) return { error: 'Your account can\u2019t send invites right now.' };
    this.sql.exec('DELETE FROM invites WHERE src = ? AND dst = ?', uid, to);
    this.sql.exec('INSERT INTO invites (src, dst, room, ts) VALUES (?, ?, ?, ?)', uid, to, room, Date.now());
    this.ctx.waitUntil(this.notify(to, { title: this.nameOf(uid) + ' invited you', body: 'Tap to join their League Night table', url: '/league-night/?join=' + room, tag: 'inv-' + room }, 'friends'));
    return { ok: true };
  }
  async report(uid, id, reason) {
    if (!id || id === uid) return { error: 'Player not found.' };
    this.sql.exec('INSERT INTO reports (src, dst, reason, ts) VALUES (?, ?, ?, ?)', uid, id, String(reason || '').slice(0, 300), Date.now());
    return { ok: true };
  }
  // ---- player feedback (from the game's feedback form)
  async addFeedback(uid, dev, f) {
    const day = Date.now() - 864e5;
    const n = this.q('SELECT COUNT(*) n FROM feedback WHERE ts > ? AND (dev = ? OR (uid IS NOT NULL AND uid = ?))', day, dev || '', uid || -1)[0].n;
    if (n >= 10) return { ok: false, error: 'Thanks! That\u2019s plenty of feedback for today.' };
    this.sql.exec('INSERT INTO feedback (ts, uid, dev, rating, cat, text, ctx) VALUES (?, ?, ?, ?, ?, ?, ?)', Date.now(), uid || null, dev || null, f.rating, f.cat, f.text, JSON.stringify(f.ctx || {}));
    return { ok: true };
  }
  async adminFeedback() {
    return this.q(`SELECT f.id, f.ts, f.uid, f.dev, f.rating, f.cat, f.text, f.ctx, f.done, u.name FROM feedback f LEFT JOIN users u ON u.id = f.uid ORDER BY f.done, f.id DESC LIMIT 300`).map((r) => Object.assign(r, { ctx: JSON.parse(r.ctx || '{}') }));
  }
  async feedbackDone(id, done) { this.sql.exec('UPDATE feedback SET done = ? WHERE id = ?', done ? 1 : 0, id); return true; }

  async adminReports() {
    return this.q(`SELECT r.id, r.reason, r.ts, r.done, s.name src, d.id dst, d.name dname, d.banned FROM reports r LEFT JOIN users s ON s.id = r.src LEFT JOIN users d ON d.id = r.dst ORDER BY r.done, r.ts DESC LIMIT 50`);
  }
  // ---- testers
  async adminTesters() {
    const testers = this.sql.exec('SELECT id, name, code FROM users WHERE tester = 1 ORDER BY name').toArray();
    const codes = this.sql.exec('SELECT code, created, uses FROM tester_codes WHERE revoked = 0 ORDER BY created DESC').toArray();
    return { testers, codes };
  }
  async adminTester(op, val) {
    if (op === 'add') { // by friend code or player id
      const v = String(val || '').trim().toUpperCase();
      const u = this.sql.exec('SELECT id, name FROM users WHERE code = ? OR id = ?', v, /^\d+$/.test(v) ? +v : -1).toArray()[0];
      if (!u) return { error: 'No player with that friend code' };
      this.sql.exec('UPDATE users SET tester = 1 WHERE id = ?', u.id); return { ok: true, name: u.name };
    }
    if (op === 'rm') { this.sql.exec('UPDATE users SET tester = 0 WHERE id = ?', +val); return { ok: true }; }
    if (op === 'newcode') { const code = rnd(10); this.sql.exec('INSERT INTO tester_codes (code, created) VALUES (?, ?)', code, Date.now()); return { ok: true, code }; }
    if (op === 'revoke') { this.sql.exec('UPDATE tester_codes SET revoked = 1 WHERE code = ?', String(val || '')); return { ok: true }; }
    return { error: 'unknown op' };
  }
  async claimTester(token, code) {
    const u = await this.whoami(token); if (!u) return null;
    const c = this.sql.exec('SELECT code FROM tester_codes WHERE code = ? AND revoked = 0', String(code || '').toUpperCase().slice(0, 16)).toArray()[0];
    if (!c) return { error: 'That tester link has expired' };
    this.sql.exec('UPDATE users SET tester = 1 WHERE id = ?', u.id); this.sql.exec('UPDATE tester_codes SET uses = uses + 1 WHERE code = ?', c.code);
    return Object.assign(u, { tester: true });
  }

  async adminMod(op, uid, id) {
    if (op === 'rename') this.sql.exec("UPDATE users SET name = 'Player' || id WHERE id = ?", uid);
    if (op === 'ban') this.sql.exec('UPDATE users SET banned = 1 WHERE id = ?', uid);
    if (op === 'unban') this.sql.exec('UPDATE users SET banned = 0 WHERE id = ?', uid);
    if (op === 'done') this.sql.exec('UPDATE reports SET done = 1 WHERE id = ?', id);
    return { ok: true };
  }
  // ---- push notifications
  async vapid() {
    const r = this.q("SELECT v FROM kv WHERE k = 'vapid'")[0];
    if (r) return JSON.parse(r.v);
    const v = await makeVapid();
    this.sql.exec("INSERT OR IGNORE INTO kv (k, v) VALUES ('vapid', ?)", JSON.stringify(v));
    return JSON.parse(this.q("SELECT v FROM kv WHERE k = 'vapid'")[0].v);
  }
  async pushKey() { return (await this.vapid()).pub; }
  async pushSub(uid, sub) {
    this.sql.exec('INSERT OR REPLACE INTO pushsubs (endpoint, uid, p256dh, auth, ts) VALUES (?, ?, ?, ?, ?)', sub.endpoint, uid, sub.p256dh, sub.auth, Date.now());
    return { ok: true };
  }
  async pushUnsub(uid, endpoint) { this.sql.exec('DELETE FROM pushsubs WHERE endpoint = ? AND uid = ?', endpoint, uid); return { ok: true }; }
  async pushStatus(uid) { return { n: this.q('SELECT COUNT(*) n FROM pushsubs WHERE uid = ?', uid)[0].n, groups: groupsOf(this, uid) }; }
  async pushGroups(uid) { return { groups: groupsOf(this, uid) }; }
  async pushSetGroups(uid, p) { return { ok: true, groups: setGroups(this, uid, p) }; }
  // LN-194: a new best this week can pass friends on that machine; each hears it once a day at most, if they turned it on
  async lbPassed(uid, machine, score, now = Date.now()) { return lbAlert(this, uid, machine, score, weekStart(now), now); }
  // grp: the player's group switch this alert obeys (server/notify.js); no group = always sent (the admin test)
  async notify(uid, data, grp) {
    if (!groupOn(this, uid, grp)) return 0;
    const subs = this.q('SELECT endpoint, p256dh, auth FROM pushsubs WHERE uid = ?', uid);
    if (!subs.length) return 0;
    const v = await this.vapid();
    let sent = 0;
    await Promise.all(subs.map(async (s) => {
      try { const st = await sendPush(s, data, v); if (st === 404 || st === 410) this.sql.exec('DELETE FROM pushsubs WHERE endpoint = ?', s.endpoint); else if (st < 300) sent++; } catch {}
    }));
    return sent;
  }
  nameOf(uid) { return (this.q('SELECT name FROM users WHERE id = ?', uid)[0] || {}).name || 'Someone'; }
  async dropInvite(uid, id) { this.sql.exec('DELETE FROM invites WHERE id = ? AND dst = ?', id, uid); return true; }
  async profile(viewer, id) {
    const u = this.q('SELECT id, name, created FROM users WHERE id = ?', id)[0];
    if (!u) return null;
    const rel = viewer === id ? 'me' : this.areFriends(viewer, id) ? 'friend' : this.q('SELECT 1 FROM freq WHERE src = ? AND dst = ?', viewer, id)[0] ? 'sent' : this.q('SELECT 1 FROM freq WHERE src = ? AND dst = ?', id, viewer)[0] ? 'asked' : null;
    if (!rel && !this.shareLeague(viewer, id)) return { id, name: u.name, rel: null, limited: true };
    const ranked = this.q('SELECT COUNT(*) n, SUM(place = 1) wins, SUM(lp) lp FROM nights WHERE uid = ? AND ranked = 1', id)[0];
    Object.assign(ranked, this.q('SELECT ROUND(rating) rating, rgames, leaves FROM users WHERE id = ?', id)[0] || {});
    const best = this.q('SELECT machine, MAX(score) score, MAX(ranked) ranked FROM results WHERE uid = ? GROUP BY machine ORDER BY machine', id);
    const solo = this.q("SELECT machine, MAX(score) score FROM results WHERE uid = ? AND ranked = 0 GROUP BY machine ORDER BY machine", id);
    const cards = this.q('SELECT k, ts FROM collect WHERE uid = ? ORDER BY ts DESC', id);
    return { id, name: u.name, since: u.created, rel, ranked, best, solo, cards };
  }
  // best this week for me and my friends, solo games included (marked)
  async friendsBoard(uid, since) {
    return this.q(`SELECT u.name, r.machine, MAX(r.score) score, r.ranked ranked, u.id = ? me FROM results r JOIN users u ON u.id = r.uid
      WHERE r.ts >= ? AND (r.uid = ? OR r.uid IN (SELECT b FROM friends WHERE a = ?)) GROUP BY r.uid, r.machine ORDER BY r.machine, score DESC`, uid, since, uid, uid);
  }

  // ---- trophies (the rules are in server/trophies.js)
  async trophies(viewer, id, c) {
    if (viewer !== id && !this.areFriends(viewer, id) && !this.shareLeague(viewer, id)) return { error: 'Add each other as friends to see their trophies.' };
    if (!this.q('SELECT 1 FROM users WHERE id = ?', id)[0]) return { error: 'Player not found.' };
    return Object.assign(trophyCase(this, id, c), { name: this.nameOf(id), me: viewer === id });
  }
  async trophyPins(id) { return pinsOf(this, id); }
  async trophySetPins(uid, keys, c) { return trophyPin(this, uid, keys, c); }
  async trophyVs(me, id, c) {
    if (!id || me === id) return { error: 'Pick a friend to compare with.' };
    if (!this.areFriends(me, id) && !this.shareLeague(me, id)) return { error: 'Add each other as friends to compare.' };
    return trophyCompare(this, me, id, c);
  }

  // ---- leagues
  leagueBySlug(slug) { return this.q('SELECT * FROM leagues WHERE slug = ?', String(slug || '').toLowerCase())[0] || null; }
  async leaguesNear(lat, lng) {
    return this.q('SELECT id, slug, name, venue, lat, lng, radius FROM leagues').map((l) => Object.assign(l, { km: Math.round(km(lat, lng, l.lat, l.lng)) }))
      .filter((l) => l.km <= l.radius).sort((a, b) => a.km - b.km)
      .map((l) => ({ slug: l.slug, name: l.name, venue: l.venue, km: l.km, members: this.q('SELECT COUNT(*) n FROM lmembers WHERE lid = ?', l.id)[0].n }));
  }
  async leagueJoin(uid, slug, lat, lng, k) {
    const l = this.leagueBySlug(slug);
    if (!l) return { error: 'League not found.' };
    const byKey = k && k === l.jkey;
    const byLoc = Number.isFinite(lat) && Number.isFinite(lng) && km(lat, lng, l.lat, l.lng) <= l.radius;
    if (!byKey && !byLoc) return { error: 'far', radius: l.radius };
    this.sql.exec('INSERT OR IGNORE INTO lmembers (lid, uid, ts) VALUES (?, ?, ?)', l.id, uid, Date.now());
    return { ok: true, slug: l.slug };
  }
  async leagueLeave(uid, slug) { const l = this.leagueBySlug(slug); if (l) this.sql.exec('DELETE FROM lmembers WHERE lid = ? AND uid = ?', l.id, uid); return { ok: true }; }
  async leaguePage(slug, uid, t) {
    const l = this.leagueBySlug(slug);
    if (!l) return null;
    const me = uid ? this.q('SELECT ts FROM lmembers WHERE lid = ? AND uid = ?', l.id, uid)[0] : null;
    const members = this.q('SELECT COUNT(*) n FROM lmembers WHERE lid = ?', l.id)[0].n;
    const info = { slug: l.slug, name: l.name, venue: l.venue, night: l.night, members, joined: !!me, radius: l.radius };
    if (!me) return { info };
    const M = `JOIN lmembers m ON m.uid = x.uid AND m.lid = ${l.id | 0} JOIN users u ON u.id = x.uid`;
    const standings = this.q(`SELECT u.id, u.name, ROUND(SUM(x.lp), 1) lp, COUNT(*) nights, SUM(x.place = 1) wins FROM nights x ${M} WHERE x.ranked = 1 AND u.banned = 0 AND x.ts >= ? GROUP BY x.uid ORDER BY lp DESC LIMIT 25`, t.month);
    const weekRows = this.q(`SELECT x.machine, u.name, MAX(x.score) score FROM results x ${M} WHERE x.ranked = 1 AND x.ts >= ? GROUP BY x.machine, x.uid ORDER BY x.machine, score DESC`, t.weekStart);
    const week = {};
    for (const r of weekRows) (week[r.machine] = week[r.machine] || []).length < 3 && week[r.machine].push({ name: r.name, score: r.score });
    const goal = { n: l.goal_n || 100, have: this.q(`SELECT COALESCE(SUM(x.multiballs), 0) n FROM nights x ${M} WHERE x.ranked = 1 AND x.ts >= ?`, t.month)[0].n };
    // local achievements
    const myNights = this.q('SELECT COUNT(*) n FROM nights WHERE uid = ? AND ranked = 1 AND ts >= ?', uid, me.ts)[0].n;
    const lastTop = this.q(`SELECT x.uid FROM nights x ${M} WHERE x.ranked = 1 AND x.ts >= ? AND x.ts < ? GROUP BY x.uid ORDER BY SUM(x.lp) DESC LIMIT 1`, t.lastMonth, t.month)[0];
    const badges = [
      { k: 'founder', n: 'Founding member', d: 'Joined in the league\u2019s first month', got: me.ts < l.created + 31 * 864e5 },
      { k: 'regular', n: 'Regular', d: 'Play 5 ranked nights as a member', got: myNights >= 5, prog: Math.min(myNights, 5) + '/5' },
      { k: 'champ', n: 'House Champion', d: 'Top the season standings for a month', got: !!(lastTop && lastTop.uid === uid) },
      { k: 'goal', n: 'Team Player', d: 'Be a member when the league hits its monthly goal', got: goal.have >= goal.n },
    ];
    return { info, standings, week, goal, badges, me: uid };
  }
  async adminLeagues() {
    return this.q('SELECT * FROM leagues ORDER BY id').map((l) => Object.assign(l, {
      members: this.q('SELECT u.id, u.name, m.ts FROM lmembers m JOIN users u ON u.id = m.uid WHERE m.lid = ? ORDER BY m.ts', l.id) }));
  }
  async adminLeagueSave(o) {
    const slug = String(o.slug || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30);
    if (!slug) return { error: 'Slug needed' };
    const v = [String(o.name || slug).slice(0, 40), String(o.venue || '').slice(0, 80), +o.lat || 0, +o.lng || 0, Math.max(1, Math.min(5000, +o.radius || 200)), String(o.night || '').slice(0, 40), Math.max(1, +o.goal_n || 100)];
    if (this.leagueBySlug(slug)) this.sql.exec('UPDATE leagues SET name = ?, venue = ?, lat = ?, lng = ?, radius = ?, night = ?, goal_n = ? WHERE slug = ?', ...v, slug);
    else this.sql.exec('INSERT INTO leagues (name, venue, lat, lng, radius, night, goal_n, slug, jkey, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', ...v, slug, rnd(10), Date.now());
    if (o.newKey) this.sql.exec('UPDATE leagues SET jkey = ? WHERE slug = ?', rnd(10), slug);
    if (o.night_dow !== undefined) { const dw = o.night_dow === '' ? null : Math.max(0, Math.min(6, +o.night_dow)); const tm = /^(\d{1,2}):(\d{2})$/.exec(String(o.night_time || '')); this.sql.exec('UPDATE leagues SET night_dow = ?, night_min = ? WHERE slug = ?', dw, tm ? Math.min(1439, +tm[1] * 60 + +tm[2]) : null, slug); }
    return { ok: true };
  }
  async adminLeagueKick(slug, uid) { return this.leagueLeave(uid, slug); }

  // ---- live view for the dashboard
  async heartbeat(who, uid, d) {
    const now = Date.now();
    if (d === null) this.sql.exec('DELETE FROM live WHERE who = ?', who);
    else {
      this.sql.exec('INSERT OR REPLACE INTO live (who, uid, ts, d) VALUES (?, ?, ?, ?)', who, uid, now, JSON.stringify(d).slice(0, 1500));
      const w = d.w === 'lobby' || d.w === 'online' ? 'online' : d.w === 'solo' || d.w === 'pass' ? 'local' : d.w === 'watch' ? 'watch' : 'menu';
      this.sql.exec('INSERT OR IGNORE INTO seen_hour (hour, who, w) VALUES (?, ?, ?)', Math.floor(now / 3600e3), who, w);
    }
    if (Math.random() < 0.05) { this.sql.exec('DELETE FROM live WHERE ts < ?', now - 3600e3); this.sql.exec('DELETE FROM seen_hour WHERE hour < ?', Math.floor(now / 3600e3) - 24 * 400); this.sql.exec('DELETE FROM game_hour WHERE hour < ?', Math.floor(now / 3600e3) - 24 * 400); }
    return true;
  }
  async liveGame(code, info) {
    if (info) {
      this.sql.exec('INSERT OR REPLACE INTO livegames (code, info, ts) VALUES (?, ?, ?)', code, JSON.stringify(info), Date.now());
      if (info.phase !== 'lobby' && info.phase !== 'over') this.sql.exec('INSERT OR IGNORE INTO game_hour (hour, code, ranked) VALUES (?, ?, ?)', Math.floor(Date.now() / 3600e3), code, info.ranked ? 1 : 0);
    }
    else this.sql.exec('DELETE FROM livegames WHERE code = ?', code);
    return true;
  }
  // Players and games over time. Buckets: hours for a day or a week, days for a month or 3 months, weeks for a year (Atlantic time).
  async adminHistory(now, range) {
    const R = { '24h': [24, 1], '7d': [168, 1], '30d': [720, 24], '90d': [2160, 24], '1y': [8760, 168] }[range] || [168, 1];
    const [hours, step] = R, h0 = Math.floor(now / 3600e3) - hours + 1;
    const bucket = (h) => step === 1 ? h : Math.floor((h - 4) / step); // shift so days start at midnight Atlantic
    const rows = new Map();
    const get = (b) => { if (!rows.has(b)) rows.set(b, { b, users: new Set(), online: new Set(), local: new Set(), games: new Set(), ranked: new Set(), started: 0, finished: 0 }); return rows.get(b); };
    for (const r of this.q('SELECT hour, who, w FROM seen_hour WHERE hour >= ?', h0)) { const x = get(bucket(r.hour)); x.users.add(r.who); if (r.w === 'online') x.online.add(r.who); if (r.w === 'local') x.local.add(r.who); }
    for (const r of this.q('SELECT hour, code, ranked FROM game_hour WHERE hour >= ?', h0)) { const x = get(bucket(r.hour)); x.games.add(r.code); if (r.ranked) x.ranked.add(r.code); }
    for (const r of this.q("SELECT CAST(ts / 3600000 AS INTEGER) hour, t, COUNT(*) n FROM events WHERE ts >= ? AND t IN ('start', 'end') GROUP BY hour, t", h0 * 3600e3)) { const x = get(bucket(r.hour)); if (r.t === 'start') x.started += r.n; else x.finished += r.n; }
    const out = [];
    for (let b = bucket(h0); b <= bucket(Math.floor(now / 3600e3)); b++) {
      const x = rows.get(b);
      const startHour = step === 1 ? b : b * step + 4;
      out.push({ t: startHour * 3600e3, users: x ? x.users.size : 0, online: x ? x.online.size : 0, local: x ? x.local.size : 0, games: x ? x.games.size : 0, ranked: x ? x.ranked.size : 0, started: x ? x.started : 0, finished: x ? x.finished : 0 });
    }
    return { range, step, points: out };
  }

  async adminLive(now) {
    this.sql.exec('DELETE FROM livegames WHERE ts < ?', now - 3 * 3600e3);
    const users = this.q(`SELECT l.who, l.ts, l.d, u.name FROM live l LEFT JOIN users u ON u.id = l.uid WHERE l.ts > ? ORDER BY l.ts DESC`, now - 150e3)
      .map((r) => Object.assign(JSON.parse(r.d), { who: r.who, name: r.name || 'Guest ' + r.who.slice(1, 5), signedIn: !!r.name, ts: r.ts }));
    const games = this.q('SELECT code, info, ts FROM livegames WHERE ts > ? ORDER BY ts DESC', now - 30 * 60e3).map((r) => Object.assign(JSON.parse(r.info), { code: r.code, ts: r.ts }));
    return { now, users, games };
  }

  // ---- public tables (the game server keeps this list current)
  async pubSet(code, info) {
    if (info) this.sql.exec('INSERT OR REPLACE INTO pub (code, info, ts) VALUES (?, ?, ?)', code, JSON.stringify(info), Date.now());
    else this.sql.exec('DELETE FROM pub WHERE code = ?', code);
    return true;
  }
  async pubList(now) {
    this.sql.exec('DELETE FROM pub WHERE ts < ?', now - 10 * 60e3);
    return this.q('SELECT code, info, ts FROM pub ORDER BY ts').map((r) => Object.assign({ code: r.code }, JSON.parse(r.info)));
  }

  // ---- activity feed (admin): the big moments, newest first
  async adminFeed(now, colNames) {
    const since = now - 14 * 864e5, out = [];
    const names = {}, made = {}; for (const u of this.q('SELECT id, name, created FROM users')) { names[u.id] = u.name; made[u.id] = u.created; }
    const who = (uid, dev) => (uid ? names[uid] || 'Player ' + uid : 'Guest ' + String(dev || '').slice(1, 5));
    const cn = (k) => colNames[k] || k;
    const add = (ts, kind, icon, text, sub) => out.push({ ts, kind, icon, text, sub: sub || '' });
    for (const u of this.q('SELECT id, name, created FROM users WHERE created > ?', since)) add(u.created, 'player', '\u{1F389}', `${u.name} signed up with Google`, 'New account');
    for (const r of this.q('SELECT uid, k, ts FROM collect WHERE ts > ?', since)) add(r.ts, 'milestone', /^st\d/.test(r.k) ? '\u{1F525}' : /^tour_/.test(r.k) ? '\u{1F3C6}' : '\u2605', `${who(r.uid)} earned ${cn(r.k)}`, 'Collectible');
    // guests' collectibles, City Tour wins and new players come from the event log
    // a device's first visit: looked up only for devices that opened the game in these 14 days (not a pass over every event)
    const evs = this.q("SELECT ts, uid, dev, t, d FROM events WHERE t IN ('collect','tour','open') AND ts > ? ORDER BY ts", since);
    const firsts = {};
    for (const dev of new Set(evs.filter((e) => e.t === 'open' && e.dev).map((e) => e.dev))) {
      const f = this.q("SELECT MIN(ts) AS f FROM events WHERE t = 'open' AND dev = ?", dev)[0].f;
      if (f > since) firsts[dev] = f;
    }
    for (const e of evs) {
      let d = {}; try { d = JSON.parse(e.d || '{}'); } catch {}
      if (e.t === 'collect' && !e.uid) for (const k of d.keys || []) add(e.ts, 'milestone', '\u2605', `${who(null, e.dev)} earned ${cn(k)}`, 'Collectible \u00b7 guest');
      if (e.t === 'tour' && d.champ && d.win) add(e.ts, 'milestone', '\u{1F3C6}', `${who(e.uid, e.dev)} won the ${({ hfx: 'Halifax', mct: 'Moncton', sj: 'Saint John', fct: 'Fredericton' })[d.city] || d.city} league`, 'City Tour');
      if (e.t === 'tour' && d.cs && d.stage === 'won') add(e.ts, 'milestone', '\u265B', `${who(e.uid, e.dev)} became Maritime Champion`, 'City Tour');
      if (e.t === 'open' && firsts[e.dev] && e.ts - firsts[e.dev] < 6e4 && (firsts[e.dev] = 0) === 0 && !(e.uid && made[e.uid] < e.ts - 864e5)) add(e.ts, 'player', '\u{1F44B}', `New player: ${who(e.uid, e.dev)}`, (d.standalone ? 'home screen app' : 'browser') + (d.ios ? ' \u00b7 iPhone' : ''));
    }
    for (const r of this.q('SELECT day, name, score, ts FROM dailies WHERE done = 1 AND ts > ?', since)) add(r.ts, 'challenge', '\u{1F4C5}', `${r.name} played the daily: ${(r.score * 10).toLocaleString('en-US')}K`, 'Daily ' + r.day);
    for (const r of this.q('SELECT r.ts, r.score, w.name, r.week FROM weekly_runs r JOIN weeklies w ON w.week = r.week AND w.who = r.who WHERE r.done = 1 AND r.ts > ?', since)) add(r.ts, 'challenge', '\u{1F5D3}', `${r.name} played the weekly: ${(r.score * 10).toLocaleString('en-US')}K`, 'Weekly');
    for (const r of this.q('SELECT ts, uid, dev, rating, cat, text FROM feedback WHERE ts > ?', since)) add(r.ts, 'feedback', '\u{1F4AC}', `Feedback from ${who(r.uid, r.dev)}${r.text ? ': \u201c' + String(r.text).slice(0, 120) + '\u201d' : ''}`, [r.cat, r.rating ? r.rating + '/5' : ''].filter(Boolean).join(' \u00b7 '));
    for (const r of this.q('SELECT src, dst, reason, ts FROM reports WHERE ts > ?', since)) add(r.ts, 'feedback', '\u{1F6A9}', `${who(r.src)} reported ${who(r.dst)}`, String(r.reason || '').slice(0, 80));
    for (const r of this.q('SELECT a, b, ts FROM friends WHERE a < b AND ts > ?', since)) add(r.ts, 'player', '\u{1F91D}', `${who(r.a)} and ${who(r.b)} are now friends`, 'Friends');
    out.sort((a, b) => b.ts - a.ts);
    return { items: out.slice(0, 400) };
  }

  // ---- player journeys (admin): who came, how far they got, where they stopped
  // A person is an account ('u12') or, for guests, a device ('pab12'). A device's guest history
  // joins the account once it signs in on that device.
  journeyData(since) {
    const rows = this.q('SELECT ts, uid, dev, t, d FROM events WHERE ts > ? ORDER BY ts, id', since);
    const devUid = {};
    for (const r of this.q('SELECT dev, uid FROM events WHERE uid IS NOT NULL AND dev IS NOT NULL GROUP BY dev')) devUid[r.dev] = r.uid;
    const names = {};
    for (const u of this.q('SELECT id, name FROM users')) names[u.id] = u.name;
    const P = new Map();
    for (const r of rows) {
      const uid = r.uid || (r.dev && devUid[r.dev]) || null;
      const key = uid ? 'u' + uid : r.dev;
      if (!key) continue;
      let p = P.get(key);
      if (!p) { p = { key, uid, name: uid ? names[uid] || 'Player ' + uid : 'Guest ' + String(r.dev).slice(1, 5), ev: [] }; P.set(key, p); }
      let d = {}; try { d = JSON.parse(r.d || '{}'); } catch {}
      p.ev.push({ ts: r.ts, t: r.t, d });
    }
    return P;
  }
  async adminJourneys(now, span) {
    const since = now - span * 864e5;
    const P = this.journeyData(since);
    const first = {};
    for (const r of this.q('SELECT uid, dev, MIN(ts) AS f FROM events GROUP BY uid, dev')) { const k = r.uid ? 'u' + r.uid : r.dev; if (k && (!first[k] || r.f < first[k])) first[k] = r.f; }
    const fbN = {};
    for (const r of this.q('SELECT uid, dev, COUNT(*) AS n FROM feedback GROUP BY uid, dev')) { const k = r.uid ? 'u' + r.uid : r.dev; if (k) fbN[k] = (fbN[k] || 0) + r.n; }
    const STEPS = [['open', 'Opened the game'], ['start', 'Started a game'], ['game1', 'Finished a first game'], ['night', 'Played a full night'], ['back', 'Came back another day'], ['tour', 'Tried the City Tour'], ['city', 'Won a city']];
    const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Halifax' }).format(t);
    const funnel = Object.fromEntries(STEPS.map(([k]) => [k, 0]));
    const stops = {}, players = [];
    let newN = 0, back1 = 0, back7 = 0, elig1 = 0, elig7 = 0;
    for (const p of P.values()) {
      const ev = p.ev, has = {};
      const days = new Set(ev.map((e) => day(e.ts)));
      let machines = 0, games = 0, nights = 0;
      for (const e of ev) {
        if (e.t === 'open') has.open = 1;
        if (e.t === 'start') { has.start = 1; games++; }
        if (e.t === 'machine') machines++;
        if (e.t === 'machine' || e.t === 'end' || (e.t === 'tut' && e.d.s === 'gameover')) has.game1 = 1;
        if (e.t === 'end' && (e.d.nm >= 3 || e.d.nm == null && machines >= 3)) { has.night = 1; nights++; }
        if (e.t === 'tour' || (e.t === 'screen' && e.d.s === 'tour')) has.tour = 1;
        if (e.t === 'tour' && e.d.champ && e.d.win) has.city = 1;
      }
      if (days.size > 1) has.back = 1;
      has.open = has.open || ev.length ? 1 : 0;
      for (const [k] of STEPS) if (has[k]) funnel[k]++;
      let far = STEPS[0][1]; for (const [k, l] of STEPS) if (has[k]) far = l;
      // sessions: a gap of 30 minutes starts a new one; the last thing in each is where they stopped
      let n = 0;
      for (let i = 0; i < ev.length; i++) {
        const last = i === ev.length - 1 || ev[i + 1].ts - ev[i].ts > 30 * 60e3;
        if (i === 0 || ev[i].ts - ev[i - 1].ts > 30 * 60e3) n++;
        if (last && now - ev[i].ts > 30 * 60e3) { const l = stopLabel(ev, i); stops[l] = (stops[l] || 0) + 1; }
      }
      const f = first[p.key] || ev[0].ts;
      if (f > since) {
        newN++;
        const d0 = day(f), later = [...days].filter((d) => d > d0).sort();
        const dayN = (d) => Math.round((Date.parse(d) - Date.parse(d0)) / 864e5);
        if (now - f > 2 * 864e5) { elig1++; if (later.some((d) => dayN(d) === 1)) back1++; }
        if (now - f > 8 * 864e5) { elig7++; if (later.some((d) => dayN(d) >= 1 && dayN(d) <= 7)) back7++; }
      }
      players.push({ key: p.key, name: p.name, signedIn: !!p.uid, first: f, last: ev[ev.length - 1].ts, visits: n, days: days.size, games, nights, far, fb: fbN[p.key] || 0, isNew: f > since });
    }
    players.sort((a, b) => b.last - a.last);
    return { steps: STEPS.map(([k, l]) => ({ k, l, n: funnel[k] })), stops: Object.entries(stops).sort((a, b) => b[1] - a[1]).slice(0, 12), players: players.slice(0, 500),
      ret: { newN, back1, elig1, back7, elig7 } };
  }
  async adminJourney(key) {
    const P = this.journeyData(Date.now() - 90 * 864e5);
    const p = P.get(String(key));
    if (!p) return { error: 'not found' };
    const fb = this.q('SELECT ts, rating, cat, text FROM feedback WHERE ' + (p.uid ? 'uid = ?' : 'dev = ? AND uid IS NULL'), p.uid || p.key);
    return { key: p.key, name: p.name, signedIn: !!p.uid, ev: p.ev.slice(-1500), fb };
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
    if (r.kind === 'machine') {
      this.sql.exec('INSERT INTO results (ts, uid, dev, mode, machine, score, place, players, lp, matched) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', r.ts || Date.now(), uid, dev, r.mode, r.machine, r.score, r.place, r.players, r.lp, r.matched ? 1 : 0);
      if (uid && r.matched) this.sql.exec('UPDATE users SET credits = COALESCE(credits, 0) + 1 WHERE id = ?', uid); // a match earns a credit
      if (uid) trophyTouch(this, r.machine);
      if (uid && (r.ts || Date.now()) >= weekStart()) this.ctx.waitUntil(this.lbPassed(uid, r.machine, r.score).catch(() => {})); // a game posted late from last week passes nobody
    }
    else if (r.kind === 'night') this.sql.exec('INSERT INTO nights (ts, uid, dev, mode, lp, place, players, multiballs, wizards) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', r.ts || Date.now(), uid, dev, r.mode, r.lp, r.place, r.players, r.multiballs || 0, r.wizards || 0);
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

  // one machine's board: each signed-in player's best score ever, plus where you stand
  async machineBoard(machine, uid, dev, since = null) {
    const q = (sql, ...a) => this.sql.exec(sql, ...a).toArray();
    const rows = q(`SELECT r.uid, u.name, u.initials, MAX(r.score) score, r.ts ts FROM results r JOIN users u ON u.id = r.uid
                    WHERE r.machine = ? AND r.uid IS NOT NULL AND u.banned = 0 GROUP BY r.uid ORDER BY score DESC LIMIT 200`, machine);
    const top = rows.slice(0, 10).map((r) => ({ name: r.name, ini: r.initials || '', score: r.score, ts: r.ts, me: uid != null && r.uid === uid }));
    let rank = null; if (uid != null) { const i = rows.findIndex((r) => r.uid === uid); if (i >= 0) rank = i + 1; }
    // a signed-in player's own history on this machine, from every device (Sam, Dec 24)
    let mine = null;
    if (uid != null) {
      const h = q(`SELECT score, ts, place, players, mode FROM results WHERE machine = ? AND uid = ? ORDER BY ts DESC LIMIT 20`, machine, uid);
      const agg = q(`SELECT COUNT(*) n, MAX(score) best, AVG(score) avg FROM results WHERE machine = ? AND uid = ?`, machine, uid)[0] || {};
      mine = { n: agg.n || 0, best: agg.best || 0, avg: agg.avg || 0, last: h.map((r) => ({ s: r.score, t: r.ts, pl: r.place, n: r.players, m: r.mode })) };
    }
    const out = { machine, top, rank, of: rows.length, mine };
    // v0.60 flyer high scores (full=1): this week's best per player, and you plus your friends (all time)
    if (since != null) {
      const wk = q(`SELECT r.uid, u.name, u.initials, MAX(r.score) score FROM results r JOIN users u ON u.id = r.uid
                    WHERE r.machine = ? AND r.ts >= ? AND r.uid IS NOT NULL AND u.banned = 0 GROUP BY r.uid ORDER BY score DESC LIMIT 10`, machine, since);
      out.week = wk.map((r) => ({ name: r.name, ini: r.initials || '', score: r.score, me: uid != null && r.uid === uid }));
      if (uid != null) {
        const fr = q(`SELECT r.uid, u.name, u.initials, MAX(r.score) score FROM results r JOIN users u ON u.id = r.uid
                      WHERE r.machine = ? AND u.banned = 0 AND (r.uid = ? OR r.uid IN (SELECT b FROM friends WHERE a = ?)) GROUP BY r.uid ORDER BY score DESC LIMIT 10`, machine, uid, uid);
        out.friends = fr.map((r) => ({ name: r.name, ini: r.initials || '', score: r.score, me: r.uid === uid }));
      } else out.friends = null;
    }
    return out;
  }

  async leaderboard(since) {
    const q = (sql, ...a) => this.sql.exec(sql, ...a).toArray();
    const best = q(`SELECT r.machine, u.name, MAX(r.score) score FROM results r JOIN users u ON u.id = r.uid
                    WHERE r.ts >= ? AND r.uid IS NOT NULL AND (r.ranked = 1 OR r.mode = 'solo') AND u.banned = 0 GROUP BY r.machine, r.uid ORDER BY r.machine, score DESC`, since);
    const byMachine = {};
    for (const r of best) (byMachine[r.machine] = byMachine[r.machine] || []).length < 5 && byMachine[r.machine].push({ name: r.name, score: r.score });
    const lp = q(`SELECT u.name, SUM(n.lp) lp, COUNT(*) nights, SUM(n.place = 1) wins FROM nights n JOIN users u ON u.id = n.uid
                  WHERE n.ts >= ? AND n.ranked = 1 AND u.banned = 0 GROUP BY n.uid ORDER BY lp DESC LIMIT 10`, since);
    return { since, byMachine, lp };
  }

  // ---- private dashboard for the site owner
  async adminSummary(now, since) {
    const q = (sql, ...a) => this.sql.exec(sql, ...a).toArray();
    const day = 864e5, d1 = now - day, d7 = since || now - 7 * day;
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
                     WHERE r.ts >= ? GROUP BY r.machine ORDER BY r.machine`, d7);
    const balance = q(`SELECT json_extract(d, '$.machine') machine, COUNT(*) balls, ROUND(AVG(json_extract(d, '$.score'))) avgBall,
                       ROUND(100.0 * SUM(json_extract(d, '$.tilt')) / COUNT(*)) tiltPct FROM events WHERE t = 'ball' AND ts >= ? GROUP BY machine ORDER BY machine`, d7);
    const objs = q(`SELECT json_extract(e.d, '$.machine') machine, j.value obj, COUNT(*) n FROM events e, json_each(json_extract(e.d, '$.objs')) j
                    WHERE e.t = 'ball' AND e.ts >= ? GROUP BY machine, obj ORDER BY machine, n DESC`, d7);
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
    const r = this.sql.exec('SELECT u.id, u.name, u.initials, u.credits, u.tester, u.fprefs FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.hash = ? AND s.expires > ?', await sha256(token), Date.now()).toArray()[0];
    return r ? { id: r.id, name: r.name, initials: r.initials || '', credits: r.credits || 0, tester: !!r.tester, fprefs: fpOf(r.fprefs) } : null;
  }

  // Friends switches (LN-143): watch, ask to join, join without asking, appear offline
  async setFprefs(token, p) {
    const u = await this.whoami(token);
    if (!u) return null;
    const f = fpOf(null), was = u.fprefs;
    for (const k of Object.keys(f)) f[k] = typeof (p || {})[k] === 'boolean' ? p[k] : u.fprefs[k];
    this.sql.exec('UPDATE users SET fprefs = ? WHERE id = ?', JSON.stringify(f), u.id);
    // LN-144: sharing turned off mid-game: the tables this player is at send their watchers back to the menu
    if ((was.watch && !f.watch || !was.hide && f.hide) && this.env && this.env.ROOMS) {
      for (const r of this.q('SELECT d FROM live WHERE uid = ?', u.id)) {
        let code = null; try { code = JSON.parse(r.d || '{}').code; } catch {}
        if (typeof code === 'string' && /^[A-Z0-9]{3,14}$/.test(code)) { try { await this.env.ROOMS.get(this.env.ROOMS.idFromName(code)).unshare(u.id); } catch {} }
      }
    }
    return Object.assign(u, { fprefs: f });
  }

  // LN-144: may this account watch the owner's own game (bots, daily, City Tour)? Friends only, as the owner's switches allow.
  // Also gives the watcher's name for the watcher eye. same: the owner's other phone, not a watcher.
  async canWatch(owner, watcher) {
    const w = watcher ? this.q('SELECT name FROM users WHERE id = ?', watcher)[0] : null;
    const nm = w ? w.name : 'A guest';
    if (!owner) return { ok: false, nm };
    if (owner === watcher) return { ok: true, same: true, nm };
    const o = this.q('SELECT fprefs FROM users WHERE id = ?', owner)[0];
    if (!o || !w) return { ok: false, nm };
    const fp = fpOf(o.fprefs);
    const fr = !fp.hide && this.areFriends(owner, watcher) && !this.blocked(owner, watcher);
    // LN-145: ask = this friend may ask to join; free = they join without asking (turning free on also turns ask on)
    return { ok: fr && fp.watch, nm, ask: fr && (fp.ask || fp.free), free: fr && fp.free };
  }

  async rename(token, name) {
    const u = await this.whoami(token);
    const n = clean(name);
    if (!u || !n) return null;
    this.sql.exec('UPDATE users SET name = ? WHERE id = ?', n, u.id);
    return { id: u.id, name: n, initials: u.initials, credits: u.credits, tester: u.tester };
  }

  // High score initials: 1 to 3 letters, entered once like on a real machine (changeable later)
  async setInitials(token, ini) {
    const u = await this.whoami(token);
    const v = String(ini || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    if (!u || !v) return null;
    this.sql.exec('UPDATE users SET initials = ? WHERE id = ?', v, u.id);
    return Object.assign(u, { initials: v });
  }

  // A guest who would have made a machine's board signs in: move that game's result (same device, machine and score, last 24 h) to their account
  async claimResult(uid, dev, machine, score) {
    if (!uid || !dev) return { ok: false };
    const row = this.sql.exec('SELECT id, matched FROM results WHERE dev = ? AND uid IS NULL AND machine = ? AND score = ? AND ts > ? ORDER BY ts DESC LIMIT 1', dev, String(machine).slice(0, 40), Math.round((+score || 0) * 4) / 4, Date.now() - 864e5).toArray()[0];
    if (!row) return { ok: false };
    this.sql.exec('UPDATE results SET uid = ? WHERE id = ?', uid, row.id);
    trophyTouch(this, String(machine).slice(0, 40));
    if (row.matched) this.sql.exec('UPDATE users SET credits = COALESCE(credits, 0) + 1 WHERE id = ?', uid);
    return { ok: true };
  }

  async signOut(token) {
    if (token) this.sql.exec('DELETE FROM sessions WHERE hash = ?', await sha256(token));
    return true;
  }

  async deleteMe(token) { // "delete my data"
    const u = await this.whoami(token);
    if (!u) return false;
    this.sql.exec('DELETE FROM sessions WHERE user_id = ?', u.id);
    for (const t of ['DELETE FROM collect WHERE uid = ?', 'DELETE FROM trophies WHERE uid = ?', 'DELETE FROM trophy_pins WHERE uid = ?', 'DELETE FROM lmembers WHERE uid = ?', 'DELETE FROM friends WHERE a = ?1 OR b = ?1', 'DELETE FROM freq WHERE src = ?1 OR dst = ?1',
      'DELETE FROM invites WHERE src = ?1 OR dst = ?1', 'DELETE FROM blocks WHERE a = ?1 OR b = ?1', 'DELETE FROM pushsubs WHERE uid = ?', 'DELETE FROM npref WHERE uid = ?', 'DELETE FROM nsent WHERE uid = ?', 'UPDATE dailies SET uid = NULL, name = \'(deleted)\' WHERE uid = ?', 'UPDATE results SET uid = NULL WHERE uid = ?', 'UPDATE nights SET uid = NULL WHERE uid = ?', 'UPDATE events SET uid = NULL WHERE uid = ?']) this.sql.exec(t, u.id);
    this.sql.exec('DELETE FROM users WHERE id = ?', u.id);
    return true;
  }
}

// what someone was doing when a visit ended
function stopLabel(ev, i) {
  const e = ev[i];
  let inGame = null;
  for (let j = i; j >= 0 && j > i - 400; j--) { const x = ev[j]; if (x.t === 'end' || x.t === 'quit' || (x.t === 'tut' && x.d.s === 'gameover')) break; if (x.t === 'start') { inGame = x; break; } }
  if (e.t === 'quit') return 'Left mid-game' + (e.d.machine ? ' (' + e.d.machine + ')' : '');
  if (inGame) { const b = [...ev.slice(0, i + 1)].reverse().find((x) => x.t === 'ball' || x.t === 'machine'); return 'Closed the app mid-game' + (b && b.d.machine ? ' (' + b.d.machine + ')' : ''); }
  if (e.t === 'tut') return 'In the first game: ' + (e.d.s || 'tutorial');
  if (e.t === 'end' || e.t === 'machine') return 'After finishing a game';
  if (e.t === 'screen') return 'On the ' + e.d.s + ' screen';
  if (e.t === 'open') return 'Right after opening';
  if (e.t === 'tour') return 'After a City Tour game';
  return 'After: ' + e.t;
}
