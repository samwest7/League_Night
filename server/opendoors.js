// Open Doors on the server (Sam, Dec 24): schedule, machines, tries, the live board, final results, prize tickets.
// Rules live in src/engine/opendoors.ts; scores are checked by replay in server/api.js before they get here.
// A = the Accounts Durable Object (A.q / A.sql / A.notify). Only user ids, names, scores and dates are kept.
import { PF, unitOf, M } from '../src/engine/game.ts';
import { TOUR_MACHINES } from '../src/engine/tour.ts';
import { OD, odPool, odDef, odAuto, odNight, odTimes, odOn, odNext, odSeed, odRank, odTotals, localDate, localMin, mondayOf, nightIn } from '../src/engine/opendoors.ts';

export function odSchema(sql) {
  sql.exec(`CREATE TABLE IF NOT EXISTS od_cfg (lid INTEGER PRIMARY KEY, start TEXT, skips TEXT, ts INTEGER)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS od_picks (night TEXT, slot INTEGER, mkey TEXT, ts INTEGER, PRIMARY KEY (night, slot))`);
  sql.exec(`CREATE TABLE IF NOT EXISTS od_runs (tok TEXT PRIMARY KEY, night TEXT, slot INTEGER, try INTEGER, mkey TEXT, seed INTEGER, uid INTEGER, name TEXT, score REAL, done INTEGER DEFAULT 0, started INTEGER, fin INTEGER, UNIQUE (night, slot, uid, try))`);
  sql.exec(`CREATE INDEX IF NOT EXISTS od_runs_night ON od_runs(night)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS od_final (night TEXT PRIMARY KEY, lid INTEGER, date TEXT, ts INTEGER, players INTEGER, data TEXT)`);
  sql.exec(`CREATE TABLE IF NOT EXISTS od_places (night TEXT, uid INTEGER, lid INTEGER, date TEXT, place INTEGER, pts INTEGER, solo INTEGER DEFAULT 0, ts INTEGER, PRIMARY KEY (night, uid))`);
  // Flippins: the first Open Doors is Thursday Jan 7, 2027, and there's no night on Dec 31 (Sam)
  sql.exec(`INSERT OR IGNORE INTO od_cfg (lid, start, skips, ts) SELECT id, '2027-01-07', '["2026-12-31"]', 0 FROM leagues WHERE slug = 'flippins'`);
}

const nightId = (l, date) => l.id + ':' + date;
const str = (s, n) => (typeof s === 'string' ? s.slice(0, n) : '');
export function cfgOf(A, l) {
  const c = A.q('SELECT start, skips FROM od_cfg WHERE lid = ?', l.id)[0];
  let skips = []; try { skips = c && c.skips ? JSON.parse(c.skips) : []; } catch {}
  return { dow: l.night_dow, min: l.night_min, from: c ? c.start || null : null, skips };
}
// this night's machines: the auto rotation, with the admin's picks on top
export function machinesOf(A, l, date) {
  const auto = odAuto(l.slug, date), over = Object.fromEntries(A.q('SELECT slot, mkey FROM od_picks WHERE night = ?', nightId(l, date)).map((r) => [r.slot, r.mkey]));
  return auto.map((k, slot) => { const key = over[slot] && odDef(over[slot]) ? over[slot] : k, d = odDef(key);
    return { slot, key, name: d.name, era: d.era || 'dmd', year: d.year || null, auto: key === k }; });
}
// the board for one night: each machine's best try per player (only tries on the machine that's picked now), then the totals
export function boardOf(A, l, date, uid) {
  const night = nightId(l, date), ms = machinesOf(A, l, date);
  const runs = A.q('SELECT r.slot, r.try, r.mkey, r.uid, r.name, r.score, r.fin FROM od_runs r JOIN users u ON u.id = r.uid WHERE r.night = ? AND r.done = 1 AND u.banned = 0 ORDER BY r.fin', night);
  const members = new Set(A.q('SELECT uid FROM lmembers WHERE lid = ?', l.id).map((r) => r.uid));
  const per = ms.map((m) => {
    const best = {};
    for (const r of runs) if (r.slot === m.slot && r.mkey === m.key) { const b = best[r.uid]; if (!b || r.score > b.score) best[r.uid] = { uid: r.uid, name: r.name, score: r.score, at: r.fin }; }
    return odRank(Object.values(best));
  });
  const totals = odTotals(per);
  const tag = (r) => Object.assign(r, { member: members.has(r.uid), me: uid != null && r.uid === uid });
  per.forEach((rows) => rows.forEach(tag)); totals.forEach(tag);
  return { machines: ms.map((m, i) => ({ slot: m.slot, rows: per[i] })), totals, players: totals.length };
}
function myTries(A, l, date, uid, ms) {
  const runs = A.q('SELECT slot, try, mkey, score, done FROM od_runs WHERE night = ? AND uid = ? ORDER BY try', nightId(l, date), uid);
  return ms.map((m) => { const mine = runs.filter((r) => r.slot === m.slot);
    const scored = mine.filter((r) => r.done && r.mkey === m.key).map((r) => r.score);
    return { slot: m.slot, used: mine.length, left: Math.max(0, OD.tries - mine.length), runs: mine.map((r) => ({ t: r.try, score: r.done ? r.score : null })), best: scored.length ? Math.max(...scored) : null }; });
}

