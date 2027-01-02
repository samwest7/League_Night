import {toast} from './table/notices.js';
import {REELS,layoutHand,pfNum,reelSound,render} from './table/render.js';
import {reportErr,getJSON,RC} from './report.js';
import {isSpecial,curVal,COPIES,N_NU,N_LZ,N_RL,BALLS,BXM,CFG,COST2,DEF_M,E,M,NAMES,PF as PF0,PK as PK0,PWD,PWN,S,SH,SHOTS,WARN,alloc,applyCfg,avail,botStep,busy,canFlip,canPlay,cur,defCfg,discardCards,drain,endBall,flip,gain,kind,log,mach,machToCfg,modeB,needDone,objById,refuseLazarus,setCfg,setS,shuffle,startMachine,takeDeck,takeRow,tilt,useLazarus,validCfg,createGame,seedOf,ACTIONS,applyAction,allocWith,readyObjs,botBallText,encS,decS,packS,NOSEND,COLLECTIBLES,unitOf,rowsOf,jpMult,jpOfO,hasSuper,mbLive,JP_MAX,bankOpts,cardUseWhy,need,resetMbRows} from '../engine/game.ts';
// scores on screen: in a game, the machine on the table sets the scale (see ERA_UNIT); off the table pass the machine's name
const uFor=mn=>{if(mn){const d=M.concat(TOUR_MACHINES,NEW_MACHINES).find(x=>x.name===mn);return unitOf(d)}const h=document.getElementById('home');return h&&h.hidden&&S&&S.cm?unitOf(S.cm):10000};
const PF=(n,mn)=>PF0(n,uFor(mn)),PK=(n,mn)=>PK0(n,uFor(mn));
import {TOUR_MACHINES,CITIES,RIVALS,tourMachine} from '../engine/tour.ts';
import {NEW_MACHINES} from '../engine/newMachines.ts';
import {ED2} from '../engine/originals2.ts';
import {ONLINE_DEFS,DAILY_DEFS,WEEK_DEFS,defKey} from '../engine/challenges.ts';
import {runVideoMode} from './video.js';
import {quipFor} from './quips.js';
import {initWallTop5,wallTop5Html} from './walltop5.js';
import {initFlyer} from './flyer.js'; // v0.60 machine flyer cards (Quick Play deck, Machines pop-up, Tonight card) // top 5 and your best on the machine panels
import {initTrophies,trophyModal,trophyClick,trophyProfileHtml,trophyEntryHtml,openCase} from './trophies.js'; // trophy case, pins, friend compare
import {initOpenDoors,openOD,loadOD,odModal,odClick,odHomeHtml,odEntryHtml} from './opendoors.js'; // Open Doors league nights
import {OD,LOCKED,odDef} from '../engine/opendoors.ts';
import {applyEm,emOpening,EM_CSS,TOUR_ON} from './em/em.js';
applyEm();{const st=document.createElement('style');st.textContent=EM_CSS;document.head.appendChild(st)}
import './em/reels.js';
import {audioCtx,audioOut,withAudio,playKit,audioState} from './audio.js';
import {eraPanel,eraTiming} from './em/era.js';
import {MAP_W,MAP_H,MAP_LAND,MAP_TOWNS,MAP_GRID,MAP_KM100} from './mapdata.js';
const I={
 orbit:'<path d="M27 31a12 12 0 1 1 5-14"/><path d="M33 8v9h-9"/>',
 ramp:'<path d="M6 33h8l18-22"/><path d="M24 10h9v9"/>',
 SC:'<path d="M7 17a13 13 0 0 0 26 0"/><circle cx="20" cy="11" r="4.5" fill="currentColor"/>',
 DT:'<rect x="6" y="11" width="7" height="18" rx="1.5"/><rect x="16.5" y="11" width="7" height="18" rx="1.5"/><rect x="27" y="11" width="7" height="18" rx="1.5"/>',
 SP:'<rect x="13" y="8" width="14" height="24" rx="2"/><path d="M6 13v14M34 13v14"/>',
 PB:'<circle cx="20" cy="20" r="7"/><path d="M20 4v6M20 30v6M4 20h6M30 20h6M9 9l4 4M27 27l4 4M31 9l-4 4M13 27l-4 4"/>',
 CB:'<path d="M12 5v30M28 5v30"/><circle cx="20" cy="23" r="6" fill="currentColor"/>',
 NU:'<path d="M20 5l4.3 9.3 10.2 1.1-7.6 6.9 2.1 10L20 27.2 11 32.3l2.1-10-7.6-6.9 10.2-1.1z"/>',
 LZ:'<path d="M10 33c0-9 4-15 10-15s10 6 10 15"/><path d="M20 22V5"/><path d="M13 12l7-7 7 7"/>',
 RL:'<path d="M28 34V17a8 8 0 0 0-16 0v5"/><path d="M7 18l5 5 5-5"/>',
 TL:'<path d="M8 6v15M16 6v15M24 6v15M32 6v15"/><circle cx="12" cy="29" r="2.6" fill="currentColor"/><circle cx="20" cy="29" r="2.6" fill="currentColor"/><circle cx="28" cy="29" r="2.6" fill="currentColor"/>',
 ST:'<rect x="13" y="7" width="14" height="19" rx="2"/><path d="M20 26v8M13 34h14"/><path d="M17 14h6" opacity=".6"/>',
 KH:'<ellipse cx="20" cy="27" rx="9" ry="6"/><path d="M20 21V5M14.5 10.5L20 5l5.5 5.5"/>',
 BT:'<circle cx="20" cy="20" r="13"/><circle cx="20" cy="20" r="7"/><circle cx="20" cy="20" r="2.2" fill="currentColor"/>',
 MG:'<path d="M9 6v14a11 11 0 0 0 22 0V6h-7v14a4 4 0 0 1-8 0V6z"/><path d="M9 11h7M24 11h7"/>',
 UF:'<path d="M9 27l21-9a3 3 0 0 0-1.5-5.7L8.5 20"/><circle cx="9" cy="23.5" r="3.8"/><path d="M27 31l5 3" opacity=".6"/>',
 TY:'<rect x="7" y="15" width="26" height="17" rx="3"/><path d="M13 15l7-9 7 9"/><circle cx="20" cy="23.5" r="3.5"/>',
 SW:'<path d="M7 31V19a13 13 0 0 1 26 0v12"/><path d="M20 11v13M14.5 18.5L20 24l5.5-5.5"/>',
 IL:'<rect x="9" y="26" width="22" height="8" rx="1.5"/><rect x="13" y="16" width="14" height="6" rx="1.5"/><rect x="16.5" y="7.5" width="7" height="4.5" rx="1"/>',
 CR:'<path d="M10 34l6-21M30 34l-6-21"/><path d="M13.5 13L20 6l6.5 7"/>'};
