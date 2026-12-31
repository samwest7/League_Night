import '../results.js'; // load order: runs after the file before it in the old app.js
import {S} from '../../engine/game.ts';
import {getJSON} from '../report.js';
import {openOD} from '../opendoors.js';
import {$,NET,SET,esc,store,ui} from '../state.js';
import {newGame,toast} from '../table/notices.js';
import {afterOpening,showModal} from '../modals.js';
import {localStorage_has_cfg,showHome} from '../menus/start.js';
import {render} from '../table/render.js';
import {SRV_URL,genCode,netConnect} from '../net/transport.js';
import {netLeave} from '../net/play.js';
import {ACCT,SITE,acctPost,devId} from '../account.js';
import {PLAY_BOTS_ONLINE,notify} from '../results.js';
import {openDaily,softErr} from '../challenges.js';
import {ago,leagueAutoAsk,openLeague} from './friends.js';
import {isIOS,isStandalone} from '../app.js';
// ---- community: friends, invites, leagues, public tables, emotes, idle turns (flippergames.ca only)
const SOC={code:'',friends:[],requests:[],sent:[],invites:[],leagues:[],loaded:false,seenInv:{}};
const EMO=['\u{1F44D}','\u{1F525}','\u{1F62E}','\u{1F602}','\u{1F62C}','\u{1F64F}','\u{1F44B}','GG'];
const isFriend=id=>SOC.friends.some(f=>f.id===id);
function socialLoad(){if(!SITE||!ACCT.signedIn)return Promise.resolve();
 return fetch('/api/social',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).then(j=>{if(!j)return;Object.assign(SOC,j,{loaded:true});
  for(const iv of SOC.invites){if(SOC.seenInv[iv.id])continue;SOC.seenInv[iv.id]=1;if(NET.mode&&NET.code===iv.room)continue;
   notify('\u2709',iv.name+' invited you','Join their table',()=>joinInvite(iv),'inv',9000)}
  for(const r of SOC.requests){const sk='r'+r.id;if(SOC.seenInv[sk])continue;SOC.seenInv[sk]=1;notify('\u{1F91D}',r.name+' wants to be friends','Tap to see the request',()=>{ui.modal='friends';showModal()},'freq',9000)}
  const fk=JSON.stringify([frPlaying(),SOC.friends.map(f=>[f.id,f.online,f.st])]),fch=fk!==ui.frKey;ui.frKey=fk;
  if(!$('home').hidden&&(ui.home==='main'||ui.home==='tonight'&&fch))showHome(ui.home);if(['friends','leagues'].includes(ui.modal)&&(fch||ui.modal==='leagues'))showModal();
  leagueAutoAsk();friendPending()}).catch(e=>softErr(e,'social'))}
setInterval(()=>{if(document.visibilityState==='visible')socialLoad()},45000);
function joinInvite(iv){acctPost('/api/invite/drop',{id:iv.id}).catch(()=>{});SOC.invites=SOC.invites.filter(x=>x.id!==iv.id);joinTable(iv.room)}
function joinTable(code,opts){
 if(NET.mode&&!confirm('Leave the game you\u2019re in and join this table?'))return;
 if(!NET.myName)NET.myName=(ACCT.user&&ACCT.user.name)||'Player';
 NET.tutL=!SET.tutDone;NET.tipsL=NET.tutL;NET.tutSeenL={};NET.introShown=false;ui.modal=null;showModal();
 if(NET.mode)netLeave();NET.code=code;netConnect(code,!!(opts&&opts.host),false,opts)}
function friendPost(op,body){return acctPost('/api/friends',Object.assign({op},body)).then(j=>{if(j.error)toast(j.error);else if(j.sent)toast('Friend request sent');else if(j.friends)toast('You\u2019re now friends');return socialLoad().then(()=>j)})}
// live now: friends and league members playing right now (signed in)
function liveRow(x){const what=x.w==='online'?'online'+(x.m?' \u00b7 '+esc(x.m)+' ('+((x.mi|0)+1)+'/3)':''):x.w==='lobby'?'waiting for a table':x.w==='watch'?'watching a table':(x.w==='pass'?'pass & play':'solo')+(x.m?' \u00b7 '+esc(x.m)+' ('+((x.mi|0)+1)+'/3)':'');
 return `<div class="frow liverow"><span class="odot on"></span><span class="fname">${esc(x.name)}<small>${what}${x.rel==='league'?' \u00b7 league':''}</small></span>${frBtns(x,'fbtn')}</div>`}
