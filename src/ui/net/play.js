import './transport.js'; // load order: runs after the file before it in the old app.js
import {ACTIONS,S,applyAction,botStep,canFlip,cur,setS} from '../../engine/game.ts';
import {ONLINE_DEFS} from '../../engine/challenges.ts';
import {getJSON,reportErr} from '../report.js';
import {$,NET,PCOL,SET,buzz,esc,myTurnNow,saveSet,schedule,snd,store,ui} from '../state.js';
import {newGame,objPlan,playObjAnim,toast} from '../table/notices.js';
import {showHome} from '../menus/start.js';
import {render} from '../table/render.js';
import {NET_URL,ROOM_RESUME,SELF_HOSTED,netConnect,netLobbyPlayers,netSync,setRoomResume} from './transport.js';
import {ACCT,SITE,signInBtn} from '../account.js';
import {dailySubmit} from '../challenges.js';
import {homeKeep,inviteBtn,shareToast} from '../social/friends.js';
// actions: what a player can do. Host/local applies; a guest sends.
// actions: what a player can do (rules live in the engine's ACTIONS table)
const DO=ACTIONS;
function netApply(pl,a){return applyAction(pl,a.f,a.x)}
// LN-146: flips this phone has sent that the server hasn't answered yet (each shows as a face-down card in the lane)
const FLIP_Q=3;
function pendFlips(){if(NET.mode!=='guest'||NET.spec||NET.connected===false||!NET.q||!NET.pending&&Date.now()-(NET.pendAt||0)>4000)return 0;return NET.q.filter(a=>a.f==='flip'&&a.w!=null).length}
// the tap already played the flip sound and buzz: the server's answer for it doesn't play them again
const tapFlipped=()=>NET.mode==='guest'&&Date.now()-(NET.tapFlipAt||0)<3000;
// v0.58: on a daily a refused tap isn't logged (the server replays old phones' refused Return Lanes the old way)
function act(f,...x){
 const oplan=f==='obj'?objPlan(x[0],x[1],x[2]):null;if(oplan){ui.objAnimUntil=Date.now()+oplan.dur+60;if(oplan.plan.some(m=>m.bank))ui.skipBankFx=Date.now();requestAnimationFrame(()=>playObjAnim(oplan))}
 if(ui.coachK&&S.tutSeen){S.tutSeen[S.cur+ui.coachK]=1;ui.coachK=null}
 if(NET.mode==='guest'){
  if(NET.spec)return;
  // LN-146 flip on tap: a flip on your own turn shows at once as a face-down card (sound and buzz too); its face shows when the
  // server answers. Up to FLIP_Q quick flips can wait in line; the server stops the line after a flip that adds a warning.
  const tapFlip=f==='flip'&&myTurnNow()&&canFlip()&&S.takes===0&&!S.drained&&pendFlips()<FLIP_Q;
  if(NET.hostGone||NET.spec)return;{const sig=f+JSON.stringify(x||[]);if(sig===NET.lastSig&&Date.now()-NET.lastAt<180)return;
   // the same tap again while the first is still on its way: don't queue a second one, just nudge the line (quick flips are the exception)
   if(NET.pending&&!tapFlip&&NET.q.some(a=>a.f+JSON.stringify(a.x||[])===sig)){NET.room.resync&&NET.room.resync();return}NET.lastSig=sig;NET.lastAt=Date.now()}if((NET.connected===false||NET.pending&&Date.now()-NET.pendAt>3000)&&NET.q.length){NET.room.resync&&NET.room.resync();ui.netHold=Date.now();render();return}if(f==='recapok'&&NET.tutL){NET.tutL=false;SET.tutDone=true;saveSet()}NET.seq++;NET.q.push(tapFlip?{n:NET.seq,f,x,s:NET.sn,w:S.warn||0}:{n:NET.seq,f,x,s:NET.sn});NET.q=NET.q.slice(-12);NET.pending=true;NET.pendAt=Date.now();S.sel=[];
  if(tapFlip){NET.tapFlipAt=Date.now();snd('flip');buzz(S.warn>=2?[40,60,40]:8)}
  NET.room.presence({q:NET.q}).catch(()=>{NET.pending=false});NET.retried=0;render();
  setTimeout(()=>{if(NET.pending&&NET.connected!==false&&Date.now()-NET.pendAt>=3500){NET.pending=false;render()}},3600);return}
 const p=f==='recapok'?S.players[S.recapP]:cur();if(!p)return;if(S.dlog&&S.phase==='play'){const ent=x.length?[f,JSON.parse(JSON.stringify(x))]:[f];if(applyAction(p,f,x)&&S.dlog.length<6000)S.dlog.push(ent)}else DO[f](p,...x);S.sel=[];render();if(S.dlog&&S.phase==='over')dailySubmit()}
