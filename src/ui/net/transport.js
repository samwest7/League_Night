import '../table/render.js'; // load order: runs after the file before it in the old app.js
import {S,cur,decS,packS,setS} from '../../engine/game.ts';
import {reportErr} from '../report.js';
import {$,NET,SET,buzz,snd,store,ui} from '../state.js';
import {toast} from '../table/notices.js';
import {cChgTick,cGoTick,cNudgeWatch,partyUnseated} from '../menus/party.js';
import {showHome} from '../menus/start.js';
import {render} from '../table/render.js';
import {hostSave,lobbyClosed,netApply,netAwayCheck,netLeave,wakeOn} from './play.js';
import {commUi,homeKeep,showEmote} from '../social/friends.js';
import {joinCard,joinMsg,watchEnd} from '../presence.js';
import {mReveal} from '../reveal.js';
// ================= online play (live room, host runs the game) =================
// ---- PeerJS transport: lets the game run anywhere (e.g. GitHub Pages) with plain links, no accounts.
// It mimics the small part of Claude's room API the game uses. The host's phone is the hub.
let ROOM_RESUME=false;
function peerRoomApi(){
 if(typeof window.Peer!=='function')return null;
 return{kind:'peer',join(name,asHost){return new Promise((resolve,reject)=>{
  const hostId='leaguenight-'+name.replace(/[^a-z0-9-]/g,'');
  let peer=null,mine={},list=[],hs=[],chs=[],conns=new Map(),hostConn=null,done=false,connected=false,left=false,nt=0,lastHost=0,dialT=0,remakeT=0,hbT=0;
  const myId=()=>peer&&peer.id;
  const snap=()=>asHost?[{peer:myId(),isMe:true,sameTab:true,presence:mine},...[...conns.entries()].filter(([,c])=>c.open).map(([id,c])=>({peer:id,isMe:false,sameTab:false,presence:c.pres||{}}))]
   :list.map(x=>({peer:x.peer,isMe:x.peer===myId(),sameTab:x.peer===myId(),presence:x.peer===myId()?mine:(x.presence||{})}));
  const notify=()=>{if(nt)return;nt=setTimeout(()=>{nt=0;const s=snap();hs.forEach(h=>{try{h({peers:s,joined:[],left:[],updated:[]})}catch(e){console.error(e)}})},0)};
  const setConn=v=>{if(connected===v)return;connected=v;chs.forEach(h=>{try{h(v)}catch(e){reportErr('net.conn',e)}})};
  const send=(c,m)=>{if(c&&c.open)try{c.send(m)}catch(e){}};
  const bcast=()=>{if(!asHost)return;const msg={t:'peers',list:snap().map(p=>({peer:p.peer,presence:p.presence}))};conns.forEach(c=>send(c,msg))};
  let bt=0;const bcastSoon=()=>{if(bt)return;bt=setTimeout(()=>{bt=0;bcast()},20)};
  const api={name,
   presence:async patch=>{for(const k in patch){if(patch[k]===null)delete mine[k];else mine[k]=patch[k]}mine=Object.assign({},mine);
    if(asHost){bcastSoon();notify()}else{send(hostConn,{t:'p',presence:mine});notify()}},
   peers:snap,onPeers:h=>{hs.push(h);notify();return()=>{hs=hs.filter(x=>x!==h)}},
   onConnection:h=>{chs.push(h);setTimeout(()=>h(connected),0);return()=>{chs=chs.filter(x=>x!==h)}},
   connected:()=>connected,
   leave:async()=>{left=true;clearInterval(hbT);clearTimeout(dialT);clearTimeout(remakeT);document.removeEventListener('visibilitychange',onVis);try{peer&&peer.destroy()}catch(e){}}};
  function wire(c){
   c.last=Date.now();
   c.on('data',m=>{c.last=Date.now();if(!m||typeof m!=='object')return;
    if(!asHost)lastHost=Date.now();
    if(asHost&&m.t==='p'&&m.presence&&typeof m.presence==='object'){c.pres=m.presence;notify();bcastSoon()}
    else if(!asHost&&m.t==='peers'&&Array.isArray(m.list)){list=m.list;notify()}});
   c.on('close',()=>{if(asHost){if(conns.get(c.peer)===c)conns.delete(c.peer);notify();bcastSoon()}else if(!left&&hostConn===c){hostConn=null;setConn(false);redial(1500)}});
   c.on('error',()=>{})}
  function redial(ms){clearTimeout(dialT);if(left)return;dialT=setTimeout(dial,ms)}
  function dial(){if(left)return;if(!peer||peer.destroyed){remake();return}if(peer.disconnected){try{peer.reconnect()}catch(e){}redial(2500);return}
   if(hostConn&&hostConn.open)return;
   const c=peer.connect(hostId,{reliable:true,serialization:'json'});hostConn=c;wire(c);
   const to=setTimeout(()=>{if(hostConn===c&&!c.open){try{c.close()}catch(e){}hostConn=null;redial(2500)}},9000);
   c.on('open',()=>{clearTimeout(to);lastHost=Date.now();setConn(true);send(c,{t:'p',presence:mine});if(!done){done=true;resolve(api)}})}
  function remake(){clearTimeout(remakeT);if(left)return;try{peer&&!peer.destroyed&&peer.destroy()}catch(e){}make()}
  function make(){
   peer=asHost?new Peer(hostId,{debug:0}):new Peer({debug:0});
   peer.on('open',()=>{if(asHost){setConn(true);if(!done){done=true;resolve(api)}}else dial()});
   peer.on('connection',c=>{if(!asHost){c.close();return}if(conns.size>=10){c.close();return}const old=conns.get(c.peer);if(old&&old!==c)try{old.close()}catch(e){}conns.set(c.peer,c);wire(c);c.on('open',()=>{bcastSoon();notify()})});
   peer.on('disconnected',()=>{if(left||peer.destroyed)return;setTimeout(()=>{if(!left&&peer.disconnected&&!peer.destroyed)try{peer.reconnect()}catch(e){}},1500)});
   peer.on('error',e=>{const t=e&&e.type;
    if(!done){
     if(asHost&&t==='unavailable-id'&&ROOM_RESUME){remakeT=setTimeout(remake,3000);return} // resuming: wait for the old id to free up
     done=true;try{peer.destroy()}catch(x){}reject({code:t==='peer-unavailable'?'no_host':t==='unavailable-id'?'code_taken':t==='network'||t==='server-error'||t==='socket-error'?'network':(t||'error')});return}
    if(left)return;
    if(t==='peer-unavailable'&&!asHost){setConn(false);redial(3000);return}
    if(t==='unavailable-id'&&asHost){remakeT=setTimeout(remake,3000);return}
    if(t==='network'||t==='server-error'||t==='socket-error'||t==='socket-closed'||t==='disconnected'){setConn(false);remakeT=setTimeout(()=>{if(peer.destroyed)remake();else if(peer.disconnected)try{peer.reconnect()}catch(x){remake()}},2500)}})}
  // heartbeat: notice dead links quickly (phones that sleep don't always say goodbye)
  hbT=setInterval(()=>{if(left)return;const now=Date.now();
   if(asHost){conns.forEach((c,id)=>{send(c,{t:'hb'});if(now-(c.last||now)>15000){try{c.close()}catch(e){}conns.delete(id);notify();bcastSoon()}})}
   else{send(hostConn,{t:'hb'});if(done&&now-lastHost>12000){setConn(false);if(hostConn)try{hostConn.close()}catch(e){}hostConn=null;lastHost=now;dial()}}},4000);
  function onVis(){if(document.visibilityState!=='visible'||left)return;
   if(!peer||peer.destroyed){remake();return}if(peer.disconnected)try{peer.reconnect()}catch(e){remake()}
   if(!asHost&&!(hostConn&&hostConn.open))dial()}
  document.addEventListener('visibilitychange',onVis);
  make();
  setTimeout(()=>{if(!done){done=true;left=true;clearInterval(hbT);try{peer.destroy()}catch(x){}reject({code:asHost?'network':'no_host'})}},ROOM_RESUME?60000:15000)})}}}