// LN-143: friends who are playing, one dotted row each on home and Tonight, and a status line each in the Friends sheet.
// The server sends Watch and Join (and the table code) only for friends, as each friend's switches allow.
function frBtns(x,cls){return `${x.pn&&x.code?`<button class="${cls} gold" data-h="fnext" data-a="fnext" data-code="${esc(x.code)}" data-nm="${esc(x.name||'')}">Play next</button>`:''}${x.watch&&x.code?`<button class="${cls}" data-h="watch" data-a="watch" data-code="${esc(x.code)}" data-nm="${esc(x.name||'')}">Watch</button>`:''}${x.join&&x.code?(x.sj?`<button class="${cls} gold" data-h="fjoin" data-a="fjoin" data-code="${esc(x.code)}" data-nm="${esc(x.name||'')}">Join</button>`:`<button class="${cls} gold" data-h="pubjoin2" data-a="pubjoin2" data-code="${esc(x.code)}">Join</button>`):''}`}
function frPty(x){return x.pty?(x.pty.me?' \u00b7 their party':` \u00b7 in ${esc(x.pty.h)}\u2019s party`):''}
function frLine(x){const b=x.ball?` · ball ${x.ball}`:'';
 if(x.w==='menu')return 'At the menu';if(x.w==='lobby'&&x.pty)return x.pty.me?'Their party is picking the next game':`In ${esc(x.pty.h)}\u2019s party, picking the next game`;if(x.w==='lobby')return 'In a lobby'+(x.n?` (${x.n} of 4)`:'');if(x.w==='watch')return 'Watching a table';
 if(x.tour)return `City Tour · ${esc(x.tour.c)}, night ${x.tour.nt}${b}`;
 return `${x.m?esc(x.m):'Playing'}${b}${x.nm>1?` · machine ${(x.mi|0)+1} of ${x.nm}`:''}${x.w==='pass'?' · pass & play':''}${frPty(x)}`}
function frPlaying(){return SITE&&ACCT.signedIn?(SOC.live||[]).filter(x=>['online','solo','pass','lobby'].includes(x.w)).slice(0,4):[]}
function frRowsHtml(){const L=frPlaying();if(!L.length)return '';
 return `<div class="c-frs">${L.map(x=>{const head=x.w==='lobby'?(x.pty?(x.pty.me?'is hosting a party':`is in ${esc(x.pty.h)}\u2019s party`):'is in a lobby'):x.tour?'is on the City Tour':'is playing';
  const sub=x.w==='lobby'?(x.pty?'picking the next game':`${x.n||1} of 4 seats`):x.tour?`${esc(x.tour.c)} · night ${x.tour.nt}${x.ball?' · ball '+x.ball:''}`:`${x.m?esc(x.m):'a game'}${x.ball?` · ball ${x.ball} of 3`:''}${frPty(x)}`;
  return `<div class="c-live c-fr"><i></i><span class="c-frt"><b>${esc(x.name)} ${head}</b><small>${sub}${x.rel==='league'?' · league':''}</small></span><span class="c-frb">${frBtns(x,'c-mini')}</span></div>`}).join('')}</div>`}
