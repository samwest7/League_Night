import './changes.js'; // load order: runs after the file before it in the old app.js
import {LOCKED} from '../../engine/opendoors.ts';
import {M,NAMES,S} from '../../engine/game.ts';
import {ONLINE_DEFS} from '../../engine/challenges.ts';
import {TOUR_ON} from '../em/em.js';
import {audioOut,playKit,withAudio} from '../audio.js';
import {odHomeHtml} from '../opendoors.js';
import {reportErr} from '../report.js';
import {$,NET,PCOL,PF,PK,SET,esc,saveSet,store,ui} from '../state.js';
import {APP_V} from '../version.js';
import {cMachinesHtml,cRefresh,mStats,ordN,qCardHtml} from './machines.js';
import {lineIc,posterHtml} from './poster.js';
import {soloBack,soloBackCard} from './party.js';
import {ptyLineup,showHome} from './start.js';
import {SRV_URL} from '../net/transport.js';
import {savedOnline,slowGamesHtml,slowMine} from '../net/play.js';
import {ACCT,SITE,signInBtn} from '../account.js';
import {SOC,frBadgeN,frHomeHtml,frLine,frRowsHtml} from '../social/community.js';
import {loadTables} from '../social/friends.js';
import {TOUR,tCity,tourHomeSub} from '../tour/tour.js';
import {ALL_DEFS,ED2_BY,bName,barWall,cabSvg,freePlayList,onIdx,wallEntry} from '../tour/barwall.js';
import {installHtml} from '../app.js';
// ================= Menus (direction C: the Tonight card) =================
// Home -> Tonight (machines on top, Random by default) -> Insert coin -> Press start.
// Online lobbies made here are "ready-up" lobbies: every person coins in before the host can start.
const TN_KEY='ln_tonight';
// v0.56 (Sam's Tonight "A"): Quick Play is always one machine vs bots (q: the picked machine, null = random; bots 1-3, default 1).
// Play with people (who: pass, online, quick) keeps 1, 3 or 5 machines in n and slots.
const tnKey=k=>typeof k==='string'&&/^o:/.test(k)&&ED2_BY[k.slice(2)]?ED2_BY[k.slice(2)].key:k;
// v0.61: credits won from a Special (EM / SS machines) wait on this phone, like a coin already in: the coin bar shows them and
// PRESS START spends one instead of a coin. Device only: never sent anywhere, never part of a score or a replay.
const SPC_KEY='ln_spcr';
const spcBank=()=>Math.max(0,store.get(SPC_KEY,0)|0);
function spcBankAdd(n){store.set(SPC_KEY,Math.min(99,spcBank()+n))}
function spcBankUse(){const b=spcBank();if(b>0)store.set(SPC_KEY,b-1);return b>0}
const crN=t=>(t.coin|0)+spcBank(),coinIn=t=>crN(t)>0;
// LN-209 (v0.66): Tonight is the table. n is 1, 3 or 5 machines (1 = the machine card, q), seats are you, people on this phone
// (ps, pass & play) and bots (0 to 3). Who ('online' or 'quick') is only for More options and Play strangers.
function tnGet(){const t=ui.tn||(ui.tn=(()=>{const sv=store.get(TN_KEY,{})||{},o=Object.assign({n:1,slots:[],who:'online',bots:1,coin:0,q:null,ps:[]},sv);if(!sv.v){o.bots=1}if(!sv.v||sv.v<3){o.n=1;o.bots=Math.max(1,o.bots|0)}return o})());
 t.n=[1,3,5].includes(t.n)?t.n:1;t.slots=(t.slots||[]).slice(0,5).map(tnKey);t.q=typeof t.q==='string'?tnKey(t.q):null;if(!['online','quick'].includes(t.who))t.who='online';
 t.ps=(Array.isArray(t.ps)?t.ps:[]).filter(x=>typeof x==='string').slice(0,3).map(x=>x.slice(0,14));t.bots=Math.max(0,Math.min(3-t.ps.length,t.bots|0));return t}
function tnSave(){const t=tnGet();store.set(TN_KEY,{v:3,n:t.n,slots:t.slots,who:t.who,bots:t.bots,q:t.q,ps:t.ps})}
const tnEntries=()=>ALL_DEFS().map(wallEntry);
const tnEntry=k=>tnEntries().find(e=>e.key===k)||null;
// online tables only use the original four machines until the server takes tour decks
const tnOnline=()=>{if(ui.cPickQ&&!ui.cPickLob)return false;if(NET.pty&&NET.srv&&NET.room)return false; // LN-203: a party plays any machine the host has
 const w=tnGet().who;return w==='online'||w==='quick'||!!(NET.srv&&NET.room&&NET.rdy)};