const IN_CLAUDE=typeof window.claude==='object'&&!!window.claude&&typeof window.claude.use==='function';
let ROOM_P=null;
// ---- Game server transport (Cloudflare). Speaks the same "room" shape as the PeerJS
// shim above, but the room on the server is the host: it runs the game and the bots.
// On flippergames.ca the game server is on the same address; elsewhere (the GitHub preview) use the build's server.
const SRV_URL=/(^|\.)flippergames\.ca$/.test(location.hostname)?`wss://${location.host}/api/league-night`:((import.meta.env&&import.meta.env.VITE_SERVER)||'');
function serverRoomApi(){return{join:(name,asHost)=>new Promise((resolve,reject)=>{
 const code=name.replace(/^ln-/,'').toUpperCase();
 let ws=null,hostPr=null,closed=false,tries=0,pingT=0,retryT=0,joinT=0,settled=false,lastMsgAt=Date.now();
 const myPr={},peersH=[],connH=[],emoH=[],failH=[],cmdQ=[];
 const wantPty=NET.ptyWant||null,wantRdy=!!NET.rdyWant,wantPub=!!NET.pubWant,wantSolo=NET.soloWant||null,wantDaily=!!NET.dailyWant,wantSlow=NET.slowWant||0;
 const peers=()=>{const a=[{peer:'me',isMe:true,presence:myPr}];if(hostPr)a.push({peer:'srv',isMe:false,presence:hostPr});return a};
 const emit=()=>{const ps=peers();peersH.forEach(h=>{try{h({peers:ps,joined:[],left:[],updated:[]})}catch(e){console.error(e)}})};
 let isUp=false;const conn=c=>{if(isUp===c)return;isUp=c;connH.forEach(h=>{try{h(c)}catch(e){reportErr('net.conn',e)}})};
 const send=o=>{if(ws&&ws.readyState===1){ws.send(JSON.stringify(o));return true}return false};
 const stop=()=>{closed=true;clearInterval(pingT);clearTimeout(retryT);clearTimeout(joinT);document.removeEventListener('visibilitychange',onVis);removeEventListener('online',onOnline)};
 const fail=(code)=>{stop();try{ws&&ws.close()}catch(e){}if(!settled){settled=true;reject({code})}else{conn(false);failH.forEach(h=>{try{h(code)}catch(e){reportErr('net.fail',e)}})}};
 const api={name,presence:async patch=>{for(const k in patch){if(patch[k]===null)delete myPr[k];else myPr[k]=patch[k]}myPr.vh=document.visibilityState==='hidden'?1:0;send({t:'pr',p:myPr})},
  peers,onPeers:h=>{peersH.push(h);if(hostPr)setTimeout(()=>{const ps=peers();try{h({peers:ps,joined:[],left:[],updated:[]})}catch(e){console.error(e)}},0);return()=>{}},
  onConnection:h=>{connH.push(h);return()=>{}},onFail:h=>{failH.push(h)},connected:()=>!!ws&&ws.readyState===1,
  // commands (start, next, again, back, leave, cover) wait for the socket; 'leave' is also fine to lose
  cmd:o=>{if(!send(o)){cmdQ.push(o);if(cmdQ.length>8)cmdQ.shift();api.resync()}},
  onEmote:h=>{emoH.push(h)},leave:async()=>{stop();try{ws&&ws.close(1000)}catch(e){}},
  resync:()=>{if(ws&&ws.readyState===1)send({t:'pr',p:myPr});else open()},
  reconnect:()=>{if(closed)return;drop();conn(false);open()},lastMsg:()=>lastMsgAt};
 // forget the current socket completely, so its late events can't touch anything
 const drop=()=>{const old=ws;ws=null;clearInterval(pingT);if(old){old.onclose=old.onmessage=old.onopen=old.onerror=null;try{old.close()}catch(e){}}};
 const later=()=>{clearTimeout(retryT);if(closed)return;const ms=Math.min(8000,500*2**tries++)*(0.75+Math.random()*0.5);retryT=setTimeout(open,ms)};
 function open(){
  if(closed)return;if(ws&&ws.readyState<=1)return; // one socket at a time
  clearTimeout(retryT);let opened=false,me;
  try{me=ws=new WebSocket(SRV_URL.replace(/^http/,'ws')+'/room/'+encodeURIComponent(code))}catch(e){if(!settled)fail('network');else later();return}
  me.onopen=()=>{if(ws!==me)return;opened=true;tries=0;lastMsgAt=Date.now();
   send({t:'pr',p:Object.assign({own:asHost&&!settled?1:0,pub:asHost&&!settled&&wantPub?1:0},asHost&&!settled&&wantSolo?{solo:wantSolo}:{},asHost&&!settled&&wantDaily?{daily:1}:{},asHost&&!settled&&wantSlow?{slow:{hrs:wantSlow}}:{},asHost&&!settled&&wantRdy?{rdy:1}:{},asHost&&!settled&&wantPty?{pty:wantPty}:{},{speed:SET.speed},myPr,{vh:document.visibilityState==='hidden'?1:0})});
   while(cmdQ.length)send(cmdQ.shift());
   conn(true);clearInterval(pingT);pingT=setInterval(()=>{if(ws!==me)return;if(Date.now()-lastMsgAt>25000){api.reconnect();return}send({t:'ping'});try{if(S.phase==='play'&&S.players&&cur()&&cur().pid===NET.myId&&!NET.slow)send({t:'vis',h:document.visibilityState==='hidden'?1:0})}catch(e){}},10000)};
  me.onmessage=e=>{if(ws!==me)return;lastMsgAt=Date.now();let m;try{m=JSON.parse(e.data)}catch(_){return}
   if(m.t==='err'){fail(m.code||'error');return}
   if(m.t==='closed'){stop();try{me.close()}catch(_){}setTimeout(lobbyClosed,0);return}
   if(m.t==='sid'||m.t==='jend'||m.t==='seated'){if(m.t==='seated'){myPr.id=m.id;delete myPr.spec}try{joinMsg(m)}catch(e){reportErr('net.join',e)}return}
   if(m.t==='unseated'){myPr.spec=1;delete myPr.id;try{partyUnseated(m)}catch(e){reportErr('net.unseat',e)}return} // LN-204: no coin in, so this phone watches the game
   if(m.t==='emo'){emoH.forEach(h=>{try{h(m.p)}catch(e){reportErr('net.emo',e)}});return}
   if(m.t==='host'){hostPr=m.p;if(!settled){settled=true;clearTimeout(joinT);resolve(api)}emit()}};
  me.onclose=()=>{if(ws!==me)return;ws=null;clearInterval(pingT);if(!opened&&!settled){fail('network');return}if(closed)return;conn(false);later()};
 }
 // back to the tab: check the line at once (a socket can look open after the phone slept or changed networks)
 function onVis(){if(document.visibilityState!=='visible'||closed)return;if(!ws||ws.readyState>1){tries=0;open();return}const t=Date.now();send({t:'ping'});setTimeout(()=>{if(!closed&&lastMsgAt<t)api.reconnect()},1500)}
 function onOnline(){if(closed)return;tries=0;api.reconnect()} // wifi <-> cellular: the old socket is usually dead
 document.addEventListener('visibilitychange',onVis);addEventListener('online',onOnline);
 // the first message must carry who we are: netConnect sets it right after join, so send it on open
 myPr.ln=1;myPr.r='g';myPr.id=NET.myId;myPr.nm=NET.myName;myPr.q=[];if(NET.spec)myPr.spec=1;
 joinT=setTimeout(()=>{if(!settled)fail('network')},15000); // never sit on "Connecting..." for ever
 open()})}}