// long-press shouldn't open the phone's copy / look-up menu on game pieces
document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea,[contenteditable],.bigcode'))e.preventDefault()});
document.addEventListener('selectstart',e=>{if(!e.target.closest||!e.target.closest('input,textarea,[contenteditable],.bigcode'))e.preventDefault()});
// Tap watchdog: if the server hasn't confirmed a tap, resend it (the server ignores repeats), then reconnect.
setInterval(()=>{if(NET.mode!=='guest'||!NET.room||!NET.pending||!NET.q.length)return;const w=Date.now()-NET.pendAt;
 if(w>800&&NET.retried===0){NET.retried=1;NET.room.resync&&NET.room.resync()}
 else if(w>2500&&NET.retried===1){NET.retried=2;NET.room.reconnect&&NET.room.reconnect();NET.pendAt=Date.now()-1000}},300);
// a guest who drops out during their turn: a bot plays for them until they're back
function netAwayCheck(){
 if(NET.mode!=='host'||S.phase!=='play')return;clearTimeout(NET.awayT);const p=cur();
 const gone=!!(p&&!p.bot&&p.pid&&p.pid!==NET.myId&&!(NET.peerIds&&NET.peerIds.has(p.pid)));
 if(!gone){NET.goneSince=0;if(S.awayPid){S.awayPid=null;netSync()}return}
 NET.goneSince=NET.goneSince||Date.now();if(S.awayPid!==p.pid){S.awayPid=p.pid;netSync()}
 const left=120000-(Date.now()-NET.goneSince);if(left>0)NET.awayT=setTimeout(()=>{render()},Math.min(left+50,30000))}
function botCover(){if(NET.srv&&NET.room){NET.room.cmd({t:'cover'});return}const p=cur();if(NET.mode!=='host'||!p||!S.awayPid||p.pid!==S.awayPid)return;p.bot=true;p.away=true;NET.goneSince=0;S.awayPid=null;toast(p.name+'\u2019s ball is played by a bot. They get their seat back when they reconnect.');render();schedule(botStep,600)}
let wakeL=null;async function wakeOn(){try{if(NET.mode&&navigator.wakeLock&&document.visibilityState==='visible'&&!wakeL){wakeL=await navigator.wakeLock.request('screen');wakeL.addEventListener('release',()=>{wakeL=null})}}catch(e){}}
function wakeOff(){try{wakeL&&wakeL.release()}catch(e){}wakeL=null}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&NET.mode)wakeOn()});
let hostSaveT=0;function hostSave(){if(NET.mode!=='host'||S.phase==='setup'||hostSaveT)return;hostSaveT=setTimeout(()=>{hostSaveT=0;try{const o={};for(const k in S)if(k!=='log'&&k!=='fx')o[k]=S[k];
 localStorage.setItem('ln_host',JSON.stringify({code:NET.code,ack:NET.ack,ts:Date.now(),S:o}))}catch(e){}},400)}
function savedOnline(){const g=store.get('ln_host',null),h=g&&Date.now()-g.ts<4*3600e3&&g.S&&g.S.phase!=='over'?g:null;const j=store.get('ln_guest',null),jj=j&&Date.now()-j.ts<4*3600e3?j:null;return{host:h,guest:jj}}
async function netResumeHost(){const g=savedOnline().host;if(!g)return;setRoomResume(true);NET.status='Re-opening your game\u2026 (this can take up to a minute)';
 const ok=await netConnect(g.code,true,true);setRoomResume(false);if(!ok)return;setS(g.S);S.log=[];NET.ack=g.ack||{};ui.recSeen=S.lastRec?S.lastRec.n:0;ui.modal=null;$('home').hidden=true;render();toast('Game re-opened. Friends reconnect on their own.');
 if(S.phase==='play'&&cur().bot)schedule(botStep,700)}
// the host picks how many machines tonight (1, 3 or 5) and, if they like, which ones; the rest are random
function lobPickHtml(){const nm=ui.netNm||3,ms=(ui.netMs||[]).filter(i=>ONLINE_DEFS[i]);
 return `<p class="sub" style="margin:6px 0 0">How many machines?</p><div class="seg">${[1,3,5].map(n=>`<button class="${nm===n?'on':''}" data-nnm="${n}">${n}</button>`).join('')}</div>
 <p class="sub" style="margin:6px 0 0">Machines <small>${ms.length?`${ms.length} of ${nm} picked${ms.length<nm?', the rest are random':''}`:'random, or tap to pick'}</small></p>
 <div class="lobms">${ONLINE_DEFS.map((m,i)=>{const k=ms.indexOf(i);return `<button class="${k>=0?'on':''}" data-nms="${i}" ${k<0&&ms.length>=nm?'disabled':''}>${k>=0?`<i>${k+1}</i>`:''}${esc(m.name)}</button>`}).join('')}</div>`}