function tnList(){const t=tnGet();if(tnOnline())return ONLINE_DEFS.map(wallEntry);const L=freePlayList();for(const k of t.slots.concat(t.q?[t.q]:[]))if(k&&!mLocked(k)&&!L.some(e=>e.key===k)){const e=tnEntry(k);if(e)L.push(e)}return L}
const C_I={
 bots:`<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="5" y="9" width="20" height="16" rx="5" fill="#a9d3cf" stroke="#1d2340" stroke-width="2.5"/><circle cx="11" cy="16" r="2.4" fill="#1d2340"/><circle cx="19" cy="16" r="2.4" fill="#1d2340"/><path d="M11 21h8" stroke="#1d2340" stroke-width="2"/><path d="M15 9V4" stroke="#1d2340" stroke-width="2.5"/><circle cx="15" cy="4" r="2.4" fill="#c8321f" stroke="#1d2340" stroke-width="1.6"/></svg>`,
 pass:`<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="9" y="3" width="12" height="22" rx="3" fill="#fff8e6" stroke="#1d2340" stroke-width="2.5"/><path d="M3 21c4 0 5 3 9 3M27 21c-4 0-5 3-9 3" stroke="#1d2340" stroke-width="2.5" fill="none" stroke-linecap="round"/><rect x="12" y="7" width="6" height="8" rx="1" fill="#f3b530"/></svg>`,
 online:`<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="2" y="7" width="10" height="17" rx="2.5" fill="#fff8e6" stroke="#1d2340" stroke-width="2.3"/><rect x="18" y="7" width="10" height="17" rx="2.5" fill="#fff8e6" stroke="#1d2340" stroke-width="2.3"/><path d="M12 12q3-4 6 0M12 18q3 4 6 0" stroke="#c8321f" stroke-width="2.2" fill="none"/></svg>`,
 quick:`<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><path d="M17 2 6 17h8l-2 11 12-16h-8z" fill="#f3b530" stroke="#1d2340" stroke-width="2.3" stroke-linejoin="round"/></svg>`,
 machines:`<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><rect x="7" y="2" width="14" height="10" rx="1.5" fill="#c8321f" stroke="#1d2340" stroke-width="2.2"/><path d="M6 12h16l3 8H3z" fill="#a9d3cf" stroke="#1d2340" stroke-width="2.2" stroke-linejoin="round"/><path d="M5 20v6M23 20v6" stroke="#1d2340" stroke-width="2.4"/></svg>`,
 friends:`<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="10" cy="9" r="4.5" fill="#f3b530" stroke="#1d2340" stroke-width="2.2"/><circle cx="19" cy="10" r="3.8" fill="#a9d3cf" stroke="#1d2340" stroke-width="2.2"/><path d="M2 25c0-6 4-9 8-9s8 3 8 9zM16 17c5-1 10 2 10 8h-6" fill="#fff8e6" stroke="#1d2340" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
 leagues:`<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path d="M5 3h18v12c0 5-4 9-9 10-5-1-9-5-9-10z" fill="#17777a" stroke="#1d2340" stroke-width="2.2"/><path d="M14 8l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#f3b530" stroke="#1d2340" stroke-width="1.3"/></svg>`,
 trophy:`<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path d="M8 3h12v6a6 6 0 0 1-12 0z" fill="#f3b530" stroke="#1d2340" stroke-width="2.2"/><path d="M8 5H3c0 4 2 6 5 6M20 5h5c0 4-2 6-5 6" fill="none" stroke="#1d2340" stroke-width="2.2"/><path d="M14 15v5M9 25h10l-1-5h-8z" fill="#c8321f" stroke="#1d2340" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
 gear:`<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="5" stroke-dasharray="3.2 2.3"/><circle cx="11" cy="11" r="5" fill="var(--paper)" stroke="currentColor" stroke-width="2.2"/></svg>`,
 cal:`<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="3" y="5" width="24" height="22" rx="3" fill="#fff8e6" stroke="#1d2340" stroke-width="2.3"/><path d="M3 11h24" stroke="#1d2340" stroke-width="2.3"/><path d="M9 2v6M21 2v6" stroke="#1d2340" stroke-width="2.3"/><text x="15" y="24" text-anchor="middle" font-family="Alfa Slab One,serif" font-size="11" fill="#c8321f">${new Date().getDate()}</text></svg>`,
 key:`<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="1.5" y="8" width="27" height="15" rx="4" fill="#fff8e6" stroke="#1d2340" stroke-width="2.3"/><text x="15" y="19" text-anchor="middle" font-family="Alfa Slab One,serif" font-size="7.5" textLength="20" lengthAdjust="spacingAndGlyphs" fill="#1d2340">CODE</text></svg>`,
 // Quick Play's random machine: a cabinet silhouette with a ?
 qmach:`<svg width="54" height="54" viewBox="0 0 64 64" aria-hidden="true"><path d="M14 6h36a3 3 0 0 1 3 3v19H11V9a3 3 0 0 1 3-3z" fill="#1d2340"/><rect x="17" y="11" width="30" height="13" rx="2" fill="#2b3566"/><text x="32" y="22" text-anchor="middle" font-family="Alfa Slab One, serif" font-size="12" fill="#f2b632">?</text><path d="M8 30h48l-5 26H13z" fill="#1d2340"/><rect x="16" y="56" width="5" height="6" fill="#1d2340"/><rect x="43" y="56" width="5" height="6" fill="#1d2340"/><circle cx="24" cy="42" r="2.5" fill="#f2b632"/><circle cx="40" cy="42" r="2.5" fill="#f2b632"/></svg>`,
 link:`<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="#1d2340" stroke-width="2.6" aria-hidden="true"><rect x="3" y="8" width="10" height="14" rx="3"/><rect x="17" y="8" width="10" height="14" rx="3"/><path d="M11 15h8" stroke="#c9321f"/></svg>`};