// LN-210: friends on home, below the tiles. In your party, playing, in a party, at the menus, then on in the last 30 min (in grey),
// five rows at most. The Friends tile above (Sam, Dec 31: back as the 4th tile) opens the Friends sheet and carries the request badge. Appear offline hides a friend from all of it.
function frBadgeN(){try{return SITE&&ACCT.signedIn?SOC.requests.length+SOC.invites.length:0}catch(e){return 0}} // safe before SOC is set up
function frHomeHtml(){if(!SITE||!ACCT.signedIn)return '';const fb=SOC.requests.length+SOC.invites.length,badge=fb?` <span class="c-badge">${fb}</span>`:'';
 if(!SOC.friends.length)return `<div class="c-frs"><div class="c-live c-fr c-fadd"><span class="c-frt"><b>Friends</b><small>Add friends to see who\u2019s on and invite them</small></span><span class="c-frb"><button class="c-mini" data-h="friends">Add${badge}</button></span></div></div>`;
 const live=SOC.live||[],now=Date.now(),party=NET.srv&&NET.room&&NET.pty?new Set((NET.lobby||[]).map(x=>x.id)):new Set(),rows=[],seen=new Set();
 const inv=f=>SRV_URL&&!(NET.mode&&!NET.pty)?`<button class="c-mini" data-h="fhinv" data-id="${f.id}" data-nm="${esc(f.name)}">Invite</button>`:'';
 const row=(o,x,head,sub,btn,dim)=>rows.push({o,h:`<div class="c-live c-fr${dim?' c-frdim':''}"><i></i><span class="c-frt"><b>${esc(x.name)}${head}</b><small>${sub}</small></span><span class="c-frb">${btn||''}</span></div>`});
 const play=(x,o)=>{if(x.w==='lobby'){if(x.pty)row(2,x,x.pty.me?' is hosting a party':` is in ${esc(x.pty.h)}\u2019s party`,'picking the next game',frBtns(x,'c-mini'));else row(2.5,x,' is in a lobby',`${x.n||1} of 4 seats`,frBtns(x,'c-mini'));return}
  row(o,x,x.tour?' is on the City Tour':' is playing',(x.tour?`${esc(x.tour.c)} \u00b7 night ${x.tour.nt}${x.ball?' \u00b7 ball '+x.ball:''}`:`${x.m?esc(x.m):'a game'}${x.ball?` \u00b7 ball ${x.ball} of 3`:''}`)+frPty(x)+(x.rel==='league'?' \u00b7 league':''),frBtns(x,'c-mini'))};
 SOC.friends.forEach(f=>{const x=live.find(l=>l.id===f.id),st=f.st||{};seen.add(f.id);
  if(party.has('u'+f.id)){row(0,f,' is in your party',NET.lobOwner===NET.myId?'at your table':'picking the next game');return}
  if(x&&['online','solo','pass','lobby'].includes(x.w)){play(x,1);return}
  if(f.online&&st.w&&!['menu','watch'].includes(st.w)){row(1.5,f,' is playing',frLine(st));return}
  if(f.online){row(3,f,st.w==='watch'?' is watching a table':' is at the menus','online now',inv(f));return}
  if(f.seen&&now-f.seen<30*60000)row(4,f,`, on ${ago(f.seen)}`,'not in a game',inv(f),true)});
 live.forEach(x=>{if(!seen.has(x.id)&&['online','solo','pass','lobby'].includes(x.w))play(x,1.2)}); // league members playing
 const L=rows.sort((a,b)=>a.o-b.o).slice(0,5);
 return `<div class="c-frs">${L.length?L.map(r=>r.h).join(''):'<div class="c-live c-frnone c-frdim"><i></i><span class="c-frt"><b>No friends on right now</b><small>Invite one from Friends</small></span></div>'}</div>`}
function liveHtml(){if(!SITE||!ACCT.signedIn)return '';const L=(SOC.live||[]).slice(0,5);const pub=(ui.pubN|0);
 if(!L.length&&!pub)return '';
 return `<div class="livebox"><div class="lvh"><span class="lvdot"></span>Live now</div>${L.map(liveRow).join('')}${pub?`<button class="linkb" data-h="online">${pub} public table${pub>1?'s':''} open \u2192</button>`:''}</div>`}