function getRoomApi(){if(SRV_URL)return Promise.resolve(serverRoomApi());if(ROOM_P)return ROOM_P;
 ROOM_P=(async()=>{const pr=peerRoomApi();if(pr&&!IN_CLAUDE)return pr;
  if(IN_CLAUDE){try{const r=await window.claude.use('room');if(r)return r}catch(e){}}
  return pr})();return ROOM_P}
const NET_URL=((location.protocol==='https:'||location.hostname==='localhost')&&!/claude\.ai|claudeusercontent|anthropic/.test(location.hostname))?location.origin+location.pathname:'https://claude.ai/artifact/FoJw5fkn6HMR1zcdAypiNQ';
const SELF_HOSTED=NET_URL!=='https://claude.ai/artifact/FoJw5fkn6HMR1zcdAypiNQ';
const cleanName=s=>String(s||'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'').trim().slice(0,14);
function genCode(){const W=['KRAKEN','TILT','FLIPPER','BUMPER','SPINNER','ORBIT','JACKPOT','MULTIBALL','LANE','RAMP','DISCO','COMET','NUDGE','REPLAY'];return W[Math.floor(Math.random()*W.length)]+(10+Math.floor(Math.random()*90))}
const roomName=c=>'ln-'+c.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,40);
function netLobbyPlayers(){
 if(!NET.room)return[];const seen=new Set([NET.myId]);const out=[{id:NET.myId,nm:NET.myName,host:true}];
 for(const p of NET.room.peers()){const pr=p.presence||{};if(pr.r!=='g'||typeof pr.id!=='string'||seen.has(pr.id))continue;seen.add(pr.id);out.push({id:pr.id,nm:cleanName(pr.nm)||'Player'})}
 return out.slice(0,4)}