function cDice(n,size){const p={1:[[50,50]],2:[[28,28],[72,72]],3:[[25,25],[50,50],[75,75]],4:[[28,28],[72,28],[28,72],[72,72]],5:[[26,26],[74,26],[50,50],[26,74],[74,74]],6:[[28,24],[72,24],[28,50],[72,50],[28,76],[72,76]]}[n];
 return `<span class="c-dice" style="width:${size}px;height:${size}px">${p.map(([x,y])=>`<i style="left:calc(${x}% - 3.5px);top:calc(${y}% - 3.5px)"></i>`).join('')}</span>`}
const cGc=name=>{const b=(ui.mbC||{})[name];return b&&b.gc?'GC '+esc(b.gc.ini||'')+' '+PK(b.gc.s,name):''};
const cShort=s=>s>=1e9?(s/1e9).toFixed(1).replace(/\.0$/,'')+'B':s>=1e6?(s/1e6).toFixed(s>=1e7?1:2).replace(/\.?0+$/,'')+'M':s>=1e3?Math.round(s/1e3)+'K':String(s|0);
function cSlot(k,i,o){o=o||{};if(!k)return o.q?`<button class="c-slot rnd c-qslot" data-cslot="0" data-cq="1"><div class="gl">${C_I.qmach}</div><div class="nm">Random machine</div><div class="gc">tap to pick one</div></button>`:o.go>0&&i===0?`<button class="c-slot rnd glow" data-cslot="${i}" ${o.ro?'data-ro="1"':''}><span class="no">${i+1}</span><div class="gl">${C_I.qmach}</div><div class="nm">Mystery machine</div><div class="gc">revealed in ${o.go}\u2026</div></button>`:`<button class="c-slot rnd" data-cslot="${i}" ${o.ro?'data-ro="1"':''}><span class="no">${i+1}</span><div class="gl">${cDice([5,3,6,2,4][i%5],34)}</div><div class="nm">Random</div><div class="gc">${o.ro?'set by host':'tap to pick'}</div></button>`;
 const e=tnEntry(k);if(!e)return cSlot(null,i,o);
 return `<button class="c-slot${o.q?' c-qslot':''}" data-cslot="${i}" ${o.q?'data-cq="1"':''} ${o.ro?'data-ro="1"':''} style="--mc:${e.col}">${o.q?'':`<span class="no">${i+1}</span>`}<div class="gl">${cabSvg(e)}</div><div class="nm">${esc(e.name)}</div><div class="gc">${cGc(bName(e.def))||esc(e.year+' \u00b7 '+({em:'EM',ss:'Solid state',dmd:'Dot matrix',modern:'Modern'}[e.era]||''))}</div></button>`}
function cSlots(keys,n,o){return `<div class="c-slots n${n}">${Array.from({length:n},(_,i)=>cSlot(keys[i],i,o)).join('')}</div>`}
function cSeg(opts,on,attr){return `<div class="c-seg">${opts.map(([v,l,dis])=>`<button class="${v===on?'on':''}" ${attr}="${v}" ${dis?'disabled':''}>${l}</button>`).join('')}</div>`}
function cCoinbar(o){const cr=o.credits||0;
 return `<div class="c-coinbar"><span class="c-coin" id="ccoin"></span><div class="c-plate${cr?' lit':''}"></div><div class="c-credits"><small>CREDITS</small><b>${cr}</b>${o.sub?`<em>${o.sub}</em>`:''}</div><button class="c-coinbtn${o.start?' start':''}${o.pulse?' pulse':''}${o.quiet?' quiet':''}" data-h="${o.h||'ccoin'}" ${o.dis?'disabled':''}>${o.label||'INSERT COIN'}</button></div>`}
// the coin: a clink and a drop, only on a real tap
function cCoinFx(){try{const el=$('ccoin');if(el){el.classList.remove('drop');void el.offsetWidth;el.classList.add('drop')}}catch(e){}
 if(!SET.sound)return;withAudio(AC=>{const t=AC.currentTime;
  [[2637,0],[3520,.05],[1760,.16]].forEach(([f,d])=>{const o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(0,t+d);g.gain.linearRampToValueAtTime(.09,t+d+.004);g.gain.exponentialRampToValueAtTime(.0001,t+d+.25);o.connect(g);g.connect(audioOut());o.start(t+d);o.stop(t+d+.3)})})}