function pubCount(){if(!SITE||!SRV_URL)return;getJSON('/api/tables').then(j=>{if(!j)return;const n=(j.tables||[]).length;if(n!==ui.pubN){ui.pubN=n;if(!$('home').hidden&&ui.home==='main')showHome('main')}})}
setInterval(()=>{if(document.visibilityState==='visible'&&!$('home').hidden&&ui.home==='main'){pubCount()}},20000);
// friends' status (LN-143): every 4 s while home, Tonight or the Friends sheet shows and a friend is online, else every 20 s there
let SOCAT=0;setInterval(()=>{if(document.visibilityState!=='visible'||!ACCT.signedIn)return;const on=!$('home').hidden&&['main','tonight'].includes(ui.home)||ui.modal==='friends';if(!on)return;
 if(Date.now()-SOCAT>=(SOC.friends.some(f=>f.online)?4000:20000)){SOCAT=Date.now();socialLoad()}},2000);setTimeout(pubCount,1200);
// friend links: flippergames.ca/league-night/?friend=CODE
(()=>{try{const q=new URLSearchParams(location.search);const f=q.get('friend');if(f){store.set('ln_fpend',f.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8));store.set('ln_fpendk',String(q.get('k')||'').replace(/[^a-f0-9]/g,'').slice(0,12));history.replaceState(null,'',location.pathname+location.hash)}}catch(e){}})();
function friendPending(){const c=store.get('ln_fpend','');if(!c||!SITE)return;if(!ACCT.signedIn){if(!ui.fpendSaid){ui.fpendSaid=1;afterOpening(()=>toast('Friend link saved. Sign in from the menu to add them.'))}return}
 const k=store.get('ln_fpendk','');store.set('ln_fpend','');store.set('ln_fpendk','');if(c===SOC.code)return;friendPost('add',{code:c,k}).then(()=>{ui.modal='friends';showModal()})}
// push notifications (Android, desktop, and iPhone once the game is on the home screen)
const PUSH={ok:false,on:false,key:'',groups:null};
// LN-123: the five alert groups, saved with the account (server/notify.js holds the same defaults)
const PUSH_GROUPS=[['friends','Friends and invites','Friend requests, new friends and invites to a table',true],['slow','Slow games','Your turn, when everyone is waiting on you, and game over',true],['streak','Daily streak','A reminder at 7 PM when your streak is about to end',true],['od','Open Doors','Monday\u2019s machines, an hour before league night, and results',true],['lb','Leaderboard','When a friend passes your score on the weekly board, at most once a day',false]];
const pushGroups=()=>{const g={};PUSH_GROUPS.forEach(([k,,,d])=>{g[k]=PUSH.groups&&typeof PUSH.groups[k]==='boolean'?PUSH.groups[k]:d});return g};
const pushBlocked=()=>{try{return Notification.permission==='denied'}catch(e){return false}};
// redraw whatever shows notification controls: an open modal, or the Profile screen
function pushRedraw(){if(ui.modal)showModal();else if(ui.home==='profile'&&!$('home').hidden)showHome('profile')}
function pushSupported(){return SITE&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
function pushCheck(){if(!pushSupported()||!ACCT.signedIn)return;fetch('/api/push/key',{credentials:'same-origin'}).then(r=>r.json()).then(async j=>{PUSH.key=j.key;if(j.groups)PUSH.groups=j.groups;
 const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();PUSH.on=!!sub&&Notification.permission==='granted';PUSH.ok=true;
 if(sub&&PUSH.on)acctPost('/api/push/sub',{sub:sub.toJSON()}).catch(()=>{});if(['friends','settings'].includes(ui.modal))showModal()}).catch(e=>softErr(e,'push'))}
async function pushEnable(){try{const perm=await Notification.requestPermission();if(perm!=='granted'){toast('Notifications are blocked. You can allow them in your browser\u2019s site settings.');return}
 const reg=await navigator.serviceWorker.ready;const sub=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlB64(PUSH.key)});
 const j=await acctPost('/api/push/sub',{sub:sub.toJSON()});if(j.error){toast(j.error);return}PUSH.on=true;toast('Notifications on');pushRedraw()}catch(e){toast('Couldn\u2019t turn on notifications'+(e&&e.message?': '+e.message:''))}}