function netStart(){
 const lob=netLobbyPlayers();const nb=Math.min(ui.netBots,4-lob.length);
 newGame(lob.map(p=>p.nm),nb);lob.forEach((p,i)=>{S.players[i].pid=p.id});NET.ack={};render()}
function netLeave(keep){{const jc=$("joinCard");if(jc)jc.hidden=true}NET.hp=null;NET.asking=false;NET.joined=false;NET.jqDone=null;
 const r=NET.room;wakeOff();if(NET.mode==='host'&&!keep)try{localStorage.removeItem('ln_host')}catch(e){}if(NET.mode==='guest'&&!keep)try{localStorage.removeItem('ln_guest')}catch(e){}ui.netMs=null;Object.assign(NET,{rvl0:0,rdy:false,lu:null,wait:null,nudge:null,popN:null,dead:null,downAt:0,connected:undefined,slow:null,slowWant:0,spec:false,soloGame:false,soloWant:null,dailyWant:false,ranked:false,idleDl:null,tnN:undefined,mode:null,room:null,code:'',v:null,hostSeen:false,hostGone:false,pending:false,q:[],ack:{},lobby:[],status:'',pty:null,pok:false,goUntil:0,nq:[],pg:false});clearTimeout(NET.awayT);clearTimeout(NET.hostGoneT);
 if(r)r.leave().catch(()=>{})}
function netShare(){
 const link=SELF_HOSTED?`${NET_URL}#join=${NET.code}`:NET_URL;const txt=SELF_HOSTED?`Join my League Night pinball game! ${link} (code ${NET.code})`:`Join my League Night pinball game! Open ${link} , tap Play online, then enter code ${NET.code}`;
 shareLink(txt,txt,'Link copied. Paste it to your friends.')}
// ---- sharing a link (v0.56, Sam): phones and tablets get the system share sheet (chat apps); a computer copies the link
// with a "Link copied" note, because the desktop share menu is no use there. If copying fails, the text shows in a field, selected.
function isDesktop(){try{const ua=navigator.userAgent||'';if(/Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua))return false;if(navigator.userAgentData&&navigator.userAgentData.mobile)return false;
 if(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)return false; // an iPad asking for the desktop site
 return matchMedia('(pointer: fine)').matches||!matchMedia('(pointer: coarse)').matches}catch(e){return false}}
function shareLink(text,copy,ok){if(navigator.share&&!isDesktop()){navigator.share({text}).catch(()=>{});return}copyText(copy||text,ok||'Link copied')}
function copyText(txt,ok){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(()=>shareToast(ok||'Copied'),()=>copyField(txt,ok))}else copyField(txt,ok)}
function copyField(txt,ok){document.querySelectorAll('.copyfld').forEach(e=>e.remove());const w=document.createElement('div');w.className='copyfld';w.setAttribute('role','dialog');w.setAttribute('aria-label','Copy this');
 w.innerHTML='<small>Copy this</small><input readonly aria-label="Text to copy"><button type="button">Done</button>';const i=w.querySelector('input');i.value=txt;w.querySelector('button').onclick=()=>w.remove();document.body.appendChild(w);i.focus();i.select();
 let done=false;try{done=document.execCommand('copy')}catch(e){}if(done){w.remove();shareToast(ok||'Copied')}}
