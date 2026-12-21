// One game room. State lives in memory while the room is active and is saved to the
// Durable Object's storage after every change, so a restart picks up where it left off.
import { DurableObject } from 'cloudflare:workers';
import * as G from '../src/engine/game.ts';

const MAX_PLAYERS = 4;
const AWAY_MS = 120000;          // a dropped player's ball can be handed to a bot after this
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
      // account ids (u123) only for the signed-in player they belong to
      if (typeof p.id === 'string' && /^u\d+$/.test(p.id) && p.id !== att.uid) return;
      if (typeof p.id === 'string' && p.id.length <= 40 && !att.id) {
        if (p.own) { // someone is creating a new game with this code
          const d = this.d, online = this.onlineIds();
          const stale = !d.S || d.S.phase === 'over' || Date.now() - d.at > IDLE_CLOSE_MS;
          const ownerHere = d.owner && d.owner !== p.id && online.has(d.owner);
          if (!stale || ownerHere) { ws.send(JSON.stringify({ t: 'err', code: 'code_taken' })); ws.close(4000, 'code taken'); return; }
          this.d = { code: d.code, owner: p.id, lobby: [], bots: 0, S: null, ak: {}, v: d.v, fx: null, ts: null, fxN: d.fxN, tsN: d.tsN, awaySince: 0, at: Date.now() };
        } else if (!this.d.S && !(this.d.owner && (this.d.owner === p.id || this.onlineIds().has(this.d.owner)))) {
          ws.send(JSON.stringify({ t: 'err', code: 'no_host' })); ws.close(4001, 'no game'); return;
        }
        att.id = p.id; att.nm = clean(p.nm) || 'Player'; ws.serializeAttachment(att);
        this.joined(att);
      }
      if (att.id && Array.isArray(p.q)) this.actions(att, p.q);
      return;
    }
    if (!att.id) return;
    if (m.t === 'start') return this.start(att, m.bots);
    if (m.t === 'cover') return this.cover();
    if (m.t === 'next' && this.d.S && this.d.S.phase === 'between') { this.withGame(() => G.startMachine()); return this.changed(); }
    if (m.t === 'again' && this.d.S && this.d.S.phase === 'over') { this.d.S = null; this.d.fx = null; this.d.ts = null; return this.changed(); }
    if (m.t === 'bots' && att.id === this.d.owner && !this.d.S) { this.d.bots = Math.max(0, Math.min(3, m.n | 0)); this.changed(); }
  }

  async webSocketClose(ws) { this.left(); }
  async webSocketError(ws) { this.left(); }

  // ---- lobby
  joined(att) {
    const d = this.d;
    if (!d.S) {
      if (!d.owner) d.owner = att.id;
      if (!d.lobby.some((x) => x.id === att.id) && d.lobby.length < MAX_PLAYERS) d.lobby.push({ id: att.id, nm: att.nm });
    } else {
      this.withGame(() => {
        let pl = G.S.players.find((x) => x.pid === att.id);
        if (!pl) { // rejoin by name from a new phone
          const online = this.onlineIds();
          pl = G.S.players.find((x) => x.pid && !online.has(x.pid) && x.name.toLowerCase() === att.nm.toLowerCase());
          if (pl) { pl.pid = att.id; this.toast(pl.name + ' rejoined'); }
        }
        if (pl && pl.away) { pl.away = false; pl.bot = false; this.toast(pl.name + ' is back'); }
      });
    }
    this.changed();
  }
  left() { this.changed(); }
  onlineIds() { return new Set(this.ctx.getWebSockets().map((w) => (w.deserializeAttachment() || {}).id).filter(Boolean)); }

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
    d.ak = {};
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
        if (pl) G.applyAction(pl, String(a.f), a.x);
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
      if (p && p.bot) { next = [700, () => G.botStep()]; return; }
      const auto = G.pendingAuto();
      if (auto) next = [auto[0], auto[1]];
    });
    if (next) {
      const [ms, f] = next;
      this.timer = setTimeout(() => { this.timer = null; this.withGame(f); this.changed(); }, ms);
    }
  }

  // Something changed: plan the next step, save, and tell every phone.
  changed() {
    this.kick();
    const d = this.d; d.at = Date.now();
    this.ctx.storage.put('d', d).catch(() => {});
    if (this.sendT) return;
    this.sendT = setTimeout(() => { this.sendT = null; this.broadcast(); }, 60);
  }

  presence() {
    const d = this.d;
    const owner = d.lobby.find((x) => x.id === d.owner);
    const base = { ln: 1, r: 'h', srv: 1, nm: owner ? owner.nm : 'Host', own: d.owner, code: d.code, ak: Object.assign({}, d.ak) };
    if (!d.S) {
      const online = this.onlineIds();
      return Object.assign(base, { lob: d.lobby.filter((x) => online.has(x.id)), bots: d.bots, st: null });
    }
    return Object.assign(base, { lob: null, st: null, v: ++d.v, fx: d.fx, ts: d.ts });
  }

  // What one phone may see: its own hand, everyone's hand size, and the deck size (not its order).
  viewFor(id) {
    const S = this.d.S;
    const v = Object.assign({}, S, { deck: [], deckN: S.deck.length });
    v.players = S.players.map((p) => (p.pid === id ? p : Object.assign({}, p, { hand: [], handN: p.hand.length })));
    const c = S.players[S.cur];
    if (!c || c.pid !== id) { v.handIn = null; v.lzAsk = S.lzAsk ? { w: S.lzAsk.w } : S.lzAsk; }
    return G.packS(v);
  }

  broadcast() {
    const pr = this.presence();
    for (const ws of this.ctx.getWebSockets()) {
      try {
        const a = ws.deserializeAttachment() || {};
        if (pr.v && this.d.S) pr.st = this.viewFor(a.id);
        ws.send(JSON.stringify({ t: 'host', p: pr }));
      } catch {}
    }
  }

  async alarm() {}
}

const PCOL = ['#7cc4c8', '#e7b84a', '#b9a3ff', '#f0847a'];