async function pushDisable(){try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub){await acctPost('/api/push/unsub',{sub:sub.toJSON()});await sub.unsubscribe()}PUSH.on=false;toast('Notifications off');pushRedraw()}catch(e){}}
function urlB64(s){const p='='.repeat((4-s.length%4)%4);const b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))}
// The Friends card and line (LN-193). at = the click attribute: 'a' in a modal, 'h' on the Profile screen.
function pushHtml(at='a'){if(!SITE||!ACCT.signedIn)return '';
 if(!pushSupported())return isIOS()&&!isStandalone()?'<p class="lbnote pushn">To get notified about invites on iPhone, add League Night to your home screen first (Share, then Add to Home Screen) and open it from there.</p>':'';
 if(PUSH.on){const none=!Object.values(pushGroups()).some(Boolean);return `<p class="lbnote pushn">\u{1F514} ${none?'Notifications are on, all groups off.':'Notifications are on.'} <button class="linkb inl" data-${at}="pushset">Choose which</button></p>`}
 return `<div class="pushc"><span>\u{1F514} Get alerts for invites, your turn in slow games, your streak and Open Doors. Choose which in Settings.</span><button class="fbtn pri" data-${at}="pushon">Turn on</button></div>`}
// The Notifications section in Settings (LN-192), above Account
function pushSetHtml(){if(!SITE)return '';const hd='<div class="sethd" id="setnotif">Notifications</div>';
 if(!pushSupported())return isIOS()&&!isStandalone()?hd+'<p class="lbnote">To get notifications on iPhone, add League Night to your home screen first (Share, then Add to Home Screen) and open it from there.</p>':'';
 if(!ACCT.signedIn)return hd+'<p class="lbnote">Sign in to get notifications.</p>';
 const blk=!PUSH.on&&pushBlocked(),g=pushGroups();
 const phone=`<div class="setrow"><span>Notifications on this phone<small>${blk?'Your browser has blocked League Night\u2019s notifications. Allow them in your browser\u2019s site settings for flippergames.ca, then turn this on.':'Turn this off to stop every alert on this phone'}</small></span><button class="tog${PUSH.on?' on':''}" data-a="${PUSH.on?'pushoff':'pushon'}">${PUSH.on?'On':'Off'}</button></div>`;
 return hd+phone+PUSH_GROUPS.map(([k,l,d])=>`<div class="setrow${PUSH.on?'':' dim'}"><span>${l}<small>${d}</small></span><button class="tog${g[k]?' on':''}" data-ng="${k}">${g[k]?'On':'Off'}</button></div>`).join('')}
// one group switch: shows the change at once, saves it to the account, and puts it back if the save fails
function pushGroupSet(k){const g=pushGroups(),was=g[k];PUSH.groups=Object.assign(g,{[k]:!was});showModal();
 const back=()=>{PUSH.groups=Object.assign(pushGroups(),{[k]:was});showModal();toast('Couldn\u2019t save that. Try again in a moment.')};
 acctPost('/api/push/prefs',{groups:{[k]:!was}}).then(j=>{if(j&&j.groups){PUSH.groups=j.groups;if(ui.modal==='settings')showModal()}else back()}).catch(back)}
