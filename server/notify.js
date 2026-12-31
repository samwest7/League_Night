// Notification groups (LN-123: LN-191 groups on the server, LN-194 the leaderboard alert). Sam's design, Dec 28.
// Choices are kept per account; the phone switch stays the browser's own subscription (pushsubs).
// A = the Accounts Durable Object (A.q / A.sql). Only user ids, group names and dates are kept.
import { localDate } from '../src/engine/opendoors.ts';

// The five group switches and their defaults: everything on except Leaderboard
export const GROUPS = { friends: true, slow: true, streak: true, od: true, lb: false };
export const isGroup = (g) => Object.prototype.hasOwnProperty.call(GROUPS, g);

export function notifySchema(sql) {
  // only the groups a player changed from the default (no row = default), so old subscribers keep what they had
  sql.exec(`CREATE TABLE IF NOT EXISTS npref (uid INTEGER, grp TEXT, val INTEGER, ts INTEGER, PRIMARY KEY (uid, grp))`);
  // the last Halifax day a once-a-day alert went to a player (the leaderboard alert)
  sql.exec(`CREATE TABLE IF NOT EXISTS nsent (uid INTEGER, grp TEXT, day TEXT, PRIMARY KEY (uid, grp))`);
}

export function groupsOf(A, uid) {
  const g = Object.assign({}, GROUPS);
  if (!uid) return g;
  for (const r of A.q('SELECT grp, val FROM npref WHERE uid = ?', uid)) if (isGroup(r.grp)) g[r.grp] = !!r.val;
  return g;
}

// Save the groups in p that are true/false; anything else is ignored. Returns the full set.
export function setGroups(A, uid, p, now = Date.now()) {
  for (const k of Object.keys(GROUPS)) {
    const v = (p || {})[k];
    if (typeof v !== 'boolean') continue;
    if (v === GROUPS[k]) A.sql.exec('DELETE FROM npref WHERE uid = ? AND grp = ?', uid, k);
    else A.sql.exec('INSERT OR REPLACE INTO npref (uid, grp, val, ts) VALUES (?, ?, ?, ?)', uid, k, v ? 1 : 0, now);
  }
  return groupsOf(A, uid);
}

// May an alert of this group go to this player? An alert with no group (the admin test) always may.
export function groupOn(A, uid, grp) {
  if (!grp) return true;
  if (!isGroup(grp)) return false;
  const r = A.q('SELECT val FROM npref WHERE uid = ? AND grp = ?', uid, grp)[0];
  return r ? !!r.val : GROUPS[grp];
}

// True the first time today (Halifax) for this player and group, and records it.
export function firstToday(A, uid, grp, now = Date.now()) {
  const day = localDate(now), r = A.q('SELECT day FROM nsent WHERE uid = ? AND grp = ?', uid, grp)[0];
  if (r && r.day === day) return false;
  A.sql.exec('INSERT OR REPLACE INTO nsent (uid, grp, day) VALUES (?, ?, ?)', uid, grp, day);
  return true;
}

// LN-194: after player uid posted score on machine (the row is already saved), the friends who were ahead of them
// on that machine this week and are now behind. Same games as the friends board: this week, solo included.
export function passedFriends(A, uid, machine, score, since) {
  if (!uid || !machine || !(score > 0)) return [];
  const mine = A.q('SELECT score FROM results WHERE uid = ? AND machine = ? AND ts >= ? ORDER BY score DESC LIMIT 2', uid, machine, since);
  // only a new best for the week can pass anyone; before is their best this week without this game
  if (!mine.length || mine[0].score > score) return [];
  const before = mine.length > 1 ? mine[1].score : 0;
  if (score <= before) return [];
  return A.q(`SELECT r.uid, MAX(r.score) best FROM results r JOIN friends f ON f.a = ? AND f.b = r.uid
    WHERE r.machine = ? AND r.ts >= ? GROUP BY r.uid HAVING best > ? AND best < ?`, uid, machine, since, before, score).map((r) => r.uid);
}

export function passedMsg(name, machine) {
  return { title: `${name} passed your score on ${machine}`, body: 'See where you stand on this week\u2019s friends board.', url: '/league-night/?open=lb&tab=friends', tag: 'lb' };
}

// LN-194 in full: tell each passed friend, once a day at most, only if they turned Leaderboard on. Returns phones reached.
export async function lbAlert(A, uid, machine, score, since, now = Date.now()) {
  let sent = 0;
  for (const f of passedFriends(A, uid, machine, score, since)) {
    if (!groupOn(A, f, 'lb') || !firstToday(A, f, 'lb', now)) continue;
    sent += await A.notify(f, passedMsg(A.nameOf(uid), machine), 'lb');
  }
  return sent;
}
