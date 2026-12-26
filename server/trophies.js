// Trophies (Sam, Dec 24): worked out on the server from what's already stored (results, nights, dailies,
// weeklies, league members, collectibles). Only user ids, trophy keys and dates are kept.
// A high score board spot is stored per machine ('gc:Kraken Cruise II') so "held now" and "once held" can both show.
import { TROPHIES, ALL_MACHINES } from '../src/engine/trophies.ts';

const HOUR = 3600e3;
const RARITY_MIN = 20; // rarity shows once this many players have any trophy (Sam: "100% of players" reads silly early on)
const TOP = new Set(TROPHIES.map((t) => t.k));
const dayMs = (d) => Date.parse(d + 'T12:00:00Z') || Date.now();

export function trophySchema(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS trophies (uid INTEGER, k TEXT, first INTEGER, last INTEGER, n INTEGER DEFAULT 1, PRIMARY KEY (uid, k))`);
  sql.exec(`CREATE INDEX IF NOT EXISTS trophies_k ON trophies(k)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS trophy_pins (uid INTEGER PRIMARY KEY, keys TEXT, ts INTEGER)`);
}

// every signed-in player's spot in the top 5 of each machine's all-time board (same board as /api/mboard)
function boardTop(A, machine) {
  return A.q(`SELECT uid, machine, rk FROM (SELECT r.uid, r.machine, ROW_NUMBER() OVER (PARTITION BY r.machine ORDER BY MAX(r.score) DESC, MIN(r.ts)) rk
    FROM results r JOIN users u ON u.id = r.uid WHERE r.uid IS NOT NULL AND u.banned = 0 ${machine ? 'AND r.machine = ?1' : ''} GROUP BY r.machine, r.uid) WHERE rk <= 5`, ...(machine ? [machine] : []));
}

// Each earner gives rows { uid, k, ts, n } for one player (uid) or everyone (uid null).
const ORIG = ALL_MACHINES.concat(ALL_MACHINES.map((m) => m + ' II'));
const inList = (l) => l.map((m) => `'${m.replace(/'/g, "''")}'`).join(', ');
const EARN = [
  // high score boards
  (A, uid, c) => boardTop(A).filter((r) => uid == null || r.uid === uid).flatMap((r) => (r.rk === 1 ? [{ uid: r.uid, k: 'gc:' + r.machine, ts: c.now }] : []).concat({ uid: r.uid, k: 'top5:' + r.machine, ts: c.now })),
  // daily challenge: finished days only (today's board is still moving)
  (A, uid, c) => {
    const rows = A.q(`SELECT uid, MIN(CASE WHEN rk = 1 THEN day END) d1, SUM(rk = 1) n1, MIN(CASE WHEN rk <= 3 THEN day END) d3, SUM(rk <= 3) n3, MIN(day) d10, COUNT(*) n10 FROM (
      SELECT x.uid, x.day, ROW_NUMBER() OVER (PARTITION BY x.day ORDER BY x.score DESC, x.ts) rk FROM dailies x JOIN users u ON u.id = x.uid
      WHERE x.done = 1 AND u.banned = 0 AND x.day < ?1) WHERE rk <= 10 AND (?2 IS NULL OR uid = ?2) GROUP BY uid`, c.today, uid);
    return rows.flatMap((r) => [r.d1 && { uid: r.uid, k: 'd1', ts: dayMs(r.d1), n: r.n1 }, r.d3 && { uid: r.uid, k: 'd3', ts: dayMs(r.d3), n: r.n3 }, { uid: r.uid, k: 'd10', ts: dayMs(r.d10), n: r.n10 }].filter(Boolean));
  },
  // weekly challenge winners (finished weeks)
  (A, uid, c) => A.q(`SELECT uid, MIN(week) w, COUNT(*) n FROM (SELECT x.uid, x.week, ROW_NUMBER() OVER (PARTITION BY x.week ORDER BY x.best DESC, x.ts) rk
      FROM weeklies x JOIN users u ON u.id = x.uid WHERE x.done = 1 AND u.banned = 0 AND x.week < ?1) WHERE rk = 1 AND (?2 IS NULL OR uid = ?2) GROUP BY uid`, c.week, uid)
    .map((r) => ({ uid: r.uid, k: 'w1', ts: dayMs(r.w) + 7 * 864e5, n: r.n })),
  // league badges (the same rules as the league page's local achievements)
  (A, uid, c) => {
    const out = [], U = '(?1 IS NULL OR m.uid = ?1)';
    for (const r of A.q(`SELECT m.uid, MIN(m.ts) ts FROM lmembers m JOIN leagues l ON l.id = m.lid WHERE m.ts < l.created + 31 * 86400000 AND ${U} GROUP BY m.uid`, uid)) out.push({ uid: r.uid, k: 'lg_founder', ts: r.ts });
    for (const r of A.q(`SELECT uid, MIN(ts) ts FROM (SELECT m.uid, n.ts, ROW_NUMBER() OVER (PARTITION BY m.lid, m.uid ORDER BY n.ts) i FROM lmembers m JOIN nights n ON n.uid = m.uid AND n.ranked = 1 AND n.ts >= m.ts WHERE ${U}) WHERE i = 5 GROUP BY uid`, uid)) out.push({ uid: r.uid, k: 'lg_regular', ts: r.ts });
    for (const l of A.q('SELECT id, goal_n FROM leagues')) {
      const M = `JOIN lmembers m ON m.uid = x.uid AND m.lid = ${l.id | 0} JOIN users u ON u.id = x.uid`;
      const top = A.q(`SELECT x.uid FROM nights x ${M} WHERE x.ranked = 1 AND u.banned = 0 AND x.ts >= ? AND x.ts < ? GROUP BY x.uid ORDER BY SUM(x.lp) DESC LIMIT 1`, c.t.lastMonth, c.t.month)[0];
      if (top && (uid == null || top.uid === uid)) out.push({ uid: top.uid, k: 'lg_champ', ts: c.t.month });
      const have = A.q(`SELECT COALESCE(SUM(x.multiballs), 0) n FROM nights x ${M} WHERE x.ranked = 1 AND x.ts >= ?`, c.t.month)[0].n;
      if (have >= (l.goal_n || 100)) for (const m of A.q(`SELECT uid FROM lmembers m WHERE m.lid = ${l.id | 0} AND ${U}`, uid)) out.push({ uid: m.uid, k: 'lg_goal', ts: c.now });
    }
    return out;
  },
  // Open Doors league nights: winners (each win is a dated prize ticket) and the top 3 (server/opendoors.js)
  (A, uid) => A.q(`SELECT uid, MIN(ts) ts, SUM(place = 1) n1, MIN(CASE WHEN place = 1 THEN ts END) t1, COUNT(*) n3 FROM od_places WHERE place <= 3 AND (?1 IS NULL OR uid = ?1) GROUP BY uid`, uid)
    .flatMap((r) => [r.n1 ? { uid: r.uid, k: 'od_win', ts: r.t1, n: r.n1 } : null, { uid: r.uid, k: 'od_podium', ts: r.ts, n: r.n3 }].filter(Boolean)),
  // milestones
  (A, uid) => A.q(`SELECT uid, MIN(ts) ts FROM (SELECT uid, ts FROM collect WHERE k LIKE 'wz:%' UNION ALL SELECT uid, ts FROM nights WHERE wizards > 0) WHERE uid IS NOT NULL AND (?1 IS NULL OR uid = ?1) GROUP BY uid`, uid).map((r) => ({ uid: r.uid, k: 'wizard', ts: r.ts })),
  (A, uid) => A.q(`SELECT uid, MIN(ts) ts FROM collect WHERE k = 'spc' AND (?1 IS NULL OR uid = ?1) GROUP BY uid`, uid).map((r) => ({ uid: r.uid, k: 'special', ts: r.ts })), // v0.61: a Special collected on an EM / SS machine
  (A, uid) => A.q(`SELECT uid, MIN(ts) ts FROM (SELECT uid, ts FROM collect WHERE k = 'million' UNION ALL SELECT uid, ts FROM results WHERE score >= 100 AND machine IN (${inList(ORIG)})) WHERE uid IS NOT NULL AND (?1 IS NULL OR uid = ?1) GROUP BY uid`, uid).map((r) => ({ uid: r.uid, k: 'million', ts: r.ts })),
  (A, uid) => A.q(`SELECT uid, MAX(f) ts FROM (SELECT uid, REPLACE(machine, ' II', '') base, MIN(ts) f FROM results WHERE uid IS NOT NULL AND (?1 IS NULL OR uid = ?1) AND machine IN (${inList(ORIG)}) GROUP BY uid, base) GROUP BY uid HAVING COUNT(*) >= ${ALL_MACHINES.length}`, uid).map((r) => ({ uid: r.uid, k: 'allm', ts: r.ts })),
  (A, uid) => A.q(`SELECT uid, MIN(ts) ts FROM collect WHERE k IN ('jp', 'jp3') AND (?1 IS NULL OR uid = ?1) GROUP BY uid`, uid).map((r) => ({ uid: r.uid, k: 'jackpot', ts: r.ts })),
  (A, uid) => A.q(`SELECT uid, MIN(ts) ts FROM results WHERE machine = 'Sable Stampede' AND uid IS NOT NULL AND (?1 IS NULL OR uid = ?1) GROUP BY uid`, uid).map((r) => ({ uid: r.uid, k: 'sable', ts: r.ts })),
];