// Choose which: Settings, scrolled to Notifications
function pushOpenSettings(){ui.modal='settings';showModal();setTimeout(()=>{const el=$('setnotif');if(el&&el.scrollIntoView)el.scrollIntoView({block:'start'})},80)}
try{navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.t==='open'){const u=new URL(e.data.url);openFromUrl(u.searchParams)}})}catch(e){}
async function acctReady(ms=4000){const t=Date.now();while(SITE&&!ACCT.checked&&Date.now()-t<ms)await new Promise(r=>setTimeout(r,100))}
function openLeaders(tab){ui.lbTab=tab;ui.lb=null;ui.modal='leaders';showModal();fetch('/api/leaderboard',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.lb=j;if(ui.modal==='leaders')showModal()}).catch(()=>{ui.lb={err:1};if(ui.modal==='leaders')showModal()})}
function openFromUrl(q){if(q.get('open')==='lb'){acctReady().then(()=>openLeaders(q.get('tab')==='friends'?'f':'e'));return}if(q.get('open')==='league'&&q.get('slug')){openLeague(q.get('slug'));return}if(q.get('open')==='od'){openOD(q.get('slug')||'flippins');return}if(q.get('open')==='daily'){openDaily();return}const j=q.get('join');if(j&&/^[A-Za-z0-9]{3,14}$/.test(j)){acctReady().then(()=>joinTable(j.toUpperCase()));return}if(q.get('open')==='friends'){ui.modal='friends';showModal();socialLoad()}}
(()=>{try{const q=new URLSearchParams(location.search);if(q.get('join')||q.get('open')){const qq=new URLSearchParams(q);history.replaceState(null,'',location.pathname+location.hash);setTimeout(()=>openFromUrl(qq),900)}}catch(e){}})();
// ---- solo games on the game server (online by default, offline fallback)
// LN-142: the server has SOLO_WAIT_MS to answer; after that the same night starts on the phone as an offline game (no prompt),
// and a late answer from the server is dropped. set = {ms: machine keys, o: table settings}; offline() starts the night on the phone.
const SOLO_WAIT_MS=5000;
const soloOnServer=()=>PLAY_BOTS_ONLINE&&SITE&&!!SRV_URL&&!!SET.tutDone&&!localStorage_has_cfg()&&!store.get('ln_localbots',0); // ln_localbots: the walkthrough checks that drive a phone game; the first game and the machine editor's custom machines stay on the phone
const tableOpts=()=>({bank:!!SET.bank,anyTime:SET.anyTime!==false,modeBonus:SET.modeBonus!==false,keepBonus:!!SET.keepBonus});
function goOffline(offline){offline();if(S.players){S.offline=1;render()}}
function startServerSolo(bots,set,offline){offline=offline||(()=>newGame(['You'],bots));
 if(!soloOnServer())return false;
 if(navigator.onLine===false){goOffline(offline);return true}
 NET.myName=(ACCT.signedIn&&ACCT.user&&ACCT.user.name)||NET.myName||'You';NET.tutL=!SET.tutDone;NET.tipsL=NET.tutL;NET.tutSeenL={};NET.introShown=false;
 const tok=NET.soloTok=(NET.soloTok||0)+1;
 NET.soloWant=Object.assign({bots,dev:devId()},set||{});NET.soloSet={bots,tn:!!(set&&set.ms)};NET.status='Setting up your table\u2026';
 const fall=()=>{if(NET.soloTok!==tok)return;NET.soloTok++;NET.soloWant=null;NET.fail=false;netLeave();goOffline(offline)};
 const t=setTimeout(fall,SOLO_WAIT_MS);
 netConnect(genCode(),true,false,{solo:true,tok}).then(ok=>{clearTimeout(t);if(NET.soloTok!==tok)return;NET.soloWant=null;if(!ok)fall()});return true}
function leaveNote(){if(!NET.mode||NET.spec||!S.players)return '';const hum=S.players.filter(p=>p.pid&&!p.left).length;
 return `<p class="lbnote" style="text-align:center">${hum<=1?'Leaving a game against bots costs nothing.':NET.ranked?'Leaving a ranked game counts as last place and lowers your rating.':'Casual game: leaving costs nothing, a bot takes your seat.'}</p>`}
function ratingHtml(){const r=S.rating&&S.rating[NET.myId];if(!r)return NET.mode&&NET.ranked?'<p class="lbnote">Ranked game: rating updates in a moment\u2026</p>':'';return `<p class="rateln">Rating <b>${r.r}</b> <span class="${r.d>=0?'up':'dn'}">${r.d>=0?'+':''}${r.d}</span></p>`}
export {EMO,PUSH,SOC,frBadgeN,frBtns,frHomeHtml,frLine,frRowsHtml,friendPending,friendPost,isFriend,joinTable,leaveNote,liveRow,openLeaders,pushCheck,pushDisable,pushEnable,pushGroupSet,pushHtml,pushOpenSettings,pushSetHtml,ratingHtml,socialLoad,startServerSolo,tableOpts};