function netStatus(t){NET.status=t;if(!$('home').hidden&&(ui.home==='join'||ui.home==='lobby'))homeKeep(()=>showHome(ui.home))}
async function netConnect(code,asHost,resume,opts){
 opts=opts||{};NET.pubWant=!!opts.pub;const stale=()=>!!opts.tok&&NET.soloTok!==opts.tok; // LN-142: a solo join that gave up (offline game started, or Cancel)
 NET.status='Connecting\u2026';showHome('lobby');
 const room=await getRoomApi();
 if(stale())return false;
 if(!room){NET.fail=true;NET.failCode='';netStatus('');return false}
 let r=null;for(let tries=0;tries<3&&!r;tries++){try{r=await room.join(roomName(code),asHost)}catch(e){
  if(opts.orHost&&e&&(e.code==='no_host'||e.code==='code_taken')){asHost=e.code==='no_host';continue}
  if(asHost&&e&&e.code==='code_taken'){code=genCode();continue}if(stale())return false;NET.fail=true;NET.failCode=e&&e.code;netStatus('');return false}}
 if(stale()){if(r)r.leave().catch(()=>{});return false}
 if(!r){NET.fail=true;NET.failCode='code_taken';netStatus('');return false}
 NET.room=r;NET.code=code;NET.srv=!!SRV_URL;NET.connected=r.connected?r.connected():true;NET.dead=null;NET.downAt=0;ui.netHold=0;NET.mode=asHost&&!NET.srv?'host':'guest';NET.fail=false;wakeOn();
 if(NET.mode==='guest'&&!NET.spec)store.set('ln_guest',{code,ts:Date.now(),solo:!!(opts.solo||opts.daily)});
 if(r.onEmote)r.onEmote(showEmote);
 r.onPeers(netOnPeers,e=>{NET.status='Connection lost ('+(e&&e.code||'error')+').';toast('Online connection lost')});
 r.onConnection(c=>{const was=NET.connected;NET.connected=c;if(!c){if(!NET.downAt)NET.downAt=Date.now()}else{if(was===false&&NET.downAt&&Date.now()-NET.downAt>3000)toast('Back online');NET.downAt=0;NET.dead=null;ui.netHold=0}if(S.phase!=='setup')render();if(!c&&NET.mode==='guest'&&S.phase!=='setup')NET.status='Reconnecting\u2026'});
 if(r.onFail)r.onFail(code=>{NET.connected=false;NET.dead=code||'error';
  if(NET.spec&&(code==='unshared'||code==='nowatch')){watchEnd(code);return}
  const msg=code==='no_host'?'This lobby has closed.':code==='signin'||code==='slow_signin'?'Sign in again to keep playing this game.':'Lost the game server.';
  if(S.phase==='setup'){netLeave(true);NET.fail=true;NET.failCode=code;toast(msg);showHome('online')}else{toast(msg);render()}});
 if(NET.mode==='host'){if(!resume)netHostPresence()}else{NET.q=[];NET.seq=0;r.presence({ln:1,r:'g',id:NET.myId,nm:NET.myName,q:[]}).catch(()=>{});
  setTimeout(()=>{if(NET.mode==='guest'&&!NET.hostSeen)netStatus('No host found with code '+code+' yet. Check the code, or wait for your friend to open their game.')},9000)}
 netStatus(NET.mode==='host'||NET.srv?'':'Looking for the host\u2026');return true}