// New look (beta) shot icons, Sam's picks Dec 23: orbits turned 45°, one drop down, a standup post, a robot toy, a steep upper flipper on the side wall, lane guides with an arrow, a captive ball in a box, a ball back from the outlane
const I2={"orbit": "<g transform='rotate(45 20 20)'><path d='M27 31a12 12 0 1 1 5-14'/><path d='M33 8v9h-9'/></g>", "DT": "<rect x='6' y='9' width='7' height='20' rx='1.5'/><rect x='16.5' y='9' width='7' height='20' rx='1.5'/><rect x='27' y='25' width='7' height='4' rx='1.2'/>", "ST": "<rect x='14' y='6' width='12' height='28' rx='3'/><path d='M18 12h4' opacity='.6'/>", "TY": "<rect x='9' y='12' width='22' height='19' rx='4'/><circle cx='15.5' cy='20.5' r='2.4' fill='currentColor'/><circle cx='24.5' cy='20.5' r='2.4' fill='currentColor'/><path d='M15 26.5h10M20 12V7'/><circle cx='20' cy='5.5' r='2' fill='currentColor'/>", "UF": "<path d='M5 3v34'/><g transform='translate(12 6) rotate(70)'><path d='M0 -5 L25 -2.3 A2.3 2.3 0 0 1 25 2.3 L0 5'/><circle r='5'/></g><circle cx='30' cy='14' r='4' fill='currentColor'/>", "TL": "<path d='M10 5v12M20 5v12M30 5v12'/><path d='M20 23v11M14.5 28.5L20 34l5.5-5.5'/>", "CB": "<rect x='8' y='8' width='24' height='24' rx='3'/><circle cx='20' cy='20' r='6' fill='currentColor'/>", "LZ": "<ellipse cx='20' cy='8' rx='8' ry='3'/><circle cx='20' cy='22' r='8' fill='currentColor'/>"};
function icon(c){
 const J={...I,...I2};let g=c==='LO'||c==='RO'?J.orbit:c==='LR'||c==='RR'?J.ramp:J[c];
 if(c==='RO'||c==='LR')g=`<g transform="translate(40 0) scale(-1 1)">${g}</g>`;
 return `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${g}</svg>`}
