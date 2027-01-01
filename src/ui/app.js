import './tour/barwall.js'; // load order: runs after the file before it in the old app.js
import {ED2} from '../engine/originals2.ts';
import {M,S,botStep,createGame,cur,readyObjs,resetMbRows,setS} from '../engine/game.ts';
import {TOUR_MACHINES} from '../engine/tour.ts';
import {audioCtx,audioState} from './audio.js';
import {emOpening} from './em/em.js';
import {runVideoMode} from './video.js';
import {$,NET,PCOL,SET,hot,schedule,snd,ui} from './state.js';
import {notice,turnFx,warnFx} from './table/engine-hooks.js';
import {bonusCountFx,newGame,objPlan,toast} from './table/notices.js';
import {cardHtml,objectivesHtml} from './table/board.js';
import {showModal} from './modals.js';
import {tnEntry} from './menus/tonight.js';
import {showHome,tonightStart} from './menus/start.js';
import {REELS,render} from './table/render.js';
import {act} from './net/play.js';
import {track} from './account.js';
import {beatStart,openBoard} from './results.js';
import {socialLoad} from './social/community.js';
import {drawShare,nightData,shareInfo} from './share.js';
import {watchTable} from './presence.js';
import {startTourMachine} from './tour/barwall.js';
import './table/tutorial.js'; // LN-151: loads last, so its hooks wrap the others
// ---- installable app (PWA)
let INSTALL=null;
const isStandalone=()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}};
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
try{window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();INSTALL=e;if(!$('home').hidden&&(ui.home||'main')==='main')showHome('main')});
 window.addEventListener('appinstalled',()=>{INSTALL=null;toast('League Night is on your home screen')});
 if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')&&!/claude\.ai|claudeusercontent/.test(location.hostname))navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
function installHtml(){if(isStandalone())return '';if(INSTALL)return '<button class="instb" data-h="install">Install League Night<small>Adds it to your home screen, works offline</small></button>';
 if(isIOS()&&!SET.iosTipOff)return '<button class="instb" data-h="iostip">Add League Night to your home screen<small>Tap the Share button, then \u201cAdd to Home Screen\u201d. Tap here to hide this.</small></button>';return ''}
// debugging / test hook (read-only views)
try{window.__ln={cardHtml:(c)=>cardHtml(c,'','tabindex="-1" disabled'),audio:()=>audioState(),notice:n=>notice(n),warnFx:l=>warnFx(l,false),bonusFx:r=>bonusCountFx(r),turnFx:()=>turnFx(),beat:()=>beatStart(),audioCtx:()=>audioCtx(),tourTest:k=>startTourMachine(k),tonightStart:q=>tonightStart(q),boardTest:(w,i,n)=>{const defs=w==='classic'?M:w==='ed2'?ED2:TOUR_MACHINES;createGame([{name:'You',bot:false,color:PCOL[0]},{name:'Ace',bot:true,color:PCOL[1]},{name:'Rookie',bot:true,color:PCOL[2]},{name:'Wizard',bot:true,color:PCOL[3]}].slice(0,n||2),{mdefs:defs,machines:[i],nm:1,anyTime:true});S.passTo=null;ui.modal=null;showModal();$('home').hidden=true;render();return defs.length},objHtml:()=>objectivesHtml(S.players.find(x=>!x.bot)),resetMbRows:()=>resetMbRows(S.players.find(x=>!x.bot)),openBoard,objPlan,vm:(k,t)=>runVideoMode(k,t,6,a=>{window.__vmA=a}),get NET(){return NET},get S(){return S},get SET(){return SET},get ui(){return ui},get REELS(){return REELS},newGame:(h,b)=>newGame(h,b),render:()=>render(),get M(){return M},act:(f,...x)=>act(f,...x),drawShare:()=>drawShare(),shareInfo:()=>shareInfo(),nightData:()=>nightData(),ready:()=>readyObjs(cur()).map(o=>o.id),setS:x=>setS(x),showModal:()=>showModal(),showHome:v=>showHome(v),socialLoad:()=>socialLoad(),watchTable:(c,n)=>watchTable(c,n),tnEntry:k=>tnEntry(k),snd:k=>snd(k)}}catch(e){}
function boot(d){
 if(d&&d.players&&d.phase&&d.phase!=='setup'){setS(d);$('home').hidden=true;render();{const c=document.getElementById('em-cover');if(c)c.remove()}if(S.phase==='play'&&cur().bot)schedule(botStep,800)}
 else{setS({phase:'setup'});showHome('main');emOpening(()=>{})}}
hot?.ready?hot.ready(boot):boot(hot?.data??{});
// v0.54: the classic look retired. Clear its old switch (and ?look= in an old link); someone who had it on hears why, once.
function migrateLook(){let was=null;try{was=localStorage.getItem('ln_look');localStorage.removeItem('ln_look')}catch(e){}
 try{const q=new URLSearchParams(location.search);if(q.has('look')){if(q.get('look')==='off')was='classic';q.delete('look');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}}catch(e){}
 if(was!=='classic')return;track('look',{was:'classic'});
 const show=(n)=>{const B=document.body;if((B.classList.contains('c-intro')||B.classList.contains('c-in'))&&n<30){setTimeout(()=>show(n+1),500);return}
  document.querySelectorAll('.coltoast').forEach(x=>x.remove());const t=document.createElement('div');t.className='coltoast lookgone';t.setAttribute('role','status');
  t.innerHTML='<i>\u2709</i><span><small>The classic look has retired.</small><b>Tell Sam what you miss.</b></span><button type="button" class="lg-fb">Send feedback</button>';
  t.onclick=()=>{t.remove();ui.fbWhere='classic look retired';ui.fb=ui.fb||{rating:0,cat:'',text:''};ui.modal='feedback';showModal()};
  B.appendChild(t);requestAnimationFrame(()=>t.classList.add('in'));setTimeout(()=>{t.classList.remove('in');setTimeout(()=>t.remove(),400)},12000)};
 setTimeout(()=>show(0),900)}
migrateLook();
try{const jm=/[#&?]join=([A-Za-z0-9]{3,14})/.exec(location.hash+location.search);if(jm&&S.phase==='setup'){ui.joinCode=jm[1].toUpperCase();showHome('join')}}catch(e){}

// ---- LN-131: other files change these values, and an imported value can't be assigned, so they call these setters
function setInstall(v){INSTALL=v}
export {INSTALL,installHtml,isIOS,isStandalone,setInstall};