function save(A, rows, now) {
  for (const r of rows) A.sql.exec(`INSERT INTO trophies (uid, k, first, last, n) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(uid, k) DO UPDATE SET first = MIN(first, excluded.first), last = MAX(last, excluded.last), n = MAX(n, excluded.n)`, r.uid, r.k, r.ts || now, now, r.n || 1);
}
function earnAll(A, uid, c) { const rows = []; for (const f of EARN) rows.push(...f(A, uid, c)); save(A, rows, c.now); }

// after a new score: everyone in that machine's top 5 right now gets it on record (so "once held" survives being passed)
export function trophyTouch(A, machine) { try { save(A, boardTop(A, String(machine)).flatMap((r) => (r.rk === 1 ? [{ uid: r.uid, k: 'gc:' + r.machine }] : []).concat({ uid: r.uid, k: 'top5:' + r.machine })), Date.now()); } catch {} }

// at most once an hour: bring everyone's trophies up to date and count how rare each one is
export function trophySweep(A, c, force) {
  const r = A.q("SELECT v FROM kv WHERE k = 'tro_rare'")[0];
  let cur = r ? JSON.parse(r.v) : null;
  if (cur && !force && c.now - cur.ts < HOUR) return cur;
  earnAll(A, null, c);
  const players = A.q(`SELECT COUNT(*) n FROM users u WHERE u.banned = 0 AND (EXISTS (SELECT 1 FROM results WHERE uid = u.id) OR EXISTS (SELECT 1 FROM nights WHERE uid = u.id) OR EXISTS (SELECT 1 FROM dailies WHERE uid = u.id))`)[0].n;
  const have = {};
  for (const x of A.q(`SELECT CASE WHEN instr(t.k, ':') > 0 THEN substr(t.k, 1, instr(t.k, ':') - 1) ELSE t.k END top, COUNT(DISTINCT t.uid) n FROM trophies t JOIN users u ON u.id = t.uid WHERE u.banned = 0 GROUP BY top`)) have[x.top] = x.n;
  const pct = {};
  for (const t of TROPHIES) pct[t.k] = players ? Math.round((1000 * (have[t.k] || 0)) / players) / 10 : 0;
  const holders = A.q('SELECT COUNT(DISTINCT t.uid) n FROM trophies t JOIN users u ON u.id = t.uid WHERE u.banned = 0')[0].n;
  cur = { ts: c.now, players, holders, pct };
  A.sql.exec("INSERT OR REPLACE INTO kv (k, v) VALUES ('tro_rare', ?)", JSON.stringify(cur));
  return cur;
}

