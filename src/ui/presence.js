import './social/friends.js'; // load order: runs after the file before it in the old app.js
import {RC} from './report.js';
import {S,mach,setS} from '../engine/game.ts';
import {$,NET,SET,esc,ui,viewer} from './state.js';
import {toast} from './table/notices.js';
import {showModal} from './modals.js';
import {APP_V} from './version.js';
import {showHome} from './menus/start.js';
import {render} from './table/render.js';
import {netConnect} from './net/transport.js';
import {netLeave} from './net/play.js';
import {ACCT,SITE,devId} from './account.js';
import {tCity} from './tour/tour.js';
import {isStandalone} from './app.js';
// ---- live presence for the site owner's dashboard: what this phone is doing, once a minute
function hbData(){const home=!$('home').hidden;
 if(NET.spec)return{w:'watch',code:NET.code};
 const pty=NET.srv&&(NET.pty||NET.pg)?{pty:{h:NET.lobOwner===NET.myId?(NET.myName||(ACCT.user&&ACCT.user.name)||''):(NET.hostName||''),me:NET.lobOwner===NET.myId?1:0}}:{}; // LN-206: friends see "in Sam's party"
 if(NET.mode&&NET.soloSet&&!(S.phase==='setup'||home))return{w:'solo',code:NET.code,...hbGame(),...pty}; // a bot game on the server (LN-142): friends can watch it
 if(NET.mode)return S.phase==='setup'||home?{w:'lobby',code:NET.code,n:(NET.lobby||[]).length+(NET.pty?(NET.lobOwner===NET.myId?ui.netBots:NET.lobBots)|0:0),...pty}:{w:'online',code:NET.code,...hbGame(),...pty};
 if(home||!S.players||S.phase==='setup'||S.phase==='over')return{w:'menu'};
 return{w:S.players.filter(p=>!p.bot).length>1?'pass':'solo',...hbGame()}}
function hbGame(){if(!S.players||S.phase==='setup')return{};const p=viewer();let m='';try{m=mach().name}catch(e){}
 let tour=null;if(S.tour){const c=tCity(S.tour.city);tour={c:c?c.name:'',nt:(S.tour.night|0)+1}}
 return{m,mi:S.mi,nm:S.mnames?S.mnames.length:1,ball:p?Math.min(p.taken+1,3):0,sc:p?p.ms:0,n:S.players.length,bots:S.players.filter(x=>x.bot).length,...(tour?{tour}:{}),...(S.daily?{daily:1}:{})}}
// LN-143: a friend's status should update within about 5 s, so a change (machine, ball, lobby, menu) sends a heartbeat soon after
let HBK='',HBT=0,HBAT=0;
function hbSoon(){if(!SITE||ui.mini)return;let k='';try{k=JSON.stringify(Object.assign(hbData(),{sc:0}))}catch(e){return}if(k===HBK)return;HBK=k;
 if(HBT)return;const wait=Math.max(400,3000-(Date.now()-HBAT));HBT=setTimeout(()=>{HBT=0;HBAT=Date.now();hb()},wait)}
function hb(gone){if(ui.mini)return;if(!SITE)return;const body=JSON.stringify({dev:devId(),v:APP_V,d:gone?null:Object.assign(hbData(),{pwa:isStandalone()?1:0})});
 try{if(gone&&navigator.sendBeacon){navigator.sendBeacon('/api/hb',new Blob([body],{type:'application/json'}));return}fetch('/api/hb',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body}).catch(()=>{})}catch(e){}} // offline: dropped quietly
setInterval(()=>{if(document.visibilityState==='visible')hb()},60000);setTimeout(()=>hb(),1500);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')hb(true);else hb()});
// watch a table from the dashboard: flippergames.ca/league-night/#watch=CODE
function watchTable(code,nm,join){if(NET.mode&&!confirm('Leave the game you\u2019re in to watch this table?'))return;if(NET.mode)netLeave();ui.modal=null;showModal();
 NET.spec=true;NET.watchNm=nm||'';NET.sid=null;NET.wAsk=false;NET.asking=false;NET.autoJoin=join===true;NET.autoQ=join==='next';NET.myName=NET.myName||'Watcher';NET.tutL=false;NET.tipsL=false;NET.tutSeenL={};NET.introShown=true;
 Promise.resolve(netConnect(String(code).toUpperCase(),false,false,{spec:true})).then(ok=>{if(!ok&&NET.failCode==='nowatch')watchEnd('nowatch')})}