// everything the Open Doors screen shows (signed in or not)
export async function odState(A, slug, uid, now, pastDate) {
  const l = A.leagueBySlug(slug);
  if (!l) return null;
  const cfg = cfgOf(A, l), n = odNight(cfg, now);
  const member = uid ? !!A.q('SELECT 1 FROM lmembers WHERE lid = ? AND uid = ?', l.id, uid)[0] : false;
  const out = { now, league: { slug: l.slug, name: l.name, venue: l.venue }, member, signedIn: !!uid, rules: { tries: OD.tries, pts: OD.pts, rest: OD.rest, mins: OD.mins, grace: OD.grace } };
  if (pastDate) { // a past night's final board
    const f = A.q('SELECT date, data, players FROM od_final WHERE night = ?', nightId(l, pastDate))[0];
    if (!f) return Object.assign(out, { error: 'not found' });
    return Object.assign(out, { past: Object.assign({ date: f.date }, JSON.parse(f.data)) });
  }
  if (!n) return Object.assign(out, { night: null });
  out.night = n;
  if (n.state === 'done' || n.state === 'closing') await odFinalize(A, l, n.date, now);
  if (n.state !== 'off') {
    const ms = machinesOf(A, l, n.date);
    out.machines = ms;
    out.board = boardOf(A, l, n.date, uid);
    if (uid) out.me = { tries: myTries(A, l, n.date, uid, ms) };
    const f = A.q('SELECT data FROM od_final WHERE night = ?', nightId(l, n.date))[0];
    if (f) out.final = JSON.parse(f.data);
  } else if (n.next && mondayOf(localDate(now)) === mondayOf(n.next.date)) out.machines = machinesOf(A, l, n.next.date);
  out.pastNights = A.q('SELECT date, players, data FROM od_final WHERE lid = ? AND date < ? ORDER BY date DESC LIMIT 6', l.id, n.date)
    .map((r) => { const d = JSON.parse(r.data); return { date: r.date, players: r.players, winner: d.winner ? d.winner.name : null, pts: d.winner ? d.winner.pts : null }; });
  return out;
}

// leagues with a night today (for the home screen card)
export function odTonight(A, now) {
  const today = localDate(now);
  return A.q('SELECT * FROM leagues WHERE night_dow IS NOT NULL AND night_min IS NOT NULL').map((l) => ({ l, cfg: cfgOf(A, l) }))
    .filter((x) => odOn(x.cfg, today)).map(({ l, cfg }) => { const n = odNight(cfg, now); return { slug: l.slug, name: l.name, venue: l.venue, state: n.state, start: n.start, end: n.end, last: n.last }; });
}