// one player's trophy case: every trophy, whether they have it, since when, and for board spots which machines now / before
export function trophyCase(A, uid, c) {
  const rare = trophySweep(A, c);
  earnAll(A, uid, c);
  const rows = A.q('SELECT k, first, n FROM trophies WHERE uid = ?', uid);
  const now = new Set(boardTop(A).filter((r) => r.uid === uid).flatMap((r) => (r.rk === 1 ? ['gc:' + r.machine] : []).concat('top5:' + r.machine)));
  const list = TROPHIES.map((t) => {
    const mine = rows.filter((r) => r.k === t.k || r.k.startsWith(t.k + ':'));
    const o = { k: t.k, got: mine.length > 0, first: mine.length ? Math.min(...mine.map((r) => r.first)) : null, n: mine.reduce((a, r) => Math.max(a, r.n || 1), 0), pct: (rare.holders || 0) >= RARITY_MIN ? rare.pct[t.k] ?? null : null };
    if (t.ticket && o.got) o.tickets = A.q('SELECT date, solo, pts FROM od_places WHERE uid = ? AND place = 1 ORDER BY date DESC LIMIT 20', uid).map((r) => ({ date: r.date, solo: !!r.solo, pts: r.pts }));
    if (t.held) { o.on = mine.filter((r) => now.has(r.k)).map((r) => r.k.slice(t.k.length + 1)); o.once = mine.filter((r) => !now.has(r.k)).map((r) => r.k.slice(t.k.length + 1)); o.held = o.on.length > 0; o.n = mine.length; }
    return o;
  });
  return { uid, trophies: list, pins: pinsOf(A, uid, list), players: rare.players };
}

