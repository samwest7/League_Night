// Room scenarios for online play (lobby refusal, idle on return, stale replay, seat by name, account race,
// version after restart, Start during a blip). Run by checks/online.mjs, which passes ROOM=<copy of server/room.js>.
const { Room } = await import(process.env.ROOM);
const tick = (ms) => new Promise((r) => setTimeout(r, ms));
function makeRoom(env = {}, stored = null) {
  const socks = [], store = new Map(stored ? [['d', structuredClone(stored)]] : []);
  const ctx = {
    getWebSockets: () => socks.filter((s) => s.readyState !== 3),
    acceptWebSocket: (s) => socks.push(s),
    blockConcurrencyWhile: async (f) => f(),
    storage: { get: async (k) => structuredClone(store.get(k)), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async () => {}, deleteAlarm: async () => {} },
  };
  const room = new Room(ctx, { IDLE_MS: 600, ...env });
  room.store = store;
  room.connect = async (uid = null, code = 'TEST1') => {
    await room.ready;
    const s = { readyState: 1, att: null, got: [], serializeAttachment(a) { this.att = structuredClone(a); }, deserializeAttachment() { return structuredClone(this.att); }, send(m) { this.got.push(JSON.parse(m)); }, close() { this.readyState = 3; } };
    room.ctx.acceptWebSocket(s); s.serializeAttachment({ id: null, nm: '', uid });
    if (!room.d) room.d = { code, owner: null, lobby: [], bots: 0, S: null, ak: {}, v: 0, fx: null, ts: null, fxN: 0, tsN: 0, awaySince: 0, at: Date.now() };
    room.kick(); return s;
  };
  room.say = (s, o) => room.webSocketMessage(s, JSON.stringify(o));
  room.drop = (s) => { s.readyState = 3; return room.webSocketClose(s); };
  room.last = (s) => [...s.got].reverse().find((m) => m.t === 'host');
  return room;
}
const out = (k, ok, msg) => console.log(`${ok ? 'BUG ' : 'ok  '} ${k}: ${msg}`);