// a try: anyone signed in, during the night, while they have tries left on that machine
export function odStart(A, slug, slot, uid, name, now, tok) {
  const l = A.leagueBySlug(slug);
  if (!l) return { error: 'League not found.' };
  const n = odNight(cfgOf(A, l), now);
  if (!n || n.state !== 'live') return { error: n && (n.state === 'closing' || n.state === 'done') ? 'Open Doors has closed for tonight.' : 'Open Doors isn\u2019t open right now.' };
  const ms = machinesOf(A, l, n.date), m = ms[slot];
  if (!m) return { error: 'No such machine.' };
  const night = nightId(l, n.date), used = A.q('SELECT COUNT(*) n FROM od_runs WHERE night = ? AND slot = ? AND uid = ?', night, slot, uid)[0].n;
  if (used >= OD.tries) return { error: 'You\u2019ve used both tries on ' + m.name + '.', used };
  let salt = (A.q('SELECT v FROM kv WHERE k = ?', 'odsalt:' + night)[0] || {}).v;
  if (!salt) { salt = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join(''); A.sql.exec('INSERT OR IGNORE INTO kv (k, v) VALUES (?, ?)', 'odsalt:' + night, salt); salt = A.q('SELECT v FROM kv WHERE k = ?', 'odsalt:' + night)[0].v; }
  const t = used + 1, seed = odSeed(salt, m.key, t);
  A.sql.exec('INSERT INTO od_runs (tok, night, slot, try, mkey, seed, uid, name, started) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', tok, night, slot, t, m.key, seed, uid, name, now);
  return { ok: true, tok, slot, try: t, key: m.key, name: m.name, seed, date: n.date, slug: l.slug, left: OD.tries - t };
}
export function odRun(A, tok, uid) {
  const r = A.q('SELECT tok, night, slot, try, mkey, seed, done, started FROM od_runs WHERE tok = ? AND uid = ?', tok, uid)[0];
  if (!r) return null;
  const [lid, date] = r.night.split(':'), l = A.q('SELECT * FROM leagues WHERE id = ?', +lid)[0];
  return Object.assign(r, { date, slug: l && l.slug, times: l ? odTimes(cfgOf(A, l), date) : null });
}
// a replayed score: counts if it arrives before the last call (10:30 for a try started before 10)
export function odFinish(A, tok, uid, score, now) {
  const r = odRun(A, tok, uid);
  if (!r) return { ok: true, official: false, why: 'none' };
  if (r.done) return { ok: true, official: false, why: 'played' };
  if (!r.times || now > r.times.last) return { ok: true, official: false, why: 'late' };
  A.sql.exec('UPDATE od_runs SET score = ?, done = 1, fin = ? WHERE tok = ? AND done = 0', Math.round((+score || 0) * 4) / 4, now, tok);
  const l = A.leagueBySlug(r.slug), b = boardOf(A, l, r.date, uid), m = b.machines[r.slot], mine = m && m.rows.find((x) => x.me), tot = b.totals.find((x) => x.me);
  return { ok: true, official: true, score, slot: r.slot, try: r.try, best: mine ? mine.score : score, place: mine ? mine.place : null, of: m ? m.rows.length : 0, total: tot ? tot.pts : 0 };
}

// After 10:30 (or 10:00 with no tries still going): lock the board, store the results and prize tickets, tell everyone who played.
export async function odFinalize(A, l, date, now) {
  const night = nightId(l, date), t = odTimes(cfgOf(A, l), date);
  if (A.q('SELECT 1 FROM od_final WHERE night = ?', night)[0]) return false;
  if (now < t.end) return false;
  if (now < t.last && A.q('SELECT 1 FROM od_runs WHERE night = ? AND done = 0', night)[0]) return false;
  const b = boardOf(A, l, date, null), ms = machinesOf(A, l, date), solo = b.totals.length === 1;
  const slim = (r) => ({ uid: r.uid, name: r.name, pts: r.pts, place: r.place, member: r.member, firsts: r.firsts });
  const data = { winner: b.totals[0] ? slim(b.totals[0]) : null, podium: b.totals.slice(0, 3).map(slim), totals: b.totals.map(slim), solo,
    machines: ms.map((m, i) => ({ slot: m.slot, key: m.key, name: m.name, rows: b.machines[i].rows.map((r) => ({ uid: r.uid, name: r.name, score: r.score, place: r.place, pts: r.pts, member: r.member })) })) };
  A.sql.exec('INSERT OR IGNORE INTO od_final (night, lid, date, ts, players, data) VALUES (?, ?, ?, ?, ?, ?)', night, l.id, date, now, b.totals.length, JSON.stringify(data));
  for (const r of b.totals) A.sql.exec('INSERT OR IGNORE INTO od_places (night, uid, lid, date, place, pts, solo, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', night, r.uid, l.id, date, r.place, r.pts, solo ? 1 : 0, t.end);
  // results to everyone who started a try
  const ord = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
  const w = data.winner;
  for (const u of A.q('SELECT DISTINCT uid FROM od_runs WHERE night = ?', night)) {
    const me = b.totals.find((r) => r.uid === u.uid);
    const body = !w ? 'No scores were posted tonight.' : me && me.place === 1 ? `You won${solo ? ' (solo night)' : ''} with ${me.pts} pts! Your prize ticket is in your trophy case.` : me ? `${w.name} won with ${w.pts} pts. You finished ${ord(me.place)} with ${me.pts} pts.` : `${w.name} won with ${w.pts} pts.`;
    try { await A.notify(u.uid, { title: 'Open Doors results', body, url: `/league-night/?open=od&slug=${l.slug}`, tag: 'od-' + l.id }, 'od'); } catch {}
  }
  return true;
}