export function pinsOf(A, uid, list) {
  const r = A.q('SELECT keys FROM trophy_pins WHERE uid = ?', uid)[0];
  let keys = []; try { keys = r ? JSON.parse(r.keys) : []; } catch {}
  if (!list) { // a quick check that each pin is still on record
    const has = new Set(A.q('SELECT k FROM trophies WHERE uid = ?', uid).map((x) => x.k.split(':')[0]));
    const now = new Set(boardTop(A).filter((x) => x.uid === uid).map((x) => (x.rk === 1 ? 'gc' : 'top5')));
    if (now.has('gc')) now.add('top5');
    return keys.filter((k) => has.has(k)).map((k) => ({ k, held: TROPHIES.find((t) => t.k === k)?.held ? now.has(k) : undefined }));
  }
  return keys.map((k) => list.find((t) => t.k === k && t.got)).filter(Boolean).map((t) => ({ k: t.k, held: t.held }));
}

export function trophyPin(A, uid, keys, c) {
  if (!Array.isArray(keys)) return { error: 'bad pins' };
  if (c) earnAll(A, uid, c);
  const has = new Set(A.q('SELECT k FROM trophies WHERE uid = ?', uid).map((x) => x.k.split(':')[0]));
  const clean = [...new Set(keys.map(String))].filter((k) => TOP.has(k) && has.has(k)).slice(0, 3);
  A.sql.exec('INSERT OR REPLACE INTO trophy_pins (uid, keys, ts) VALUES (?, ?, ?)', uid, JSON.stringify(clean), Date.now());
  return { ok: true, pins: clean };
}

// side by side with a friend: best per machine, trophies, and ranked head-to-head (players at the same table
// are recorded in the same moment, so the same timestamp means the same game)
export function trophyCompare(A, me, id, c) {
  const best = (u) => Object.fromEntries(A.q('SELECT machine, MAX(score) s FROM results WHERE uid = ? GROUP BY machine', u).map((r) => [r.machine, r.s]));
  const a = best(me), b = best(id);
  const machines = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().map((m) => ({ m, a: a[m] ?? null, b: b[m] ?? null }));
  const rec = (rows) => rows.reduce((o, r) => { if (r.pa < r.pb) o.w++; else if (r.pa > r.pb) o.l++; else o.t++; return o; }, { w: 0, l: 0, t: 0 });
  const nights = rec(A.q('SELECT a.place pa, b.place pb FROM nights a JOIN nights b ON b.ts = a.ts AND b.uid = ?2 AND b.ranked = 1 WHERE a.uid = ?1 AND a.ranked = 1', me, id));
  const games = rec(A.q('SELECT a.place pa, b.place pb FROM results a JOIN results b ON b.ts = a.ts AND b.machine = a.machine AND b.uid = ?2 AND b.ranked = 1 WHERE a.uid = ?1 AND a.ranked = 1', me, id));
  const tc = (u) => trophyCase(A, u, c).trophies.filter((t) => t.got).map((t) => ({ k: t.k, held: t.held }));
  return { a: { id: me, name: A.nameOf(me), trophies: tc(me) }, b: { id, name: A.nameOf(id), trophies: tc(id) }, machines, nights, games };
}
