// One game room. State lives in memory while the room is active and is saved to the
// Durable Object's storage after every change, so a restart picks up where it left off.
import { DurableObject } from 'cloudflare:workers';
import * as G from '../src/engine/game.ts';
import { ONLINE_DEFS, DAILY_DEFS, soloDefs, defKey } from '../src/engine/challenges.ts'; // v0.59: online tables and the daily play the reworked originals
import { safeName } from './names.js';

const MAX_PLAYERS = 4;
// results and high score boards: the reworked originals post to their own boards (Haunted Lighthouse II), the classics keep theirs
const boardOf = (m) => (m && (m.board || m.name)) || '';
const AWAY_MS = 120000;
// Live games with 2+ people (v0.57, Sam: a bot played a friend's turn before they had a chance). The player whose
// turn it is gets a "your turn" ping after TURN_NUDGE_MS. A bot only takes over after IDLE_MS without a tap AND
// while that phone is hidden (another app, screen off) for at least HIDE_MS. A phone that is connected and showing
// the game is never taken over. A phone that dropped keeps the old flow: after AWAY_MS the others can hand its ball to a bot.
const IDLE_MS = 165000;
const TURN_NUDGE_MS = 45000;
const HIDE_MS = 45000;
const SPEED = { normal: 700, fast: 260, instant: 60 }; // bot step delay for solo games
const dayKey = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Halifax', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);            // with 2+ people at the table, a bot takes over an idle turn after this          // a dropped player's ball can be handed to a bot after this
const JOIN_WAIT_MS = 20000; // LN-145: the host's "wants to join" prompt waits this long, then counts as Not now
const SLOW_HRS = [1, 4, 12, 24]; // take-your-time games: hours each player gets for a turn
const LOBBY_GRACE_MS = 90000;
const NUDGE_MS = 30000; // ready-up: the last player without a coin gets a nudge after this long // a lobby seat (and the host role) is kept this long while a phone reconnects
const GO_MS = 5000; // LN-202 party: the host's Press start counts down this long, so nobody is pulled into a game by surprise
const IDLE_CLOSE_MS = 6 * 3600e3; // forget finished/abandoned rooms after 6 hours
const clean = (s) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 14);

// LN-142: what a phone may ask of a solo game: 0-3 bots (0 only with chosen machines), up to 5 machines by key, and the
// four table settings from the phone's Settings. Anything else is dropped.
function soloSetup(x) {
  const ms = Array.isArray(x.ms) ? x.ms.filter((k) => typeof k === 'string' && k.length <= 40).slice(0, 5) : [];
  const o = {};
  if (x.o && typeof x.o === 'object') for (const k of ['bank', 'anyTime', 'modeBonus', 'keepBonus']) if (typeof x.o[k] === 'boolean') o[k] = x.o[k];
  // dev: the phone's device id, so a guest's score can be claimed once they sign in (as with a phone game's /api/results post)
  const dev = typeof x.dev === 'string' && /^[\w-]{6,40}$/.test(x.dev) ? x.dev : null;
  // LN-121 rk: which of those machines the phone picked at random, so Same again keeps them random (and hidden) next game
  const rk = Array.isArray(x.rk) ? [...new Set(x.rk.filter((i) => Number.isInteger(i) && i >= 0 && i < ms.length).map((i) => ms[i]))] : [];
  return { bots: Math.max(ms.length && soloDefs(ms).length ? 0 : 1, Math.min(3, x.bots | 0)), ms, o, dev, rk };
}