function netHostPresence(){
 if(!NET.room||NET.mode!=='host')return;
 const base={ln:1,r:'h',nm:NET.myName,code:NET.code,ak:Object.assign({},NET.ack)};
 if(S.phase==='setup')Object.assign(base,{lob:netLobbyPlayers().map(p=>({id:p.id,nm:p.nm})),bots:ui.netBots,st:null});
 else Object.assign(base,{lob:null,st:packS(),v:++NET.v,fx:NET.fx,ts:NET.toast});
 hostSave();
 NET.room.presence(base).catch(e=>{if(!NET.warned){NET.warned=1;toast('Sync problem: '+(e&&e.code||'error'))}})}
let netT=0;function netSync(){if(NET.mode!=='host'||netT)return;netT=setTimeout(()=>{netT=0;netHostPresence()},120)}
function netOnPeers(ch){
 const peers=ch.peers;NET.peerIds=new Set(peers.map(p=>p.presence&&p.presence.id).filter(Boolean));
 if(NET.mode==='host'){
  if(S.phase==='setup'){netSync();showHome('lobby');return}
  let changed=false;
  for(const p of peers){const pr=p.presence||{};if(p.isMe||pr.r!=='g'||typeof pr.id!=='string'||!Array.isArray(pr.q))continue;
   let pl=S.players.find(x=>x.pid===pr.id);
   if(!pl){const nm=cleanName(pr.nm).toLowerCase();const cand=S.players.find(x=>x.pid&&x.pid!==NET.myId&&!NET.peerIds.has(x.pid)&&x.name.toLowerCase()===nm);
    if(cand){cand.pid=pr.id;pl=cand;changed=true;if(!cand.away)toast(cand.name+' rejoined')}}
   if(pl&&pl.away){pl.away=false;pl.bot=false;toast(pl.name+' is back');changed=true}
   for(const a of pr.q.slice(-12)){if(!a||typeof a.n!=='number'||a.n<=(NET.ack[pr.id]||0))continue;NET.ack[pr.id]=a.n;if(pl&&netApply(pl,a))changed=true}}
  netAwayCheck();if(changed)render();else netSync();return}
 // guest
 const h=peers.find(p=>!p.isMe&&p.presence&&p.presence.r==='h');
 if(!h){if(NET.hostSeen&&!NET.hostGoneT)NET.hostGoneT=setTimeout(()=>{toast('The host left the game');NET.hostGone=true;if(S.phase==='setup')netStatus('The host left.');else render()},20000);return}
 clearTimeout(NET.hostGoneT);NET.hostGoneT=0;NET.hostGone=false;NET.hostSeen=true;const pr=h.presence;NET.hp=pr;if(pr.me&&!NET.spec&&pr.me!==NET.myId)NET.myId=pr.me;
 {const wl=Array.isArray(pr.wl)?pr.wl.map(x=>cleanName(String(x))).slice(0,20):[],was=(NET.wl||[]).join('|');if(wl.length>(NET.wl||[]).length&&!NET.spec&&S.phase==='play')toast(`${wl[wl.length-1]} is watching`);NET.wl=wl;const nq=Array.isArray(pr.nq)?pr.nq.map(x=>({id:String(x.id),nm:cleanName(String(x.nm||''))})):[],nqk=nq.map(x=>x.id).join('|'),nqw=(NET.nq||[]).map(x=>x.id).join('|');NET.nq=nq;NET.pg=!!pr.pg;NET.ps=Array.isArray(pr.ps)?pr.ps.map(x=>cleanName(String(x))).slice(0,8):[];if((was!==wl.join('|')||nqk!==nqw)&&S.phase!=='setup'&&!pr.st)queueMicrotask(render)} // LN-205: who's up next // LN-144: who's watching
 {const jk=JSON.stringify([pr.jq&&pr.jq.id,pr.jq&&pr.jq.n,pr.jo,pr.jids,pr.js]);if(jk!==NET.jk){NET.jk=jk;if(S.phase!=='setup')queueMicrotask(()=>{try{joinCard()}catch(e){reportErr('joinCard',e)}render()})}} // LN-145: a join ask or its seat changing redraws even when the table's state hasn't moved. The card is drawn straight away: a guest's render waits for the next animation frame, which a browser can hold back for a long time
if(pr.sn!=null)NET.sn=pr.sn;if(pr.late)toast('That tap came in after the table changed, so it was skipped.');if(pr.qs)toast('That card added a warning, so your next flip waited for you.');NET.lobOwner=pr.own||null;NET.againReq=pr.againReq||null;if(pr.lob)ui.againAsked=0;NET.pub=!!pr.pub;NET.slow=pr.slow||null;NET.soloGame=!!pr.solo;NET.skipping=!!pr.skip;NET.pok=!!pr.pok;
 {const was=NET.pty;NET.pty=pr.pty&&typeof pr.pty==='object'&&!pr.st?pr.pty:null;const go=NET.pty&&+NET.pty.go||0;if(go>0){const gu=Date.now()+go;if(!(Math.abs((NET.goUntil||0)-gu)<600)){NET.goUntil=gu;cGoTick()}}else NET.goUntil=0;if(NET.pty&&(!was||was.n!==NET.pty.n))NET.ptyNew=1;if(NET.pty&&!pr.st){const ks=NET.pty.plu&&NET.pty.plu.ks;NET.rvl0=Array.isArray(ks)&&!ks[0]?1:0}} // LN-202/204: the party between games
 if(NET.autoRdy&&NET.pty&&NET.room&&!pr.st){const me=(Array.isArray(pr.lob)?pr.lob:[]).find(x=>String(x.id)===NET.myId);if(me){NET.autoRdy=false;if(!me.rd){NET.room.cmd({t:'ready',on:1});toast('You\u2019re back in the party with your coin in.')}}} // LN-207: Join from the party bar keeps their coin in
 if(pr.st){NET.ranked=!!pr.ranked;NET.idleDl=pr.idleIn==null?null:Date.now()+pr.idleIn}
 // "your turn" ping from the table after a quiet spell (v0.57): a buzz, a chime and a note, never a bot while this page shows the game
 {const tn=pr.tn;if(tn&&tn.pid===NET.myId&&NET.tnN!==undefined&&tn.n!==NET.tnN&&!NET.spec){buzz([200,100,200]);snd('warn');ui.tnUntil=Date.now()+9000;setTimeout(()=>{try{commUi()}catch(e){}},9100);try{commUi()}catch(e){reportErr('commUi',e)}}NET.tnN=tn?tn.n:null}
 const ack=pr.ak&&pr.ak[NET.myId]||0;
 // after a refresh this phone starts counting taps from 0, but the server remembers the last tap it took from us:
 // pick up its count so new taps aren't thrown away as old ones, and renumber anything still waiting to go
 if(ack>NET.seq){const pend=NET.q.filter(a=>a.n<=NET.seq);NET.seq=ack;NET.q=[];for(const a of pend){NET.seq++;NET.q.push({...a,n:NET.seq})}if(NET.q.length)NET.room.presence({q:NET.q}).catch(()=>{})}
 NET.q=NET.q.filter(a=>a.n>ack);if(ack>=NET.seq)NET.pending=false;
 if(pr.st&&pr.v!==NET.v){
  if(NET.v==null)ui.quiet=1; // the first table this phone sees (joining, watching, or the page reloaded on coming back): draw it as it stands, without replaying the last flip or take
  NET.v=pr.v;const keepSel=S.sel&&S.phase==='play'&&!NET.pending?S.sel:[];
  const ns=decS(pr.st);if(ns.deckN!=null)ns.deck=Array(ns.deckN).fill('?');(ns.players||[]).forEach(q=>{if(q.handN!=null)q.hand=Array(q.handN).fill('?')});const mineNow=ns.players&&ns.players[ns.cur]&&ns.players[ns.cur].pid===NET.myId;
  setS(Object.assign(ns,{log:[],sel:mineNow?keepSel.filter(x=>x.z==='h'?x.i<ns.players[ns.cur].hand.length:x.i<ns.lane.length):[],tut:!!NET.tutL,tips:!!NET.tipsL,tutSeen:NET.tutSeenL,skip:false,passTo:null}));
  if(!NET.introShown&&NET.tutL&&S.phase==='play'){NET.introShown=true;ui.intro=0;ui.modal='intro'}
  if(pr.fx&&pr.fx.n!==NET.fxSeen){NET.fxSeen=pr.fx.n;if(NET.fxSeen0&&document.visibilityState!=='hidden')S.fx=pr.fx}NET.fxSeen0=true; // an effect that happened while the app was in the background isn't played when it comes back
  if(pr.ts&&pr.ts.n!==NET.tsSeen){if(NET.tsSeen!=null)toast(pr.ts.t);NET.tsSeen=pr.ts.n}
  $('home').hidden=true;ui.modal=ui.modal==='lobby'?null:ui.modal;render();
  // LN-121: the first table of a game whose first machine was random: spin through names and land on it
  if(NET.rvl0){NET.rvl0=0;if(S.phase==='play'&&!(S.mi|0)&&!ui.modal&&!NET.spec)mReveal()}
  return}
 if(!pr.st){NET.lobby=(Array.isArray(pr.lob)?pr.lob:[]).map(x=>({id:String(x.id),nm:cleanName(x.nm),rd:x.rd?1:0,off:!!x.off}));NET.rdy=!!pr.rdy;NET.lu=pr.lu||null;if(NET.rdy&&!NET.pty)NET.rvl0=NET.lu&&Array.isArray(NET.lu.ms)&&NET.lu.ms[0]>=0?0:1;NET.wait=pr.wait||null;NET.nudge=pr.nudge||null;
  if(NET.rdy){if(NET.lobOwner===NET.myId&&!ui.netMs&&NET.lu){ui.netMs=NET.lu.ms.slice();ui.netNm=NET.lu.nm}if(pr.chg>0){const nu=Date.now()+pr.chg;if(!(NET.chgUntil>nu-400)){NET.chgUntil=nu;cChgTick()}}else NET.chgUntil=0;NET.popN=pr.pop||0;const meL=NET.lobby.find(x=>x.id===NET.myId);ui.cWasReady=meL&&meL.rd?1:0;setTimeout(cNudgeWatch,0)}NET.hostName=cleanName(pr.nm);NET.lobBots=+pr.bots||0;
  if(S.phase!=='setup'){setS({phase:'setup'});NET.v=null;if(NET.pty){ui.modal=null;NET.ptyNew=0;homeKeep(()=>showHome('lobby'))}}else if(NET.ptyNew&&NET.pty){NET.ptyNew=0;if(ui.home!=='lobby')showHome('lobby')}netStatus('');}
 if(S.phase!=='setup'&&NET.lastConnDraw!==NET.connected){NET.lastConnDraw=NET.connected;render()}}
// ---- LN-131: other files change these values, and an imported value can't be assigned, so they call these setters
function setRoomResume(v){ROOM_RESUME=v}
export {IN_CLAUDE,NET_URL,ROOM_RESUME,SELF_HOSTED,SRV_URL,cleanName,genCode,netConnect,netLobbyPlayers,netSync,setRoomResume};