// v0.63 (Sam, Dec 28): row strips and tags take real pinball insert colours: locks and multiballs green, bonus yellow,
// extra ball red, Wizard Mode a rainbow (CSS .wzrow / .wzt). Modes, powers and jackpots keep their colours.
const INS={mb:'#3f9d52',bx:'#f2c230',eb:'#e0533f'};
const KIND={pw:'#4fc6b8',chain:INS.mb,mbs:INS.mb,jp:'#ff8a7a',mode:'#b9a3ff',eb:INS.eb,wz:'#e7b84a'};
const bandOf=(o,k)=>o&&o.bx?INS.bx:KIND[k];
const CH_BAND={MULTIBALL:INS.mb,'EXTRA BALL':INS.eb,BONUS:INS.bx};
try{const raw=localStorage.getItem('ln_cfg');if(raw)applyCfg(JSON.parse(raw))}catch(e){}

const QUICK=`<ol class="w3 howto"><li><b>Flip cards</b> to fill your inlane. Each card adds bonus.</li><li><b>Match the shots</b> on an objective to score it. Tap it when it glows.</li><li><b>3 red <span class="wbang">!</span> = tilt.</b> End your ball before that to bank your points.</li></ol>
<p><b>Good to know</b></p><ul class="quick"><li>Your hand carries over between balls. Each new ball, refill it to 6.</li><li><b>Nudge</b> is wild. <b>Three of a kind</b> count as any one shot (a bank shot).</li><li><b>Return Lane</b> and <b>Lazarus</b> remove warnings. Your skull <b>Death Save</b> cancels one tilt per machine.</li><li>Top score on each machine earns the most league points. Most points after all machines wins the night.</li></ul>`;
const RULES=`<ul>
<li><b>Each turn is one ball.</b> Each machine is 3 balls per player, plus any extra balls.</li>
<li><b>Refill:</b> your first ball on each machine deals you 6 random cards. On later balls, draw back up to a hand of 6. Take each card from the face-up Market or blind from the Deck. A face-up Nudge or Lazarus costs 2 draws (drawn blind from the Deck, it's just 1). Discarding cards is how you get more fresh cards next ball.</li>
<li><b>Flip:</b> tap your lane to flip. Every ball needs at least one flip, and the first flip can never tilt you. Then flip as often as you dare: turn over the top Deck card into your inlane. Each inlane card carries a bonus value shown on it, growing with each flip: 10K, 10K, 10K, 20K, 20K, 20K, 30K and so on. A flipped Return Lane removes 1 warning automatically and is worth no bonus. You can shoot objectives at any time, even between flips (a Settings option can require Stop flipping first, the older rule).</li>
<li><b>Skill shot:</b> one objective on each machine is marked <b>SKILL \u00d72</b>. If it\u2019s the first objective you score on a ball, it\u2019s worth double (points and bonus). Score anything else first and the skill shot is gone until your next ball.</li>
<li><b>Warnings:</b> flipped cards with a red ! badge add warnings: Pop Bumpers 2; Spinner, Drop Targets and Orbits 1. Warnings only count on flips. A third warning is a <b>Tilt</b>: your inlane cards are discarded and the bonus is lost. Flipping stops, but you can still play objectives using your hand cards. Objectives you already completed are safe.</li>
<li><b>Objectives:</b> play an objective's full set of cards at once, from your hand and inlane together. Nothing half-built carries over. Multiball steps carry over once completed: Lock 1, then Lock 2, then Start multiball. Starting multiball (or Wizard Mode) draws you <b>3 random cards</b> and puts the ball back in play: you can flip again (not after a tilt). Both also clear your warnings. Multiball lasts the rest of that ball, and its Jackpot can be shot again and again while it runs. When the ball ends, the locks reset and you can build to multiball again. Wizard Mode unlocks after multiball and both modes. Extra ball takes two steps: Light extra ball (it stays lit for the rest of the machine), then Collect extra ball for a 4th ball. Some machines also have <b>powers</b> you can shoot once per ball: <b>Mystery</b> (a random award: draw 2, \u22121 warning, +20K bonus or a free Nudge), <b>Kickback</b> (removes 2 warnings) and <b>2\u00d7 Playfield</b> (objective points double for the rest of that ball). One machine starts multiball with 5 Left Ramps instead of locks. On Kraken Cruise the ball locks are <b>shared</b>: every player's lock counts toward the same 3, and whoever makes the 3rd lock starts multiball.</li>
<li><b>Discards</b> score nothing, but they make room for fresh cards when you refill next ball.</li>
<li><b>Bank shot:</b> when completing an objective, 3 of the same shot (from your hand, inlane, or both) count as one wild shot. You don't take a card; the 3 are discarded with the set.</li>
<li><b>Shooting:</b> play objectives from your hand and inlane together; inlane cards used this way still count toward your bonus (a Settings option can turn this off). When you tap End ball, your whole ball bonus is banked and the inlane is discarded. Some objectives are marked <b>2\u00d7 ball bonus</b>: completing one doubles that ball's banked bonus. Once it's done, a harder <b>3\u00d7 ball bonus</b> objective unlocks that triples it. Both reset when the ball ends, so you earn the 2\u00d7 again each ball before the 3\u00d7 opens (the 2\u00d7 mode still counts toward Wizard Mode once you've done it). The bonus display shows the base value with the \u00d72 or \u00d73 beside it. Hand limit is 8 at the end of your ball.</li>
<li><b>Special cards:</b> <b>Nudge</b> is wild, and you can use as many as you like in one set. <b>Return Lane</b>: play it any time, now or on a later ball, to remove 1 warning. <b>Lazarus</b>: like a Return Lane but removes 2 warnings (flipped, it clears 2 on the spot and is discarded with no bonus).</li>
<li><b>Death Save:</b> each player gets one per machine. When a flip would tilt you, use it to discard that card and keep your ball, or take the tilt and save it for a later ball. The green \u271a by your name shows it's still available.</li>
<li>Each machine's ranking pays league points (7/5/3/1 with 4 players). Most league points after 3 machines wins.</li></ul>`;