// LN-209: a party's lineup from the host: 1, 3 or 5 slots, each a machine key that exists or null (random), and 0-3 bots
function partySetup(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.ks) || ![1, 3, 5].includes(x.ks.length)) return null;
  const ks = x.ks.map((k) => (typeof k === 'string' && k.length <= 40 && soloDefs([k]).length === 1 ? k : null));
  for (let i = 0; i < ks.length; i++) if (ks[i] && ks.indexOf(ks[i]) !== i) ks[i] = null; // never the same machine twice
  return { ks, bots: Math.max(0, Math.min(3, x.bots | 0)) };
}
// random slots: one of the four online machines the lineup doesn't have yet, never repeated
function fillKeys(ks) {
  ks = Array.isArray(ks) ? ks.slice() : [];
  const pool = ONLINE_DEFS.map(defKey).filter((k) => !ks.includes(k)).sort(() => Math.random() - 0.5);
  return ks.map((k) => k || pool.shift()).filter(Boolean);
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.d = null;          // saved room data: {code, owner, lobby:[{id,nm}], bots, S, ak:{}, v, fx, ts, fxN, tsN, awaySince}
    this.timer = null;      // pending bot / auto step
    this.sendT = null;
    this.ready = ctx.blockConcurrencyWhile(async () => { this.d = (await ctx.storage.get('d')) || null; });
    // pings are answered by the runtime itself, so a quiet room can sleep (and isn't billed) between turns
    try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}')); } catch {}
  }

  async fetch(req) {
    await this.ready;
    const url = new URL(req.url);
    const code = url.pathname.split('/').pop().toUpperCase();
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id: null, nm: '', uid: req.headers.get('X-LN-User') || null });
    if (!this.d) this.d = { code, owner: null, lobby: [], bots: 0, S: null, ak: {}, v: 0, fx: null, ts: null, fxN: 0, tsN: 0, awaySince: 0, at: Date.now() };
    this.kick();
    return new Response(null, { status: 101, webSocket: client });
  }

  // ---- messages from phones
  async webSocketMessage(ws, raw) {
    await this.ready;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const att = ws.deserializeAttachment() || {};
    if (m.t === 'ping') { ws.send('{"t":"pong"}'); return; }
    if (m.t === 'pr' && m.p && typeof m.p === 'object') {
      const p = m.p;
      if (p.spec && !att.id && p.psolo) { // LN-207: a party guest playing solo while they wait keeps this light link to the party
        const w = att.uid && this.d && (this.d.away || []).find((x) => x.uid === att.uid);
        if (!w) { ws.send(JSON.stringify({ t: 'err', code: 'nowatch' })); ws.close(4005, 'not in the party'); return; }
        att.id = 's' + Math.random().toString(36).slice(2, 9); att.spec = true; att.psolo = true; att.nm = w.nm; w.off = 0;
        ws.serializeAttachment(att); this.changed(); return;
      }
      if (p.spec && !att.id) { // a spectator: sees the table, never plays
        const admins = String(this.env.ADMIN_USER_IDS || '1').split(',').map((x) => 'u' + x.trim());
        att.admin = !!att.uid && admins.includes(att.uid); att.nm = 'Watcher';
        // LN-144: a player's own game (bots, daily, City Tour) can be watched only by their friends, as their switches allow.
        // Tables people joined by code stay watchable by code. The admin dashboard can watch anything, without showing up.
        const d = this.d, own = !!d && (d.solo || d.daily) && /^u\d+$/.test(d.owner || '');
        // The admin watching a friend's own game watches it as that friend: they show up, and they can add a token on ball 1.
        if (this.env.ACCOUNTS && (att.uid || own) && (!att.admin || own)) {
          let r = { ok: false, nm: 'A guest' };
          try { r = await this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')).canWatch(own ? +d.owner.slice(1) : 0, att.uid ? +att.uid.slice(1) : 0); } catch {}
          if (att.admin && r.ok && !r.same) att.admin = false;
          if (!att.admin) {
            if (own && !r.ok) { ws.send(JSON.stringify({ t: 'err', code: 'nowatch' })); ws.close(4005, 'not shared'); return; }
            att.nm = safeName(r.nm || 'Watcher'); att.same = !!r.same; att.ask = !!(own && r.ask && att.uid && !r.same && d.solo);
          }
        }
        att.id = 's' + Math.random().toString(36).slice(2, 9); att.spec = true;
        ws.serializeAttachment(att);
        try { ws.send(JSON.stringify({ t: 'sid', id: att.id, ask: !!att.ask })); } catch {} // LN-145: so this phone knows its place in the join queue
        this.changed();
        return;
      }
      if (att.spec) return;
      if (att.uid && !att.id && this.d && this.d.away) { this.d.away = this.d.away.filter((x) => x.uid !== att.uid); if (!this.d.away.length) this.d.away = null; }
      // account ids (u123) only for the signed-in player they belong to
      if (typeof p.id === 'string' && /^u\d+$/.test(p.id) && p.id !== att.uid) { ws.send(JSON.stringify({ t: 'err', code: 'signin' })); ws.close(4004, 'sign in'); return; }
      if (att.uid && typeof p.id === 'string' && !att.id) p.id = att.uid; // signed in: always play as the account, even if the page hasn't learned it yet
      if (typeof p.id === 'string' && p.id.length <= 40 && !att.id) {
        if (p.own) { // someone is creating a new game with this code
          const d = this.d, online = this.onlineIds();
          const stale = !d.S || d.S.phase === 'over' || (!d.slow && Date.now() - d.at > IDLE_CLOSE_MS);
          const ownerHere = d.owner && d.owner !== p.id && online.has(d.owner);
          if (!stale || ownerHere) { ws.send(JSON.stringify({ t: 'err', code: 'code_taken' })); ws.close(4000, 'code taken'); return; }
          if (p.slow && !att.uid) { ws.send(JSON.stringify({ t: 'err', code: 'slow_signin' })); ws.close(4002, 'sign in'); return; }
          this.d = { code: d.code, owner: p.id, slow: p.slow && SLOW_HRS.includes(p.slow.hrs) && !p.solo && !p.daily ? { hrs: p.slow.hrs } : null, lobby: [], bots: 0, S: null, ak: d.ak || {}, v: d.v, fx: null, ts: null, fxN: d.fxN, tsN: d.tsN, awaySince: 0, at: Date.now(), pub: !!p.pub && !p.solo && !p.daily,
            solo: p.solo && typeof p.solo === 'object' ? soloSetup(p.solo) : null, daily: !!p.daily, speed: SPEED[p.speed] ? p.speed : 'normal',
            // ready-up (opt-in, new menus only): every person coins in before the host can start
            rdy: !!p.rdy && !p.pub && !p.solo && !p.daily };
          // LN-209: Tonight is the table. Inviting the first friend opens the room as a party lobby: the host's machines
          // (any machine key, random slots as null) and bots, the host's coin in, friends coin in as they arrive.
          const pt = partySetup(p.pty);
          if (pt && !this.d.pub && !this.d.slow && !this.d.daily) {
            Object.assign(this.d, { solo: soloSetup({ ms: [], o: p.pty.o, dev: p.pty.dev }), party: { since: Date.now(), n: 0 }, plu: { ks: pt.ks, nm: pt.ks.length }, bots: pt.bots, rdy: true, goAt: 0, chgUntil: 0 });
          }
        } else if (this.d.slow && !att.uid) {
          ws.send(JSON.stringify({ t: 'err', code: 'slow_signin' })); ws.close(4002, 'sign in'); return;
        } else if (!this.d.S && !this.d.slow && !this.d.lobby.some((x) => x.id === p.id) && !(this.d.owner && (this.d.owner === p.id || this.onlineIds().has(this.d.owner) || this.inGrace(this.d.owner)))) {
          ws.send(JSON.stringify({ t: 'err', code: 'no_host' })); ws.close(4001, 'no game'); return;
        }
        att.id = p.id; att.nm = safeName(clean(p.nm) || 'Player'); ws.serializeAttachment(att);
        this.joined(att);
        if (!this.d.S && this.d.owner === att.id && (this.d.solo || this.d.daily) && !this.d.party) this.autoStart(att); // solo and daily games start right away
      }
      if ((p.vh === 0 || p.vh === 1) && att.vh !== p.vh) { att.vh = p.vh; att.hidden = !!p.vh; att.hidAt = p.vh ? Date.now() : 0; ws.serializeAttachment(att); if (this.d && this.d.S) this.kick(); }
      if (att.id && Array.isArray(p.q)) this.actions(att, p.q);
      return;
    }
    if (att.spec && m.t === 'jreq') return this.askJoin(ws, att); // LN-145: add a token
    if (att.spec && m.t === 'sit') return this.sit(ws, att); // LN-204: a watcher takes a seat for the party's next game
    if (att.spec && (m.t === 'qnext' || m.t === 'qcan')) return this.playNext(att, m.t === 'qnext'); // LN-205: Play next, or Cancel
    if (att.spec && m.t === 'jcan') { const d = this.d; if (d && d.jq) { const was = d.jq[0] && d.jq[0].id === att.id; d.jq = d.jq.filter((x) => x.id !== att.id); if (was && d.jq[0]) d.jq[0].at = Date.now(); } return this.changed(); }
    if (m.t === 'jans' && att.id && !att.spec) return this.answerJoin(att, m);
    if (!att.id || att.spec) return;
    if (m.t === 'emo') { // emotes: a short reaction shown to everyone at the table
      const now = Date.now();
      if (now - (att.et || 0) < 1500 || !Number.isInteger(m.e) || m.e < 0 || m.e > 7) return;
      att.et = now; ws.serializeAttachment(att);
      const out = JSON.stringify({ t: 'emo', p: { id: att.id, e: m.e } });
      for (const w of this.ctx.getWebSockets()) { try { w.send(out); } catch {} }
      return;
    }
    if (m.t === 'back') { // an idle player takes their turn back from the bot
      this.withGame(() => { const pl = G.S.players.find((x) => x.pid === att.id); if (pl && pl.idle) { pl.idle = false; pl.bot = false; this.toast(pl.name + ' is back'); } });
      this.d.lastAct = Date.now();
      return this.changed();
    }
    if (m.t === 'speed' && SPEED[m.v]) { this.d.speed = m.v; return this.changed(); }
    if (m.t === 'skip' && this.d.S && this.humans() <= 1) { this.d.skipAll = true; return this.changed(); } // fast-forward bots until it's a person's turn
    if (m.t === 'close' && !this.d.S && att.id === this.d.owner) return this.closeLobby(); // the host closes a lobby that never started
    if (m.t === 'psolo' && !att.spec) return this.goSolo(att);
    if (m.t === 'leave') return this.leave(att);
    if (m.t === 'start') return this.start(att, m.bots, m.nm, m.ms);
    if (m.t === 'ready' && this.d.rdy && !this.d.S) { // coin in (on) or coin return (off)
      const me = this.d.lobby.find((x) => x.id === att.id); if (!me) return;
      if (m.on && !me.ready && this.d.party && this.partySeats().length >= MAX_PLAYERS) return this.changed(); // LN-204: all four seats are taken
      if (!m.on && this.d.party && att.id === this.d.owner) return this.changed(); // the host picks the next game, so the host plays it
      me.ready = !!m.on; this.rdyTick(); return this.changed();
    }
    if (m.t === 'lineup' && this.d.rdy && !this.d.S && att.id === this.d.owner) { // the host's picks, shown to everyone; a change keeps coins in but opens a short coin-return window
      const nm = [1, 3, 5].includes(m.nm) ? m.nm : 3, ms = (Array.isArray(m.ms) ? m.ms : []).filter((i) => Number.isInteger(i) && i >= 0 && i < ONLINE_DEFS.length).slice(0, nm); // only the original machines play online: locked tour machines can't be picked
      const bots = Number.isInteger(m.bots) ? Math.max(0, Math.min(3, m.bots)) : this.d.bots;
      const lu = this.d.lu || { nm: 3, ms: [] }, same = lu.nm === nm && JSON.stringify(lu.ms) === JSON.stringify(ms) && this.d.bots === bots;
      this.d.lu = { nm, ms }; this.d.bots = bots;
      if (!same) this.popCoins();
      return this.changed();
    }
    if (m.t === 'plu' && this.d.party && !this.d.S && att.id === this.d.owner) { // LN-203: Up next. Same again, or any machine the host has; bots 0 to 3
      const d = this.d, pt = partySetup({ ks: m.ks, bots: Number.isInteger(m.bots) ? m.bots : d.bots });
      if (!pt) return this.changed();
      const same = JSON.stringify(pt.ks) === JSON.stringify((d.plu && d.plu.ks) || []) && pt.bots === d.bots;
      d.plu = { ks: pt.ks, nm: pt.ks.length }; d.bots = pt.bots;
      if (!same) this.popCoins();
      return this.changed();
    }
    if (m.t === 'vis') { // is this phone looking at the game? (for the nudges, and so a bot never takes over a phone that is showing the game)
      const h = m.h ? 1 : 0; if (att.vh === h) return;
      att.vh = h; att.hidden = !!h; att.hidAt = h ? Date.now() : 0; ws.serializeAttachment(att);
      if (this.d.S) this.kick();
      return;
    }
    if (m.t === 'cover') return this.cover();
    if (m.t === 'next' && this.d.S && this.d.S.phase === 'between') { this.withGame(() => G.startMachine()); return this.changed(); }
    if (m.t === 'again' && this.d.S && this.d.S.phase === 'over') {
      // a rematch needs the host: anyone else's tap asks the host (unless the host has gone)
      const d = this.d, hostHere = d.owner && (this.onlineIds().has(d.owner) || this.inGrace(d.owner));
      if (att.id !== d.owner && hostHere) { const pl = (d.S.players || []).find((x) => x.pid === att.id); d.againReq = { id: att.id, nm: pl ? pl.name : 'A player' }; return this.changed(); }
      if (this.canParty()) { if (att.id !== d.owner) d.owner = att.id; return this.toParty(); } // LN-202: a game with friends becomes a party, and everyone stays together
      d.S = null; d.fx = null; d.ts = null; d.againReq = null;
      if (d.rdy) { for (const x of d.lobby) x.ready = false; d.wait = null; d.nudged = null; } // everyone coins in again for the rematch
      return this.changed();
    }
    // test server only (checks/run.sh sets CHECKS=1): put chosen cards on top of the deck and set the warnings
    if (m.t === 'rig' && this.env.CHECKS === '1' && this.d.S && Array.isArray(m.top)) { this.withGame(() => { G.S.deck.push(...m.top.map(String).slice(0, 10)); if (Number.isInteger(m.warn)) G.S.warn = m.warn; }); this.changed(); return; }
    if (m.t === 'bots' && att.id === this.d.owner && !this.d.S) { const n = Math.max(0, Math.min(3, m.n | 0)); if (this.d.rdy && n !== this.d.bots) this.popCoins(); this.d.bots = n; this.changed(); }
  }

  async webSocketClose(ws, code) { try { ws.close(code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code) ? code : 1000); } catch {} this.left(ws); }
  async webSocketError(ws) { this.left(ws); }

  // ---- lobby
  joined(att) {
    const d = this.d;
    if (!d.S) {
      const online = this.onlineIds();
      if (!d.slow) d.lobby = d.lobby.filter((x) => online.has(x.id) || x.id === att.id || this.inGrace(x.id));
      const me = d.lobby.find((x) => x.id === att.id); if (me) me.offAt = 0;
      if (!d.owner || (!d.slow && !online.has(d.owner) && !this.inGrace(d.owner))) d.owner = att.id;
      if (!d.lobby.some((x) => x.id === att.id) && d.lobby.length < MAX_PLAYERS) d.lobby.push({ id: att.id, nm: att.nm, uid: att.uid ? +att.uid.slice(1) : null });
      if (d.pub && d.lobby.length >= MAX_PLAYERS) { this.start({ id: d.owner }, 0); return; }
      if (d.party && att.id === d.owner) { const h = d.lobby.find((x) => x.id === att.id); if (h) h.ready = true; } // the host picks the game, so the host plays it
      if (d.rdy) this.rdyTick();
    } else {
      this.withGame(() => {
        let pl = G.S.players.find((x) => x.pid === att.id);
        if (!pl) { // rejoin by name from a new phone: never onto a signed-in player's seat (they rejoin as their account)
          const online = this.onlineIds();
          pl = G.S.players.find((x) => x.pid && !/^u\d+$/.test(x.pid) && !online.has(x.pid) && x.name.toLowerCase() === att.nm.toLowerCase());
          if (pl) { pl.pid = att.id; this.toast(pl.name + ' rejoined'); }
        }
        if (pl && pl.left) pl = null; // left for good
        if (pl && (pl.away || pl.idle)) { pl.away = false; pl.idle = false; pl.bot = false; this.toast(pl.name + ' is back'); }
        if (pl && G.cur() === pl) d.lastAct = Date.now(); // back on your own turn: the idle clock starts again
      });
    }
    this.changed();
  }
  left(gone) {
    this.goneWs = gone;
    const d = this.d;
    { const a = gone && gone.deserializeAttachment && gone.deserializeAttachment(); if (d && d.nq && a && a.spec && a.uid && !this.ctx.getWebSockets().some((w) => w !== gone && w.readyState === 1 && (w.deserializeAttachment() || {}).uid === a.uid)) d.nq = d.nq.filter((x) => x.id !== a.uid); } // LN-205: a watcher who leaves drops out of the queue
    { const a = gone && gone.deserializeAttachment && gone.deserializeAttachment(); if (d && d.away && a && a.psolo) { const w = d.away.find((x) => x.uid === a.uid); if (w) w.off = Date.now(); d.away = d.away.filter((x) => !x.off || Date.now() - x.off < 600e3); if (!d.away.length) d.away = null; } }
    if (d && !d.S && !d.slow) { // keep the seat (and the host role) for a short while; then hand the table to someone still here
      const online = this.onlineIds(gone), now = Date.now();
      for (const x of d.lobby) if (!online.has(x.id) && !x.offAt) x.offAt = now;
      clearTimeout(this.graceT);
      this.graceT = setTimeout(() => { this.graceT = null; this.tidyLobby(); if (this.d.rdy) this.rdyTick(); this.changed(); }, LOBBY_GRACE_MS + 50);
    }
    this.changed();
  }
  inGrace(id) { const x = this.d && this.d.lobby.find((y) => y.id === id); return !!(x && x.offAt && Date.now() - x.offAt < LOBBY_GRACE_MS); }
  tidyLobby() {
    const d = this.d; if (!d || d.S || d.slow) return;
    const online = this.onlineIds();
    d.lobby = d.lobby.filter((x) => online.has(x.id) || this.inGrace(x.id));
    if (d.owner && !online.has(d.owner) && !this.inGrace(d.owner)) { const nx = d.lobby.find((x) => online.has(x.id)); if (nx) d.owner = nx.id; }
  }
  onlineIds(except) { return new Set(this.ctx.getWebSockets().filter((w) => w !== except && w !== this.goneWs && w.readyState !== 2 && w.readyState !== 3).map((w) => w.deserializeAttachment() || {}).filter((a) => !a.spec).map((a) => a.id).filter(Boolean)); }
  watchList() { return this.ctx.getWebSockets().filter((w) => w !== this.goneWs && w.readyState === 1).map((w) => w.deserializeAttachment() || {}).filter((a) => a.spec && !a.admin && !a.same && !a.psolo).map((a) => a.nm || 'Watcher').slice(0, 20); }
  // LN-144: the owner turned watching off (or went offline): their own game sends its watchers back to the menu
  async unshare(uid) {
    await this.ready;
    const d = this.d;
    if (!d || !(d.solo || d.daily) || d.owner !== 'u' + uid) return 0;
    const own = d.lobby.find((x) => x.id === d.owner);
    let n = 0;
    for (const w of this.ctx.getWebSockets()) {
      const a = w.deserializeAttachment() || {};
      if (!a.spec || a.admin || a.same) continue;
      try { w.send(JSON.stringify({ t: 'err', code: 'unshared', nm: own ? own.nm : '' })); w.close(4006, 'not shared'); } catch {}
      n++;
    }
    if (n) this.changed();
    return n;
  }
  // ---- LN-145: joining a friend's game with a token, before the host's ball 1 ends
  // The seat a joiner would take: a new one while there are fewer than 4, else the last bot that hasn't played. -1 = closed.
  joinSeat() {
    const d = this.d, S = d && d.S;
    if (!S || !d.solo || d.tour || S.phase !== 'play' || S.mi !== 0) return -1;
    const host = S.players.find((p) => p.pid === d.owner);
    if (!host || host.taken >= 1 || host.left) return -1;
    if (S.players.length < MAX_PLAYERS) return S.players.length;
    for (let i = S.players.length - 1; i >= 0; i--) { const p = S.players[i]; if (p.bot && !p.pid && !p.taken && i !== S.cur) return i; }
    return -1;
  }
  tell(id, msg) { for (const w of this.ctx.getWebSockets()) { if ((w.deserializeAttachment() || {}).id === id && w.readyState === 1) { try { w.send(JSON.stringify(msg)); } catch {} } } }
  hostName() { const S = this.d.S, h = S && S.players.find((p) => p.pid === this.d.owner); return h ? h.name : ''; }
  async askJoin(ws, att) {
    const d = this.d;
    const no = (why) => { try { ws.send(JSON.stringify({ t: 'jend', why, nm: this.hostName() })); } catch {} };
    if (!d || !d.S || !att.uid || att.same || !/^u\d+$/.test(d.owner || '')) return no('noask');
    if (this.joinSeat() < 0 || d.S.players.some((p) => p.pid === att.uid)) return no('late');
    let r = {};
    try { r = await this.acct().canWatch(+d.owner.slice(1), +att.uid.slice(1)); } catch {}
    if (!r.ok || !r.ask) return no('noask');
    if (this.joinSeat() < 0) return no('late');
    d.jq = (d.jq || []).filter((x) => x.id !== att.id);
    if (r.free) { this.seatJoiner({ id: att.id, uid: att.uid, nm: att.nm }, true); return; }
    d.jq.push({ id: att.id, uid: att.uid, nm: att.nm, at: d.jq.length ? 0 : Date.now() });
    this.changed();
  }
  answerJoin(att, m) {
    const d = this.d, x = d && d.jq && d.jq[0];
    if (!x || att.id !== d.owner || m.id !== x.id) return;
    d.jq.shift(); if (d.jq[0]) d.jq[0].at = Date.now();
    if (m.ok) this.seatJoiner(x, false);
    else { this.tell(x.id, { t: 'jend', why: 'no', nm: this.hostName() }); this.changed(); }
  }
  seatJoiner(x, free) {
    const d = this.d, i = this.joinSeat();
    const ws = this.ctx.getWebSockets().find((w) => (w.deserializeAttachment() || {}).id === x.id && w.readyState === 1);
    if (i < 0 || !ws) { this.tell(x.id, { t: 'jend', why: 'late', nm: this.hostName() }); return this.changed(); }
    let name = x.nm;
    this.withGame(() => {
      const S = G.S;
      const taken = new Set(S.players.filter((_, j) => j !== i).map((p) => p.name.toLowerCase()));
      for (let k = 2; taken.has(name.toLowerCase()); k++) name = x.nm.slice(0, 12) + ' ' + k; // the results match players by name
      if (i >= S.players.length) S.players.push({ name, color: PCOL[i], bot: false, skill: 0, lp: 0, wins: 0, hand: [], ms: 0, done: {}, ever: {}, mbLeft: 0, mbCount: 0, dsUsed: false, ebUsed: 0, ballsLeft: S.ballsN || G.BALLS, taken: 0 });
      else { const p = S.players[i]; p.name = name; p.bot = false; delete p.bold; delete p.cap; p.skill = 0; }
      S.players[i].pid = x.uid;
      G.log(`${name} added a token and joined the game`);
    });
    const a = ws.deserializeAttachment() || {};
    a.spec = false; a.id = x.uid; a.nm = name; delete a.same; delete a.ask;
    ws.serializeAttachment(a);
    try { ws.send(JSON.stringify({ t: 'seated', id: x.uid })); } catch {}
    this.toast(name + ' joined');
    // the idle clock starts now: a solo game never ran it, so a host who'd stepped away from their own game (it waits for
    // them) would otherwise be handed to a bot the moment a friend's token makes it a game of two
    d.lastAct = Date.now();
    d.sn = (d.sn || 0) + 1;
    this.changed();
  }
  // asks that can no longer be answered: ball 1 ended, the asker left, or the host let 20 seconds pass
  jqTidy() {
    const d = this.d;
    clearTimeout(this.jqT); this.jqT = null;
    if (!d || !d.jq || !d.jq.length) return;
    const open = this.joinSeat() >= 0, now = Date.now(), nm = this.hostName();
    const here = new Set(this.ctx.getWebSockets().filter((w) => w.readyState === 1 && w !== this.goneWs).map((w) => (w.deserializeAttachment() || {}).id));
    d.jq = d.jq.filter((x) => { if (!here.has(x.id)) return false; if (!open) { this.tell(x.id, { t: 'jend', why: 'late', nm }); return false; } return true; });
    if (d.jq[0] && !d.jq[0].at) d.jq[0].at = now;
    while (d.jq[0] && now - d.jq[0].at >= JOIN_WAIT_MS) { this.tell(d.jq.shift().id, { t: 'jend', why: 'no', nm }); if (d.jq[0]) d.jq[0].at = now; }
    if (d.jq[0]) this.jqT = setTimeout(() => { this.jqT = null; this.changed(); }, Math.max(50, d.jq[0].at + JOIN_WAIT_MS - now + 30));
  }
  watchers() { return this.ctx.getWebSockets().filter((w) => w !== this.goneWs && w.readyState === 1 && (w.deserializeAttachment() || {}).spec).length; }

  // ---- LN-202 / LN-204: a party keeps friends together between games
  // A solo night (Tonight, Quick Play) that ends with two or more people seated, or friends watching, becomes a party when
  // the host taps Next game: the room stays open as a ready-up lobby ("Up next"), the players keep their coin in, the host
  // keeps the machines, and watchers can take a seat. A night alone with bots ends as today.
  goMs() { const n = +this.env.GO_MS; return n > 0 ? n : GO_MS; }
  partyWatchers() { return this.ctx.getWebSockets().filter((w) => w !== this.goneWs && w.readyState === 1).map((w) => w.deserializeAttachment() || {}).filter((a) => a.spec && !a.admin && !a.same && a.uid); }
  canParty() {
    const d = this.d, S = d && d.S;
    if (!S || S.phase !== 'over' || !d.solo || d.daily || d.slow || d.pub) return false;
    return S.players.filter((p) => p.pid && !p.left).length >= 2 || this.partyWatchers().length > 0;
  }
  // seats with a coin in (people still reconnecting keep theirs for the usual 90 seconds)
  partySeats() { const d = this.d, online = this.onlineIds(); return d.lobby.filter((x) => x.ready && (online.has(x.id) || this.inGrace(x.id))); }
  toParty() {
    const d = this.d, S = d.S, online = this.onlineIds(), now = Date.now();
    const defs = S.mdefs || ONLINE_DEFS, keys = (S.order || []).map((i) => defs[i] && defKey(defs[i])).filter(Boolean).slice(0, 5);
    const uidOf = (id) => (/^u\d+$/.test(id || '') ? +id.slice(1) : null);
    // the host first, then the others in seat order: the host role passes down this list
    const solo = new Set((d.away || []).map((x) => x.uid)); // LN-207: guests playing solo keep no seat; they join from their banner
    const people = S.players.filter((p) => p.pid && !p.left && !solo.has(p.pid)).sort((a, b) => (b.pid === d.owner) - (a.pid === d.owner));
    // a phone that is here keeps its coin in; one that has dropped keeps its place, without a coin, while it reconnects
    d.lobby = people.map((p) => ({ id: p.pid, nm: p.name, uid: uidOf(p.pid), ready: online.has(p.pid), offAt: online.has(p.pid) ? 0 : now }));
    // LN-205: the Play next queue takes the free seats first, coin in, in the order they asked
    for (const x of d.nq || []) {
      if (d.lobby.length >= MAX_PLAYERS) break;
      if (d.lobby.some((y) => y.id === x.id)) continue;
      const w = this.ctx.getWebSockets().find((w) => { const a = w.deserializeAttachment() || {}; return w !== this.goneWs && w.readyState === 1 && a.spec && a.uid === x.id && !a.admin && !a.same; });
      if (!w) continue;
      const a = w.deserializeAttachment();
      d.lobby.push({ id: x.id, nm: x.nm, uid: uidOf(x.id), ready: true, offAt: 0 });
      a.spec = false; a.id = a.uid; delete a.ask; delete a.same; delete a.pty; w.serializeAttachment(a);
      try { w.send(JSON.stringify({ t: 'seated', id: a.uid, pty: 1 })); } catch {}
    }
    d.nq = null;
    const bots = S.players.filter((p) => !p.pid).length;
    d.party = { since: (d.party && d.party.since) || now, n: ((d.party && d.party.n) || 0) + 1 };
    // Same again: the last game's machines. LN-121: a slot that was random stays random, so nobody sees it before the start
    const rnd = Array.isArray(d.rnd) ? d.rnd : (d.solo && Array.isArray(d.solo.rk) ? keys.map((k) => d.solo.rk.includes(k)) : []);
    d.plu = { ks: keys.map((k, i) => (rnd[i] ? null : k)), nm: keys.length || 1 };
    d.bots = Math.max(0, Math.min(bots, MAX_PLAYERS - d.lobby.length));
    d.rdy = true; d.S = null; d.fx = null; d.ts = null; d.againReq = null; d.wait = null; d.nudged = null; d.goAt = 0; d.chgUntil = 0; d.jq = null; d.lu = null;
    if (d.lobby.some((x) => x.offAt)) { clearTimeout(this.graceT); this.graceT = setTimeout(() => { this.graceT = null; this.tidyLobby(); this.changed(); }, LOBBY_GRACE_MS + 50); }
    this.changed();
  }
  // LN-205: Play next. A friend watching (after ball 1, or any time) queues for the next game; when the host taps Next game,
  // the queue is seated first, with their coin in, so they play the next game with no other taps. Only a friend whose
  // switches let them ask to join (the same as Add a token) can queue, and only in a game that can become a party.
  playNext(att, on) {
    const d = this.d;
    if (!d || !att.uid || att.admin || att.same) return;
    if (on) {
      if (!att.ask || !d.S || !d.solo || d.daily || d.slow || d.pub || (d.S.players || []).some((p) => p.pid === att.uid && !p.left)) return;
      d.nq = (d.nq || []).filter((x) => x.id !== att.uid).concat([{ id: att.uid, nm: att.nm, at: Date.now() }]).slice(0, 8);
    } else d.nq = (d.nq || []).filter((x) => x.id !== att.uid);
    if (!d.nq.length) d.nq = null;
    this.changed();
  }
  // a watcher's Insert coin: their connection becomes a seat for the next game
  sit(ws, att) {
    const d = this.d;
    if (!d || !d.party || d.S || !att.uid || att.admin || att.same) return;
    if (this.partySeats().length >= MAX_PLAYERS) return this.changed(); // all four seats are taken
    let me = d.lobby.find((x) => x.id === att.uid);
    if (!me) { me = { id: att.uid, nm: att.nm, uid: +att.uid.slice(1) }; d.lobby.push(me); }
    me.ready = true; me.offAt = 0;
    att.spec = false; att.id = att.uid; delete att.ask; delete att.same; delete att.pty;
    ws.serializeAttachment(att);
    try { ws.send(JSON.stringify({ t: 'seated', id: att.uid, pty: 1 })); } catch {}
    this.changed();
  }
  // the host's Press start: a short countdown everyone sees (with coin return), then the game starts with whoever has a coin in
  partyStart() {
    const d = this.d;
    if (d.goAt && Date.now() < d.goAt + 2000) return; // already counting down (a countdown cut off by a restart can start again)
    const seated = this.partySeats().slice(0, MAX_PLAYERS);
    if (!seated.length || seated.length + Math.min(d.bots, MAX_PLAYERS - seated.length) < 2) return;
    d.goAt = Date.now() + this.goMs();
    clearTimeout(this.goT); this.goT = setTimeout(() => { this.goT = null; this.partyGo(); }, this.goMs() + 30);
    this.changed();
  }
  partyGo() {
    const d = this.d;
    if (!d || !d.party || d.S || !d.goAt) return;
    if (d.chgUntil && Date.now() < d.chgUntil) { clearTimeout(this.goT); this.goT = setTimeout(() => { this.goT = null; this.partyGo(); }, d.chgUntil - Date.now() + 30); return; }
    d.goAt = 0;
    const seated = this.partySeats().slice(0, MAX_PLAYERS), nb = Math.max(0, Math.min(d.bots, MAX_PLAYERS - seated.length));
    if (!seated.length || seated.length + nb < 2) return this.changed(); // people took their coins back: the host can press start again
    d.rnd = ((d.plu && d.plu.ks) || []).map((k) => !k); // LN-121: which slots were random, for Same again
    const defs = soloDefs(fillKeys(d.plu && d.plu.ks)), o = (d.solo && d.solo.o) || {};
    this.withGame(() => {
      const at = defs.length ? { mdefs: defs, machines: defs.map((_, i) => i), nm: defs.length } : { mdefs: ONLINE_DEFS };
      G.createGame(seated.map((x) => ({ name: x.nm, bot: false })).concat(G.NAMES.slice(1, 1 + nb).map((n) => ({ name: n, bot: true }))).map((x, i) => Object.assign(x, { color: PCOL[i] })), Object.assign(at, o));
      seated.forEach((x, i) => { G.S.players[i].pid = x.id; });
    }, true);
    d.rec = {}; d.lastAct = Date.now(); d.sn = (d.sn || 0) + 1; d.ballSn = d.sn; d.chgUntil = 0;
    d.ranked = nb === 0 && seated.length >= 2; // as today: two or more people and no bots
    // anyone in the party without a coin sits this game out and watches it
    const ids = new Set(seated.map((x) => x.id));
    for (const w of this.ctx.getWebSockets()) {
      const a = w.deserializeAttachment() || {};
      if (a.spec || !a.id || ids.has(a.id) || w.readyState !== 1) continue;
      a.spec = true; a.pty = 1; a.id = 's' + Math.random().toString(36).slice(2, 9);
      w.serializeAttachment(a);
      try { w.send(JSON.stringify({ t: 'unseated', id: a.id })); } catch {}
    }
    this.changed();
  }

  start(att, bots, nm, ms) {
    const d = this.d;
    if (d.S || att.id !== d.owner) return;
    if (d.party) return this.partyStart();
    const online = this.onlineIds();
    const lob = d.lobby.filter((x) => d.slow || online.has(x.id) || this.inGrace(x.id)).slice(0, MAX_PLAYERS); // a phone that is reconnecting keeps its seat
    const nb = Math.max(0, Math.min(Number.isInteger(bots) ? bots : d.bots, MAX_PLAYERS - lob.length));
    if (lob.length + nb < 2) return;
    if (d.rdy && lob.some((x) => !x.ready)) { this.rdyTick(); return; } // ready-up: not until every person has coined in
    if (d.rdy && d.chgUntil && Date.now() < d.chgUntil) return; // the lineup just changed: give people their moment to back out
    if (d.rdy && d.lu) { nm = d.lu.nm; ms = d.lu.ms; }
    const players = lob.map((x) => ({ name: x.nm, bot: false })).concat(G.NAMES.slice(1, 1 + nb).map((n) => ({ name: n, bot: true })));
    this.withGame(() => {
      // the host's picks: 1, 3 or 5 machines, chosen ones first, the rest random and never repeated
      const n = [1, 3, 5].includes(nm) ? nm : 3;
      const picked = [...new Set((Array.isArray(ms) ? ms : []).filter((i) => Number.isInteger(i) && i >= 0 && i < ONLINE_DEFS.length))].slice(0, n);
      const rest = ONLINE_DEFS.map((_, i) => i).filter((i) => !picked.includes(i)).sort(() => Math.random() - 0.5);
      const order = picked.concat(rest).slice(0, Math.min(n, ONLINE_DEFS.length));
      G.createGame(players.map((x, i) => ({ name: x.name, bot: x.bot, color: PCOL[i] })), { machines: order, nm: order.length, mdefs: ONLINE_DEFS });
      lob.forEach((x, i) => { G.S.players[i].pid = x.id; });
    }, true);
    d.rec = {}; d.lastAct = Date.now(); d.sn = (d.sn || 0) + 1; d.ballSn = d.sn;
    d.ranked = !d.slow && nb === 0 && lob.length >= 2;
    if (d.pub) this.pub(null);
    this.changed();
  }

  humans() { return this.d.S ? this.d.S.players.filter((p) => p.pid && !p.left).length : 0; }
  async autoStart(att) {
    const d = this.d;
    if (d.S || d.starting) return;
    d.starting = true;
    try {
      if (d.daily) { // one machine, no bots, the same shuffles for everyone today
        const day = dayKey(), mi = (G.seedOf('m' + day) >>> 0) % DAILY_DEFS.length;
        const uid = att.uid ? +att.uid.slice(1) : null, who = att.uid || att.id;
        let official = true;
        if (this.env.ACCOUNTS) official = (await this.acct().dailyStart(day, who, uid, att.nm, d.code)).official;
        this.withGame(() => { G.createGame([{ name: att.nm, bot: false, color: PCOL[0] }], { seed: G.seedOf('d' + day), machines: [mi], nm: 1, mdefs: DAILY_DEFS, daily: { day, official } }); G.S.players[0].pid = att.id; }, true);
        d.dayWho = who;
      } else {
        const nb = d.solo.bots, defs = soloDefs(d.solo.ms), o = d.solo.o || {};
        this.withGame(() => {
          // LN-142: a Tonight or Quick Play night brings its own machines (only those defs are kept with the game); a plain night is 3 at random
          const at = defs.length ? { mdefs: defs, machines: defs.map((_, i) => i), nm: defs.length } : { mdefs: ONLINE_DEFS };
          G.createGame([{ name: att.nm, bot: false, color: PCOL[0] }].concat(G.NAMES.slice(1, 1 + nb).map((n, i) => ({ name: n, bot: true, color: PCOL[i + 1] }))), Object.assign(at, o));
          G.S.players[0].pid = att.id;
        }, true);
      }
      d.rec = {}; d.lastAct = Date.now(); d.ranked = false;
    } finally { d.starting = false; }
    this.changed();
  }
  acct() { return this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')); }
  // Leaving for good. Against people a bot takes the seat (and a ranked game counts it); with only bots left, the table stops.
  closeLobby() {
    const d = this.d;
    d.dead = true; d.closed = true; d.lobby = [];
    for (const w of this.ctx.getWebSockets()) { try { w.send('{"t":"closed"}'); w.close(4003, 'closed'); } catch {} }
    if (d.slow && this.env.ACCOUNTS) this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')).slowSet(d.code, { phase: 'closed', hrs: d.slow.hrs }, []).catch(() => {});
    this.ctx.storage.put('d', d).catch(() => {});
    this.ctx.storage.deleteAlarm().catch(() => {});
    this.live && this.live();
  }
  // LN-207: a guest plays solo while the party waits. They leave their seat and stay in the party as "playing solo", reached
  // through a light second connection (psolo) that hears when the next game is starting. Only guests: the host starts games.
  goSolo(att) {
    const d = this.d; if (!d || !att.uid || att.id === d.owner) return;
    if (!(d.party && !d.S) && !(d.S && d.S.phase === 'over' && this.canParty())) return;
    d.away = (d.away || []).filter((x) => x.uid !== att.uid).concat([{ uid: att.uid, nm: att.nm, off: 0, at: Date.now() }]).slice(-8);
    if (d.nq) d.nq = d.nq.filter((x) => x.id !== att.uid);
    if (!d.S) { d.lobby = d.lobby.filter((x) => x.id !== att.id); if (d.rdy) this.rdyTick(); }
    this.changed();
  }
  leave(att) {
    const d = this.d;
    if (!d.S) { d.lobby = d.lobby.filter((x) => x.id !== att.id); if (d.owner === att.id) { const on = this.onlineIds(); d.owner = (d.lobby.find((x) => on.has(x.id)) || d.lobby[0] || {}).id || null; } if (d.rdy) this.rdyTick(); return this.changed(); }
    this.withGame(() => {
      const pl = G.S.players.find((x) => x.pid === att.id);
      if (!pl || pl.left) return;
      pl.left = true; pl.bot = true; pl.idle = false; pl.away = false;
      if (G.S.awayPid === pl.pid) G.S.awayPid = null;
      this.toast(pl.name + ' left the game. A bot finishes for them.');
    });
    if (!this.humans()) d.dead = true;
    this.changed();
  }

  // ---- game
  actions(att, q) {
    const d = this.d;
    if (!d.S) return;
    let changed = false;
    this.withGame(() => {
      const pl = G.S.players.find((x) => x.pid === att.id);
      for (const a of q.slice(-12)) {
        if (!a || typeof a.n !== 'number' || a.n <= (d.ak[att.id] || 0)) continue;
        d.ak[att.id] = a.n; changed = true;
        // a tap made while looking at an older table: skip it if the ball has changed since, and skip a
        // risky one (flip / drain / end ball) if anything at all has changed, so a blind repeat can't tilt you
        if (typeof a.s === 'number' && a.s < (d.ballSn || 0)) { this.late = att.id; continue; } // made before the turn or ball changed: skip it (a quick take-then-flip on your own turn is fine)
        // LN-146 flip on tap: a phone can queue up to 3 quick flips before the first answer comes back. Each one carries the
        // warnings the phone could see when it was tapped (w). If a flip before it added a warning, the queue stops there:
        // a blind flip never runs past a warning the player hasn't seen yet. Old phones send no w and flip as before.
        if (a.f === 'flip' && typeof a.w === 'number' && G.S.warn > a.w) { if (G.canFlip()) this.qstop = att.id; continue; } // a tilt or a Death Save question needs no note
        d.lastAct = Date.now();
        if (pl && !pl.left && G.applyAction(pl, String(a.f), a.x)) { pl.miss = 0; d.sn = (d.sn || 0) + 1; }
      }
    });
    if (changed) this.changed(true);
  }

  cover() { // someone hands a dropped player's ball to a bot (after 2 minutes away)
    const d = this.d;
    if (!d.S || !d.awaySince || Date.now() - d.awaySince < AWAY_MS) return;
    this.withGame(() => {
      const p = G.cur();
      if (!p || !G.S.awayPid || p.pid !== G.S.awayPid) return;
      p.bot = true; p.away = true; G.S.awayPid = null;
      this.toast(p.name + '\u2019s ball is played by a bot. They get their seat back when they reconnect.');
    });
    d.awaySince = 0;
    this.changed();
  }

  // Run engine code against this room's game. The engine keeps its state in one module-level
  // variable, and several rooms can share a server instance, so we swap ours in and out.
  withGame(fn, fresh) {
    const d = this.d;
    if (!d.S && !fresh) return;
    if (!fresh) G.setS(d.S);
    G.E.render = () => {};
    G.E.cancel = () => {};
    G.E.schedule = () => {}; // bot steps are planned in kick() from the state itself
    try { fn(); } finally {
      d.S = G.S;
      if (d.S.fx) { d.fx = Object.assign({}, d.S.fx, { n: ++d.fxN }); d.S.fx = null; }
      if (d.S.botNote) { this.toast(d.S.botNote); d.S.botNote = null; }
    }
  }
  toast(t) { this.d.ts = { n: ++this.d.tsN, t: String(t).slice(0, 200) }; }

  // Decide the next timed step (bot move, free first flip, tilt auto-end, away tracking).
  kick() {
    clearTimeout(this.timer); this.timer = null;
    const d = this.d;
    if (!d || !d.S) return;
    let next = null;
    if (d.dead) return;
    if (d.slow) return this.kickSlow();
    this.withGame(() => {
      const S = G.S;
      if (S.phase !== 'play') return;
      const p = G.cur();
      // away tracking
      const online = this.onlineIds();
      const gone = !!(p && !p.bot && p.pid && !online.has(p.pid));
      if (gone) { if (S.awayPid !== p.pid) { S.awayPid = p.pid; d.awaySince = Date.now(); } }
      else if (S.awayPid) { S.awayPid = null; d.awaySince = 0; }
      S.awaySince = d.awaySince || 0;
      if (p && !p.bot) d.skipAll = false;
      if (p && p.bot) { next = [d.skipAll ? 40 : d.solo || d.daily ? SPEED[d.speed] || 700 : 700, () => G.botStep()]; return; }
      const auto = G.pendingAuto();
      if (auto) next = [auto[0], auto[1]];
      // idle turns: only when at least two people are playing
      const key = S.mi + ':' + S.cur + ':' + (p ? p.taken : 0);
      if (d.tk !== key) { d.tk = key; d.lastAct = Date.now(); d.ballSn = d.sn = (d.sn || 0) + 1; }
      if (p && !gone && S.players.filter((x) => x.pid).length >= 2) {
        const now = Date.now(), idle = this.idleMs(), since = d.lastAct || now;
        // "your turn" ping first (a buzz on the phone, and a push if it is hidden)
        if (d.tnKey !== key + ':' + since) {
          const due = since + this.turnNudgeMs() - now;
          if (due <= 0) this.turnNudge(p, key + ':' + since);
          else if (!next || due < next[0]) next = [due, null];
        }
        const look = this.looking(p.pid); // {vis: a phone is showing the game, old: only phones that never said, hidAt}
        if (look.vis) d.idleIn = null; // present: never taken over (going hidden or dropping calls kick() again)
        else {
          // hidden: the idle limit and a while hidden; a phone from before v0.57 (never reports) keeps the plain idle limit
          const left = Math.max(since + idle, look.old ? 0 : look.hidAt + this.hideMs()) - now;
          d.idleIn = left;
          if (!next || left < next[0]) next = [Math.max(0, left), () => { const q = G.cur(); const lk = q && this.looking(q.pid); if (q && q === p && !q.bot && !lk.vis && Date.now() - (d.lastAct || 0) >= idle - 50) { q.bot = true; q.idle = true; this.toast(q.name + ' went idle, so a bot is playing for them. Tap \u201cI\u2019m back\u201d to take over.'); } }];
        }
      } else d.idleIn = null;
    });
    if (next) {
      const [ms, f] = next;
      // f null: only look again (the turn ping is due); nothing changes, so taps stay valid
      this.timer = setTimeout(() => { this.timer = null; if (!f) { this.kick(); return; } this.withGame(f); this.d.sn = (this.d.sn || 0) + 1; this.changed(); }, ms);
    }
  }

  // Something changed: plan the next step, save, and tell every phone.
  // soon: a player's own tap. Its answer goes out on the next tick instead of waiting the usual 60 ms that batches bot steps and timers.
  changed(soon) {
    this.jqTidy();
    this.record();
    this.live();
    if (this.d && this.d.slow) this.slowList();
    this.kick();
    const d = this.d; d.at = Date.now(); if (d.S) d.v = (d.v || 0) + 1; // numbered here, so the saved copy carries the number phones will see
    this.ctx.storage.put('d', d).catch((e) => console.error('room save failed', d.code, e && e.message));
    if (this.sendT && !soon) return;
    clearTimeout(this.sendT);
    this.sendT = setTimeout(() => { this.sendT = null; this.broadcast(); }, soon ? 0 : 60);
  }

  // The server records results itself; only these count for leaderboards and leagues.
  record() {
    const d = this.d;
    if (!d || !d.S || !this.env.ACCOUNTS) return;
    const S = d.S;
    if (S.phase !== 'between' && S.phase !== 'over') return;
    d.rec = d.rec || {};
    const A = this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site'));
    const uidOf = (p) => (p.pid && /^u\d+$/.test(p.pid) ? +p.pid.slice(1) : null);
    const n = S.players.length, ranked = !!d.ranked;
    const mode = d.daily ? 'daily' : S.players.filter((p) => p.pid).length > 1 ? 'online' : 'solo';
    if (d.daily) {
      if (S.phase === 'over' && !d.rec.daily && S.daily && S.daily.official) { d.rec.daily = 1; A.dailyFinish(S.daily.day, d.dayWho, d.code, S.players[0].ms).catch(() => {}); }
      if (S.phase === 'over' && !d.rec.dm) { d.rec.dm = 1; let machine = ''; this.withGame(() => { machine = boardOf(G.mach()); }); A.recordMachine({ machine, ranked: false, n: 1, mode, players: [{ uid: uidOf(S.players[0]), score: S.players[0].ms, place: 1, lp: 0 }] }).catch(() => {}); }
      return;
    }
    if (!d.rec['m' + S.mi] && S.res) {
      d.rec['m' + S.mi] = 1;
      let machine = ''; this.withGame(() => { machine = boardOf(G.mach()); });
      const players = S.players.map((p, i) => ({ p, m: S.match && S.match.mi === S.mi && S.match.p[i] })).filter((x) => !x.p.left).map(({ p, m }) => { const r = S.res.find((x) => x.name === p.name) || {}; const uid = uidOf(p); return { uid, dev: !uid && !p.bot && mode === 'solo' && d.solo ? d.solo.dev || null : null, score: p.ms, place: r.place, lp: r.g, matched: !!(m && m.hit) }; });
      A.recordMachine({ machine, ranked, n, mode, players }).catch(() => {});
    }
    if (S.phase === 'over' && !d.rec.night) {
      d.rec.night = 1;
      const players = S.players.map((p) => ({ uid: uidOf(p), left: !!p.left, lp: p.left ? 0 : p.lp, place: p.left ? n : 1 + S.players.filter((q) => !q.left && q.lp > p.lp).length, mb: p.mbTot || 0, wz: p.wzTot || 0 }));
      A.recordNight({ ranked, n, mode, players }).then((r) => {
        if (!r || !r.deltas || !d.S) return;
        this.withGame(() => { G.S.rating = {}; for (const p of G.S.players) { const u = uidOf(p); if (u && r.deltas[u] != null) G.S.rating[p.pid] = { d: r.deltas[u], r: r.ratings[u] }; } });
        this.changed();
      }).catch(() => {});
    }
  }
  // A short summary of this table for the site owner's live dashboard (at most every 3 s).
  live(force) {
    const d = this.d;
    if (!d || !this.env.ACCOUNTS) return;
    const now = Date.now();
    if (!force && now - (this.liveAt || 0) < 3000) { if (!this.liveT) this.liveT = setTimeout(() => { this.liveT = null; this.live(true); }, 3000); return; }
    this.liveAt = now;
    const online = this.onlineIds();
    let info;
    if (!d.S) info = { phase: 'lobby', pub: !!d.pub, names: d.lobby.filter((x) => online.has(x.id)).map((x) => x.nm), bots: d.bots };
    else {
      const S = d.S, c = S.players[S.cur];
      let machine = ''; this.withGame(() => { machine = G.mach().name; });
      info = { phase: S.phase, pub: !!d.pub, ranked: !!d.ranked, machine, mi: S.mi, cur: c ? c.name : '', ball: c ? Math.min(c.taken + 1, 3) : 0, warn: S.warn,
        players: S.players.map((p) => ({ n: p.name, ms: p.ms, lp: p.lp, bot: !!p.bot && !p.idle && !p.away, idle: !!p.idle, away: !!p.away, on: !p.pid || online.has(p.pid) })) };
    }
    info.watchers = this.watchers(); info.people = online.size;
    if (!online.size && !info.watchers) info = null; // nobody at the table: drop it from the live list
    const sig = JSON.stringify(info);
    if (sig === this.liveSig) return;
    this.liveSig = sig;
    this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')).liveGame(d.code, info).catch(() => {});
  }
  pub(info) {
    if (!this.env.ACCOUNTS) return;
    const sig = JSON.stringify(info);
    if (sig === this.pubSig) return;
    this.pubSig = sig;
    this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')).pubSet(this.d.code, info).catch(() => {});
  }

  // ---- idle turns in live games (see IDLE_MS). The test server shortens them with IDLE_MS / TURN_NUDGE_MS / HIDE_MS.
  idleMs() { const n = +this.env.IDLE_MS; return n > 0 ? n : IDLE_MS; }
  turnNudgeMs() { const n = +this.env.TURN_NUDGE_MS; return n > 0 ? n : +this.env.IDLE_MS > 0 ? Math.round(+this.env.IDLE_MS * 0.3) : TURN_NUDGE_MS; }
  hideMs() { const n = +this.env.HIDE_MS; return n > 0 ? n : +this.env.IDLE_MS > 0 ? Math.round(+this.env.IDLE_MS * 0.3) : HIDE_MS; }
  // Is this player looking at the game? vis: some open phone of theirs shows it. old: their phones never reported (before v0.57).
  looking(pid) {
    const a = this.ctx.getWebSockets().filter((w) => w !== this.goneWs && w.readyState === 1).map((w) => w.deserializeAttachment() || {}).filter((x) => x.id === pid && !x.spec);
    const vis = a.some((x) => x.vh === 0), old = a.length > 0 && a.every((x) => x.vh == null);
    return { vis, old, hidAt: a.reduce((m, x) => (x.vh === 1 ? Math.max(m, x.hidAt || 0) : m), 0) };
  }
  turnNudge(p, k) {
    const d = this.d; d.tnKey = k; d.tn = { pid: p.pid, n: (d.tn ? d.tn.n : 0) + 1 };
    const lk = this.looking(p.pid), uid = /^u\d+$/.test(p.pid) ? +p.pid.slice(1) : null;
    if (!lk.vis && uid && this.env.ACCOUNTS) this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')).notify(uid, { title: 'Your turn in League Night', body: 'The table is waiting on you.', url: '/league-night/?join=' + d.code, tag: 'turn-' + d.code }, 'slow').catch(() => {});
    if (!this.sendT) this.sendT = setTimeout(() => { this.sendT = null; this.broadcast(); }, 60);
  }

  // ---- ready-up: coins in, coins out, and a nudge for the last one
  nudgeMs() { const n = +this.env.NUDGE_MS; return n > 0 ? n : NUDGE_MS; }
  chgMs() { const n = +this.env.CHG_MS; return n > 0 ? n : 4000; }
  popCoins() { // Sam: coins stay in when the host changes the lineup; everyone gets a few seconds to press coin return, and start waits for that
    const d = this.d; if (!d.lobby.some((x) => x.ready)) return;
    d.popN = (d.popN || 0) + 1; d.chgUntil = Date.now() + this.chgMs();
    clearTimeout(this.chgT); this.chgT = setTimeout(() => { this.chgT = null; this.changed(); }, this.chgMs() + 50);
    this.rdyTick();
  }
  rdyTick() {
    const d = this.d; if (!d || !d.rdy || d.S) return;
    if (d.party) { d.wait = null; d.nudged = null; clearTimeout(this.nudgeT); return; } // in a party, no coin means sitting the next game out: nobody is waiting on them
    const online = this.onlineIds();
    const seats = d.lobby.filter((x) => d.slow || online.has(x.id) || this.inGrace(x.id));
    const out = seats.filter((x) => !x.ready);
    if (seats.length >= 2 && out.length === 1) {
      if (!d.wait || d.wait.id !== out[0].id) { d.wait = { id: out[0].id, since: Date.now() }; d.nudged = null; }
      const due = d.wait.since + this.nudgeMs();
      clearTimeout(this.nudgeT); this.nudgeT = setTimeout(() => this.rdyNudge(), Math.max(0, due - Date.now()) + 20);
      this.ctx.storage.setAlarm(due + 50).catch(() => {});
    } else { d.wait = null; d.nudged = null; clearTimeout(this.nudgeT); }
  }
  rdyNudge() {
    const d = this.d; if (!d || !d.rdy || d.S || !d.wait || d.nudged === d.wait.id) return;
    if (Date.now() < d.wait.since + this.nudgeMs()) return;
    d.nudged = d.wait.id;
    // a push only if they aren't looking at the game: phone gone (reconnecting, or a take-your-time lobby) or the tab is hidden
    const ws = this.ctx.getWebSockets().find((w) => { const a = w.deserializeAttachment() || {}; return a.id === d.nudged && w.readyState === 1; });
    const looking = ws && !(ws.deserializeAttachment() || {}).hidden;
    const uid = /^u\d+$/.test(d.nudged) ? +d.nudged.slice(1) : null;
    if (!looking && uid && this.env.ACCOUNTS) {
      const host = d.lobby.find((x) => x.id === d.owner);
      this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')).notify(uid, { title: 'They\u2019re waiting on you', body: `Everyone else has coined in at ${host ? host.nm + '\u2019s' : 'the'} table. Tap to insert your coin.`, url: '/league-night/?join=' + d.code, tag: 'rdy-' + d.code }, 'slow').catch(() => {});
      d.pushed = (d.pushed || 0) + 1;
    }
    this.changed();
  }

  presence() {
    const d = this.d;
    const owner = d.lobby.find((x) => x.id === d.owner);
    const base = { ln: 1, r: 'h', srv: 1, nm: owner ? owner.nm : 'Host', own: d.owner, code: d.code, ak: Object.assign({}, d.ak) };
    base.wl = this.watchList(); // LN-144: everyone at the table sees who's watching
    // LN-145: the front ask in the join queue (the host's prompt), who's waiting, and whether joining is still open
    base.jq = d.jq && d.jq[0] ? { id: d.jq[0].id, nm: d.jq[0].nm, in: Math.max(0, d.jq[0].at + JOIN_WAIT_MS - Date.now()), n: d.jq.length } : null;
    base.jids = d.jq && d.jq.length ? d.jq.map((x) => x.id) : null;
    { const i = this.joinSeat(), P = d.S && d.S.players; base.jo = i >= 0 ? 1 : 0; base.js = i >= 0 && P ? { take: i < P.length ? P[i].name : null, after: (P[i - 1] || P[P.length - 1]).name, n: i + 1 } : null; }
    base.pub = !!d.pub; base.solo = !!((d.solo && !(d.party && !d.S)) || d.daily);
    // LN-202: pty = this lobby is a party's Up next; pok = this game will become a party when the host taps Next game
    base.pty = d.party && !d.S ? { n: d.party.n, plu: d.plu || null, go: d.goAt ? Math.max(0, d.goAt - Date.now()) : 0 } : null;
    base.pok = d.S && d.S.phase === 'over' && this.canParty() ? 1 : 0;
    base.pg = d.party ? 1 : 0; // LN-206: this table is a party (its games too), so friends see "in Sam's party"
    base.nq = d.S && d.nq && d.nq.length ? d.nq.map((x) => ({ id: x.id, nm: x.nm })) : null; // LN-205: who's up next
    { const on = new Set(this.ctx.getWebSockets().filter((w) => w !== this.goneWs && w.readyState === 1).map((w) => w.deserializeAttachment() || {}).filter((a) => a.psolo).map((a) => a.uid)); base.ps = d.away ? d.away.filter((x) => on.has(x.uid)).map((x) => x.nm) : null; if (base.ps && !base.ps.length) base.ps = null; } // LN-207: playing solo while they wait
    base.slow = d.slow ? { hrs: d.slow.hrs, due: d.due || null } : null; base.speed = d.speed; base.skip = !!d.skipAll;
    if (!d.S) {
      const online = this.onlineIds();
      const lob = d.lobby.filter((x) => d.slow || online.has(x.id)).map((x) => ({ id: x.id, nm: x.nm, off: !online.has(x.id) }));
      if (d.pub) this.pub(lob.length ? { host: (owner || lob[0]).nm, names: lob.map((x) => x.nm), humans: lob.length, bots: d.bots } : null);
      if (d.rdy) { // ready-up lobbies: coin status per seat, the host's lineup, and who the table is waiting on
        const rd = new Map(d.lobby.map((x) => [x.id, !!x.ready]));
        lob.forEach((x) => { x.rd = rd.get(x.id) ? 1 : 0; });
        base.rdy = 1; base.lu = d.lu || { nm: 3, ms: [] }; base.pop = d.popN || 0; base.chg = d.chgUntil ? Math.max(0, d.chgUntil - Date.now()) : 0;
        base.wait = d.wait ? { id: d.wait.id, in: Math.max(0, d.wait.since + this.nudgeMs() - Date.now()) } : null;
        base.nudge = d.nudged || null;
      }
      return Object.assign(base, { lob, bots: d.bots, st: null });
    }
    return Object.assign(base, { lob: null, st: null, v: d.v, sn: d.sn || 0, againReq: d.againReq || null, fx: d.fx, ts: d.ts, ranked: !!d.ranked, tn: d.tn || null, idleIn: d.idleIn == null ? null : Math.max(0, d.idleIn - (Date.now() - d.at)) });
  }

  // What one phone may see: its own hand, everyone's hand size, and the deck size (not its order).
  viewFor(id, all, spec) {
    const S = this.d.S;
    const v = Object.assign({}, S, { deck: [], deckN: S.deck.length, rs: undefined, mseed: undefined });
    // LN-144: a watcher sees a player's hand once that player's ball 1 is over, so a watcher who could still join never saw it
    v.players = S.players.map((p) => (p.pid === id || all || spec && (S.mi > 0 || p.taken >= 1) ? p : Object.assign({}, p, { hand: [], handN: p.hand.length })));
    const c = S.players[S.cur];
    if (!c || c.pid !== id) { v.handIn = null; v.lzAsk = S.lzAsk ? { w: S.lzAsk.w } : S.lzAsk; }
    return G.packS(v);
  }

  broadcast() {
    const pr = this.presence();
    setTimeout(() => { this.late = null; this.qstop = null; }, 0);
    for (const ws of this.ctx.getWebSockets()) {
      try {
        const a = ws.deserializeAttachment() || {};
        if (pr.v && this.d.S) pr.st = this.viewFor(a.id, a.admin, a.spec);
        pr.me = a.spec ? null : a.id || null; // the server's word on which seat is this phone's (signed in: the account)
        pr.late = this.late && this.late === a.id ? 1 : 0;
        pr.qs = this.qstop && this.qstop === a.id ? 1 : 0; // LN-146: queued flips were held back after a warning
        ws.send(JSON.stringify({ t: 'host', p: pr }));
      } catch {}
    }
  }

  // ---- take-your-time games: each person gets hours for a turn, a push when it's theirs,
  // a reminder with an hour left, and a bot plays the ball if time runs out.
  hr() { return +this.env.SLOW_HOUR_MS || 3600e3; } // an hour (tests shrink it)
  kickSlow() {
    const d = this.d, now = Date.now();
    let next = null, notify = null, overFor = null;
    this.withGame(() => {
      const S = G.S;
      if (S.phase === 'between') { next = [this.onlineIds().size ? 2500 : 0, () => G.startMachine()]; return; }
      if (S.phase === 'over' && !d.overSent) { d.overSent = true; overFor = S.players.filter((x) => !x.left && x.pid); }
      if (S.phase !== 'play') { d.due = null; return; }
      const p = G.cur();
      if (!p) return;
      if (p.bot) {
        // nobody watching: play bot balls straight through; otherwise at a watchable pace
        if (!this.onlineIds().size) { let g = 0; while (G.S.phase === 'play' && G.cur() && G.cur().bot && g++ < 2000) G.botStep(); next = [0, () => {}]; }
        else next = [700, () => G.botStep()];
        return;
      }
      const auto = G.pendingAuto();
      if (auto) next = [auto[0], auto[1]];
      const key = S.mi + ':' + S.cur + ':' + p.taken;
      if (d.tk !== key) { d.tk = key; d.due = now + d.slow.hrs * this.hr(); d.reminded = false; notify = p; d.ballSn = d.sn = (d.sn || 0) + 1; }
    });
    if (notify && !this.onlineIds().has(notify.pid)) this.slowPush(notify, 'turn');
    if (overFor && this.env.ACCOUNTS) {
      const top = [...d.S.players].sort((a, b) => b.lp - a.lp)[0];
      for (const p of overFor) { const uid = /^u\d+$/.test(p.pid) ? +p.pid.slice(1) : null; if (uid && !this.onlineIds().has(p.pid)) this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')).notify(uid, { title: 'League Night game over', body: (top === p ? 'You won the night!' : top.name + ' won the night.') + ' Tap to see the final standings.', url: '/league-night/?join=' + d.code, tag: 'slow-' + d.code }, 'slow').catch(() => {}); }
    }
    if (d.due) this.ctx.storage.setAlarm(!d.reminded && d.slow.hrs > 1 ? d.due - this.hr() : d.due).catch(() => {});
    if (next) {
      const [ms, f] = next;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => { this.timer = null; this.withGame(f); this.changed(); }, ms);
    }
  }
  slowPush(p, kind) {
    const uid = p && p.pid && /^u\d+$/.test(p.pid) ? +p.pid.slice(1) : null;
    if (!uid || !this.env.ACCOUNTS) return;
    const S = this.d.S, left = Math.max(0, Math.round((this.d.due - Date.now()) / this.hr()));
    let machine = ''; this.withGame(() => { machine = G.mach().name; });
    const body = kind === 'remind' ? `About an hour left to play your ball on ${machine}.` : `Ball ${Math.min(p.taken + 1, 3)} on ${machine} \u00b7 ${left}h to play`;
    const msg = { title: kind === 'remind' ? 'Your turn is almost up' : 'Your turn in League Night', body, url: '/league-night/?join=' + this.d.code, tag: 'slow-' + this.d.code };
    this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')).notify(uid, msg, 'slow').catch(() => {});
  }
  slowList() {
    const d = this.d;
    const uidOf = (id) => (id && /^u\d+$/.test(id) ? +id.slice(1) : null);
    let info;
    if (!d.S) info = { phase: 'lobby', hrs: d.slow.hrs, owner: uidOf(d.owner), names: d.lobby.map((x) => x.nm) };
    else {
      let machine = ''; this.withGame(() => { machine = G.mach().name; });
      const S = d.S, c = S.players[S.cur];
      info = { phase: S.phase, hrs: d.slow.hrs, machine, mi: S.mi, nm: S.nm, due: d.due || null, cur: c ? c.name : '', curUid: c && !c.bot ? uidOf(c.pid) : null, ball: c ? Math.min(c.taken + 1, 3) : 0,
        players: S.players.map((p) => ({ n: p.name, ms: p.ms, lp: p.lp, bot: !!p.bot && !p.away, away: !!p.away, uid: uidOf(p.pid), left: !!p.left })) };
    }
    const uids = d.S ? d.S.players.filter((p) => !p.left).map((p) => uidOf(p.pid)).filter(Boolean) : d.lobby.map((x) => x.uid).filter(Boolean);
    const sig = JSON.stringify([info, uids]);
    if (sig === this.slowSig) return;
    this.slowSig = sig;
    this.env.ACCOUNTS && this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')).slowSet(d.code, info, uids).catch(() => {});
  }
  async alarm() {
    await this.ready;
    const d = this.d;
    if (d && d.rdy && !d.S && d.wait) { this.rdyNudge(); return; }
    if (!d || !d.slow || !d.S || !d.due || d.S.phase !== 'play') return;
    const now = Date.now();
    if (now < d.due - 1000) { // the one-hour reminder
      if (!d.reminded) { d.reminded = true; let p = null; this.withGame(() => { p = G.cur(); }); if (p && !p.bot && !this.onlineIds().has(p.pid)) this.slowPush(p, 'remind'); }
      this.ctx.storage.setAlarm(d.due).catch(() => {});
      this.ctx.storage.put('d', d).catch(() => {});
      return;
    }
    // time's up: a bot plays this ball. Two missed turns in a row and the bot keeps the seat until they come back.
    this.withGame(() => {
      const p = G.cur();
      if (!p || p.bot) return;
      p.miss = (p.miss || 0) + 1;
      p.bot = true;
      let g = 0; while (G.S.phase === 'play' && G.cur() === p && g++ < 2000) G.botStep();
      if (p.miss >= 2) { p.away = true; this.toast(p.name + ' missed two turns, so a bot is playing for them until they\u2019re back.'); }
      else { p.bot = false; this.toast(p.name + '\u2019s time ran out, so a bot played that ball.'); }
    });
    this.changed();
  }
}

const PCOL = ['#7cc4c8', '#e7b84a', '#b9a3ff', '#f0847a'];
