// Open Doors (Sam, Dec 24): the weekly league night at the league's venue, replacing the old weekly league table.
// Every week 3 machines (auto rotation, the admin can override), 2 tries per machine on a shared shuffle,
// best try counts, points by place, a live board all evening and a prize ticket for the winner.
// Pure rules, shared by the server (server/opendoors.js), the phone (src/ui/opendoors.js) and the tests.
import { TOUR_MACHINES } from './tour.ts';
import { ED2 } from './originals2.ts';

export const OD: any = {
  tries: 2,          // tries per machine; the best one counts
  mins: 180,         // 7:00 to 10:00 pm
  grace: 30,         // a try started before 10 can still post for this long after
  pts: [7, 5, 3],    // 1st, 2nd, 3rd on each machine
  rest: 1,           // everyone else who posted on that machine
  n: 3,              // machines a night
  tz: 'America/Halifax',
};
// machines still locked for everyone but testers (unlocked in the City Tour); never picked for Open Doors
export const LOCKED = ['chalkitup', 'fundyfin', 'sable'];
// the free play machines everyone can play: the reworked originals and the City Tour machines
export const odPool = (): any[] => ED2.concat(TOUR_MACHINES).filter((d: any) => !LOCKED.includes(d.key));
export const odDef = (key: string): any => odPool().find((d: any) => d.key === key) || null;