const hot=window.claude?.hot;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let timer=null,rulesOpen=false;
E.render=(...a)=>render(...a);E.schedule=(f,ms)=>schedule(f,ms);E.cancel=()=>clearTimeout(timer);
function schedule(f,ms){clearTimeout(timer);if(typeof NET!=='undefined'&&NET.mode==='guest')return;
 // the next player waits for the bonus count to finish (and its fade), like a real machine
 const hold=typeof ui!=='undefined'&&ui.bonusUntil?ui.bonusUntil+400-Date.now():0;timer=setTimeout(f,Math.max(botDelay(ms),hold>0?hold:0))}
// ================= view layer (v4 table UI) =================
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const SET=Object.assign({speed:'normal',sound:true,vib:true,letters:false,keepBonus:true,anyTime:true,modeBonus:true,tutDone:false,bigUI:true},store.get('ln_settings',{}));
if(!SET.sv2){SET.keepBonus=true;SET.sv2=1;try{localStorage.setItem('ln_settings',JSON.stringify(SET))}catch(e){}}
const STATS=Object.assign({nights:0,wins:0,best:0,wizards:0,multiballs:0},store.get('ln_stats',{}));
const saveSet=()=>store.set('ln_settings',SET),saveStats=()=>store.set('ln_stats',STATS);
const SKULL='<svg class="skull" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1C4.1 1 1.5 3.6 1.5 7c0 2 1 3.4 2.3 4.2V13a1 1 0 0 0 1 1h1v-1.6h1.1V14h2.2v-1.6h1.1V14h1a1 1 0 0 0 1-1v-1.8C13.5 10.4 14.5 9 14.5 7 14.5 3.6 11.9 1 8 1Z" fill="currentColor"/><circle cx="5.4" cy="7.4" r="1.9" class="sk-e"/><circle cx="10.6" cy="7.4" r="1.9" class="sk-e"/><path d="M8 9.4l-1 1.6h2z" class="sk-e"/></svg>';
const PCOL=['#7cc4c8','#e7b84a','#b9a3ff','#f0847a'];
let ui={modal:null,home:'main',homeBots:2,passNames:['Player 1','Player 2'],passBots:0,saveT:0,netBots:0};
const NET={mode:null,room:null,code:'',myId:store.get('ln_pid',null),myName:store.get('ln_name','')||'',v:null,seq:0,q:[],ack:{},fx:null,fxn:0,toast:null,tsn:0,lobby:[],status:''};
if(!NET.myId||!/^p[a-z0-9]+$/.test(NET.myId)){NET.myId='p'+Math.random().toString(36).slice(2,10);store.set('ln_pid',NET.myId)}
function botDelay(ms){if(S.skip)return 40;if(SET.speed==='instant')return 60;if(SET.speed==='fast')return Math.round(ms*.4);return ms}
// ---- fast forward (Sam, Dec 24): while bot turns are skipped, everything settles at once and quietly (reels jump,
// no bells, chimes or pop-ups); when a person's turn comes back, nothing is left spinning and one short note
// says what happened ("While you skipped: Ace +120K and started multiball; Rookie tilted").
function ffOn(){return !!(S.skip||NET.skipping)}
function ffQuiet(){const c=S.phase==='play'&&S.players&&S.players[S.cur];return !!(c&&c.bot&&ffOn())}
function ffStart(){if(ui.ff)return;ui.ff={from:S.players.map(p=>p.ms),lines:[],last:(S.log||[])[0]};try{if(window.EMReels)EMReels.sound.muted=true}catch(e){}}
function ffTrack(){const f=ui.ff;if(!f)return;const L=S.log||[],nu=[];for(const l of L){if(l===f.last)break;nu.push(l)}if(nu.length){f.lines.push(...nu.reverse());f.last=L[0]}}
function ffEnd(){const f=ui.ff;if(!f)return;ffTrack();ui.ff=null;if(S.phase!=='play')S.skip=false;
 for(const k in REELS){const R=REELS[k],p=S.players[k];if(R&&p){R.r.setScore(pfNum(PF(p.ms)),1,{instant:true});R.ms=p.ms}} // nothing left rolling
 ui.bonusUntil=0;clearTimeout(ui.turnT);ui.turnAt=0;const fx=$('fx');if(fx)fx.innerHTML='';const tb=$('toasts');if(tb)tb.innerHTML='';
 reelSound();
 const parts=[];S.players.forEach((p,i)=>{if(!p.bot)return;const d=p.ms-(f.from[i]||0),ev=[];
  for(const l of f.lines){if(String(l).indexOf(p.name)<0)continue;const m=/super jackpot|jackpot|multiball|tilt|wizard|extra ball|special|hurry/i.exec(l);if(!m)continue;const w=m[0].toLowerCase();
   const t=w==='tilt'?'tilted':w==='multiball'?'started multiball':w==='extra ball'?'got an extra ball':w==='hurry'?'made a hurry-up':w==='wizard'?'reached the wizard mode':'hit the '+w;if(!ev.includes(t))ev.push(t)}
  if(d>0||ev.length)parts.push(p.name+(d>0?' +'+PK(d):'')+(ev.length?(d>0?' and ':' ')+ev.join(', '):''))});
 if(parts.length)setTimeout(()=>toast('While you skipped: '+parts.join('; ')),80)}
