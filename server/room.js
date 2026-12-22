// One game room. State lives in memory while the room is active and is saved to the
// Durable Object's storage after every change, so a restart picks up where it left off.
import { DurableObject } from 'cloudflare:workers';
import * as G from '../src/engine/game.ts';
import { safeName } from './names.js';

const MAX_PLAYERS = 4;
const AWAY_MS = 120000;
const IDLE_MS = 60000;
const SPEED = { normal: 700, fast: 260, instant: 60 }; // bot step delay for solo games
const dayKey = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Halifax', year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);            // with 2+ people at the table, a bot takes over an idle turn after this          // a dropped player's ball can be handed to a bot after this
const IDLE_CLOSE_MS = 6 * 3600e3; // forget finished/abandoned rooms after 6 hours
const clean = (s) => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 14);

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.d = null;          // saved room data: {code, owner, lobby:[{id,nm}], bots, S, ak:{}, v, fx, ts, fxN, tsN, awaySince}
    this.timer = null;      // pending bot / auto step
    this.sendT = null;
    this.ready = ctx.blockConcurrencyWhile(async () => { this.d = (await ctx.storage.get('d')) || null; });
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
      if (p.spec && !att.id) { // a spectator: sees the table, never plays
        const admins = String(this.env.ADMIN_USER_IDS || '1').split(',').map((x) => 'u' + x.trim());
        att.id = 's' + Math.random().toString(36).slice(2, 9); att.spec = true; att.admin = !!att.uid && admins.includes(att.uid); att.nm = 'Watcher';
        ws.serializeAttachment(att);
        this.changed();
        return;
      }
      if (att.spec) return;
      // account ids (u123) only for the signed-in player they belong to
      if (typeof p.id === 'string' && /^u\d+$/.test(p.id) && p.id !== att.uid) return;
      if (typeof p.id === 'string' && p.id.length <= 40 && !att.id) {
        if (p.own) { // someone is creating a new game with this code
          const d = this.d, online = this.onlineIds();
          const stale = !d.S || d.S.phase === 'over' || Date.now() - d.at > IDLE_CLOSE_MS;
          const ownerHere = d.owner && d.owner !== p.id && online.has(d.owner);
          if (!stale || ownerHere) { ws.send(JSON.stringify({ t: 'err', code: 'code_taken' })); ws.close(4000, 'code taken'); return; }
          this.d = { code: d.code, owner: p.id, lobby: [], bots: 0, S: null, ak: {}, v: d.v, fx: null, ts: null, fxN: d.fxN, tsN: d.tsN, awaySince: 0, at: Date.now(), pub: !!p.pub && !p.solo && !p.daily,
            solo: p.solo && typeof p.solo === 'object' ? { bots: Math.max(1, Math.min(3, p.solo.bots | 0)) } : null, daily: !!p.daily, speed: SPEED[p.speed] ? p.speed : 'normal' };
        } else if (!this.d.S && !(this.d.owner && (this.d.owner === p.id || this.onlineIds().has(this.d.owner)))) {
          ws.send(JSON.stringify({ t: 'err', code: 'no_host' })); ws.close(4001, 'no game'); return;
        }
        att.id = p.id; att.nm = safeName(clean(p.nm) || 'Player'); ws.serializeAttachment(att);
        this.joined(att);
        if (!this.d.S && this.d.owner === att.id && (this.d.solo || this.d.daily)) this.autoStart(att); // solo and daily games start right away
      }
      if (att.id && Array.isArray(p.q)) this.actions(att, p.q);
      return;
    }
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
    if (m.t === 'leave') return this.leave(att);
    if (m.t === 'start') return this.start(att, m.bots);
    if (m.t === 'cover') return this.cover();
    if (m.t === 'next' && this.d.S && this.d.S.phase === 'between') { this.withGame(() => G.startMachine()); return this.changed(); }
    if (m.t === 'again' && this.d.S && this.d.S.phase === 'over') { this.d.S = null; this.d.fx = null; this.d.ts = null; return this.changed(); }
    if (m.t === 'bots' && att.id === this.d.owner && !this.d.S) { this.d.bots = Math.max(0, Math.min(3, m.n | 0)); this.changed(); }
  }

  async webSocketClose(ws) { this.left(ws); }
  async webSocketError(ws) { this.left(ws); }

  // ---- lobby
  joined(att) {
    const d = this.d;
    if (!d.S) {
      const online = this.onlineIds();
      d.lobby = d.lobby.filter((x) => online.has(x.id) || x.id === att.id);
      if (!d.owner || !online.has(d.owner)) d.owner = att.id;
      if (!d.lobby.some((x) => x.id === att.id) && d.lobby.length < MAX_PLAYERS) d.lobby.push({ id: att.id, nm: att.nm, uid: att.uid ? +att.uid.slice(1) : null });
      if (d.pub && d.lobby.length >= MAX_PLAYERS) { this.start({ id: d.owner }, 0); return; }
    } else {
      this.withGame(() => {
        let pl = G.S.players.find((x) => x.pid === att.id);
        if (!pl) { // rejoin by name from a new phone
          const online = this.onlineIds();
          pl = G.S.players.find((x) => x.pid && !online.has(x.pid) && x.name.toLowerCase() === att.nm.toLowerCase());
          if (pl) { pl.pid = att.id; this.toast(pl.name + ' rejoined'); }
        }
        if (pl && pl.left) pl = null; // left for good
        if (pl && (pl.away || pl.idle)) { pl.away = false; pl.idle = false; pl.bot = false; this.toast(pl.name + ' is back'); }
      });
    }
    this.changed();
  }
  left(gone) {
    this.goneWs = gone;
    const d = this.d;
    if (d && !d.S) { // hand the table to someone still here
      const online = this.onlineIds(gone);
      d.lobby = d.lobby.filter((x) => online.has(x.id));
      if (d.owner && !online.has(d.owner) && d.lobby.length) d.owner = d.lobby[0].id;
    }
    this.changed();
  }
  onlineIds(except) { return new Set(this.ctx.getWebSockets().filter((w) => w !== except && w !== this.goneWs && w.readyState !== 2 && w.readyState !== 3).map((w) => w.deserializeAttachment() || {}).filter((a) => !a.spec).map((a) => a.id).filter(Boolean)); }
  watchers() { return this.ctx.getWebSockets().filter((w) => w !== this.goneWs && w.readyState === 1 && (w.deserializeAttachment() || {}).spec).length; }

  start(att, bots) {
    const d = this.d;
    if (d.S || att.id !== d.owner) return;
    const online = this.onlineIds();
    const lob = d.lobby.filter((x) => online.has(x.id)).slice(0, MAX_PLAYERS);
    const nb = Math.max(0, Math.min(Number.isInteger(bots) ? bots : d.bots, MAX_PLAYERS - lob.length));
    if (lob.length + nb < 2) return;
    const players = lob.map((x) => ({ name: x.nm, bot: false })).concat(G.NAMES.slice(1, 1 + nb).map((n) => ({ name: n, bot: true })));
    this.withGame(() => {
      G.createGame(players.map((x, i) => ({ name: x.name, bot: x.bot, color: PCOL[i] })), {});
      lob.forEach((x, i) => { G.S.players[i].pid = x.id; });
    }, true);
    d.ak = {}; d.rec = {}; d.lastAct = Date.now();
    d.ranked = nb === 0 && lob.length >= 2;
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
        const day = dayKey(), mi = (G.seedOf('m' + day) >>> 0) % G.M.length;
        const uid = att.uid ? +att.uid.slice(1) : null, who = att.uid || att.id;
        let official = true;
        if (this.env.ACCOUNTS) official = (await this.acct().dailyStart(day, who, uid, att.nm, d.code)).official;
        this.withGame(() => { G.createGame([{ name: att.nm, bot: false, color: PCOL[0] }], { seed: G.seedOf('d' + day), machines: [mi], nm: 1, daily: { day, official } }); G.S.players[0].pid = att.id; }, true);
        d.dayWho = who;
      } else {
        const nb = d.solo.bots;
        this.withGame(() => {
          G.createGame([{ name: att.nm, bot: false, color: PCOL[0] }].concat(G.NAMES.slice(1, 1 + nb).map((n, i) => ({ name: n, bot: true, color: PCOL[i + 1] }))), {});
          G.S.players[0].pid = att.id;
        }, true);
      }
      d.ak = {}; d.rec = {}; d.lastAct = Date.now(); d.ranked = false;
    } finally { d.starting = false; }
    this.changed();
  }
  acct() { return this.env.ACCOUNTS.get(this.env.ACCOUNTS.idFromName('site')); }
  // Leaving for good. Against people a bot takes the seat (and a ranked game counts it); with only bots left, the table stops.
  leave(att) {
    const d = this.d;
    if (!d.S) { d.lobby = d.lobby.filter((x) => x.id !== att.id); if (d.owner === att.id) d.owner = (d.lobby[0] || {}).id || null; return this.changed(); }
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
        d.ak[att.id] = a.n; changed = true; d.lastAct = Date.now();
        if (pl && !pl.left) G.applyAction(pl, String(a.f), a.x);
      }
    });
    if (changed) this.changed();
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
      if (d.tk !== key) { d.tk = key; d.lastAct = Date.now(); }
      if (p && !gone && S.players.filter((x) => x.pid).length >= 2) {
        const left = (d.lastAct || Date.now()) + (+this.env.IDLE_MS || IDLE_MS) - Date.now();
        d.idleIn = left;
        if (!next || left < next[0]) next = [Math.max(0, left), () => { const q = G.cur(); if (q && q === p && !q.bot) { q.bot = true; q.idle = true; this.toast(q.name + ' went idle, so a bot is playing for them. Tap \u201cI\u2019m back\u201d to take over.'); } }];
      } else d.idleIn = null;
    });
    if (next) {
      const [ms, f] = next;
      this.timer = setTimeout(() => { this.timer = null; this.withGame(f); this.changed(); }, ms);
    }
  }

  // Something changed: plan the next step, save, and tell every phone.
  changed() {
    this.record();
    this.live();
    this.kick();
    const d = this.d; d.at = Date.now();
    this.ctx.storage.put('d', d).catch(() => {});
    if (this.sendT) return;
    this.sendT = setTimeout(() => { this.sendT = null; this.broadcast(); }, 60);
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
      if (S.phase === 'over' && !d.rec.dm) { d.rec.dm = 1; let machine = ''; this.withGame(() => { machine = G.mach().name; }); A.recordMachine({ machine, ranked: false, n: 1, mode, players: [{ uid: uidOf(S.players[0]), score: S.players[0].ms, place: 1, lp: 0 }] }).catch(() => {}); }
      return;
    }
    if (!d.rec['m' + S.mi] && S.res) {
      d.rec['m' + S.mi] = 1;
      let machine = ''; this.withGame(() => { machine = G.mach().name; });
      const players = S.players.filter((p) => !p.left).map((p) => { const r = S.res.find((x) => x.name === p.name) || {}; return { uid: uidOf(p), score: p.ms, place: r.place, lp: r.g }; });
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

  presence() {
    const d = this.d;
    const owner = d.lobby.find((x) => x.id === d.owner);
    const base = { ln: 1, r: 'h', srv: 1, nm: owner ? owner.nm : 'Host', own: d.owner, code: d.code, ak: Object.assign({}, d.ak) };
    base.pub = !!d.pub; base.solo = !!(d.solo || d.daily); base.speed = d.speed; base.skip = !!d.skipAll;
    if (!d.S) {
      const online = this.onlineIds();
      const lob = d.lobby.filter((x) => online.has(x.id)).map((x) => ({ id: x.id, nm: x.nm }));
      if (d.pub) this.pub(lob.length ? { host: (owner || lob[0]).nm, names: lob.map((x) => x.nm), humans: lob.length, bots: d.bots } : null);
      return Object.assign(base, { lob, bots: d.bots, st: null });
    }
    return Object.assign(base, { lob: null, st: null, v: ++d.v, fx: d.fx, ts: d.ts, ranked: !!d.ranked, idleIn: d.idleIn == null ? null : Math.max(0, d.idleIn - (Date.now() - d.at)) });
  }

  // What one phone may see: its own hand, everyone's hand size, and the deck size (not its order).
  viewFor(id, all) {
    const S = this.d.S;
    const v = Object.assign({}, S, { deck: [], deckN: S.deck.length, rs: undefined });
    v.players = S.players.map((p) => (p.pid === id || all ? p : Object.assign({}, p, { hand: [], handN: p.hand.length })));
    const c = S.players[S.cur];
    if (!c || c.pid !== id) { v.handIn = null; v.lzAsk = S.lzAsk ? { w: S.lzAsk.w } : S.lzAsk; }
    return G.packS(v);
  }

  broadcast() {
    const pr = this.presence();
    for (const ws of this.ctx.getWebSockets()) {
      try {
        const a = ws.deserializeAttachment() || {};
        if (pr.v && this.d.S) pr.st = this.viewFor(a.id, a.admin);
        ws.send(JSON.stringify({ t: 'host', p: pr }));
      } catch {}
    }
  }

  async alarm() {}
}

const PCOL = ['#7cc4c8', '#e7b84a', '#b9a3ff', '#f0847a'];