function cStartFx(){if(!SET.sound)return;if(window.LeagueNight)playKit('special')}
// high score tops for the slots (one batch call per visit)
function cLoadTops(){if(!SITE||ui.mbCt&&Date.now()-ui.mbCt<120000)return;ui.mbCt=Date.now();const names=[...new Set(ALL_DEFS().map(bName))];
 Promise.all(names.map(n=>fetch('/api/mboard?m='+encodeURIComponent(n),{credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null))).then(L=>{ui.mbC={};L.forEach((j,i)=>{if(!j||!Array.isArray(j.top))return;const gc=j.top[0];ui.mbC[names[i]]={gc:gc?{ini:String(gc.ini||gc.name||'').replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase(),s:gc.score||0}:null,rank:j.rank||0,best:j.mine?j.mine.best||0:0,n:j.mine?j.mine.n||0:0}});if(!$('home').hidden&&['tonight','lobby','machines','cquick'].includes(ui.home))cRefresh()}).catch(e=>reportErr('mbC',e))}

// LN-232a: the sun and moon on Home. Settings has the third choice, Match phone.
const modeNow=()=>document.documentElement.dataset.mode;
function cModeSw(){const d=modeNow()!=='light',sun='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path d="M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M4.900 4.900l1.800 1.800M17.300 17.300l1.800 1.800M4.900 19.100l1.800-1.800M17.300 6.700l1.800-1.800"/></svg>',moon='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z"/></svg>';
 return `<button class="c-mode" data-h="cmode" aria-label="${d?'Switch to light mode':'Switch to dark mode'}"><i class="${d?'':'on'}">${sun}</i><i class="${d?'on':''}">${moon}</i></button>`}
function pickMode(m){SET.mode=m;saveSet();window.setMode(m)}

// under Play: who is at the table. With a 3 or 5 machine night set up, it says so, since the poster only shows one
const cPlaySub=t=>`${t.n>1?t.n+' machines \u00b7 ':''}${t.ps.length||t.bots!==1?tnWhoPlain(t):'friends or bots'}`;
const tnWhoPlain=t=>{const d=document.createElement('i');d.innerHTML=tnWhoTxt(t);return d.textContent};
function cHomeHtml(){
 const saved=store.get('ln_save',null),hasSave=!!(saved&&saved.players),so=savedOnline(),t=tnGet();
 let resume='';
 if(NET.srv&&NET.room&&NET.pty&&S.phase==='setup')resume=`<button class="c-card ink" data-h="ptyback"><span><b>Back to your party</b><small>${NET.lobOwner===NET.myId?'Your table':esc(NET.hostName||'A friend')+'\u2019s table'} \u00b7 ${(NET.lobby||[]).length} here</small></span><span class="go">\u203a</span></button>`; // LN-209: one Resume card
 else if(soloBack())resume=soloBackCard();
 else if(hasSave)resume=`<button class="c-card ink" data-h="resume"><span><b>Resume your night</b><small>${esc((saved.mdefs||M)[saved.order[saved.mi]]?.name||'')}${saved.daily&&saved.daily.kind==='od'?' · Open Doors try':`, machine ${saved.mi+1} of ${saved.nm||3}`}</small></span><span class="go">\u203a</span></button><button class="em-link" data-h="discard">Discard it</button>`;
 else if(so.host)resume=`<button class="c-card ink" data-h="netresume"><span><b>Re-open online game</b><small>Code ${esc(so.host.code)}, friends reconnect</small></span><span class="go">\u203a</span></button>`;
 else if(so.guest)resume=`<button class="c-card ink" data-h="netrejoin"><span><b>${so.guest.solo?'Resume your game':'Rejoin online game'}</b><small>${so.guest.solo?'Your table on the game server':'Code '+esc(so.guest.code)}</small></span><span class="go">\u203a</span></button><button class="em-link" data-h="discardnet">Discard it</button>`;
 const playSub=esc(cPlaySub(t));
 const slowN=(ui.slowG||[]).filter(slowMine).length,inv=SITE?SOC.invites.length:0,joinBadge=slowN+inv;
 const D=ui.daily;const dSub=D&&D.me&&D.me.done?'played \u00b7 '+PF(D.me.score):D&&D.machine?'today: '+esc(D.machine):'same shuffle for everyone';
 const nm=ACCT.signedIn&&ACCT.user?ACCT.user.name:'';const ini=(nm||'?').split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
 const tsub=(()=>{const t=store.get('ln_tour',null);if(!t||t.fmt!==2||!Object.keys(t.c||{}).length)return 'Start in Halifax';if(t.done)return tourHomeSub();const k=t.at,c=tCity(k),s=(t.c||{})[k]||{};return esc(c.name)+(c.nights?' \u00b7 night '+Math.min((s.night|0)+1,c.nights)+' of '+c.nights:'')})();
 const wall=[null].concat(tnHomeList()),at=Math.max(0,wall.findIndex(e=>(e?e.key:null)===t.q)),tour=tourOk();
 const tile=(h,ic,l,bd,sub,x)=>`<button class="c-tile" data-h="${h}"${x||''}>${lineIc(ic)}${sub?`<b>${l}</b><small>${sub}</small>`:l}${bd||''}</button>`;
 return `<div class="em-home c-home">
 <div class="em-hero c-hero"><div class="c-tb"><button class="c-avatar" data-h="cprofile">${SITE?`<i>${esc(ini)}</i>${nm?esc(nm.split(' ')[0]):'Sign in'} \u25be`:'<i>\u2605</i>Profile \u25be'}</button><span class="c-tbr">${cModeSw()}</span></div>
  <div class="em-art"><div class="c-logo" role="img" aria-label="League Night"><div class="c-reels">${'LEAGUE'.split('').map(c=>`<span>${c}</span>`).join('')}</div><div class="c-reels">${'NIGHT'.split('').map(c=>`<span>${c}</span>`).join('')}</div><em class="c-script" aria-hidden="true">League Night</em></div></div></div>
 <h1 class="em-sr">League Night</h1>
 <div class="em-paper"><div class="em-stack c-stack">
  ${resume}
  <div class="hdeck" role="group" aria-label="Pick a machine">${wall.map((e,i)=>{const m=e?mStats(e):{};return posterHtml(e,{i,on:i===at,best:m.best,rank:m.rank?ordN(m.rank):''})}).join('')}</div>
  <div class="h-dots${wall.length>13?' many':''}" aria-hidden="true">${wall.map((_,i)=>`<i${i===at?' class="on"':''}></i>`).join('')}</div>
  <div class="h-go"><button class="c-play" data-h="play">Play<small>${playSub}</small></button><button class="h-all" data-h="cmachines">${lineIc('grid')}All machines</button></div>
  ${SITE?odHomeHtml():''}
  <div class="h-three">
   ${tile('cjoin','code','Join',joinBadge?` <span class="c-badge">${joinBadge}</span>`:'',slowN?`your turn in ${slowN}`:'Code or invite')}
   ${SITE&&SRV_URL?tile('daily','cal','Daily',D&&D.streak?` <span class="c-badge gold">${D.streak}</span>`:'',dSub):tile('rules','help','How to play','','Rules and tips')}
   ${tour?tile('tour','map','City Tour',SET.tutDone&&!tourProg()?' <span class="c-badge gold">New</span>':'',tsub):`<div class="c-tile c-soon" aria-disabled="true">${lineIc('map')}<b>City Tour</b><small>Coming soon</small></div>`}
  </div>
  <div class="c-tiles">
   ${SITE?tile('friends','friends','Friends',frBadgeN()?` <span class="c-badge">${frBadgeN()}</span>`:'')+tile('leagues','shield','Leagues')+tile('trophycase','cup','Trophies'):tile('cprofile','chart','Stats')}${tile('settings','gear','Settings')}
  </div>
  ${SITE&&ACCT.checked&&!ACCT.signedIn?`<div class="c-sgnrow">${signInBtn()}<small>Sign in to add friends. It also keeps your scores and trophies on every phone.</small></div>`:''}
  ${frHomeHtml()}${(ui.pubN|0)?`<button class="c-live" data-h="cstrangers"><i></i><span>${ui.pubN} public table${ui.pubN>1?'s':''} open</span><b class="c-mini">Join</b></button>`:''}
  ${installHtml()}
  <p class="c-foot"><button class="em-lnk" data-h="rules">How to play</button><button class="em-lnk" data-h="fbhome">Send feedback</button><button class="em-lnk" data-h="changes">What\u2019s new</button></p>
  <p class="em-foot em-foot2">${TOUR_ON?'Beta':'Version'} ${APP_V}.${TOUR_ON&&location.hostname.endsWith('flippergames.ca')?' <a class="em-lnk" href="/league-night/">Open the main game</a>':''}</p>
 </div></div><div class="em-rail l"></div><div class="em-rail r"></div></div>`}
// the posters on Home: every machine you can play. Flicking to one makes it tonight's machine (one machine, like the poster says)
const tnHomeList=()=>{const t=tnGet(),L=freePlayList().filter(e=>!mLocked(e.key));if(t.q&&!L.some(e=>e.key===t.q)){const e=tnEntry(t.q);if(e&&!mLocked(t.q))L.push(e)}return L};
function cHomePick(k){const t=tnGet();t.q=k;t.n=1;t.coin=0;tnSave();const s=document.querySelector('#home .c-play small');if(s)s.textContent=cPlaySub(t)}
function cFogMap(){return `<span class="c-map"><svg viewBox="0 0 86 46" width="86" height="46" aria-hidden="true"><path d="M-2 30 Q14 22 30 28 T58 20 T90 16 V50 H-2Z" fill="#f2b8a8" stroke="#1d2340" stroke-width="1.6"/><circle cx="44" cy="27" r="4" fill="#c8321f" stroke="#1d2340" stroke-width="1.6"/><path d="M44 27 Q36 18 26 22" stroke="#1d2340" stroke-width="1.6" stroke-dasharray="3 2" fill="none"/><g fill="#fff" opacity=".93"><circle cx="8" cy="10" r="12"/><circle cx="22" cy="6" r="10"/><circle cx="70" cy="30" r="14"/><circle cx="84" cy="14" r="12"/><circle cx="60" cy="8" r="9"/></g></svg></span>`}
const cTop=(back,title,right)=>`<div class="c-top"><button class="c-back" data-h="${back}">\u2039 ${back==='back'?'Home':back==='ctonight'?'Tonight':back==='cpeople'?'Setup':'Back'}</button>${right||''}</div><h1 class="c-ttl">${title}</h1>`;

const tnMe=()=>(ACCT.signedIn&&ACCT.user&&ACCT.user.name)||'You';
function tnWhoTxt(t){const n=t.ps.length,b=t.bots,bs=b?`${b} bot${b>1?'s':''}`:'';if(!n)return b?`you vs ${bs}`:'just you so far';const L=['you'].concat(t.ps.map(esc)).concat(bs?[bs]:[]);return L.slice(0,-1).join(', ')+' and '+L[L.length-1]}
function cTonightHtml(){const t=tnGet(),one=t.n===1,e=one&&t.q?tnEntry(t.q):null,nx={1:3,3:5}[t.n],pv={5:3,3:1}[t.n];
 const cb=cCoinbar({credits:crN(t),label:coinIn(t)?'PRESS START':'INSERT COIN',start:coinIn(t),pulse:coinIn(t),h:coinIn(t)?'cgo':'ccoin',sub:`${one?(e?esc(e.name):'Random machine'):t.n+' machines'} \u00b7 ${tnWhoTxt(t)}`});
 const fr=frRowsHtml();
 return `<div class="c-scr rays">${cTop('back','Tonight')}${soloBack()&&!(NET.srv&&NET.room&&NET.pty)?soloBackCard():''}
  <div class="c-panel c-quick">${one?`<div class="q-row">${qCardHtml(e)}<div class="q-side"><button class="q-b" data-h="cqpick"><b>Change machine</b><small>see them all</small></button><button class="q-b" data-cn="${nx}"><b>+ Add a machine</b><small>play 3 or 5 tonight</small></button></div></div>`:`<div class="c-ph"><b>MACHINES</b><span class="c-mbtns">${pv?`<button class="c-mini" data-cn="${pv}">\u2212 Machine</button>`:''}${nx?`<button class="c-mini" data-cn="${nx}">+ Machine</button>`:''}</span></div>${cSlots(t.slots,t.n)}<p class="c-note">A ${t.n} machine night. Leave them random, or tap one to pick.</p>`}${!SET.tutDone&&one&&!e&&!t.ps.length?'<p class="c-note">Tutorial is on: your first game has short tips.</p>':''}${cb}</div>
  ${cSeatsHtml(t)}
  ${fr?`<div class="c-panel"><div class="c-ph"><b>FRIENDS ON NOW</b></div>${fr}</div>`:''}
  ${SITE&&SRV_URL?`<div class="c-links"><button data-h="cstrangers">Play strangers, ranked</button><button data-h="cmore">More options</button></div>`:''}</div>`}
// the four seats on Tonight: you, people on this phone, bots, then open seats (a tap opens Fill a seat)
function cSeatsHtml(t){const n=1+t.ps.length+t.bots,tiles=[];
 tiles.push(`<div class="c-seat${coinIn(t)?' coinin':''}"><b><span class="c-pdot" style="background:${PCOL[0]}"></span>${esc(tnMe())}</b><small>${coinIn(t)?'you \u00b7 coin in':'you'}</small></div>`);
 t.ps.forEach((p,i)=>tiles.push(`<button class="c-seat" data-cseat="ps" data-i="${i}" aria-label="Take ${esc(p)} out"><b><span class="c-pdot" style="background:${PCOL[1+i]}"></span>${esc(p)}</b><small>on this phone \u00b7 tap to take out</small></button>`));
 for(let i=0;i<t.bots;i++)tiles.push(`<button class="c-seat" data-cseat="bot" aria-label="Take a bot out"><b><span class="c-pdot" style="background:${PCOL[1+t.ps.length+i]}"></span>${esc(NAMES[1+i])}</b><small>bot \u00b7 tap to take out</small></button>`);
 while(tiles.length<4)tiles.push(`<button class="c-seat open" data-cseat="open"><b>+ Bot or friend</b></button>`);
 return `<div class="c-panel"><div class="c-ph"><b>SEATS</b><small>${n} of 4</small></div><div class="c-seats">${tiles.join('')}</div>${ui.seatOpen&&n<4?cSeatSheet({ps:t.ps.length,inLob:[]}):''}</div>`}
// Fill a seat: a bot, a friend (opens your party and sends the invite), a code to share, or someone on this phone
function cSeatSheet(o){const on=SITE&&SRV_URL,party=!!o.party,alone=!o.ps,rows=[];
 rows.push(`<button class="c-srow" data-h="seatbot">${C_I.bots}<span><b>Bot</b><small>Ace, Rookie or Wizard, plays its own turns</small></span></button>`);
 if(on&&alone&&ACCT.signedIn){const fs=(SOC.friends||[]).filter(f=>!o.inLob.includes('u'+f.id)).sort((a,b)=>(b.online|0)-(a.online|0)).slice(0,6);
  rows.push(fs.length?fs.map(f=>`<button class="c-srow" data-h="seatinv" data-u="${f.id}" data-nm="${esc(f.name)}"><span class="odot${f.online?' on':''}"></span><span><b>Invite ${esc(f.name)}</b><small>${f.online?(f.st?frLine(f.st):'online now'):'gets a notification'}</small></span></button>`).join(''):`<button class="c-srow" data-h="invitef">${C_I.friends}<span><b>Invite a friend</b><small>add friends with your friend code</small></span></button>`)}
 if(on&&alone)rows.push(`<button class="c-srow" data-h="seatcode">${C_I.key}<span><b>Share a code</b><small>for a friend who isn\u2019t on your list</small></span></button>${!party&&!ACCT.signedIn?`<input class="c-in" id="netName" value="${esc(NET.myName||store.get('ln_name','')||'')}" maxlength="14" placeholder="Your name for friends" aria-label="Your name">`:''}`);
 if(!party)rows.push(`<div class="c-row"><input class="c-in" id="seatPn" maxlength="14" placeholder="Name" aria-label="Name of someone on this phone"><button class="c-mini" data-h="seatpass">+ On this phone</button></div><p class="c-note">Someone on this phone takes turns with you.${on&&alone?' Friends online can\u2019t join a night with someone on this phone yet.':''}</p>`);
 return `<div class="c-sheet"><div class="c-ph"><b>FILL A SEAT</b><button class="em-lnk" data-h="seatx">Close</button></div>${rows.join('')}</div>`}
// Play with people: pass & play (one player plus bots is a solo night on 3 or 5 machines), friends online, quick match
function cPeopleHtml(){const t=tnGet(),on=true;
 const nmBox=ACCT.signedIn?'':`<input class="c-in" id="netName" value="${esc(NET.myName||'')}" maxlength="14" aria-label="Your name" placeholder="Your name">`;
 const sub=`${nmBox}${t.who==='online'?`<div class="c-row"><span class="c-lbl">turn time</span>${cSeg([[0,'Live'],[1,'1h'],[4,'4h'],[12,'12h'],[24,'24h']],ui.slowHrs||0,'data-cslow')}</div>${ui.slowHrs?`<p class="c-note">Each player gets ${ui.slowHrs}h for a turn and a notification when it\u2019s theirs.${ACCT.signedIn?'':' <b>Sign in first.</b>'+signInBtn()}</p>`:'<p class="c-note">Opens a table with a code. Friends coin in when they arrive.</p>'}`:'<p class="c-note">Ranked against people. Joins an open table, or opens one where you pick 1, 3 or 5 machines. Starts when 4 are in.</p>'}`;
 const cb=t.who==='online'?cCoinbar({label:'OPEN TABLE',h:'cgo',sub:'friends coin in at your table'}):cCoinbar({label:'FIND A TABLE',h:'cgo',sub:'public table, ranked'});
 return `<div class="c-scr rays">${cTop('ctonight',t.who==='online'?'More options':'Play strangers')}
  ${t.who!=='quick'?`<div class="c-panel"><div class="c-ph"><b>MACHINES</b><small>you can change them in the lobby</small></div>
   ${cSeg([[1,'1'],[3,'3'],[5,'5']],t.n,'data-cn')}${cSlots(t.slots,t.n)}<p class="c-note">Tables with a code and strangers use the four original machines for now. Leave them random, or tap a slot to pick.</p></div>`:''}
  ${sub.trim()?`<div class="c-panel"><div class="c-ph"><b>${t.who==='quick'?'RANKED':'HOW YOU PLAY'}</b><small>${t.who==='quick'?'strangers':'ranked with 2+ people, no bots'}</small></div>${sub}</div>`:''}
  ${t.who==='quick'?cPubHtml():''}
  ${cb}</div>`}
// picker: one slot at a time, along the bar wall
function cPickHtml(){const t=tnGet(),i=ui.cSlot|0,list=tnList(),lob=ui.cPickLob,q=ui.cPickQ&&!lob;const keys=lob?cLobKeys():q?[t.q]:t.slots,n=lob?(NET.pty?(keys.length||1):(NET.lu&&NET.lu.nm||3)):q?1:t.n;
 const cur=keys[i];const idx=Math.max(0,list.findIndex(e=>e.key===cur));if(ui.walls==null)ui.walls={};if(ui.cPickInit!==i+'|'+cur){ui.cPickInit=i+'|'+cur;ui.walls.cpick=idx}
 if(q){ui.home='machines';ui.mFrom='tonight';ui.cMach=null;return cMachinesHtml()} // one machine: the All machines screen
 return `<div class="c-scr rays">${cTop(lob?'lobby':ui.cPickFrom==='cpeople'?'cpeople':'ctonight','Slot '+(i+1))}${cSlots(keys,n,{})}
  ${barWall(list,'cpick','cpick')}
  <div class="c-row2"><button class="c-btn cream" data-h="crandom">${cDice(5,22)} Random</button><button class="c-btn cream" data-h="cleave">Leave random</button></div>
  ${tnOnline()?'<p class="c-onteal">Tables with a code and strangers use the four original machines for now.</p>':list.length<=4?'<p class="c-onteal">Win cities on the City Tour to put their machines on this wall.</p>':''}</div>`}
function cPut(k){const i=ui.cSlot|0;
 if(ui.cPickQ&&!ui.cPickLob){const t=tnGet();t.q=k||null;t.coin=0;tnSave();showHome('tonight');return}
 if(ui.cPickLob&&NET.pty){const ks=cLobKeys();if(k)ks.forEach((x,j)=>{if(x===k&&j!==i)ks[j]=null});ks[i]=k||null;ptyLineup(ks,NET.lobBots|0);return}
 if(ui.cPickLob){const lu=NET.lu||{nm:3,ms:[]};const ms=cLobKeys().slice(0,lu.nm).map(onIdx);ms[i]=onIdx(k);
  const out=[];for(let j=0;j<lu.nm;j++)out.push(ms[j]);ui.netMs=out;cLineup();showHome('lobby');return}
 const t=tnGet();while(t.slots.length<t.n)t.slots.push(null);if(k){const j=t.slots.indexOf(k);if(j>=0&&j!==i)t.slots[j]=null}t.slots[i]=k||null;t.coin=0;tnSave();
 const nx=k?t.slots.findIndex((x,j)=>j<t.n&&!x&&j>i):-1;if(k&&nx>=0){ui.cSlot=nx;showHome('cpick')}else showHome(ui.cPickFrom==='cpeople'?'cpeople':'tonight')}
// the lobby's lineup as machine keys; -1/absent = random
function cLobKeys(){if(NET.pty&&NET.pty.plu&&Array.isArray(NET.pty.plu.ks))return NET.pty.plu.ks.slice(0,5).map(k=>typeof k==='string'&&tnEntry(k)?k:null); // LN-204: a party plays the last game's machines
 const lu=NET.lu||{nm:ui.netNm||3,ms:ui.netMs||[]};const ms=(NET.lobOwner===NET.myId&&ui.netMs)?ui.netMs:lu.ms;return Array.from({length:lu.nm||3},(_,i)=>{const x=ms[i];return Number.isInteger(x)&&x>=0&&ONLINE_DEFS[x]?ONLINE_DEFS[x].key:null})}
function cLineup(){if(!(NET.srv&&NET.room&&NET.lobOwner===NET.myId))return;const nm=ui.netNm||(NET.lu&&NET.lu.nm)||3;const ms=(ui.netMs||[]).slice(0,nm);NET.lu={nm,ms};NET.room.cmd({t:'lineup',nm,ms,bots:ui.netBots|0})}

// Join a game (LN-209: slimmer). A code, invites and take-your-time games; strangers moved to Tonight's Play strangers
function cJoinHtml(){const inv=SITE?SOC.invites:[];
 return `<div class="c-scr rays">${cTop('back','Join a game')}
  <div class="c-panel"><div class="c-ph"><b>GOT A CODE?</b></div>${ACCT.signedIn?'':`<input class="c-in" id="netName" value="${esc(NET.myName||'')}" maxlength="14" aria-label="Your name" placeholder="Your name">`}
   <div class="c-row"><input class="c-in code" id="netCode" maxlength="14" placeholder="CODE" value="${esc(ui.joinCode||'')}" autocapitalize="characters" autocomplete="off" aria-label="Game code"><button class="c-btn" data-h="netjoin">Join</button></div></div>
  ${inv.length?`<div class="c-panel"><div class="c-ph"><b>INVITES</b></div>${inv.map(v=>`<button class="c-li" data-h="slowopen" data-v="${esc(v.room||v.code||'')}"><span><b>${esc(v.name||v.from||'A friend')}</b><small>invited you</small></span><span class="go">\u203a</span></button>`).join('')}</div>`:''}
  ${slowGamesHtml()}</div>`}
// open public tables (Play strangers)
function cPubHtml(){if(!(SITE&&SRV_URL))return '';if(ui.pubT===undefined||ui.pubT===null){if(!ui.pubLoading){ui.pubLoading=1;setTimeout(()=>{ui.pubLoading=0;loadTables()},0)}}
 return `<div class="c-panel"><div class="c-ph"><b>PUBLIC TABLES</b><button class="em-lnk" data-h="pubhost">Start one</button></div>${!ui.pubT?'<p class="c-note">Loading\u2026</p>':ui.pubT.length?ui.pubT.map(t=>`<div class="c-prow"><span class="c-pn">${esc(t.host)}\u2019s table<small> ${t.names.map(esc).join(', ')}${t.bots?' + '+t.bots+' bot'+(t.bots>1?'s':''):''} \u00b7 ${4-t.humans-t.bots} left</small></span><button class="c-mini" data-h="pubjoin" data-code="${esc(t.code)}">Join</button></div>`).join(''):'<p class="c-note">No open tables right now. Find a table starts one and others can join.</p>'}</div>`}

const NEW_MACH=new Set(['chalkitup','fundyfin','sable']); // shown first with a NEW tag on the Machines screen
// Newer machines stay locked until they're unlocked in the City Tour (Sam). Testers can play them: the admin, players the admin
// switches on, anyone who signed in with a private tester link, and the City Tour test build.
const LOCKED_M=new Set(LOCKED); // src/engine/opendoors.ts (Open Doors never picks these)
// City Tour on the live build (Sam, Dec 24): friends partway through the current tour keep playing it while the redesign
// is under way. Open for the beta (TOUR_ON), testers and admins, and anyone who already has tour progress on this
// device or their account; new players still see Coming soon.
const tourProg=()=>{const t=TOUR||store.get('ln_tour',null);return !!(t&&t.v===1&&t.fmt===2&&(Object.keys(t.c||{}).length>0||t.done>0))};
const tourOk=()=>!!(TOUR_ON||(ACCT.user&&(ACCT.user.tester||ACCT.user.admin))||tourProg());
const isTester=()=>!!(TOUR_ON||(ACCT.user&&(ACCT.user.tester||ACCT.user.admin)));
const mLocked=k=>LOCKED_M.has(k)&&!isTester();
export {NEW_MACH,cCoinFx,cHomePick,cCoinbar,cDice,cHomeHtml,cJoinHtml,cLineup,cLoadTops,cLobKeys,cPeopleHtml,cPickHtml,cPut,cSeatSheet,cSeg,cSlots,cStartFx,cTonightHtml,cTop,coinIn,crN,isTester,mLocked,spcBankAdd,spcBankUse,tnEntries,tnEntry,tnGet,tnKey,tnList,tnSave,tourOk,tourProg,modeNow,pickMode};