const solo=()=>S.players&&S.players.filter(p=>!p.bot).length===1;
// ---- bigger on tablets and desktops: zoom the whole page, but never so much that the objectives need scrolling
let ZM=1,ZF=1;
Element.prototype.zRect=function(){const r=this.getBoundingClientRect();if(ZF===1)return r;return{left:r.left/ZF,top:r.top/ZF,right:r.right/ZF,bottom:r.bottom/ZF,width:r.width/ZF,height:r.height/ZF,x:r.x/ZF,y:r.y/ZF}};
const VW=()=>innerWidth/ZM,VH=()=>innerHeight/ZM;
function applyZoom(z){z=Math.round(z*100)/100;if(z===ZM)return false;ZM=z;document.documentElement.style.zoom=z===1?'':String(z);
 const pr=document.createElement('div');pr.style.cssText='position:absolute;left:100px;top:0;width:1px;height:1px;visibility:hidden';document.body.appendChild(pr);ZF=(pr.getBoundingClientRect().left/100)||1;pr.remove();return true}
function fitZoom(){const w=innerWidth,h=innerHeight;let z=1;
 if(w>=760&&h>=620&&SET.bigUI)z=Math.max(1,Math.min(1.6,w/780,h/900));
 const changed=applyZoom(z);
 const m=document.getElementById('machine');
 if(ZM>1&&m&&m.offsetParent&&$('home').hidden){const extra=m.scrollHeight-m.clientHeight;if(extra>2){applyZoom(Math.max(1,h/(h/ZM+extra+4)))}}
 if(changed&&typeof layoutHand==='function')try{layoutHand()}catch(e){}}
