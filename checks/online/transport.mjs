// Phone connection code (serverRoomApi in src/ui/net/transport.js) against a fake WebSocket: one socket after a drop,
// a refused reconnect stops and tells the page, a failed join stays dead.
// Run by checks/online.mjs: node checks/online/transport.mjs src/ui/net/transport.js
import fs from 'node:fs';
const src = fs.readFileSync(process.argv[2], 'utf8');
const start = Math.max(0, src.indexOf('function serverRoomApi(){'));
let end = src.indexOf('function getRoomApi(){'); if (end < 0) end = src.length;
const fnText = src.slice(start, end);

let sockets = [];
class FakeWS {
  constructor(url) { this.url = url; this.readyState = 0; this.sent = []; sockets.push(this); }
  send(m) { this.sent.push(m); }
  close() { if (this.readyState === 3) return; this.readyState = 3; this.onclose && this.onclose({}); }
  _open() { this.readyState = 1; this.onopen && this.onopen(); }
  _msg(o) { this.onmessage && this.onmessage({ data: JSON.stringify(o) }); }
  _die() { this.readyState = 3; this.onclose && this.onclose({}); } // network drop
}
const visL = [];
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {}; globalThis.lobbyClosed = () => {};
const document = { removeEventListener: (t, f) => { const i = visL.indexOf(f); if (i >= 0) visL.splice(i, 1); }, visibilityState: 'visible', addEventListener: (t, f) => { if (t === 'visibilitychange') visL.push(f); } };
const NET = { myId: 'pabc', myName: 'Sam' }, SET = { speed: 'normal' }, SRV_URL = 'wss://x/api/league-night';
const make = new Function('WebSocket', 'document', 'NET', 'SET', 'SRV_URL', fnText + '; return serverRoomApi;');
const serverRoomApi = make(FakeWS, document, NET, SET, SRV_URL);
let bad = 0; const ok = (name, pass, info) => { if (!pass) bad++; console.log((pass ? 'ok   ' : 'BUG  ') + name + ' (' + info + ')'); };
const tick = (ms) => new Promise((r) => setTimeout(r, ms));
const live = () => sockets.filter((s) => s.readyState === 1 && s.onmessage).length;

// --- 1. a drop, then the phone comes back to the tab before the backoff timer fires
{
  sockets = []; visL.length = 0;
  const p = serverRoomApi().join('ln-tilt12', false); sockets[0]._open(); sockets[0]._msg({ t: 'host', p: { ak: {} } });
  const api = await p; let emos = 0; api.onEmote(() => emos++);
  sockets[0]._die();                 // socket drops: onclose schedules open() in 500 ms
  visL.forEach((f) => f());          // tab becomes visible: sees a closed socket, opens one now
  await tick(800);                   // the backoff timer fires too
  sockets.filter((s) => s.readyState === 0).forEach((s) => s._open());
  sockets.filter((s) => s.readyState === 1).forEach((s) => s._msg({ t: 'emo', p: { id: 'x', e: 1 } }));
  ok('1 one socket after a drop', live() === 1 && emos === 1, `${live()} sockets, emote shown ${emos} times`);
}
// --- 2. error after the game has started (lobby, host phone asleep): connection dies silently
{
  sockets = []; visL.length = 0;
  const p = serverRoomApi().join('ln-tilt13', false); sockets[0]._open(); sockets[0]._msg({ t: 'host', p: { ak: {} } });
  const api = await p; let conn = [], fails = []; api.onConnection((c) => conn.push(c)); api.onFail && api.onFail((c) => fails.push(c));
  sockets[0]._die(); await tick(800); sockets[1]._open();
  sockets[1]._msg({ t: 'err', code: 'no_host' }); sockets[1].close();
  await tick(9000);
  const n2 = sockets.length - 2; ok('2 refused reconnect stops and tells the page', n2 === 0 && !api.connected() && fails[0] === 'no_host', `sockets opened since ${n2}, onFail ${JSON.stringify(fails)}`);
}
// --- 3. a failed first join (network) comes back to life on the next visibility change
{
  sockets = []; visL.length = 0;
  let rej = null; serverRoomApi().join('ln-tilt14', false).catch((e) => { rej = e.code; });
  sockets[0]._die(); await tick(10);
  visL.forEach((f) => f());
  const z = sockets[1]; if (z) { z._open(); }
  await tick(10); ok('3 a failed join stays dead', !z && rej === 'network', z ? 'a ghost socket opened: ' + z.sent[0] : 'join rejected: ' + rej);
}
process.exit(bad ? 1 : 0);
