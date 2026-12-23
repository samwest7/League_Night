// Two phones play a whole 1-machine night through the room, the way guest phones do (numbered taps).
// Run by checks/online.mjs, which passes ROOM=<copy of server/room.js>.
const { Room } = await import(process.env.ROOM);
const tick = (ms) => new Promise((r) => setTimeout(r, ms));
const socks = [], store = new Map();
const ctx = { getWebSockets: () => socks.filter((s) => s.readyState !== 3), acceptWebSocket: (s) => socks.push(s), blockConcurrencyWhile: async (f) => f(),
  storage: { get: async (k) => store.get(k), put: async (k, v) => { store.set(k, structuredClone(v)); }, setAlarm: async () => {}, deleteAlarm: async () => {} } };
const r = new Room(ctx, { IDLE_MS: 60000 }); await r.ready;
r.d = { code: 'SMOKE', owner: null, lobby: [], bots: 0, S: null, ak: {}, v: 0, fx: null, ts: null, fxN: 0, tsN: 0, awaySince: 0, at: Date.now() };
const mk = () => { const s = { readyState: 1, att: { id: null, nm: '', uid: null }, got: [], serializeAttachment(a) { this.att = structuredClone(a); }, deserializeAttachment() { return structuredClone(this.att); }, send(m) { this.got.push(JSON.parse(m)); }, close() { this.readyState = 3; } }; socks.push(s); return s; };
const A = mk(), B = mk(); const seq = { pa: 0, pb: 0 };
await r.webSocketMessage(A, JSON.stringify({ t: 'pr', p: { id: 'pa', nm: 'Ann', own: 1, q: [] } }));
await r.webSocketMessage(B, JSON.stringify({ t: 'pr', p: { id: 'pb', nm: 'Bob', q: [] } }));
await r.webSocketMessage(A, JSON.stringify({ t: 'start', bots: 0, nm: 1 }));
let taps = 0;
for (let i = 0; i < 3000 && r.d.S.phase === 'play'; i++) {
  await tick(70);
  const S = r.d.S, p = S.players[S.cur]; if (p.bot) continue;
  const ws = p.pid === 'pa' ? A : B; const last = [...ws.got].reverse().find((m) => m.t === 'host' && m.p.st); const s = last ? last.p.sn : undefined;
  let f = 'flip', x = [];
  if (S.lzAsk) f = 'lzno'; else if (S.takes > 0) f = 'takeDeck'; else if (S.drained || S.tiltWait) f = 'end'; else if (S.flips >= 2 || S.warn >= 2) f = 'drain';
  seq[p.pid]++; taps++;
  await r.webSocketMessage(ws, JSON.stringify({ t: 'pr', p: { id: p.pid, nm: p.name, q: [{ n: seq[p.pid], f, x, s }] } }));
}
await tick(100);
console.log(r.d.S.phase === 'over' || r.d.S.phase === 'between' ? `ok   night finished after ${taps} taps` : `FAIL stuck in ${r.d.S.phase} after ${taps} taps`);
process.exit(0);