addEventListener('resize',()=>{clearTimeout(ui.zT);ui.zT=setTimeout(fitZoom,150)});
function viewer(){if(NET.spec&&S.players){return cur()||S.players[0]}if(NET.mode){return S.players.find(p=>p.pid===NET.myId)||S.players[0]}const c=cur();if(c&&!c.bot)return c;const i=S.lastHuman!=null?S.lastHuman:S.players.findIndex(p=>!p.bot);return S.players[Math.max(0,i)]}
// the screen layout follows whose turn it is; taps are ignored while an action is still on its way to the server
function myTurnView(){if(NET.mode)return S.phase==='play'&&!cur().bot&&cur().pid===NET.myId&&!S.recap;return myTurnNow()}
function myTurnNow(){if(NET.mode)return S.phase==='play'&&!cur().bot&&cur().pid===NET.myId&&!S.recap;return S.phase==='play'&&!cur().bot&&S.passTo==null&&!S.recap}
function allocFor(p,o){if(cur()===p)return alloc(p,o);const L=S.lane,V=S.laneV;S.lane=[];S.laneV=[];const r=alloc(p,o);S.lane=L;S.laneV=V;return r}

// ---- sound + haptics
// League points, shown everywhere as this one label (Sam, Dec 24: "LP" confuses people). One change here.
const PTS='pts';const ptsN=n=>n+' '+(n===1?'pt':PTS); // 1 pt, 2 pts
let AC=null;
// new look: the kit's real machine sounds (struck chimes, relay clicks, the knocker) stand in where they exist
const EMSND={click:null,take:'draw',flip:'flip',warn:'warning',danger2:'warning',tilt:'tilt',obj:'objective',mb:'multiball',knock:'special',mult:'bonus',match:'match',tick:null,rl:'objective',saved:'bonus'};
function snd(k){if(!SET.sound)return;if(ffQuiet())return;
 if(window.LeagueNight&&EMSND[k]!==undefined){if(EMSND[k])playKit(EMSND[k]);return}
 withAudio(c=>{AC=c;sndNow(k)})}