// ---- seeded helpers (same hash as the game's seedOf, so nothing here needs the game engine)
export function hash(str: string): number { let h = 2166136261; for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h | 0; }
function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
export function seededShuffle<T>(list: T[], seed: number): T[] { const a = list.slice(), r = rng(seed); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- dates and times in the league's time zone (Atlantic, with daylight time)
const dfmt: any = {};
function parts(ms: number, tz = OD.tz) {
  const f = dfmt[tz] || (dfmt[tz] = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
  const o: any = Object.fromEntries(f.formatToParts(ms).map((x: any) => [x.type, x.value]));
  return { date: `${o.year}-${o.month}-${o.day}`, min: +o.hour * 60 + +o.minute, y: +o.year, m: +o.month, d: +o.day, h: +o.hour, mi: +o.minute };
}
export const localDate = (ms: number, tz = OD.tz) => parts(ms, tz).date;
export const localMin = (ms: number, tz = OD.tz) => parts(ms, tz).min;
// the moment a local date and minute-of-day happens (handles the daylight time switch)
export function localToUtc(date: string, min: number, tz = OD.tz): number {
  const [y, m, d] = date.split('-').map(Number), base = Date.UTC(y, m - 1, d) + min * 60e3;
  let t = base + 4 * 3600e3;
  for (let i = 0; i < 3; i++) { const p = parts(t, tz); const off = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi) - Math.floor(t / 60e3) * 60e3; t = base - off; }
  return t;
}
export function addDays(date: string, n: number): string { const t = new Date(date + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
export const dowOf = (date: string) => new Date(date + 'T12:00:00Z').getUTCDay(); // 0 = Sunday
// the Monday that starts the week holding this local date
export const mondayOf = (date: string) => addDays(date, -((dowOf(date) + 6) % 7));
// this week's night for a league that plays on day `dow` (0 = Sunday ... 4 = Thursday)
export const nightIn = (monday: string, dow: number) => addDays(monday, (dow + 6) % 7);

// A league's night schedule: dow + min (start, local), the first night (start date) and dates to skip.
//   { dow: 4, min: 1140, from: '2027-01-07', skips: ['2026-12-31'] }
export function odOn(cfg: any, date: string): boolean { return !!cfg && cfg.dow != null && dowOf(date) === cfg.dow && (!cfg.from || date >= cfg.from) && !(cfg.skips || []).includes(date); }
export function odTimes(cfg: any, date: string) {
  const start = localToUtc(date, cfg.min), end = start + OD.mins * 60e3;
  return { date, start, end, last: end + OD.grace * 60e3 };
}
// The night to show right now: this week's (from Monday until the next Monday), whether it's on and where it stands.
//   state: off (no night this week: skipped or before the first one) | before | live | closing (10:00 to 10:30, tries in
//   progress can still post) | done
export function odNight(cfg: any, now: number) {
  if (!cfg || cfg.dow == null || cfg.min == null) return null;
  const today = localDate(now), date = nightIn(mondayOf(today), cfg.dow), on = odOn(cfg, date), t = odTimes(cfg, date);
  let state = !on ? 'off' : now < t.start ? 'before' : now < t.end ? 'live' : now < t.last ? 'closing' : 'done';
  const out: any = Object.assign({}, t, { state, why: on ? null : (cfg.skips || []).includes(date) ? 'skip' : 'before' });
  if (state === 'off' || state === 'done') { const nx = odNext(cfg, addDays(date, 1)); if (nx) out.next = odTimes(cfg, nx); }
  return out;
}
// the first night on or after a date (up to a year ahead)
export function odNext(cfg: any, from: string): string | null {
  let d = nightIn(mondayOf(from), cfg.dow); if (d < from) d = addDays(d, 7);
  for (let i = 0; i < 53; i++, d = addDays(d, 7)) if (odOn(cfg, d)) return d;
  return null;
}

// ---- machines: a fixed shuffle of the pool for each night, never repeating the week before's three (when there's room).
// Worked out as a chain from a fixed first week, so each week really does avoid the three the week before showed.
const ANCHOR = '2026-12-28', memo = new Map<string, string[]>();
function raw(slug: string, date: string, keys: string[]) { return seededShuffle(keys.slice().sort(), hash('odpick:' + slug + ':' + date)); }
export function odAuto(slug: string, date: string, keys: string[] = odPool().map((d: any) => d.key)): string[] {
  const id = slug + '|' + date + '|' + keys.join(',');
  if (memo.has(id)) return memo.get(id).slice();
  const back: string[] = [];
  for (let d = date; d >= ANCHOR && back.length < 600; d = addDays(d, -7)) back.unshift(d);
  let prev = new Set<string>(), out: string[] = raw(slug, date, keys).slice(0, OD.n);
  for (const d of back) { const r = raw(slug, d, keys), fresh = r.filter((k) => !prev.has(k)); out = (fresh.length >= OD.n ? fresh : r).slice(0, OD.n); prev = new Set(out); }
  if (memo.size > 500) memo.clear();
  memo.set(id, out);
  return out.slice();
}
// every player's try t on a machine gets the same shuffle; the night's secret salt keeps it unknown until the night
export const odSeed = (salt: string, key: string, t: number) => hash('od:' + salt + ':' + key + ':' + t);

// ---- points
// One machine: best scores { uid, name, score, at } -> places 1, 2, 3... (a tie on score goes to whoever posted first)
export function odRank(rows: any[]): any[] {
  return rows.slice().sort((a, b) => b.score - a.score || a.at - b.at).map((r, i) => Object.assign({}, r, { place: i + 1, pts: i < OD.pts.length ? OD.pts[i] : OD.rest }));
}
// The night: points added up over the machines. Ties: more 1st places, then more 2nds, then whoever finished posting first.
export function odTotals(machines: any[][]): any[] {
  const by: any = {};
  machines.forEach((rows, slot) => rows.forEach((r: any) => {
    const o = by[r.uid] || (by[r.uid] = { uid: r.uid, name: r.name, pts: 0, firsts: 0, seconds: 0, at: 0, places: machines.map(() => null) });
    o.pts += r.pts; if (r.place === 1) o.firsts++; if (r.place === 2) o.seconds++; o.at = Math.max(o.at, r.at); o.places[slot] = r.place;
  }));
  return Object.values(by).sort((a: any, b: any) => b.pts - a.pts || b.firsts - a.firsts || b.seconds - a.seconds || a.at - b.at).map((o: any, i) => Object.assign(o, { place: i + 1 }));
}