// LN-145: adding a token to a friend's game. The server says who this watcher is (sid) and whether the friend takes joiners,
// then ends the ask (jend) or gives the seat (seated); the host answers a prompt over their table.
function seatWords(js,you){if(!js)return '';const v=you?'take':'takes',t=js.take?`${v} ${esc(js.take)}\u2019s seat`:`${v} a new seat`;return you?`you ${t} and play ball 1 after ${esc(js.after)}`:`${t} and plays ball 1 after ${esc(js.after)}`}
function askToken(){if(!NET.spec||!NET.room)return;if(!NET.sid){NET.autoJoin=true;return}NET.asking=true;NET.askJs=NET.hp&&NET.hp.js;NET.room.cmd({t:'jreq'});render()}
function cancelToken(){NET.asking=false;if(NET.room)NET.room.cmd({t:'jcan'});render()}
function joinMsg(m){const nm=watchName();
 if(m.t==='sid'){NET.sid=m.id;NET.wAsk=!!m.ask;if(NET.autoQ){NET.autoQ=false;if(NET.wAsk&&NET.room){NET.room.cmd({t:'qnext'});toast(`You\u2019re up next. You\u2019ll play ${nm}\u2019s next game.`)}else toast(`${nm} isn\u2019t taking anyone into their games right now`)}if(NET.autoJoin){NET.autoJoin=false;if(NET.wAsk)setTimeout(askToken,300);else toast(`${nm} isn\u2019t taking anyone into their games right now`)}render();return}
 if(m.t==='jend'){NET.asking=false;toast(m.why==='late'?`${nm}\u2019s first ball ended, so the game can\u2019t take a token now. You can keep watching.`:m.why==='no'?`${nm} isn\u2019t letting anyone in right now. You can keep watching.`:`${nm} isn\u2019t taking anyone into their games right now`);render();return}
 if(m.t==='seated'&&m.pty){NET.spec=false;NET.asking=false;NET.myId=m.id;NET.wAsk=false;toast('You\u2019re in the next game');showHome('lobby');return}
 if(m.t==='seated'){const js=NET.askJs||(NET.hp&&NET.hp.js);NET.spec=false;NET.asking=false;NET.myId=m.id;NET.joined=true;NET.wAsk=false;
  toast('You\u2019re in. '+(js?seatWords(js,true).replace(/^y/,'Y')+'.':'Your ball 1 comes up in turn.'));render()}}
function hostAnswer(ok){const q=NET.hp&&NET.hp.jq;if(!q||!NET.room)return;NET.jqDone=q.id;NET.room.cmd({t:'jans',id:q.id,ok:!!ok});joinCard()}
// the card over the hand: the host's prompt, or the watcher's "Asking Kim..."
function joinCard(){let el=$('joinCard');const hp=NET.hp||{};const q=hp.jq;
 const host=!!(NET.mode&&!NET.spec&&q&&hp.own===NET.myId&&NET.jqDone!==q.id&&S.phase==='play');
 const ask=!!(NET.spec&&NET.asking);
 if(!host&&!ask){if(el)el.hidden=true;return}
 if(!el){el=document.createElement('div');el.id='joinCard';el.className='jcard';document.body.appendChild(el);
  el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.j==='in')hostAnswer(true);else if(b.dataset.j==='no')hostAnswer(false);else if(b.dataset.j==='cancel')cancelToken()})}
 const acts=document.querySelector('#game .actions');el.style.bottom=(acts?Math.max(0,innerHeight-acts.getBoundingClientRect().top)+12:150)+'px';
 const key=host?'h'+q.id:'a'+(hp.jids||[]).join();
 if(el.dataset.k!==key){el.dataset.k=key;
  if(host){const wl=(NET.wl||[]);el.innerHTML=`<h3>${esc(q.nm)} wants to join</h3><p>${esc(q.nm)} ${seatWords(hp.js,false)}.${wl.length?` Watching now: ${wl.map(esc).join(', ')}.`:''}</p><div class="jbtns"><button class="sec" data-j="no">Not now</button><button class="pri" data-j="in">Let in</button></div><div class="jbar"><i style="animation-duration:${Math.max(0,q.in|0)}ms"></i></div>`}
  else{const nm=watchName(),first=!hp.jids||hp.jids[0]===NET.sid;el.innerHTML=`<h3>Asking ${esc(nm)}\u2026</h3><p>Your token is in. ${first?`If ${esc(nm)} lets you in, ${seatWords(hp.js||NET.askJs,true)}.`:`${esc(nm)} is answering someone else first.`}</p><div class="jbtns"><button class="sec wide" data-j="cancel">Cancel</button></div>`}}
 el.hidden=false}
// LN-144: the friend stopped sharing (or never shared): back to the menu with a note
function watchEnd(why){const nm=NET.watchNm||'Your friend';netLeave(true);setS({phase:'setup'});showHome('main');
 toast(why==='unshared'?`${nm} stopped sharing this game`:`${nm} isn\u2019t sharing games right now`)}
function watchName(){if(NET.watchNm)return NET.watchNm;const h=(S.players||[]).find(p=>!p.bot);return h?h.name:NET.code}
(()=>{const m=/#watch=([A-Za-z0-9]{3,14})/.exec(location.hash);if(!m||!SITE)return;
 // &mini=1: one tile in the admin "watch all tables" grid: no sound, no bars, reports the score to the grid
 if(/[&#]mini=1/.test(location.hash)){ui.mini=true;RC.on=false;SET.sound=false;document.body.classList.add('mini');SET.tutDone=true}
 else history.replaceState(null,'',location.pathname);setTimeout(()=>watchTable(m[1]),ui.mini?100:600)})();
function miniReport(){if(!ui.mini||!parent||parent===window)return;let info;try{const c=S.players&&S.players[S.cur];
 info={t:'ln-watch',code:NET.code,phase:NET.hostGone?'gone':S.phase||'setup',machine:S.players&&S.phase!=='setup'?mach().name:'',mi:S.mi,nm:S.mnames?S.mnames.length:0,cur:c?c.name:'',ball:c?Math.min((c.taken||0)+1,3):0,warn:S.warn||0,
  players:(S.players||[]).map(p=>({n:p.name,ms:p.ms||0,lp:p.lp||0,bot:!!p.bot,c:p.color})),lobby:(NET.lobby||[]).map(x=>x.nm)}}catch(e){return}
 const sig=JSON.stringify(info);if(sig===ui.miniSig)return;ui.miniSig=sig;parent.postMessage(info,location.origin)}
export {askToken,hbGame,hbSoon,joinCard,joinMsg,miniReport,watchEnd,watchName,watchTable};