function sndNow(k){try{
 const era=document.body.dataset.era||'dmd';
 // Electromechanical: chime unit (10s/100s/1000s bells) and a mechanical buzzer for tilt
 const EMN={flip:[[523,.12]],take:[[440,.08]],obj:[[523,.25],[659,.25],[784,.45]],tilt:[[90,.5,'square'],[0,.05],[90,.35,'square']],rl:[[784,.18],[1046,.3]],warn:[[392,.2]],danger2:[[392,.18],[392,.18]],mb:[[523,.2],[659,.2],[784,.2],[1046,.5]],saved:[[659,.2],[880,.35]],click:[[1200,.03,'square']],tick:[[1046,.09]],mult:[[784,.2],[1046,.35]],knock:[[70,.09,'square'],[0,.06],[1046,.6]],match:[[1046,.4],[1318,.4],[1568,.8]]};
 const BASE={flip:[[660,.05]],take:[[520,.04]],obj:[[523,.08],[659,.08],[784,.14]],tilt:[[150,.4,'sawtooth'],[110,.3,'sawtooth']],rl:[[880,.07],[1175,.1]],warn:[[330,.09],[0,.04],[330,.12]],danger2:[[392,.1],[294,.1],[392,.1],[294,.18]],mb:[[523,.09],[659,.09],[784,.09],[1046,.3]],saved:[[392,.1],[523,.18]],click:[[400,.03]],tick:[[1320,.018]],mult:[[784,.06],[1046,.06],[1568,.16]],horn:[[98,1.1,'sawtooth'],[0,.15],[82,1.4,'sawtooth']],knock:[[70,.09,'square'],[0,.05],[880,.2]],match:[[784,.12],[1046,.12],[1318,.3]]};
 const N=(era==='em'?EMN:BASE)[k]||[];
 const out=AC.createGain();out.gain.value=era==='ss'?.55:1;let dst=out;
 if(era==='modern'){const f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=2600;f.Q.value=4;out.connect(f);f.connect(audioOut())}else out.connect(audioOut());
 let t=AC.currentTime;N.forEach(([f,d,ty])=>{if(!f){t+=d;return}
  const voice=(freq,type,vol,len)=>{const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(g);g.connect(dst);o.start(t);o.stop(t+len+.03)};
  if(era==='em'&&!ty){voice(f,'sine',.09,d*2.6);voice(f*2.76,'sine',.03,d*1.2);voice(f*5.4,'sine',.012,d*.6)}          // struck bell
  else if(era==='ss')voice(f,ty||'square',.05,d);                                                                  // early solid-state beeps
  else if(era==='modern'){voice(f,ty||'sawtooth',.045,d*1.3);voice(f*1.005,ty||'sawtooth',.035,d*1.3);voice(f/2,'triangle',.04,d*1.3)} // fat synth
  else voice(f,ty||'triangle',.07,d);                                                                              // dot matrix (original)
  t+=d*(era==='em'?1.05:.9)})}catch(e){reportErr('snd',e)}}
function buzz(p){if(!SET.vib)return;try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}}

// ---- LN-131: other files change these values, and an imported value can't be assigned, so they call these setters
function setSchedule(f){schedule=f}
export {$,CH_BAND,KIND,NET,PCOL,PF,PK,PTS,QUICK,RULES,SET,SKULL,STATS,VH,VW,ZF,allocFor,bandOf,buzz,esc,ffEnd,ffOn,ffQuiet,ffStart,ffTrack,fitZoom,hot,icon,myTurnNow,myTurnView,ptsN,saveSet,saveStats,schedule,setSchedule,snd,solo,store,timer,ui,viewer};