// ---- take-your-time games: the list of your games, and the turn clock
function loadSlow(){if(!SITE||!ACCT.signedIn)return;getJSON('/api/slow').then(j=>{if(!j)return;ui.slowG=j.games||[];if(!$('home').hidden&&(ui.home==='join'||ui.home==='main'))homeKeep(()=>showHome(ui.home))})}
const hLeft=t=>{const m=Math.max(0,Math.round((t-Date.now())/60000));return m>=60?Math.floor(m/60)+'h '+(m%60)+'m':m+'m'};
function slowMine(g){return ACCT.user&&g.curUid===ACCT.user.id&&g.phase==='play'}
function lobbyClosed(){const c=NET.code;if(NET.mode)netLeave();ui.slowG=(ui.slowG||[]).filter(g=>g.code!==c);toast('The lobby was closed');showHome('play');loadSlow()}
function slowGamesHtml(){const L=(ui.slowG||[]);if(!L.length)return '';const mine=L.filter(slowMine).length;
 return `<div class="playcard slowl"><div class="pcl">Your games <span>${mine?mine+' waiting on you':'take your time'}</span></div>${L.map(g=>{const names=g.players?g.players.map(p=>p.n).join(', '):(g.names||[]).join(', ');
  const st=g.phase==='lobby'?`In the lobby \u00b7 ${(g.names||[]).length} joined`:g.phase==='over'?(()=>{const t=[...g.players].sort((a,b)=>b.lp-a.lp)[0];return 'Finished \u00b7 '+(t?esc(t.n)+' won':'')})():slowMine(g)?`<b>Your turn</b> \u00b7 ${g.due?hLeft(g.due)+' left':''}`:`Waiting on ${esc(g.cur)}${g.due?' \u00b7 '+hLeft(g.due)+' left':''}`;
  const rm=g.phase==='lobby'||g.phase==='over'?`<button class="slowx" data-h="slowhide" data-v="${esc(g.code)}" aria-label="Remove from your games">\u2715</button>`:'';
  return `<div class="slowrw"><button class="slowr${slowMine(g)?' mine':''}" data-h="slowopen" data-v="${esc(g.code)}"><span><b>${esc(names)}</b><small>${st}${g.machine&&g.phase!=='lobby'&&g.phase!=='over'?' \u00b7 '+esc(g.machine):''}</small></span><i>\u203a</i></button>${rm}</div>`}).join('')}</div>`}