// H. Play again needs the host: a guest's tap only asks; the host's tap resets the table
{
  const r = makeRoom(); const a = await r.connect(); await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', own: 1, q: [] } });
  const b = await r.connect(); await r.say(b, { t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } });
  await r.say(a, { t: 'start', bots: 0, nm: 1 }); r.d.S.phase = 'over';
  await r.say(b, { t: 'again' });
  const asked = !!r.d.S && r.d.againReq && r.d.againReq.id === 'pb';
  await r.say(a, { t: 'again' });
  out('H rematch needs host', !(asked && !r.d.S && !r.d.againReq), asked ? (r.d.S ? 'the host could not start the rematch' : 'a guest asked, the host started it') : 'a guest reset the table on their own');
}
// I. late taps: a flip made before the turn changed is skipped; a quick take-then-flip on your own turn both count
{
  const r = makeRoom(); const a = await r.connect(); await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', own: 1, q: [] } });
  const b = await r.connect(); await r.say(b, { t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } });
  await r.say(a, { t: 'start', bots: 0, nm: 1 }); await tick(50);
  const S = r.d.S, ai = S.players.findIndex((x) => x.pid === 'pa'); S.cur = ai; S.takes = 0; r.d.ak = {};
  const bs = r.d.ballSn || 0, f0 = S.flips || 0;
  await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', q: [{ n: 1, f: 'flip', s: bs - 1 }] } });
  const lateSkipped = (r.d.S.flips || 0) === f0;
  const sn = r.d.sn || 0; r.d.S.takes = 1;
  await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', q: [{ n: 2, f: 'takeDeck', s: sn }, { n: 3, f: 'flip', s: sn }] } });
  const quickOk = (r.d.S.flips || 0) > f0;
  out('I late taps', !(lateSkipped && quickOk), `late flip ${lateSkipped ? 'skipped' : 'APPLIED'}, quick take-then-flip ${quickOk ? 'counted' : 'DROPPED'}`);
}
// A. lobby: both phones drop, the guest comes back first -> refused with no_host (client then dies silently)
{
  const r = makeRoom(); const h = await r.connect(); await r.say(h, { t: 'pr', p: { id: 'phost', nm: 'Host', own: 1, q: [] } });
  const g = await r.connect(); await r.say(g, { t: 'pr', p: { id: 'pguest', nm: 'Guest', q: [] } });
  await r.drop(g); await r.drop(h);   // guest's phone sleeps first, then the host's
  const g2 = await r.connect(); await r.say(g2, { t: 'pr', p: { id: 'pguest', nm: 'Guest', q: [] } });
  const err = g2.got.find((m) => m.t === 'err');
  out('A lobby reconnect', !!err, err ? 'guest who was already in the lobby is refused: ' + err.code : 'guest allowed back');
}
// B. rejoining on your own turn after more than IDLE_MS away: a bot takes the ball at once
{
  const r = makeRoom(); const a = await r.connect(); await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', own: 1, q: [] } });
  const b = await r.connect(); await r.say(b, { t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } });
  await r.say(a, { t: 'start', bots: 0, nm: 1 }); await tick(100);
  const curPid = r.d.S.players[r.d.S.cur].pid; const curS = curPid === 'pa' ? a : b;
  await r.drop(curS); await tick(900);                      // away longer than IDLE_MS (600 ms in this test)
  const pre = r.d.S.players.find((x) => x.pid === curPid); console.log('     (while away: idle=' + !!pre.idle + ', awayPid set=' + !!r.d.S.awayPid + ')');
  const back = await r.connect(); await r.say(back, { t: 'pr', p: { id: curPid, nm: curPid === 'pa' ? 'Ann' : 'Bob', q: [] } });
  await tick(150);
  const p = r.d.S.players.find((x) => x.pid === curPid);
  out('B idle on return', !!(p.idle || p.bot), p.idle ? 'came back and was marked idle straight away (bot plays the ball)' : 'kept the ball');
}
// C. old taps replayed into the next game in the same room (ak is reset at start)
{
  const r = makeRoom(); const a = await r.connect(); await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', own: 1, q: [] } });
  const b = await r.connect(); await r.say(b, { t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } });
  await r.say(a, { t: 'start', bots: 0, nm: 1 }); r.d.ak = { pa: 40 };    // pretend Ann made 40 taps last game
  r.d.S.phase = 'over'; await r.say(a, { t: 'again' }); await r.say(a, { t: 'start', bots: 0, nm: 1 });
  // Ann's phone reconnects; its last presence still carries the old game's final taps
  const S = r.d.S; const annIdx = S.players.findIndex((x) => x.pid === 'pa'); S.cur = annIdx; S.takes = 0;
  const flips0 = S.flips;
  const a2 = await r.connect(); await r.say(a2, { t: 'pr', p: { id: 'pa', nm: 'Ann', q: [{ n: 39, f: 'flip' }, { n: 40, f: 'flip' }] } });
  out('C stale replay', r.d.S.flips > flips0, `old taps n=39,40 applied to the new game: flips ${flips0} -> ${r.d.S.flips}`);
}
// D. seat taken by name: a guest named like an offline signed-in player gets their (ranked) seat
{
  const r = makeRoom(); const a = await r.connect('u7'); await r.say(a, { t: 'pr', p: { id: 'u7', nm: 'Sam', own: 1, q: [] } });
  const b = await r.connect(); await r.say(b, { t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } });
  await r.say(a, { t: 'start', bots: 0, nm: 1 }); await r.drop(a);
  const x = await r.connect(null); await r.say(x, { t: 'pr', p: { id: 'pstranger', nm: 'sam', q: [] } });
  const seat = r.d.S.players.find((p) => p.name === 'Sam');
  out('D seat by name', seat.pid !== 'u7', `account seat now belongs to ${seat.pid} (ranked result and slow-game list follow the new id)`);
}
// E. signed-in player whose phone joins before /api/me answers (p-id + account cookie) -> account seat re-pointed
{
  const r = makeRoom(); const a = await r.connect('u9'); await r.say(a, { t: 'pr', p: { id: 'u9', nm: 'Jo', own: 1, q: [] } });
  const b = await r.connect('u10'); await r.say(b, { t: 'pr', p: { id: 'u10', nm: 'Al', q: [] } });
  await r.say(a, { t: 'start', bots: 0, nm: 1 }); await r.drop(a);
  const a2 = await r.connect('u9'); await r.say(a2, { t: 'pr', p: { id: 'pdevice1', nm: 'Jo', q: [] } });
  const seat = r.d.S.players.find((p) => p.name === 'Jo');
  out('E account race', seat.pid !== 'u9', `Jo's seat pid is now ${seat.pid}, although the socket carries account u9`);
}
// F. stored v lags the last broadcast by one: after a restart the first state reuses a number the phones already have
{
  const r = makeRoom(); const a = await r.connect(); await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', own: 1, q: [] } });
  const b = await r.connect(); await r.say(b, { t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } });
  await r.say(a, { t: 'start', bots: 0, nm: 1 }); await tick(120);
  const seen = r.last(b).p.v; const saved = r.store.get('d').v;
  const r2 = makeRoom({}, r.store.get('d')); const b2 = await r2.connect(); await r2.say(b2, { t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } }); await tick(120);
  const after = r2.last(b2).p.v;
  out('F v after restart', after === seen, `phone last saw v=${seen}, storage had v=${saved}, first state after restart has v=${after} (a phone that did not reload skips it)`);
}
// G. lobby: a guest whose socket is down for a moment when Start is pressed is left out of the game
{
  const r = makeRoom(); const h = await r.connect(); await r.say(h, { t: 'pr', p: { id: 'ph', nm: 'Host', own: 1, q: [] } });
  const g = await r.connect(); await r.say(g, { t: 'pr', p: { id: 'pg', nm: 'Gus', q: [] } });
  const k = await r.connect(); await r.say(k, { t: 'pr', p: { id: 'pk', nm: 'Kim', q: [] } });
  await r.drop(g); await r.say(h, { t: 'start', bots: 0, nm: 1 });
  const g2 = await r.connect(); await r.say(g2, { t: 'pr', p: { id: 'pg', nm: 'Gus', q: [] } });
  const inGame = r.d.S.players.some((p) => p.pid === 'pg');
  out('G lobby blip at start', !inGame, inGame ? 'Gus kept his seat' : 'Gus reconnects into a running game he is not in (watcher only)');
}
const CHG = 400; // short coin-return window for the checks
// J-N. Ready-up lobbies (new menus only): start waits for every coin, coin return, a lineup change pops coins,
// the last one gets a nudge, and lobbies from older phones behave exactly as before.
async function rdyRoom(env = {}) {
  const r = makeRoom({ NUDGE_MS: 300, CHG_MS: CHG, ...env }); const a = await r.connect('u1'); await r.say(a, { t: 'pr', p: { id: 'u1', nm: 'Ann', own: 1, rdy: 1, q: [] } });
  const b = await r.connect('u2'); await r.say(b, { t: 'pr', p: { id: 'u2', nm: 'Bob', q: [] } });
  return { r, a, b };
}
{
  const { r, a, b } = await rdyRoom();
  await r.say(a, { t: 'ready', on: 1 }); await r.say(a, { t: 'start', bots: 0, nm: 1 });
  const refused = !r.d.S;
  await r.say(b, { t: 'ready', on: 1 }); await r.say(a, { t: 'start', bots: 0, nm: 1 });
  out('J start waits for every coin', !(refused && r.d.S), refused ? (r.d.S ? 'refused until Bob coined in, then started' : 'never started') : 'started with Bob not ready');
}
{
  const { r, a, b } = await rdyRoom();
  await r.say(a, { t: 'ready', on: 1 }); await r.say(b, { t: 'ready', on: 1 }); await r.say(b, { t: 'ready', on: 0 });
  await r.say(a, { t: 'start', bots: 0, nm: 1 });
  const seat = r.d.lobby.find((x) => x.id === 'u2');
  out('K coin return', !(!r.d.S && !seat.ready), !r.d.S ? 'coin return un-readied Bob, start refused' : 'started after a coin return');
}
{
  const { r, a, b } = await rdyRoom();
  await r.say(a, { t: 'lineup', nm: 3, ms: [0], bots: 0 }); await r.say(a, { t: 'ready', on: 1 }); await r.say(b, { t: 'ready', on: 1 });
  const before = r.d.popN || 0;
  await r.say(a, { t: 'lineup', nm: 3, ms: [0], bots: 0 }); const keptSame = r.d.lobby.every((x) => x.ready);
  await r.say(a, { t: 'lineup', nm: 3, ms: [1], bots: 0 }); const kept = r.d.lobby.every((x) => x.ready) && r.d.popN === before + 1;
  await tick(70); const pr = r.last(b).p; const window = pr.chg > 0;
  await r.say(a, { t: 'start' }); const waited = !r.d.S;
  await r.say(a, { t: 'bots', n: 0 }); await tick(CHG + 80);
  await r.say(a, { t: 'start' });
  const order = r.d.S && r.d.S.order;
  out('L lineup change keeps coins, with a coin-return window', !(keptSame && kept && window && waited && pr.rdy && pr.lu && pr.lu.ms[0] === 1 && order && order.length === 3 && order[0] === 1),
    `same lineup kept coins: ${keptSame}, new pick kept them: ${kept}, window shown: ${window}, start waited: ${waited}, guests see the lineup: ${!!(pr.lu && pr.lu.ms[0] === 1)}, started with the host's lineup: ${!!(order && order[0] === 1 && order.length === 3)}`);
}
{
  const sent = [];
  const env = { ACCOUNTS: { idFromName: () => 1, get: () => ({ notify: async (uid, msg) => { sent.push([uid, msg]); }, slowSet: async () => {}, liveGame: async () => {} }) } };
  const { r, a, b } = await rdyRoom(env);
  await r.say(b, { t: 'vis', h: 1 }); await r.say(a, { t: 'ready', on: 1 });
  await tick(70); const w = r.last(b).p.wait;
  await tick(400); const pr = r.last(b).p;
  out('M nudge the last one', !(w && w.id === 'u2' && pr.nudge === 'u2' && sent.length === 1 && sent[0][0] === 2),
    `waiting on ${w && w.id}, nudged ${pr.nudge}, push sent ${sent.length} (to the hidden phone)`);
  // looking at the game: no push, the in-app nudge only
  const sent2 = []; const env2 = { ACCOUNTS: { idFromName: () => 1, get: () => ({ notify: async (u, m) => { sent2.push(m); }, slowSet: async () => {}, liveGame: async () => {} }) } };
  const q = await rdyRoom(env2); await q.r.say(q.a, { t: 'ready', on: 1 }); await tick(450);
  out('M2 no push when looking', !(q.r.d.nudged === 'u2' && sent2.length === 0), `nudged ${q.r.d.nudged}, pushes ${sent2.length}`);
}
{
  const r = makeRoom(); const a = await r.connect(); await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', own: 1, q: [] } });
  const b = await r.connect(); await r.say(b, { t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } });
  await tick(70); const pr = r.last(b).p;
  await r.say(a, { t: 'start', bots: 0, nm: 1 });
  out('N old-client lobby unchanged', !(r.d.S && !pr.rdy && !('wait' in pr) && pr.lob.every((x) => !('rd' in x))), r.d.S ? 'starts without coins, no ready fields' : 'did not start');
}
const G = await import(new URL('../../src/engine/game.ts', import.meta.url).href);
// O. match: drawn once on the server at the end of each machine; every phone sees the same draw; bots never match; the record carries it
{
  const recs = [];
  const A = { recordMachine: async (g) => { recs.push(g); return true; }, recordNight: async () => ({ ok: true }), live: async () => {}, liveGame: async () => {}, liveEnd: async () => {}, pubDel: async () => {} };
  const env = { ACCOUNTS: { idFromName: () => 1, get: () => new Proxy(A, { get: (t, k) => t[k] || (async () => ({})) }) } };
  let ok = true, why = [], draws = new Set(), tries = 0, hits = 0, botHits = 0;
  for (let k = 0; k < 40; k++) {
    const r = makeRoom(env); const a = await r.connect('u1'); await r.say(a, { t: 'pr', p: { id: 'u1', nm: 'Ann', own: 1, q: [] } });
    const b = await r.connect('u2'); await r.say(b, { t: 'pr', p: { id: 'u2', nm: 'Bob', q: [] } });
    await r.say(a, { t: 'start', bots: 1, nm: 1 }); await tick(5);
    r.withGame(() => { G.endMachine(); }); r.changed();
    await tick(80);
    const S = r.d.S, m = S && S.match;
    if (!m) { ok = false; why.push('no match drawn'); break; }
    draws.add(m.n);
    const sa = r.last(a).p.st, sb = r.last(b).p.st;
    const ma = JSON.stringify(G.decS(sa).match || null), mb = JSON.stringify(G.decS(sb).match || null);
    if (ma !== mb || ma !== JSON.stringify(m)) { ok = false; why.push('phones saw different draws'); }
    if ('mseed' in G.decS(sa)) { ok = false; why.push('phones were sent the match seed'); }
    S.players.forEach((p, i) => { tries += p.bot ? 0 : 1; if (m.p[i].hit) { if (p.bot) botHits++; else hits++; } });
    const g = recs[recs.length - 1];
    if (!g) { ok = false; why.push('nothing recorded'); break; }
    const want = S.players.filter((p) => !p.bot).map((p) => m.p[S.players.indexOf(p)].hit).join();
    const got = g.players.filter((x) => x.uid).map((x) => x.matched).join();
    if (want !== got) { ok = false; why.push(`record ${got} vs draw ${want}`); }
  }
  if (botHits) { ok = false; why.push(botHits + ' bot matches'); }
  out('O match agreed and recorded', !ok, ok ? `40 games: ${hits} of ${tries} players matched, ${draws.size} different numbers drawn, phones agree, bots never` : why.slice(0, 3).join('; '));
}
// P. the end-of-machine beat, match and initials are phone-only: the room never waits for them, so nobody can stall the table
{
  const r = makeRoom(); const a = await r.connect('u1'); await r.say(a, { t: 'pr', p: { id: 'u1', nm: 'Ann', own: 1, q: [] } });
  const b = await r.connect('u2'); await r.say(b, { t: 'pr', p: { id: 'u2', nm: 'Bob', q: [] } });
  await r.say(a, { t: 'start', bots: 0, nm: 3 }); await tick(5);
  r.withGame(() => { G.endMachine(); }); r.changed(); await tick(20);
  const between = r.d.S.phase === 'between', mi0 = r.d.S.mi;
  await r.say(a, { t: 'next' }); await tick(20);
  out('P end of machine never stalls', !(between && r.d.S.mi === mi0 + 1 && r.d.S.phase === 'play'), between ? `next machine started at once (machine ${r.d.S.mi + 1})` : 'machine did not end');
}
// Q. a host can't put a locked machine (a tour machine, outside the original four) on an online table
{
  const { r, a, b } = await rdyRoom();
  await r.say(a, { t: 'lineup', nm: 1, ms: [G.M.length + 2], bots: 0 }); await tick(5);
  const lu = r.d.lu && r.d.lu.ms.slice();
  await r.say(a, { t: 'ready', on: 1 }); await r.say(b, { t: 'ready', on: 1 }); await tick(CHG + 80); await r.say(a, { t: 'start', bots: 0 });
  const name = r.d.S && r.d.S.cm && r.d.S.cm.name, orig = G.M.some((m) => m.name === name);
  out('Q no locked machines online', !(lu && lu.length === 0 && orig), `lineup kept ${JSON.stringify(lu)}, game started on ${name}`);
}
// R-T. idle turns (v0.57): a phone that shows the game is never taken over (it gets a "your turn" ping instead);
// a hidden one is, after the idle limit plus a while hidden; a phone from before v0.57 (never reports) keeps the plain limit
async function idleRoom(vh) {
  const r = makeRoom({ IDLE_MS: 400, TURN_NUDGE_MS: 150, HIDE_MS: 200 }); const a = await r.connect(); await r.say(a, { t: 'pr', p: Object.assign({ id: 'pa', nm: 'Ann', own: 1, q: [] }, vh == null ? {} : { vh }) });
  const b = await r.connect(); await r.say(b, { t: 'pr', p: Object.assign({ id: 'pb', nm: 'Bob', q: [] }, vh == null ? {} : { vh }) });
  await r.say(a, { t: 'start', bots: 0, nm: 1 }); await tick(30);
  const pid = r.d.S.players[r.d.S.cur].pid; return { r, pid, sock: pid === 'pa' ? a : b };
}
{
  const { r, pid } = await idleRoom(0); await tick(1300);
  const p = r.d.S.players.find((x) => x.pid === pid), pinged = !!(r.d.tn && r.d.tn.pid === pid);
  out('R visible never taken over', !(!p.bot && !p.idle && pinged), `${p.bot ? 'a bot took the turn of a phone showing the game' : 'kept the turn'} after 3x the idle limit, ${pinged ? 'with a your-turn ping' : 'NO your-turn ping'}`);
}
{
  const { r, pid, sock } = await idleRoom(0); await tick(450);
  await r.say(sock, { t: 'vis', h: 1 }); await tick(100);
  const early = r.d.S.players.find((x) => x.pid === pid).bot;
  await tick(350);
  const p = r.d.S.players.find((x) => x.pid === pid);
  out('S hidden taken over', !(!early && p.bot && p.idle), `${early ? 'taken over the moment it went hidden' : 'waited while hidden'}, then ${p.idle ? 'a bot took over' : 'NOT taken over'}`);
}
{
  const { r, pid } = await idleRoom(null); await tick(700);
  const p = r.d.S.players.find((x) => x.pid === pid);
  out('T old phone plain limit', !(p.bot && p.idle), p.idle ? 'a phone that never reports is taken over after the idle limit' : 'not taken over');
}
// U. LN-142: a solo game brings its own machines by key and its table settings; an unknown key is dropped, and an empty list plays 3 at random
{
  const r = makeRoom(); const a = await r.connect(); await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', own: 1, solo: { bots: 0, ms: ['bogus', 'disco2', 'o:Haunted Lighthouse'], o: { bank: true, keepBonus: true, x: 1 } }, q: [] } }); await tick(50);
  const S = r.d.S, names = S ? (S.mnames || []).join(', ') : '';
  const okM = !!S && S.nm === 2 && names === 'Disco Inferno, Haunted Lighthouse' && S.players.length === 1 && S.bankOpt === true && S.keepBonus === true;
  const r2 = makeRoom(); const b = await r2.connect(); await r2.say(b, { t: 'pr', p: { id: 'pb', nm: 'Bob', own: 1, solo: { bots: 0 }, q: [] } }); await tick(50);
  const S2 = r2.d.S, okR = !!S2 && S2.nm === 3 && S2.players.length === 2;
  // LN-121: the phone says which machines it picked at random (by place); bad places are dropped
  const r3 = makeRoom(); const c = await r3.connect(); await r3.say(c, { t: 'pr', p: { id: 'pc', nm: 'Cy', own: 1, solo: { bots: 1, ms: ['disco2', 'o:Haunted Lighthouse'], rk: [1, 7, 'x', 1] }, q: [] } }); await tick(50);
  const okK = JSON.stringify(r3.d.solo && r3.d.solo.rk) === JSON.stringify(['o:Haunted Lighthouse']);
  out('U solo machines', !(okM && okR && okK), `chosen night ${S ? names + ', ' + S.players.length + ' player(s), bank ' + S.bankOpt : 'NOT started'}; plain night ${S2 ? S2.nm + ' machines, ' + S2.players.length + ' players' : 'NOT started'}; random picks ${okK ? 'kept by key' : 'WRONG ' + JSON.stringify(r3.d.solo && r3.d.solo.rk)}`);
}
// V. LN-146 flip on tap: up to 3 quick flips queue on the phone; the line stops after a flip that adds a warning,
// an old phone's flips (no w) still all count, and the answer to a tap goes out on the next tick, not after 60 ms
{
  const G = await import(new URL('../../src/engine/game.ts', import.meta.url).href);
  const setup = async () => {
    const r = makeRoom({ CHECKS: '1' }); const a = await r.connect(); await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', own: 1, q: [] } });
    const b = await r.connect(); await r.say(b, { t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } });
    await r.say(a, { t: 'start', bots: 0, nm: 1 }); await tick(80);
    const S = r.d.S; S.cur = S.players.findIndex((x) => x.pid === 'pa'); S.takes = 0; S.warn = 0; S.drained = false; S.lzAsk = null; S.trim = 0; r.kick(); r.d.ak = {};
    return { r, a, sn: r.d.sn };
  };
  const plain = Object.keys(G.SH).find((c) => !G.WARN[c] && c !== 'RL' && c !== 'LZ' && c !== 'NU'), warny = Object.keys(G.SH).find((c) => G.WARN[c] === 1);
  const q3 = (sn, w) => [1, 2, 3].map((n) => (w == null ? { n, f: 'flip', s: sn } : { n, f: 'flip', s: sn, w }));
  // three plain cards: all three quick flips count
  let { r, a, sn } = await setup(); r.d.S.deck.push(plain, plain, plain); let f0 = r.d.S.flips;
  await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', q: q3(sn, 0) } });
  const allThree = r.d.S.flips - f0 === 3 && r.d.ak.pa === 3;
  // the first card adds a warning: the two flips tapped behind it wait, and the phone hears why
  ({ r, a, sn } = await setup()); r.d.S.deck.push(plain, plain, warny); f0 = r.d.S.flips; a.got.length = 0;
  await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', q: q3(sn, 0) } });
  const t0 = Date.now(); await tick(15); const ans = r.last(a), fast = !!ans && Date.now() - t0 < 55;
  const stopped = r.d.S.flips - f0 === 1 && r.d.S.warn === 1 && r.d.ak.pa === 3 && !!ans && ans.p.qs === 1;
  // a flip tapped after the phone saw that warning (w: 1) goes ahead
  await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', q: [{ n: 4, f: 'flip', s: r.d.sn, w: 1 }] } });
  const seenOk = r.d.S.flips - f0 === 2;
  // an old phone sends no w: every flip counts, as before
  ({ r, a, sn } = await setup()); r.d.S.deck.push(plain, plain, warny); f0 = r.d.S.flips;
  await r.say(a, { t: 'pr', p: { id: 'pa', nm: 'Ann', q: q3(sn) } });
  const oldOk = r.d.S.flips - f0 === 3;
  out('V flip on tap', !(allThree && stopped && seenOk && oldOk && fast), `3 plain quick flips ${allThree ? 'all counted' : 'NOT all counted'}; after a warning the line ${stopped ? 'stopped with a note' : 'DID NOT stop'}; a flip after seeing it ${seenOk ? 'counted' : 'DROPPED'}; old phone ${oldOk ? 'unchanged' : 'CHANGED'}; answer ${fast ? 'on the next tick' : 'LATE (60 ms batch)'}`);
}
// W. v0.64.2: the admin account watching a friend's own game watches as that friend: they show in the watch list, get the
// join ask on ball 1, and their token seats them; a game that isn't shared with them is still watched quietly as the admin;
// watching never changes the host's seat
{
  const acct = (fr) => ({ idFromName: () => 1, get: () => ({ canWatch: async (o, w) => ({ ok: fr, nm: 'Sam', ask: fr, free: fr }), notify: async () => {}, slowSet: async () => {}, liveGame: async () => {} }) });
  const watch = async (fr) => {
    const r = makeRoom({ ACCOUNTS: acct(fr), ADMIN_USER_IDS: '1' });
    const b = await r.connect('u5'); await r.say(b, { t: 'pr', p: { id: 'u5', nm: 'Bekka', own: 1, solo: { bots: 1 }, vh: 0, q: [] } }); await tick(40);
    const w = await r.connect('u1'); await r.say(w, { t: 'pr', p: { id: 'u1', spec: 1, q: [] } }); await tick(20);
    return { r, b, w, sid: w.got.find((m) => m.t === 'sid') };
  };
  let { r, w, sid } = await watch(true);
  const shows = r.watchList().includes('Sam'), asks = !!(sid && sid.ask);
  const bekka0 = r.d.S.players.find((p) => p.pid === 'u5'), seatKept = !!bekka0 && !bekka0.bot && !bekka0.left;
  await r.say(w, { t: 'jreq' }); await tick(20);
  const seated = r.d.S.players.some((p) => p.pid === 'u1' && !p.bot) && !!w.got.find((m) => m.t === 'seated');
  const bekka = r.d.S.players.find((p) => p.pid === 'u5'), stillHers = !!bekka && !bekka.bot && !bekka.left;
  ({ r, w, sid } = await watch(false));
  const quiet = !r.watchList().length && w.readyState === 1 && !(sid && sid.ask);
  out('W admin watches a friend', !(shows && asks && seatKept && seated && stillHers && quiet), `as a friend: ${shows ? 'shows as watching' : 'HIDDEN'}, ${asks ? 'can add a token' : 'NO token button'}, ${seated ? 'token seats them' : 'token DID NOT seat them'}; host's seat ${seatKept && stillHers ? 'untouched' : 'CHANGED'}; not shared: ${quiet ? 'quiet admin watch' : 'NOT quiet'}`);
}
// X. v0.64.2: a host away from their own solo game (app hidden, no tap for a while) keeps their seat when a friend's token
// makes it a game of two: the idle clock starts when the friend sits down, not from the host's last tap
{
  const acct = { idFromName: () => 1, get: () => ({ canWatch: async () => ({ ok: true, nm: 'Sam', ask: true, free: true }), notify: async () => {}, slowSet: async () => {}, liveGame: async () => {} }) };
  const r = makeRoom({ ACCOUNTS: acct, IDLE_MS: 400, TURN_NUDGE_MS: 150, HIDE_MS: 200 });
  const b = await r.connect('u5'); await r.say(b, { t: 'pr', p: { id: 'u5', nm: 'Bekka', own: 1, solo: { bots: 1 }, vh: 0, q: [] } }); await tick(30);
  r.d.speed = 'instant'; for (let i = 0; i < 60 && r.d.S.players[r.d.S.cur].bot; i++) await tick(50);
  const onTurn = r.d.S.players[r.d.S.cur].pid === 'u5';
  await r.say(b, { t: 'vis', h: 1 }); await tick(300); r.d.lastAct = Date.now() - 2000; // hidden longer than HIDE_MS, last tap long ago
  const w = await r.connect('u1'); await r.say(w, { t: 'pr', p: { id: 'u1', spec: 1, q: [] } }); await r.say(w, { t: 'jreq' }); await tick(60);
  const seated = r.d.S.players.some((p) => p.pid === 'u1'), bk = r.d.S.players.find((p) => p.pid === 'u5'), kept = !!bk && !bk.bot && !bk.idle;
  await tick(600); const later = r.d.S.players.find((p) => p.pid === 'u5');
  out('X idle starts when a friend joins', !(onTurn && seated && kept && later.idle), `${seated ? 'friend seated' : 'friend NOT seated'}; host ${kept ? 'kept their turn' : 'was HANDED TO A BOT at once'}; ${later.idle ? 'idle only after the full wait' : 'never went idle'}`);
}
// Y. LN-202 / LN-204 party: a friend joins a solo night, the game ends, the host's Next game keeps everyone together in
// Up next with their coin in and the same machines; a watcher takes a seat; a player who takes their coin back watches;
// Press start counts down, then starts with whoever has a coin in. A night alone with bots ends as before.
{
  const r = makeRoom({ GO_MS: '60' }); const a = await r.connect('u1'); await r.say(a, { t: 'pr', p: { id: 'u1', nm: 'Sam', own: 1, solo: { bots: 1, ms: ['disco2'] }, q: [] } }); await tick(30);
  const keys0 = (r.d.S.mnames || []).join();
  // Bekka joins on ball 1 (as LN-145 seats a joiner), Mike watches
  const b = await r.connect('u2'); r.d.S.players.push(Object.assign(structuredClone(r.d.S.players[1]), { name: 'Bekka', bot: false, pid: 'u2' })); await r.say(b, { t: 'pr', p: { id: 'u2', nm: 'Bekka', q: [] } });
  const c = await r.connect('u3'); c.serializeAttachment({ id: 'sx1', nm: 'Mike', uid: 'u3', spec: true });
  r.d.S.phase = 'over'; r.changed(); await tick(80);
  const pok = r.last(a).p.pok === 1 && r.last(b).p.pok === 1;
  await r.say(b, { t: 'again' }); const asked = !!r.d.S && r.d.againReq && r.d.againReq.id === 'u2';
  await r.say(a, { t: 'again' }); await tick(80);
  const up = r.last(b).p, lob = up.lob || [];
  const together = !r.d.S && !!up.pty && up.solo === false && lob.length === 2 && lob.every((x) => x.rd === 1) && up.pty.plu && up.pty.plu.ks.length === 1 && up.bots === 1;
  // Mike takes a seat; Bekka takes her coin back and will watch
  await r.say(c, { t: 'sit' }); await r.say(b, { t: 'ready', on: 0 });
  const seated = c.got.some((m) => m.t === 'seated' && m.id === 'u3') && r.partySeats().map((x) => x.id).join() === 'u1,u3';
  await r.say(a, { t: 'start' }); await tick(5);
  const counting = !r.d.S && r.d.goAt > 0 && r.presence().pty.go > 0;
  await tick(150);
  const S = r.d.S, pids = S ? S.players.map((p) => p.pid || 'bot').join() : '';
  const started = !!S && pids === 'u1,u3,bot' && (S.mnames || []).join() === keys0 && !r.d.ranked;
  const benched = b.got.some((m) => m.t === 'unseated') && b.att.spec === true;
  // alone with bots: no party
  const r2 = makeRoom(); const s2 = await r2.connect('u5'); await r2.say(s2, { t: 'pr', p: { id: 'u5', nm: 'Solo', own: 1, solo: { bots: 1 }, q: [] } }); await tick(30);
  r2.d.S.phase = 'over'; r2.changed(); await tick(80); const alone = r2.last(s2).p.pok === 0;
  out('Y party', !(pok && asked && together && seated && counting && started && benched && alone), `end screen ${pok ? 'offers Next game' : 'NO party'}; guest tap ${asked ? 'asks the host' : 'DID NOT ask'}; Up next ${together ? 'keeps both with coins in and the machines' : 'WRONG ' + JSON.stringify(up).slice(0, 200)}; watcher ${seated ? 'took a seat' : 'NOT seated'}; start ${counting ? 'counts down' : 'NO countdown'}, then ${started ? 'plays Sam, Mike and the bot on the same machine' : 'WRONG: ' + pids}; Bekka ${benched ? 'watches' : 'NOT watching'}; alone with bots ${alone ? 'ends as before' : 'OFFERED a party'}`);
}
// Z. LN-209 / LN-203 Tonight is the table: inviting a friend opens the room as a party lobby with the host's machines (any
// machine, random slots allowed) and bots, the host's coin in. The friend joins, coins in, and the host starts; after the
// game the host picks a machine the friend hasn't unlocked from Up next, with a coin-return window, and both play it.
{
  const r = makeRoom({ GO_MS: '60', CHG_MS: '80' }); const a = await r.connect('u1');
  await r.say(a, { t: 'pr', p: { id: 'u1', nm: 'Sam', own: 1, pty: { ks: ['fundyfin', null, 'bogus'], bots: 1, o: { bank: true } }, q: [] } }); await tick(90);
  const p0 = r.last(a) ? r.last(a).p : {};
  const opened = !r.d.S && !!p0.pty && p0.pty.n === 0 && JSON.stringify(p0.pty.plu.ks) === '["fundyfin",null,null]' && p0.bots === 1 && (p0.lob || []).length === 1 && p0.lob[0].rd === 1 && p0.solo === false;
  const b = await r.connect('u2'); await r.say(b, { t: 'pr', p: { id: 'u2', nm: 'Bekka', q: [] } }); await tick(90);
  const p1 = r.last(b) ? r.last(b).p : {}, me1 = (p1.lob || []).find((x) => x.id === 'u2'), joined = !!p1.pty && (p1.lob || []).length === 2 && !!me1 && !me1.rd;
  await r.say(b, { t: 'ready', on: 1 }); await r.say(a, { t: 'start' }); await tick(200);
  const S = r.d.S, names = S ? (S.mnames || []) : [];
  const played = !!S && S.players.map((x) => x.pid || 'bot').join() === 'u1,u2,bot' && names.length === 3 && names[0] === 'Fundy Fin' && new Set(names).size === 3 && S.bankOpt === true;
  if (S) { S.phase = 'over'; r.changed(); } await tick(90); await r.say(a, { t: 'again' }); await tick(90);
  const up = r.last(b).p, ks = (up.pty && up.pty.plu && up.pty.plu.ks) || [];
  const again = !r.d.S && !!up.pty && up.pty.n === 1 && ks.length === 3 && ks[0] === 'fundyfin' && ks[1] === null && ks[2] === null && (up.lob || []).every((x) => x.rd === 1);
  // only the host picks; the host picks one machine nobody has unlocked yet and drops the bot; everyone gets the coin-return window
  await r.say(b, { t: 'plu', ks: ['sable'], bots: 0 }); const guestNo = r.d.plu.ks.length === 3;
  await r.say(a, { t: 'plu', ks: ['sable'], bots: 0 }); await tick(90); const up2 = r.last(b).p;
  const picked = up2.pty.plu.ks.join() === 'sable' && up2.bots === 0 && r.d.chgUntil > 0 && (up2.lob || []).every((x) => x.rd === 1);
  await tick(100); await r.say(a, { t: 'start' }); await tick(200);
  const S2 = r.d.S, second = !!S2 && (S2.mnames || []).join() === 'Sable Stampede' && S2.players.length === 2 && r.d.ranked === true;
  out('Z tonight party', !(opened && joined && played && again && guestNo && picked && second), `Tonight's invite ${opened ? 'opens a party lobby with the host\u2019s picks and coin' : 'WRONG ' + JSON.stringify(p0).slice(0, 260)}; friend ${joined ? 'lands with no coin' : 'WRONG ' + JSON.stringify(p1.lob)}; first game ${played ? 'plays Sam, Bekka and the bot on Fundy Fin plus 2 random' : 'WRONG ' + (S ? S.players.map((x) => x.pid).join() + ' ' + names.join() + ' bank ' + S.bankOpt : 'not started')}; Up next ${again ? 'keeps the lineup, random slots still random' : 'WRONG ' + JSON.stringify(up.pty)}; ${guestNo ? 'only the host picks' : 'A GUEST PICKED'}; Sable pick ${picked ? 'with a coin-return window' : 'WRONG ' + JSON.stringify(up2.pty) + ' bots ' + up2.bots}; second game ${second ? 'on Sable, ranked' : 'WRONG ' + (S2 ? (S2.mnames || []).join() + ' ' + r.d.ranked : 'not started')}`);
}
// AA. LN-205 Play next: a friend watching after ball 1 queues for the next game (only with their ask switch), can cancel,
// drops out of the queue when they leave, and the host sees who's up next. When the host taps Next game, the queue takes
// the free seats first with their coin in, so the friend plays the next game with no other taps.
// AB. LN-206: the host leaving Up next hands the party to the next person, and the party carries on.
{
  const r = makeRoom({ GO_MS: '60' }); const a = await r.connect('u1'); await r.say(a, { t: 'pr', p: { id: 'u1', nm: 'Sam', own: 1, solo: { bots: 2 }, q: [] } }); await tick(30);
  const spec = async (uid, nm, ask) => { const s = await r.connect(uid); s.serializeAttachment({ id: 's' + uid, nm, uid, spec: true, ask }); return s; };
  const c = await spec('u3', 'Mike', true), x = await spec('u4', 'Jo', false), e = await spec('u5', 'Lee', true);
  await r.say(x, { t: 'qnext' }); const noAsk = !r.d.nq;
  await r.say(c, { t: 'qnext' }); await r.say(c, { t: 'qcan' }); const cancelled = !r.d.nq;
  await r.say(e, { t: 'qnext' }); await r.say(c, { t: 'qnext' }); await tick(80);
  const shown = (r.last(a).p.nq || []).map((q) => q.nm).join() === 'Lee,Mike';
  await r.drop(e); await tick(80); const gone = (r.d.nq || []).map((q) => q.id).join() === 'u3' && (r.last(a).p.nq || []).map((q) => q.nm).join() === 'Mike';
  r.d.S.phase = 'over'; r.changed(); await tick(80);
  await r.say(a, { t: 'again' }); await tick(80);
  const up = r.last(a).p, lob = up.lob || [];
  const seated = !r.d.S && !!up.pty && lob.map((q) => q.id + ':' + q.rd).join() === 'u1:1,u3:1' && c.got.some((m) => m.t === 'seated' && m.id === 'u3' && m.pty) && c.att.spec === false && !r.d.nq && up.bots === 2 && up.pg === 1;
  const watcherStays = x.att.spec === true;
  out('AA play next', !(noAsk && cancelled && shown && gone && seated && watcherStays), `no ask switch ${noAsk ? 'cannot queue' : 'QUEUED'}; cancel ${cancelled ? 'works' : 'KEPT them'}; host ${shown ? 'sees Lee, Mike up next' : 'WRONG ' + JSON.stringify(r.last(a).p.nq)}; leaving ${gone ? 'drops Lee' : 'KEPT Lee'}; Next game ${seated ? 'seats Mike with his coin in' : 'WRONG ' + JSON.stringify(up).slice(0, 220)}; Jo ${watcherStays ? 'still watches' : 'MOVED'}`);
  await r.say(a, { t: 'leave' }); await r.drop(a); await tick(80);
  const p2 = r.last(c).p, passed = r.d.owner === 'u3' && p2.own === 'u3' && !!p2.pty && (p2.lob || []).map((q) => q.id).join() === 'u3';
  await r.say(c, { t: 'start' }); await tick(150);
  const plays = !!r.d.S && r.d.S.players.map((p) => p.pid || 'bot').join() === 'u3,bot,bot';
  out('AB party host leaves', !(passed && plays), `host leaving ${passed ? 'hands the party to Mike' : 'WRONG ' + r.d.owner + ' ' + JSON.stringify(p2).slice(0, 200)}; Mike ${plays ? 'starts the next game with the bots' : 'CANNOT start: ' + (r.d.S ? r.d.S.players.map((p) => p.pid || 'bot').join() : 'no game')}`);
}
// AC. LN-207 Solo while you wait: a guest on the end screen goes solo. They leave their seat but stay in the party as
// "playing solo" through a light link (not a watcher, no watch check), which hears the party open Up next. Coming back as a
// player puts them in Up next. Someone who isn't in the party can't open the link, and the host can't go solo.
{
  const r = makeRoom(); const a = await r.connect('u1'); await r.say(a, { t: 'pr', p: { id: 'u1', nm: 'Sam', own: 1, solo: { bots: 1 }, q: [] } }); await tick(30);
  const b = await r.connect('u2'); r.d.S.players.push(Object.assign(structuredClone(r.d.S.players[1]), { name: 'Bekka', bot: false, pid: 'u2' })); await r.say(b, { t: 'pr', p: { id: 'u2', nm: 'Bekka', q: [] } });
  r.d.S.phase = 'over'; r.changed(); await tick(80);
  await r.say(a, { t: 'psolo' }); const hostNo = !r.d.away;
  await r.say(b, { t: 'psolo' }); await r.drop(b);
  const l = await r.connect('u2'); await r.say(l, { t: 'pr', p: { ln: 1, r: 'g', spec: 1, psolo: 1, nm: 'Bekka' } }); await tick(80);
  const linked = l.att.psolo === true && l.readyState === 1 && !l.got.some((m) => m.t === 'err');
  const p1 = r.last(a).p, listed = (p1.ps || []).join() === 'Bekka' && !(p1.wl || []).includes('Bekka') && p1.pok === 1;
  const x = await r.connect('u9'); await r.say(x, { t: 'pr', p: { ln: 1, r: 'g', spec: 1, psolo: 1, nm: 'Lurker' } }); const stranger = x.readyState === 3 && x.got.some((m) => m.t === 'err');
  await r.say(a, { t: 'again' }); await tick(80);
  const up = r.last(l).p, hears = !!up.pty && (up.lob || []).map((q) => q.id).join() === 'u1' && (up.ps || []).join() === 'Bekka';
  const c = await r.connect('u2'); await r.say(c, { t: 'pr', p: { id: 'u2', nm: 'Bekka', q: [] } }); await tick(80);
  const back = r.d.lobby.some((q) => q.id === 'u2') && !r.d.away && !r.last(a).p.ps;
  out('AC solo while you wait', !(hostNo && linked && listed && stranger && hears && back), `host ${hostNo ? 'cannot go solo' : 'WENT SOLO'}; link ${linked ? 'opens for Bekka' : 'REFUSED'}; Bekka ${listed ? 'shows as playing solo, not watching' : 'WRONG ' + JSON.stringify(p1).slice(0, 160)}; stranger ${stranger ? 'refused' : 'LET IN'}; link ${hears ? 'hears Up next' : 'WRONG ' + JSON.stringify(up).slice(0, 160)}; coming back ${back ? 'puts Bekka in Up next' : 'WRONG ' + JSON.stringify(r.d.lobby) + JSON.stringify(r.d.away)}`);
}
process.exit(0);