// cron (every 15 minutes): the hour-before reminder, Monday's machines, and the results after the night
export async function odCron(A, now, once) {
  let sent = 0;
  const today = localDate(now), nowMin = localMin(now);
  for (const l of A.q('SELECT * FROM leagues WHERE night_dow IS NOT NULL AND night_min IS NOT NULL')) {
    const cfg = cfgOf(A, l), n = odNight(cfg, now);
    if (!n) continue;
    if (n.state === 'done' || n.state === 'closing') await odFinalize(A, l, n.date, now);
    if (n.state === 'off') continue;
    const names = machinesOf(A, l, n.date).map((m) => m.name).join(', ');
    const members = A.q('SELECT uid FROM lmembers WHERE lid = ?', l.id);
    // Monday morning (10:00 to 10:15): this week's machines, so people can practise in free play
    if (mondayOf(today) === today && nowMin >= 600 && nowMin < 615 && once(`odmon:${l.id}:${today}`)) for (const m of members) sent += await A.notify(m.uid, { title: 'Open Doors this week', body: `${names}. Practise in free play before ${dayName(n.date)}.`, url: `/league-night/?open=od&slug=${l.slug}`, tag: 'odmon-' + l.id }, 'od');
    // an hour before the start, on the night
    const lead = (n.start - now) / 60e3;
    if (n.date === today && lead > 0 && lead <= 60 && once(`lgrem:${l.id}:${today}`)) for (const m of members) sent += await A.notify(m.uid, { title: 'Open Doors tonight ' + hm(l.night_min) + '\u2013' + hm(l.night_min + OD.mins), body: `${(l.venue || '').split(',')[0]}. This week: ${names}.`, url: `/league-night/?open=od&slug=${l.slug}`, tag: 'lg-' + l.id }, 'od');
  }
  return sent;
}
const dayName = (date) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(date + 'T12:00:00Z').getUTCDay()];
export const hm = (min) => { min = ((min % 1440) + 1440) % 1440; const h = min / 60 | 0, m = min % 60; return `${(h + 11) % 12 + 1}${m ? ':' + String(m).padStart(2, '0') : ''}${h >= 12 ? ' pm' : ' am'}`; };

// ---- admin: this week's machines (with override), skip dates, first night and the board
export function odAdmin(A, now) {
  return A.q('SELECT * FROM leagues WHERE night_dow IS NOT NULL ORDER BY id').map((l) => {
    const cfg = cfgOf(A, l), n = odNight(cfg, now);
    const date = n ? (n.state === 'off' && n.next ? n.next.date : n.date) : null;
    const nextDate = date && n && n.state === 'done' && n.next ? n.next.date : null;
    // scores as the phone shows them (the same unit lookup by machine name as the game's screens)
    const week = (d) => { if (!d) return null; const ms = machinesOf(A, l, d), b = boardOf(A, l, d, null);
      b.machines.forEach((bm, i) => { const u = unitOf(M.concat(TOUR_MACHINES).find((x) => x.name === ms[i].name)); bm.rows.forEach((r) => { r.shown = PF(r.score, u); }); });
      return { date: d, on: odOn(cfg, d), machines: ms, board: b }; };
    return { slug: l.slug, name: l.name, dow: l.night_dow, min: l.night_min, start: cfg.from, skips: cfg.skips, state: n ? n.state : null, now: week(date), next: week(nextDate),
      pool: odPool().map((d) => ({ key: d.key, name: d.name })) };
  });
}
export function odAdminSet(A, b) {
  const l = A.leagueBySlug(str(b.slug, 30));
  if (!l) return { error: 'League not found.' };
  if (b.op === 'pick') {
    const date = str(b.date, 10), slot = +b.slot, key = str(b.key, 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(slot >= 0 && slot < OD.n)) return { error: 'Bad pick.' };
    if (!key) A.sql.exec('DELETE FROM od_picks WHERE night = ? AND slot = ?', nightId(l, date), slot);
    else { if (!odDef(key)) return { error: 'Unknown machine.' }; A.sql.exec('INSERT OR REPLACE INTO od_picks (night, slot, mkey, ts) VALUES (?, ?, ?, ?)', nightId(l, date), slot, key, Date.now()); }
    return { ok: true };
  }
  if (b.op === 'cfg') {
    const start = /^\d{4}-\d{2}-\d{2}$/.test(b.start || '') ? b.start : null;
    const skips = [...new Set((Array.isArray(b.skips) ? b.skips : String(b.skips || '').split(/[\s,]+/)).map(String).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort().slice(0, 60);
    A.sql.exec('INSERT OR REPLACE INTO od_cfg (lid, start, skips, ts) VALUES (?, ?, ?, ?)', l.id, start, JSON.stringify(skips), Date.now());
    return { ok: true, start, skips };
  }
  return { error: 'Bad op.' };
}
export { odNext, nightIn };