function slowTag(){const c=cur(),due=NET.slow&&NET.slow.due;const mine=c&&c.pid===NET.myId;return '\u23F3 '+(mine?'YOUR TURN':esc((c&&c.name||'').toUpperCase()))+(due?' \u00b7 '+hLeft(due).toUpperCase():'')}
function slowBar(){if(!NET.slow||S.phase!=='play'||!$('home').hidden)return;const t=$('rktag');if(t)t.innerHTML=slowTag()}
setInterval(()=>{try{slowBar()}catch(e){reportErr('slowBar',e)}},30000);
function lobbyHtml(){
 if(NET.fail){const fc=NET.failCode;
  const msg=fc==='slow_signin'?['Sign in first','Take-your-time games need a League Night account, so the game can tell you when it\u2019s your turn. Sign in, then try again.']:fc==='no_host'?['No game found','Nobody is hosting code '+esc(NET.code||'')+' right now. Check the code, and make sure the host\u2019s phone has the game open.']
   :fc==='network'?['Can\u2019t reach the game server','Check your internet connection and try again.']
   :SELF_HOSTED?['Can\u2019t go online','Something blocked the connection'+(fc?' ('+esc(fc)+')':'')+'. Try again, or try another browser.']
   :['Can\u2019t go online','Live rooms here only work for people signed in to Claude who\u2019ve been invited to this game. Pass &amp; play still works on one phone.'];
  return `<div class="hw"><h1 class="ttl">${msg[0]}</h1><p class="foot" style="text-align:left">${msg[1]}</p>${fc==='slow_signin'?signInBtn():''}<button class="hb" data-h="netback">Back</button></div>`}
 if(NET.mode==='host'){const lob=netLobbyPlayers();const maxB=4-lob.length;if(ui.netBots>maxB)ui.netBots=Math.max(0,maxB);
  return `<div class="hw"><h1 class="ttl">Your game</h1><p class="sub">Friends tap Play online and enter</p><div class="bigcode">${esc(NET.code)}</div>
  <button class="hb" data-h="netshare">Share invite<small>code + link</small></button>
  <div class="lobby">${lob.map((p,i)=>`<div class="lp"><span class="dot" style="background:${PCOL[i]}"></span>${esc(p.nm)}${p.host?' <small>host</small>':''}</div>`).join('')}${lob.length<2?'<div class="lp wait">Waiting for friends to join\u2026</div>':''}</div>
  <p class="sub" style="margin:6px 0 0">Add bots?</p><div class="seg">${[0,1,2,3].map(n=>`<button class="${ui.netBots===n?'on':''}" data-nb="${n}" ${n>maxB?'disabled':''}>${n}</button>`).join('')}</div>
  <button class="hb pri" data-h="netstart" ${lob.length+ui.netBots<2?'disabled':''}>Start the night<small>${lob.length+ui.netBots} players</small></button>
  <button class="hb" data-h="netback">Cancel</button>${NET.status?`<p class="foot">${esc(NET.status)}</p>`:''}</div>`}
 if(NET.soloGame||NET.soloWant||NET.dailyWant){return `<div class="hw"><div class="spin"></div><p class="foot">${esc(NET.status||'Setting up your table\u2026')}</p><button class="hb" data-h="netback">Cancel</button></div>`}
 if(NET.spec){const lob=NET.lobby||[];return `<div class="hw"><h1 class="ttl">Watching ${esc(NET.code)}</h1><p class="sub">${NET.hostSeen?'Waiting for the table to start\u2026':'Connecting\u2026'}</p><div class="lobby">${lob.map((p,i)=>`<div class="lp"><span class="dot" style="background:${PCOL[i]}"></span>${esc(p.nm)}</div>`).join('')}</div><button class="hb" data-h="netback">Stop watching</button></div>`}
 if(NET.mode==='guest'&&NET.srv&&NET.lobOwner===NET.myId){const lob=NET.lobby||[];const maxB=4-lob.length;if(ui.netBots>maxB)ui.netBots=Math.max(0,maxB);
  return `<div class="hw"><h1 class="ttl">${NET.pub?'Public table':'Your game'}</h1>${NET.slow?`<p class="slowtag">\u23F3 Take your time \u00b7 ${NET.slow.hrs}h per turn</p>`:''}<p class="sub">${NET.slow?'Friends join with the code or an invite, even later. You can close the app and start when everyone\u2019s in.':NET.pub?'Anyone can join from Public tables. Starts on its own when 4 people are in.':'Friends tap Play online and enter'}</p><div class="bigcode">${esc(NET.code)}</div>
  <button class="hb" data-h="netshare">Share invite<small>code + link</small></button>${inviteBtn()}
  <div class="lobby">${lob.map((p,i)=>`<div class="lp"><span class="dot" style="background:${PCOL[i]}"></span>${esc(p.nm)}${p.id===NET.myId?' <small>you</small>':''}</div>`).join('')}${lob.length<2?'<div class="lp wait">Waiting for '+(NET.pub?'players':'friends')+' to join\u2026</div>':''}</div>
  <p class="foot rk">${NET.slow?'Take-your-time games aren\u2019t ranked.':ui.netBots?'Bots make this game unranked.':lob.length>=2?'Ranked game: counts for leaderboards and leagues.':'Ranked when 2+ people play with no bots.'}</p>
  <p class="sub" style="margin:6px 0 0">Add bots?</p><div class="seg">${[0,1,2,3].map(n=>`<button class="${ui.netBots===n?'on':''}" data-nb="${n}" ${n>maxB?'disabled':''}>${n}</button>`).join('')}</div>
  ${lobPickHtml()}
  <button class="hb pri" data-h="netstart" ${lob.length+ui.netBots<2?'disabled':''}>Start the night<small>${lob.length+ui.netBots} players</small></button>
  ${NET.slow?'<button class="hb" data-h="netback">Back to the menu<small>the lobby stays open</small></button><button class="linkb danger" data-h="lobclose">Close this lobby</button>':'<button class="hb" data-h="netback">Cancel</button>'}<p class="foot">The game runs on the League Night server, so it keeps going even if a phone sleeps.${NET.status?' '+esc(NET.status):''}</p></div>`}
 if(NET.mode==='guest'){const lob=NET.lobby||[];
  return `<div class="hw"><h1 class="ttl">${NET.pub?'Public table':'Joining '+esc(NET.code)}</h1>${inviteBtn()}${NET.hostSeen?`<p class="sub">${esc(NET.hostName||'The host')} will start the night soon.</p><div class="lobby">${lob.map((p,i)=>`<div class="lp"><span class="dot" style="background:${PCOL[i]}"></span>${esc(p.nm)}${p.id===NET.myId?' <small>you</small>':''}</div>`).join('')}${NET.lobBots?`<div class="lp wait">+ ${NET.lobBots} bot${NET.lobBots>1?'s':''}</div>`:''}</div>${lob.length>=4&&!lob.some(p=>p.id===NET.myId)?'<p class="foot">This game is full (4 players).</p>':''}`:'<div class="spin"></div>'}
  ${NET.status?`<p class="foot">${esc(NET.status)}</p>`:''}<button class="hb" data-h="netback">Leave</button></div>`}
 return `<div class="hw"><div class="spin"></div><p class="foot">${esc(NET.status||'Connecting\u2026')}</p><button class="hb" data-h="netback">Back</button></div>`}

export {FLIP_Q,act,botCover,copyText,hostSave,isDesktop,loadSlow,lobbyClosed,lobbyHtml,netApply,netAwayCheck,netLeave,netResumeHost,netShare,netStart,pendFlips,savedOnline,shareLink,slowBar,slowGamesHtml,slowMine,slowTag,tapFlipped,wakeOn};
