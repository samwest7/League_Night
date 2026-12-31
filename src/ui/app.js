import {reportErr,getJSON,RC} from './report.js';
import {isSpecial,curVal,COPIES,N_NU,N_LZ,N_RL,BALLS,BXM,CFG,COST2,DEF_M,E,M,NAMES,PF as PF0,PK as PK0,PWD,PWN,S,SH,SHOTS,WARN,alloc,applyCfg,avail,botStep,busy,canFlip,canPlay,cur,defCfg,discardCards,drain,endBall,flip,gain,kind,log,mach,machToCfg,modeB,needDone,objById,refuseLazarus,setCfg,setS,shuffle,startMachine,takeDeck,takeRow,tilt,useLazarus,validCfg,createGame,seedOf,ACTIONS,applyAction,allocWith,readyObjs,botBallText,encS,decS,packS,NOSEND,COLLECTIBLES,unitOf,rowsOf,jpMult,jpOfO,hasSuper,mbLive,JP_MAX,bankOpts,cardUseWhy,need,resetMbRows} from '../engine/game.ts';
// scores on screen: in a game, the machine on the table sets the scale (see ERA_UNIT); off the table pass the machine's name
const uFor=mn=>{if(mn){const d=M.concat(TOUR_MACHINES).find(x=>x.name===mn);return unitOf(d)}const h=document.getElementById('home');return h&&h.hidden&&S&&S.cm?unitOf(S.cm):10000};
const PF=(n,mn)=>PF0(n,uFor(mn)),PK=(n,mn)=>PK0(n,uFor(mn));
import {TOUR_MACHINES,CITIES,RIVALS,tourMachine} from '../engine/tour.ts';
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

// ---- wrappers on the rules engine
const _startBall=E.startBall;
E.startBall=function(){
 setTimeout(()=>{const c=S.players&&S.players[S.cur];if(c&&c.bot&&S.tour)rivalSay(c,'turn',.18)},400);
 const p=cur();
 if(!p.bot){S.skip=false;if(!NET.mode&&!solo()&&S.lastHuman!==S.cur)S.passTo=S.cur;S.lastHuman=S.cur}
 _startBall()};

// ---- era display panels (new look, v0.51): the centre display shows each notice the way the machine's era would
// (EM lamp panel, SS orange segments, DMD dots, modern LCD). When no panel can show, the dot-matrix overlay stands in.
const eraOf=()=>{const m=S&&S.cm&&mach();return (m&&m.era)||'dmd'};
function eraRect(){boardFull();const mid=document.querySelector('.bbx .bmid'),box=document.querySelector('.bbx');if(!mid||!box)return null;const mr=mid.zRect(),br=box.zRect();const ww=Math.min(br.width-16,mr.width*1.9);return{left:mr.left+mr.width/2-ww/2,top:br.top+5,width:ww,height:br.height-10}}
function eraBox(extra,say){const r=eraRect();if(!r)return null;document.querySelectorAll('#fx .erafx').forEach(e=>e.remove());
 const o=document.createElement('div');o.className='erafx'+(extra?' '+extra:'');o.setAttribute('role','status');o.dataset.era=eraOf();
 Object.assign(o.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
 const host=document.createElement('div');host.className='erahost';host.style.transform=`scale(${Math.min(r.width/266,r.height/112).toFixed(3)})`;o.appendChild(host);
 const sr=document.createElement('span');sr.className='sr';sr.textContent=say||'';o.appendChild(sr);$('fx').appendChild(o);
 const p=cur(),bl=Math.min(5,Math.max(BALLS,(p&&p.taken||0)+1));
 eraTiming(p&&p.bot&&SET.speed==='fast'?.65:SET.speed==='instant'?.4:1,SET.speed==='instant'||matchMedia('(prefers-reduced-motion: reduce)').matches);
 o._p=eraPanel(eraOf(),host,{machine:S.cm?mach().name:'',players:Math.min(4,Math.max(1,S.players.length)),balls:bl,p:Math.min(4,S.cur+1),ball:Math.min(bl,(p&&p.taken||0)+1),warn:S.warn||0,accent:S.cm?machColor(mach().name):undefined});
 o._say=sr;return o}
const NOTE_SAY={warn:'Warning',danger:'Danger: next warning tilts',tilt:'Tilt',turn:'',again:'Shoot again',mode:'Mode started',mb:'Multiball',hurry:'Hurry-up',ballover:'Ball over',match:'Match'};
function notice(n){if(ffQuiet()||!$('home').hidden)return false;const o=eraBox('',(NOTE_SAY[n.t]||'')+(n.name?' '+n.name:''));if(!o)return false;
 const id=ui.noteId=(ui.noteId||0)+1;o._p.show(n).catch(e=>reportErr('era',e)).then(()=>{if(ui.noteId!==id||!o.isConnected){o.remove();return}o.classList.add('out');setTimeout(()=>o.remove(),260)});return true}
function turnFx(){if(ui.bonusUntil>Date.now()+40){clearTimeout(ui.turnT);const w=ui.bonusUntil-Date.now()+380;ui.turnAt=Date.now()+w;ui.turnT=setTimeout(turnFx,w);return}ui.turnAt=0;boardFull();const mid=document.querySelector('.bbx .bmid'),box=document.querySelector('.bbx');if(!mid||!box||S.phase!=='play')return;const p=cur();if(!p)return;
 const mine0=NET.mode?p.pid===NET.myId:!p.bot;if(notice({t:'turn',p:S.cur+1,name:p.name+(mine0&&NET.mode?' (you)':''),ball:Math.min(p.taken+1,BALLS+3),color:p.color,sub:mine0?'your shot':'is up'}))return;
 const mr=mid.zRect(),br=box.zRect();const ww=Math.min(br.width-16,mr.width*1.9);
 const d=document.createElement('div');d.className='dmdwarn turnann';d.style.left=(mr.left+mr.width/2-ww/2)+'px';d.style.top=(br.top+5)+'px';d.style.width=ww+'px';d.style.height=(br.height-10)+'px';d.style.setProperty('--pc',p.color||'#e7b84a');
 const mine=NET.mode?p.pid===NET.myId:!p.bot;d.innerHTML=`<b>PLAYER ${S.cur+1}</b><small>${esc(p.name)}${mine&&NET.mode?' (you)':''} \u00b7 ball ${Math.min(p.taken+1,BALLS+3)}</small>`;
 $('fx').appendChild(d);setTimeout(()=>d.remove(),p.bot&&(SET.speed==='fast')?1100:1600)}
function warnFx(level,bot){if(ui.fxOther)return;boardFull();const fx=$('fx'),mid=document.querySelector('.bbx .bmid'),box=document.querySelector('.bbx');if(!mid||!box)return;const mr=mid.zRect(),br=box.zRect();const ww=Math.min(br.width-16,mr.width*1.9),r={left:mr.left+mr.width/2-ww/2,top:br.top+5,width:ww,height:br.height-10};
 const d=document.createElement('div');d.className='dmdwarn'+(level>=2?' danger':'');d.style.left=r.left+'px';d.style.top=r.top+'px';d.style.width=r.width+'px';d.style.height=r.height+'px';
 d.innerHTML=`<b>${level>=2?'DANGER':'WARNING'}</b><small>${level>=2?'next one tilts':'careful'}</small>`;
 const lw=$('lanewarn');if(lw){lw.textContent=level>=2?'\u26a0 DANGER':'\u26a0 WARNING';lw.className=level>=2?'danger on':'on';clearTimeout(ui.lwT);ui.lwT=setTimeout(()=>{lw.className=lw.className.replace(' on','').replace('on','')},1600)}
 const ln=$('lane');if(ln){ln.classList.remove('warnflash','dangerflash');void ln.offsetWidth;ln.classList.add(level>=2?'dangerflash':'warnflash')}if(!notice({t:level>=2?'danger':'warn'})){fx.appendChild(d);setTimeout(()=>d.remove(),1700)}
 const wm=$('wm');if(wm){wm.classList.remove('warnhit');void wm.offsetWidth;wm.classList.add('warnhit')}
 const app=$('app');app.classList.remove('nudgeshk');void app.offsetWidth;app.classList.add('nudgeshk');
 snd(level>=2?'danger2':'warn');if(!bot)buzz(level>=2?[70,50,70,50,70]:[50,40,50])}
// Multiball / wizard: the 3 free cards fly into your hand one at a time, and cleared warnings get the green clear-out.
function freeCardsFx(f){if(!S.players||S.phase==='setup')return; // fired late, after leaving the game (e.g. Open Doors board right after a try)
 const mineView=!f.bot&&(!NET.mode||(cur()&&cur().pid===NET.myId));
 if(f.mb&&f.had>0){const wm=$('wm');if(wm){wm.classList.remove('calm');void wm.offsetWidth;wm.classList.add('calm');const r=wm.zRect(),t=document.createElement('div');t.className='wreset';t.textContent=f.had>1?`\u2212${f.had} WARNINGS`:'\u22121 WARNING';t.style.left=(r.left+r.width/2)+'px';t.style.top=(r.top-6)+'px';$('fx').appendChild(t);setTimeout(()=>t.remove(),1500)}snd('saved')}
 if(!mineView||!f.cards||!f.cards.length)return;const hEl=$('hand');if(!hEl)return;
 const p=cur();const used=new Set();const targets=f.cards.map(c=>{const els=[...hEl.querySelectorAll('.cardx')].filter(e=>!used.has(e)&&p&&p.hand[+e.dataset.i]===c);const e=els[els.length-1]||null;if(e)used.add(e);return e});
 targets.forEach(e=>e&&e.classList.add('pendraw'));
 const pb=$('players').getBoundingClientRect(),sx=window.innerWidth/2,sy=pb.bottom+40;
 f.cards.forEach((c,i)=>setTimeout(()=>{const tg=targets[i];const el=document.createElement('div');el.className='drawfly';el.innerHTML=cardHtml(c,'','tabindex="-1" disabled')+'<b>FREE CARD</b>';
  el.style.left=(sx-43)+'px';el.style.top=(sy)+'px';$('fx').appendChild(el);snd('take');
  const tr=tg&&tg.isConnected?tg.getBoundingClientRect():hEl.getBoundingClientRect();const dx=tr.left+tr.width/2-sx,dy=tr.top+tr.height/2-(sy+60);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{el.style.transform=`translate(${dx}px,${dy}px) scale(${Math.max(.5,(tr.width||60)/86)})`;el.classList.add('go')}));
  setTimeout(()=>{el.remove();if(tg){tg.classList.remove('pendraw');tg.classList.add('justdrawn');setTimeout(()=>tg.classList.remove('justdrawn'),1400)}},900)},i*380))}
function rlAnim(f){const fx=$('fx'),lane=$('lane'),wm=$('wm');const lr=(lane&&lane.offsetParent?lane:$('app')).zRect(),mr=wm.zRect();
 const el=document.createElement('div');el.className='rlfly';el.innerHTML=f.t==='lzr'?cardHtml('LZ','','tabindex="-1" disabled')+'<b>\u22122 WARNINGS</b>':cardHtml('RL','','tabindex="-1" disabled')+'<b>\u22121 WARNING</b>';
 const cx=lr.left+lr.width/2,cy=lr.top+lr.height/2;el.style.left=(cx-45)+'px';el.style.top=(cy-70)+'px';
 el.style.setProperty('--dx',(mr.left+mr.width/2-cx)+'px');el.style.setProperty('--dy',(mr.top+mr.height/2-cy+40)+'px');fx.appendChild(el);
 setTimeout(()=>{wm.classList.remove('calm');void wm.offsetWidth;wm.classList.add('calm')},1050);setTimeout(()=>el.remove(),1700)}
// Tutorial: arrange the deck so the first flips complete the easiest objective (every new player scores early)
function stackFirstBall(p){let best=null;for(const o of mach().obj){if(!avail(p,o)||!o.r||o.r.length>4)continue;const have=p.hand.slice(),miss=[];
  for(const x of o.r){const i=have.indexOf(x);if(i>=0)have.splice(i,1);else miss.push(x)}
  if(miss.length>3||miss.some(x=>WARN[x]))continue;if(!best||miss.length<best.miss.length)best={o,miss}}
 if(!best)return;const want=best.miss;
 for(let n=want.length-1;n>=0;n--){const x=want[n];let idx=-1;for(let i=0;i<S.deck.length;i++)if(S.deck[i]===x){idx=i;break}if(idx<0)continue;S.deck.splice(idx,1);S.deck.push(x)}}
// Tutorial: the first 3 flips of your very first ball never show a warning card, so the lesson lands before the danger.
{const _f=E.flip;E.flip=function(p){if(S.tut&&!p.bot&&!NET.mode&&S.mi===0&&!p.taken&&S.flips===0)stackFirstBall(p);if(S.tut&&!p.bot&&!NET.mode&&S.mi===0&&!p.taken&&S.flips<3&&S.deck.length){const top=S.deck.length-1;if(WARN[S.deck[top]]){for(let i=top-1;i>=0;i--)if(!WARN[S.deck[i]]&&S.deck[i]!=='NU'){[S.deck[i],S.deck[top]]=[S.deck[top],S.deck[i]];break}}}return _f(p)}}
const _complete=E.complete;
E.complete=function(p,o){const r=_complete(p,o);if(r&&!p.bot&&solo()){if(o.mb)STATS.multiballs++;if(o.needs&&isSpecial(o))STATS.specials=(STATS.specials||0)+1;else if(o.needs)STATS.wizards++;saveStats()}return r};
// Video modes (modern tour machines, local games only): you play a mini-game; rivals get a simulated result.
const _complete2=E.complete;
E.complete=function(p,o){const r=_complete2(p,o);if(r&&S.tour&&!NET.mode&&(o.p>=10||o.mb||o.jp||o.needs)){if(p.bot)rivalSay(p,'big',.6);else rivalSay(null,'youbig',.4)}if(r&&o.video&&!NET.mode){
  const give=(pl,award)=>{if(!award)return;pl.ms+=award;if(S.ballRec)S.ballRec.obj.push({id:o.id+'v',n:'Video mode',p:award});render()};
  if(p.bot){const award=Math.round(o.p*1.5*Math.min(1,.3+Math.random()*.55+(p.bold||0)*.2));give(p,award);toast(`${p.name} played ${o.n}: +${PK(award)} video bonus`)}
  else{S.vmOpen=1;setTimeout(()=>runVideoMode(o.video,esc(o.n),o.p,award=>{S.vmOpen=0;give(p,award);snd(award?'obj':'click')},n=>PK(n)),450)}}
 return r};
const _tilt=E.tilt;
E.tilt=function(p){_tilt(p);
 if(!p.bot&&NET.mode!=='guest')setTimeout(()=>{if(S.phase==='play'&&S.tiltWait&&cur()===p&&!S.trim&&!readyObjs(p).length){if(S.dlog)S.dlog.push(['~e']);endBall(p);render();if(S.dlog&&S.phase==='over')dailySubmit()}},2500)}; // 2.5 s: the tilting card, then the tilt, before the ball ends (v0.57)
const _finishBall=E.finishBall;
E.finishBall=function(p){
 if(!p.bot&&S.tut&&(!NET.mode||p.pid===NET.myId)){S.tutP=S.tutP||{};S.tutP[S.cur]=1;const left=S.players.some((q,i)=>!q.bot&&!S.tutP[i]&&(!NET.mode||q.pid===NET.myId));if(!left){S.tut=false;SET.tutDone=true;saveSet()}}
 const tilted=!!(S.ballRec&&S.ballRec.tilt);const me=S.players.find(q=>!q.bot);const preMe=me?me.ms:0,preP=p.ms;
 _finishBall(p);if(p.bot&&S.botNote){toast(S.botNote);S.botNote=null}
 if(S.tour&&!NET.mode&&me){if(tilted){if(p.bot)rivalSay(p,'tilt',.7);else rivalSay(null,'youtilt',.6)}
  else if(p.bot&&p.ms>me.ms&&preP<=preMe)rivalSay(p,'lead',.5)}};
// ---- small notifications stack under the scoreboard: ball summary, then toasts, then rival chatter
function noteTop(skipToasts){const pb=$('players');let tp=pb&&$('home').hidden?pb.getBoundingClientRect().bottom+8:70;const rc=$('recapc');
 if(rc&&!rc.hidden){rc.style.top=tp+'px';const h=rc.getBoundingClientRect().height;if(h)tp+=h+6}
 const ts=$('toasts');if(ts){ts.style.top=tp+'px';if(!skipToasts&&ts.children.length)tp+=ts.getBoundingClientRect().height+6}return tp}
// ---- rival chatter (City Tour only)
function rivalSay(p,ev,chance){if(!S.tour||NET.mode||Math.random()>(chance??1))return;if(ui.quipAt&&Date.now()-ui.quipAt<6500)return;
 const city=S.tour.city||(TOUR_MACHINES.find(m=>m.key===S.tour.k)||{}).city;const bots=S.players.map((q,i)=>[q,i]).filter(([q])=>q.bot);if(!bots.length)return;
 const [pl,pi]=p?[p,S.players.indexOf(p)]:bots[Math.floor(Math.random()*bots.length)];const key=rivalKey(pl.name);if(!key)return;const line=quipFor(key,city,ev);if(!line)return;
 if(SET.speed==='instant'&&ev==='turn')return;ui.quipAt=Date.now();
 setTimeout(()=>{const cellEl=document.querySelector(`#players .bsc[data-pl="${pi}"]`);if(!cellEl||!$('home').hidden||$('modal').classList.contains('open'))return;
  document.querySelectorAll('.rquip').forEach(e=>e.remove());const rc=cellEl.getBoundingClientRect();const q=document.createElement('div');q.className='rquip';
  const left=Math.min(Math.max(8,rc.left+rc.width/2-130),window.innerWidth-268);q.style.left=left+'px';q.style.top=(noteTop()+4)+'px';q.style.setProperty('--ax',(rc.left+rc.width/2-left)+'px');
  q.innerHTML=`${faceSvg(key,'qf')}<span><b>${esc(pl.name)}</b>${esc(line)}</span>`;document.body.appendChild(q);setTimeout(()=>{q.classList.add('out');setTimeout(()=>q.remove(),300)},2900)},250)}
const _endMachine=E.endMachine;
E.endMachine=function(){setTimeout(()=>{if(S.phase==='over')try{localStorage.removeItem('ln_host');localStorage.removeItem('ln_guest')}catch(e){}},0);_endMachine();
 if(solo()){const me=S.players.find(p=>!p.bot);STATS.best=Math.max(STATS.best,me.ms);
  if(S.phase==='over'){STATS.nights++;const w=[...S.players].sort((a,b)=>b.lp-a.lp||b.wins-a.wins)[0];if(!w.bot)STATS.wins++}saveStats()}
 if(S.tour&&S.tour.city){S.players.forEach(p=>{p.tt=(p.tt||0)+p.ms;p.mres=p.mres||[];const had=p.mres.reduce((a,x)=>a+x.lp,0);p.mres.push({ms:p.ms,u:unitOf(S.cm),lp:p.lp-had})});if(S.phase==='over')tourRecord()}
 if(S.phase==='over')store.set('ln_save',null)};
const _takeRow=E.takeRow,_takeDeck=E.takeDeck;
E.takeRow=function(p,i){const r=_takeRow(p,i);if(r&&!p.bot)snd('take');return r};
E.takeDeck=function(p){const r=_takeDeck(p);if(r&&!p.bot)snd('take');return r};

function autoFirstFlip(){
 return; // players flip their own first card now
 if(NET.mode==='guest'||S.phase!=='play')return;const p=cur();
 if(!p||p.bot||S.takes>0||S.flips>0||S.drained||busy()||S.recap||S.autoFlip)return;
 S.autoFlip=true;setTimeout(()=>{S.autoFlip=false;if(S.phase==='play'&&cur()===p&&!p.bot&&S.takes===0&&S.flips===0&&!S.drained&&canFlip()){if(S.dlog)S.dlog.push(['~f']);E.flip(p);S.fx=S.fx||{t:'flip'};render()}},S.passTo!=null?50:650)}
function recapMine(r){if(!r)return false;return NET.mode?r.pid===NET.myId:!(S.players[r.pi]&&S.players[r.pi].bot)}
function showRecapCard(r){
 if(!$('home').hidden||(S.phase==='over'&&S.tour&&S.tour.city))return;
 const objPts=r.obj.reduce((a,x)=>a+x.p,0),tot=objPts+r.bonus;const box=$('recapc');
 const rows=r.obj.map(x=>`<div><span>${esc(x.n)}${x.bp?` <i>+${PK(x.bp)} bonus</i>`:''}</span><b>+${PK(x.p)}</b></div>`).join('')+(r.tilt?`<div class="bad"><span>Tilt \u00b7 bonus lost</span><b>${PK(r.lost)}</b></div>`:r.bonus?`<div class="bn"><span>Bonus${r.mult>1?` <i>\u00d7${r.mult}</i>`:''}</span><b>+${PK(r.bonus)}</b></div>`:'');
 box.innerHTML=`<div class="rch"><span>${esc(r.name==='You'?'Your':r.name+"'s")} ball ${r.ball}</span><b>+${PK(tot)}</b><button class="rcx" aria-label="Close">\u00d7</button></div>${rows?`<div class="rcl">${rows}</div>`:'<div class="rcl"><div><span>No shots this ball</span><b></b></div></div>'}`;
 
 box.style.setProperty('--mc',S.cm?machColor(S.cm.name):'#e7b84a');
 box.hidden=false;noteTop();box.classList.remove('in');void box.offsetWidth;box.classList.add('in');clearTimeout(ui.rcT);ui.rcT=setTimeout(()=>{box.hidden=true;noteTop()},4600);
 if(NET.mode==='guest'&&NET.tutL){NET.tutL=false;SET.tutDone=true;saveSet()}}
// End-of-ball bonus, counted in the centre display like a real machine: each thing that built the bonus,
// then the multiplier, then it all counts into the score. A tap skips to the end. The next player shows after.
function bonusCountFx(r){if(!$('home').hidden)return;const p=S.players[r.pi];if(!p)return;
 const quick=p.bot&&(SET.speed==='instant'||S.skip||NET.skipping);
 if(!quick&&!r.tilt&&!r.bonus){const nx=cur();if(notice({t:'ballover',ball:r.ball,next:nx&&nx!==p?nx.name:''})){ui.bonusUntil=Date.now()+1500;ui.resHold=Math.max(ui.resHold||0,ui.bonusUntil)}return}
 if(quick||(!r.tilt&&!r.bonus))return;
 boardFull();const mid=document.querySelector('.bbx .bmid'),box=document.querySelector('.bbx');if(!mid||!box)return;
 document.querySelectorAll('.bcnt2').forEach(e=>e.remove());clearTimeout(ui.bcT);
 const mr=mid.zRect(),br=box.zRect();const ww=Math.min(br.width-16,mr.width*1.9);
 let o,sm,bg,eraK=null;
 if(!ffQuiet()&&(o=eraBox('bcnt2'+(r.tilt?'':' tap'),r.tilt?'Tilt':'Bonus count'))){// new look: the count runs on the machine's own era panel (EM lamps light the bonus ladder)
  const v={lab:'',val:'',k:0,mult:1},up=()=>o._p.frame(v.lab,v.val,v.k,v.mult);eraK=v;
  sm={set textContent(x){v.lab=x;up()}};bg={set textContent(x){v.val=x;up()}};
  if(!r.tilt){const em=document.createElement('em');em.className='bck erask';em.textContent='tap to skip';o.appendChild(em)}}
 else{o=document.createElement('div');o.className='dmdwarn bcnt2'+(r.tilt?' danger':'');o.style.cssText=`left:${mr.left+mr.width/2-ww/2}px;top:${br.top+5}px;width:${ww}px;height:${br.height-10}px;--pc:${p.color||'#e7b84a'}`;
 o.innerHTML='<small class="bcs"></small><b class="bcb"></b><em class="bck">tap to skip</em>';$('fx').appendChild(o);
 sm=o.querySelector('.bcs');bg=o.querySelector('.bcb')}
 const fin=(ms)=>{ui.bonusUntil=Date.now()+ms;ui.resHold=Math.max(ui.resHold||0,ui.bonusUntil);clearTimeout(ui.bcT);ui.bcT=setTimeout(()=>{o.classList.add('out');setTimeout(()=>o.remove(),300);off()},ms)};
 if(r.tilt){if(eraK){o._p.show({t:'tilt',sub:(p.name==='You'?'':p.name+' \u00b7 ')+'bonus lost'});snd('tilt');fin(1800);return}sm.textContent=(p.name==='You'?'':p.name+' \u00b7 ')+'bonus lost';bg.textContent='TILT';o.querySelector('.bck').remove();snd('tilt');fin(1500);return}
 // what built the bonus: shots that add to it, then whatever came from the inlane
 const mult=r.mult||1,base=mult>1?Math.round(r.bonus/mult):r.bonus;
 let items=r.obj.filter(x=>x.bp>0).map(x=>[x.n,x.bp]);const fromObj=items.reduce((a,x)=>a+x[1],0);
 if(base-fromObj>0)items.push(['Inlane',base-fromObj]);if(!items.length)items=[['Bonus',base]];
 if(items.length>5){const rest=items.slice(4);items=items.slice(0,4).concat([[`${rest.length} more`,rest.reduce((a,x)=>a+x[1],0)]])}
 const end=r.ms,start=Math.max(0,end-r.bonus);
 const steps=[];let run=0;
 for(const [n,v] of items){const from=run;run+=v;steps.push({ms:300,lab:n.toUpperCase()+' +'+PK(v),from,to:run,fmt:PK,sound:'tick'})}
 if(mult>1)steps.push({ms:520,lab:'BONUS \u00d7'+mult,from:base,to:r.bonus,fmt:PK,sound:'mult',cls:'mx'});
 steps.push({ms:Math.min(900,420+r.bonus*20),lab:(p.name==='You'||(NET.mode&&p.pid===NET.myId)?'YOUR':esc(p.name).toUpperCase()+'\u2019S')+' SCORE',from:start,to:end,fmt:PF,sound:'tick',cls:'sc'});
 let i=0,raf=0,skipped=false;
 const cellS=()=>document.querySelector(`#players .bsc[data-pl="${r.pi}"] .bs`);const RL=mach().era==='em'&&REELS[r.pi];if(RL){ui.bonusPi=r.pi;RL.ms=Infinity;RL.r.setScore(pfNum(PF(start)),1,{instant:true})}const setCell=(c,v)=>{if(RL){RL.r.setScore(pfNum(v),1);return}c.innerHTML=emScore(v)};{const c=cellS();if(c&&!RL)setCell(c,PF(start))} // keep the machine's own score display (reels) through the count
 const show=(st,k)=>{const v=st.fmt(Math.round(st.from+(st.to-st.from)*k));bg.textContent=v;if(st.cls==='sc'){const c=cellS();if(c)setCell(c,v)}};
 const next=()=>{if(skipped||!o.isConnected)return;if(i>=steps.length){fin(500);return}
  const st=steps[i++];if(eraK){eraK.k=(i-1)/steps.length;eraK.mult=st.cls==='mx'||st.cls==='sc'&&mult>1?mult:1}sm.textContent=st.lab;o.classList.toggle('mx',st.cls==='mx');o.classList.toggle('sc',st.cls==='sc');snd(st.sound);let t0=null;
  const step=ts=>{if(skipped||!o.isConnected)return;if(t0==null)t0=ts;const k=Math.min(1,(ts-t0)/st.ms);if(eraK)eraK.k=(i-1+k)/steps.length;show(st,1-Math.pow(1-k,2));if(k<1)raf=requestAnimationFrame(step);else setTimeout(next,90)};raf=requestAnimationFrame(step)};
 const skip=e=>{if(skipped)return;skipped=true;cancelAnimationFrame(raf);e&&(e.preventDefault(),e.stopPropagation());const st=steps[steps.length-1];if(eraK){eraK.k=1;eraK.mult=mult}sm.textContent=st.lab;o.classList.add('sc');show(st,1);o.querySelector('.bck')?.remove();fin(450)};
 function off(){try{document.removeEventListener('pointerdown',skip,true)}catch(e){}} // on a tilt there is no skip listener yet
 document.addEventListener('pointerdown',skip,true);
 const total=steps.reduce((a,x)=>a+x.ms+90,0)+500;ui.bonusUntil=Date.now()+total;ui.resHold=Math.max(ui.resHold||0,ui.bonusUntil);
 next();
 if(NET.mode==='guest'&&NET.tutL&&recapMine(r)){NET.tutL=false;SET.tutDone=true;saveSet()}}
// ---- the Market: opens like a shop over the inlane, with pips for the draws, and closes back into it
function mktState(open,cp){const dr=$('drawer');
 if(open){if(!ui.mktOpen||ui.mktP!==S.cur){ui.mktNeed=S.takes;ui.mktP=S.cur;dr.classList.remove('opening');void dr.offsetWidth;dr.classList.add('opening');
   if(!SET.mktSeen&&cp&&!cp.bot&&(!NET.mode||cp.pid===NET.myId)){SET.mktSeen=1;saveSet();setTimeout(()=>toast('The Market: face-up shots you can draw from when you refill. Or draw blind from the Deck.'),500)}}
  ui.mktNeed=Math.max(ui.mktNeed||0,S.takes);const got=ui.mktNeed-S.takes;
  H($('mktpips')).innerHTML=Array.from({length:ui.mktNeed},(_,i)=>`<i class="${i<got?'on':''}"></i>`).join('');ui.mktOpen=true;return}
 if(ui.mktOpen){ui.mktOpen=false;// close: the shop folds up and the inlane comes back
  const g=dr.cloneNode(true);g.removeAttribute('id');g.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));g.classList.add('mktghost');const rc=$('lane').zRect();
  g.style.cssText=`position:fixed;left:${rc.left}px;top:${rc.top}px;width:${rc.width}px;display:block;z-index:30;pointer-events:none`;$('fx').appendChild(g);setTimeout(()=>g.remove(),420);
  const ln=$('lane');ln.classList.remove('back');void ln.offsetWidth;ln.classList.add('back')}}
// another player's draw: the card they took flies from the Market to their score box
function mktFly(chg,prev,blind){if(SET.speed==='instant')return;const cell=document.querySelector(`#players .bsc[data-pl="${S.cur}"]`);if(!cell)return;
 const cr=cell.zRect();const slots=[...$('lineup').children];
 const go=(el,from)=>{const fr=from.zRect();el.style.cssText=`position:fixed;left:${fr.left}px;top:${fr.top}px;width:${fr.width}px;z-index:61;pointer-events:none;transition:transform .55s cubic-bezier(.5,0,.6,1),opacity .55s`;$('fx').appendChild(el);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{el.style.transform=`translate(${cr.left+cr.width/2-fr.left-fr.width/2}px,${cr.top+cr.height/2-fr.top-fr.height/2}px) scale(.35)`;el.style.opacity='.2'}));setTimeout(()=>el.remove(),620)};
 if(chg.length===1&&slots[chg[0]]){const el=document.createElement('div');el.className='mktfly';el.innerHTML=cardHtml(prev[chg[0]],'','tabindex="-1" disabled');go(el,slots[chg[0]])}
 else if(blind){const d=slots[slots.length-1];if(d){const el=document.createElement('div');el.className='mktfly';el.innerHTML='<div class="cardx deckc"><span class="dq">?</span></div>';go(el,d)}}}
// ---- playing cards into an objective: when you shoot an objective, the cards it uses fly from your hand and
// inlane into its shot slots one by one; a bank shot's three cards merge into one wild on the way in
// the slots of one step: a step card in a row (data-sid) or the tile's own
const stepSlots=(root,id)=>{const st=root&&(root.matches&&root.matches(`[data-sid="${id}"]`)?root:root.querySelector(`[data-sid="${id}"]`));const os=st&&st.querySelector('.os')||root&&root.querySelector('.os');return os?[...os.querySelectorAll('.sl')]:[]};
const objEl=id=>document.querySelector(`#objs [data-id="${id}"]`)||document.querySelector(`#objs [data-sid="${id}"]`);
function objPlan(id,pref,bt){try{
 if(!myTurnNow()||matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
 const p=mine()||cur(),o=objById(id);if(!p||!o)return null;const a=pref==='bank'||bt?allocWith(p,o,pref==='bank'?'bank':null,bt):alloc(p,o);if(!a.ok)return null;
 const hit=objEl(id),tile=hit&&hit.closest('.tile')||hit;const slots=stepSlots(hit,id);if(!slots.length)return null;
 const laneEls=[...$('lane').querySelectorAll('.cardx')];
 const src=x=>x.z==='h'?document.querySelector(`#hand .cardx[data-i="${x.i}"]`):laneEls[x.i];
 const used=new Set(),take=f=>{const j=a.pick.findIndex((x,k)=>!used.has(k)&&f(x));if(j<0)return null;used.add(j);return a.pick[j]};
 const special=new Set([...(a.bankAt||[]),...(a.nuAts||[])]),moves=[];
 o.r.forEach((t,k)=>{if(special.has(k))return;const x=take(y=>y.c===t);if(x)moves.push({k,cards:[x]})});
 (a.nuAts||[]).forEach(k=>{const x=take(y=>y.c==='NU');if(x)moves.push({k,cards:[x]})});
 (a.bankAt||[]).forEach(k=>{const first=take(y=>y.c!=='NU');if(!first)return;const g=[first];for(let i=0;i<2;i++){const x=take(y=>y.c===first.c);if(x)g.push(x)}moves.push({k,cards:g,bank:true})});
 const plan=moves.map(m=>({k:m.k,bank:m.bank,to:slots[m.k].zRect(),cards:m.cards.map(x=>{const el=src(x);return el?{c:x.c,r:el.zRect(),el}:null}).filter(Boolean)})).filter(m=>m.cards.length);
 if(!plan.length)return null;
 const dur=plan.reduce((t,m,i)=>Math.max(t,i*140+(m.bank?900:520)),0);
 return {id,plan,dur,ghost:{html:tile.outerHTML,r:tile.zRect(),sx:(tile.querySelector('.chs')||{}).scrollLeft||0}}}catch(e){return null}}
function playObjAnim(P){const fx=$('fx');if(!fx)return;ui.objAnimUntil=Date.now()+P.dur+60;
 // the real tile re-renders straight away (next step / done), so a frozen copy stays on top while the cards land in it
 let gh=null;if(P.ghost){gh=document.createElement('div');gh.className='objghost';gh.innerHTML=P.ghost.html;const r=P.ghost.r;gh.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;gh.querySelectorAll('.os .sl.f').forEach(x=>x.classList.remove('f'));fx.appendChild(gh);{const cs=gh.querySelector('.chs');if(cs)cs.scrollLeft=P.ghost.sx||0}
  setTimeout(()=>{gh.classList.add('got');setTimeout(()=>gh.remove(),520)},P.dur+40)}if(P.plan.some(m=>m.bank))ui.skipBankFx=Date.now();
 const fly=(c,from,to,delay,ms,cls,done)=>{const el=document.createElement('div');el.className='objfly'+(cls?' '+cls:'');el.innerHTML=cardHtml(c,'','tabindex="-1" disabled');
  el.style.cssText=`left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;transition:transform ${ms}ms cubic-bezier(.45,.05,.4,1),opacity 140ms linear ${ms-140}ms`;fx.appendChild(el);
  setTimeout(()=>{const sx=to.width/from.width,sy=to.height/from.height,s=Math.min(1,Math.max(sx,sy)*1.15);el.style.transform=`translate(${to.left+to.width/2-from.left-from.width/2}px,${to.top+to.height/2-from.top-from.height/2}px) scale(${s})`;if(cls!=='bk')el.style.opacity='.15'},delay+16);
  setTimeout(()=>{el.remove();done&&done()},delay+ms+30);return el};
 const pop=k=>{const t=gh||objEl(P.id);const sl=stepSlots(t,P.id)[k];if(sl){sl.classList.remove('slpop');void sl.offsetWidth;sl.classList.add('slpop','f')}snd('take')};
 P.plan.forEach((m,i)=>{const d=i*140;m.cards.forEach(x=>{if(x.el)x.el.style.visibility='hidden'});
  if(!m.bank){fly(m.cards[0].c,m.cards[0].r,m.to,d,520,'',()=>pop(m.k));return}
  // bank shot: the three cards gather above the slot, flash, and a wild drops in
  const meet={left:m.to.left+m.to.width/2-30,top:m.to.top>100?m.to.top-74:m.to.top+m.to.height+12,width:60,height:84};
  m.cards.forEach((x,j)=>fly(x.c,x.r,{left:meet.left+(j-1)*10,top:meet.top,width:meet.width,height:meet.height},d+j*40,380,'bk'));
  setTimeout(()=>{const f=document.createElement('div');f.className='objbank';f.textContent='BANK';f.style.cssText=`left:${meet.left-20}px;top:${meet.top+20}px`;fx.appendChild(f);setTimeout(()=>f.remove(),600);snd('mult');
   fly('NU',meet,m.to,0,360,'wild',()=>pop(m.k))},d+460)})}
function bankFx(t){const fx=$('fx');bannerRoom();const h=document.createElement('div');h.className='bankfx';
 h.innerHTML=`<div class="bkcards">${[0,1,2].map(i=>`<span style="--i:${i}">${cardHtml(t,'','tabindex="-1" disabled')}</span>`).join('')}<span class="bkwild">${cardHtml('NU','','tabindex="-1" disabled')}</span></div><div class="bkt">BANK SHOT!<small>3 ${esc(SH[t].n)} \u2192 1 wild shot</small></div>`;
 fx.appendChild(h);snd('mb');setTimeout(()=>h.remove(),1900)}
function afterShot(p,o,pref,bt){const a=pref||bt?allocWith(p,o,pref,bt):alloc(p,o);const H=p.hand,L=S.lane,V=S.laneV;
 const hs=new Set(a.pick.filter(x=>x.z==='h').map(x=>x.i)),ls=new Set(a.pick.filter(x=>x.z==='l').map(x=>x.i));
 const before=mach().obj.filter(q=>q!==o&&avail(p,q)&&alloc(p,q).ok);
 p.hand=H.filter((_,i)=>!hs.has(i));S.lane=L.filter((_,i)=>!ls.has(i));S.laneV=V.filter((_,i)=>!ls.has(i));
 const lost=before.filter(q=>!alloc(p,q).ok);p.hand=H;S.lane=L;S.laneV=V;return{a,lost}}
// the end-ball pop-up comes back after each objective it shot (once its effects and any bank choice are done), until the ball ends
function ecBall(){const p=cur();return S.mi+':'+S.cur+':'+(p?p.ballsLeft:'')}
function ecReopen(){clearTimeout(ui.ecT);let n=0;const tick=()=>{if(!ui.ecKey)return;if(++n>120||S.phase!=='play'||!myTurnNow()||ecBall()!==ui.ecKey||!(S.drained||S.tiltWait||S.anyTime)){ui.ecKey=null;return}
 if(busy()||ui.modal||document.querySelector('#fx .hero,#fx .dmdwarn,#fx .erafx,#fx .bankfx,#fx .stamp,.vmode,.bcnt')){ui.ecT=setTimeout(tick,250);return}
 ui.ecAfter=1;ui.modal='endconfirm';showModal()};ui.ecT=setTimeout(tick,400)}
// v0.58 bank choice (Sam): every different set of 3 cards that could pay the bank shot, best first. Best = keeps the most other
// objectives ready, then costs the least inlane bonus, then spends the cards this machine needs least.
function bankChoices(p,o,pref){const L=bankOpts(p,o,pref).map(x=>{const {lost}=afterShot(p,o,pref,x.t);return {t:x.t,a:x.a,lost,u:need(p,x.t)}});
 return L.sort((x,y)=>x.lost.length-y.lost.length||x.a.cost-y.a.cost||x.u-y.u)}
function shootObj(id){const p=mine();const o=objById(id);if(!p||!o||busy())return;const a=alloc(p,o);const b=allocWith(p,o,'bank');
 ui.bankPref=null;ui.bankT=null;
 if(a.ok&&!a.bank&&a.nuAts.length&&b.ok&&b.bank){ui.bankId=id;ui.bankPref='choose';ui.modal='bank';showModal();return} // a Nudge or a bank shot could fill the same slot
 if(a.ok&&a.bank){ui.bankId=id;ui.modal='bank';showModal();return}act('obj',id)}
function machColor(n){if(S.cm&&S.cm.col&&S.cm.name===n)return S.cm.col;n=String(n).toLowerCase();return /haunt|light/.test(n)?'#8fc7ff':/kraken|sea|cruise/.test(n)?'#3fd1c0':/disco/.test(n)?'#ff6ad5':/space|cowboy/.test(n)?'#ffb347':'#e7b84a'}
function machArt(n){n=String(n).toLowerCase();const S0='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
 if(/haunt|light/.test(n))return S0+'<path d="M19 42h10l-2-24h-6z"/><path d="M18 18h12l-2-5h-8z"/><path d="M24 13V9"/><path d="M8 12l9 3M40 12l-9 3M7 20l10-1M41 20l-10-1" opacity=".7"/><path d="M14 42h20"/></svg>';
 if(/kraken|sea|cruise/.test(n))return S0+'<path d="M16 22a8 8 0 1 1 16 0v4H16z"/><circle cx="21" cy="21" r="1.2" fill="currentColor"/><circle cx="27" cy="21" r="1.2" fill="currentColor"/><path d="M17 26c-3 4-7 5-9 3M21 26c-1 5-4 9-7 9M27 26c1 5 4 9 7 9M31 26c3 4 7 5 9 3"/></svg>';
 if(/disco/.test(n))return S0+'<path d="M24 4v6"/><circle cx="24" cy="24" r="13"/><path d="M11 24h26M24 11v26M14 16h20M14 32h20M18 12c-3 7-3 17 0 24M30 12c3 7 3 17 0 24" opacity=".75"/></svg>';
 if(/space|cowboy/.test(n))return S0+'<path d="M8 30c4 3 28 3 32 0"/><path d="M15 29c0-9 3-14 9-14s9 5 9 14"/><path d="M15 23h18" opacity=".7"/><path d="M38 9l1.5 3 3 .5-2.2 2 .6 3-2.9-1.5-2.9 1.5.6-3-2.2-2 3-.5z" stroke-width="1.8"/></svg>';
 const A={ferry:'<path d="M6 30h36l-5 9H11z"/><path d="M14 30v-8h18v8M18 22v-6h10v6"/><path d="M4 43c4-2 8-2 12 0s8 2 12 0 8-2 12 0" opacity=".7"/>',
  citadel:'<path d="M8 40V22h6v-6h20v6h6v18z"/><path d="M8 22h32M20 40v-8h8v8"/><path d="M34 10l6-4" /><circle cx="40" cy="6" r="1.5" fill="currentColor"/>',
  schooner:'<path d="M8 36h32l-4 6H12z"/><path d="M22 36V6l14 26H22M20 10L10 30h10"/>',
  rail:'<rect x="10" y="14" width="22" height="16" rx="2"/><path d="M32 22h6v8h-6M14 14V8h8v6"/><circle cx="15" cy="34" r="4"/><circle cx="29" cy="34" r="4"/><path d="M4 41h40" opacity=".7"/>',
  hill:'<path d="M4 40c10-18 18-26 40-30"/><rect x="18" y="20" width="12" height="7" rx="2" transform="rotate(-28 24 24)"/><path d="M30 9l3-3M34 13l4-2" opacity=".7"/>',
  speedway:'<path d="M6 32l4-9h20l8 5h4v4z"/><circle cx="14" cy="33" r="4"/><circle cx="34" cy="33" r="4"/><path d="M4 18h12M8 13h12" opacity=".7"/>',
  steps:'<path d="M6 42h8v-8h8v-8h8v-8h8v-8h6"/><path d="M6 42h38" opacity=".6"/>',
  fog:'<path d="M12 30a7 7 0 0 1 1-14 10 10 0 0 1 19 2 6 6 0 0 1 2 12z"/><path d="M8 36h30M14 41h22" opacity=".7"/>',
  port:'<rect x="6" y="26" width="16" height="10"/><rect x="22" y="26" width="16" height="10"/><rect x="14" y="16" width="16" height="10"/><path d="M38 6v20M30 6h14M36 6l-8 8" opacity=".8"/>',
  bridge:'<path d="M4 38h40M8 38V22l16-10 16 10v16"/><path d="M8 22h32M16 38V26h16v12" opacity=".75"/>',
  garrison:'<path d="M16 14h16v20H16z"/><path d="M14 14h20l-3-9H17z"/><path d="M18 34v8M30 34v8M16 22h16" opacity=".75"/>',
  fiddle:'<path d="M24 42V24"/><path d="M24 24c0-8 10-8 10-14a6 6 0 0 0-12 0c0 3 3 4 5 3"/><path d="M24 32c-4-1-9 0-12 4M24 28c4-2 9-1 12 2" opacity=".75"/>',
  blues:'<path d="M18 36V10l18-4v24"/><circle cx="14" cy="36" r="4"/><circle cx="32" cy="30" r="4"/><path d="M18 16l18-4" opacity=".7"/>'};
 const k=S.cm&&S.cm.name&&String(S.cm.name).toLowerCase()===n&&S.cm.key;if(k&&A[k])return S0+A[k]+'</svg>';
 return S0+'<circle cx="24" cy="15" r="6"/><path d="M8 36l12-4M40 36l-12-4"/><path d="M10 42h28" opacity=".6"/></svg>'}
function newGame(humans,bots){
 clearTimeout(timer);const tutGame=!SET.tutDone&&humans.length===1;if(tutGame)bots=2;
 const all=humans.map(n=>({name:n,bot:false})).concat(NAMES.slice(1,1+bots).map(n=>({name:n,bot:true})));
 createGame(all.map((x,i)=>({name:x.name,bot:x.bot,color:PCOL[i]})),Object.assign({bank:SET.bank,anyTime:SET.anyTime,modeBonus:SET.modeBonus,keepBonus:!!SET.keepBonus},tutGame?{machines:[TUT_MACHINE],nm:1}:{mdefs:freeDefs()})); // free play: the reworked originals (the tutorial keeps the classic; custom editor machines win)
 S.tut=!SET.tutDone;S.tips=S.tut;S.tutSeen={};S.tutGame=tutGame?1:0;
 ui.modal=null;ui.recSeen=0;$('home').hidden=true;if(S.tut){ui.intro=0;ui.modal='intro';render()}}

// ---- taps that survive re-renders: if the element pressed is replaced before the click lands
// (a server update re-drew that part of the screen), deliver the tap to whatever is now under the finger.
{const TAP='button,[data-a],[data-h],[data-c],[data-bb],[data-pl],[data-id],[data-t],[data-s],.tile,.cardx,#lane';let down=null;
 document.addEventListener('pointerdown',e=>{const el=e.target.closest&&e.target.closest(TAP);down=el?{el,x:e.clientX,y:e.clientY,t:Date.now(),clicked:false}:null},true);
 document.addEventListener('click',()=>{if(down)down.clicked=true},true);
 document.addEventListener('pointerup',e=>{const d=down;if(!d)return;setTimeout(()=>{if(d.clicked||d.el.isConnected||Date.now()-d.t>1500)return;if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>12)return;
  const now=document.elementFromPoint(e.clientX,e.clientY);const el=now&&now.closest&&now.closest(TAP);if(el&&!el.disabled)el.click()},30)},true)}

// ---- the phone's Back button (v0.56, Sam): anywhere but the home screen there is one extra history entry, so Back
// steps back inside the game instead of leaving the site: it closes a pop-up, goes to the screen's parent (its own ‹ button),
// and at the table opens the pause menu. On the home screen the entry is gone again and Back leaves as usual.
const atRoot=()=>!$('home').hidden&&(ui.home||'main')==='main'&&!$('modal').classList.contains('open');
function histSync(){try{if(IN_CLAUDE||ui.histBusy)return;const root=atRoot();
 if(!root&&!ui.histG){history.pushState({lnb:1},'');ui.histG=1}else if(root&&ui.histG){ui.histG=0;ui.histSkip=1;history.back()}}catch(e){}}
function backStep(){const mm=$('modal');
 if(mm.classList.contains('open')){const c=$('mbox').querySelector('[data-a=close]');if(c){c.click();return}if($('home').hidden)return;ui.modal=null;showModal();return} // pop-ups you must answer stay
 if($('home').hidden){if(S.phase==='play'||S.phase==='between')$('menuBtn').click();return}
 if((ui.home||'main')!=='main'){const fx=$('home').querySelector('.fpop .fx');if(fx){fx.click();return}const b=$('home').querySelector('.c-back');if(b){b.click();return}showHome('main')}}
window.addEventListener('popstate',()=>{if(ui.histSkip){ui.histSkip=0;return}if(!ui.histG)return;ui.histG=0;ui.histBusy=1;try{backStep()}catch(e){reportErr('back',e)}finally{ui.histBusy=0}setTimeout(histSync,30)});

// ---- small helpers
function toast(t){if(NET.mode==='host'&&S.phase!=='setup')NET.toast={n:++NET.tsn,t:String(t).slice(0,200)};if(ffQuiet())return; // fast-forward: one summary later instead
 const el=document.createElement('div');el.className='toast';el.textContent=t;const box=$('toasts');noteTop(true);box.appendChild(el);while(box.children.length>2)box.firstChild.remove();setTimeout(()=>el.remove(),2600)}
const EM_NEW={IL:{color:'#2b7fa3',head:'#2b7fa3'},CR:{color:'#5d4a9e',head:'#5d4a9e'}}; // new-look colours for cards newer than the kit bundle
// Bright Kit (Sam, Dec 24, option B): every shot keeps its own bright colour; the header text is ivory or ink, whichever passes 4.5:1
const PAL_BK={LO:['#2f66c4',0],RO:['#1c9dab',1],LR:['#3f9f4c',1],RR:['#9aa31f',1],CR:['#6750b8',0],UF:['#23a062',1],SP:['#eba91a',1],TL:['#d99a10',1],PB:['#d4341f',0],DT:['#e8731c',1],IL:['#2f97c4',1],ST:['#e25f87',1],BT:['#d8701f',1],SC:['#7a50b3',0],CB:['#dc6a9f',1],MG:['#c4302a',0],TY:['#c57a3c',1],RL:['#68a631',1],LZ:['#269d81',1],KH:['#8356c4',0],SW:['#5e94dc',1],NU:['#eba91a',1]};
const PAL_B=Object.fromEntries(Object.entries(PAL_BK).map(([k,v])=>[k,v[0]]));
const emInk=c=>PAL_BK[c]&&PAL_BK[c][1]?'#1d2340':'#fff6df';
const emCol=c=>PAL_B[c]||(SH[c]&&SH[c].c);
function emShot(c){const K=window.LeagueNight&&LeagueNight.SHOTS[c],n=EM_NEW[c],b=PAL_B[c],ink=emInk(c);if(K)return b?{...K,color:b,head:b,ink}:{...K,ink};return n&&SH[c]?{...n,color:b||n.color,head:b||n.head,ink,short:SH[c].s}:null}
function cardHtml(c,cls,attrs,val){
 if(val&&(WARN[c]||c==='RL'||c==='LZ'))cls=(cls?cls+' hv':'hv'); // both badges: the warning sits above the bonus value (v0.57)
 const w=WARN[c]?`<i class="wn">${'!'.repeat(WARN[c])}</i>`:c==='RL'?'<i class="wn calm">-1</i>':c==='LZ'?'<i class="wn calm">-2</i>':'';
 const v=val?`<i class="valm">+${PK(val)}</i>`:'';const a=SH[c].a?`: ${SH[c].a}`:'';
 if(window.LeagueNight&&emShot(c)){const K=emShot(c),disc=`<span class="emic">${icon(c)}</span>`;
  return `<button class="cardx emc${c==='NU'?' wild':''}${cls?' '+cls:''}" style="--shot:${c==='NU'?'#1d2340':K.color};--shot-head:${K.head};--shot-ink:${K.ink}" aria-label="${SH[c].n}${a}${val?', worth '+PK(val)+' bonus':''}" ${attrs||''}><span class="emh">${esc(K.short)}</span><span class="emd">${disc}</span>${w}${v}</button>`}
 return `<button class="cardx${c==='NU'?' wild':''}${cls?' '+cls:''}" style="--band:${SH[c].c}" aria-label="${SH[c].n}${a}${val?', worth '+PK(val)+' bonus':''}" ${attrs||''}><span class="b">${SH[c].s}</span>${icon(c)}${w}${v}</button>`}
const ABBR={LO:'LO',RO:'RO',LR:'LR',RR:'RR',SC:'SC',DT:'DT',SP:'SP',PB:'PB',CB:'CB',TL:'TL',ST:'ST',KH:'KH',BT:'BT',MG:'MG',UF:'UF',TY:'TY',SW:'SW',IL:'IL',CR:'CR'};
function slotsHtml(o,cover,show,bankAt,nuAt){const vp=S.players?viewer():null,fogR=o.fog&&vp?((vp.fogR||{})[o.id]||[]):[];return o.r.map((t,i)=>{if(o.fog&&i>=o.r.length-o.fog&&!fogR.includes(i)&&!(show&&cover[i]))return `<span class="sl fogsl" title="Hidden in the fog: flip this shot to reveal it">?</span>`;const bk=show&&bankAt&&bankAt.includes(i),wd=show&&Array.isArray(nuAt)?nuAt.includes(i):show&&nuAt===i;return `<span class="sl${show&&cover[i]?' f':''}${bk?' bk':''}${wd?' wd':''}${SET.emCircles?' emsl':' emcube'}" style="--c:${emCol(t)}${emShot(t)?';--ch:'+emShot(t).head+';--chi:'+emShot(t).ink:''}" title="${SH[t].n}${bk?' (bank shot)':wd?' (uses your Nudge)':''}">${SET.emCircles&&window.LeagueNight&&LeagueNight.SHOTS[t]?(LeagueNight.chip(t,true).match(/<svg[\s\S]*<\/svg>/)||[''])[0]:icon(t)}${SET.letters?`<em>${ABBR[t]}</em>`:''}${bk?'<b class="bkstar">3\u00d7</b>':''}${wd?'<b class="wdstar">\u2605</b>':''}</span>`}).join('')}
function ptsVal(o){if(S&&S.players&&(o.hup||o.fz||o.jp))o={...o,p:curVal(cur(),o)};const sk=o.skill&&S&&S.skillLive&&S.phase==='play'&&!cur().done[o.id]?2:1,b=modeB(o)*sk,m=(S&&S.pfx>1?S.pfx:1);return {p:o.p*sk,b,m}}
function ptsHtml(o){const {p,b,m}=ptsVal(o);return b?`<span class="pts sp${m>1?' pfx':''}">${PK((p-b)*m)}<em>+${PK(b)}<i>bonus</i></em></span>`:`<span class="pts${m>1?' pfx':''}">${PK(p*m)}</span>`}
// v0.59 (Sam's option 2): on the board the reward box is the points on one line, and a mode's bonus is a small red line under the name
function ptsOne(o){const {p,b,m}=ptsVal(o);return `<span class="pts${m>1?' pfx':''}">${PK((p-b)*m)}</span>`}
function bonusSub(o){const {b}=ptsVal(o);return b?`<span class="bsub">+${PK(b)} bonus</span>`:''}
function tileHtml(o,p,opt){
 opt=opt||{};const k=kind(o),done=!o.jp&&p.done[o.id],av=avail(p,o),mt=myTurnView()&&cur()===p;
 if(opt.preview){
  const why=o.after?`Next \u00b7 after ${objById(o.after).n}`:o.jp?'Next \u00b7 during multiball':o.needs?(mach().deck?`Locked \u00b7 ${o.needs.filter(x=>needDone(p,x)).length}/${o.needs.length}: ${o.needs.map(x=>x==='mb'?'multiball':x==='sj'?'super jackpot':(objById(x)||{n:x}).n).join(' + ')}`:`Locked \u00b7 ${o.needs.filter(x=>needDone(p,x)).length}/${o.needs.length}: multiball + ${o.needs.length===2?'the mode':o.needs.length===3?'both modes':'all modes'}`):'Next';
  // a wizard lists what it needs, ticked off as you finish each one
  if(o.needs){const nm=x=>x==='mb'?'Multiball':x==='sj'?'Super jackpot':(objById(x)||{n:x}).n;const dn=o.needs.filter(x=>needDone(p,x)).length;
   return `<div class="tile next wzt" style="--band:${KIND[k]}" data-pid="${o.id}"${opt.inc?` data-inc="${opt.inc}"`:''}><span class="t">${esc(o.n)}</span><span class="k">${isSpecial(o)?'Special \u00b7 lights at':'Wizard'+(opt.inc?' MB':'')+' \u00b7'} ${dn}/${o.needs.length}${isSpecial(o)?'':' done'}</span><div class="wzl">${o.needs.map(x=>`<span class="${needDone(p,x)?'y':''}">${needDone(p,x)?'\u2713':'\u25CB'} ${esc(nm(x))}</span>`).join('')}</div>${ptsOne(o)}</div>`}
  return `<div class="tile next" style="--band:${bandOf(o,k)}" data-pid="${o.id}"><span class="t">${esc(o.n)}</span>${bonusSub(o)}<span class="k">${why}</span><div class="os">${slotsHtml(o,[],false)}</div>${ptsOne(o)}</div>`}
 const a=av?allocFor(p,o):{ok:false,cover:o.r.map(()=>false)};
 const ready=mt&&av&&a.ok&&canPlay();const have=a.cover.filter(Boolean).length;
 let sub;const tb=(t,c)=>`<span class="tb ${c}">${t}</span>`;const skl=o.skill&&S.skillLive&&!done&&S.phase==='play'&&cur()===p;const pi=S.players?S.players.indexOf(p):-1,rb=o.race&&S.raceBy?S.raceBy[o.id]:null;const keys=[skl?tb('SKILL \u00d72','sk'):'',opt.label?tb(esc(opt.label),'st'):'',o.bx?tb(BXM(o)+'\u00d7 BONUS','bx'):'',o.eb?tb('+1 BALL','eb'):'',startTags(o,tb),huTag(o,tb),o.needs&&isSpecial(o)?tb('+1 CREDIT','cr'):'',o.collect?tb(o.collect===2?'COLLECT \u00b7 KEEPS':S.atMax&&cur()===p&&S.phase==='play'?'COLLECT \u00b7 BONUS AT MAX':'COLLECT BONUS','cl'):'',o.hurry&&!done?(()=>{const live=cur()===p&&S.phase==='play';const left=o.hurry-S.flips;return !live?tb(`HURRY \u2264${o.hurry} FLIPS`,'hu'):left<0?tb('NEXT BALL','hu off'):left===0?tb('HURRY \u00b7 LAST CHANCE','hu last'):tb(`HURRY \u00b7 ${left} FLIP${left>1?'S':''} LEFT`,left===1?'hu last':'hu')})():'',o.hup?(()=>{const t=(S.hu||{})[o.id];const left=t==null?-1:o.hup.flips-((S.flips||0)-t)-1;return t==null||left<-1?tb('HURRY-UP \u00b7 NOT LIT','hu off'):left<=0?tb('HURRY-UP \u00b7 LAST CHANCE','hu last'):tb(`HURRY-UP \u00b7 ${left+1} FLIPS`,left<=1?'hu last':'hu')})():'',o.fz?tb('FRENZY \u00d7'+(((S.fz||{})[o.id]||0)+1),'lapt'):'',o.race?tb(rb==null?'RACE':rb===pi?'WON':'HALF VALUE','rc'):'',o.rep?REP_TAG:'',o.lap?tb('LAP '+((p.laps&&p.laps[o.id]||0)+1),'lapt'):'',o.ot?tb('+'+PK(o.ot)+' / FLIP','ot'):'',o.video?tb('VIDEO MODE','vd'):'',o.fog?tb('FOG','fg'):''].join('');
 if(done)sub=tb('\u2713 DONE','dn');
 else if(ready)sub=keys+(a.cost?tb(`\u2212${PK(a.cost*(S.mult||1))} bonus`,'cost'):'');
 else if(o.jp)sub=jpTags(p,o,tb);
 else sub=keys;
 if(opt.chain){const c=opt.chain;// one full-width tile for a whole step row (Sam's design "E"): a sideways header, then the steps.
  // The current step's shots sit in its card (the play animation flies cards to .os). v0.58: a multiball row can have two current
  // steps (jackpot and super both lit); each gets its own slots, and when both are ready the player taps the step card itself.
  const lab=opt.label?tb(esc(opt.label),'st'):'';
  const R=c.minis.map(m=>{if(m.st!=='cur')return m;const v=avail(p,m.o),aa=v?allocFor(p,m.o):{ok:false,cover:m.o.r.map(()=>false)};return {...m,av:v,a:aa,rdy:mt&&v&&aa.ok&&canPlay()}});
  const rd=R.filter(m=>m.rdy),pick=rd.length>1,lead=rd[0]||R.find(m=>m.st==='cur'),tid=lead?lead.o.id:o.id;
  const pay=m=>m.rdy?(m.a.cost?tb(`\u2212${PK(m.a.cost*(S.mult||1))} bonus`,'cost'):''):'';
  const tags=m=>{const x=m.o;if(x.jp)return pay(m);if(m.st==='cur'&&x===o)return keys.replace(lab,'')+pay(m);return [x.bx?tb(BXM(x)+'\u00d7 BONUS','bx'):'',x.eb?tb('+1 BALL','eb'):'',startTags(x,tb),huTag(x,tb),x.skill?tb('SKILL','sk'):'',x.collect?tb('COLLECT','cl'):''].join('')+pay(m)};
  const val=x=>x.jp?curVal(p,x):x.p;
  // v0.58 (Sam, mocks 2b/3): points top-right beside the name; a multiball row's start drops the word Multiball (the side label says it)
  const sn=x=>{const n=String(x.n);if(c.head.t==='MULTIBALL'&&x.mb){const t=n.replace(/\s*\bMultiball\b/i,'').trim();if(t)return t}if(c.head.t==='WIZARD'&&x.jp){const t=n.replace(/^\s*Wizard\s+/i,'').trim();if(t)return t}return n}; // v0.59: Jackpot / Super under the WIZARD label
  const cards=R.map(m=>{const x=m.o,st=m.st,tg=tags(m);return `<div class="chm ${st}${m.rdy?' rdy':''}${m.lk?' lk':''}${startsMode(x)?' mbst':''}" data-sid="${x.id}"${pick&&m.rdy?` data-id="${x.id}" role="button" tabindex="0" aria-label="Shoot ${esc(x.n)} for ${PK(val(x))} points"`:''}><div class="chh"><b class="chn" title="${esc(x.n)}">${st==='done'?'\u2713 ':''}${esc(sn(x))}</b><span class="chp">${PK(val(x))}</span></div>${startSub(x)}<div class="chf">${st==='cur'?`<div class="os">${slotsHtml(x,m.a.cover,m.av,m.a.ok?m.a.bankAt:null,m.a.nuAts||[])}</div>`:`<div class="mos">${slotsHtml(x,st==='done'?x.r.map(()=>true):[],st==='done')}</div>`}${tg?`<div class="cht">${tg}</div>`:''}${x.jp?jpChip(p,x):''}</div></div>`}).join('');
  // v0.59 (Sam's wizard option B): before it starts, the wizard row has two lines: what it needs (n/N and a chip per mode), then
  // three step cards (the start, Jackpot, Super) that fit the width without swiping; the jackpots stay locked until it runs
  const wzw=c.wzw?(()=>{const nd=o.needs||[],nm=x=>x==='mb'?'Multiball':x==='sj'?'Super jackpot':(objById(x)||{n:x}).n,dn=nd.filter(x=>needDone(p,x)).length;
   return `<div class="wzreq"><b class="rh">${dn}/${nd.length}</b><span class="rl">${nd.map(x=>`<span class="${needDone(p,x)?'ok':''}">${needDone(p,x)?'\u2713':'\u25CB'} ${esc(nm(x))}</span>`).join('')}</span></div>`})():'';
  const strip=c.wzw?`<div class="chs wzw n${R.length}" data-ch="${esc(c.key)}" data-cur="${tid}">${wzw}<div class="wzc">${cards}</div></div>`:`<div class="chs n${R.length}" data-ch="${esc(c.key)}" data-cur="${tid}">${cards}</div>`;
  const h=c.head,fs=Math.min(10.5,Math.max(8,56/(Math.max(...h.t.split(' ').map(w=>w.length))*.68))).toFixed(1),one=rd.length===1?rd[0].o:null;
  const wzr=c.head.t==='WIZARD';
  return `<div class="tile chain${wzr?' wzrow':''}${c.wzw?' wzwait':''}${rd.length?' ready':''}${pick?' pick':''}" style="--band:${wzr?KIND.wz:CH_BAND[c.head.t]||KIND[k]}" data-id="${tid}" ${one?`role="button" tabindex="0" aria-label="Shoot ${esc(one.n)} for ${PK(val(one))} points, ${esc(opt.label||'')}"`:`aria-label="${esc(h.t)}${h.w?' '+esc(h.w):''}, ${esc(pick?'tap the step to shoot':opt.label||'')}"`}><span class="chlw"><span class="chl" style="font-size:${fs}px"><b>${esc(h.t)}</b>${h.w?`<small>${esc(h.w)}</small>`:''}</span></span>${strip}</div>`}
 const tag=ready?'button':'div';
 const osH=`<div class="os">${slotsHtml(o,a.cover,av,a.ok?a.bankAt:null,a.nuAts||[])}</div>`;
 // v0.58 (Sam, mock 1b): the tags sit on the shots line at the bottom-right, so tiles are shorter (powers keep their own layout)
 return `<${tag} class="tile${opt.mini?' mini':' ftl'}${done?' done':ready?' ready':''}${huOff(o)?' huoff':''}" style="--band:${bandOf(o,k)}" data-id="${o.id}"${opt.inc?` data-inc="${opt.inc}"`:''} ${ready?`aria-label="Shoot ${esc(o.n)} for ${PK(o.p)} points"`:''}><span class="t">${esc(o.n)}${opt.mini&&o.pw?`<small>${PWD[o.pw]}</small>`:''}${opt.mini&&startsMode(o)?`<small>${START_SUB}</small>`:''}</span>${opt.mini?`<span class="k">${sub}</span>${osH}`:`${bonusSub(o)}${startSub(o)}<div class="ft">${osH}<span class="k">${sub}</span></div>`}${opt.mini?ptsHtml(o):ptsOne(o)}</${tag}>`}
// v0.56 (Sam's "half width" multiball tile): a step chain (locks to multiball, bonus ladders, timetables) is one normal tile.
// Title, Step x/N, the current step's points, and a sideways row of mini steps (done, current, later). The current step lights
// the whole tile when it's ready and a tap scores it, as before. Rendering only: the rules still see separate objectives.
// the sideways header (Sam): the chain's type, MULTIBALL / MODE / EXTRA BALL / BONUS. A machine with two or more chains of one
// type adds one word naming each (MULTIBALL / Disco, MODE / Lamp). Machine data can set ct (type) and sn (short name) on a step.
const CH_SKIP=new Set(['the','a','an','of','to','and','in','on','at','for','multiball','mode','lock','light','start','collect','extra','ball','bonus','2\u00d7','3\u00d7','4\u00d7','5\u00d7']);
function chainType(st){const x=st.find(o=>o.ct);return x?String(x.ct).toUpperCase():st.some(o=>o.needs&&!o.mini)?'WIZARD':st.some(o=>o.mb||o.slock)?'MULTIBALL':st.some(o=>o.el||o.eb)?'EXTRA BALL':st.every(o=>o.bx)?'BONUS':'MODE'}
function chainWord(st,type,last){const x=st.find(o=>o.sn);if(x)return String(x.sn);const src=type==='MULTIBALL'?(st.find(o=>o.mb||o.slock)||st[0]).n:st[0].n;
 const w=String(src).replace(/[^A-Za-z0-9'\- ]/g,' ').split(/\s+/).filter(t=>t&&!CH_SKIP.has(t.toLowerCase())&&!/^\d+$/.test(t));const pick=w.length?(last?w[w.length-1]:w[0]):String(src).split(' ')[0];return pick.charAt(0).toUpperCase()+pick.slice(1)}
// every step row on this machine (for the one-or-several header rule). v0.58: rows come from the machine data (engine rowsOf):
// a start objective plus everything linked by `after`; a multiball row also holds its jackpots. Never from id names.
function machChains(){return rowsOf(mach()).map(r=>r.steps)}
function chainHead(steps){const t=chainType(steps);if(t==='WIZARD')return {t,w:chainWord(steps,t,false)};let same=[];try{same=machChains().filter(c=>chainType(c)===t)}catch(e){}
 if(same.length<2&&!steps.some(o=>o.sn))return {t};
 // one word each; if two chains would get the same word, use the other end of their names
 const L=true; // the last telling word: Storm, Sail, Disco, Lamp, Deck (the first if two would match)
 let w=chainWord(steps,t,L);if(same.some(c=>c[0].id!==steps[0].id&&chainWord(c,t,L)===w))w=chainWord(steps,t,!L);return {t,w}}
// jackpot tags (v0.58): x n on a live jackpot, the super's state, locked after five jackpots until the super
function jpTags(p,x,tb){const mid=jpOfO(x),live=mbLive(p,mid),n=(S.jpN||{})[mid]||0;
 if(x.sj){if(!live)return tb(`AFTER ${x.sj} JACKPOT${x.sj>1?'S':''}`,'st');if(n>=x.sj)return tb('SUPER LIT \u00d7'+jpMult(x),'go');const l=x.sj-n;return tb(`${l} MORE JACKPOT${l>1?'S':''}`,'st')}
 if(!live)return tb('DURING MULTIBALL','st');if(hasSuper(mid)&&n>=JP_MAX)return tb('LOCKED \u00b7 GET THE SUPER','st');return tb('JACKPOT \u00d7'+jpMult(x),'go')}
// v0.58 (Sam): small chips on the jackpot steps instead of tags: x n on a jackpot (from x2), MAX when jackpots are locked until
// the super, and n/N JPs on the super once a jackpot is in (green when the super is lit)
function jpChip(p,x){const mid=jpOfO(x);if(!mbLive(p,mid))return '';const n=(S.jpN||{})[mid]||0;
 if(x.sj)return n>=1?`<span class="jpc${n>=x.sj?' ok':''}" title="Jackpots toward the super">${Math.min(n,x.sj)}/${x.sj} JPs</span>`:'';
 if(hasSuper(mid)&&n>=JP_MAX)return '<span class="jpc mx" title="Jackpots are locked: collect the super">MAX</span>';const k=jpMult(x);return k>1?`<span class="jpc ok">\u00d7${k}</span>`:''}
// one step row as one tile. Done steps, the current step(s), later steps. During its multiball the row stays: the qualify steps and the
// start are done and the jackpots are the current steps (both lit when the super is lit too). A finished row shows every step done.
// v0.59: a wizard multiball that hasn't started: the full-width two-line row (see wzw in tileHtml). The start card is current
// (lit when it can be shot) once every required mode is done; Jackpot and Super are locked until the wizard runs.
function wzWaitTile(p,row){const wz=row.wz,av=avail(p,wz);
 const minis=row.all.map(x=>({o:x,st:x===wz&&av?'cur':'next',lk:!(x===wz&&av)}));
 return tileHtml(wz,p,{label:'Wizard multiball',chain:{head:chainHead(row.steps),minis,key:row.key,wzw:1}})}
function rowTile(p,row){const st=row.steps,si=st.findIndex(x=>!p.done[x.id]),run=(row.mb||!!row.wz)&&row.mbs.some(id=>mbLive(p,id));
 const minis=row.all.map((x,i)=>({o:x,st:x.jp?(run&&avail(p,x)?'cur':'next'):si<0||i<si?'done':i===si?'cur':'next'}));
 const c1=minis.find(m=>m.st==='cur'),o=c1?c1.o:st[st.length-1];
 const label=row.wz&&!o.jp?'Wizard multiball':o.jp?(row.jps.filter(x=>minis.find(m=>m.o===x).st==='cur').length>1?'Jackpot or super':'Multiball live'):o.slock&&!p.done[o.id]?`Locks ${S.slocks||0}/${o.slock} \u00b7 shared`:si<0?'Complete':st.length>1?`Step ${si+1}/${st.length}`:row.mb?'Multiball':'';
 return tileHtml(o,p,{label,chain:{head:chainHead(st),minis,key:row.key}})}
// objectives re-render often: a step row keeps where it was swiped to, or shows the current step when it changes
function objsSet(html){const box=$('objs'),keep={};box.querySelectorAll('.chs[data-ch]').forEach(c=>{keep[c.dataset.ch]={x:c.scrollLeft,cur:c.dataset.cur}});H(box).innerHTML=html;
 box.querySelectorAll('.chs[data-ch]').forEach(c=>{const k=keep[c.dataset.ch];if(k&&k.cur===c.dataset.cur){c.scrollLeft=k.x;return}const m=c.querySelector('.chm.cur');if(m)c.scrollLeft=Math.max(0,m.offsetLeft-c.offsetLeft-(m.previousElementSibling?22:0))})}
// The board (v0.58: one builder for every machine; rule 1: every objective appears in exactly one place).
// Order: multiball rows, other step rows, then single objectives in machine order (a mode and its bonus step sit where the mode is),
// extra ball rows, the wizard / Special / Finale, and the powers strip.
const rowIsEB=r=>r.steps.some(o=>o.el||o.eb),rowIsPair=r=>!r.mb&&r.steps.length===2&&!!r.steps[1].bx&&!rowIsEB(r);
function objectivesHtml(p){
 const m=mach(),ob=m.obj,rows=rowsOf(m),inRow=new Set(),out=[],last=[];rows.forEach(r=>r.all.forEach(o=>inRow.add(o.id)));
 const F=h=>({h,full:1}),Hf=h=>({h,full:0}); // full-width rows and half tiles (v0.59: packed so no half tile sits alone)
 const wzs=ob.filter(o=>o.needs&&!o.mini&&!inRow.has(o.id)),em=m.era==='em'||wzs.some(o=>o.spc),pairAt={};rows.filter(rowIsPair).forEach(r=>{pairAt[r.key]=r});
 // v0.58 wizard multiball (Sam, mocks 4b-4h): while it runs, the wizard is a full-width row at the top (start, Wizard Jackpot, Wizard
 // Super); before that (v0.59) a two-line row with the same three steps; a finished once-only wizard is a Completed tile
 // standing for its jackpots too (data-inc). v0.59 (Sam): the wizard (any kind) is always the last thing on the board.
 const wzRows=rows.filter(r=>r.wz),wzRun=r=>r.mbs.some(id=>mbLive(p,id)),wzLate=[];
 for(const r of wzRows){if(wzRun(r))out.push(F(rowTile(p,r)));else wzLate.push(r)}
 rows.filter(r=>r.mb).forEach(r=>out.push(F(rowTile(p,r))));
 rows.filter(r=>!r.mb&&!r.wz&&!rowIsEB(r)&&!rowIsPair(r)).forEach(r=>out.push(F(rowTile(p,r))));
 for(const o of ob){if(pairAt[o.id]){out.push(F(rowTile(p,pairAt[o.id])));continue}if(inRow.has(o.id)||o.pw||wzs.includes(o))continue;out.push(Hf(tileHtml(o,p)))}
 rows.filter(rowIsEB).forEach(r=>out.push(F(rowTile(p,r))));
 // powers: half tiles like the rest (they were a separate two-across strip), so one can fill a gap beside a lone tile
 ob.filter(o=>o.pw&&!inRow.has(o.id)).forEach(o=>out.push(Hf(tileHtml(o,p,{mini:true}))));
 for(const wz of wzs)last.push(isSpecial(wz)?F(specialRow(p,wz)):Hf(avail(p,wz)||p.done[wz.id]?tileHtml(wz,p,{label:!m.deck?'Finale':em?'Special':'Wizard'}):tileHtml(wz,p,{preview:true})));
 for(const r of wzLate){const wz=r.wz,inc=r.jps.map(o=>o.id).join(',');last.push(p.done[wz.id]?Hf(tileHtml(wz,p,{label:'Completed',inc})):F(wzWaitTile(p,r)))}
 return packTiles(out).concat(last).map(x=>x.h).join('')}
// v0.61 (Sam's option A): an EM / SS machine's Special is a full-width row, always last, with a red SPECIAL side label.
// Line 1: LIGHTS AT n/N and a chip per objective it needs (green tick when done). Line 2: the Special's step card (name, points,
// shots) with a backglass SPECIAL lamp (dark until lit, then red and softly flashing) and +1 CREDIT. Lit and payable, the card
// turns gold like any ready step and a tap scores it. Collecting it gives a credit on this phone and relights it.
const SPC_BAND='#e8321f';
function specialRow(p,o){
 const nd=o.needs||[],nm=x=>x==='mb'?'Multiball':x==='sj'?'Super jackpot':(objById(x)||{n:x}).n,dn=nd.filter(x=>needDone(p,x)).length;
 const lit=avail(p,o),mt=myTurnView()&&cur()===p,a=lit?allocFor(p,o):{ok:false,cover:o.r.map(()=>false)},ready=mt&&lit&&a.ok&&canPlay(),done=!lit&&!!p.done[o.id];
 const tb=(t,c)=>`<span class="tb ${c}">${t}</span>`;
 const pay=ready?(a.cost?tb(`\u2212${PK(a.cost*(S.mult||1))} bonus`,'cost'):''):'';
 const req=`<div class="spq"><b class="rh">LIGHTS AT ${dn}/${nd.length}</b>${nd.map(x=>`<span class="c${needDone(p,x)?' ok':''}">${needDone(p,x)?'\u2713':'\u25CB'} ${esc(nm(x))}</span>`).join('')}</div>`;
 const card=`<div class="chm ${lit?'cur':done?'done':'next'}${ready?' rdy':''}" data-sid="${o.id}"><div class="chh"><b class="chn" title="${esc(o.n)}">${done?'\u2713 ':''}${esc(o.n)}</b><span class="chp">${PK(o.p)}</span></div><div class="chf"><div class="os">${slotsHtml(o,lit?a.cover:[],lit,a.ok?a.bankAt:null,a.nuAts||[])}</div><div class="cht spt"><span class="lamp${lit?' on':''}" aria-hidden="true">SPECIAL</span>${tb('+1 CREDIT','cr')}${pay}</div></div></div>`;
 const al=ready?`role="button" tabindex="0" aria-label="Shoot ${esc(o.n)} for ${PK(o.p)} points and a credit, Special lit"`:`aria-label="Special, ${esc(o.n)}: ${lit?'lit':'lights at '+dn+' of '+nd.length}"`;
 return `<div class="tile chain sprow${lit?' lit':''}${ready?' ready':''}" style="--band:${SPC_BAND}" data-id="${o.id}" ${al}><span class="chlw"><span class="chl" style="font-size:10.5px"><b>SPECIAL</b></span></span><div class="chs sps" data-cur="${o.id}">${req}${card}</div></div>`}
// keep the order, but a half tile left alone before a full-width row takes the next half tile from further down beside it
function packTiles(list){const res=[],used=new Set();let odd=false;
 for(let i=0;i<list.length;i++){if(used.has(i))continue;const it=list[i];
  if(it.full){if(odd){const j=list.findIndex((x,k)=>k>i&&!used.has(k)&&!x.full);if(j>=0){used.add(j);res.push(list[j])}odd=false}res.push(it)}
  else{res.push(it);odd=!odd}}
 return res}
const ERA_NAME={em:'Electromechanical',ss:'Solid-state',dmd:'Dot matrix',modern:'Modern'};
// v0.59: the deck of the machine being shown; a classic (no deck of its own) shows the standard deck it deals from
function deckOf(m){if(m&&m.deck)return m.deck;const cards={};for(const k of SHOTS)cards[k]=COPIES;if(N_NU)cards.NU=N_NU;if(N_LZ)cards.LZ=N_LZ;if(N_RL)cards.RL=N_RL;const warn={};for(const k in cards)if(WARN[k])warn[k]=WARN[k];return {cards,warn}}
function deckHtml(m){m=m||mach();const dk=deckOf(m);if(!dk)return '';const tot=Object.values(dk.cards).reduce((a,b)=>a+b,0);
 return `<h3 class="lbh">This machine\u2019s deck: ${tot} cards</h3><div class="deckl">${Object.keys(dk.cards).map(k=>`<span style="--c:${emCol(k)+';--ci:'+emInk(k)}"><i>${icon(k)}</i>${esc(SH[k].s)} <b>\u00d7${dk.cards[k]}</b>${dk.warn[k]?`<em>${'!'.repeat(dk.warn[k])}</em>`:''}</span>`).join('')}</div><p class="lbnote">! = warnings when flipped. ${m&&m.deck?'Every machine has its own deck.':'The classic machines all deal from this standard deck.'}</p>`}
// the machine map: every objective once, in its row (v0.58: the same rows as the board)
function mapHtml(p){
 const m=mach(),ob=m.obj,rows=rowsOf(m),inRow=new Set();rows.forEach(r=>r.all.forEach(o=>inRow.add(o.id)));
 const t=o=>avail(p,o)||(p.done[o.id]&&!o.jp)?tileHtml(o,p):tileHtml(o,p,{preview:true}),arr='<span class="maparr">\u203a</span>';
 const wzs=ob.filter(o=>o.needs&&!o.mini&&!inRow.has(o.id)),sec=[];
 for(const r of rows.filter(r=>r.mb)){const h=chainHead(r.steps);sec.push([`Multiball${h.w?' \u00b7 '+esc(h.w):''} (steps carry over between balls and start again when the multiball ends)`,r.all.map(t).join(arr)])}
 for(const r of rows.filter(r=>!r.mb&&!r.wz))sec.push([rowIsEB(r)?'Extra ball (in order)':'Step by step (in order)',r.all.map(t).join(arr)]);
 const rest=ob.filter(o=>!inRow.has(o.id)&&!o.pw&&!o.rep&&!wzs.includes(o));if(rest.length)sec.push(['Modes and extras (any time)',rest.map(t).join('')]);
 const reps=ob.filter(o=>o.rep&&!inRow.has(o.id));if(reps.length)sec.push(['Repeatable (shoot as often as you like)',reps.map(t).join('')]);
 const pws=ob.filter(o=>o.pw&&!inRow.has(o.id));if(pws.length)sec.push(['Powers (once per ball)',pws.map(t).join('')]);
 const nm=x=>x==='mb'?'multiball':x==='sj'?'a super jackpot':esc((ob.find(o=>o.id===x)||{n:x}).n);
 for(const r of rows.filter(r=>r.wz))sec.push([`Wizard multiball${r.wz.once?' (once)':' (its modes start again after it ends)'}: needs ${r.wz.needs.map(nm).join(', ')}`,r.all.map(t).join(arr)]);
 for(const wz of wzs)sec.push([!m.deck?`Finale: needs ${wz.needs.map(nm).join(', ')}`:isSpecial(wz)?`Special (lights when ${wz.needs.map(nm).join(', ')} ${wz.needs.length>1?'are':'is'} done; collecting it scores and gives +1 credit, then those start again so it relights)`:`Wizard mode (completing it resets every mode for another round): needs ${wz.needs.map(nm).join(', ')}`,t(wz)]);
 const mt=m.ed?(ORIG_META[m.name]||{}):m; // v0.59: the reworked originals take year and era from the originals (they showed undefined)
 return `${m.blurb?`<p class="lbnote">${[mt.year?esc(mt.year):'',ERA_NAME[mt.era]||'',esc(m.blurb)].filter(Boolean).join(' \u00b7 ')}</p>`:''}${deckHtml(m)}${!m.deck?`<p>The order of everything on <b>${esc(m.name)}</b>. Locked objectives show what opens them.</p>`:''}${sec.map(([h,b])=>`<div class="mapsec">${h}</div><div class="maprow">${b}</div>`).join('')}`}

const TUT_MACHINE=0;
const INTRO=[['Welcome to League Night','']];
function introHtml(){
 return{k:'intro0',h:`<div class="bh">Welcome to League Night</div><div class="bb intro welcome">
  <div class="wdemo"><div class="wcards">${['LR','SC'].map((c,i)=>`<span class="wc wc${i}">${cardHtml(c,'','tabindex="-1" disabled')}</span>`).join('')}</div><div class="wobj"><b>Skill Shot</b><span class="wslots"><i>${icon('LR')}</i><i>${icon('SC')}</i></span><em>+50K</em></div></div>
  <ol class="w3">
   <li><b>Flip cards</b> to fill your inlane.</li>
   <li><b>Match the shots</b> on an objective to score it.</li>
   <li><b>3 red <span class="wbang">!</span> = tilt.</b> End your ball before that to bank your points.</li></ol>
  <div class="btns"><button data-a="introdone">Let\u2019s play</button></div>
  <button class="lnk" data-a="introskip">I know how to play</button></div>`}}

// ---- modals
let lastKey='';
function modalHtml(){
 if(ui.modal==='mboard')return boardHtml();
 const me=S.players?viewer():null;
 if(S.recap&&(!NET.mode||S.players[S.recapP].pid===NET.myId)){const r=S.recap;const objPts=r.obj.reduce((a,x)=>a+x.p,0);const tot=objPts+r.bonus;
  return{k:'recap',h:`<div class="bh">Ball ${r.ball} recap</div><div class="bb recap">${r.obj.map(x=>`<div class="line"><span>${esc(x.n)}${x.bx?` (${x.bx===true?2:x.bx}\u00d7 bonus)`:''}${x.bp?` (+${PK(x.bp)} to bonus)`:''}</span><b>+${PK(x.p)}</b></div>`).join('')||'<div class="line"><span>No objectives this ball</span><b>0</b></div>'}
  ${r.tilt?`<div class="line"><span>Tilt: lost a ${PK(r.lost)} bonus and ${r.lostCards} inlane card${r.lostCards===1?'':'s'}</span><b>0</b></div>`:`<div class="line"><span>Inlane bonus${r.mult>1?' \u00d72':''}</span><b>+${PK(r.bonus)}</b></div>`}
  <div class="tot"><span>Total</span><span>+${PK(tot)}</span></div><p style="color:var(--brown);margin:6px 0 0">${S.players[S.recapP].bot||S.players.filter(x=>!x.bot).length>1?esc(r.name)+' now has':'You now have'} ${PF(S.players[S.recapP].ms)} points on ${esc(mach().name)}.</p>
  <div class="btns"><button data-a="recapok">${S.players[S.recapP].ballsLeft>1||S.players.some((q,i)=>i!==S.recapP&&q.ballsLeft>0)?'Next player':'See results'}</button></div></div>`}}
 if(S.lzAsk&&myTurnView()){const k=S.flips+':'+S.lzAsk.w+':'+S.deck.length+':'+S.cur;if(ui.lzKey!==k){ui.lzKey=k;ui.lzHold=Date.now()+1250;setTimeout(()=>render(),1300)}}
 if(S.lzAsk&&S.lzAsk.c&&myTurnView()&&!(ui.lzHold>Date.now())){const lose=S.pot*(S.mult||1);return{k:'lz',h:`<div class="bh lzh">Tilt incoming!</div><div class="bb lzb"><div class="lzcard">${cardHtml(S.lzAsk.c,'','tabindex="-1" disabled')}</div>
  <button class="lzopt save" data-a="lzuse"><b>${SKULL} Death Save</b><small>keep your ball${cur().ballsLeft>1?' \u00b7 one per machine':''}</small></button>
  <button class="lzopt tilt" data-a="lzno"><b>Tilt</b><small>lose ${PK(lose)} bonus${S.lane.length?' and your inlane':''}</small></button></div>`}}
 if((S.phase==='between'||S.phase==='over')&&S.res&&beatRun())return null;
 if(ui.modal==='initials')return initialsHtml();
 const fbUp=ui.modal==='feedback'||ui.modal==='daily'; // Send feedback (and a challenge's Leaderboard) from a results screen open over it; closing goes back to the results // Send feedback from a results screen opens over it; closing it goes back to the results
 if(!fbUp&&S.phase==='over'&&S.tour&&S.tour.city){const rc=$('recapc');if(rc)rc.hidden=true;return tourOverModal()}
 if(!fbUp&&(S.phase==='between'||S.phase==='over')){
  const isMe=p=>p&&(NET.mode?p.pid===NET.myId:!p.bot);const pOf=r=>S.players.find(x=>x.name===r.name);
  const rows=`<div class="rboard">${S.res.map(r=>`<div class="rrow${isMe(pOf(r))?' me':''}${r.place===1?' first':''}"><span class="rpl">${r.place}</span><i class="dot" style="background:${r.color}"></i><span class="rnm">${esc(r.name)}</span><span class="rsc">${PF(r.ms)}</span><span class="rlp">+${r.g}<span class="u">${PTS}</span></span>${matchOf(pOf(r))?'<i class="rmt">MATCH</i>':''}</div>`).join('')}</div>${matchStrip()}`;
  const stand=[...S.players].sort((a,b)=>b.lp-a.lp||b.wins-a.wins);
  const st=`<div class="rsub">League standings</div><div class="rboard sm">${stand.map((p,i)=>`<div class="rrow${isMe(p)?' me':''}"><span class="rpl">${i+1}</span><i class="dot" style="background:${p.color}"></i><span class="rnm">${esc(p.name)}</span><span class="rwn">${p.wins} win${p.wins===1?'':'s'}</span><span class="rlp tot">${p.lp}<span class="u">${PTS}</span></span></div>`).join('')}</div>`;
  const nextName=S.phase==='between'?esc((S.mnames?S.mnames[S.mi+1]:M[S.order[S.mi+1]].name)):'';
  // v0.57 results frame (Sam's "Option 2: no scroll"): a bottom sheet the size of the screen at most, only its middle scrolls
  // if it ever has to, and the buttons sit in a footer that never moves
  if(S.phase==='between')return{k:'between'+S.mi,fr:1,h:`<div class="bh rhd"><small>MACHINE ${S.mi+1} OF ${S.nm||3} \u00b7 FINAL SCORES</small>${esc(mach().name)}</div><div class="bb">${rows}${hsInviteHtml(true)}${top5Html(mach(),2)}${st}${addFriendsHtml()}${resSlim(false)}</div><div class="rfoot"><div class="btns">${NET.mode==='guest'&&!NET.srv?`<button disabled>Waiting for the host to start ${nextName}\u2026</button>`:`<button data-a="next">Next machine: ${nextName} \u203a</button>`}</div></div>`};
  if(S.daily)return dailyOver();
  const w=[...S.players].sort((a,b)=>b.lp-a.lp||b.wins-a.wins)[0];
  if(S.tutGame&&!ui.tutDoneTr){ui.tutDoneTr=1;track('tut',{s:'gameover'})}
  const fullNudge=S.tutGame&&!NET.mode?'<div class="tqual">Nice first game! Ready for a full league night? 3 machines, 3 bots.</div><div class="btns"><button data-a="fullnight">Play a full night</button></div>':'';
  // one machine: no league points to total, so no Final standings (Sam, Dec 25)
  const nmN=S.nm||(S.mnames&&S.mnames.length)||3,multi=nmN>1;
  return{k:'over',fr:1,h:`<div class="bh rhd win"><small>${isMe(w)?'GAME OVER \u00b7 YOU WIN THE NIGHT':'GAME OVER \u00b7 WINS THE NIGHT'}</small><span class="rcrown">\u265B</span>${esc(isMe(w)&&solo()?'You':w.name)}</div><div class="bb">${fullNudge}${multi?st.replace('League standings',`Final standings \u00b7 ${nmN} machines`):''}<div class="rsub">${multi?'Last machine':'Final scores'} \u00b7 ${esc(mach().name)}</div>${rows}${hsInviteHtml(true)}${top5Html(mach(),multi?2:3)}${ratingHtml()}${addFriendsHtml()}${againNote()}${resSlim(true)}</div><div class="rfoot"><div class="btns">${NET.pok&&NET.spec?'':`<button data-a="again">${NET.srv&&NET.lobOwner&&NET.lobOwner!==NET.myId&&(!NET.soloGame||NET.pok)?(ui.againAsked?'Asked the host\u2026':'Ask for a rematch'):NET.pok?'Next game':'Play again'}</button>`}${pwCan()?(soloBack()?'<button class="alt" data-a="soloback">Resume your solo night</button>':'<button class="alt" data-a="psolo">Play solo while you wait</button>'):''}<button class="alt" data-a="home">${NET.pok?'Leave':'Main menu'}</button></div></div>`}}
 const m=ui.modal;if(!m)return null;
 if(m==='intro')return introHtml();
 if(m==='bank'){const p=viewer();const o=objById(ui.bankId);if(!o||!myTurnNow()){ui.modal=null;return null}const ch=ui.bankPref==='choose';const {a,lost}=afterShot(p,o,ch?'bank':undefined);if(!a.ok||!a.bank){ui.modal=null;return null}
  const sets=bankChoices(p,o,ch?'bank':undefined),three=t=>[0,1,2].map(()=>cardHtml(t,'','tabindex="-1" disabled')).join('');
  const setOpt=(x,i)=>`<div class="bkopt${i===0&&sets.length>1?' best':''}" role="button" tabindex="0" data-a="bankgo" data-bt="${x.t}"><span class="bkrow">${three(x.t)}</span><b>${sets.length>1?'3 '+esc(SH[x.t].n):'Bank shot'}</b><small>${i===0&&sets.length>1?'<i class="bkbest">Keeps your better cards</i> ':''}${ch&&sets.length<2?'trades 3 '+esc(SH[x.t].n)+', keeps your Nudge':x.lost.length?`${x.lost.length} other objective${x.lost.length>1?'s':''} won\u2019t be ready after`:'everything else stays ready'}${x.a.cost?` \u00b7 \u2212${PK(x.a.cost*(S.mult||1))} bonus`:''}</small></div>`;
  if(ch){const n=allocWith(p,o,null);const t=a.bank[0];return{k:'bankc',h:`<div class="bh">Nudge or Bank shot?</div><div class="bb"><p>You can shoot <b>${esc(o.n)}</b> (${PK(curVal(p,o))}) ${sets.length+1} ways. Pick which cards to use:</p>
   <div class="bkchoice${sets.length>1?' n3':''}"><div class="bkopt" role="button" tabindex="0" data-a="nudgego"><span class="bkrow">${cardHtml('NU','wild','tabindex="-1" disabled')}</span><b>Use a Nudge</b><small>plays ${n.pick.length} card${n.pick.length===1?'':'s'}, keeps ${sets.length>1?'every set of 3':'your 3 '+esc(SH[t].n)}</small></div>
   ${sets.map(setOpt).join('')}</div>
   <div class="btns"><button class="alt" data-a="close">Cancel</button></div></div>`}}
  if(sets.length>1)return{k:'bankc',h:`<div class="bh">Which bank shot?</div><div class="bb"><p>To shoot <b>${esc(o.n)}</b> (${PK(curVal(p,o))}) you can trade any of these sets of 3 cards as one wild shot. Pick one:</p>
   <div class="bkchoice${sets.length>2?' n3':''}">${sets.map(setOpt).join('')}</div>
   <div class="btns"><button class="alt" data-a="close">Cancel</button></div></div>`};
  const t=a.bank[0],rest=a.pick.filter(x=>!(a.bank&&x.c===t)||false);const fromL=a.pick.filter(x=>x.z==='l').length;
  return{k:'bank',h:`<div class="bh">Use a Bank shot?</div><div class="bb"><p>To shoot <b>${esc(o.n)}</b> (${PK(o.p)}), you'd trade <b>3 ${esc(SH[t].n)}</b> as one wild shot.</p>
  <div class="bkrow">${[0,1,2].map(()=>cardHtml(t,'','tabindex="-1" disabled')).join('')}<span class="bkeq">=</span>${cardHtml('NU','wild','tabindex="-1" disabled')}</div>
  <p class="bkuse">This plays <b>${a.pick.length} cards</b>${fromL?`, including ${fromL} from your inlane (\u2212${PK(a.cost)} bonus)`:''}.</p>
  ${lost.length?`<p class="bkwarn">\u26a0 Afterwards you <b>won't</b> have the cards for: ${lost.map(q=>`<b>${esc(q.n)}</b>`).join(', ')}.</p>`:''}
  <div class="btns"><button class="alt" data-a="close">Cancel</button><button data-a="bankgo">Bank it!</button></div></div>`}}
 if(m==='endconfirm'){const p=viewer();const rs=myTurnNow()?readyObjs(p):[];
  if(!rs.length){if(ui.ecAfter&&myTurnNow())return{k:m,h:`<div class="bh">All shot!</div><div class="bb"><p>Nothing else you can shoot this ball.</p><div class="btns"><button data-a="ecclose">Back to my ball</button><button class="alt" data-a="ecend">End ball</button></div></div>`};ui.modal=null;return null}
  return{k:m,h:`<div class="bh">Still points on the table!</div><div class="bb"><p>You can still shoot ${rs.length===1?'this objective':'these objectives'}:</p>
  <div class="ecl">${rs.map(o=>{const a=alloc(p,o);return `<button class="ecrow" data-a="ecshoot" data-id="${o.id}"><span><b>${esc(o.n)}</b>${a.cost?`<small>uses inlane cards worth ${PK(a.cost)} bonus</small>`:''}</span>${ptsHtml(o)}</button>`}).join('')}</div>
  <div class="btns"><button data-a="ecclose">Back to my ball</button><button class="alt" data-a="ecend">End ball anyway</button></div></div>`}}
 const close='<button data-a="close">Close</button>';
 if(m==='feedback'){const f=ui.fb||(ui.fb={rating:0,cat:'',text:''});const faces=['\u{1F616}','\u{1F615}','\u{1F610}','\u{1F642}','\u{1F60D}'];
  return{k:'fb',h:`<div class="bh">Send feedback ${close}</div><div class="bb fbb"><p class="fbq">How\u2019s League Night so far?</p>
   <div class="fbfaces">${faces.map((e,i)=>`<button class="${f.rating===i+1?'on':''}" data-a="fbrate" data-v="${i+1}" aria-label="${i+1} of 5">${e}</button>`).join('')}</div>
   <div class="fbcats">${[['bug','\u{1F41E} Bug'],['idea','\u{1F4A1} Idea'],['confusing','\u{1F914} Confusing'],['love','\u2764\uFE0F Love it']].map(([k,l])=>`<button class="${f.cat===k?'on':''}" data-a="fbcat" data-v="${k}">${l}</button>`).join('')}</div>
   <textarea id="fbtext" maxlength="1000" rows="4" placeholder="What happened? What would make it better?">${esc(f.text)}</textarea>
   <p class="lbnote">Your version, device and what you were playing are included automatically.</p>
   <div class="btns"><button class="alt" data-a="close">Cancel</button><button data-a="fbsend" ${f.rating||f.text.trim()?'':'disabled'}>Send</button></div></div>`}}
 if(m==='menu')return{k:m,h:`<div class="bh">Paused ${close}</div><div class="bb"><div class="btns" style="flex-direction:column"><button data-a="close">Resume</button><button class="alt" data-a="map">Machine map</button><button class="alt" data-a="rules">How to play</button><button class="alt" data-a="settings">Settings</button><button class="alt" data-a="fbopen">Send feedback</button><button class="alt" data-a="home">Main menu (game is saved)</button>${NET.spec?'':'<button class="alt danger" data-a="abandon">Leave game</button>'}</div>${leaveNote()}</div>`};
 if(m==='inapp'){const ios=isIOS();return{k:m,h:`<div class="bh">Open in ${ios?'Safari':'your browser'} ${close}</div><div class="bb"><p>Google doesn\u2019t allow sign-in inside apps like Messenger, Facebook or Instagram.</p><p>Copy this link, open ${ios?'Safari':'Chrome'} and paste it, then tap Sign in there:</p>
  <div class="inapl">${esc(location.origin+location.pathname)}</div><div class="btns"><button data-a="inappcopy">Copy link</button><button class="alt" data-a="close">Not now</button></div><p class="lbnote">${ios?'Or tap \u2022\u2022\u2022 (or the compass) and choose Open in Safari.':'Or tap \u22ee and choose Open in browser.'} Your guest scores on this phone stay here.</p></div>`}}
 if(m==='signinhelp'){const pwa=isStandalone(),ios=isIOS();return{k:m,h:`<div class="bh">Not signed in yet ${close}</div><div class="bb"><p>Google sign-in finished, but this ${pwa?'home screen app':'browser'} didn\u2019t get the sign-in.</p>
  ${pwa?`<p>${ios?'On iPhone, an app added to the home screen keeps its own sign-in, separate from Safari, and Google can\u2019t always hand it back.':'Apps added to the home screen sometimes finish Google sign-in in a separate browser window.'} Try once more below. If it still says signed out, open <b>flippergames.ca/league-night</b> in ${ios?'Safari':'your browser'} and sign in there: your scores and daily try go to your account from that page.</p>`
   :'<p>This usually means the browser blocked the sign-in cookie (private browsing, or a link opened inside another app like Messenger or Instagram). Try once more, or open <b>flippergames.ca/league-night</b> in Safari or Chrome.</p>'}
  ${signInBtn('Try signing in again')}<div class="btns"><button class="alt" data-a="close">Not now</button></div></div>`}}
 if(m==='map')return{k:m,h:`<div class="bh">Machine map ${close}</div><div class="bb">${mapHtml(me)}</div>`};
 if(m==='rules')return{k:m,h:`<div class="bh">How to play ${close}</div><div class="bb">${QUICK}<details><summary>Full rules</summary>${RULES}</details><div class="btns"><button data-a="tutor">Replay the guided first ball next game</button></div></div>`};
 if(m==='mboard')return boardHtml();
 if(m==='settings'){const tg=(k,l,d)=>`<div class="setrow"><span>${l}<small>${d}</small></span><button class="tog${SET[k]?' on':''}" data-t="${k}">${SET[k]?'On':'Off'}</button></div>`;
  return{k:m,h:`<div class="bh">Settings ${close}</div><div class="bb"><div class="setrow"><span>Bot speed<small>How fast bots play their balls</small></span></div><div class="seg" style="margin-bottom:6px">${['normal','fast','instant'].map(v=>`<button class="tog${SET.speed===v?' on':''}" data-sp="${v}">${v[0].toUpperCase()+v.slice(1)}</button>`).join('')}</div>${tg('sound','Sound','Little arcade blips and chimes')}${tg('reelScroll','EM reel scroll sound','Try it: a crisp chick-chick as each score reel advances, instead of the heavier thunk')}${tg('bigUI','Bigger on large screens','Scales the game up on tablets and computers (never so much that objectives scroll)')}${tg('vib','Vibration','Buzz on tilts and big moments, where your phone allows')}${tg('letters','Shot letters','Adds LO, RR and so on to objective slots, handy for colour-blind players')}${tg('emCircles','Round shot circles','Try round shot circles with the new drawings on objectives, instead of the simple shot cubes')}${tg('anyTime','Score objectives any time','Tap a ready objective even while flipping. A tilt only costs your bonus. Off: you must Stop flipping first (new games)')}${tg('modeBonus','Modes pay part as bonus','Modes put about 40% of their value into your ball bonus, which a tilt can lose (new games)')}${tg('keepBonus','Used inlane cards keep bonus','Inlane cards you play into objectives still count toward your ball bonus (new games)')}${frSetHtml()}${ACCT.signedIn?`<div class="setrow"><span>Account<small>Signed in with Google as ${esc(ACCT.user.name)}. We store your Google account id and this name, nothing else. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></small></span><button class="tog" data-a="acctdelete">Delete</button></div>`:''}</div>`}}
 if(m==='daily')return{k:m,h:`<div class="bh">Challenges ${close}</div><div class="bb"><div class="chtabs"><button class="${ui.chTab!=='week'?'on':''}" data-a="chtab" data-v="day">Daily</button><button class="${ui.chTab==='week'?'on':''}" data-a="chtab" data-v="week">Weekly</button></div>${ui.chTab==='week'?weeklyModal():ui.dayView?pastDayModal():dailyModal()}</div>`};
 if(m==='friends')return{k:m,h:`<div class="bh">Friends ${close}</div><div class="bb">${friendsModal()}</div>`};
 {const tm=trophyModal(m);if(tm)return tm} // trophies
 {const om=odModal(m);if(om)return om} // Open Doors
 if(m==='profile')return{k:m+(ui.prof&&ui.prof.id),h:`<div class="bh">${esc(ui.prof&&ui.prof.name||'Player')} ${close}</div><div class="bb">${profileModal()}</div>`};
 if(m==='leagues')return{k:m,h:`<div class="bh">Leagues ${close}</div><div class="bb">${leaguesModal()}</div>`};
 if(m==='league')return{k:m+ui.lgSlug,h:`<div class="bh">${esc(ui.lg&&ui.lg.info?ui.lg.info.name:'League')} ${close}</div><div class="bb">${leagueModal()}</div>`};
 if(m==='leaders'){const lb=ui.lb;const ws=lb&&lb.since?new Date(lb.since).toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
  const tabs=lb&&lb.friends?`<div class="seg lbtabs"><button class="${ui.lbTab!=='f'?'on':''}" data-a="lbtab" data-v="e">Everyone</button><button class="${ui.lbTab==='f'?'on':''}" data-a="lbtab" data-v="f">Friends</button></div>`:'';
  if(lb&&lb.friends&&ui.lbTab==='f'){const by={};lb.friends.forEach(r=>{(by[r.machine]=by[r.machine]||[]).push(r)});
   return{k:m+'f',h:`<div class="bh">Leaderboard ${close}</div><div class="bb">${tabs}<p class="lbnote">You and your friends this week, solo games included.</p>${Object.keys(by).length?Object.keys(by).sort().map(mm=>`<h3 class="lbh">${esc(mm)}</h3><ol class="lb">${by[mm].map(r=>`<li${r.me?' class="me"':''}><span>${esc(r.name)}${r.ranked?'':' <small>solo</small>'}</span><b>${PF(r.score)}</b></li>`).join('')}</ol>`).join(''):'<p class="lbe">No scores from you or your friends yet this week.</p>'}</div>`}}
  const body=!lb?'<p>Loading\u2026</p>':lb.err?'<p>Couldn\u2019t load the leaderboard. Check your connection.</p>':`${tabs}<p class="lbnote">Week of ${ws} \u00b7 resets Monday. High scores count games against bots too; league points are online games with 2+ people. Sign in to appear.</p>${M.map(mm=>{const rows=(lb.byMachine||{})[mm.name]||[];return `<h3 class="lbh">${esc(mm.name)}</h3>${rows.length?`<ol class="lb">${rows.map(r=>`<li><span>${esc(r.name)}</span><b>${PF(r.score)}</b></li>`).join('')}</ol>`:'<p class="lbe">No scores yet this week.</p>'}`}).join('')}<h3 class="lbh">League points this week</h3>${(lb.lp||[]).length?`<ol class="lb">${lb.lp.map(r=>`<li><span>${esc(r.name)} <small>${r.nights} night${r.nights===1?'':'s'}, ${r.wins} win${r.wins===1?'':'s'}</small></span><b>${+(+r.lp).toFixed(1)} ${PTS}</b></li>`).join('')}</ol>`:'<p class="lbe">No finished nights yet this week.</p>'}${ACCT.signedIn?'':'<p class="lbnote">Sign in to get on the board.</p>'+signInBtn()}`;
  return{k:m,h:`<div class="bh">Leaderboard ${close}</div><div class="bb">${body}</div>`}}
 if(m==='collection'){const st=ui.ms;const card=c=>{const got=MYCOL[c.k];return `<div class="colc${got?' got':''}${c.m?' wz':''}" title="${esc(c.d)}"><i>${got?(c.m?'\u2726':'\u2605'):'?'}</i><b>${got?esc(c.n):'Locked'}</b><small>${esc(c.d)}</small></div>`};
  const stats=!ACCT.signedIn?'<p class="lbnote">Sign in to keep your collection and stats on every phone. Cards you earn now are saved on this phone.</p>'+signInBtn():!st?'<p>Loading your stats\u2026</p>':`<div class="mystats"><div><b>${(st.nights&&st.nights.n)||0}</b><small>nights</small></div><div><b>${(st.nights&&st.nights.wins)||0}</b><small>wins</small></div><div><b>${+((st.nights&&st.nights.lp)||0).toFixed(1)}</b><small>league pts</small></div></div>${(st.machines||[]).length?`<table class="mst"><tr><th>Machine</th><th>Played</th><th>Best</th></tr>${st.machines.map(r=>`<tr><td>${esc(r.machine)}</td><td>${r.n}</td><td>${PF(r.best)}</td></tr>`).join('')}</table>`:''}`;
  return{k:m,h:`<div class="bh">Collection ${close}</div><div class="bb">${trophyEntryHtml()}${stats}<p class="lbnote">${Object.keys(MYCOL).filter(k=>colVis().some(c=>c.k===k)).length} of ${colVis().length} collected</p><div class="colg">${colVis().map(card).join('')}</div></div>`}}
 if(m==='changes')return{k:m,h:`<div class="bh">What\u2019s new ${close}</div><div class="bb"><p class="betan">League Night is in <b>beta</b>. It changes often while it\u2019s being built, so expect rough edges and rules that move around. Saved games may not carry over between versions.</p>${changesHtml()}</div>`};
 if(m==='stats')return{k:m,h:`<div class="bh">Your stats ${close}</div><div class="bb"><table class="stats"><tr><td>Nights played vs bots</td><td>${STATS.nights}</td></tr><tr><td>Nights won</td><td>${STATS.wins}</td></tr><tr><td>Best machine score</td><td>${STATS.best}</td></tr><tr><td>Multiballs started</td><td>${STATS.multiballs}</td></tr><tr><td>Wizard Modes</td><td>${STATS.wizards}</td></tr><tr><td>Specials collected</td><td>${STATS.specials||0}</td></tr></table><p style="color:var(--brown)">Stats are kept on this device only.</p></div>`};
 if(m&&m.startsWith('board:')){const q=S.players[+m.slice(6)];const st=id=>{const o=objById(id);return q.done[id]?'\u2713':avail(q,o)?'open':'locked'};
  return{k:m,h:`<div class="bh">${esc(q.name)} ${close}</div><div class="bb"><table><tr><td>Machine points</td><td>${PF(q.ms)}</td></tr><tr><td>League points</td><td>${q.lp}</td></tr><tr><td>Cards in hand</td><td>${q.hand.length}</td></tr><tr><td>Balls left</td><td>${q.ballsLeft}</td></tr><tr><td>Multiball</td><td>${q.mbLeft>0?'Live!':q.done.mb?'Done':st('l1')==='\u2713'?(q.done.l2?'Ready to start':'1 lock'):'Not started'}</td></tr>${['m1','m2',...(objById('x3')?['x3']:[]),'el','eb','wz'].map(id=>`<tr><td>${esc(objById(id).n)}</td><td>${st(id)}</td></tr>`).join('')}</table></div>`}}
 return null}
// Nothing opens over the opening animation (Sam, Dec 24: a sign-in pop-up sat on top of it, and taps on it started the
// opening underneath). A modal asked for while it plays waits until the menu is in.
function openingOn(){const B=document.body;return !!B&&(B.classList.contains('c-intro')||B.classList.contains('c-in'))&&!$('home').hidden}
function afterOpening(fn){if(!openingOn())return fn();document.addEventListener('em-intro-done',()=>fn(),{once:true})}
function showModal(){queueMicrotask(histSync);
 if(ui.modal&&openingOn()){if(!ui.modalWait){ui.modalWait=1;afterOpening(()=>{ui.modalWait=0;showModal()})}return}
 const mm=$('modal'),b=$('mbox');const r=modalHtml();
 if(!r){mm.classList.remove('open');lastKey='';return}
 const isRes=/^(between|over|tour)/.test(r.k);
 if(isRes&&!mm.classList.contains('open')&&ui.resHold>Date.now()){clearTimeout(ui.resHoldT);ui.resHoldT=setTimeout(showModal,ui.resHold-Date.now()+30);return}
 if(isRes){const rc=$('recapc');if(rc)rc.hidden=true;document.querySelectorAll('.bcnt').forEach(e=>e.remove())}
 const fr=!!r.fr;b.classList.toggle('mk',fr);b.classList.toggle('cpt',fr);mm.classList.toggle('mkm',fr);
 if(b._h!==r.h){const ob=b.querySelector('.bb'),keep=r.k===lastKey&&ob?ob.scrollTop:0;b._h=r.h;b.innerHTML=r.h;const nb=b.querySelector('.bb');if(keep&&nb)nb.scrollTop=keep}
 b.classList.add('res');mm.classList.toggle('sheet',['lz','bank','endconfirm'].includes(r.k));mm.classList.add('open');if(r.k!==lastKey){mm.scrollTop=0;const nb=b.querySelector('.bb');if(nb)nb.scrollTop=0;lastKey=r.k}}

// ---- home screen
const APP_V='0.68.3';
const CHANGES=[
 ['0.68.3','Dec 31',['On iPhone, a friend who joins your game should now hear their flips and every other sound: the sound starts on their first tap.','Shot cubes keep their size when a step has a lot of shots and a tag: the tags move to a second line instead of squashing the cubes.','Friends is back as the fourth button beside Machines, Leagues and Trophies, with the request count on it. Friends who are on still show below.']],
 ['0.68.2','Dec 31',['Sable Stampede now has one multiball, the Stampede, plus its wizard. Its seal pop bumpers carry 2 warnings, and the wind gauge spinner is safe.','Harbour Ferry, Hub City Rail and Fundy Fin: the spinner now carries 2 warnings, so a ball at 1 warning can drain on one flip. To keep each machine as tough as before, the drop targets (Ferry, Rail) and the upper flipper (Fundy) are safe now.','Container Port and Fiddlehead Frenzy each get a second multiball, with its own jackpot and super: High Tide on Container Port and Spring Freshet on Fiddlehead Frenzy.','Uptown Steps and Covered Bridge: one pop bumper card became a spinner, so each has 6 cards with 2 warnings.']],
 ['0.68','Dec 31',['Play solo while you wait: between party games, a guest can play a solo night against bots. The party shows them as playing solo.','A party bar on your solo night says what the party is doing. When the next game starts, tap Join to take your seat, coin in, or Skip this one.','Your solo night waits as Resume, on Tonight and the end screen, right where you left it.']],
 ['0.67','Dec 30',['Friends on home: who\u2019s in your party, playing, in a party, at the menus, or on in the last half hour, with Invite. All friends opens the full list.','Play next: watching a friend after ball 1, or from their row, puts you up next. You\u2019re seated first, coin in, when they tap Next game.','Hosts see who\u2019s up next beside the watcher eye. Friends see when you\u2019re in a party picking the next game, and can join or watch.']],
 ['0.66','Dec 30',['Tonight is the table: pick 1, 3 or 5 machines, then fill the four seats with bots, someone on this phone, or friends.','Inviting a friend from a seat, or sharing a code, opens your party right there, with your machines, your bots and your coin in. Friends coin in when they arrive and you press start.','The host can change the machines between games, any machine they have, even one a friend hasn\u2019t unlocked yet. Everyone gets a moment to take their coin back.','Play strangers and More options sit under the seats. Join a game is just codes and invites now, and signed in you\u2019re never asked for your name.','Invite a friend from the Friends sheet at any time, and Stop watching takes you back to Tonight.']],
 ['0.65','Dec 30',['After a game with friends, the host\u2019s Next game keeps everyone together: you all land in the party with your coins already in, on the same machines, and the host presses start.','Coin return in the party sits you out of the next game, and you watch it instead. Friends who were watching can insert a coin to take a free seat.','Hosting a table or inviting a friend opens the coin lobby, where everyone coins in before the host can start.']],
 ['0.64.2','Dec 30',['Coming back to the app no longer replays the last card flip or the card that just went into your hand.','The card you just took no longer slides into your hand again each time something else happens on your turn.','Watching a friend\u2019s game from an admin account now works like any friend: you show as watching, and you can add a token while it\u2019s still their ball 1.','When a friend adds a token to your game while you\u2019re away from the app, a bot no longer takes your turn straight away. You get the usual time to come back first.']],
 ['0.64.1','Dec 29',['Flips in games on the League Night server answer your tap straight away: the card lands face down with its sound, and turns over as soon as the server deals it.','You can tap up to 3 quick flips in a row. If one of them adds a warning, the rest wait so you can see it first.']],
 ['0.64','Dec 29',['Games against bots now run on the League Night server. If the server can\u2019t be reached, the game carries on on your phone with an OFFLINE tag and your scores post once you\u2019re back online.','Friends who are playing show on the home screen and Tonight with what they\u2019re playing and which ball they\u2019re on.','Settings has a Friends section: let friends watch your games, ask to join, join without asking, or appear offline.','Tap Watch on a friend\u2019s row to follow their game live. Their hand stays face down until ball 1, and an eye shows the player how many friends are watching.','While watching, Add a token asks to join before the player\u2019s ball 1 ends. They get 20 seconds to let you in or say not now.']],
 ['0.63','Dec 28',['On Quick Play and the Machines pop-up, tap a machine card to flip it to its high scores, and tap again to flip it back.','The step that starts a multiball shows a green MULTIBALL tag, and Wizard Mode a rainbow WIZARD tag, with “−2 warnings · +3 cards” under the name.','Lock steps show LOCK 1, LOCK 2, and a step you lock more than once counts up.','Objective rows take colours from real machines: green for multiball, yellow for bonus, red for extra ball.','The shot that lights a hurry-up has a LIGHTS HURRY-UP tag, and the hurry-up looks greyed out until it is lit.','Share my score makes a picture of the board you placed on, with your row, who you passed and any new personal best.']],
 ['0.62','Dec 28',['A high score from a replayed night now goes up on the machine\u2019s board.','Bank shot cards can be tapped again.','The Multiball trophy and the Multiball banner are back.','Your bookmark and home screen show the League Night icon, and phone notifications show the League Night ball instead of a white square.','The close button on the Machines pop-up has its cross in the middle of the circle.','On a three-machine night the end screen fits on a phone again. When you are lower down a machine\u2019s board, your place shows next to the board\u2019s title.']],
 ['0.61','Dec 26',['Electromechanical and solid-state machines have a Special instead of a wizard mode. It sits at the bottom of the board, shows which objectives light it, and its SPECIAL lamp flashes when it is lit. Collecting it scores its points and wins you a credit (with the knocker), then it lights again once you finish those objectives again.','A credit you win waits on the coin bar next time you play, as if a coin were already in.','Grand Champion scores on the machine cards show the whole number in the machine\u2019s own display: score reels, red LED digits, amber dot matrix or modern digits. No more 466n for 46.6M.','The bonus at the bottom shows BONUS small on top of the number, so big bonuses no longer slide under the warning lights.','The EB light in the scoreboard only shows once you actually have an extra ball.']],
 ['0.60','Dec 26',['Quick Play has a new look: swipe through the machines as cards and tap one to pick it. Random is the first card and now stays random every game. Filter by era at the top, and pick your bots and insert your coin at the bottom, all on one screen.','Flip any machine card over to see its high scores: all time, this week and your friends, with your best and your place.','Tonight shows the machine you picked as a small card. Tap it to change machines or bots.','The Machines screen has bigger tiles with the grand champion\u2019s score and a star when you\u2019re in the top 5. Tap a tile to open its card, swipe to the next machine, and play it from there.','City Tour machines you haven\u2019t won yet show up as locked cards in Quick Play, so you can see what\u2019s coming.']],
 ['0.59','Dec 25',['Score displays match each machine again: rolling score reels on the electromechanical machines only, red LED digits on the solid-state machines, and amber dot-matrix digits on the dot-matrix machines and the four originals.','The wizard waits in its own full-width row: what it needs ticked off on top, then its start, Jackpot and Super side by side. The start lights up when every mode is done.','Online tables, the daily and the weekly challenge now play the reworked Haunted Lighthouse, Kraken Cruise, Disco Inferno and Space Cowboy, and their scores go on the new high score boards.','Objective tiles: the reward box shows just the points, and a mode\u2019s bonus is a small red line under the name. Tags never cover the shots.']],
 ['0.58','Dec 25',['Each multiball is one row from start to finish: the steps that light it, the start, then its Jackpot and Super Jackpot. Rocket Speedway shows one Green Flag row and its own Pace Car row (the Restart Multiball is now called the Pace Car Multiball).','The row stays put during the multiball: the jackpots light up in the same row. When the ball with the multiball ends, the row starts again from the first step, so you can work towards the next multiball.','Jackpots grow: the 1st jackpot in a multiball scores 1\u00d7, the 2nd 2\u00d7, up to 5\u00d7. Then the jackpots lock until you collect the Super Jackpot, which starts them again at 1\u00d7 and is worth more each time too. Super Jackpots are now worth much more than a jackpot.','When the jackpot and the super are both lit, both step cards glow: tap the one you want.','Bank shots: if two different sets of 3 cards could pay for it, you choose which set to trade. The one that keeps your better cards is marked.','Fixed: after a tilt (or once the ball is over) tapping a Return Lane or Lazarus no longer uses it up. Cards can only be played while the ball is live.','Wizard modes are a multiball now. Starting the wizard is worth less, but it lights a Wizard Jackpot and a Wizard Super in a row at the top of your objectives, with the same \u00d72, \u00d73 jackpots. A wizard you can play again starts its modes over when the wizard ball ends; your other modes keep their progress.','Shorter tiles: tags like LAP, VIDEO MODE and RACE sit on the shots line at the bottom right.','Step cards show their points next to the name, so a whole row fits on screen. A jackpot shows a small \u00d72 or \u00d73, and the super shows how many jackpots you have toward it (1/2 JPs).']],
 ['0.57','Dec 25',['End of the night fits on one screen: no scrolling, with Play again and Main menu always at the bottom. One-machine nights skip the league points table; longer nights show compact standings.','Share, High scores and Feedback are one small row on the results.','Fixed: on electromechanical machines your score on the results showed as a black box.','Your scores on a high score board: Best, Average and Games are full-width rows, so big numbers no longer spill out.','Online: a bot only takes your turn if your screen has been off or in another app for a while. While the game is on your screen it never does; after 45 seconds you get a buzz and a \u201cYour turn\u201d note instead.','A flip that tilts now shows the card landing in your lane first, then the tilt.','On flipped cards the warning ! and the bonus value no longer overlap.','Return Lane \u22121 and Lazarus \u22122 badges are green: they take warnings away.','A locked wizard mode no longer glows gold like something you can score.','Step-by-step objectives: when a step is ready, only that step lights up.','The first-game pointer stays on its objective when you scroll.','Scroll your objectives and the scoreboard fades to a slim bar with everyone\u2019s score (no more shrinking). Scroll back up for the full board.','An EB lamp beside each name: outlined when the extra ball is lit, glowing when earned, crossed out once played.','The scoreboard no longer shows the machine count next to the ball number.','Sign-in: inside Messenger, Instagram or Facebook you get a note to open the game in Safari or Chrome (Google blocks sign-in there). A sign-in that started in one app and finished in another now starts over by itself, or shows a Try again button, instead of failing quietly.','Fixed: signing in from www.flippergames.ca failed with a Google error. That address now takes you to flippergames.ca.']],
 ['0.56','Dec 25',['Tonight: Quick Play is one machine against a bot. Insert coin and go. Pick the machine and 1 to 3 bots with Pick machine \u00b7 bots.','Play with people: Pass & play, Friends online and Quick match, each on 1, 3 or 5 machines. One player on Pass & play with bots is a longer night on your own.','Your inlane: the warning lamps, Death Save and bonus sit on the lane\u2019s top edge, and the lane is shorter.','Scroll your objectives and the scoreboard shrinks to just your score. Scroll back up to see everyone.','The Market no longer dims your objectives.','Multiball and other step-by-step objectives are one row each: a sideways label (Multiball, Mode, Extra ball, Bonus) and the steps, which you can swipe.','Share link on a computer copies the link instead of opening a share menu. Phones still get the share sheet.','Your friend code can be selected, and has a Copy button.','Fixed: the CODE label on Join a game no longer spills out of its box.','Fixed: big scores on the score reels finish rolling in about a second and a half.','Your phone\u2019s Back button now steps back inside the game: it closes a pop-up, goes back a screen, and at the table opens the pause menu.']],
 ['0.55','Dec 24',['Open Doors: the new Flippins league night, every Thursday 7\u201310 pm at the bar, starting Jan 7. Three machines each week, announced Monday so you can practise them in free play. You get 2 tries on each and your best counts, with everyone on the same shuffle.','Each machine pays 7, 5 and 3 pts for 1st, 2nd and 3rd, and 1 pt to everyone else who posts. Most pts wins the night and a dated prize ticket in their trophy case.','Watch the live board all evening from Leagues, or from the Open Doors card on the menu on Thursdays. Anyone signed in can play; league members get a \u2605 on the board.','Open Doors replaces the weekly league table.']],
 ['0.54.1','Dec 24',['Fixed on iPhone: the first card flipped into your inlane could stay face down instead of turning over.']],
 ['0.54','Dec 24',['The classic look has retired: everyone plays the new look now, and the Look switch is gone from Settings. Miss something about it? Tell Sam with Send feedback.','Join a game: the public tables list keeps itself up to date again, without wiping a code you\u2019re typing.','Take-your-time lobbies have a Close this lobby button again (Menu still leaves it open for friends to join later).','Behind the scenes: when something breaks, the game now tells Sam about it instead of failing quietly.']],
 ['0.53','Dec 24',['Every \u201csign in\u201d note is now a real Sign in with Google button: on the daily and weekly challenges and their results, high score invitations, friends, leagues, the collection and City Tour. After signing in from a challenge you land back on it, with your guest try on the board under your name.','Challenge results now say plainly whether your score was posted, was practice, or didn\u2019t count (and why), with a Try again if it couldn\u2019t be sent.','Left today\u2019s official daily part way? The daily screen now offers Finish your official try instead of starting a practice game over it.','Easier to read: the small lines under Death Save and Tilt on the tilt incoming screen.']],
 ['0.52','Dec 24',['Trophy case: tap Trophies on the menu. Earn trophies for topping a machine\u2019s high score board, daily and weekly challenge places, league badges and milestones. Pin 3 to your profile card for everyone to see.','Compare with a friend: open their profile to see who\u2019s ahead on each machine, your trophies side by side and your head-to-head record.','Share my trophies: a picture of your 3 pinned trophies for the group chat.','Each machine screen now shows its top 5 high scores and your best right there, with a small History button for your own scores.','Daily and weekly results show the challenge leaderboard right away, and a guest try moves to your account when you sign in.','Friends partway through the City Tour can keep playing it while the new tour is built.','Cards drawn from multiballs and objectives fly into your hand without the yellow box.']],
 ['0.51','Dec 24',['Each machine\u2019s centre display now matches its era: lamps on an EM backbox (warning bulbs, TILT, SAME PLAYER SHOOTS AGAIN, the bonus ladder and the match number in the GAME OVER window), orange segment letters on solid-state machines, a tidier dot matrix, and a colour LCD on modern machines. Warnings, your turn, modes, multiball, hurry-ups, the bonus count, ball over and the match all show there.','Brighter card colours (the Bright Kit): every shot keeps its own colour, with dark header text where the colour is light. The Nudge is a rainbow wild card.','The scoreboard no longer shows league points during play; they\u2019re on the summary after each machine.','Send feedback and Sign in to post now work on the end-of-game screen.','Fixed the menu chimes going quiet after the end-of-game screen.']],
 ['0.50','Dec 24',['The opening starts clean: no flashes of the banner behind the coin door, and the reels read INSERT 1COIN until you tap.','The playfield fades away as the menu comes in.','Worn EM reels look more like a real machine: just one printed digit here and there is faded or scuffed.','Fast forward is clean: scores jump straight to where they land, it stays quiet, and one short note says what happened while you skipped.','Online: the skip button comes back after you use it once.']],
 ['0.49','Dec 24',['The pinball opening is back: the ball bounces into the saucer as the reels land on LEAGUE NIGHT. Press and hold the logo to play it again.','After each machine you see its top 5 high scores, and the board has a Your scores tab with your history on every machine.','Share my night shares a picture of your results card.','League points now show as pts.','Bonus max on older machines: collect it to build again. City Tour machines are reworked (coming soon).','EM chimes calmed down: one per flip, a short run for objectives.','Fixed a loud first sound after coming back to the game, and hard-to-read text on the high score boards and daily screen.']],
 ['0.48','Dec 24',['The four original machines are reworked for free play: real rules with a lock path into multiball, jackpots and a super jackpot, three modes, a frenzy, a hurry-up and a wizard. They start fresh high score boards; the classic boards are still there. Online games and the daily challenge keep the classics for now','EM machines have real spinning score reels, with blank leading drums, a few worn ones and a chime per count. Try the reel scroll sound in Settings','Bonus collect: Corner Pocket Collect on Chalk It Up, Pit Lane, Corner Store and Tip Jar bank your ball bonus on the spot, safe from a tilt','New machine: Sable Stampede, wild horses for the Sable Island bonus stop','The newest machines unlock in the City Tour. Testers can play them now']],
 ['0.47','Dec 24',['A whole new look and new menus: Play sets up tonight\u2019s machines and opponents, then insert a coin and press start. The classic look is one switch away in Settings','The opening plays right on the home screen, and tapping the logo spins its reels like a slot machine','Cards show simple line icons in new, easier-to-read colours, with better contrast everywhere','Online lobbies: everyone coins in before the host can start, and whoever everyone\u2019s waiting on gets a nudge','The End ball pop-up stays open, so you can finish every objective you can before ending the ball','Every machine ends with a GAME OVER and a match draw: match your number for a credit (signed-in players)','Put your initials on the high score boards, entered with the flipper buttons like a real machine','Beat a board score as a guest and it\u2019s held while you sign in','City Tour is coming soon']],
 ['0.46','Dec 23',['A quarter of every flip scores right away, so your score climbs as you flip; the rest still builds your ball bonus','Kickout is now part of Scoop, and Subway is retired','Online: Play again asks the host, late taps are skipped safely, and guests who\u2019d have made a high score board are invited to sign in','City Tour night results show each machine\u2019s score and points']],
 ['0.45','Dec 23',['Online games reconnect much more reliably: one connection at a time, a dead connection is noticed within about 25 seconds, and the game reconnects as soon as your phone is back online','A small sign at the top shows when your phone is reconnecting (your seat is saved), with a Try now button','While reconnecting, extra taps are held back instead of all landing at once (no more surprise double flips)','A friend whose phone drops for a moment in the lobby keeps their seat for 90 seconds, and the host keeps hosting','Coming back on your own turn gives you your full time again, instead of a bot taking the ball straight away','Signed-in players always keep their own seat, even when a game link opens before sign-in finishes','Video mode results show the right score on modern machines']],
 ['0.44.1','Dec 23',['The emote button\u2019s face sits in the middle of its circle']],
 ['0.44','Dec 23',['Fixed: after refreshing an online game, your taps could be ignored, so the Death Save choice (and other buttons) wouldn\u2019t respond','Your objectives stay on screen during other players\u2019 turns','Wizard modes list what they need, ticked off as you finish each one','Hosting online: pick 1, 3 or 5 machines and choose which ones','Your take-your-time games show on the main menu to jump back in','High scores look like a real machine\u2019s: Grand Champion and Highest Scores']],
 ['0.43','Dec 23',['High scores for every machine: your best and your last 10 games, plus the all-time board for signed-in players','Open them from the machine on the bar wall, or after a game from the results','City Tour machine scores now count too']],
 ['0.42.1','Dec 23',['Fixed scores on the left of the scoreboard showing tiny']],
 ['0.42','Dec 23',['City Tour scores re-scaled by era: EMs in the hundreds of thousands, solid state in the millions, Dot Matrix in the tens of millions, moderns in the hundreds of millions','Scores now show real-looking low digits instead of ending in zeros']],
 ['0.41','Dec 22',['Bonus multipliers (2\u00d7, 3\u00d7) can only be earned once per ball, even after a wizard mode','On other players\u2019 turns, big moments show as a small line under the scoreboard instead of a full-screen banner','Big scores shrink to fit the scoreboard']],
 ['0.40','Dec 22',['When you collect an objective, the cards you play now fly into its slots, and a Bank shot merges right there','Tour machines score for their era: old EMs in the thousands, Dot Matrix and modern machines in the hundreds of millions']],
 ['0.39','Dec 22',['Fixed: big banners now really stop above your Flip and End ball buttons','Fixed: a crash in the end-of-ball bonus count after a tilt','Behind the scenes: every update now passes automatic checks before it goes live']],
 ['0.38','Dec 22',['Take-your-time lobbies: the host can close a lobby, and finished games or lobbies can be removed from Your games with \u2715']],
 ['0.37','Dec 22',['Friend links now work: opening a friend\u2019s link adds you both straight away. Friend requests pop up when you open the game, with a badge on Friends','Weekly challenge: clearly marked as a one-ball challenge, with a ONE BALL banner when you start','Wizard modes now clear your warnings, like a multiball','On the old electromechanical machines, the Special is a big score with a knocker sound, not a wizard mode']],
 ['0.36','Dec 22',['Big banners (Multiball, Bank Shot, Mystery and others) are smaller and lighter, and never cover your Flip and End ball buttons','The helper line above your inlane is gone, except when you must act (hand limit) or the game is reconnecting']],
 ['0.35','Dec 22',['The Shot Lineup is now the Market, with its own little shopfront: it opens over the inlane when you refill, shows pips for your draws, and folds away when you\u2019re done','When someone else draws, you see their pips fill and the card they took fly to their score box']],
 ['0.34','Dec 22',['Weekly challenge: one official try every day, and your best of the week counts. The leaderboard shows each player\u2019s try for every day']],
 ['0.33','Dec 22',['Daily streak collectibles at 7 days, 30 days, 3 months, 6 months and a full year','The machines on the bar wall now have their flippers down at rest']],
 ['0.32','Dec 22',['End of ball: the bonus now counts up in the centre display like a real machine (each shot, then the multiplier, then into your score). Tap to skip. The next player shows after it finishes, and the ball summary pop-up is gone','Weekly challenge: one ball on one machine, the exact same deck order for everyone all week, best of 3 tries','See past daily and weekly leaderboards','Take-your-time online games: give each player 1 to 24 hours per turn, get a notification when it\u2019s yours, and see all your games on the Play screen. Start one from Play online or from a friend']],
 ['0.31','Dec 22',['City Tour: you\u2019re now a pinball rolling from city to city, and the intro has it rising out of the sea off Halifax']],
 ['0.30','Dec 22',['New players get a quick first game: one machine, two bots, and glowing hints that show what to tap','New bar wall: swipe along a row of machine cabinets to try one, or pick three for your own night','City Tour machines join your free play list once you win that city','Send feedback from the main menu, the end of a night, or the \u2630 menu','The daily challenge now plays on your phone, so a bad signal can\u2019t interrupt it. Your first try still counts once it\u2019s checked']],
 ['0.29','Dec 22',['Games against bots run on your phone again: no network hiccups, and their scores count for the weekly high scores','Online games: a tap the server didn’t get is resent automatically, then the connection is rebuilt if needed. Tapping again while the first is on its way no longer doubles up','Coming back to the app checks the connection right away and reconnects if it dropped','Players are only marked idle after 90 seconds without doing anything','No more text highlighting or look-up pop-ups when you tap or hold game pieces']],
 ['0.28','Dec 22',['New Test bench on the home screen: try the City Tour campaign early, or play a single game on any of the 13 new tour machines','City Tour: an intro at sea, and a level-select map where your tour van drives between cities']],
 ['0.27','Dec 22',['Multiball and wizard mode: your 3 free cards now fly into your hand one by one after the banner','Warnings cleared by multiball get the green clear-out, like Lazarus and Return Lane','Fixed the hard-to-read warning box on the bank shot pop-up']],
 ['0.26','Dec 22',['Fixed: buttons sometimes needing a second tap. A screen update landing mid-tap used to swallow it, most often on pop-ups like the bank shot choice','Death Save now shows a skull']],
 ['0.25','Dec 22',['Tutorial reworked: your first game runs on your phone so tips show up right on time, tips wait for big effects to finish, and they come in a clearer order','Your first 3 flips in the tutorial are always safe, so you learn flipping before the danger','Every pop-up now matches the game’s dark scoreboard look','Tilt incoming is now one quick choice: Death Save and keep going, or tilt and lose your bonus']],
 ['0.24','Dec 22',['End-of-ball bonus now counts into your score on the scoreboard, with the multiplier stamp, like a real machine','Smaller ball summary that never covers the scoreboard; tap to close','New dark scoreboard-style results after each machine and at the end of the night','Removed the warning explainer line to free up room for objectives','Fixed: tapping Next machine twice could crash the game']],
 ['0.22','Dec 21',['Fixed taps sometimes needing a second click in online and server games','Skip now fast-forwards all the bots until it\u2019s your turn','A tilt ends the ball: no more objectives after it (unless you use your Death Save)','Your first card isn\u2019t flipped for you any more, and the ball can\u2019t end before one flip. Tap anywhere in the empty lane to flip','If a Nudge or a bank shot could fill the same slot, you choose which to use','\u201cPlay solo\u201d is now \u201cStandard\u201d (you vs bots)']],
 ['0.21','Dec 21',['Leave a game for good from the \u2630 menu (now bigger). Free against bots or in casual games; in ranked games it counts as last place','Solo games now run on the game server: they keep going if you close the app and resume on any phone. No signal? It plays offline','Casual and Ranked labels on the scoreboard','Daily challenge: everyone gets the same machine and shuffle each day, with a leaderboard and streaks','Ratings for ranked games','League night reminders by notification']],
 ['0.20','Dec 21',['Live now on the home screen: see friends and league members playing, and watch or join their tables','Push notifications for invites and friend requests (turn on in Friends; on iPhone, add the game to your home screen first)','Share a picture of your night from the results screen','Friend links: send yours and friends are added when they open it','Block or report a player from their profile; offensive names are replaced']],
 ['0.19','Dec 21',['Bigger on tablets and computers, sized so the objectives still fit without scrolling (turn off in Settings)']],
 ['0.18','Dec 21',['Ranked play: online games with 2+ people and no bots count for leaderboards and leagues. Solo and pass & play are unranked','Public tables and Quick match: play with anyone online','Friends: add by friend code or after a game, see who\u2019s online, invite them to your table, compare scores (solo too)','Leagues: local groups with season standings, a weekly league table, a monthly goal and local achievements. First up: the Flippins League','Emotes in online games','Idle turns: with 2+ people, a bot takes over a turn after 60 seconds idle until you tap I\u2019m back']],
 ['0.17','Dec 21',['Earned a collectible? A small note slides in at the top (tap it to see your collection)','Collection: 19 collectible cards to earn, like a wizard mode on each machine, 3 jackpots on one ball and a 1,000,000 machine','Weekly leaderboard: top scores per machine and most league points, resets every Monday (signed-in players)','Your stats: nights, wins and best score on each machine, saved to your account']],
 ['0.16','Dec 21',['New skill shot: one objective per machine is marked SKILL \u00d72. Make it your first objective of the ball for double value','The old GitHub link now forwards to flippergames.ca/league-night']],
 ['0.15','Dec 21',['Now at flippergames.ca/league-night','Optional Sign in with Google: keeps your name and lets you rejoin games from any phone (no email stored)','Fixed: Kraken Cruise\u2019s shared locks could be lost from saved machine settings']],
 ['0.14','Dec 21',['Online games now run on the League Night game server: no phone has to stay awake as host, and you can rejoin from any phone','Each phone only sees its own cards','PLAYER 2 style announcement on the scoreboard at the start of every turn','Watch other players draw: the Lineup stays open and shows what they took','Fixed the Lineup and hand flickering while drawing online','Install League Night on your home screen; solo and pass and play work offline']],
 ['0.13','Dec 21',['Kraken Cruise: shared ball locks. Everyone\u2019s locks count toward the same 3; the 3rd lock starts multiball','A tilt now shows the big TILT before the Death Save choice']],
 ['0.12','Dec 21',['Ready objectives glow brighter and keep their 2\u00d7 / 3\u00d7 BONUS tags','Points and bonus share one line on mode tiles']],
 ['0.11','Dec 21',['Use as many Nudges (wilds) as you like on one objective; \u2605 shows on partial progress too','Inlane header on two lines so the warning dots and Death Save never squish','Fixed the 2\u00d7 Playfield chip text']],
 ['0.10','Dec 21',['Powers: Mystery on every machine, plus Kickback or 2\u00d7 Playfield (once per ball)','Space Cowboy: multiball is now 5 Left Ramps','Alternating-shot modes on Haunted Lighthouse and Disco Inferno','3\u00d7 ball bonus after the 2\u00d7 mode (both reset each ball)','Death Save token shows when it\u2019s used','Beta notice, version and this changelog']],
 ['0.9','Dec 20',['Score objectives any time, even mid-flip','Modes pay part of their value as bonus','Pinball-size scores (70K, 500K\u2026)','Two-step extra ball','Simpler tutorial: one card plus short tips','\u2605 wild and 3\u00d7 bank badges on objectives']],
 ['0.8','Dec 20',['Lazarus removes 2 warnings; one Death Save per machine','Multiball clears warnings and ends with the ball','Lineup reshuffles on 4 of a kind','Steadier online play: reconnect, rejoin, host re-open']],
 ['0.7','Dec 19\u201320',['Online play with a join code','Backbox scoreboard, warning display, tap the lane to flip','Bank shot confirmation','Machine editor with bot tests']]];
function changesHtml(){return CHANGES.map(([v,d,l],i)=>`<div class="chv${i?'':' new'}"><b>v${v}</b><small>${d}</small></div><ul class="chl">${l.map(x=>`<li>${x}</li>`).join('')}</ul>`).join('')}
const ART=`<svg class="art" viewBox="0 0 300 150" aria-hidden="true"><defs><radialGradient id="bl" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#a9b3ba"/><stop offset="1" stop-color="#56626a"/></radialGradient></defs>
<path d="M20 140 Q20 20 150 14 Q280 20 280 140" fill="none" stroke="#e7b84a" stroke-width="4" opacity=".55"/>
<circle cx="105" cy="58" r="16" fill="#f0847a" stroke="#ffd7cf" stroke-width="3"/><circle cx="150" cy="44" r="16" fill="#b9a3ff" stroke="#e5dcff" stroke-width="3"/><circle cx="195" cy="58" r="16" fill="#7cc4c8" stroke="#d6f1f2" stroke-width="3"/>
<path d="M70 120 L128 136" stroke="#e7b84a" stroke-width="10" stroke-linecap="round"/><path d="M230 120 L172 136" stroke="#e7b84a" stroke-width="10" stroke-linecap="round"/>
<circle cx="150" cy="98" r="11" fill="url(#bl)"><animate attributeName="cy" values="98;84;98" dur="1.6s" repeatCount="indefinite"/></circle></svg>`;
function homeHtml(){const h=ui.home;
 if(h==='tonight'){cLoadTops();return cTonightHtml()}if(h==='cpeople'){cLoadTops();return cPeopleHtml()}if(h==='cpick')return cPickHtml();if(h==='cquick'){cLoadTops();return cQuickHtml()}if(h==='join')return cJoinHtml();if(h==='machines'){cLoadTops();return cMachinesHtml()}if(h==='profile')return cProfileHtml();
 if(h==='lobby'&&NET.srv&&NET.rdy&&NET.mode==='guest'&&!NET.fail&&(!NET.spec||NET.pty)&&!NET.soloGame&&NET.hostSeen){cLoadTops();return NET.pty?cPartyHtml():cLobbyHtml()}
 if(h==='tour')return tourMapScreen();if(h==='tourcity')return tourCityHtml();if(h==='tourcs')return tourCsHtml();
 if(h==='editor')return editorHtml();
 if(h==='lobby')return lobbyHtml();
 return cHomeHtml()}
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
 gear:`<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="#1d2340" stroke-width="5" stroke-dasharray="3.2 2.3"/><circle cx="11" cy="11" r="5" fill="#fff8e6" stroke="#1d2340" stroke-width="2.2"/></svg>`,
 cal:`<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="3" y="5" width="24" height="22" rx="3" fill="#fff8e6" stroke="#1d2340" stroke-width="2.3"/><path d="M3 11h24" stroke="#1d2340" stroke-width="2.3"/><path d="M9 2v6M21 2v6" stroke="#1d2340" stroke-width="2.3"/><text x="15" y="24" text-anchor="middle" font-family="Alfa Slab One,serif" font-size="11" fill="#c8321f">${new Date().getDate()}</text></svg>`,
 key:`<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect x="1.5" y="8" width="27" height="15" rx="4" fill="#fff8e6" stroke="#1d2340" stroke-width="2.3"/><text x="15" y="19" text-anchor="middle" font-family="Alfa Slab One,serif" font-size="7.5" textLength="20" lengthAdjust="spacingAndGlyphs" fill="#1d2340">CODE</text></svg>`,
 // Quick Play's random machine: a cabinet silhouette with a ?
 qmach:`<svg width="54" height="54" viewBox="0 0 64 64" aria-hidden="true"><path d="M14 6h36a3 3 0 0 1 3 3v19H11V9a3 3 0 0 1 3-3z" fill="#1d2340"/><rect x="17" y="11" width="30" height="13" rx="2" fill="#2b3566"/><text x="32" y="22" text-anchor="middle" font-family="Alfa Slab One, serif" font-size="12" fill="#f2b632">?</text><path d="M8 30h48l-5 26H13z" fill="#1d2340"/><rect x="16" y="56" width="5" height="6" fill="#1d2340"/><rect x="43" y="56" width="5" height="6" fill="#1d2340"/><circle cx="24" cy="42" r="2.5" fill="#f2b632"/><circle cx="40" cy="42" r="2.5" fill="#f2b632"/></svg>`,
 link:`<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="#1d2340" stroke-width="2.6" aria-hidden="true"><rect x="3" y="8" width="10" height="14" rx="3"/><rect x="17" y="8" width="10" height="14" rx="3"/><path d="M11 15h8" stroke="#c9321f"/></svg>`};
function cDice(n,size){const p={1:[[50,50]],2:[[28,28],[72,72]],3:[[25,25],[50,50],[75,75]],4:[[28,28],[72,28],[28,72],[72,72]],5:[[26,26],[74,26],[50,50],[26,74],[74,74]],6:[[28,24],[72,24],[28,50],[72,50],[28,76],[72,76]]}[n];
 return `<span class="c-dice" style="width:${size}px;height:${size}px">${p.map(([x,y])=>`<i style="left:calc(${x}% - 3.5px);top:calc(${y}% - 3.5px)"></i>`).join('')}</span>`}
const cGc=name=>{const b=(ui.mbC||{})[name];return b&&b.gc?'GC '+esc(b.gc.ini||'')+' '+PK(b.gc.s,name):''};
const cShort=s=>s>=1e9?(s/1e9).toFixed(1).replace(/\.0$/,'')+'B':s>=1e6?(s/1e6).toFixed(s>=1e7?1:2).replace(/\.?0+$/,'')+'M':s>=1e3?Math.round(s/1e3)+'K':String(s|0);
function cSlot(k,i,o){o=o||{};if(!k)return o.q?`<button class="c-slot rnd c-qslot" data-cslot="0" data-cq="1"><div class="gl">${C_I.qmach}</div><div class="nm">Random machine</div><div class="gc">tap to pick one</div></button>`:`<button class="c-slot rnd" data-cslot="${i}" ${o.ro?'data-ro="1"':''}><span class="no">${i+1}</span><div class="gl">${cDice([5,3,6,2,4][i%5],34)}</div><div class="nm">Random</div><div class="gc">${o.ro?'set by host':'tap to pick'}</div></button>`;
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

function cHomeHtml(){
 const saved=store.get('ln_save',null),hasSave=!!(saved&&saved.players),so=savedOnline(),t=tnGet();
 let resume='';
 if(NET.srv&&NET.room&&NET.pty&&S.phase==='setup')resume=`<button class="c-card ink" data-h="ptyback"><span><b>Back to your party</b><small>${NET.lobOwner===NET.myId?'Your table':esc(NET.hostName||'A friend')+'\u2019s table'} \u00b7 ${(NET.lobby||[]).length} here</small></span><span class="go">\u203a</span></button>`; // LN-209: one Resume card
 else if(soloBack())resume=soloBackCard();
 else if(hasSave)resume=`<button class="c-card ink" data-h="resume"><span><b>Resume your night</b><small>${esc((saved.mdefs||M)[saved.order[saved.mi]]?.name||'')}${saved.daily&&saved.daily.kind==='od'?' · Open Doors try':`, machine ${saved.mi+1} of ${saved.nm||3}`}</small></span><span class="go">\u203a</span></button><button class="em-link" data-h="discard">Discard it</button>`;
 else if(so.host)resume=`<button class="c-card ink" data-h="netresume"><span><b>Re-open online game</b><small>Code ${esc(so.host.code)}, friends reconnect</small></span><span class="go">\u203a</span></button>`;
 else if(so.guest)resume=`<button class="c-card ink" data-h="netrejoin"><span><b>${so.guest.solo?'Resume your game':'Rejoin online game'}</b><small>${so.guest.solo?'Your table on the game server':'Code '+esc(so.guest.code)}</small></span><span class="go">\u203a</span></button><button class="em-link" data-h="discardnet">Discard it</button>`;
 const qe=t.q?tnEntry(t.q):null;
 const playSub=`${t.n>1?t.n+' machines':qe?esc(qe.name):'1 random machine'} \u00b7 ${tnWhoTxt(t).replace(/^you vs /,'vs ')}`; // Play opens Tonight, where Quick Play is ready to go
 const slowN=(ui.slowG||[]).filter(slowMine).length,inv=SITE?SOC.invites.length:0,joinBadge=slowN+inv;
 const D=ui.daily;const dSub=D&&D.me&&D.me.done?'played \u00b7 '+PF(D.me.score):D&&D.machine?'today: '+esc(D.machine):'same shuffle for everyone';
 const nm=ACCT.signedIn&&ACCT.user?ACCT.user.name:'';const ini=(nm||'?').split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
 const tsub=(()=>{const t=store.get('ln_tour',null);if(!t||t.fmt!==2||!Object.keys(t.c||{}).length)return 'A pinball road trip \u00b7 start in Halifax';if(t.done)return tourHomeSub();const k=t.at,c=tCity(k),s=(t.c||{})[k]||{};return esc(c.name)+(c.nights?' \u00b7 night '+Math.min((s.night|0)+1,c.nights)+' of '+c.nights:'')})();
 return `<div class="em-home c-home">
 <div class="em-hero c-hero"><div class="c-tb"><button class="c-avatar" data-h="cprofile">${SITE?`<i>${esc(ini)}</i>${nm?esc(nm.split(' ')[0]):'Sign in'} \u25be`:'<i>\u2605</i>Profile \u25be'}</button><button class="c-iconbtn" data-h="cprofile" aria-label="Settings">${C_I.gear}</button></div>
  <div class="em-art"><div class="c-logo" role="img" aria-label="League Night"><div class="c-reels">${'LEAGUE'.split('').map(c=>`<span>${c}</span>`).join('')}</div><div class="c-reels">${'NIGHT'.split('').map(c=>`<span>${c}</span>`).join('')}</div></div></div></div>
 <h1 class="em-sr">League Night</h1>
 <div class="em-paper"><div class="em-stack c-stack">
  ${resume}
  ${SITE?odHomeHtml():''}
  <button class="c-play" data-h="play">Play<small>${playSub}</small></button>
  ${tourOk()?`<button class="c-card gold" data-h="tour">${cFogMap()}<span><b>City Tour</b><small>${tsub}</small></span><span class="go">\u203a</span></button>`:`<div class="c-card gold c-soon" aria-disabled="true">${cFogMap()}<span><b>City Tour</b><small>A pinball road trip across the Maritimes</small></span><span class="c-soonb">Coming soon</span></div>`}
  <div class="c-half">
   <button class="c-card" data-h="cjoin">${C_I.key}<b>Join a game${joinBadge?` <span class="c-badge">${joinBadge}</span>`:''}</b><small>code \u00b7 invites${slowN?` \u00b7 your turn in ${slowN}`:''}</small></button>
   ${SITE&&SRV_URL?`<button class="c-card" data-h="daily">${C_I.cal}<b>Daily${D&&D.streak?` <span class="c-badge gold">${D.streak}</span>`:''}</b><small>${dSub}</small></button>`:`<button class="c-card" data-h="rules">${C_I.cal}<b>How to play</b><small>rules and tips</small></button>`}
  </div>
  <div class="c-tiles">
   <button class="c-tile" data-h="cmachines">${C_I.machines}Machines</button>
   ${SITE?`<button class="c-tile" data-h="friends">${C_I.friends}Friends${frBadgeN()?` <span class="c-badge">${frBadgeN()}</span>`:''}</button><button class="c-tile" data-h="leagues">${C_I.leagues}Leagues</button><button class="c-tile" data-h="trophycase">${C_I.trophy}Trophies</button>`:`<button class="c-tile" data-h="cprofile">${C_I.trophy}Stats</button>`}
  </div>
  ${SITE&&ACCT.checked&&!ACCT.signedIn?`<div class="c-sgnrow">${signInBtn()}<small>Sign in to add friends. It also keeps your scores and trophies on every phone.</small></div>`:''}
  ${frHomeHtml()}${(ui.pubN|0)?`<button class="c-live" data-h="cstrangers"><i></i><span>${ui.pubN} public table${ui.pubN>1?'s':''} open</span><b class="c-mini">Join</b></button>`:''}
  ${installHtml()}
  <p class="c-foot"><button class="em-lnk" data-h="rules">How to play</button><button class="em-lnk" data-h="fbhome">Send feedback</button><button class="em-lnk" data-h="changes">What\u2019s new</button></p>
  <p class="em-foot em-foot2">${TOUR_ON?'Test build':'Version'} ${APP_V}.${TOUR_ON&&location.hostname.endsWith('flippergames.ca')?' <a class="em-lnk" href="/league-night/">Open the main game</a>':''}</p>
 </div></div><div class="em-rail l"></div><div class="em-rail r"></div></div>`}
function cFogMap(){return `<span class="c-map"><svg viewBox="0 0 86 46" width="86" height="46" aria-hidden="true"><path d="M-2 30 Q14 22 30 28 T58 20 T90 16 V50 H-2Z" fill="#f2b8a8" stroke="#1d2340" stroke-width="1.6"/><circle cx="44" cy="27" r="4" fill="#c8321f" stroke="#1d2340" stroke-width="1.6"/><path d="M44 27 Q36 18 26 22" stroke="#1d2340" stroke-width="1.6" stroke-dasharray="3 2" fill="none"/><g fill="#fff" opacity=".93"><circle cx="8" cy="10" r="12"/><circle cx="22" cy="6" r="10"/><circle cx="70" cy="30" r="14"/><circle cx="84" cy="14" r="12"/><circle cx="60" cy="8" r="9"/></g></svg></span>`}
const cTop=(back,title,right)=>`<div class="c-top"><button class="c-back" data-h="${back}">\u2039 ${back==='back'?'Home':back==='ctonight'?'Tonight':back==='cpeople'?'Setup':'Back'}</button>${right||''}</div><h1 class="c-ttl">${title}</h1>`;

const tnMe=()=>(ACCT.signedIn&&ACCT.user&&ACCT.user.name)||'You';
function tnWhoTxt(t){const n=t.ps.length,b=t.bots,bs=b?`${b} bot${b>1?'s':''}`:'';if(!n)return b?`you vs ${bs}`:'just you so far';const L=['you'].concat(t.ps.map(esc)).concat(bs?[bs]:[]);return L.slice(0,-1).join(', ')+' and '+L[L.length-1]}
function cTonightHtml(){const t=tnGet(),one=t.n===1,e=one&&t.q?tnEntry(t.q):null,nx={1:3,3:5}[t.n],pv={5:3,3:1}[t.n];
 const cb=cCoinbar({credits:crN(t),label:coinIn(t)?'PRESS START':'INSERT COIN',start:coinIn(t),pulse:coinIn(t),h:coinIn(t)?'cgo':'ccoin',sub:`${one?(e?esc(e.name):'Random machine'):t.n+' machines'} \u00b7 ${tnWhoTxt(t)}`});
 const fr=frRowsHtml();
 return `<div class="c-scr rays">${cTop('back','Tonight')}${soloBack()&&!(NET.srv&&NET.room&&NET.pty)?soloBackCard():''}
  <div class="c-panel c-quick"><div class="c-ph"><b>MACHINES</b><span class="c-mbtns">${pv?`<button class="c-mini" data-cn="${pv}">\u2212 Machine</button>`:''}${nx?`<button class="c-mini" data-cn="${nx}">+ Machine</button>`:''}</span></div>
   ${one?qCardHtml(e):cSlots(t.slots,t.n)}<p class="c-note">${one?'Tap the machine to change it.':`A ${t.n} machine night. Leave them random, or tap one to pick.`}${!SET.tutDone&&one&&!e&&!t.ps.length?' Tutorial is on: your first game has short tips.':''}</p>${cb}</div>
  ${cSeatsHtml(t)}
  ${fr?`<div class="c-panel"><div class="c-ph"><b>FRIENDS ON NOW</b></div>${fr}</div>`:''}
  ${SITE&&SRV_URL?`<div class="c-links"><button data-h="cstrangers">Play strangers, ranked</button><button data-h="cmore">More options</button></div>`:''}</div>`}
// the four seats on Tonight: you, people on this phone, bots, then open seats (a tap opens Fill a seat)
function cSeatsHtml(t){const n=1+t.ps.length+t.bots,tiles=[];
 tiles.push(`<div class="c-seat${coinIn(t)?' coin':''}"><b><span class="c-pdot" style="background:${PCOL[0]}"></span>${esc(tnMe())}</b><small>${coinIn(t)?'you \u00b7 coin in':'you'}</small></div>`);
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
 if(q){ui.home='cquick';return cQuickHtml()} // v0.60: Quick Play has its own screen (the flyer deck)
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
let TOUR=null,tourSyncT=null;
const tourProg=()=>{const t=TOUR||store.get('ln_tour',null);return !!(t&&t.v===1&&t.fmt===2&&(Object.keys(t.c||{}).length>0||t.done>0))};
const tourOk=()=>!!(TOUR_ON||(ACCT.user&&(ACCT.user.tester||ACCT.user.admin))||tourProg());
const isTester=()=>!!(TOUR_ON||(ACCT.user&&(ACCT.user.tester||ACCT.user.admin)));
const mLocked=k=>LOCKED_M.has(k)&&!isTester();
// ===== v0.60 machine flyers (Sam's Quick Play "design 2"): one card for the Quick Play deck, the Machines pop-up and Tonight
const ERA_TAG={em:'EM',ss:'Solid state',dmd:'Dot matrix',modern:'Modern'};
const ordN=n=>n+((n%100>=11&&n%100<=13)?'th':(['th','st','nd','rd'][n%10]||'th'));
function mFeats(e){const feats=[];const ob=e.def.obj||[];if(ob.some(o=>o.mb))feats.push('Multiball');if(ob.some(o=>o.video))feats.push('Video mode');if(ob.some(o=>o.sj))feats.push('Super jackpot');if(ob.some(o=>o.hurry||o.hup))feats.push('Hurry-up');if(ob.some(o=>o.fz))feats.push('Frenzy');if(ob.some(o=>o.fog))feats.push('Fog');if(ob.some(o=>o.lap))feats.push('Laps');if(e.era==='em')feats.push('Special');return feats}
// grand champion, your best, your all-time rank and how often you've played: the boards fetched for the screen plus this phone's history
function mStats(e){const mn=bName(e.def),b=(ui.mbC||{})[mn]||{},c=(ui.qHs||{})[mn],j=c&&c.j,mi=j&&j.mine,loc=histAll()[mn]||[];
 return{mn,gc:b.gc||null,best:Math.max(loc.reduce((m,x)=>Math.max(m,x.s||0),0),b.best||0,mi?mi.best||0:0),rank:(j&&j.rank)||b.rank||0,played:Math.max(loc.length,b.n||0,mi?mi.n||0:0)}}
const mLockWhy=e=>{const c=e&&e.city?CITIES.find(x=>x.key===e.city):null;return c?`Win ${c.name} on the City Tour to put it on your wall.`:'Unlock it on the City Tour.'};
const qDrawN=()=>freePlayList().filter(e=>!mLocked(e.key)).length;
// o: {i, on, lk (locked silhouette), pop (Machines pop-up), n (Random: machines in the draw), flipped}
// v0.63 (LN-115, Sam): the step that starts a multiball or Wizard Mode says what starting it does. Both clear every warning
// (never more than 2, since a third tilts) and draw 3 cards (game.ts, the o.mb and o.needs branches). A Special is not a start.
// a shared lock step (slock) only starts the multiball on its last lock; the locks before it get a Lock tag instead
const startsMode=o=>!!o&&((!!o.mb&&!(o.slock&&(S.slocks||0)+1<o.slock))||(!!o.needs&&!isSpecial(o)));
// v0.63 (Sam, Dec 28): lock steps say which lock they are. Found from the data (lock:1), never from id names (design guide, Step rows):
// the number counts the lock steps from the start of the row (a Light Lock step in between doesn't count). One step locked again and again (slock) says LOCK 2 OF 3 until the lock that starts the multiball.
const lockNo=o=>{if(!o.lock)return 0;const ob=mach().obj;let i=1,n=0,a=o.after&&ob.find(y=>y.id===o.after);while(a&&!a.mb&&n<20){if(a.lock)i++;n++;a=a.after&&ob.find(y=>y.id===a.after)}return i};
const lockTag=(o,tb)=>{if(!o)return '';if(o.slock)return tb(`LOCK ${(S.slocks||0)+1} OF ${o.slock}`,'lkt');const n=lockNo(o);return n?tb('LOCK '+n,'lkt'):''};
// v0.63 (Sam, Dec 28): a hurry-up that isn't lit looks disabled (darker paper, faded shots and points)
const huOff=o=>!!(o&&o.hup&&S&&(S.hu||{})[o.id]==null);
// v0.63 (Sam, Dec 28): the shot that lights a hurry-up says so (lightHu in the data), in the hurry-up's red as an outline
const huTag=(o,tb)=>o&&o.lightHu&&(objById(o.lightHu)||{}).hup?tb('LIGHTS HURRY-UP','hut'):'';
const startTags=(o,tb)=>startsMode(o)?(o.mb?tb('MULTIBALL','stg'):tb('WIZARD','wzg')):lockTag(o,tb);
// Sam's look (Dec 28): what starting it does reads as grey text under the name, like Light kickback's '\u22122 warnings \u00b7 once a ball'
const START_SUB='\u22122 warnings \u00b7 +3 cards';const startSub=o=>startsMode(o)?`<small class="mss">${START_SUB}</small>`:'';
function flyHtml(e,o){o=o||{};const on=o.on?' on':'';
 if(!e){const n=o.n|0;return `<div class="fly rnd${on}" data-fk="" data-fi="${o.i|0}"><div class="fin"><div class="ffront"><div class="fa"><span class="fera">Mystery</span><span class="fq" aria-hidden="true">?</span></div><button class="fbd" data-h="qsel" aria-label="Random machine: a different machine every time" aria-pressed="${!!o.on}"><span class="fh">Random</span><span class="fp">A different machine from your wall every time. Stays random.</span><span class="ftg"><span>ANY ERA</span></span><span class="fme"><span>${n} machine${n===1?'':'s'} in the draw</span></span></button></div></div></div>`}
 const st=mStats(e),lk=!!o.lk,nm=esc(e.name);
 const badge=lk?'<span class="fera">Locked</span>':NEW_MACH.has(e.key)&&o.pop?`<span class="fera new">New \u00b7 ${e.year}</span>`:`<span class="fera">${esc((ERA_TAG[e.era]||'')+' \u00b7 '+e.year)}</span>`;
 const gc=!lk&&st.gc?`<span class="fgc">GRAND CHAMPION<b>${gcHtml(e,st.gc.s,{w:118,base:14})}</b>${esc(st.gc.ini||'')}</span>`:'';
 const flip=lk?'':`<span class="fhint" aria-hidden="true">\u21bb Tap for high scores</span>`; // v0.63 (LN-125): the whole card flips
 const tags=lk?'':mFeats(e).map(f=>`<span>${esc(f.toUpperCase())}</span>`).join('');
 const best=`Your best: ${st.best?esc(PK(st.best,e.name)):'\u2014'}${st.rank?' \u00b7 '+ordN(st.rank):''}`;
 const me=lk?'':`<span class="fme"><span>${best}</span>${o.pop&&st.played?`<span>Played ${st.played}\u00d7</span>`:''}</span>`;
 return `<div class="fly${on}${lk?' lk':''}${o.flipped?' flipped':''}" data-fk="${esc(e.key)}" data-fi="${o.i|0}" data-mn="${esc(st.mn)}" style="--mc:${e.col}"><div class="fin"><div class="ffront"><div class="fa">${badge}${gc}${cabSvg(e)}${flip}</div><button class="fbd" data-h="qsel" aria-label="${o.pop?'Show':lk?'Locked:':'Choose'} ${nm}${lk?'':o.on?', tap for high scores':''}" aria-pressed="${!!o.on}"><span class="fh">${nm}</span><span class="fp">${esc(lk?mLockWhy(e):e.blurb)}</span>${tags?`<span class="ftg">${tags}</span>`:''}${me}</button></div><div class="fback">${o.flipped?flyBackHtml(e):''}</div></div></div>`}
// the back of the card: top 5 in LED digits (all time, this week, you and your friends)
// v0.61 (Sam): a Grand Champion score in its machine's own display: EM small cream reel tiles, SS red 7-segment on a dark panel,
// dot matrix (and the originals) amber dots on the dot-grid panel, modern white digits. The full number when it fits (o.max chars),
// else the short form (digits stay digits; the dot and K/M/B in the UI font). The font shrinks so it fits o.w px, never clips.
const gcEra=e=>e&&['em','ss','modern'].includes(e.era)?e.era:'dmd';
const GC_EM={em:1.08,ss:.82,dmd:.62,modern:.6},GC_SEP={em:.4,ss:.25,dmd:.62,modern:.3};
function gcHtml(e,s,o){o=o||{};const era=gcEra(e);let t=PF(s,e.name);if(o.max&&t.length>o.max)t=PK(s,e.name);
 const nd=(t.match(/\d/g)||[]).length,ns=t.length-nd,u=nd*GC_EM[era]+ns*GC_SEP[era]+(era==='em'?nd*.12:0);
 const fs=Math.max(o.min||7,Math.min(o.base||13,Math.floor((o.w||120)/Math.max(1,u)*10)/10));
 const inner=era==='em'?[...t].map(c=>/\d/.test(c)?`<i>${c}</i>`:c===','?'<b class="rc" aria-hidden="true">,</b>':c==='.'?'<em class="sgd">.</em>':`<em class="sgu">${esc(c)}</em>`).join(''):segK(t);
 return `<span class="gce gce-${era}" style="font-size:${fs}px">${inner}</span>`}
// v0.61: a short score (46.6M) on a red 7-segment display. DSEG7 has no letters and its decimal point is a hairline at small sizes
// ("46.6M" read as "466n"), so the digits stay in DSEG7 and the dot and the unit (K / M / B) are drawn in the UI font, same colour.
function segK(t){t=String(t);const m=/^([\d,]+)(?:\.(\d+))?([KMB]?)$/.exec(t);if(!m)return esc(t);return `${m[1]}${m[2]?`<i class="sgd">.</i>${m[2]}`:''}${m[3]?`<i class="sgu">${m[3]}</i>`:''}`}
function flyBackHtml(e){const st=mStats(e),c=(ui.qHs||{})[st.mn],j=c&&c.j,tab=ui.qHsTab||'all';
 const ini=r=>esc(r.ini||String(r.name||'???').replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase());
 const note=t=>`<li class="fbn">${t}</li>`;let rows;
 if(!SITE)rows=note('High scores live on the online game at flippergames.ca. Your best on this phone is below.');
 else if(!c||(!j&&!c.err))rows=[0,1,2,3,4].map(i=>`<li class="ph${i?'':' gc'}"><span>\u00b7\u00b7\u00b7</span>\u2013</li>`).join('');
 else if(c.err||j.error)rows=note('Board unavailable right now.');
 else{const L=tab==='week'?j.week:tab==='friends'?j.friends:j.top;
  if(tab==='friends'&&!ACCT.signedIn)rows=note('Sign in and add friends to see their best here.');
  else if(!Array.isArray(L))rows=note('Not available right now.');
  else if(!L.length)rows=note(tab==='week'?'No scores this week yet. Be the first.':tab==='friends'?'No scores from you or your friends yet.':'No scores yet. Be the first on the board.');
  else rows=L.slice(0,5).map((r,i)=>`<li class="${i?'':tab==='all'?'gc':'top'}${r.me?' me':''}"><span>${r.me?'YOU':ini(r)}</span>${esc(PF(r.score,e.name))}</li>`).join('')}
 const tabs=[['all','All time'],['week','This week'],['friends','Friends']].map(([v,l])=>`<button role="tab" data-h="qhst" data-v="${v}" aria-selected="${v===tab}">${l}</button>`).join('');
 return `<div class="fbh"><b>HIGH SCORES</b><small>${esc(e.name)}</small></div><div class="fbt" role="tablist" aria-label="Which high scores">${tabs}</div><ol class="fbl">${rows}</ol><div class="fbm"><span>Your best: ${st.best?esc(PK(st.best,e.name)):'\u2014'}${st.rank?' \u00b7 '+ordN(st.rank):''}</span>${SITE?`<button class="fbfull mbl" data-h="mboard" data-k="${esc(st.mn)}">Full board \u203a</button>`:''}</div><button class="fhint fhb" data-h="qflip" aria-label="Back to ${esc(e.name)}">\u21bb Tap to flip back</button>`}
function qHsLoad(mn){if(!SITE)return;ui.qHs=ui.qHs||{};const c=ui.qHs[mn];if(c&&(c.busy||Date.now()-c.at<120e3))return;ui.qHs[mn]=Object.assign(c||{},{busy:1});
 fetch('/api/mboard?m='+encodeURIComponent(mn)+'&full=1&dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.qHs[mn]={at:Date.now(),j}}).catch(()=>{ui.qHs[mn]={at:Date.now()-105e3,err:1}})
  .finally(()=>document.querySelectorAll('.fly.flipped').forEach(f=>{if(f.dataset.mn===mn)flyBackFill(f)}))}
const flyEntry=f=>f&&f.dataset.fk?tnEntry(f.dataset.fk):null;
function flyBackFill(f){const e=flyEntry(f);if(e)f.querySelector('.fback').innerHTML=flyBackHtml(e)}
function flyFlip(f,on,kb){const e=flyEntry(f);if(!e)return;if(on==null)on=!f.classList.contains('flipped');
 if(on){document.querySelectorAll('.fly.flipped').forEach(x=>{if(x!==f)flyFlip(x,false)});flyBackFill(f);f.classList.add('flipped');ui.qFlip=e.key;qHsLoad(bName(e.def));if(kb)setTimeout(()=>{const b=f.querySelector('.fback [aria-selected=true]');if(b&&f.classList.contains('flipped'))b.focus({preventScroll:true})},60)}
 else{const had=kb&&f.contains(document.activeElement);f.classList.remove('flipped');if(ui.qFlip===e.key)ui.qFlip=null;if(had){const b=f.querySelector('.ffront .fbd');if(b)b.focus({preventScroll:true})}}}
function deckGo(f){const d=f.closest('.fdeck');if(!d)return;ui.deckAt=Date.now();d.scrollTo({left:f.offsetLeft-(d.clientWidth-f.offsetWidth)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
const dotsHtml=(n,on,id)=>`<div class="fdots${n>13?' many':''}" data-for="${id}" aria-hidden="true">${Array.from({length:n},(_,i)=>`<i${i===on?' class="on"':''}></i>`).join('')}</div>`;
// a deck keeps the card nearest the middle lit; landing on a card picks it (Quick Play) or shows it (Machines)
function initDecks(){document.querySelectorAll('.fdeck').forEach(d=>{if(d._init)return;d._init=1;const cards=()=>[...d.querySelectorAll('.fly')];
 const cur=d.querySelector('.fly.on');if(cur)d.scrollLeft=cur.offsetLeft-(d.clientWidth-cur.offsetWidth)/2;
 const pick=()=>{const r=d.getBoundingClientRect(),mid=r.left+r.width/2;let best=null,bd=1e9;for(const c of cards()){const cr=c.getBoundingClientRect(),x=Math.abs(cr.left+cr.width/2-mid);if(x<bd){bd=x;best=c}}
  if(!best||best.classList.contains('on'))return;cards().forEach(x=>{const on=x===best;x.classList.toggle('on',on);const bt=x.querySelector('.fbd');if(bt)bt.setAttribute('aria-pressed',String(on));if(!on&&x.classList.contains('flipped'))flyFlip(x,false)});
  const dots=document.querySelector(`.fdots[data-for="${d.dataset.deck}"]`);if(dots)[...dots.children].forEach((x,i)=>x.classList.toggle('on',i===+best.dataset.fi));
  if(d.dataset.deck==='q')qCentre(best);else if(d.dataset.deck==='m')mCentre(best)};
 let raf=0;d.addEventListener('scroll',()=>{ui.deckAt=Date.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(pick)},{passive:true})})}
// ---- Quick play: era chips, the deck (Random first, your wall, locked tour machines last), and the dock with bots and the coin
function qItems(){const era=ui.qEra||'all',f=e=>era==='all'||e.era===era;const wall=tnList().filter(e=>!mLocked(e.key)),keys=new Set(wall.map(e=>e.key));
 const locked=tourOk()?tnEntries().filter(e=>e.tour&&!keys.has(e.key)):[];
 return [{e:null}].concat(wall.filter(f).map(e=>({e})),locked.filter(f).map(e=>({e,lk:1})))}
function cQuickHtml(){const t=tnGet(),era=ui.qEra||'all';ui.cPickQ=true;ui.cPickLob=false;const items=qItems();
 const want=ui.qCur!=null?ui.qCur:(t.q||'');let on=items.findIndex(x=>(x.e?x.e.key:'')===want);if(on<0)on=0;
 const it=items[on];ui.qCur=it.e?it.e.key:'';ui.qLk=!!it.lk;if(!it.lk&&t.q!==(it.e?it.e.key:null)){t.q=it.e?it.e.key:null;tnSave()}
 const n=qDrawN();
 return `<div class="c-scr rays q-scr">${cTop('ctonight','Quick play')}
  <div class="q-chips" role="group" aria-label="Show machines by era">${[['all','All'],['em','EM'],['ss','SS'],['dmd','DMD'],['modern','Modern']].map(([v,l])=>`<button data-qera="${v}" aria-pressed="${v===era}">${l}</button>`).join('')}</div>
  <div class="fdeck" data-deck="q">${items.map((x,i)=>flyHtml(x.e,{i,on:i===on,lk:x.lk,n,flipped:i===on&&x.e&&!x.lk&&ui.qFlip===x.e.key})).join('')}</div>
  ${dotsHtml(items.length,on,'q')}
  <div class="q-dock" id="qdock">${qDockHtml()}</div></div>`}
function qDockHtml(){const t=tnGet(),lk=!!ui.qLk,e=t.q?tnEntry(t.q):null,c=lk?tnEntry(ui.qCur):null;
 const lc=c&&c.city?CITIES.find(x=>x.key===c.city):null,sub=lk?(lc?`Locked: win ${esc(lc.name)} on the City Tour`:'Locked: unlock it on the City Tour'):`${e?esc(e.name):'Random machine'} \u00b7 you vs ${t.bots} bot${t.bots>1?'s':''}`;
 const seats=[0,1,2].map(i=>{const on=i<t.bots,bn=NAMES[i+1]||'Bot',to=on&&i>0&&i===t.bots-1?i:i+1;
  const lab=on?(to<t.bots?`Remove ${bn} (play ${to} bot${to>1?'s':''})`:`${bn}, bot ${i+1}`):`Add a bot (play ${i+1} bots)`;
  return `<button class="${on?'on':''}" data-cbots="${to}" aria-label="${lab}">${on?'\u{1F916} '+esc(bn):'+ bot'}</button>`}).join('');
 return `<span class="c-coin" id="ccoin"></span><div class="q-vs">VS<div class="q-seats" role="group" aria-label="Bots">${seats}</div></div>
  <div class="q-go"><div class="q-cr">CREDITS<b>${crN(t)}</b></div><button class="c-coinbtn${coinIn(t)?' start':''}${coinIn(t)&&!lk?' pulse':''}" data-h="${coinIn(t)?'cgo':'ccoin'}" ${lk?'disabled':''} aria-label="${coinIn(t)?'Press start':'Insert coin'}: ${lk&&c?esc(c.name)+' is locked':sub}">${coinIn(t)?'PRESS START':'INSERT COIN'}<small>${sub}</small></button></div>`}
function qDockUpdate(){const d=$('qdock');if(d)d.innerHTML=qDockHtml()}
function qCentre(f){const k=f.dataset.fk||'',lk=f.classList.contains('lk');ui.qCur=k;ui.qLk=lk;if(!lk){const t=tnGet();t.q=k||null;tnSave()}qDockUpdate()}
// ---- Tonight: the Quick Play machine as a small flyer
function qCardHtml(e){
 if(!e)return `<button class="qmf rnd" data-h="cqpick" aria-label="Machine: random. Change the machine or bots"><span class="qma"><span class="fq" aria-hidden="true">?</span></span><span class="qmb"><span class="qme">Mystery</span><span class="qmt">Random machine</span><span class="qmd">A different machine from your wall every time.</span><span class="qmg"><span></span><span class="qmc">Change \u203a</span></span></span></button>`;
 const st=mStats(e);
 return `<button class="qmf" data-h="cqpick" style="--mc:${e.col}" aria-label="Machine: ${esc(e.name)}. Change the machine or bots"><span class="qma">${cabSvg(e)}</span><span class="qmb"><span class="qme">${esc((ERA_TAG[e.era]||'')+' \u00b7 '+e.year)}</span><span class="qmt">${esc(e.name)}</span><span class="qmd">${esc(e.blurb)}</span><span class="qmg">${st.gc?`<span>GC ${esc(st.gc.ini||'')} <b>${gcHtml(e,st.gc.s,{w:96,base:12,max:10,min:9})}</b></span>`:'<span></span>'}<span class="qmc">Change \u203a</span></span></span></button>`}
// ---- Machines: tiles with an art window; a tap opens the flyer as a pop-up you can swipe through
function cMachinesList(){const rk=e=>NEW_MACH.has(e.key)?2:e.ed?1:0,L=tnEntries().filter(e=>!/^o:/.test(e.key)).sort((a,b)=>rk(b)-rk(a)),era=ui.cEra||'all';return L.filter(e=>era==='all'||e.era===era)}
function cMachinesHtml(){const era=ui.cEra||'all',shown=cMachinesList(),free=new Set(freePlayList().map(e=>e.key));
 const sel=ui.cMach?shown.find(e=>e.key===ui.cMach):null;if(ui.cMach&&!sel)ui.cMach=null;
 const tile=e=>{const st=mStats(e);const badge=mLocked(e.key)?'<i class="mbg c-lock">\u{1F512} LOCKED</i>':NEW_MACH.has(e.key)?'<i class="mbg new">NEW</i>':e.tour&&!free.has(e.key)?'<i class="mbg">TOUR</i>':`<i class="mbg">${e.year}</i>`;
  return `<button class="c-mc" data-cmach="${esc(e.key)}" style="--mc:${e.col}"><span class="mw">${cabSvg(e)}${badge}</span>${st.rank&&st.rank<=5?`<i class="mrk" aria-label="You are ${ordN(st.rank)} on the board">\u2605 ${ordN(st.rank)}</i>`:''}<b>${esc(e.name)}</b>${st.gc?`<span class="mgc">GC <em>${gcHtml(e,st.gc.s,{w:74,base:11,max:9,min:8})}</em></span>`:'<span class="mgc none" aria-hidden="true">GC</span>'}</button>`};
 return `<div class="c-scr rays">${cTop('back','Machines')}
  ${cSeg([['all','All'],['em','EM'],['ss','SS'],['dmd','DMD'],['modern','Modern']],era,'data-cera')}
  <p class="c-onteal">Tap a machine to see it and play it.</p>
  <div class="c-grid">${shown.map(tile).join('')}</div>
  ${sel?`<div class="fpop" role="dialog" aria-modal="true" aria-label="${esc(sel.name)}"><button class="fx" data-h="cmclose" aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>
   <div class="fdeck" data-deck="m">${shown.map((e,i)=>flyHtml(e,{i,on:e===sel,pop:1,flipped:e===sel&&ui.qFlip===e.key})).join('')}</div>
   <div class="fact" id="fact">${mActHtml(sel)}</div><p class="fhint">Swipe for the next machine</p></div>`:''}</div>`}
function mActHtml(e){return (mLocked(e.key)?`<p class="c-lockmsg">\u{1F512} Unlock in the City Tour</p>`:`<button class="c-btn" data-h="cplaym" data-k="${esc(e.key)}">Play this machine</button>`)+(e.ed?`<button class="mbc" data-h="mboard" data-k="${esc(e.name)}">Classic board (before the rework)</button>`:'')}
function mCentre(f){const e=flyEntry(f);if(!e)return;ui.cMach=e.key;const a=$('fact');if(a)a.innerHTML=mActHtml(e);const p=f.closest('.fpop');if(p)p.setAttribute('aria-label',e.name)}
// re-draw the screen in place (boards arriving), keeping where you'd scrolled to
function cRefresh(){const H=$('home');if(H.hidden)return;clearTimeout(ui.crT);
 // not while a deck is moving: a re-draw would stop the swipe (or the slide to a tapped card) half way
 if(document.querySelector('.fdeck')&&Date.now()-(ui.deckAt||0)<800){ui.crT=setTimeout(()=>{if(['tonight','lobby','machines','cquick'].includes(ui.home))cRefresh()},800);return}
 const y=H.scrollTop;showHome(ui.home);H.scrollTop=y}

function cProfileHtml(){
 return `<div class="c-scr rays">${cTop('back','Profile')}
  ${SITE?`<div class="c-panel">${ACCT.signedIn?`<div class="c-acct"><b>${esc(ACCT.user.name)}</b><small>Signed in with Google \u00b7 ${ACCT.user.credits||0} credit${ACCT.user.credits===1?'':'s'}</small></div><div class="c-row"><button class="c-mini" data-h="acctini">${ACCT.user.initials?'Initials: '+esc(ACCT.user.initials):'Set initials'}</button><button class="c-mini" data-h="acctname">Change name</button><button class="c-mini" data-h="signout">Sign out</button></div>`:acctHtml()||'<p class="c-note">Sign-in is loading\u2026</p>'}</div>`:''}
  <div class="c-list">
   <button class="c-li" data-h="settings"><span><b>Settings</b><small>sound, chimes, speed, rules</small></span><span class="go">\u203a</span></button>
   <button class="c-li" data-h="stats"><span><b>Your stats</b><small>nights, wins, best scores</small></span><span class="go">\u203a</span></button>
   ${SITE?'<button class="c-li" data-h="leaders"><span><b>Weekly leaderboard</b><small>ranked league points this week</small></span><span class="go">\u203a</span></button>':''}
   <button class="c-li" data-h="rules"><span><b>How to play</b><small>rules and tips</small></span><span class="go">\u203a</span></button>
   <button class="c-li" data-h="tuttoggle"><span><b>Tutorial</b><small>${SET.tutDone?'off':'on: tips in your next game'}</small></span><span class="go">${SET.tutDone?'Off':'On'}</span></button>
   <button class="c-li" data-h="fbhome"><span><b>Send feedback</b><small>Sam reads every one</small></span><span class="go">\u203a</span></button>
   <button class="c-li" data-h="changes"><span><b>What\u2019s new</b><small>version ${APP_V}</small></span><span class="go">\u203a</span></button>
   <button class="c-li" data-h="editor"><span><b>Machine editor</b><small>${localStorage_has_cfg()?'custom machines on':'for testers'}</small></span><span class="go">\u203a</span></button>
  </div>${SITE&&ACCT.signedIn?pushHtml():''}${installHtml()}</div>`}

// ---- the ready-up lobby (server tables made from Tonight)
function cLobbyHtml(){const lob=NET.lobby||[],me=lob.find(p=>p.id===NET.myId),host=NET.lobOwner===NET.myId,keys=cLobKeys(),nm=keys.length;
 const humans=lob.length,maxB=4-humans;if(ui.netBots>maxB)ui.netBots=Math.max(0,maxB);
 const iReady=!!(me&&me.rd),out=lob.filter(p=>!p.rd),allIn=humans>0&&!out.length,enough=humans+(host?ui.netBots:NET.lobBots)>=2;
 const waitName=out.length?out.map(p=>p.id===NET.myId?'you':esc(p.nm)).join(', '):'';
 const nudged=NET.nudge===NET.myId&&!iReady,chgS=NET.chgUntil?Math.ceil((NET.chgUntil-Date.now())/1000):0,chg=chgS>0&&iReady;
 let ribbon='';
 if(!iReady)ribbon=`<div class="c-ribbon${nudged?' shake':''}">${nudged?'THEY\u2019RE WAITING ON YOU':out.length===1?'WAITING FOR YOU':'INSERT A COIN'}<small>${nudged||out.length===1?'Everyone else is in. ':''}Insert a coin when you\u2019re ready to play.</small></div>`;
 else if(chg)ribbon=`<div class="c-ribbon shake">LINEUP CHANGED \u00b7 ${chgS}<small>${host?'Giving everyone a moment to take their coin back.':'Check the machines. Press coin return now if you\u2019d rather not play.'}</small></div>`;
 else if(host)ribbon=allIn&&enough?'<div class="c-ribbon ok">EVERYONE\u2019S IN<small>Press start when you\u2019re ready.</small></div>':`<div class="c-ribbon calm">YOU\u2019RE IN<small>${!enough?'Waiting for friends to join, or add a bot.':'Waiting on '+waitName+'.'}</small></div>`;
 else ribbon=`<div class="c-ribbon ok">YOU\u2019RE IN<small>${allIn?'Waiting for '+esc(NET.hostName||'the host')+' to press start.':'Waiting on '+waitName+'.'}</small></div>`;
 let cb;
 if(!iReady)cb=cCoinbar({label:'INSERT COIN',h:'crdy',pulse:true,sub:host?'you coin in too':'one tap and you\u2019re in'});
 else if(chg)cb=host?cCoinbar({credits:1,label:'WAITING\u2026',h:'cnoop',quiet:true,dis:true,sub:'start in '+chgS+' s'}):cCoinbar({credits:1,label:'COIN RETURN',h:'cunrdy',pulse:true,sub:'not for you? back out'});
 else if(host)cb=allIn&&enough?cCoinbar({credits:1,label:'PRESS START',h:'netstart',start:true,pulse:true,sub:`${humans+ui.netBots} players`}):cCoinbar({credits:1,label:'WAITING\u2026',h:'cnoop',quiet:true,dis:true,sub:!enough?'need 2 players':'Waiting on '+waitName});
 else cb=cCoinbar({credits:1,label:'COIN RETURN',h:'cunrdy',quiet:true,sub:'tap to take your coin back'});
 // LN-209: one waiting screen for every game, in the Tonight look: machines and the coin together, then the seats
 const nb=host?ui.netBots:NET.lobBots,hn=esc(NET.hostName||'the host');
 const tiles=lob.map((p,i)=>`<div class="c-seat${p.rd?' coin':''}"><b><span class="c-pdot" style="background:${PCOL[i]}"></span>${esc(p.nm)}</b><small>${[p.id===NET.lobOwner?'host':'',p.id===NET.myId?'you':'',p.off?'reconnecting':''].filter(Boolean).join(' \u00b7 ')}</small>${p.rd?'<span class="c-cstat rdy"><i></i>READY</span>':p.id===NET.myId?'<span class="c-cstat you"><i></i>INSERT COIN</span>':'<span class="c-cstat wait"><i></i>NO COIN YET</span>'}</div>`)
  .concat(Array.from({length:nb},(_,i)=>`<div class="c-seat coin"><b><span class="c-pdot" style="background:${PCOL[humans+i]}"></span>${esc(NAMES[1+i])}</b><small>bot</small><span class="c-cstat rdy"><i></i>READY</span></div>`));
 while(tiles.length<4)tiles.push(`<div class="c-seat open"><b>Open</b><small>${host?'share the code or add a bot':'waiting for a friend'}</small></div>`);
 return `<div class="c-scr rays"><div class="c-top"><button class="c-back" data-h="netback">\u2039 ${host?(NET.slow?'Menu':'Close table'):'Leave'}</button><span class="c-kick">${NET.slow?'TAKE YOUR TIME \u00b7 '+NET.slow.hrs+'H':'LIVE'}${nb?' \u00b7 CASUAL':humans>=2?' \u00b7 RANKED':''}</span></div>
  <h1 class="c-ttl">${host?'Your table':hn+'\u2019s table'}</h1>
  ${ribbon}
  <div class="c-panel c-quick"><div class="c-ph"><b>MACHINES</b><small>${host?'you pick \u00b7 tap to change':'picked by '+hn}</small></div>${host?cSeg([[1,'1'],[3,'3'],[5,'5']],nm,'data-clnm'):''}${cSlots(keys,nm,{ro:!host})}${cb}</div>
  <div class="c-panel"><div class="c-ph"><b>SEATS</b><small>${humans+nb} of 4</small></div><div class="c-seats">${tiles.join('')}</div>
   ${host?`<div class="c-row"><span class="c-lbl">bots</span>${cSeg([0,1,2,3].map(n=>[n,String(n),n>maxB]),ui.netBots,'data-nb')}</div><p class="c-note">${ui.netBots?'Bots make this game casual (not ranked).':'Ranked with 2+ people and no bots.'} Changing machines or bots gives everyone a moment to take their coin back.</p>`:''}</div>
  <div class="c-panel"><div class="c-ph"><b>TABLE CODE</b><span class="c-code">${esc(NET.code)}</span></div><div class="c-row2"><button class="c-btn cream" data-h="netshare">Share a code</button>${SITE&&ACCT.signedIn&&SOC.friends.length?'<button class="c-btn cream" data-h="invitef">Invite friends</button>':''}</div></div>
  ${NET.status?`<p class="c-onteal">${esc(NET.status)}</p>`:''}${host&&NET.slow?'<p class="c-onteal"><button class="em-lnk light" data-h="lobclose">Close this lobby</button> (Menu keeps it open)</p>':''}</div>`}
// LN-204: the party between games. Everyone from the last game is here with their coin in; the host presses start and the same machines play again.
// Anyone can coin out to sit a game out (they watch it), and a watcher can coin in to take a free seat.
function cPartyHtml(){const lob=NET.lobby||[],me=lob.find(p=>p.id===NET.myId),host=!!me&&NET.lobOwner===NET.myId,keys=cLobKeys(),nm=keys.length||1;
 const seats=lob.filter(p=>p.rd).length,bots=Math.max(0,Math.min(NET.lobBots||0,4-seats)),full=seats>=4,iIn=!!(me&&me.rd),watcher=!me;
 const goS=NET.goUntil?Math.ceil((NET.goUntil-Date.now())/1000):0,going=goS>0,enough=seats+bots>=2,hn=esc(NET.hostName||'The host'),first=!(NET.pty&&NET.pty.n);
 const wl=NET.wl||[],here=lob.filter(p=>!p.off).length+wl.length,inv=host?(ui.ptyInv||[]).filter(x=>!lob.some(p=>p.id==='u'+x.id)):[];
 let ribbon;
 if(going)ribbon=`<div class="c-ribbon shake">${first?'GAME':'NEXT GAME'} STARTING \u00b7 ${goS}<small>${iIn?(host?'Everyone with a coin in plays.':'Press coin return now if you\u2019d rather sit this one out.'):full?'All four seats are taken, so you\u2019ll watch this one.':'Insert a coin now to play this one.'}</small></div>`;
 else if(!iIn&&full)ribbon=`<div class="c-ribbon calm">ALL FOUR SEATS ARE TAKEN<small>You\u2019ll watch the next game. A seat may open up after it.</small></div>`;
 else if(watcher)ribbon=`<div class="c-ribbon">TAKE A SEAT<small>Insert a coin to play the next game with everyone.</small></div>`;
 else if(!iIn)ribbon=first?`<div class="c-ribbon">PUT A COIN IN<small>Insert a coin to take your seat at ${hn}\u2019s table.</small></div>`:`<div class="c-ribbon">YOU\u2019RE SITTING OUT<small>Insert a coin to play the next game, or stay and watch it.</small></div>`;
 else if(host)ribbon=enough?`<div class="c-ribbon ok">${seats>1?'EVERYONE\u2019S HERE':'READY WHEN YOU ARE'}<small>${seats>1?'Everyone seated has a coin in.':'Friends who arrive later can sit in next game.'}</small></div>`:`<div class="c-ribbon calm">WAITING FOR FRIENDS<small>${inv.length?esc(inv[0].nm)+' is invited. Press start once they coin in.':'Fill a seat below to start.'}</small></div>`;
 else ribbon=`<div class="c-ribbon ok">YOU\u2019RE IN<small>Waiting for ${hn} to start${first?'':' the next game'}.</small></div>`;
 let cb;
 if(!iIn)cb=full?cCoinbar({label:'SEATS TAKEN',h:'cnoop',quiet:true,dis:true,sub:'you\u2019ll watch this one'}):cCoinbar({label:'INSERT COIN',h:watcher?'psit':'crdy',pulse:true,sub:watcher?'take a seat':first?'put a coin in to take your seat':'play the next game'});
 else if(host)cb=going?cCoinbar({credits:1,label:'STARTING\u2026',h:'cnoop',quiet:true,dis:true,sub:'in '+goS+' s'}):enough?cCoinbar({credits:1,label:'PRESS START',h:'netstart',start:true,pulse:true,sub:`everyone seated has a coin in \u00b7 ${seats+bots} players`}):cCoinbar({credits:1,label:'WAITING\u2026',h:'cnoop',quiet:true,dis:true,sub:'need 2 players'});
 else cb=cCoinbar({credits:1,label:'COIN RETURN',h:'cunrdy',pulse:going,quiet:!going,sub:'your coin stays in \u00b7 tap to sit out'});
 const nx={1:3,3:5}[nm],pv={5:3,3:1}[nm],locked=keys.filter(k=>k&&mLocked(k)).map(k=>tnEntry(k)).filter(Boolean);
 const mtxt=host?(first?'Tap a machine to change it.':'Same machines as last game. Tap one to change it.'):`${hn} picks the machines.${locked.length?` You can play ${locked.map(e=>esc(e.name)).join(' and ')} here even though ${locked.length>1?'they\u2019re':'it\u2019s'} still locked for you.`:''}`;
 const tiles=[];
 lob.forEach((p,i)=>tiles.push(`<div class="c-seat${p.rd?' coin':''}"><b><span class="c-pdot" style="background:${PCOL[i]}"></span>${esc(p.nm)}</b><small>${[p.id===NET.lobOwner?'host':'',p.id===NET.myId?'you':'',p.off?'reconnecting':'',p.rd?'coin in':'no coin'].filter(Boolean).join(' \u00b7 ')}</small></div>`));
 for(let i=0;i<bots;i++)tiles.push(host?`<button class="c-seat coin" data-cseat="pbot" aria-label="Take a bot out"><b><span class="c-pdot" style="background:${PCOL[lob.length+i]}"></span>${esc(NAMES[1+i])}</b><small>bot \u00b7 tap to take out</small></button>`:`<div class="c-seat coin"><b><span class="c-pdot" style="background:${PCOL[lob.length+i]}"></span>${esc(NAMES[1+i])}</b><small>bot</small></div>`);
 inv.slice(0,Math.max(0,4-tiles.length)).forEach(x=>tiles.push(`<div class="c-seat inv"><b>${esc(x.nm)}</b><small>invited</small></div>`));
 while(tiles.length<4)tiles.push(host?`<button class="c-seat open" data-cseat="open"><b>+ Bot or friend</b></button>`:`<div class="c-seat open"><b>Open</b><small>${hn} fills it</small></div>`);
 return `<div class="c-scr rays"><div class="c-top"><button class="c-back" data-h="pleave">\u2039 Leave party</button><span class="c-kick">${host?'YOUR PARTY':hn.toUpperCase()+'\u2019S PARTY'} \u00b7 ${here} HERE${bots?' \u00b7 CASUAL':seats>=2?' \u00b7 RANKED':''}</span></div>
  <h1 class="c-ttl">${host?'Tonight':hn+'\u2019s table'}</h1>
  ${ribbon}
  <div class="c-panel c-quick"><div class="c-ph"><b>MACHINES</b>${host?`<span class="c-mbtns">${pv?`<button class="c-mini" data-h="pnm" data-v="${pv}">\u2212 Machine</button>`:''}${nx?`<button class="c-mini" data-h="pnm" data-v="${nx}">+ Machine</button>`:''}</span>`:`<small>${hn} is picking</small>`}</div>
   ${cSlots(keys,nm,host?{}:{ro:true})}<p class="c-note">${mtxt}</p>${cb}</div>
  <div class="c-panel"><div class="c-ph"><b>SEATS</b><small>${seats+bots} of 4</small></div><div class="c-seats">${tiles.join('')}</div>
   ${host&&ui.seatOpen&&seats+bots<4?cSeatSheet({party:true,ps:0,inLob:lob.map(p=>p.id)}):''}
   ${host&&inv.length&&enough?`<p class="c-note">If you start first, ${inv.map(x=>esc(x.nm)).join(' and ')} can sit in next game.</p>`:''}
   ${wl.length?`<p class="c-note">Watching: ${wl.map(esc).join(', ')}</p>`:''}${(NET.ps||[]).length?`<p class="c-note">Playing solo: ${NET.ps.map(esc).join(', ')}</p>`:''}</div>
  ${pwCan()?`<p class="c-onteal">${soloBack()?'<button class="em-lnk light" data-h="soloback">Resume your solo night</button>':'<button class="em-lnk light" data-h="psolo">Play solo while you wait</button>'}</p>`:''}
  ${NET.status?`<p class="c-onteal">${esc(NET.status)}</p>`:''}</div>`}
// ---- LN-207: solo while you wait. A guest leaves Up next (or the end screen) to play a solo night against bots and stays in
// the party as "playing solo". A light second connection to the party room (this, not NET) hears when the next game starts,
// and the party bar offers Join or Skip this one. Join saves the solo night for Resume, on Tonight and the end screen.
const PW={ws:null,code:'',h:'',pr:null,skip:-1,t:0,tries:0,ping:0,goN:-1};
function pwCan(){return !!(SRV_URL&&ACCT.signedIn&&NET.srv&&NET.room&&NET.mode==='guest'&&!NET.spec&&NET.lobOwner&&NET.lobOwner!==NET.myId&&(NET.pok||NET.pty&&S.phase==='setup'))}
function pwGo(resume){if(!pwCan())return;const code=NET.code,h=NET.hostName||'A friend';const sk=NET.pty&&!NET.pok?NET.pty.n|0:-1;NET.room.cmd({t:'psolo'});store.set('ln_pwait',{code,h,ts:Date.now(),skip:sk});PW.skip=sk;PW.goN=sk;ui.modal=null;track('party_solo',{resume:resume?1:0});
 setTimeout(()=>{netLeave();setS({phase:'setup'});pwOpen();if(resume){soloResume(resume);return}const nb=Math.max(1,tnGet().bots|0);if(!startServerSolo(nb))newGame(['You'],nb)},250)}
function pwOpen(){const sv=store.get('ln_pwait',null);clearTimeout(PW.t);PW.t=0;
 if(!sv||!sv.code||Date.now()-sv.ts>6*3600e3||!SRV_URL){if(sv)store.set('ln_pwait',null);return}
 if(PW.ws&&PW.ws.readyState<=1&&PW.code===sv.code)return;if(PW.code!==sv.code){PW.skip=PW.goN=sv.skip??-1}PW.code=sv.code;PW.h=sv.h||'A friend';
 let ws;try{ws=PW.ws=new WebSocket(SRV_URL.replace(/^http/,'ws')+'/room/'+encodeURIComponent(sv.code))}catch(e){return}
 ws.onopen=()=>{if(PW.ws!==ws)return;PW.tries=0;ws.send(JSON.stringify({t:'pr',p:{ln:1,r:'g',spec:1,psolo:1,nm:NET.myName||(ACCT.user&&ACCT.user.name)||''}}));clearInterval(PW.ping);PW.ping=setInterval(()=>{try{ws.send('{"t":"ping"}')}catch(e){}},20000)};
 ws.onmessage=e=>{if(PW.ws!==ws)return;let m;try{m=JSON.parse(e.data)}catch(_){return}
  if(m.t==='err'||m.t==='closed'){pwEnd(true);return}
  if(m.t!=='host'||!m.p)return;const p=m.p;PW.pr=p;
  if(!p.pty&&!p.pok&&!p.pg&&!p.st){pwEnd(true);return} // the party is over
  if(p.pty&&PW.goN!==p.pty.n){PW.goN=p.pty.n;if(PW.skip!==p.pty.n&&!pwHere()){toast(`${PW.h}\u2019s party is starting a game.`);try{navigator.vibrate&&navigator.vibrate(150)}catch(_){}}}
  pwRender()};
 ws.onclose=ev=>{clearInterval(PW.ping);if(PW.ws!==ws)return;PW.ws=null;if(ev&&ev.code===4005){pwEnd(true);return}if(!store.get('ln_pwait',null))return;PW.t=setTimeout(pwOpen,Math.min(30000,1000*2**PW.tries++))}}
function pwEnd(said){const had=!!store.get('ln_pwait',null);store.set('ln_pwait',null);const w=PW.ws;PW.ws=null;PW.pr=null;clearTimeout(PW.t);PW.t=0;clearInterval(PW.ping);if(w){w.onclose=null;try{w.close(1000)}catch(e){}}if(said&&had)toast(`${PW.h}\u2019s party has ended.`);pwRender()}
const pwHere=()=>!!(NET.mode&&NET.code===PW.code);
function pwState(){const p=PW.pr;if(!p||pwHere())return null;if(p.pty)return PW.skip===p.pty.n?'skip':'go';return p.pok?'pick':'play'}
function pwRender(){let b=$('pwBar');const st=pwState();
 if(!b&&st){b=document.createElement('div');b.id='pwBar';b.className='pwbar';b.onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.pw==='join')pwJoin();else if(t.dataset.pw==='skip'){PW.skip=PW.pr&&PW.pr.pty?PW.pr.pty.n:-1;pwRender()}};document.body.appendChild(b)}
 if(!b)return;b.hidden=!st;if(!st)return;const h=esc(PW.h);
 b.classList.toggle('go',st==='go');
 b.innerHTML=st==='go'?`<span><b>${h}\u2019s party</b> is starting a game</span><button data-pw="join">Join</button><button class="alt" data-pw="skip">Skip this one</button>`:st==='skip'?`<span><b>${h}\u2019s party</b> \u00b7 you\u2019re sitting this one out</span><button class="alt" data-pw="join">Join</button>`:st==='pick'?`<span><b>${h}\u2019s party</b> \u00b7 picking the next game</span>`:`<span><b>${h}\u2019s party</b> \u00b7 playing a game</span>`}
function pwJoin(){const code=PW.code;if(!code)return;soloStash();pwEnd(false);if(NET.mode)netLeave(true);clearTimeout(timer);ui.modal=null;setS({phase:'setup'});NET.autoRdy=true;track('party_solo_join');joinTable(code)}
// the solo night they leave for the party: saved for Resume (a server table keeps going while they're away; a phone game is saved here)
function soloStash(){const g=hbGame();if(!g.m)return;
 if(NET.mode&&NET.soloSet&&NET.code)store.set('ln_soloback',{code:NET.code,m:g.m,ball:g.ball,mi:g.mi,nm:g.nm,ts:Date.now()});
 else if(!NET.mode&&(S.phase==='play'||S.phase==='between')){store.set('ln_save',S);store.set('ln_soloback',{local:1,m:g.m,ball:g.ball,mi:g.mi,nm:g.nm,ts:Date.now()})}}
function soloBack(){const r=store.get('ln_soloback',null);if(!r)return null;if(Date.now()-r.ts>6*3600e3||r.local&&!(store.get('ln_save',null)||{}).players){store.set('ln_soloback',null);return null}return r}
function soloBackCard(){const r=soloBack();if(!r)return '';return `<button class="c-card ink" data-h="soloback"><span><b>Resume your solo night</b><small>${esc(r.m)}${r.nm>1?` (${(r.mi|0)+1} of ${r.nm})`:''} \u00b7 ball ${r.ball||1}</small></span><span class="go">\u203a</span></button><button class="em-link" data-h="solobackx">Discard it</button>`}
function soloBackGo(){const r=soloBack();if(!r)return;if(pwCan()){pwGo(r);return}if(NET.mode)netLeave();soloResume(r)}
function soloResume(r){store.set('ln_soloback',null);
 if(r.local){const sv=store.get('ln_save',null);if(sv&&sv.players){setS(sv);S.passTo=S.passTo??null;$('home').hidden=true;render();if(S.phase==='play'&&cur().bot)schedule(botStep,600)}return}
 store.set('ln_guest',{code:r.code,ts:Date.now(),solo:true});NET.myName=NET.myName||(ACCT.user&&ACCT.user.name)||'You';NET.tutL=false;NET.tipsL=false;NET.tutSeenL={};NET.introShown=true;NET.code=r.code;netConnect(r.code,false,false,{solo:true})}
setInterval(()=>{if(!PW.ws&&!PW.t&&store.get('ln_pwait',null))pwOpen();else if(PW.pr)pwRender()},4000);
function cGoTick(){clearTimeout(ui.goT);if(!NET.goUntil)return;if(S.phase==='setup'&&ui.home==='lobby'&&!$('home').hidden)homeKeep(()=>showHome('lobby'));if(NET.goUntil-Date.now()>0)ui.goT=setTimeout(cGoTick,1000-((NET.goUntil-Date.now())%1000)+20)}
// the game started without this phone's coin: it watches the game from here
function partyUnseated(m){NET.spec=true;NET.sid=m.id||null;NET.watchNm=NET.hostName||'';NET.asking=false;NET.wAsk=false;toast('You\u2019re sitting this one out and watching. You can take a seat after it.')}
// the nudge: a buzz and a flashing tab title when the table has been waiting on you a while
function cChgTick(){clearTimeout(ui.chgT);if(!NET.chgUntil)return;const left=NET.chgUntil-Date.now();if(S.phase==='setup'&&ui.home==='lobby')showHome('lobby');if(left>0)ui.chgT=setTimeout(cChgTick,(left%1000||1000)+20);else{NET.chgUntil=0;if(S.phase==='setup'&&ui.home==='lobby')showHome('lobby')}}
function cNudgeWatch(){const me=(NET.lobby||[]).find(p=>p.id===NET.myId);const on=NET.rdy&&NET.nudge===NET.myId&&me&&!me.rd&&S.phase==='setup';
 if(on&&ui.cNudged!==NET.nudge+'|'+NET.popN){ui.cNudged=NET.nudge+'|'+NET.popN;buzz([200,100,200]);snd('warn');
  clearInterval(ui.cTitleT);const t0=document.title;let k=0;ui.cTitle0=t0;ui.cTitleT=setInterval(()=>{document.title=(k++%2)?t0:'\u{1FA99} Your coin!';if(k>40){clearInterval(ui.cTitleT);document.title=t0}},900)}
 if(!on&&ui.cTitleT){clearInterval(ui.cTitleT);ui.cTitleT=0;if(ui.cTitle0)document.title=ui.cTitle0}}
// every online table hears whether this page is showing (v0.57): ready-up nudges, and a bot never takes the turn of a phone that shows the game
document.addEventListener('visibilitychange',()=>{try{if(NET.srv&&NET.room)NET.room.cmd({t:'vis',h:document.visibilityState==='hidden'?1:0})}catch(e){}
 // back from another app: the table is drawn as it stands; what happened meanwhile (or was already seen) doesn't animate again
 if(document.visibilityState==='visible'&&NET.mode==='guest'&&S.phase==='play'){ui.quiet=1;S.fx=null;render()}});

// start a local night from the Tonight card: you, anyone on this phone and the bots, on 1, 3 or 5 machines
function tonightStart(){const t=tnGet();t.slots=t.slots.map(k=>k&&mLocked(k)?null:k);if(t.q&&mLocked(t.q))t.q=null;
 const N=t.n,SL=N===1?[t.q]:t.slots;
 let humans=[t.ps.length?(ACCT.signedIn&&ACCT.user&&ACCT.user.name||'Player 1'):'You'].concat(t.ps.map((n,i)=>n.trim().slice(0,14)||'Player '+(i+2)));const bots=t.bots;
 if(humans.length+bots<1)return;
 const picked=SL.slice(0,N).some(Boolean);
 if(!SET.tutDone&&humans.length===1&&!picked){newGame(humans,bots);return}
 const defs=ALL_DEFS(),pool=freePlayList(),idx=k=>defs.findIndex(d=>(d.deck?d.key:'o:'+d.name)===k);
 // random slots are filled when the coin drops: never a repeat, original four plus unlocked tour machines
 const chosen=[];const rest=shuffle(pool.map(e=>idx(e.key)).filter(i=>i>=0&&!SL.slice(0,N).map(idx).includes(i)));
 for(let i=0;i<N;i++){const k=SL[i];const j=k?idx(k):-1;chosen.push(j>=0?j:(rest.shift()??-1))}
 const ms=chosen.filter(i=>i>=0);track('tonight',{n:N,who:t.ps.length?'pass':'bots',pick:SL.slice(0,N).filter(Boolean).join(',').slice(0,120)});
 clearTimeout(timer);const all=humans.map(n=>({name:n,bot:false})).concat(NAMES.slice(1,1+bots).map(n=>({name:n,bot:true})));
 if(!t.coin)spcBankUse();t.coin=0;
 const local=()=>{createGame(all.map((x,i)=>({name:x.name,bot:x.bot,color:PCOL[i]})),{bank:SET.bank,anyTime:SET.anyTime,modeBonus:SET.modeBonus,keepBonus:!!SET.keepBonus,mdefs:defs,machines:ms,nm:ms.length});
  S.tut=!SET.tutDone&&humans.length===1;S.tips=S.tut;S.tutSeen={};ui.modal=null;ui.recSeen=0;$('home').hidden=true;if(S.tut){ui.intro=0;ui.modal='intro'}render();if(S.phase==='play'&&cur().bot)schedule(botStep,600)};
 // LN-142: one person plays on the game server; pass & play stays on this phone
 if(humans.length===1&&ms.length&&startServerSolo(bots,{ms:ms.map(i=>defKey(defs[i])),o:tableOpts()},local))return;
 local()}
// LN-209: inviting the first friend (or sharing a code) opens Tonight as your party on the game server: your machines, your
// bots and your coin; friends coin in when they arrive. then() runs once the table is open (send the invite, share the code).
function tonightParty(then){const t=tnGet();if(!(SITE&&SRV_URL))return;
 if(t.ps.length){toast('Friends online can\u2019t join a night with someone on this phone yet');return}
 if(NET.mode){if(NET.srv&&NET.rdy&&S.phase==='setup'){then&&then()}else toast('Finish the game you\u2019re in first');return}
 const el=$('netName');const nm=cleanName(ACCT.signedIn&&ACCT.user&&ACCT.user.name||(el?el.value:'')||NET.myName||store.get('ln_name',''));if(!nm){toast('Enter your name first');el&&el.focus();return}
 NET.myName=nm;store.set('ln_name',nm);NET.tutL=!SET.tutDone;NET.tipsL=NET.tutL;NET.tutSeenL={};NET.introShown=false;
 const ks=(t.n===1?[t.q]:Array.from({length:t.n},(_,i)=>t.slots[i]||null)).map(k=>k&&!mLocked(k)?k:null);
 NET.ptyWant={ks,bots:t.bots,o:tableOpts(),dev:devId()};ui.seatOpen=0;ui.ptyInv=[];t.coin=0;track('party_open',{n:ks.length,bots:t.bots});
 netConnect(genCode(),true).then(ok=>{NET.ptyWant=null;if(ok&&then)then()})}
function ptyInvite(id,nm){acctPost('/api/invite',{to:id,room:NET.code}).then(j=>{if(j.error){toast(j.error);return}toast('Invite sent to '+nm);if(!(ui.ptyInv||[]).some(x=>x.id===id))(ui.ptyInv=ui.ptyInv||[]).push({id,nm});if(ui.home==='lobby'&&!$('home').hidden)showHome('lobby')})}
// the party's lineup as the host changes it (LN-203): any machine the host has, 1, 3 or 5 of them, and 0 to 3 bots
function ptyLineup(ks,bots){if(!(NET.room&&NET.pty))return;NET.room.cmd({t:'plu',ks,bots});NET.pty.plu={ks,nm:ks.length};NET.lobBots=bots;showHome('lobby')}
function tonightOnline(){const t=tnGet();const el=$('netName');const nm=cleanName(ACCT.signedIn&&ACCT.user&&ACCT.user.name||(el?el.value:NET.myName));if(!nm){toast('Enter your name first');el&&el.focus();return}
 NET.myName=nm;store.set('ln_name',nm);NET.tutL=!SET.tutDone;NET.tipsL=NET.tutL;NET.tutSeenL={};NET.introShown=false;
 if(t.who==='quick'){fetch('/api/tables').then(r=>r.json()).then(j=>{const x=(j.tables||[]).filter(x=>x.humans+x.bots<4).sort((x,y)=>x.bots-y.bots||y.humans-x.humans)[0];if(x)joinTable(x.code);else joinTable(genCode(),{host:true,pub:true})}).catch(()=>toast('Can\u2019t reach the game server'));return}
 if(ui.slowHrs){if(!ACCT.signedIn){toast('Sign in to host a take-your-time game');return}NET.slowWant=ui.slowHrs;if(PUSH.ok&&!PUSH.on)pushEnable()}
 ui.netNm=t.n;ui.netMs=Array.from({length:t.n},(_,i)=>onIdx(t.slots[i]));ui.netBots=0;NET.rdyWant=1;
 netConnect(genCode(),true).then(ok=>{NET.rdyWant=0;if(ok)setTimeout(cLineup,300)})}

// the new menus' taps; returns true when handled
function cClick(e,b){
 const cn=e.target.closest('[data-cn]');if(cn){const t=tnGet(),was=t.n;t.n=+cn.dataset.cn;if(was===1&&t.n>1&&t.q&&!t.slots.includes(t.q)){while(t.slots.length<t.n)t.slots.push(null);if(!t.slots[0])t.slots[0]=t.q}if(t.n===1&&was>1&&t.slots[0])t.q=t.slots[0];t.coin=0;tnSave();showHome(ui.home==='cpeople'?'cpeople':'tonight');return true}
 // LN-209: the seats. Tonight: take someone out, or open Fill a seat. The party (host): take a bot out, or open Fill a seat
 const cst=e.target.closest('[data-cseat]');if(cst){const k=cst.dataset.cseat,t=tnGet();
  if(k==='open'){ui.seatOpen=ui.seatOpen?0:1;showHome(ui.home);return true}
  if(k==='pbot'){ptyLineup(cLobKeys(),Math.max(0,(NET.lobBots|0)-1));return true}
  if(k==='ps')t.ps.splice(+cst.dataset.i,1);else if(k==='bot')t.bots=Math.max(0,t.bots-1);t.coin=0;tnSave();showHome('tonight');return true}
 const cbt=e.target.closest('[data-cbots]');if(cbt){const t=tnGet();t.bots=+cbt.dataset.cbots;tnSave();if(ui.home==='cquick'){qDockUpdate();return true}t.coin=0;showHome(ui.home==='cpick'?'cpick':'tonight');return true}
 const qe=e.target.closest('[data-qera]');if(qe){ui.qEra=qe.dataset.qera;ui.qFlip=null;showHome('cquick');return true}
 // a card off to the side: bring it to the middle (that picks it); the flip and board buttons do their own thing
 const fc=e.target.closest('.fdeck .fly');if(fc&&!fc.classList.contains('on')&&!e.target.closest('[data-h=qflip],[data-h=mboard]')){deckGo(fc);return true}
 // v0.63 (LN-125, Sam): a tap anywhere on the centred card flips it to its high scores and back; locked cards and Random don't flip
 if(fc&&!fc.classList.contains('lk')&&!fc.classList.contains('rnd')&&!e.target.closest('[data-h=qhst],[data-h=mboard]')){flyFlip(fc,null,e.detail===0);return true}
 if(ui.home==='machines'&&ui.cMach&&e.target.classList&&e.target.classList.contains('fpop')){ui.cMach=null;ui.qFlip=null;cRefresh();return true}
 const cs=e.target.closest('[data-cslow]');if(cs){ui.slowHrs=+cs.dataset.cslow;showHome('cpeople');return true}
 const ce=e.target.closest('[data-cera]');if(ce){ui.cEra=ce.dataset.cera;showHome('machines');return true}
 const cm=e.target.closest('[data-cmach]');if(cm){ui.cMach=cm.dataset.cmach;ui.qFlip=null;cRefresh();const x=document.querySelector('.fpop .fx');if(x&&e.detail===0)x.focus({preventScroll:true});return true}
 const cl=e.target.closest('[data-clnm]');if(cl){ui.netNm=+cl.dataset.clnm;ui.netMs=(ui.netMs||[]).slice(0,ui.netNm);cLineup();showHome('lobby');return true}
 const sl=e.target.closest('[data-cslot]');if(sl){if(sl.dataset.ro){const k=cLobKeys()[+sl.dataset.cslot];if(k)openBoard(tnEntry(k).name);return true}if(ui.home!=='cpick')ui.cPickFrom=ui.home;ui.cSlot=+sl.dataset.cslot;ui.cPickLob=ui.home==='lobby'||(ui.home==='cpick'&&ui.cPickLob);ui.cPickQ=!ui.cPickLob&&(!!sl.dataset.cq||(ui.home==='cpick'&&!!ui.cPickQ));ui.cPickInit=null;showHome('cpick');return true}
 if(!b)return false;const a=b.dataset.h;
 if(a==='ccoin'&&ui.home==='cquick'){if(ui.qLk)return true;tnGet().coin=1;qDockUpdate();cCoinFx();return true}
 if(a==='cgo'&&ui.home==='cquick'&&ui.qLk)return true;
 if(a==='qsel'){const f=b.closest('.fly');if(f&&!f.classList.contains('on'))deckGo(f);return true}
 if(a==='qflip'){const f=b.closest('.fly');if(f){if(!f.classList.contains('on'))deckGo(f);flyFlip(f,null,e.detail===0)}return true}
 if(a==='qhst'){ui.qHsTab=b.dataset.v;const f=b.closest('.fly');if(f){flyBackFill(f);const n=f.querySelector(`.fback [data-v="${b.dataset.v}"]`);if(n)n.focus({preventScroll:true})}return true}
 if(a==='cmclose'){const k=ui.cMach;ui.cMach=null;ui.qFlip=null;cRefresh();const t=k&&document.querySelector(`[data-cmach="${CSS.escape(k)}"]`);if(t)t.focus({preventScroll:true});return true}
 if(a==='ccoin'){const t=tnGet();t.coin=1;cCoinFx();showHome('tonight');return true}
 if(a==='psolo'){pwGo();return true}
 if(a==='soloback'){soloBackGo();return true}
 if(a==='solobackx'){store.set('ln_soloback',null);showHome(ui.home);return true}
 if(a==='cgo'){if(ui.home==='cpeople'){cCoinFx();tonightOnline()}else{cStartFx();tonightStart()}return true}
 if(a==='seatx'){ui.seatOpen=0;showHome(ui.home);return true}
 if(a==='seatbot'){ui.seatOpen=0;if(ui.home==='lobby'){ptyLineup(cLobKeys(),Math.min(3,(NET.lobBots|0)+1));return true}const t=tnGet();t.bots=Math.min(3-t.ps.length,t.bots+1);t.coin=0;tnSave();showHome('tonight');return true}
 if(a==='seatpass'){const t=tnGet(),el=$('seatPn'),nm=cleanName(el?el.value:'')||'Player '+(t.ps.length+2);if(t.ps.length+t.bots>=3)return true;t.ps.push(nm.slice(0,14));ui.seatOpen=0;t.coin=0;tnSave();showHome('tonight');return true}
 if(a==='seatinv'){const id=+b.dataset.u,nm=b.dataset.nm||'your friend';ui.seatOpen=0;if(ui.home==='lobby'){ptyInvite(id,nm);showHome('lobby')}else tonightParty(()=>ptyInvite(id,nm));return true}
 if(a==='seatcode'){ui.seatOpen=0;if(ui.home==='lobby'){netShare();showHome('lobby')}else tonightParty(()=>netShare());return true}
 if(a==='pnm'){const n=+b.dataset.v,ks=cLobKeys();if(![1,3,5].includes(n))return true;while(ks.length<n)ks.push(null);ptyLineup(ks.slice(0,n),NET.lobBots|0);return true}
 if(a==='cstrangers'){const t=tnGet();t.who='quick';tnSave();ui.cPickQ=false;showHome('cpeople');$('home').scrollTop=0;return true}
 if(a==='cmore'){const t=tnGet();t.who='online';tnSave();ui.cPickQ=false;showHome('cpeople');$('home').scrollTop=0;return true}
 if(a==='crdy'){if(NET.room){NET.room.cmd({t:'ready',on:1});const me=(NET.lobby||[]).find(p=>p.id===NET.myId);if(me)me.rd=1;ui.cWasReady=1}cCoinFx();showHome('lobby');return true}
 if(a==='cunrdy'){if(NET.room){NET.room.cmd({t:'ready',on:0});const me=(NET.lobby||[]).find(p=>p.id===NET.myId);if(me)me.rd=0;ui.cWasReady=0}showHome('lobby');return true}
 if(a==='psit'){if(NET.room)NET.room.cmd({t:'sit'});cCoinFx();return true} // LN-204: a watcher coins in for the next game
 if(a==='pleave'){if(NET.room&&!NET.spec)NET.room.cmd({t:'leave'});netLeave();ui.ptyInv=[];ui.seatOpen=0;showHome('tonight');return true}
 if(a==='cnoop')return true;
 if(a==='cpickput'){cPut(b.dataset.k);return true}
 if(a==='crandom'){const list=tnList(),used=(ui.cPickLob?cLobKeys():ui.cPickQ?[]:tnGet().slots).filter((x,j)=>x&&j!==(ui.cSlot|0));const pool=list.filter(e=>!used.includes(e.key));const pick=pool[Math.floor(Math.random()*pool.length)];if(pick){const w=document.querySelector('.barwall[data-wall="cpick"] .bwrow');if(w)w.classList.add('spin');setTimeout(()=>cPut(pick.key),w?650:0)}return true}
 if(a==='cleave'){cPut(null);return true}
 if(a==='ptyback'){showHome('lobby');return true}
 if(a==='cprofile'){showHome('profile');return true}
 if(a==='cjoin'){ui.pubT=null;showHome('join');loadTables();return true}
 if(a==='cmachines'){showHome('machines');return true}
 if(a==='cplaym'){if(mLocked(b.dataset.k)){toast('Unlock this machine in the City Tour');return true}const t=tnGet();t.q=b.dataset.k;t.coin=0;tnSave();showHome('tonight');return true}
 if(a==='cqpick'){ui.cSlot=0;ui.cPickQ=true;ui.cPickLob=false;ui.qCur=null;ui.qFlip=null;showHome('cquick');$('home').scrollTop=0;return true}
 if(a==='cpeople'){showHome('cpeople');return true}
 if(a==='ctonight'){tnGet().coin=0;showHome('tonight');return true}
 return false}
// old screen names (links, saved state, older code paths) map onto the current screens
const C_MAP={play:'tonight',bots:'tonight',pass:'tonight',pickm:'tonight',online:'join',testbench:'main',tourbench:'machines'};

function localStorage_has_cfg(){try{return !!localStorage.getItem('ln_cfg')}catch(e){return false}}
function showHome(v){queueMicrotask(histSync);queueMicrotask(hbSoon);if(C_MAP[v])v=C_MAP[v];if(!tourOk()&&/^(tour|tourcity|tourbench)$/.test(v||'')){toast('City Tour is coming soon.');v='main'}document.body.dataset.era='';if(((v||'main')==='join'||(v||'main')==='main')&&(v||'main')!==ui.home)setTimeout(loadSlow,0);if((v||'main')!==ui.lastScr){ui.lastScr=v||'main';if(ui.lastScr!=='main')track('screen',{s:ui.lastScr})}{const rc=$('recapc');if(rc)rc.hidden=true}ui.home=v||'main';homeRender();$('home').hidden=false;showModal();initWalls();initDecks()}
// While the opening plays in the home banner, a re-render (account, friends, live tables arriving) must not
// replace the banner: that dropped the playfield for a few frames and flashed the bare teal banner (Sam, Dec 24).
// Keep the live banner, swap everything around it, and re-render once when the opening is done.
function homeRender(){const H=$('home'),oh=H.querySelector('.c-home>.c-hero'),B=document.body;
 if(oh&&oh.querySelector('.ck-box')&&(B.classList.contains('c-intro')||B.classList.contains('c-in'))){const t=document.createElement('div');t.innerHTML=homeHtml();const nh=t.querySelector('.c-home>.c-hero'),op=oh.parentNode;
  if(nh){const np=nh.parentNode,kids=[...np.childNodes],i=kids.indexOf(nh);[...op.childNodes].forEach(n=>{if(n!==oh)n.remove()});kids.slice(0,i).forEach(n=>op.insertBefore(n,oh));kids.slice(i+1).forEach(n=>op.appendChild(n));op.className=np.className;ui.heroStale=true;return}}
 H.innerHTML=homeHtml()}
document.addEventListener('em-intro-done',()=>{if(ui.heroStale){ui.heroStale=false;if(S.phase==='setup'&&!$('home').hidden)showHome(ui.home)}});

// ---- coach (guided first ball)
const TUT={
 objs:['#objs','Objectives',()=>'Each one needs the shots shown. Have them all? It glows: tap it to score'+(S.anyTime?', even mid-flip.':'.')],
 lane:['#lanewrap','Your inlane','Flipped cards land here and add to your bonus.'],
 flip:['#flipBtn','Flip or stop?','Flip for more bonus. A red ! adds a warning. 3 warnings tilts and loses your bonus.'],
 drain:['#mainBtn',()=>S.anyTime?'End ball':'Stop flipping',()=>S.anyTime?'Done pushing your luck? End ball banks your bonus.':'Happy with your bonus? Stop flipping, then play objectives.'],
 play:['#objs','Score it','Tap a glowing objective to play its cards.'],
 end:['#mainBtn','End ball','Banks your bonus. Your hand stays for next ball.'],
 tilt:['#mainBtn','Tilt!','The ball is over: inlane and bonus are lost. Your hand cards are safe for next ball.'],
 first:['#lane','Flip your first card','Tap anywhere in your lane to flip. Every ball needs at least one flip, and the first can never tilt you.'],
 refill:['#drawer','The Market','Top up to 6. Market: you choose. Deck: a surprise.',null,()=>S.row.some(c=>COST2[c])?' Nudge and Lazarus cost 2 from the Lineup.':''],
 warn:['#wm','Warning','Each red ! card adds one. A 3rd warning tilts your ball.'],
 dsave:['#dsave','Death Save','Next warning tilts. Once per machine, this can cancel a tilt. You choose when.'],
 heal:['#hand .suggest','Remove warnings','Tap a green-arrow card. Return Lane \u22121, Lazarus \u22122.'],
 wild:['#objs .wdstar','\u2605 Wild','Each \u2605 shot is filled by one of your Nudges. You can use several on one objective.','.tile'],
 bank:['#objs .bkstar','3\u00d7 Bank shot','Three of the same shot count as one wild.','.tile'],
 mb:['#objs .tile.chain .chm.cur','Multiball!','Warnings are reset. Jackpots are open until this ball ends.']};
const SOFT={refill:1,warn:1,dsave:1,heal:1,wild:1,bank:1,mb:1};
const GLOW={first:['#flipBtn','Tap to flip'],flip:['#flipBtn','Flip again for more bonus'],play:['#objs .tile.ready','Tap to score!'],end:['#mainBtn','End ball to bank your points'],refill:['#drawer','Tap a card to draw']};
const NOTE={warn:'<b>Warning!</b> Red ! cards add warnings. 3 warnings tilts your ball and loses your bonus.',dsave:'<b>One more ! tilts you.</b> Your skull Death Save can rescue you once per machine.',
 heal:'<b>Return Lane and Lazarus</b> remove warnings: tap the card with the green arrow.',wild:'<b>Nudge is wild:</b> it counts as any one shot.',bank:'<b>Bank shot!</b> Three of the same card count as any one shot.',
 mb:'<b>Multiball!</b> 3 free cards, warnings reset, and jackpots are open this ball.',tilt:'<b>Tilt!</b> That ball is over and its bonus is lost. Your hand is safe for next ball.'};
function coachKey(){
 if(!myTurnNow()||ui.modal||S.lzAsk||!S.tutSeen)return null;
 const seen=k=>S.tutSeen[S.cur+k],p=cur();
 if(S.tut&&!(S.tutP&&S.tutP[S.cur])){
  if(S.takes>0)return seen('refill')?null:'refill';if(S.tiltWait)return null;
  const scored=S.ballRec&&S.ballRec.obj&&S.ballRec.obj.length;
  if(!S.drained&&readyObjs(p).length&&!scored)return 'play';
  if(S.flips===0)return 'first';
  if(!S.drained&&(S.flips>=3||S.warn>=1))return 'end';
  if(!S.drained)return 'flip';
  return mach().obj.some(o=>avail(p,o)&&alloc(p,o).ok)?'play':'end'}
 if(S.takes>0&&!seen('refill')&&S.tutGame)return 'refill';
 return null}
function noteKey(){if(!S.tips||!S.tutSeen||!myTurnNow()||ui.modal)return null;const p=cur(),seen=k=>S.tutSeen[S.cur+k];const c=[];
 if(S.tiltWait)c.push('tilt');if(!S.takes){if(p.mbLeft>0)c.push('mb');if(S.warn>=1)c.push('warn');if(S.warn>=2&&!p.dsUsed)c.push('dsave');
  if(S.warn>0&&(p.hand.includes('RL')||p.hand.includes('LZ')))c.push('heal');if(document.querySelector('#objs .wdstar'))c.push('wild');if(document.querySelector('#objs .bkstar'))c.push('bank')}
 return c.find(k=>!seen(k))||null}
function showNote(k){S.tutSeen[S.cur+k]=1;const ts=$('toasts');if(!ts)return;noteTop(true);const el=document.createElement('div');el.className='toast tnote';el.innerHTML=NOTE[k];ts.appendChild(el);while(ts.children.length>2)ts.firstChild.remove();setTimeout(()=>el.remove(),5200)}
function renderCoach(){
 {const nk=noteKey();if(nk)setTimeout(()=>{if(noteKey()===nk)showNote(nk)},900)}
 const k=coachKey(),c=$('coach');if(!k){c.hidden=true;if(ui.coachK==='refill')S.tutSeen[S.cur+'refill']=1;ui.coachK=null;return}
 // wait until the big effects (banners, bank shot, tilt, bonus count) have finished, then a short beat
 const busyFx=!!document.querySelector('#fx .hero,#fx .dmdwarn,#fx .erafx,#fx .bankfx,#fx .stamp,#fx .redflash,.rlfly,.drawfly,.bcnt,.vmode')||$('modal').classList.contains('open');
 if(busyFx){ui.fxClearAt=0;c.hidden=true;ui.coachK=null;clearTimeout(ui.coachT);ui.coachT=setTimeout(renderCoach,200);return}
 if(!ui.fxClearAt){ui.fxClearAt=Date.now()}
 if(Date.now()-ui.fxClearAt<250){c.hidden=true;clearTimeout(ui.coachT);ui.coachT=setTimeout(renderCoach,260-(Date.now()-ui.fxClearAt));return}
 const[sel,label]=GLOW[k];const el=document.querySelector(sel);if(!el||!el.offsetParent){c.hidden=true;ui.coachK=null;return}
 if(ui.coachK!==k){if(ui.coachK)S.tutSeen[S.cur+ui.coachK]=1;if(!ui.tutTr)ui.tutTr={};if(!ui.tutTr[k]){ui.tutTr[k]=1;track('tut',{s:k})}}ui.coachK=k;c.classList.add('glow');
 const bub=c.querySelector('.bub');bub.innerHTML=`<b>${label}</b>`;ui.coachEl=el;placeCoach()}
// The pointer follows its target when the objectives (or a step row) scroll, or the screen resizes (v0.57: Sam saw
// "Tap to score!" pointing at the wrong place after scrolling). Hidden while the target is scrolled out of sight.
function placeCoach(){const c=$('coach'),el=ui.coachEl;if(!c||!ui.coachK||!el||!el.isConnected||!el.offsetParent)return;
 const r=el.zRect(),pad=5;let vis={left:0,top:0,right:VW(),bottom:VH()};
 for(let a=el.parentElement;a&&a!==document.body;a=a.parentElement){const cs=getComputedStyle(a);if(/(auto|scroll|hidden)/.test(cs.overflowY+cs.overflowX)){const q=a.zRect();vis={left:Math.max(vis.left,q.left),top:Math.max(vis.top,q.top),right:Math.min(vis.right,q.left+q.width),bottom:Math.min(vis.bottom,q.top+q.height)}}}
 const cut={left:Math.max(r.left,vis.left),top:Math.max(r.top,vis.top),right:Math.min(r.left+r.width,vis.right),bottom:Math.min(r.top+r.height,vis.bottom)};
 if(cut.right-cut.left<12||cut.bottom-cut.top<12){c.hidden=true;return}
 c.hidden=false;const ring=c.querySelector('.ring');Object.assign(ring.style,{left:cut.left-pad+'px',top:cut.top-pad+'px',width:cut.right-cut.left+pad*2+'px',height:cut.bottom-cut.top+pad*2+'px'});
 const bub=c.querySelector('.bub'),below=cut.top<VH()/2,mid=(cut.left+cut.right)/2;
 bub.style.left=Math.max(10,Math.min(VW()-230,mid-110))+'px';bub.style.right='auto';bub.style.top=below?(cut.bottom+12)+'px':'auto';bub.style.bottom=below?'auto':(VH()-cut.top+12)+'px';bub.classList.toggle('up',!below)}
{let raf=0;const on=()=>{if(raf||!ui.coachK)return;raf=requestAnimationFrame(()=>{raf=0;try{placeCoach()}catch(e){reportErr('coach',e)}})};document.addEventListener('scroll',on,{capture:true,passive:true});addEventListener('resize',on)}

// ---- effects
function burstAt(el,pts){const fx=$('fx');const r=el?el.zRect():{left:VW()/2-20,top:VH()/3,width:40,height:20};const cx=r.left+r.width/2,cy=r.top+r.height/2;
 const nC=ui.fxOther?0:12;for(let i=0;i<nC;i++){const s=document.createElement('span');s.className='coinp';const a=Math.PI*2*i/12,d=50+Math.random()*40;s.style.left=cx+'px';s.style.top=cy+'px';s.style.setProperty('--dx',Math.cos(a)*d+'px');s.style.setProperty('--dy',Math.sin(a)*d+'px');fx.appendChild(s);setTimeout(()=>s.remove(),900)}
 if(pts){const f=document.createElement('span');f.className='floatpts';f.textContent='+'+PK(pts);f.style.left=cx-20+'px';f.style.top=cy-20+'px';fx.appendChild(f);setTimeout(()=>f.remove(),1100)}}
// banners stop above the action buttons; if the buttons can't be measured right now (between turns), keep the last room or a safe default
function bannerRoom(){const fx=$('fx');if(!fx)return;try{const a=document.querySelector('#app .actions');const ar=a&&a.offsetParent!==null?a.zRect():null;if(ar&&ar.height>20){const fr=fx.zRect();ui.bnB=Math.max(0,fr.top+fr.height-ar.top+6)}}catch(e){}fx.style.setProperty('--bnB',(ui.bnB||120)+'px')}
function hero(text,sub,balls){const fx=$('fx');
 if(ui.fxOther){// someone else's turn: a small pill under the scoreboard instead of the full takeover
  const q=document.createElement('div');q.className='hero quiet';const bb=document.querySelector('.bbx');const top=bb?bb.zRect().bottom+8:90;q.style.top=top+'px';
  const who=(()=>{try{return esc(cur().name)}catch(e){return''}})();q.innerHTML=`<div>${who?`<i>${who}</i>`:''}${text}${sub?`<small>${sub}</small>`:''}</div>`;
  fx.querySelectorAll('.hero.quiet').forEach(x=>x.remove());fx.appendChild(q);setTimeout(()=>q.remove(),1900);return}
 bannerRoom();const h=document.createElement('div');h.className='hero';h.innerHTML=`<div>${text}${sub?`<small>${sub}</small>`:''}</div>`;fx.appendChild(h);
 if(balls)for(let i=0;i<3;i++){const b=document.createElement('span');b.className='ballp';b.style.left=(35+i*15)+'%';b.style.top=`calc(100% - ${(ui.bnB||120)+70}px)`;/* v0.62: the bouncing balls stay inside the banner, clear of the buttons */['--a','--b','--c','--d'].forEach(v=>b.style.setProperty(v,(Math.random()*160-80)+'px'));b.style.animationDelay=i*.12+'s';fx.appendChild(b);setTimeout(()=>b.remove(),2000)}
 setTimeout(()=>h.remove(),2500)}
// v0.61: a Special collected by a player on this phone puts a credit in (see spcBank). Bots, other phones and spectators get none.
function spcCredit(f){if(!f||f.t!=='obj'||!f.cr||f.bot||NET.spec)return;if(NET.mode&&(f.pid||(cur()&&cur().pid))!==NET.myId)return;spcBankAdd(1);ui.spcCrN=(ui.spcCrN||0)+1}
function playFx(){
 const f=S.fx;if(!f)return;S.fx=null;if(NET.mode==='host')NET.fx=Object.assign({},f,{n:++NET.fxn});spcCredit(f);const quiet=f.bot&&(SET.speed==='instant'||S.skip);if(quiet)return;
 ui.fxOther=!!(f.bot||NET.mode&&((f.pid||cur().pid)!==NET.myId));
 if(f.warn&&!(f.bot&&(SET.speed==='instant'||S.skip))){const o1=ui.fxOther;setTimeout(()=>{const o0=ui.fxOther;ui.fxOther=o1;try{warnFx(f.warn,f.bot)}finally{ui.fxOther=o0}},420)}
 if(f.t==='flip'){if(!(tapFlipped()&&!f.bot)){snd('flip');if(!f.bot&&(!NET.mode||cur().pid===NET.myId))buzz(S.warn>=2?[40,60,40]:8)}}

 else if(f.t==='rl'){snd('rl');rlAnim(f)}
 else if(f.t==='lzr'){snd('saved');rlAnim(f);if(!f.bot)buzz(30)}
 else if(f.t==='saved'){snd('tilt');setTimeout(()=>snd('saved'),380);hero('DEATH SAVE!','Ball saved');const app=$('app');app.classList.remove('nudgeshk','slapshk');void app.offsetWidth;app.classList.add('slapshk');setTimeout(()=>app.classList.remove('slapshk'),700);if(!f.bot&&(!NET.mode||cur().pid===NET.myId))buzz([120,60,90,60,200])}
 else if(f.t==='danger'&&ui.fxOther){snd('tilt');hero('DANGER','one more warning tilts')}
 else if(f.t==='danger'){snd('tilt');if(!f.bot&&(!NET.mode||cur().pid===NET.myId))buzz([90,40,90,40,320]);const a=$('app');a.classList.remove('shake');void a.offsetWidth;a.classList.add('shake');const fx=$('fx');const rf=document.createElement('div');rf.className='redflash';fx.appendChild(rf);const st=document.createElement('div');st.className='stamp';st.textContent='TILT';fx.appendChild(st);setTimeout(()=>{rf.remove();st.remove()},1400);ui.lzHold=Date.now()+1250;setTimeout(()=>render(),1300)}
 else if(f.t==='obj'){const oth=ui.fxOther;const aw=Math.max(0,(ui.objAnimUntil||0)-Date.now());const inPlace=f.bank&&Date.now()-(ui.skipBankFx||0)<4000;setTimeout(()=>{if(!S.players||!S.cm||S.phase==='setup')return; // left the table before the delayed effect
  snd(f.mb||f.wz?'mb':'obj');if(!f.bot)buzz([20,30,20]);const el=objEl(f.id);if(el){el.classList.add('flash')}burstAt(el,f.pts);
  // v0.62 (Sam): a multiball shows the full-screen banner again (v0.51 had moved it into the scoreboard panel only), plus the panel call-out
  const big0=()=>{if(f.sk)hero('SKILL SHOT!','Double value');if(f.lk)hero('BALL LOCKED',`${f.lk} of ${(objById('mb')||{}).slock||3} \u00b7 shared by everyone`);if(f.pw)hero(f.pw==='my'?'MYSTERY!':f.pw==='kb'?'KICKBACK!':'2\u00d7 PLAYFIELD',f.aw);if(f.mb){notice({t:'mb',sub:'+3 cards \u00b7 warnings reset'});hero('MULTIBALL!',f.res?'+3 cards \u00b7 Warnings reset \u00b7 Keep flipping!':'+3 cards \u00b7 Warnings reset \u00b7 Jackpots open',true)}if(f.wz)hero('WIZARD MODE',f.res?'+3 cards \u00b7 warnings cleared \u00b7 ball back in play!':'+3 cards \u00b7 warnings cleared',true);if(f.spc){hero('SPECIAL!',f.cr?PK(f.pts)+' \u00b7 +1 CREDIT':PK(f.pts)+' \u00b7 ding!');snd('knock')}
   // new look: the era panel also calls out modes, extra balls and hurry-ups
   const ob=objById(f.id);if(ob&&!f.mb&&!f.wz&&!f.spc){if(/^m\d/.test(ob.id))notice({t:'mode',name:ob.n,sub:'mode started'});else if(ob.eb)notice({t:'again'});else if(ob.lightHu){const h=objById(ob.lightHu);if(h&&h.hup)notice({t:'hurry',from:h.hup.from,to:Math.max(h.hup.min||2,h.hup.from-h.hup.drop*h.hup.flips),secs:2.4,f:v=>PK(v),name:h.n})}}};
  const big=()=>{const o0=ui.fxOther;ui.fxOther=oth;try{big0()}finally{ui.fxOther=o0}};
  if(oth&&f.bank&&!inPlace){ui.fxOther=true;hero('BANK SHOT',esc(SH[f.bank].n)+' \u00d73');ui.fxOther=oth}
  const wait=f.bank&&!inPlace&&!oth?1500:0;if(f.bank&&!inPlace&&!oth){bankFx(f.bank);if(!f.bot)buzz([30,40,30,40,60]);setTimeout(big,1500)}else big();
  if((f.mb||f.wz)&&(f.cards||f.had))setTimeout(()=>freeCardsFx(f),wait+1500)},aw)}
 else if(f.t==='tilt'){
  // a flip that tilts: first the card lands in the lane as usual (with the bonus still showing), then the tilt (v0.57, Sam)
  const lf=S.lastFlip,oth=ui.fxOther,go=()=>{if(oth)snd('tilt');else tiltFx(f)};
  if(!f.bot&&lf&&lf.res==='tilt'&&!lf.asked&&lf.c&&S.players&&cur()){ui.tiltShow={k:S.cur+':'+S.mi+':'+(cur().taken||0),lane:[...(lf.lane||[]),lf.c],laneV:[...(lf.laneV||[]),Math.max(0,(lf.fv||0)-(lf.now||0))],pot:lf.lostPot||0,until:Date.now()+TILT_CARD_MS};if(!tapFlipped())snd('flip');render();
   setTimeout(()=>{ui.tiltShow=null;go();render()},TILT_CARD_MS)}
  else go()}}
const TILT_CARD_MS=950;
function tiltShowNow(){const t=ui.tiltShow;return t&&t.until>Date.now()&&S.players&&cur()&&t.k===S.cur+':'+S.mi+':'+(cur().taken||0)?t:null}
function tiltFx(f){snd('tilt');if(!f.bot&&(!NET.mode||f.pid===NET.myId))buzz([90,40,90,40,320]);const a=$('app');a.classList.remove('shake');void a.offsetWidth;a.classList.add('shake');const fx=$('fx');const rf=document.createElement('div');rf.className='redflash';fx.appendChild(rf);const st=document.createElement('div');st.className='stamp';st.textContent='TILT';fx.appendChild(st);setTimeout(()=>{rf.remove();st.remove()},1400)}

// ---- main render
function layoutHand(){
 const h=$('hand'),els=[...h.querySelectorAll('.cardx')],n=els.length;if(!n)return;
 const W=h.clientWidth,cw=62,nat=n*cw+(n-1)*6,step=nat<=W?cw+6:(W-cw)/(n-1),start=(W-(step*(n-1)+cw))/2,mid=(n-1)/2;
 els.forEach((e,i)=>{const sel=e.classList.contains('sel');const rot=(i-mid)*(n>5?3:2.5),y=Math.abs(i-mid)*2.5-(sel?16:0);e.style.left=start+i*step+'px';e.style.transform=`translateY(${y}px) rotate(${rot}deg)`;e.style.zIndex=i+1})}
function H(el){return{set innerHTML(v){if(el._h!==v){el._h=v;el.innerHTML=v}}}}
// repeatable objective, new look: two arrows chasing round a circle (unlike the one-way shot arrows)
const REP_TAG='<span class="tb rp rpi" role="img" aria-label="Repeatable" title="Repeatable: shoot it as often as you like"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 11a7.5 7.5 0 0 1 13-4.6"/><path d="M18.5 2.8v4h-4"/><path d="M19.5 13a7.5 7.5 0 0 1-13 4.6"/><path d="M5.5 21.2v-4h4"/></svg></span>';
function emScore(t){const era=S&&S.cm&&S.cm.era;if(era!=='em')return t; // v0.59: reel tiles only on EM machines (SS keeps its 7-segment LEDs, DMD and the classics their dot matrix)
 return '<span class="reel">'+[...t].map(x=>x===','?'<b class="rc" aria-hidden="true">,</b>':'<i>'+x+'</i>').join('')+'</span>'} // v0.61: cream commas between reel groups (Sam's option A)
// ---- EM machines: real spinning score reels (Sam: no blank drums, a few worn reels; one chime per score event, quieter when the reel scroll sound is on)
const REELS={};
const pfNum=v=>+String(v).replace(/[^0-9]/g,'')||0;
function reelSound(){const R=window.EMReels;if(!R)return;R.sound.muted=!SET.sound||ffQuiet();R.sound.scroll=!!SET.reelScroll;if(SET.sound){const c=audioCtx();if(c)R.sound.enable(c,audioOut())}}
function attachReels(m){
 if(!window.EMReels)return;
 if(m.era!=='em'){for(const k in REELS){REELS[k].r.destroy();delete REELS[k]}return}
 reelSound();
 S.players.forEach((p,pi)=>{const cell=document.querySelector(`#players .bsc[data-pl="${pi}"] .bs`);if(!cell)return;
  const key=m.name+'|'+S.mi+'|'+p.name;let R=REELS[pi];
  if(!R||R.key!==key){if(R)R.r.destroy();const host=document.createElement('span');host.className='emreel';
   let h=2166136261;for(const ch of m.name+'#'+pi){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}
   const r=EMReels.create(host,{digits:6,fixed:1,h:24,w:15,wear:h>>>0});r.setScore(pfNum(PF(p.ms)),1,{instant:true});R=REELS[pi]={host,r,key,ms:p.ms}}
  cell.textContent='';cell.classList.remove('lg','xl');cell.appendChild(R.host);
  if(!(ui.bonusPi===pi&&Date.now()<(ui.bonusUntil||0))){const d=p.ms-(R.ms||0),q=ffQuiet()||SET.speed==='instant'&&S.players[S.cur]&&S.players[S.cur].bot;if(d>0&&!q&&SET.sound){const n=d>=10?5:d>=2?3:1;withAudio(()=>EMReels.sound.ring(n))}R.ms=p.ms;R.r.setScore(pfNum(PF(p.ms)),1,q?{instant:true}:undefined)}})} // Sam: one chime for a flip, a short run for objectives (3) and big scores like multiballs and jackpots (5); LN-108: through withAudio, so they wake sleeping audio like every other sound
// v0.56 (Sam's market "B"): scrolling the objectives up slims the scoreboard to your own score plus Map and menu;
// back at the top it opens again. Backglass notices (turn, warnings, bonus count) open it first: they draw on its middle.
// v0.57 (Sam's fade "B"): the board sits over the top of the objectives, which scroll under it. Scrolled down, the full board
// crossfades (opacity only, no layout change) to a slim bar with every player's score; back at the top it fades back.
function slimSet(on){const pl=$('players');if(!pl||pl.classList.contains('fade')===on)return;pl.classList.toggle('fade',on)}
// the extra ball lamp beside a name: hidden until lit; amber outline = lit, glowing = earned (still to play), grey struck = used
// v0.61 (Sam): the EB lamp shows only while the player has an unused extra ball (not when it's merely lit, not once it's used)
function ebLamp(p){const st=!p.ebUsed&&p.done&&p.done.eb?'earned':'';return st?`<b class="eba ${st}" title="${{lit:'Extra ball lit',earned:'Extra ball earned',used:'Extra ball used'}[st]}">EB</b>`:''}
// the slim bar: a colour dot and the score for each player (one row for 2, the board's corners as a 2x2 grid for 3-4), and the menu
function slimBar(first){const nP=S.players.length,ord=(nP>2?[0,2,1,3]:[0,1]).filter(i=>i<nP).map(i=>(first+i)%nP);
 return `<div class="bslim${nP>2?' g2':''}" aria-hidden="true">${ord.map(pi=>{const p=S.players[pi];return `<span class="sp${pi===S.cur&&S.phase==='play'?' on':''}" data-pl="${pi}"><i style="background:${p.color}"></i><span class="bs"${(n=>n>7?` style="--zf:${(7/n).toFixed(3)}"`:'')(PF(p.ms).replace(/\D/g,'').length)}>${emScore(PF(p.ms))}</span>${ebLamp(p)}</span>`}).join('')}<button class="bbtn" data-bb="menu" aria-label="Menu" tabindex="-1">\u2630</button></div>`}
// where the board sits and how tall it is (the objectives get that much room at the top); measured when it changes, never on scroll
{const app=$('app'),pl=$('players'),put=()=>{const tb=document.querySelector('#app .topbar'),t=tb&&tb.offsetParent?tb.offsetTop+tb.offsetHeight:0;app.style.setProperty('--sbt',t+'px');app.style.setProperty('--sbh',(pl.querySelector('.bbx')?pl.offsetHeight:0)+'px')};
 try{const ro=new ResizeObserver(put);ro.observe(pl);const tb=document.querySelector('#app .topbar');if(tb)ro.observe(tb)}catch(e){addEventListener('resize',put)}put()}
function boardFull(){ui.slimHold=Date.now()+2500;slimSet(false,false)}
$('machine').addEventListener('scroll',()=>{if(S.phase!=='play'||!$('home').hidden||Date.now()<(ui.slimHold||0))return;const st=$('machine').scrollTop;if(st>40)slimSet(true);else if(st<8)slimSet(false)},{passive:true});
// v0.59 (Sam's option 2): a half tile's tags stack at the bottom-right beside the shots; if that would come within 6px of the
// cubes they go on their own line under the cubes (right-aligned, side by side)
function fitTags(){document.querySelectorAll('#objs .tile.ftl').forEach(t=>{const n=t.querySelector(':scope>.t'),pt=t.querySelector(':scope>.pts');if(n&&pt&&pt.offsetWidth)n.style.paddingRight=(pt.offsetWidth+8)+'px'}); // the name uses the room the one-line points box leaves
 document.querySelectorAll('#objs .tile.ftl .ft').forEach(ft=>{const k=ft.querySelector(':scope>.k'),os=ft.querySelector(':scope>.os');if(!k||!os||!k.children.length)return;ft.classList.remove('kw');
 const cs=[...os.children];if(!cs.length)return;const last=cs[cs.length-1].getBoundingClientRect(),tr=[...k.children].map(x=>x.getBoundingClientRect());if(Math.min(...tr.map(r=>r.top))>=last.bottom-1||Math.min(...tr.map(r=>r.left))<last.right+6)ft.classList.add('kw')})}
try{addEventListener('resize',()=>requestAnimationFrame(fitTags))}catch(e){}
function fitScores(){fitTags();document.querySelectorAll('.bsc .bs').forEach(el=>{el.style.fontSize='';const er=el.querySelector('.emreel');if(er){er.style.transform='';el.style.width='';const box=el.parentElement,cs=getComputedStyle(box),es=getComputedStyle(el),pad=parseFloat(es.paddingLeft)+parseFloat(es.paddingRight)+parseFloat(es.borderLeftWidth)+parseFloat(es.borderRightWidth),max=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-pad-2,w=er.getBoundingClientRect().width/ZF;if(max>30&&w>max){const k=max/w;er.style.transform=`scale(${k.toFixed(3)})`;er.style.transformOrigin='left center';el.style.width=Math.ceil(w*k+pad+1)+'px';el.style.boxSizing='border-box'}return} /* v0.61: the reel panel shrinks with the scaled reels (commas make reels wider), so it never runs past its box */const box=el.parentElement,cs=getComputedStyle(box),es=getComputedStyle(el);const max=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-parseFloat(es.paddingLeft)-parseFloat(es.paddingRight)-2;if(max<30)return;const rg=document.createRange();rg.selectNodeContents(el);const tw=()=>rg.getBoundingClientRect().width/ZF;let fs=parseFloat(getComputedStyle(el).fontSize),n=0;while(tw()>max&&fs>9&&n++<24){fs-=1;el.style.fontSize=fs+'px'}})}
function againNote(){if(NET.srv&&NET.pok&&!(NET.againReq&&NET.againReq.id===NET.myId)){const hn=esc(NET.hostName||'The host');if(NET.lobOwner===NET.myId)return NET.againReq?`<div class="againreq">\u{1F3B1} <b>${esc(NET.againReq.nm)}</b> wants a rematch. Tap <b>Next game</b> and everyone stays together.</div>`:'<div class="againreq">Tap <b>Next game</b> and everyone stays together for another one.</div>';return `<div class="againreq">${hn} is picking the next game. You\u2019ll stay together.</div>`} // LN-202
 if(!NET.srv||!NET.againReq)return '';const r=NET.againReq;if(NET.lobOwner===NET.myId&&r.id!==NET.myId)return `<div class="againreq">\u{1F3B1} <b>${esc(r.nm)}</b> wants a rematch. Tap <b>Play again</b> to start one.</div>`;if(r.id===NET.myId)return '<div class="againreq">Waiting for the host to start the rematch\u2026</div>';return ''}
function netPill(){if(!NET.srv||!NET.mode||NET.spec||S.phase==='setup')return '';
 if(NET.dead)return `<div class="netpill bad">Can\u2019t reach the game <button data-a="netretry">Try again</button></div>`;
 if(NET.connected===false){const sec=Math.round((Date.now()-(NET.downAt||Date.now()))/1000);
  return `<div class="netpill"><i class="spin"></i>${sec<20?'Reconnecting\u2026 your seat is saved':'Still trying. Check your signal.'}${sec>=8?' <button data-a="netretry">Try now</button>':''}</div>`}
 if(NET.pending&&Date.now()-NET.pendAt>1200)return '<div class="netpill soft">Sending\u2026</div>';
 return ''}
function drawNetPill(){let el=$('netpill');const h=netPill();if(!h){if(el)el.remove();document.body.classList.remove('netdown');return}if(!el){el=document.createElement('div');el.id='netpill';document.body.appendChild(el);el.addEventListener('click',e=>{if(!e.target.closest('[data-a="netretry"]'))return;if(NET.dead){if(NET.dead==='signin'||NET.dead==='slow_signin')location.href='/api/auth/google/start?return='+encodeURIComponent(location.pathname);else location.reload();return}NET.downAt=Date.now();NET.room&&NET.room.reconnect&&NET.room.reconnect();drawNetPill()})}if(el.innerHTML!==h)el.innerHTML=h;document.body.classList.toggle('netdown',NET.connected===false||!!NET.dead)}
setInterval(()=>{if(NET.mode&&NET.srv&&(NET.connected===false||NET.pending||$('netpill')))drawNetPill()},1000);
function render(){requestAnimationFrame(fitScores);queueMicrotask(histSync);queueMicrotask(hbSoon);drawNetPill();
 if(NET.skipping&&S.phase==='play'){const c=S.players[S.cur];if(c&&!c.bot)NET.skipping=false}
 if(ui.ff){ffTrack();if(!ffOn()||S.phase!=='play')ffEnd()}
 if((S.colN||0)>(ui.colSeen??(S.colN||0))){toast(`Bonus collected! +${PK(S.colAmt||0)} banked, safe from a tilt`);snd('mult')}ui.colSeen=S.colN||0;
 if(S.rowShuf&&S.rowShuf!==ui.rowShufSeen){if(ui.rowShufSeen!=null)toast('Market restocked: 4 of a kind');ui.rowShufSeen=S.rowShuf}else if(ui.rowShufSeen==null)ui.rowShufSeen=S.rowShuf||0;
 if(NET.mode==='guest'&&!ui.inFrame){if(!ui.rq){ui.rq=requestAnimationFrame(()=>{ui.rq=0;ui.inFrame=true;try{render()}finally{ui.inFrame=false}})}return}
 if(S.phase==='setup'){showHome(ui.home);return}
 const m=mach(),me=viewer(),cp=cur(),myTurn=myTurnView(),B=busy();
 const watching=S.phase==='play'&&!myTurn&&S.passTo==null&&cp!==me&&!(cp.bot&&(SET.speed==='instant'||S.skip));$('app').classList.toggle('watching',watching);document.querySelector('.actions').dataset.wait=watching?`Waiting for ${cp.name}\u2026`:'';
 H($('mtitle')).innerHTML=`<b>${esc(m.name)}</b><small>Machine ${S.mi+1}/${S.nm||3} \u00b7 ${cp.bot?esc(cp.name)+"'s ball":`${esc(me.name==='You'?'Your':me.name+"'s")} ball ${me.taken+1}`}</small>`;
 {const nP=S.players.length,first=((S.mi%nP)+nP)%nP;const cell=i=>{const pi=i<nP?(first+i)%nP:-1;const p=S.players[pi];if(!p)return `<div class="bsc empty b${i}"><span class="bn">PLAYER ${i+1}</span><span class="bs">&nbsp;</span></div>`;
   return `<button class="bsc b${i}${pi===S.cur&&S.phase==='play'?' on':''}${p.mbLeft>0?' mb':''}${p.pid&&p.pid===NET.myId||!NET.mode&&!p.bot&&solo()?' me':''}" data-pl="${pi}" aria-label="Player ${i+1}, ${esc(p.name)}${''}: ${PF(p.ms)} points"><span class="bn"><i style="background:${p.color}"></i>${esc(p.name)}<b class="dsb${p.dsUsed?' used':''}" title="${p.dsUsed?'Death Save used':'Death Save ready'}">${SKULL}</b>${ebLamp(p)}${p.mbLeft>0?'<em>MB</em>':''}${p.pid&&p.pid===NET.myId&&!NET.spec&&(NET.wl||[]).length?`<b class="weye" title="Who\u2019s watching">\u{1F441} ${NET.wl.length}${(NET.nq||[]).length?` \u00b7 ${esc(NET.nq[0].nm)} next`:''}</b>`:''}</span><span class="bs${(t=>t.length>=13?' xl':t.length>=9?' lg':'')(PF(p.ms))}">${emScore(PF(p.ms))}</span></button>`};
  const ballNo=cp.taken+1;
  H($('players')).innerHTML=`<div class="bbx" style="--mc:${machColor(m.name)}">${cell(0)}<div class="bmid"><div class="bart">${machArt(m.name)}</div><div class="bmn">${esc(m.name)}</div>${m.era?`<div class="byr">${m.year} \u00b7 ${({em:'EM',ss:'Solid state',dmd:'Dot matrix',modern:'Modern'})[m.era]}</div>`:''}<div class="bball">${S.ballsN===1?'ONE BALL':`BALL ${ballNo}`}${S.tour&&S.tour.city?`<i class="rktag tr">${S.tour.kind==='champ'?'\u265B CHAMPION MATCH':S.tour.kind==='cs_semi'?'\u2605 SEMIFINAL':S.tour.kind==='cs_final'?'\u2605 FINAL':'NIGHT '+(S.tour.night+1)+'/'+tCity(S.tour.city).nights}</i>`:''}${SITE&&!NET.spec&&!S.tour?`<i class="rktag${S.daily?' dy':NET.slow?' slw':NET.ranked?' on':''}" id="rktag">${S.daily?(S.daily.kind==='week'?'WEEKLY':'DAILY'):NET.slow?slowTag():NET.ranked?'RANKED':S.offline&&!NET.mode?'OFFLINE':'CASUAL'}</i>`:''}</div><div class="bctl"><button class="bbtn" data-bb="map" aria-label="Machine map">MAP</button><button class="bbtn" data-bb="menu" aria-label="Menu">\u2630</button></div></div>${cell(1)}${cell(2)}${cell(3)}</div>${slimBar(first)}`}
 if($('machine').scrollTop<8&&Date.now()>=(ui.slimHold||0))slimSet(false);
 attachReels(m);
 document.body.dataset.era=m.era||'dmd';
 // objectives
 const nDone=m.obj.filter(o=>!o.jp&&me.done[o.id]).length;
 // your own board stays put on other players' turns (spectators still follow the player up)
 const showOther=S.phase==='play'&&NET.spec||watching&&!S.players.includes(me);
 $('ohead').textContent=showOther?`${cp.name}'s objectives`:'Your objectives';
 if(NET.spec)$('oprog').innerHTML=`<span class="wpill">\u{1F441} Watching ${esc(watchName())}</span>`;else $('oprog').textContent=`${nDone}/7 done \u00b7 full sets only`;
 if(showOther){const keepH=cp.hand;cp.hand=[];objsSet(objectivesHtml(cp));cp.hand=keepH}else objsSet(objectivesHtml(me));
 // steps + coach line
 let step=0;if(myTurn)step=S.takes>0?1:(S.drained||S.tiltWait||S.trim)?3:2;
 const drawing=myTurn&&S.takes>0&&S.phase==='play'&&!S.lzAsk;$('app').classList.toggle('drawing',drawing);
 if(watching){H($('steps')).innerHTML=`<div class="watchban" style="--pc:${cp.color}"><i></i><b>${esc(cp.name.toUpperCase())}'S TURN</b><span>${S.awayPid&&cp.pid===S.awayPid?'<em class="lost">lost connection \u00b7 waiting</em>':`ball ${cp.taken+1} \u00b7 ${S.takes>0?'drawing':S.drained||S.tiltWait?'shooting':S.flips?'flipping':'starting'}`}</span></div>${S.awayPid&&cp.pid===S.awayPid&&(NET.mode==='host'&&NET.goneSince&&Date.now()-NET.goneSince>=120000||NET.srv&&S.awaySince&&Date.now()-S.awaySince>=120000)?'<button class="coverb" data-cover="1">Let a bot play this ball</button>':''}`}
 else if(drawing){const tot=Math.max(S.takeTot||S.takes,S.takes);const got=tot-S.takes;
  H($('steps')).innerHTML=`<div class="drawban" role="status"><b>DRAW ${S.takes} CARD${S.takes>1?'S':''}</b><span class="dslots">${Array.from({length:tot},(_,i)=>`<i class="${i<got?'f':''}"></i>`).join('')}</span></div>`;
  const ck=S.cur+':'+S.mi+':'+cur().taken;if(ui.drawCue!==ck){ui.drawCue=ck;snd('rl');buzz(25)}}
 else H($('steps')).innerHTML=[myTurn&&S.takes>0?`Refill (${S.takes})`:'Refill','Flip','Play & end'].map((n,i)=>`<span class="stp${step===i+1?' cur':step>i+1?' done':''}"><i>${step>i+1?'\u2713':i+1}</i>${n}</span>`).join('');
 const anyReady=myTurn&&m.obj.some(o=>avail(me,o)&&alloc(me,o).ok)&&canPlay()&&S.flips>0;
 const selCards=S.sel.map(x=>x.z==='h'?me.hand[x.i]:S.lane[x.i]);
 let g='';
 if(NET.mode==='guest'&&NET.connected===false&&S.phase==='play')g='<b>Reconnecting to the host\u2026</b> Keep this screen open.';
 else if(!myTurn)g=NET.spec?'':NET.mode&&!S.players.some(p=>p.pid===NET.myId)?'<b>This game is already running.</b> You\u2019re watching. To take a seat back, rejoin with the same name you played under.':S.phase==='play'?(S.passTo!=null?'Passing the phone\u2026':S.recap?(NET.mode&&S.players[S.recapP].pid!==NET.myId?esc(S.players[S.recapP].name)+' is checking their ball recap…':'Ball over.'):NET.pending?'Sending…':(NET.mode&&!cp.bot?`<b>${esc(cp.name)} is playing.</b>`:`<b>${esc(cp.name)} is playing.</b> ${SET.speed==='normal'&&!S.skip&&NET.mode!=='guest'?'Tap Skip to jump to your turn.':''}`)):'';
 else if(S.tiltWait)g=anyReady?'<b>Tilt!</b> Lane and bonus lost, but you can still shoot objectives with your hand cards.':'<b>Tilt!</b> Your lane and bonus are lost. Hand cards are safe: shoot what you can, then End ball.';
 else if(S.trim)g=`<b>Hand limit 8.</b> Select ${S.trim} card${S.trim>1?'s':''} to discard.`;
 else if(step===2&&S.flips>0&&!S.drained&&S.ballRec&&S.ballRec.obj.some(x=>x.n===objById('mb')?.n||x.n===objById('wz')?.n)&&!ui.resHintDone)g='<b>Ball\u2019s back in play!</b> '+(S.anyTime?'Flip for more, shoot objectives, or End ball.':'Your warnings stay. Flip for more, or Stop flipping to shoot again.');
 else if(S.warn>0&&!S.trim&&!S.tilted&&me.hand.includes('RL')&&!S.sel.length)g='<b>Return Lane ready:</b> tap the glowing card to drop a warning.';
 else if(S.sel.length)g=selCards.length===1&&SH[selCards[0]].a?`<b>${SH[selCards[0]].n}:</b> ${SH[selCards[0]].a}.`:`<b>${selCards.length} selected.</b> Discard to make room for fresh cards next ball.`;
 else if(step===2&&S.flips===0)g=S.dealt===S.cur?'<b>First ball: you were dealt 6 random cards.</b> Your first flip is on the house\u2026':'<b>Your first flip is free</b>\u2026 it can\u2019t tilt you.';
 else if(step===2&&S.flips===1&&S.dealt===S.cur&&S.mi===0&&cur().taken===0)g=`<b>Free flip done.</b> Flip again for +${PK(gain(2))} bonus, or ${S.anyTime?'End ball':'stop and play'}. From your next ball on, you pick your refills.`;
 else if(step===1)g=`<b>Refill:</b> draw ${S.takes} more from the Market or the Deck.${S.row.some(c=>COST2[c])?' Nudge and Lazarus cost 2.':''}`;
 else if(step===2&&S.flips===0)g=anyReady?'<b>A hand-only set is ready!</b> Shoot it now, or Flip.'+(S.anyTime?'':' Once you flip, objectives wait until you stop flipping.'):'<b>Flip</b> to fill your inlane and grow your bonus. Your first flip is a skill shot.';
 else if(step===2&&S.warn>=2)g='';
 else if(step===2)g=S.anyTime?(anyReady?'<b>Objective ready!</b> Tap it to score, then keep flipping or End ball.':`<b>Flip again</b> (next card +${PK(gain(S.flips+1))}) or <b>End ball</b> to bank your bonus.`):`<b>Flip again</b> (next card +${PK(gain(S.flips+1))}) or <b>Stop flipping</b> and play your cards.`;
 else g=anyReady?'<b>Shoot the glowing objectives,</b> then End ball to bank the rest.':`<b>End ball</b> to bank ${PK(S.pot*S.mult)} bonus. You can discard cards first.`;
 // that line only shows when you must act or wait: reconnecting, the hand limit, a running game you're watching
 $('coach2').classList.toggle('imp',/Reconnect|already running|lost connection|Hand limit/.test(typeof g==='string'?g:''));
 H($('coach2')).innerHTML=g;
 {const tk=S.phase==='play'?S.mi+':'+S.cur+':'+(cp.taken||0):'';if(tk&&ui.turnKey!==tk&&S.passTo==null&&!(cp.bot&&(SET.speed==='instant'||S.skip))){setTimeout(turnFx,60)}ui.turnKey=tk}
 try{statsWatch()}catch(e){softErr(e,'stats')} // results, held scores and collectibles: never fail silently
 {const zk=(S.mi||0)+':'+$('home').hidden;if(ui.zk!==zk){ui.zk=zk;setTimeout(fitZoom,0)}}
 try{commUi()}catch(e){reportErr('commUi',e)}
 // lane / drawer
 const watchDraw=!myTurn&&S.phase==='play'&&S.takes>0&&!B&&S.passTo==null&&!S.recap&&!(cp.bot&&(SET.speed==='instant'||S.skip));
 const drawerOpen=myTurn&&S.takes>0&&!B;
 $('drawer').className=drawerOpen?'open':watchDraw?'open watch':'';$('lane').hidden=drawerOpen||watchDraw;$('lanewrap').hidden=drawerOpen||watchDraw;
 if(watchDraw){// show what the other player takes
  const prev=ui.wRow&&ui.wCur===S.cur?ui.wRow:null;let took='',chg=[];
  if(prev){chg=S.row.map((c,i)=>c!==prev[i]?i:-1).filter(i=>i>=0);
   if(chg.length===1)took=`took ${SH[prev[chg[0]]]?SH[prev[chg[0]]].n:'a card'}`;else if(chg.length>1)took='restocked the Market';else if(S.deck.length<ui.wDeck)took='drew blind from the Deck'}
  if(took)ui.wTook=took;
  H($('lineup')).innerHTML=S.row.map((c,i)=>cardHtml(c,chg.includes(i)?'newin':'','tabindex="-1" disabled')).join('')+`<button class="cardx deckc${prev&&!chg.length&&S.deck.length<ui.wDeck?' newin':''}" tabindex="-1" disabled><span class="dq">?</span><span class="dl">Deck</span><span class="dn">${S.deck.length} left</span></button>`;
  $('dhint').textContent=`${cp.name} is drawing`;$('drawer').querySelector('.dsub').textContent=ui.wTook?`${cp.name} ${ui.wTook}`:'from the Market or the blind Deck';
  if(prev)mktFly(chg,prev,!chg.length&&S.deck.length<ui.wDeck);
  ui.wRow=S.row.slice();ui.wDeck=S.deck.length;ui.wCur=S.cur}
 else{if(ui.wCur!==S.cur||S.takes===0){ui.wRow=null;ui.wTook=''}if(drawerOpen)$('drawer').querySelector('.dsub').textContent='or draw blind from the Deck'}
 mktState(drawerOpen||watchDraw,cp);
 if(drawerOpen){H($('lineup')).innerHTML=S.row.map((c,i)=>COST2[c]?cardHtml(c,S.takes<2?'nope':'can',`data-r="${i}"${S.takes<2?' disabled':''}`).replace('</button>','<em class="cost2">2 draws</em></button>'):cardHtml(c,'can',`data-r="${i}"`)).join('')+`<button class="cardx deckc" id="deckBtn" aria-label="Draw blind from the deck, ${S.deck.length} cards left"><span class="dq">?</span><span class="dl">Blind draw</span><span class="dn">${S.deck.length} left</span></button>`;$('dhint').textContent=`Draw ${S.takes} from the Market`}
 $('lanelab').textContent=watching||cp.bot?`${cp.name}'s inlane`:'Your inlane';
 H($('wm')).innerHTML=[0,1].map(i=>`<i class="${i<S.warn?'on':''}"></i>`).join('');
 $('wtxt').textContent='';$('pfchip').hidden=!(S.pfx>1);{const ds=$('dsave'),dp=watching?cp:me;ds.className=dp.dsUsed?'used':'';H(ds).innerHTML=dp.dsUsed?'<b>'+SKULL+'</b><span>SAVE<br>USED</span>':'<b>'+SKULL+'</b><span>DEATH<br>SAVE</span>';ds.title=dp.dsUsed?'Death Save used on this machine':'Death Save ready: cancels one tilt this machine'}
 const tsh=tiltShowNow();
 {const bv=tsh?tsh.pot:S.pot,bn=$('bn'),bmx=+(S.cm&&S.cm.bmax)||0,atMx=!!(bmx&&S.atMax);{const vt=PK(bv),nc=vt.length+(bmx&&!atMx?PK(bmx).length*.6+1:0)+(S.mult>1?2.2:0);bn.style.setProperty('--bf',(nc<=5?17:nc<=7?15:nc<=8.5?13.5:12)+'px'); // v0.61: BONUS sits small on top of the value; long values shrink so the pill never slides under the lamps
 H(bn).innerHTML=`<small>${atMx?'BONUS MAX':'BONUS'}</small><span class="bv">${vt}${bmx&&!atMx?`<i class="bmx">/${PK(bmx)}</i>`:''}</span>${S.mult>1?`<em>\u00d7${S.mult}</em>`:''}`}bn.classList.toggle('zero',!bv);bn.classList.toggle('atmax',atMx);bn.title=bmx?`Bonus max ${PK(bmx)}: anything past it is wasted until a collect empties it`:'';
  const key=S.cur+':'+S.mi+':'+(cur().taken||0);if(ui.bKey===key&&bv>(ui.bVal||0)){bn.classList.remove('pop');void bn.offsetWidth;bn.classList.add('pop');
   if(!(cp.bot&&(SET.speed==='instant'||S.skip))){const r=bn.zRect(),f=document.createElement('span');f.className='bplus';f.textContent='+'+PK(bv-(ui.bVal||0));f.style.left=(r.left+r.width/2-18)+'px';f.style.top=(r.top-6)+'px';$('fx').appendChild(f);setTimeout(()=>f.remove(),1200)}}
  ui.bKey=key;ui.bVal=bv}
 const ln=$('lane');ln.className=S.lane.length||tsh?'live':'';
 if(tsh){const k='ts:'+tsh.until;if(ln._ts!==k){ln._ts=k;H(ln).innerHTML=tsh.lane.map((c,i)=>cardHtml(c,i===tsh.lane.length-1?'new'+(WARN[c]?' newwarn':''):'','tabindex="-1" disabled',tsh.laneV[i])).join('');ln.scrollLeft=ln.scrollWidth}}else{ln._ts=null;
 const np=pendFlips(),canTapFlip=myTurn&&canFlip()&&S.takes===0&&!S.drained&&!S.recap;ln.classList.toggle('tapflip',canTapFlip);
 // LN-146: a guest's state can arrive again with the same newLane; the last card flips over once per flip, not on every update
 const revK=S.mi+':'+S.cur+':'+(cp.taken||0)+':'+S.flips,rev=S.newLane&&ui.revK!==revK&&!ui.quiet,rv2=rev&&myTurn&&tapFlipped()?' rv2':'';if(rev||ui.quiet)ui.revK=revK;
 const pendHtml=Array.from({length:np},(_,i)=>`<div class="cardx pendc${i===np-1&&Date.now()-(NET.tapFlipAt||0)<300?' pendin':''}" aria-hidden="true"></div>`).join('');
 const ghost=canTapFlip&&np<FLIP_Q?`<div class="flipghost" aria-hidden="true"><b>TAP</b>to flip<small>+${PK(gain(S.flips+1+np))}</small></div>`:'';
 H(ln).innerHTML=S.lane.length?S.lane.map((c,i)=>cardHtml(c,i===S.lane.length-1&&rev?('new'+(WARN[c]?' newwarn':'')+rv2+(cp.bot&&(SET.speed==='instant'||S.skip)?' quick':'')):'','tabindex="-1" disabled',S.laneV[i])).join('')+pendHtml+ghost:np?pendHtml+ghost:canTapFlip?`<div class="flipghost wide" aria-hidden="true"><b>TAP TO FLIP</b>${S.flips?'':'your first card'}<small>+${PK(gain(S.flips+1))}</small></div>`:`<span class="hint">${S.tilted?'Tilted: the inlane was lost.':S.drained?'Lane empty.':cp.bot?esc(cp.name)+' is about to flip.':(S.anyTime?'Flipped cards land here. Use them in objectives any time; a tilt loses their bonus.':'Flipped cards land here. Usable once you stop flipping; a tilt loses them.')}</span>`;
 if(S.newLane){S.newLane=false;ln.scrollLeft=ln.scrollWidth;const nc=ln.querySelector('.cardx.new');if(nc)setTimeout(()=>{if(nc.isConnected)nc.classList.add('settled')},950)}} // failsafe: the card always ends face up even if a browser stalls the flip
 // hand
 const isSel=(z,i)=>S.sel.some(x=>x.z===z&&x.i===i);
 const usable=c=>m.obj.some(o=>avail(me,o)&&o.r.includes(c));
 const specHid=NET.spec&&me.hand.length>0&&me.hand.every(c=>c==='?'); // LN-144: a watcher sees a hand once that player's ball 1 is over
 const hideHand=S.passTo!=null||(!!NET.mode&&!NET.spec&&!S.players.some(p=>p.pid===NET.myId))||specHid;
 const hand=me.hand;let inMarked=false;
 // the card that just came into the hand slides in once. A guest gets the same handIn with every update until the next take
 // (and again after coming back to the app), so it is marked only when it is new: another card, another turn, or the hand grew
 const inB=S.handIn?S.mi+':'+S.cur+':'+(cp.taken||0)+':'+S.handIn:'',handIn=inB&&!ui.quiet&&(ui.handInB!==inB||hand.length>(ui.handInN|0))?S.handIn:null;ui.handInB=inB;ui.handInN=hand.length;
 const handHtml=specHid?`${hand.map(()=>'<div class="cardx cback" aria-hidden="true"></div>').join('')}<span class="cbpill">${esc(me.name)}\u2019s hand shows after ball 1</span>`:hideHand?'<span class="empty">Hand hidden</span>':hand.length?hand.map((c,i)=>{let cls=isSel('h',i)?'sel':(myTurn&&(c==='RL'||c==='LZ')&&!cardUseWhy(cur(),{z:'h',i})?'ok suggest':myTurn&&usable(c)?'ok':'');if(!inMarked&&c===handIn){cls+=' in';inMarked=true}return cardHtml(c,cls,`data-i="${i}" aria-pressed="${isSel('h',i)}"`)}).join(''):'<span class="empty nocards">No cards in hand</span>';
 const fullHand=handHtml+(drawing&&!hideHand?Array.from({length:S.takes},()=>'<div class="cardx hghost" aria-hidden="true"><span>+</span></div>').join(''):'');
 const hEl=$('hand');if(ui.handHtml!==fullHand||ui.handW!==hEl.clientWidth){const fresh=ui.handHtml==null||hEl.children.length===0;ui.handHtml=fullHand;ui.handW=hEl.clientWidth;
  hEl.classList.add('nolay');hEl.innerHTML=fullHand;layoutHand();void hEl.offsetWidth;hEl.classList.remove('nolay')}
 hEl.querySelectorAll('.rlarrow').forEach(x=>x.remove());
 hEl.querySelectorAll('.cardx.suggest').forEach(c=>{const a=document.createElement('div');a.className='rlarrow';a.innerHTML=`<b>\u25bc</b><span>${c.querySelector('.wn.calm')&&c.querySelector('.wn.calm').textContent==='-2'?'\u22122 warn':'\u22121 warn'}</span>`;a.style.left=(parseFloat(c.style.left)||0)+31+'px';hEl.appendChild(a)});
 S.handIn=null;ui.quiet=0;
 // selection bar
 const sb=$('selbar');
 if(myTurn&&S.sel.length&&!S.lzAsk){sb.hidden=false;const rl=selCards.length===1&&(selCards[0]==='RL'||selCards[0]==='LZ')&&!S.trim;
  H(sb).innerHTML=(rl&&!cardUseWhy(cur(),S.sel[0])?`<button data-s="use">Use: \u22121 warning</button>`:'')+`<button data-s="discard" ${S.trim&&selCards.length>S.trim?'disabled':''}>Discard ${selCards.length}</button>`}else sb.hidden=true;
 // actions
 const fb=$('flipBtn'),mb=$('mainBtn'),sk=$('skipBtn');mb.classList.remove('pickb');
 const botTurn=S.phase==='play'&&cp.bot;
 fb.hidden=mb.hidden=botTurn||NET.spec;{let ws=$('watchStop');if(NET.spec&&!ws){ws=document.createElement('button');ws.id='watchStop';ws.className='big sec wstop';ws.onclick=()=>{netLeave();setS({phase:'setup'});showHome('tonight')};fb.parentNode.insertBefore(ws,fb)}if(ws){ws.hidden=!NET.spec;if(NET.spec)H(ws).innerHTML='Stop<small>back to the menu</small>'}
  // LN-145: a watcher can add a token while the friend's ball 1 is going
  let wj=$('watchJoin');const canJ=!!(NET.spec&&NET.wAsk&&NET.hp&&NET.hp.jo);
  if(canJ&&!wj){wj=document.createElement('button');wj.id='watchJoin';wj.className='big go';wj.onclick=()=>{if(!NET.asking)askToken()};fb.parentNode.insertBefore(wj,fb)}
  if(wj){wj.hidden=!canJ;if(canJ){wj.disabled=!!NET.asking;H(wj).innerHTML=NET.asking?`Token in<small>waiting for ${esc(watchName())}</small>`:'Add a token<small>join before ball 1 ends</small>'}}
  // LN-205: after ball 1, a friend who takes joiners can Play next: they're seated first, coin in, when the host taps Next game
  let wn=$('watchNext');const me='u'+((ACCT.user&&ACCT.user.id)||''),upNext=(NET.nq||[]).some(x=>x.id===me),canN=!!(NET.spec&&!canJ&&NET.wAsk&&ACCT.signedIn&&NET.hp&&NET.hp.solo&&!NET.hp.daily&&!NET.hp.slow&&!NET.hp.pub&&S.phase!=='setup');
  if(canN&&!wn){wn=document.createElement('button');wn.id='watchNext';wn.className='big go';wn.onclick=()=>{if(!NET.room)return;const on=!(NET.nq||[]).some(x=>x.id==='u'+((ACCT.user&&ACCT.user.id)||''));NET.room.cmd({t:on?'qnext':'qcan'});if(!on)toast('You\u2019re watching again')};fb.parentNode.insertBefore(wn,fb)}
  if(wn){wn.hidden=!canN;if(canN){wn.className=upNext?'big sec wnext':'big go wnext';H(wn).innerHTML=upNext?`You\u2019re up next<small>Cancel</small>`:`Play next<small>play ${esc(watchName())}\u2019s next game</small>`}}
  if(ws)ws.classList.toggle('half',canJ||canN)}
 joinCard();sk.hidden=!botTurn||SET.speed==='instant'||S.skip||NET.skipping||NET.mode==='guest'&&!NET.soloGame||NET.spec;
 {const np=pendFlips();fb.disabled=!(myTurn&&canFlip())||S.takes>0||np>=FLIP_Q;H(fb).innerHTML=`Flip<small>${S.drained?'flipping over':`next card +${PK(gain(S.flips+1+np))}`}</small>`}
 if(drawing){fb.hidden=true;H(mb).innerHTML=`\u2191 Draw ${S.takes} from the Market<small>or tap here for a blind Deck draw</small>`;mb.disabled=busy();mb.classList.add('pickb')}
 else if(myTurn&&(S.drained||S.tiltWait||S.anyTime)){H(mb).innerHTML=S.trim>0?`Discard ${S.trim}<small>hand limit 8</small>`:`End ball<small>${S.tilted?'next player':!S.drained&&S.flips===0&&canFlip()?'flip at least once':'bank '+PK(S.pot*S.mult)}</small>`;mb.disabled=S.trim>0||!!S.lzAsk||(!S.drained&&!S.tiltWait&&(B||S.takes>0||S.flips===0))}
 else{H(mb).innerHTML=`Stop flipping<small>&amp; play cards</small>`;mb.disabled=!myTurn||B||S.takes>0||S.flips===0}
 // pass screen
 const ps=$('pass');if(S.passTo!=null&&S.phase==='play'){ps.hidden=false;H(ps).innerHTML=`<div><h2>Pass to ${esc(S.players[S.passTo].name)}</h2><p>Hand the phone over. Your cards stay hidden until you tap.</p><button data-pass="1">I'm ${esc(S.players[S.passTo].name)}, show my hand</button></div>`}else ps.hidden=true;
 if(S.lastRec&&S.lastRec.n!==ui.recSeen){if(ui.recSeen!=null){const lr=S.lastRec;requestAnimationFrame(()=>bonusCountFx(lr))}ui.recSeen=S.lastRec.n}else if(ui.recSeen==null)ui.recSeen=S.lastRec?S.lastRec.n:0;if(S.phase==='over'&&S.tour&&S.tour.city){const rc=$('recapc');if(rc)rc.hidden=true}
 showModal();playFx();renderCoach();if(S.phase==='play'&&S.passTo==null&&!ui.modal)autoFirstFlip();if(NET.mode==='host')netSync();if(NET.mode)netAwayCheck();
 // autosave
 clearTimeout(ui.saveT);if(!NET.mode)ui.saveT=setTimeout(()=>{if(S.phase==='play'||S.phase==='between')store.set('ln_save',S)},400)}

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
 {const was=NET.pty;NET.pty=pr.pty&&typeof pr.pty==='object'&&!pr.st?pr.pty:null;const go=NET.pty&&+NET.pty.go||0;if(go>0){const gu=Date.now()+go;if(!(Math.abs((NET.goUntil||0)-gu)<600)){NET.goUntil=gu;cGoTick()}}else NET.goUntil=0;if(NET.pty&&(!was||was.n!==NET.pty.n))NET.ptyNew=1} // LN-202/204: the party between games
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
  $('home').hidden=true;ui.modal=ui.modal==='lobby'?null:ui.modal;render();return}
 if(!pr.st){NET.lobby=(Array.isArray(pr.lob)?pr.lob:[]).map(x=>({id:String(x.id),nm:cleanName(x.nm),rd:x.rd?1:0,off:!!x.off}));NET.rdy=!!pr.rdy;NET.lu=pr.lu||null;NET.wait=pr.wait||null;NET.nudge=pr.nudge||null;
  if(NET.rdy){if(NET.lobOwner===NET.myId&&!ui.netMs&&NET.lu){ui.netMs=NET.lu.ms.slice();ui.netNm=NET.lu.nm}if(pr.chg>0){const nu=Date.now()+pr.chg;if(!(NET.chgUntil>nu-400)){NET.chgUntil=nu;cChgTick()}}else NET.chgUntil=0;NET.popN=pr.pop||0;const meL=NET.lobby.find(x=>x.id===NET.myId);ui.cWasReady=meL&&meL.rd?1:0;setTimeout(cNudgeWatch,0)}NET.hostName=cleanName(pr.nm);NET.lobBots=+pr.bots||0;
  if(S.phase!=='setup'){setS({phase:'setup'});NET.v=null;if(NET.pty){ui.modal=null;NET.ptyNew=0;homeKeep(()=>showHome('lobby'))}}else if(NET.ptyNew&&NET.pty){NET.ptyNew=0;if(ui.home!=='lobby')showHome('lobby')}netStatus('');}
 if(S.phase!=='setup'&&NET.lastConnDraw!==NET.connected){NET.lastConnDraw=NET.connected;render()}}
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
async function netResumeHost(){const g=savedOnline().host;if(!g)return;ROOM_RESUME=true;NET.status='Re-opening your game\u2026 (this can take up to a minute)';
 const ok=await netConnect(g.code,true,true);ROOM_RESUME=false;if(!ok)return;setS(g.S);S.log=[];NET.ack=g.ack||{};ui.recSeen=S.lastRec?S.lastRec.n:0;ui.modal=null;$('home').hidden=true;render();toast('Game re-opened. Friends reconnect on their own.');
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
 const r=NET.room;wakeOff();if(NET.mode==='host'&&!keep)try{localStorage.removeItem('ln_host')}catch(e){}if(NET.mode==='guest'&&!keep)try{localStorage.removeItem('ln_guest')}catch(e){}ui.netMs=null;Object.assign(NET,{rdy:false,lu:null,wait:null,nudge:null,popN:null,dead:null,downAt:0,connected:undefined,slow:null,slowWant:0,spec:false,soloGame:false,soloWant:null,dailyWant:false,ranked:false,idleDl:null,tnN:undefined,mode:null,room:null,code:'',v:null,hostSeen:false,hostGone:false,pending:false,q:[],ack:{},lobby:[],status:'',pty:null,pok:false,goUntil:0,nq:[],pg:false});clearTimeout(NET.awayT);clearTimeout(NET.hostGoneT);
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

// ================= Machine editor =================
const ED={mi:0,pick:null,stats:null,running:false,prog:0,paste:false};
let edSaveT=0;
function edSave(soon){clearTimeout(edSaveT);const go=()=>{try{localStorage.setItem('ln_cfg',JSON.stringify(CFG))}catch(e){}applyCfg(CFG)};if(soon)edSaveT=setTimeout(go,300);else go()}
function edGet(m,k){const [a,b]=k.split('.');return b!=null?m[a][+b]:m[a]}
function edBadge(mname,id){const st=ED.stats&&ED.stats[mname];if(!st||st[id]==null)return '';const v=st[id];const cls=v>=80?'hi':v>=40?'mid':v>=15?'lo':'vlo';return `<span class="edstat ${cls}" title="Share of bot players who completed it">${id==='jp'?v.toFixed(2)+'/player':v+'%'}</span>`}
function edCard(m,k,label,kd,extra){const o=edGet(m,k);const id=edId(m,k);const pk=ED.pick===k;
 return `<div class="edc" style="--band:${KIND[kd]}"><div class="edlab">${label}${edBadge(m.name,id)}</div>
 <div class="edtop"><input class="edname" data-edn="${k}" value="${esc(o.n)}" maxlength="28" aria-label="${label} name"><div class="edstep"><button data-ed="pts" data-k="${k}" data-d="-1" aria-label="Fewer points">\u2212</button><b>${PK(o.p)}</b><button data-ed="pts" data-k="${k}" data-d="1" aria-label="More points">+</button></div></div>
 <div class="edshots">${o.r.map((t,i)=>`<button class="eshot" data-ed="rmshot" data-k="${k}" data-i="${i}" style="--c:${SH[t].c}" aria-label="Remove ${SH[t].n}" ${o.r.length<=1?'disabled':''}>${icon(t)}<em>${SH[t].s}</em>${o.r.length>1?'<i>\u00d7</i>':''}</button>`).join('')}${o.r.length<5?`<button class="eshot add${pk?' on':''}" data-ed="pick" data-k="${k}" aria-label="Add a shot">+<em>shot</em></button>`:''}</div>
 ${pk?`<div class="edpick">${SHOTS.map(t=>`<button data-ed="addshot" data-k="${k}" data-t="${t}" style="--c:${SH[t].c}">${icon(t)}<em>${SH[t].s}</em></button>`).join('')}</div>`:''}
 ${extra||''}</div>`}
function edId(m,k){const [a,b]=k.split('.');return a==='locks'?'l'+(+b+1):a==='modes'?'m'+(+b+1):a==='powers'?m.powers[+b].pw:a}
function edMachHtml(m,mi){
 const locks=m.locks.map((o,i)=>edCard(m,'locks.'+i,`Lock step ${i+1}`,'chain',`<div class="edrow"><button class="lnk" data-ed="rmlock" data-i="${i}">Remove step</button></div>`)).join('<div class="edarr">\u25bc</div>');
 const modes=m.modes.map((o,i)=>edCard(m,'modes.'+i,`Mode ${i+1}`,'mode',`<div class="edrow"><label class="edtog"><input type="checkbox" data-ed="bx" data-i="${i}" ${o.bx?'checked':''}> 2\u00d7 ball bonus</label>${m.modes.length>1?`<button class="lnk" data-ed="rmmode" data-i="${i}">Remove mode</button>`:''}</div>`)).join('');
 return `<input class="edmname" data-edm="1" value="${esc(m.name)}" maxlength="24" aria-label="Machine name">
 <div class="edsec">Multiball chain <small>steps carry over between balls</small></div>
 ${locks}${m.locks.length?'<div class="edarr">\u25bc</div>':''}${m.locks.length<4?`<button class="edadd" data-ed="addlock">+ Add a lock step</button><div class="edarr">\u25bc</div>`:''}
 ${edCard(m,'mb','Start multiball','mbs','<div class="edhint">Also draws 3 random cards and clears warnings. Multiball lasts the rest of that ball; then the locks reset.</div>')}
 <div class="edarr">\u25bc</div>
 ${edCard(m,'jp','Jackpot (repeatable during multiball)','jp')}
 <div class="edsec">Modes <small>any time, any order</small></div>
 ${modes}${m.modes.length<3?'<button class="edadd" data-ed="addmode">+ Add a mode</button>':''}
 ${m.x3?`<div class="edsec">Triple bonus</div>${edCard(m,'x3','3\u00d7 ball bonus','mode','<div class="edhint">Unlocks after the 2\u00d7 bonus mode on the same ball. Triples that ball\u2019s bonus. Both reset each ball.</div>')}`:''}${(m.powers||[]).length?`<div class="edsec">Powers <small>once per ball</small></div>${m.powers.map((o,i)=>edCard(m,'powers.'+i,PWN[o.pw]||'Power','pw',`<div class="edhint">${({my:'Random award: draw 2, \u22121 warning, +20K bonus or a free Nudge.',kb:'Removes 2 warnings.',pf:'Objectives score double for the rest of the ball.'})[o.pw]||''}</div>`)).join('')}`:''}<div class="edsec">Extra ball</div>${edCard(m,'el','Light extra ball','eb','<div class="edhint">Step 1. Stays lit for the rest of this machine.</div>')}<div class="edarr">\u25bc</div>${edCard(m,'eb','Collect extra ball','eb','<div class="edhint">Step 2. Gives the player one more ball on this machine.</div>')}
 <div class="edsec">Finale</div>${edCard(m,'wz','Wizard Mode','wz',`<div class="edhint">Opens after multiball and ${m.modes.length===1?'the mode':m.modes.length===2?'both modes':'all '+m.modes.length+' modes'}.</div>`)}
 ${ED.stats&&ED.stats[m.name]?`<p class="edfoot">Bots average <b>${PF(+ED.stats[m.name].avg)}</b> points here, over ${ED.stats[m.name].plays} player-games.</p>`:''}
 <div class="edbtns"><button class="hb" data-ed="dupm">Duplicate machine</button>${CFG.machines.length>3?'<button class="hb" data-ed="delm">Delete machine</button>':''}<button class="hb" data-ed="resetm">Reset to default</button></div>`}
function edDeckHtml(){const d=CFG.deck;const row=(f,l,sub,min,max)=>`<div class="eddk"><span>${l}<small>${sub}</small></span><div class="edstep"><button data-ed="deck" data-f="${f}" data-d="-1" ${d[f]<=min?'disabled':''}>\u2212</button><b>${d[f]}</b><button data-ed="deck" data-f="${f}" data-d="1" ${d[f]>=max?'disabled':''}>+</button></div></div>`;
 const total=d.copies*SHOTS.length+d.nudge+d.lazarus+d.ret;
 return `<div class="edsec">Deck <small>${total} cards</small></div>
 ${row('copies','Copies of each shot',`${SHOTS.length} shots`,3,12)}${row('nudge','Nudge','wild',0,10)}${row('lazarus','Lazarus','\u22122 warnings',0,10)}${row('ret','Return Lane','\u22121 warning',0,10)}
 <div class="edsec">Players</div>${row('hand','Hand size','refill to',4,8)}${row('balls','Balls per machine','plus extra balls',2,5)}
 <p class="edfoot">Pop Bumpers add 2 warnings; Spinner, Drop Targets and Orbits add 1. A Nudge or Lazarus taken from the Market costs 2 draws.</p>`}
function editorHtml(){
 const tabs=CFG.machines.map((m,i)=>`<button class="${ED.mi===i?'on':''}" data-ed="tab" data-i="${i}">${esc(m.name)}</button>`).join('')+`<button class="${ED.mi==='deck'?'on':''}" data-ed="tab" data-i="deck">Deck &amp; rules</button>`;
 const body=ED.mi==='deck'?edDeckHtml():edMachHtml(CFG.machines[ED.mi],ED.mi);
 return `<div class="hw edw"><div class="edhead"><button class="hb edback" data-ed="back">\u2039 Menu</button><h1 class="ttl">Machine editor</h1></div>
 <p class="sub">Edits save on this phone and apply to your next game. Online, everyone plays the host's machines.</p>
 <div class="edtabs">${tabs}</div>
 <button class="hb pri" data-ed="test" ${ED.running?'disabled':''}>${ED.running?`Testing\u2026 ${ED.prog}%`:'Test with bots'}<small>${ED.running?'':'60 quick nights'}</small></button>
 ${body}
 <div class="edsec">Share or back up</div>
 <div class="edbtns"><button class="hb" data-ed="copy">Copy settings</button><button class="hb" data-ed="paste">Paste settings</button></div>
 ${ED.paste?`<textarea id="edpaste" class="namein edta" placeholder="Paste settings here"></textarea><div class="edbtns"><button class="hb pri" data-ed="pastego">Load these settings</button><button class="hb" data-ed="pastecancel">Cancel</button></div>`:''}
 <button class="hb edreset" data-ed="resetall">Reset everything to default</button></div>`}
function edRender(){const y=$('home').scrollTop;showHome('editor');$('home').scrollTop=y}
function edChanged(m){if(ED.stats&&m)delete ED.stats[m.name];edSave()}
function edClick(b){const a=b.dataset.ed,k=b.dataset.k,i=+b.dataset.i;const m=typeof ED.mi==='number'?CFG.machines[ED.mi]:null;
 if(a==='back'){ED.pick=null;showHome('main');return}
 if(a==='tab'){ED.mi=b.dataset.i==='deck'?'deck':i;ED.pick=null;showHome('editor');$('home').scrollTop=0;return}
 if(a==='pick'){ED.pick=ED.pick===k?null:k;edRender();return}
 if(a==='addshot'){const o=edGet(m,k);if(o.r.length<5)o.r.push(b.dataset.t);if(o.r.length>=5)ED.pick=null;edChanged(m);edRender();return}
 if(a==='rmshot'){const o=edGet(m,k);if(o.r.length>1)o.r.splice(i,1);edChanged(m);edRender();return}
 if(a==='pts'){const o=edGet(m,k);o.p=Math.max(1,Math.min(100,o.p+(+b.dataset.d)));edChanged(m);edRender();return}
 if(a==='addlock'){const n=m.locks.length;m.locks.push({n:'Lock '+(n+1),r:m.locks.length?m.locks[n-1].r.slice(0,3):['SC','LR'],p:Math.min(60,4+2*n)});edChanged(m);edRender();return}
 if(a==='rmlock'){m.locks.splice(i,1);edChanged(m);edRender();return}
 if(a==='addmode'){m.modes.push({n:'New mode',r:['LO','RO','SP'],p:6,bx:false});edChanged(m);edRender();return}
 if(a==='rmmode'){if(m.modes.length>1)m.modes.splice(i,1);edChanged(m);edRender();return}
 if(a==='bx'){m.modes[i].bx=b.checked;edChanged(m);return}
 if(a==='dupm'){const c=JSON.parse(JSON.stringify(m));c.name=(m.name+' copy').slice(0,24);CFG.machines.push(c);ED.mi=CFG.machines.length-1;edSave();showHome('editor');$('home').scrollTop=0;return}
 if(a==='delm'){if(CFG.machines.length>3&&confirmDel()){CFG.machines.splice(ED.mi,1);ED.mi=0;edSave();showHome('editor')}return}
 if(a==='resetm'){const d=DEF_M.find(x=>x.name===m.name)||DEF_M[Math.min(ED.mi,DEF_M.length-1)];CFG.machines[ED.mi]=machToCfg(d);edChanged(m);edRender();toast('Machine reset');return}
 if(a==='deck'){const f=b.dataset.f,lim={copies:[3,12],nudge:[0,10],lazarus:[0,10],ret:[0,10],hand:[4,8],balls:[2,5]}[f];CFG.deck[f]=Math.max(lim[0],Math.min(lim[1],CFG.deck[f]+(+b.dataset.d)));ED.stats=null;edSave();edRender();return}
 if(a==='copy'){const txt=JSON.stringify(CFG);if(navigator.clipboard)navigator.clipboard.writeText(txt).then(()=>toast('Settings copied. Paste them to Claude or a friend.'),()=>{ED.paste=true;edRender();setTimeout(()=>{const t=$('edpaste');if(t){t.value=txt;t.select()}},0)});else{ED.paste=true;edRender();setTimeout(()=>{const t=$('edpaste');if(t){t.value=txt;t.select()}},0)}return}
 if(a==='paste'){ED.paste=true;edRender();setTimeout(()=>$('edpaste')&&$('edpaste').focus(),0);return}
 if(a==='pastecancel'){ED.paste=false;edRender();return}
 if(a==='pastego'){let c=null;try{c=JSON.parse($('edpaste').value)}catch(e){}if(!validCfg(c)){toast('Those settings didn\u2019t look right');return}setCfg(c);applyCfg(c);edSave();ED.paste=false;ED.stats=null;ED.mi=0;showHome('editor');toast('Settings loaded');return}
 if(a==='resetall'){if(!window.confirm||window.confirm('Reset all machines and deck settings to the defaults?')){setCfg(defCfg());edSave();ED.stats=null;ED.mi=0;showHome('editor');toast('Back to the default machines')}return}
 if(a==='test'){edTest();return}}
function confirmDel(){return !window.confirm||window.confirm('Delete this machine?')}
// bots-only test nights, run in small chunks so the screen stays responsive
function edTest(N=60){
 if(ED.running)return;edSave();ED.running=true;ED.prog=0;edRender();
 const keep={S,render,toast,schedule,set:store.set};let pending=null;
 render=function(){};toast=function(){};schedule=function(f){pending=f};store.set=function(){};
 const acc={};const tally=()=>{const m=mach();const a=acc[m.name]=acc[m.name]||{plays:0,pts:0,jp:0,c:{}};
  for(const p of S.players){a.plays++;a.pts+=p.ms;for(const o of m.obj){if(!o.jp&&(p.done[o.id]||p.ever&&p.ever[o.id]||o.mb&&p.mbCount))a.c[o.id]=(a.c[o.id]||0)+1}a.jp+=p.jpN||0}};
 const _c=E.complete;E.complete=function(p,o){const r=_c(p,o);if(r&&o.jp)p.jpN=(p.jpN||0)+1;return r};
 let n=0;
 const finish=()=>{setS(keep.S);render=keep.render;toast=keep.toast;schedule=keep.schedule;store.set=keep.set;E.complete=_c;
  ED.stats={};for(const k in acc){const a=acc[k];const st={plays:a.plays,avg:(a.pts/a.plays).toFixed(1),jp:a.jp/a.plays};for(const id in a.c)st[id]=Math.round(100*a.c[id]/a.plays);
   const m=M.find(x=>x.name===k);if(m)m.obj.forEach(o=>{if(!o.jp&&st[o.id]==null)st[o.id]=0});ED.stats[k]=st}
  ED.running=false;edRender();toast('Test done: '+N+' bot nights')};
 const chunk=()=>{try{const t0=Date.now();
  while(n<N&&Date.now()-t0<40){
   setS({phase:'play',order:shuffle(M.map((_,i)=>i)).slice(0,3),mi:-1,players:[],log:[],deck:[],disc:[],row:[],lane:[],laneV:[],cur:0,takes:0,warn:0,pot:0,flips:0,sel:[],tut:false,tutSeen:{}});
   NAMES.slice(1,4).forEach((nm,i)=>S.players.push({name:nm,color:PCOL[i],bot:true,lp:0,wins:0,hand:[],ms:0,done:{},mbLeft:0,ballsLeft:BALLS,taken:0}));
   pending=null;startMachine();let g=0;
   while(S.phase!=='over'&&g<100000){g++;if(S.phase==='between'){tally();S.players.forEach(p=>p.jpN=0);startMachine();continue}const f=pending;pending=null;if(f)f();else break}
   if(S.phase==='over')tally();n++}
  ED.prog=Math.round(100*n/N);const btn=document.querySelector('[data-ed="test"]');if(btn)btn.firstChild.textContent=`Testing\u2026 ${ED.prog}%`;
  if(n<N)setTimeout(chunk,0);else finish()}catch(e){console.error(e);finish();toast('Test stopped: '+e.message)}};
 setTimeout(chunk,30)}

// ---- input
const mine=()=>myTurnNow()?cur():null;
function toggleSel(z,i){const k=S.sel.findIndex(x=>x.z===z&&x.i===i);if(k>=0)S.sel.splice(k,1);else S.sel.push({z,i});snd('click');render()}
// v0.58 tilt guard: after a tilt, while the ball ends or the bonus counts, during another player's turn and while an objective's cards
// are still flying, a hand tap does nothing (no wasted Return Lane / Lazarus / Nudge). The engine refuses those plays too (cardUseWhy).
function handLocked(){return S.phase!=='play'||!myTurnNow()||S.lzAsk||S.recap||((S.tilted||S.tiltWait)&&!S.trim)||Date.now()<(ui.objAnimUntil||0)||!!document.querySelector('.bcnt')}
$('hand').addEventListener('click',e=>{const b=e.target.closest('.cardx');const p=mine();if(!b||!p||handLocked()||b.classList.contains('hghost'))return;const i=+b.dataset.i;
 if((p.hand[i]==='RL'||p.hand[i]==='LZ')&&!S.sel.length&&!cardUseWhy(p,{z:'h',i})){act('rl',{z:'h',i});return}toggleSel('h',i)});
$('app').addEventListener('click',e=>{if(S.phase==='play'&&S.sel&&S.sel.length&&!e.target.closest('#hand,#selbar,#modal')){S.sel=[];render()}});
$('objs').addEventListener('scroll',e=>{if(e.target.classList&&e.target.classList.contains('chs'))ui.chScrollAt=Date.now()},true); // swiping a step row is not a tap
$('objs').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('.tile.chain.ready,.chm.rdy[data-id]')){e.preventDefault();e.target.click()}});
$('objs').addEventListener('click',e=>{if(e.target.closest('.chs')&&Date.now()-(ui.chScrollAt||0)<350)return;const b=e.target.closest('.tile.ready');const p=mine();if(!b||!p||busy())return;
 // v0.58: jackpot and super both ready: the step card says which one (a tap elsewhere on the row does nothing)
 if(b.classList.contains('pick')){const st=e.target.closest('.chm.rdy[data-id]');if(st)shootObj(st.dataset.id);return}shootObj(b.dataset.id)});
$('lineup').addEventListener('click',e=>{const b=e.target.closest('.cardx');const p=mine();if(!b||!p||busy())return;if(b.id==='deckBtn')act('takeDeck');else act('takeRow',+b.dataset.r)});
$('flipBtn').addEventListener('click',()=>{const p=mine();if(!p)return;act('flip')});
$('mainBtn').addEventListener('click',()=>{const p=mine();if(!p)return;
 if(myTurnNow()&&S.takes>0){if(!busy())act('takeDeck');return}
 const ending=S.drained||S.tiltWait||S.anyTime;if(ending&&!S.trim&&readyObjs(p).length){ui.ecAfter=0;ui.modal='endconfirm';showModal();return}
 act(ending?'end':'drain')});
$('skipBtn').addEventListener('click',()=>{ffStart();if(NET.srv&&NET.room){NET.room.cmd({t:'skip'});NET.skipping=true;S.skip=true;render();return}S.skip=true;render();schedule(botStep,40)});
$('selbar').addEventListener('click',e=>{const b=e.target.closest('[data-s]');const p=mine();if(!b||!p)return;const a=b.dataset.s;
 if(a==='cancel'){S.sel=[];render()}else if(a==='use'){if(!cardUseWhy(p,S.sel[0]))act('rl',S.sel[0]);else{S.sel=[];render()}}else act('disc',S.sel.slice())});
$('lane').addEventListener('click',()=>{const p=mine();if(!p||!myTurnNow()||!canFlip())return;act('flip')});
$('players').addEventListener('click',e=>{const bb=e.target.closest('[data-bb]');if(!bb)return;e.stopPropagation();(bb.dataset.bb==='map'?$('mapBtn'):$('menuBtn')).click()},true);
$('players').addEventListener('click',e=>{if(e.target.closest('.weye')){const w=NET.wl||[];const q=(NET.nq||[]).map(x=>x.nm);toast((w.length?'Watching: '+w.join(', '):'Nobody is watching')+(q.length?`. Up next: ${q.join(', ')}, who play${q.length>1?'':'s'} your next game.`:''));return}const b=e.target.closest('[data-pl]');if(!b)return;ui.modal='board:'+b.dataset.pl;showModal()});
$('mapBtn').addEventListener('click',()=>{if(S.phase==='setup')return;ui.modal='map';showModal()});
$('menuBtn').addEventListener('click',()=>{if(S.phase==='setup')return;ui.modal='menu';showModal()});
$('steps').addEventListener('click',e=>{if(e.target.closest('[data-cover]'))botCover()});
$('recapc').addEventListener('click',()=>{$('recapc').hidden=true});
$('pass').addEventListener('click',e=>{if(!e.target.closest('[data-pass]'))return;S.passTo=null;render()});
$('coach').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;if(b.dataset.c==='skip'){S.tut=false;S.tips=false;NET.tipsL=false;NET.tutL=false;SET.tutDone=true;saveSet()}else{const k=coachKey();if(k)S.tutSeen[S.cur+k]=1}render()});
addEventListener('resize',()=>{layoutHand();renderCoach()});
$('mbox').addEventListener('input',e=>{if(e.target.id==='fbtext'&&ui.fb){ui.fb.text=e.target.value;const sb=document.querySelector('#mbox [data-a=fbsend]');if(sb)sb.disabled=!(ui.fb.rating||ui.fb.text.trim())}});
$('mbox').addEventListener('click',e=>{
 const ft=e.target.closest('[data-ft]');if(ft){const k=ft.dataset.ft,f=frPrefs();f[k]=!f[k];if(k==='free'&&f.free)f.ask=true;if(ACCT.user)ACCT.user.fprefs=f;showModal();
  acctPost('/api/me/fprefs',{[k]:f[k],...(k==='free'&&f.free?{ask:true}:{})}).then(j=>{if(j&&j.user){ACCT.user=j.user;if(ui.modal==='settings')showModal()}else toast('Couldn\u2019t save that. Try again in a moment.')}).catch(()=>toast('Couldn\u2019t save that. Try again in a moment.'));return}
 const t=e.target.closest('[data-t]');if(t){SET[t.dataset.t]=!SET[t.dataset.t];saveSet();if(t.dataset.t==='bigUI')fitZoom();showModal();if(S.phase!=='setup')render();return}
 const sp=e.target.closest('[data-sp]');if(sp){SET.speed=sp.dataset.sp;saveSet();if(NET.srv&&NET.room)NET.room.cmd({t:'speed',v:SET.speed});showModal();if(S.phase!=='setup')render();return}
 const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;const p=cur&&S.players?cur():null;
 if(trophyClick(a,b))return; // trophies
 if(odClick(a,b))return; // Open Doors
 if(a==='acctdelete'){if(confirm('Delete your League Night account? Your name and sign-in are removed. This can\u2019t be undone.'))acctPost('/api/me/delete').then(()=>{ACCT.signedIn=false;ACCT.user=null;toast('Account deleted');setTimeout(()=>location.reload(),800)});return}
 if(a==='ecshoot'){ui.modal=null;showModal();ui.ecKey=ecBall();shootObj(b.dataset.id);ecReopen();return} // Sam: shoot as many as you like from the pop-up, then end the ball
 if(a==='ecclose'){ui.ecKey=null;ui.ecAfter=0;clearTimeout(ui.ecT);ui.modal=null;showModal();return}
 if(a==='csgo'||a==='csback'){ui.modal=null;store.set('ln_save',null);setS({phase:'setup'});if(a==='csgo')csPlay();else showHome('tourcs');return}
 if(a==='tourgo'||a==='tourback'||a==='tourmapgo'){const k=S.tour&&S.tour.city;ui.modal=null;store.set('ln_save',null);setS({phase:'setup'});if(a==='tourgo'&&k){ui.tourCity=k;tourPlay(k)}else if(a==='tourmapgo')tourOpen();else{ui.tourCity=k;showHome('tourcity')}return}
 if(a==='signin'){signIn();return} // Sign in to post it, on a results screen
 if(a==='inappcopy'){const t=location.origin+location.pathname,ok=()=>{toast('Link copied. Open Safari or Chrome and paste it.');b.textContent='Copied!'};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,()=>{selInapp()})}else selInapp()}catch(e){selInapp()}
  function selInapp(){const el=document.querySelector('#mbox .inapl');if(!el)return;const r=document.createRange();r.selectNodeContents(el);const sl=getSelection();sl.removeAllRanges();sl.addRange(r);try{document.execCommand('copy');ok()}catch(e){toast('Press and hold the link to copy it')}}return}
 if(a==='fbopen'){ui.fbWhere=null;ui.fb=ui.fb||{rating:0,cat:'',text:''};ui.modal='feedback';render();showModal();return}
 if(a==='fbrate'||a==='fbcat'){const f=ui.fb;const t=$('fbtext');if(t)f.text=t.value;if(a==='fbrate')f.rating=+b.dataset.v;else f.cat=f.cat===b.dataset.v?'':b.dataset.v;render();showModal();return}
 if(a==='fbsend'){fbSend();return}
 if(a==='fullnight'){ui.modal=null;store.set('ln_save',null);setS({phase:'setup'});if(!startServerSolo(3))newGame(['You'],3);return}
 if(a==='bankgo'){const id=ui.bankId,bt=b.dataset.bt||null;ui.modal=null;showModal();const p=mine();if(p&&!busy()){if(bt)act('obj',id,ui.bankPref==='choose'?'bank':null,bt);else act('obj',id,ui.bankPref==='choose'?'bank':undefined)}return}
 if(a==='nudgego'){const id=ui.bankId;ui.modal=null;showModal();const p=mine();if(p&&!busy())act('obj',id);return}
 if(a==='ecend'){ui.ecKey=null;ui.ecAfter=0;clearTimeout(ui.ecT);ui.modal=null;showModal();if(mine())act('end');return}
 if(a==='abandon'){const hum=NET.mode&&S.players?S.players.filter(p=>p.pid&&!p.left).length:0;
  const msg=!NET.mode||hum<=1?'Leave this game for good? It won\u2019t be saved.':NET.ranked?'Leave this ranked game? A bot finishes for you, you get last place, your rating drops, and it counts as a game you left.':'Leave this game? A bot takes your seat so the others can finish.';
  if(!confirm(msg))return;clearTimeout(timer);ui.modal=null;showModal();
  if(NET.mode){const r=NET.room;if(r)r.cmd({t:'leave'});setTimeout(()=>{netLeave();setS({phase:'setup'});showHome('main')},200)}else{store.set('ln_save',null);setS({phase:'setup'});showHome('main')}
  track('quit',{why:'left',machine:S.cm?S.cm.name:'',mode:gameMode()});return}
 if(a==='dailyopen'){openDaily();return}
 if(a==='odback'){const sl=S.daily&&S.daily.slug;clearTimeout(timer);ui.modal=null;store.set('ln_save',null);setS({phase:'setup'});showHome('main');openOD(sl);return} // from a try's result to the live board
 if(a==='dsend'){dailySubmit();return}
 if(a==='dailyresume'){const sv=dailySaved(ui.daily&&ui.daily.day);if(!sv)return;if(NET.mode)netLeave();ui.modal=null;showModal();setS(sv);$('home').hidden=true;render();return}
 if(a==='weekopen'){ui.chTab='week';openDaily();return}
 if(a==='chtab'){ui.chTab=b.dataset.v;showModal();return}
 if(a==='weekplay'){startWeekly();return}
 if(a==='pastday'){ui.dayView={day:b.dataset.v};showModal();chGet('/api/daily?day='+b.dataset.v).then(j=>{ui.dayView=j;chRefresh()}).catch(e=>softErr(e,'pastday'));return}
 if(a==='pastback'){ui.dayView=null;showModal();return}
 if(a==='pastweek'){ui.weekView={week:b.dataset.v};showModal();chGet('/api/weekly?week='+b.dataset.v).then(j=>{ui.weekView=j;chRefresh()}).catch(e=>softErr(e,'pastweek'));return}
 if(a==='weekback'){ui.weekView=null;showModal();return}
 if(a==='dailyplay'){if(ui.daily&&!(ui.daily.me&&ui.daily.me.done)&&dailySaved(ui.daily.day)&&!confirm('Play a practice game? Your unfinished official try will be lost.'))return;startDaily();return}
 if(a==='lbtab'){ui.lbTab=b.dataset.v;showModal();return}
 if(a==='fadd'){friendPost('add',{id:+b.dataset.id}).then(()=>{if(ui.modal==='profile')openProfile(+b.dataset.id);else{showModal();if(S.phase!=='setup')render()}});return}
 if(a==='faddcode'){const c=($('fcodeIn').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length<4){toast('Enter a friend code');return}friendPost('add',{code:c});return}
 if(a==='facc'||a==='fdec'||a==='frem'){const id=+b.dataset.id;if(a==='frem'&&!confirm('Remove this friend?'))return;friendPost(a==='facc'?'accept':a==='fdec'?'decline':'remove',{id}).then(()=>{if(ui.modal==='profile')openProfile(id)});return}
 if(a==='fcopy'){const link=location.origin+'/league-night/?friend='+SOC.code+(SOC.linkK?'&k='+SOC.linkK:'');shareLink('Add me on League Night: '+link,link,'Link copied');return}
 if(a==='fcode'){if(SOC.code)copyText(SOC.code,'Friend code copied');return}
 if(a==='fblock'){if(!confirm('Block this player? They can\u2019t send you friend requests or invites, and won\u2019t show up in your Live now.'))return;friendPost('block',{id:+b.dataset.id}).then(()=>{toast('Blocked');ui.modal='friends';showModal()});return}
 if(a==='funblock'){friendPost('unblock',{id:+b.dataset.id});return}
 if(a==='frep'){const why=prompt('What\u2019s wrong? (for example an offensive name)');if(why==null)return;acctPost('/api/report',{id:+b.dataset.id,reason:why}).then(j=>toast(j.error||'Thanks, the report was sent'));return}
 if(a==='shareres'){shareNight();return}
 if(a==='pushon'){pushEnable();return}
 if(a==='pushoff'){pushDisable();return}
 if(a==='watch'){watchTable(b.dataset.code,b.dataset.nm);return}
 if(a==='fjoin'){watchTable(b.dataset.code,b.dataset.nm,true);return}
 if(a==='fnext'){watchTable(b.dataset.code,b.dataset.nm,'next');return} // LN-205
 if(a==='pubjoin2'){joinTable(b.dataset.code);return}
 if(a==='prof'){openProfile(+b.dataset.id);return}
 if(a==='fslow'){const to=+b.dataset.id;if(NET.mode&&!confirm('Leave the game you\u2019re in?'))return;if(NET.mode)netLeave();ui.modal=null;showModal();
  ui.slowHrs=ui.slowHrs||12;NET.slowWant=ui.slowHrs;NET.myName=(ACCT.user&&ACCT.user.name)||NET.myName||'Player';if(PUSH.ok&&!PUSH.on)pushEnable();
  NET.rdyWant=1;netConnect(genCode(),true).then(ok=>{NET.rdyWant=0;if(ok)acctPost('/api/invite',{to,room:NET.code}).then(j=>toast(j.error||'Invite sent. They can join any time.'))});return}
 if(a==='finv'){if(NET.pty){const fid=+b.dataset.id;ptyInvite(fid,(SOC.friends.find(f=>f.id===fid)||{}).name||'your friend');return}acctPost('/api/invite',{to:+b.dataset.id,room:NET.code}).then(j=>toast(j.error||'Invite sent'));return}
 if(a==='fparty'){const id=+b.dataset.id,nm=b.dataset.nm||'your friend';ui.modal=null;showModal();if(tnGet().ps.length){showHome('tonight');toast('Take the people on this phone out of their seats to invite friends');return}tonightParty(()=>ptyInvite(id,nm));return} // LN-209: invite from the Friends sheet at any time
 if(a==='lgnear'){findNear();return}
 if(a==='lgopen'){openLeague(b.dataset.slug);return}
 if(a==='lgjoin'){joinLeague();return}
 if(a==='lgleave'){if(!confirm('Leave this league?'))return;acctPost('/api/league/leave',{slug:ui.lgSlug}).then(()=>{socialLoad();openLeague(ui.lgSlug)});return}
 if(a==='close'){ui.modal=null;showModal();if(S.phase!=='setup')render()}
 else if(a==='mboard'){openBoard(b.dataset.k)}
 else if(a==='mbtab'){ui.mbTab=b.dataset.k;showModal()}
 else if(/^ini/.test(a)){iniAct(a)}
 else if(a==='recapok'){act('recapok')}
 else if(a==='lzuse'&&S.lzAsk){act('lzuse')}
 else if(a==='lzno'&&S.lzAsk){act('lzno')}
 else if(a==='next'){if(NET.srv&&NET.room)NET.room.cmd({t:'next'});else if(NET.mode!=='guest'&&S.phase==='between')startMachine()}
 else if(a==='psolo'){pwGo()}
 else if(a==='soloback'){soloBackGo()}
 else if(a==='again'&&NET.pok&&NET.srv&&NET.room&&NET.lobOwner===NET.myId){NET.room.cmd({t:'again'})} // LN-202: the host starts the party; the table moves everyone to it
 else if(a==='again'&&NET.soloGame&&!S.daily&&!NET.pok){ui.modal=null;const nb=S.players.filter(p=>p.bot&&!p.left).length||ui.homeBots,tn=NET.soloSet&&NET.soloSet.tn;netLeave();setS({phase:'setup'});if(tn){showHome('play');return}if(!startServerSolo(nb))newGame(['You'],nb)} // a Tonight night goes back to the Tonight card, as on the phone
 else if(a==='again'&&NET.srv&&NET.room){if(NET.lobOwner&&NET.lobOwner!==NET.myId&&(!NET.soloGame||NET.pok)){NET.room.cmd({t:'again'});ui.againAsked=Date.now();toast('Asked the host for a rematch');render()}else{ui.modal=null;ui.againAsked=0;NET.room.cmd({t:'again'});showHome('lobby')}}
 else if(a==='again'){ui.modal=null;const wasNet=!!NET.mode;netLeave();setS({phase:'setup'});showHome(wasNet?'main':'play')}
 else if(a==='home'){clearTimeout(timer);ui.modal=null;if(NET.mode){if(NET.pok&&NET.room&&!NET.spec)NET.room.cmd({t:'leave'});netLeave(S.phase!=='over');setS({phase:'setup'});showHome('main');return}if(S.phase==='play'||S.phase==='between')store.set('ln_save',S);setS({phase:'setup'});showHome('main')}
 else if(a==='map'||a==='rules'||a==='settings'||a==='stats'){ui.modal=a;showModal()}
 else if(a==='intronext'||a==='introback'){ui.intro=(ui.intro||0)+(a==='intronext'?1:-1);showModal()}
 else if(a==='introdone'){ui.modal=null;render()}
  else if(a==='introrules'){ui.modal='rules';showModal()}
 else if(a==='introskip'){ui.modal=null;S.tut=false;S.tips=false;NET.tipsL=false;if(NET.mode==='guest')NET.tutL=false;SET.tutDone=true;saveSet();render()}
 else if(a==='tutor'){SET.tutDone=false;saveSet();ui.modal=null;showModal();toast('The tutorial will run next game.')}});
$('home').addEventListener('input',e=>{const i=e.target.dataset.pn;if(i!=null)ui.passNames[+i]=e.target.value;
 const t=e.target;if(ui.home==='editor'&&typeof ED.mi==='number'){const m=CFG.machines[ED.mi];
  if(t.dataset.edn){const o=edGet(m,t.dataset.edn);o.n=t.value.slice(0,28);edSave(true)}
  else if(t.dataset.edm){const old=m.name;m.name=t.value.slice(0,24)||'Machine';if(ED.stats&&ED.stats[old]){ED.stats[m.name]=ED.stats[old];delete ED.stats[old]}edSave(true);const tb=document.querySelector(`.edtabs [data-i="${ED.mi}"]`);if(tb)tb.textContent=m.name}}});
$('home').addEventListener('change',e=>{const t=e.target;if(t.dataset.ed==='bx'&&typeof ED.mi==='number'){CFG.machines[ED.mi].modes[+t.dataset.i].bx=t.checked;edChanged(CFG.machines[ED.mi])}});
$('home').addEventListener('click',e=>{
 if(cClick(e,e.target.closest('[data-h]')))return;
 const pb=e.target.closest('[data-pb]');if(pb){if(pb.disabled)return;ui.passBots=+pb.dataset.pb;showHome('cpeople');return}
 const nn=e.target.closest('[data-nnm]');if(nn){ui.netNm=+nn.dataset.nnm;ui.netMs=(ui.netMs||[]).slice(0,ui.netNm);showHome('lobby');return}
 const nms=e.target.closest('[data-nms]');if(nms&&!nms.disabled){const i=+nms.dataset.nms,l=ui.netMs=ui.netMs||[];const k=l.indexOf(i);if(k>=0)l.splice(k,1);else if(l.length<(ui.netNm||3))l.push(i);showHome('lobby');return}
 const nb=e.target.closest('[data-nb]');if(nb){ui.netBots=+nb.dataset.nb;if(NET.srv&&NET.room)NET.room.cmd({t:'bots',n:ui.netBots});showHome('lobby');netSync();return}
 const eb=e.target.closest('[data-ed]');if(eb&&ui.home==='editor'){if(eb.dataset.ed==='bx')return;edClick(eb);return}
 const b=e.target.closest('[data-h]');if(!b)return;const a=b.dataset.h;snd('click');
 if(a==='back')showHome('main');
 else if(a==='addp'){if(ui.passNames.length>=4)return;ui.passNames.push('Player '+(ui.passNames.length+1));if(ui.passNames.length+ui.passBots>4)ui.passBots=4-ui.passNames.length;showHome('cpeople')}
 else if(a==='remp'){if(ui.passNames.length<=1)return;ui.passNames.pop();if(ui.passNames.length+ui.passBots<2)ui.passBots=2-ui.passNames.length;showHome('cpeople')}
 else if(a==='online'){ui.pubT=null;showHome('online');loadTables()}
 else if(a==='friends'){ui.modal='friends';showModal();socialLoad()}
 else if(a==='watch'){watchTable(b.dataset.code,b.dataset.nm)}else if(a==='fjoin'){watchTable(b.dataset.code,b.dataset.nm,true)}else if(a==='fnext'){watchTable(b.dataset.code,b.dataset.nm,'next')}
 else if(a==='fhinv'){const id=+b.dataset.id,nm=b.dataset.nm||'your friend';if(NET.srv&&NET.room&&NET.pty){ptyInvite(id,nm);return}if(tnGet().ps.length){showHome('tonight');toast('Take the people on this phone out of their seats to invite friends');return}tonightParty(()=>ptyInvite(id,nm))} // LN-210: Invite from home
 else if(a==='pubjoin2'){joinTable(b.dataset.code)}
 else if(a==='leagues'){ui.near=null;ui.modal='leagues';showModal()}
 else if(a==='invitef'){ui.modal='friends';showModal();socialLoad()}
 else if(a==='quick'||a==='pubhost'||a==='pubjoin'){const ne=$('netName'),nm=cleanName(ACCT.signedIn&&ACCT.user&&ACCT.user.name||(ne?ne.value:NET.myName));if(!nm){toast('Enter your name first');ne&&ne.focus();return}NET.myName=nm;store.set('ln_name',nm);
  if(a==='pubjoin'){joinTable(b.dataset.code);return}
  if(a==='pubhost'){joinTable(genCode(),{host:true,pub:true});return}
  fetch('/api/tables').then(r=>r.json()).then(j=>{const t=(j.tables||[]).filter(x=>x.humans+x.bots<4).sort((x,y)=>x.bots-y.bots||y.humans-x.humans)[0];
   if(t)joinTable(t.code);else joinTable(genCode(),{host:true,pub:true})}).catch(()=>toast('Can\u2019t reach the game server'))}
 else if(a==='play')showHome('play');
 else if(a==='toplay')showHome('play');
 else if(a==='netresume'){netResumeHost()}
 else if(a==='netrejoin'){const so=savedOnline();if(so.guest){if(so.guest.solo&&!NET.myName)NET.myName=(ACCT.user&&ACCT.user.name)||'You';if(!NET.myName){showHome('online');return}NET.tutL=false;NET.tipsL=false;NET.tutSeenL={};NET.introShown=true;NET.code=so.guest.code;netConnect(so.guest.code,false)}}
 else if(a==='editor'){ED.mi=0;ED.pick=null;showHome('editor');$('home').scrollTop=0}
 else if(a==='nethost'||a==='netjoin'){const ne=$('netName'),nm=cleanName(ACCT.signedIn&&ACCT.user&&ACCT.user.name||(ne?ne.value:NET.myName));if(!nm){toast('Enter your name first');ne&&ne.focus();return}NET.myName=nm;store.set('ln_name',nm);NET.tutL=!SET.tutDone;NET.tipsL=NET.tutL;NET.tutSeenL={};NET.introShown=false;
  if(a==='nethost'){if(ui.slowHrs&&SITE&&SRV_URL){if(!ACCT.signedIn){toast('Sign in on the home screen to host a take-your-time game');return}NET.slowWant=ui.slowHrs;if(PUSH.ok&&!PUSH.on)pushEnable()}NET.rdyWant=1;netConnect(genCode(),true).then(()=>{NET.rdyWant=0})}else{const c=($('netCode').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length<3){toast('Enter the game code');$('netCode').focus();return}NET.code=c;netConnect(c,false)}}
 else if(a==='netshare')netShare();
 else if(a==='netstart'){if(NET.srv&&NET.room){NET.room.cmd({t:'start',bots:ui.netBots,nm:ui.netNm||3,ms:(ui.netMs||[]).slice(0,ui.netNm||3)})}else if(NET.mode==='host'&&netLobbyPlayers().length+ui.netBots>=2)netStart()}
 else if(a==='netback'){const solo=!!NET.soloWant;NET.soloTok=(NET.soloTok||0)+1;netLeave();NET.fail=false;showHome(solo?'play':'online')}
 else if(a==='tuttoggle'){SET.tutDone=!SET.tutDone;saveSet();showHome('main')}
 else if(a==='daily')openDaily();
 else if(a==='odopen')openOD(b.dataset.slug); // the Open Doors card on the home screen
 else if(a==='tour'||a==='tourmap')tourOpen();
 else if(a==='tourcity'){if(!b.dataset.k)return;ui.tourCity=b.dataset.k;showHome('tourcity');$('home').scrollTop=0}
 else if(a==='tourgo')tourPlay(ui.tourCity||tourGet().at);
 else if(a==='tourreplay'){const k=ui.tourCity,s=tourCityS(k);if(!confirm('Replay the '+tCity(k).name+' season from night 1?'))return;const w=s.won,tr=s.tries;tourGet().c[k]={night:0,pts:{},sc:{},log:[],qual:null,tries:tr||0,won:w||0};tourSave();showHome('tourcity')}
 else if(a==='tourreset'&&!isTester()){toast('Starting over opens with the new City Tour, coming soon.')}
 else if(a==='tourreset'){if(confirm('Start the whole City Tour over? Trophies and standings are cleared.')){TOUR=tourNew();tourSave();showHome('tour')}}
 else if(a==='tourbench')showHome('tourbench');
 else if(a==='fbhome'){ui.fbWhere=b.dataset.w||'home';ui.fb=ui.fb||{rating:0,cat:'',text:''};ui.modal='feedback';showModal()}
 else if(a==='slowopen'){joinTable(b.dataset.v)}
 else if(a==='slowhide'){e.stopPropagation&&e.stopPropagation();acctPost('/api/slow/hide',{code:b.dataset.v}).then(()=>{ui.slowG=(ui.slowG||[]).filter(g=>g.code!==b.dataset.v);showHome(ui.home)})}
 else if(a==='lobclose'){if(!confirm('Close this lobby? Anyone who joined is sent back to the menu.'))return;NET.room&&NET.room.cmd({t:'close'})}
 else if(a==='testbench'){store.set('ln_tb',true);track('testbench',{});showHome('testbench')}
 else if(a==='tourpin')tourPin(b.dataset.k);
 else if(a==='tourintro')tourIntro(()=>showHome('tour'));
 else if(a==='tourtest'){const t=tourGet();t.testAll=!t.testAll;tourSave();showHome('tour')}
 else if(a==='tourcs'){showHome('tourcs');$('home').scrollTop=0}
 else if(a==='csgo')csPlay();
 else if(a==='tourhard')tourHard();
 else if(a==='discard'){if(confirm('Discard the saved game?')){store.set('ln_save',null);showHome('main')}}
 else if(a==='discardnet'){store.set('ln_guest',null);try{localStorage.removeItem('ln_guest')}catch(e){}showHome('main')}
 else if(a==='resume'){const sv=store.get('ln_save',null);if(sv&&sv.players){setS(sv);S.passTo=S.passTo??null;$('home').hidden=true;render();if(S.phase==='play'&&cur().bot)schedule(botStep,600)}}
 else if(a==='signin'){location.href='/api/auth/google/start?return='+encodeURIComponent(location.pathname)}
 else if(a==='signout'){acctPost('/api/auth/signout').then(()=>{ACCT.signedIn=false;ACCT.user=null;NET.myId=store.get('ln_pid','')||NET.myId;if(!/^p/.test(NET.myId)){NET.myId='p'+Math.random().toString(36).slice(2,10);store.set('ln_pid',NET.myId)}toast('Signed out');showHome('main')})}
 else if(a==='acctini'){iniOpen(true)}
 else if(a==='acctname'){const n=prompt('Your name (shown to other players)',ACCT.user?ACCT.user.name:'');if(n&&n.trim())acctPost('/api/me/name',{name:n}).then(j=>{if(j.user){ACCT.user=j.user;NET.myName=j.user.name;store.set('ln_name',j.user.name);toast('Name changed');showHome('main')}})}
 else if(a==='install'){if(INSTALL){INSTALL.prompt();INSTALL.userChoice.finally(()=>{INSTALL=null;showHome('main')})}}
 else if(a==='iostip'){SET.iosTipOff=true;saveSet();showHome('main')}
 else if(a==='mboard'){openBoard(b.dataset.k);return}
 else if(a==='mhist'){openBoard(b.dataset.k);ui.mbTab='mine';showModal();return} // History on a machine panel: the board's Your scores tab
 else if(a==='mbtab'){ui.mbTab=b.dataset.k;showModal();return}
 else if(a==='leaders'){ui.lb=null;ui.modal='leaders';showModal();fetch('/api/leaderboard').then(r=>r.json()).then(j=>{ui.lb=j;if(ui.modal==='leaders')showModal()}).catch(()=>{ui.lb={err:1};showModal()})}
 else if(a==='collection')openCollection();
 else if(a==='trophycase')openCase(); // trophies: the menu's Trophies tile opens the trophy case (Sam)
 else if(a==='rules'||a==='settings'||a==='stats'||a==='changes'){ui.modal=a;showModal()}});
hot?.snapshot?.(()=>S);
// ---- player account (Google sign-in on flippergames.ca; optional)
const SITE=/(^|\.)flippergames\.ca$/.test(location.hostname);
const ACCT={signedIn:false,user:null,google:false,checked:false};
function acctApply(){if(ACCT.signedIn&&ACCT.user){NET.myId='u'+ACCT.user.id;if(!NET.myName||NET.myName===store.get('ln_name',''))NET.myName=ACCT.user.name}}
function acctLoad(){if(!SITE)return;fetch('/api/me',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{Object.assign(ACCT,{signedIn:!!j.signedIn,user:j.user||null,google:!!j.google,checked:true});acctApply();if(!j.signedIn&&store.get('ln_fpend',''))setTimeout(friendPending,800);syncCollectibles();claimHold();testerClaim();if(ACCT.signedIn&&!TOUR_ON&&!tourProg())tourPull().then(ch=>{if(ch&&tourProg()&&!$('home').hidden&&(ui.home||'main')==='main')showHome('main')});socialLoad().then(friendPending);pushCheck();if(ACCT.signedIn)leaguePending();
  if(SIGNIN_R&&!ui.signinDoneR){ui.signinDoneR=1;signInDone(SIGNIN_R)}
  if(!$('home').hidden)showHome(ui.home||'main');if(ACCT.signedIn)loadSlow()}).catch(e=>softErr(e,'acctLoad'))}
// back from Google: take ?signin= off the address at once, so a saved or home screen link never carries it (signInDone reads it)
const SIGNIN_R=(()=>{try{const q=new URLSearchParams(location.search),r=q.get('signin');if(r){q.delete('signin');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}return r||''}catch(e){return ''}})();
// a private tester link (/league-night/?tester=CODE): whoever signs in with it can play the locked machines
try{const q=new URLSearchParams(location.search),c=q.get('tester');if(c){store.set('ln_tester',c.slice(0,16));q.delete('tester');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}}catch(e){}
function testerClaim(){const c=store.get('ln_tester','');if(!c)return;if(!ACCT.signedIn){afterOpening(()=>setTimeout(()=>toast('Sign in from the menu to turn on your tester access'),600));return}
 acctPost('/api/me/tester',{code:c}).then(j=>{store.set('ln_tester','');if(j&&j.user&&j.user.tester){ACCT.user.tester=true;toast('Tester access on: the newest machines are unlocked');if(!$('home').hidden)showHome(ui.home||'main')}else toast((j&&j.error)||'That tester link didn\u2019t work')}).catch(e=>softErr(e,'tester'))}
function acctHtml(){if(!SITE||!ACCT.checked||!ACCT.google&&!ACCT.signedIn)return '';
 if(ACCT.signedIn)return `<div class="acct">Signed in as <b>${esc(ACCT.user.name)}</b> \u00b7 Initials <button class="lnk" data-h="acctini">${esc(ACCT.user.initials||'set them')}</button> \u00b7 ${ACCT.user.credits||0} credit${ACCT.user.credits===1?'':'s'} \u00b7 <button class="lnk" data-h="acctname">Change name</button> \u00b7 <button class="lnk" data-h="signout">Sign out</button></div>`;
 return `<button class="instb gsign" data-h="signin"><span class="gg">G</span>Sign in with Google<small>Optional. Keeps your name and lets you rejoin games from any phone.</small></button>`}
// One sign-in button for every "sign in to ..." note (Sam, Dec 24: the daily said "sign in" with nothing to tap).
// Every data-a/data-h="signin" button in the app goes through one capture-phase listener, so it works on any screen or overlay.
function signInBtn(t){return SITE&&!ACCT.signedIn?`<button class="sgnb" data-a="signin"><span class="gg">G</span>${esc(t||'Sign in with Google')}</button>`:''}
// Messenger, Facebook, Instagram and other in-app browsers: Google refuses sign-in there ("Error 403: disallowed_useragent")
// and their cookies aren't the phone browser's, so say so before sending anyone to Google (v0.57)
const IN_APP_UA=/FBAN|FBAV|FB_IAB|FBIOS|FB4A|MessengerForiOS|Messenger|Instagram|Snapchat|musical_ly|TikTok|BytedanceWebview|LinkedInApp|\bLine\/|; wv\)/i;
function signIn(){if(IN_APP_UA.test(navigator.userAgent||'')){track('signin',{inapp:1});ui.modal='inapp';showModal();return}
 const wk=(S.daily&&S.daily.kind==='week'&&S.phase==='over')||(ui.modal==='daily'&&ui.chTab==='week');
 const back=ui.modal==='od'?'od:'+(ui.odSlug||'flippins'):ui.modal==='daily'||(S.daily&&S.phase==='over')?(wk?'week':'daily'):'';store.set('ln_sback',{m:back,t:Date.now()});
 track('signin',{from:back||ui.modal||ui.home||'',pwa:isStandalone()?1:0});flushEv(true);
 location.href='/api/auth/google/start?return='+encodeURIComponent(location.pathname)}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-a="signin"],[data-h="signin"],[data-a="trosignin"]');if(!b)return;e.preventDefault();e.stopPropagation();signIn()},true);
// back from Google: say so, refresh today's board (the server moves a guest's daily try to the account on this fetch)
// and reopen the challenge screen the player signed in from. Signed in at Google but still signed out here: explain why.
function signInDone(r){const sb=store.get('ln_sback',null);store.set('ln_sback',null);const fresh=sb&&Date.now()-sb.t<20*60e3;
 const tried=sb&&Date.now()-sb.t<10*60e3; // a sign-in started from this phone in the last 10 minutes (an old ?signin=ok in a saved link is not one)
 if(ACCT.signedIn){toast(`Signed in as ${ACCT.user.name}`);track('signin',{ok:1,pwa:isStandalone()?1:0});ui.claimSeen=0;
  loadDaily();loadWeekly();if(fresh&&sb.m&&/^od:/.test(sb.m)&&S.phase!=='play'){openOD(sb.m.slice(3));return}if(fresh&&sb.m&&S.phase!=='play'){ui.chTab=sb.m==='week'?'week':'day';if(S.daily&&S.phase==='over')setS({phase:'setup'});openDaily()}return}
 track('signin',{ok:0,r:String(r).slice(0,8),pwa:isStandalone()?1:0});
 if(!tried)return; // never prompt about sign-in on page load (Sam): only right after a real attempt
 if(r==='ok'){ui.modal='signinhelp';showModal()}else if(r==='cancelled')afterOpening(()=>toast('Sign-in cancelled.'));else afterOpening(()=>toast('Sign-in didn\u2019t work. Try again?'))}
// a home screen app (Android) can finish Google sign-in in a browser tab on top: check again when the player comes back
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||!SITE||ACCT.signedIn)return;const sb=store.get('ln_sback',null);
 if(sb&&Date.now()-sb.t<20*60e3)fetch('/api/me',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{if(j&&j.signedIn&&!ACCT.signedIn){Object.assign(ACCT,{signedIn:true,user:j.user,google:!!j.google,checked:true});acctApply();signInDone('ok');if(!$('home').hidden)showHome(ui.home||'main')}}).catch(e=>softErr(e,'signinBack'))});
function acctPost(path,body){return fetch(path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})}).then(r=>r.json())}
setTimeout(acctLoad,0);
// ---- stats, collectibles and analytics (flippergames.ca only)
const EVQ=[];let EVT=0;
function devId(){const d=store.get('ln_pid','');return /^p[a-z0-9]+$/.test(d)?d:null}
RC.v=APP_V;RC.dev=devId;RC.on=SITE;RC.scr=()=>ui.modal?'modal:'+ui.modal:$('home').hidden?'table':'home:'+(ui.home||'main');
function track(t,d){if(!SITE||ui.mini)return;EVQ.push({t,d:d||{}});if(EVQ.length>=20)flushEv();else if(!EVT)EVT=setTimeout(flushEv,8000)}
function flushEv(beacon){clearTimeout(EVT);EVT=0;if(!EVQ.length)return;const body=JSON.stringify({dev:devId(),v:APP_V,events:EVQ.splice(0,40)});
 try{if(beacon&&navigator.sendBeacon){navigator.sendBeacon('/api/ev',new Blob([body],{type:'application/json'}));return}fetch('/api/ev',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body}).catch(()=>{})}catch(e){}} // offline: dropped quietly
// ---- every finished game's score per machine, kept on this device (works offline and in the artifact)
function histAll(){return store.get('ln_hist',{})||{}}
function histAdd(mn,e){const h=histAll();const l=h[mn]=h[mn]||[];l.unshift({...e,t:Date.now()});if(l.length>30)l.length=30;store.set('ln_hist',h)}
// ---- end of every machine: a short GAME OVER beat, then the match, before the results (Sam, Dec 23)
function matchOf(p){if(!p||!S.match||S.match.mi!==S.mi||S.daily)return false;const i=S.players.indexOf(p);return !!(S.match.p[i]&&S.match.p[i].hit)}
function matchStrip(){const m=S.match;if(!m||m.mi!==S.mi||S.daily)return '';const hit=S.players.filter(matchOf);
 const mine=hit.filter(p=>NET.mode?p.pid===NET.myId:!p.bot);
 return `<div class="mstrip"><span class="mnum">MATCH <b>${m.n}0</b></span><span>${hit.length?hit.map(p=>esc(p.name)).join(' & ')+' matched'+(mine.length?(ACCT.signedIn?' \u00b7 +1 credit':' \u00b7 sign in to keep credits'):''):'No match this time'}</span></div>`}
function beatKey(){return (ui.gid||'g')+':'+S.mi+':'+S.phase.slice(0,1)}
function beatRun(){const k=beatKey();if(ui.beatDone===k)return false;
 if(ui.beatKey!==k){ui.beatKey=k;beatStart()}return true}
function beatEnd(){const el=$('gobeat');if(el)el.remove();clearInterval(ui.beatSpin);(ui.beatT||[]).forEach(clearTimeout);ui.beatT=[];ui.beatDone=ui.beatKey;
 if(iniNeeded())iniOpen(false);render()}
function beatStart(){const old=$('gobeat');if(old)old.remove();(ui.beatT||[]).forEach(clearTimeout);ui.beatT=[];
 const quick=SET.speed==='instant',showMatch=S.match&&S.match.mi===S.mi&&!S.daily;
 const el=document.createElement('div');el.id='gobeat';el.className='gob';el.setAttribute('role','status');
 el.innerHTML=`<div class="gobin"><div class="gobs gobgo"><div class="gobt">GAME OVER</div><div class="gobm">${esc(mach().name)}</div></div>${showMatch?`<div class="gobs gobmt" hidden><div class="gobt sm">MATCH</div><div class="gobn"><b id="gobnum">00</b></div>
  <div class="gobp">${S.players.map((p,i)=>`<div class="gobr" data-i="${i}"><i class="dot" style="background:${p.color}"></i><span>${esc(p.name)}</span><b>${p.bot?'\u2013':S.match.p[i].d+'0'}</b><em></em></div>`).join('')}</div><div class="gobc" id="gobc"></div></div>`:''}<small class="gobskip">tap to skip</small></div>`;
 el.addEventListener('click',()=>beatEnd());document.body.appendChild(el);requestAnimationFrame(()=>el.classList.add('in'));
 if(quick){ui.beatT.push(setTimeout(beatEnd,250));return}
 snd('click');
 const t1=1500;
 if(!showMatch){ui.beatT.push(setTimeout(beatEnd,t1));return}
 // new look: the match spins on the machine's own era panel (EM: the number in the GAME OVER window)
 const eraM=!matchMedia('(prefers-reduced-motion: reduce)').matches?1:2,tLand=t1+(eraM?2200:1300);
 ui.beatT.push(setTimeout(()=>{const g=el.querySelector('.gobgo'),m=el.querySelector('.gobmt');if(g)g.hidden=true;if(m)m.hidden=false;let n=0;const num=$('gobnum');
  if(eraM&&m){const w=document.createElement('div');w.className='erafx gobera';w.dataset.era=eraOf();w.setAttribute('aria-hidden','true');const h=document.createElement('div');h.className='erahost';w.appendChild(h);m.querySelector('.gobn').replaceWith(w);eraTiming(1,eraM===2);
   const hit=S.players.filter(matchOf),mine=hit.filter(p=>NET.mode?p.pid===NET.myId:!p.bot);
   eraPanel(eraOf(),h,{machine:mach().name,players:Math.min(4,S.players.length),balls:Math.min(5,BALLS)}).show({t:'match',n:S.match.n*10,matched:hit.map(p=>p.name),credit:mine.length&&ACCT.signedIn?'+1 credit':'',hold:3000}).catch(e=>reportErr('era',e));return}
  ui.beatSpin=setInterval(()=>{n=(n+1)%10;if(num)num.textContent=n+'0';},70)},t1));
 ui.beatT.push(setTimeout(()=>{clearInterval(ui.beatSpin);const num=$('gobnum');if(num){num.textContent=S.match.n+'0';num.classList.add('land')}
  const hit=S.players.filter(matchOf);el.querySelectorAll('.gobr').forEach(r=>{const p=S.players[+r.dataset.i];if(matchOf(p)){r.classList.add('hit');r.querySelector('em').textContent='MATCH!'}});
  const mine=hit.filter(p=>NET.mode?p.pid===NET.myId:!p.bot);const c=$('gobc');
  if(c)c.textContent=hit.length?(mine.length?(ACCT.signedIn?'+1 credit!':'Sign in to keep credits'):hit.map(p=>p.name).join(' & ')+' matched'):'No match';
  if(hit.length)snd('knock');else snd('click');},tLand));
 ui.beatT.push(setTimeout(beatEnd,tLand+1500))}
// ---- initials, set once per account, entered like a real machine: flippers change the letter, the middle button enters
const INI_L='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function iniNeeded(){return SITE&&ACCT.signedIn&&ACCT.user&&!ACCT.user.initials&&!ui.iniAsked&&!S.daily&&!S.tutGame&&localHumans().length>0} // not after a daily or weekly run or the tutorial game: those don't go on machine boards
function iniOpen(edit){ui.iniAsked=1;ui.ini={l:[0],i:0,edit:!!edit};ui.modal='initials';if(edit)showModal();else render()}
function iniHtml3(){const v=ui.ini;return [0,1,2].map(i=>`<b class="${i===v.i?'on':''}${i>v.i?' off':''}">${i<=v.i?INI_L[v.l[i]||0]:'_'}</b>`).join('')}
function initialsHtml(){if(!ui.ini)ui.ini={l:[0],i:0};return{k:'initials',h:`<div class="bh">Enter your initials</div><div class="bb inib">
 <p>For the high score boards, like a real machine. You only do this once.</p><div class="inid" aria-live="polite">${iniHtml3()}</div>
 <div class="inibtn"><button class="inif l" data-a="inil" aria-label="Previous letter">\u25C0</button><button class="inie" data-a="inie">ENTER</button><button class="inif r" data-a="inir" aria-label="Next letter">\u25B6</button></div>
 <p class="inihelp">Flipper buttons change the letter \u00b7 Enter moves on \u00b7 keys: \u2190 \u2192 Enter, or type</p>
 <div class="btns"><button class="alt" data-a="inib">Back</button><button class="alt" data-a="inilater">Later</button></div></div>`}}
function iniAct(a,ch){const v=ui.ini;if(!v)return;
 if(a==='inil')v.l[v.i]=((v.l[v.i]||0)+25)%26;else if(a==='inir')v.l[v.i]=((v.l[v.i]||0)+1)%26;
 else if(a==='type'){v.l[v.i]=INI_L.indexOf(ch);a='inie'}
 if(a==='inib'){if(v.i>0){v.l.length=v.i;v.i--}}
 if(a==='inie'){if(v.i<2){v.i++;v.l[v.i]=0}else{const t=v.l.map(x=>INI_L[x]).join('');ui.modal=null;ui.ini=null;
   acctPost('/api/me/initials',{initials:t}).then(j=>{if(j&&j.user){ACCT.user=Object.assign(ACCT.user||{},j.user);toast(`Initials set: ${t}`)}else toast('Couldn\u2019t save your initials. Try again from settings.')}).catch(()=>toast('Couldn\u2019t save your initials.'));render();return}}
 if(a==='inilater'){ui.modal=null;ui.ini=null;render();return}
 const d=document.querySelector('#mbox .inid');if(d)d.innerHTML=iniHtml3();else showModal()}
document.addEventListener('keydown',e=>{if(ui.modal!=='initials'||!ui.ini)return;const k=e.key;
 if(k==='ArrowLeft'||k==='Shift'&&e.location===1){iniAct('inil');e.preventDefault()}else if(k==='ArrowRight'||k==='Shift'&&e.location===2){iniAct('inir');e.preventDefault()}
 else if(k==='Enter'||k===' '){iniAct('inie');e.preventDefault()}else if(k==='Backspace'){iniAct('inib');e.preventDefault()}
 else if(/^[a-z]$/i.test(k)){iniAct('type',k.toUpperCase());e.preventDefault()}});
// a guest whose score would make this machine's board gets an invitation to sign in (guest scores don't go on the board)
async function hsInviteCheck(mname){if(!SITE||ACCT.user||!ACCT.checked||S.daily)return;const hs=localHumans();if(!hs.length)return;const best=Math.max(...hs.map(p=>p.ms||0));if(!(best>0))return;
 try{const r=await fetch('/api/mboard?m='+encodeURIComponent(mname)+'&dev='+encodeURIComponent(devId()),{credentials:'same-origin'});if(!r.ok)return;const j=await r.json();const top=j.top||[];const rank=1+top.filter(t=>t.score>=best).length;
  if(rank<=10){ui.hsInvite={m:mname,score:best,rank};store.set('ln_hold',{m:mname,score:best,t:Date.now()});render()}}catch(e){softErr(e,'hsInvite')}}
function hsInviteHtml(slim){const v=ui.hsInvite;if(!v||v.m!==bName(mach())||ACCT.user)return '';
 if(slim)return `<div class="hsinv slim"><span>\u{1F3C6} ${PF(v.score,v.m)} would be <b>#${v.rank}</b> on the board</span>${signInBtn('Sign in to post')}</div>`;return `<div class="hsinv">\u{1F3C6} ${PF(v.score,v.m)} would be <b>#${v.rank}</b> on the ${esc(v.m)} board. ${signInBtn('Sign in to post it')}<small>We’ll hold this score for a day while you sign in.</small></div>`}
// a held guest score goes on the board once they sign in (the server finds this phone's game and moves it to the account)
function claimHold(){const h=store.get('ln_hold',null);if(!h||!ACCT.signedIn)return;store.set('ln_hold',null);if(Date.now()-h.t>864e5)return;
 acctPost('/api/claim',{dev:devId(),machine:h.m,score:h.score}).then(j=>{if(j&&j.ok)notify('\u{1F3C6}','On the board',`${PF(h.score,h.m)} on ${h.m}`,()=>openBoard(h.m))}).catch(()=>{})}
// End of a machine: that machine's top 5 right on the results (grand champion, then 2 to 5), and a button
// to the full board (Sam, Dec 24). Fetched once per machine per game, a moment after the result is posted.
const TROPHY='<svg class="tro" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v3a5 5 0 0 1-10 0V3Z" fill="currentColor"/><path d="M7 5H4v1a4 4 0 0 0 4 4M17 5h3v1a4 4 0 0 1-4 4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 13h4v3h-4zM8 19h8v2H8z" fill="currentColor"/></svg>';
function top5Key(mn){return mn+'|'+(S.mseed||'')+'|'+(S.mi||0)}
function fetchTop5(mn){ui.t5=ui.t5||{};const k=top5Key(mn);if(k in ui.t5)return;ui.t5[k]=null;
 setTimeout(()=>Promise.race([ui.lastPost,new Promise(r=>setTimeout(r,4000))]).then(()=>fetch('/api/mboard?m='+encodeURIComponent(mn)+'&dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.t5[k]=j;if(S.phase==='between'||S.phase==='over')showModal()}).catch(()=>{ui.t5[k]={err:1}})),1400)}
// n (results frame): only the top n rows and no button (the High scores pill opens the board); while it loads, n blank rows
// hold the space so nothing moves when the board arrives
function top5Html(m,n){const mn=bName(m);const btn=n?'':`<button class="hsbtn" data-a="mboard" data-k="${esc(mn)}">${TROPHY}<span>All high scores</span></button>`;
 if(!SITE)return btn;fetchTop5(mn);const T=ui.t5&&ui.t5[top5Key(mn)];
 if(n&&(!T||T.err||!T.top||!T.top.length)){const msg=!T?'Loading the board\u2026':T.err?'Board unavailable right now':'No scores yet. Be the first on the board.';
  return `<div class="t5 cpt"><div class="t5h">${TROPHY} ${esc(m.name)} \u00b7 high scores</div>${Array.from({length:n},(_,i)=>`<div class="t5r ph${i?'':' gc'}">${i?'<em>\u00a0</em>':`<span class="t5m">${msg}</span>`}</div>`).join('')}</div>`}
 const ini=r=>esc(r.ini||String(r.name||'???').replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase().padEnd(3,'.'));
 let body;
 if(!T)body='<div class="t5m">Loading the board\u2026</div>';
 else if(T.err)body='<div class="t5m">Board unavailable right now</div>';
 else if(!T.top||!T.top.length)body='<div class="t5m">No scores yet. Be the first on the board.</div>';
 else{const top=T.top.slice(0,n||5);body=top.map((r,i)=>`<div class="t5r${i?'':' gc'}${r.me?' me':''}"><em>${i?i:'GC'}</em><b>${ini(r)}</b><span class="t5n">${esc(r.name)}</span><span class="t5s">${PF(r.score,mn)}</span></div>`).join('')+(!n&&T.rank&&T.rank>5?`<div class="t5m">You\u2019re #${T.rank} of ${T.of} on this machine</div>`:'')}
 // v0.62 (LN-106): on the compact end-of-night board the rank line added a row and made a 3-machine night scroll on phones; it rides in the header there
 const rk=n&&T&&T.top&&T.top.length&&T.rank&&T.rank>n?` <span class="t5rk">\u00b7 you #${T.rank}</span>`:'';
 return `<div class="t5${n?' cpt':''}"><div class="t5h">${TROPHY} ${esc(m.name)} \u00b7 high scores${rk}</div>${body}${btn}</div>`}
function openBoard(mn){ui.mbName=mn;ui.mb=null;ui.mbTab='board';ui.modal='mboard';showModal();if(!SITE)return;
 fetch('/api/mboard?m='+encodeURIComponent(mn)+'&dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.mb=j;if(ui.modal==='mboard')showModal()}).catch(()=>{ui.mb={err:1};if(ui.modal==='mboard')showModal()})}
function boardHtml(){const mn=ui.mbName,l=histAll()[mn]||[],best=l.reduce((b,x)=>!b||x.s>b.s?x:b,null);
 const day=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'});const ML={tour:'City Tour',solo:'vs bots',pass:'pass & play',online:'online',ranked:'ranked',daily:'daily'};
 const ini=n=>esc(String(n||'???').replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase().padEnd(3,'.'));const iniR=r=>r.ini?esc(r.ini):ini(r.name);
 // the machine's own high score display: grand champion, then high scores 1 to 4, then the rest of the top 10
 const M2=ui.mb;let disp;
 if(!SITE)disp=`<div class="hsd"><div class="hsl">HIGH SCORES</div><div class="hsm">Sign-in boards live on flippergames.ca</div></div>`;
 else if(!M2)disp=`<div class="hsd"><div class="hsl">HIGH SCORES</div><div class="hsm blink">LOADING\u2026</div></div>`;
 else if(M2.err)disp=`<div class="hsd"><div class="hsl">HIGH SCORES</div><div class="hsm">NO CONNECTION</div></div>`;
 else if(!M2.top||!M2.top.length)disp=`<div class="hsd"><div class="hsl">GRAND CHAMPION</div><div class="hsm">YOUR NAME HERE</div><div class="hss">be the first on the board</div></div>`;
 else{const T=M2.top,g=T[0];
  disp=`<div class="hsd"><div class="hsl">GRAND CHAMPION</div><div class="hsg${g.me?' me':''}"><b>${iniR(g)}</b><span>${PF(g.score,mn)}</span></div><div class="hsn">${esc(g.name)} \u00b7 ${day(g.ts)}</div>
   ${T.length>1?`<div class="hsl">HIGHEST SCORES</div>${T.slice(1,5).map((r,i)=>`<div class="hsr${r.me?' me':''}"><em>${i+1}</em><b>${iniR(r)}</b><span>${PF(r.score,mn)}</span></div>`).join('')}`:''}
   ${T.length>5?`<div class="hsrest">${T.slice(5).map((r,i)=>`<div class="hsr sm${r.me?' me':''}"><em>${i+5}</em><b>${iniR(r)}</b><span>${PF(r.score,mn)}</span></div>`).join('')}</div>`:''}</div>
   <div class="hsnames">${T.map((r,i)=>`<span${r.me?' class="me"':''}>${i?i:'GC'} ${esc(r.name)}</span>`).join('')}</div>
   ${M2.rank&&M2.rank>T.length?`<p class="lbnote">You're #${M2.rank} of ${M2.of} on this machine.</p>`:''}${!ACCT.signedIn?'<p class="lbnote">Sign in to put your initials on the board. Guest scores stay on this device.</p>'+signInBtn():''}`}
 const SV=M2&&M2.mine&&M2.mine.n?M2.mine:null;
 const spark=pts=>{if(pts.length<2)return '';const mx=Math.max(...pts),mn0=Math.min(...pts),W=260,H=46;const xy=pts.map((v,i)=>[(i/(pts.length-1))*W,H-4-((v-mn0)/((mx-mn0)||1))*(H-8)]);return `<svg class="mbspark" viewBox="0 0 ${W} ${H}" aria-label="Your last ${pts.length} scores, oldest to newest"><polyline points="${xy.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${xy.map(p=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" fill="currentColor"/>`).join('')}</svg>`};
 const lb=t=>`<b${String(t).length>11?' class="lng"':''}>${t}</b>`; // long numbers (billions) a size smaller so they fit the row
 const srvMine=SV?`<div class="mbstats"><div><small>BEST</small>${lb(PF(SV.best,mn))}</div><div><small>AVERAGE</small>${lb(PF(Math.round(SV.avg*4)/4,mn))}</div><div><small>GAMES</small><b>${SV.n}</b></div></div>${spark(SV.last.slice(0,10).map(x=>x.s).reverse())}<div class="rsub">Your last ${Math.min(SV.last.length,10)} game${SV.last.length>1?'s':''} \u00b7 every device</div><div class="rboard sm">${SV.last.slice(0,10).map(x=>`<div class="rrow${x.s===SV.best?' me':''}"><span class="rpl">${x.pl||''}</span><span class="rnm">${day(x.t)} <small>${esc(ML[x.m]||x.m||'')}</small></span><span class="rsc">${PF(x.s,mn)}</span></div>`).join('')}</div>`:'';
 const mine=srvMine||(l.length?`${spark(l.slice(0,10).map(x=>x.s).reverse())}<div class="mbbest"><small>YOUR BEST</small>${lb(PF(best.s,mn))}<span>${day(best.t)}${best.pl?' \u00b7 '+['','1st','2nd','3rd','4th'][best.pl]+' of '+best.n:''}</span></div>
  <div class="rsub">Your last ${Math.min(l.length,10)} game${l.length>1?'s':''}</div><div class="rboard sm">${l.slice(0,10).map(x=>`<div class="rrow${x===best?' me':''}"><span class="rpl">${x.pl||''}</span><span class="rnm">${day(x.t)} <small>${esc(ML[x.m]||x.m||'')}${x.who?' \u00b7 '+esc(x.who):''}</small></span><span class="rsc">${PF(x.s,mn)}</span></div>`).join('')}</div>`
  :'<p class="lbnote">'+(ACCT.signedIn?'No scores on this machine yet. Your games show up here after each one.':'You haven\u2019t played this machine on this device yet. Sign in to keep your scores from every device.')+'</p>');
 const ttl=ED2.find(d=>d.board===mn)?ED2.find(d=>d.board===mn).name:mn,cls=ED2_BY[mn]?' \u00b7 CLASSIC':'';
 const tab=ui.mbTab==='mine'?'mine':'board';const tabs=`<div class="seg mbtabs" role="tablist"><button role="tab" aria-selected="${tab==='board'}" class="${tab==='board'?'on':''}" data-a="mbtab" data-k="board">Board</button><button role="tab" aria-selected="${tab==='mine'}" class="${tab==='mine'?'on':''}" data-a="mbtab" data-k="mine">Your scores</button></div>`;
 return{k:'mboard'+(M2?1:0)+tab,h:`<div class="bh rhd"><small>HIGH SCORES${cls}</small>${esc(ttl)}<button data-a="close">Close</button></div><div class="bb">${tabs}${tab==='board'?disp:mine}</div>`}}
// LN-101: the end screen's board waits for this post, so a new best shows there (ui.lastPost)
const PQ_KEY='ln_postq'; // LN-142: results that couldn't be sent (no signal) wait here and go once the signal is back
const sendResult=r=>fetch('/api/results',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({dev:devId(),r})}).then(x=>{if(!x.ok&&x.status>=500)throw new Error('server '+x.status);return x});
function pqAdd(r){const q=store.get(PQ_KEY,[]);q.push(r);store.set(PQ_KEY,q.slice(-60))}
function pqFlush(){if(!SITE||navigator.onLine===false)return;const q=store.get(PQ_KEY,[]);if(!q.length)return;store.set(PQ_KEY,[]);q.forEach(r=>{sendResult(r).catch(()=>pqAdd(r))})}
try{addEventListener('online',()=>setTimeout(pqFlush,1500));setTimeout(pqFlush,5000)}catch(e){}
function postResult(r){if(!SITE)return;r=Object.assign({at:Date.now()},r);if(navigator.onLine===false){pqAdd(r);return}try{ui.lastPost=sendResult(r).catch(()=>pqAdd(r))}catch(e){pqAdd(r)}}
const localHumans=()=>(S.players||[]).filter(p=>!p.bot&&(!NET.mode||p.pid===NET.myId));
const PLAY_BOTS_ONLINE=true; // LN-142 (Dec 29): games against bots run on the game server again, with an offline fallback
const gameMode=()=>NET.mode?'online':(S.players||[]).filter(p=>!p.bot).length>1?'pass':'solo';
const MYCOL=store.get('ln_col',{});
const colInfo=k=>COLLECTIBLES.find(c=>c.k===k);
function openCollection(){ui.ms=null;ui.modal='collection';showModal();if(ACCT.signedIn)getJSON('/api/me/stats').then(j=>{if(!j)return;ui.ms=j;(j.collected||[]).forEach(r=>{if(!MYCOL[r.k])MYCOL[r.k]=r.ts});store.set('ln_col',MYCOL);if(ui.modal==='collection')showModal()})}
// trophies (src/ui/trophies.js)
initWallTop5({esc,PF,site:SITE,signedIn:()=>ACCT.signedIn,devId,hist:histAll,trophy:TROPHY});
initFlyer();
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('home').hidden&&ui.home==='machines'&&ui.cMach&&!$('modal').classList.contains('open')){const x=document.querySelector('.fpop .fx');if(x)x.click()}});
initTrophies({esc,PF,ACCT,ui,showModal,toast,acctPost,col:()=>MYCOL,site:SITE,openProfile,openCollection,shareToast,isDesktop,inClaude:IN_CLAUDE});
initOpenDoors({esc,PF,ACCT,ui,showModal,toast,signInBtn,openLeague,startTry:startOd,practise:odPractise,site:SITE&&!!SRV_URL,home:()=>{if(!$('home').hidden&&ui.home==='main'&&S.phase==='setup')homeKeep(()=>showHome('main'))}});
const colVis=()=>COLLECTIBLES.filter(c=>!c.tour||tourOn()||store.get('ln_tb',false)||MYCOL[c.k]);
function gotCollectibles(keys){const fresh=keys.filter(k=>colInfo(k)&&!MYCOL[k]);if(!fresh.length)return;fresh.forEach(k=>MYCOL[k]=Date.now());store.set('ln_col',MYCOL);
 fresh.forEach((k,i)=>setTimeout(()=>colToast(colInfo(k)),900+i*3200));
 if(ACCT.signedIn)acctPost('/api/collect',{keys:fresh}).catch(()=>{});track('collect',{keys:fresh})}
function notify(icon,small,big,onTap,cls,ms){document.querySelectorAll('.coltoast').forEach(x=>x.remove());const t=document.createElement('div');t.className='coltoast'+(cls?' '+cls:'');t.innerHTML=`<i>${icon}</i><span><small>${esc(small)}</small><b>${esc(big)}</b></span>`;
 t.onclick=()=>{t.remove();if(onTap)onTap()};document.body.appendChild(t);requestAnimationFrame(()=>t.classList.add('in'));
 setTimeout(()=>{t.classList.remove('in');setTimeout(()=>t.remove(),400)},ms||2800)}
function colToast(c){notify(c.m?'\u2726':'\u2605','Collectible earned',c.n,()=>{ui.ms=null;ui.modal='collection';showModal()},c.m?'wz':'')}
function syncCollectibles(){if(!ACCT.signedIn)return;acctPost('/api/collect',{keys:Object.keys(MYCOL)}).then(j=>{(j.collected||[]).forEach(r=>{if(!MYCOL[r.k])MYCOL[r.k]=r.ts});store.set('ln_col',MYCOL)}).catch(e=>softErr(e,'collect'))}
// Called from render: notices game milestones once each and reports them.
function statsWatch(){
 if(NET.spec)return;
 if(!S.players||!S.phase||S.phase==='setup')return;
 // LN-101: the game's seed is part of the id, so playing the same machine again with the same names is a new game and its
 // score is posted (before, a Quick Play replay looked like the last game and was skipped)
 const gid=(NET.code||'local')+':'+(S.mseed??'')+':'+(S.order||[]).join('')+':'+S.players.map(p=>p.name).join('|');
 if(S.phase==='play'&&S.mi===0&&!(cur().taken)&&ui.gid!==gid){ui.gid=gid;ui.gseed=S.mseed;ui.g0=Date.now();ui.seenRec=S.lastRec?S.lastRec.n:0;ui.seenM={};track('start',{mode:gameMode(),humans:S.players.filter(p=>!p.bot).length,bots:S.players.filter(p=>p.bot).length})}
 // a name change mid-game (a bot takes a seat) keeps what was already recorded; a different game starts over
 shBase();
 if(ui.gid!==gid){const same=ui.gseed===S.mseed;ui.gid=gid;ui.gseed=S.mseed;ui.g0=same&&ui.g0||Date.now();ui.seenRec=S.lastRec?S.lastRec.n:0;ui.seenM=same&&ui.seenM||{}}
 // collectibles earned by players on this phone
 const ach=[];localHumans().forEach(p=>Object.keys(p.ach||{}).forEach(k=>ach.push(k)));gotCollectibles(ach);
 // a ball just ended
 const r=S.lastRec;if(r&&r.n!==ui.seenRec){ui.seenRec=r.n;const p=S.players[r.pi];if(p&&localHumans().includes(p))track('ball',{machine:r.mname,ball:r.ball,score:r.obj.reduce((a,x)=>a+x.p,0)+(r.bonus||0),bonus:r.bonus||0,tilt:r.tilt?1:0,objs:r.obj.map(x=>x.id).filter(Boolean),mode:gameMode()})}
 // a machine just ended
 if((S.phase==='between'||S.phase==='over')&&S.res&&!ui.seenM[S.mi]){ui.seenM[S.mi]=1;const mname=bName(mach());
  if(!S.mi)ui.nres=[];(ui.nres=ui.nres||[])[S.mi]={name:mach().name,bn:mname,res:S.res.map(r=>({name:r.name,ms:r.ms,place:r.place,g:r.g,m:matchOf(S.players.find(x=>x.name===r.name))?1:0}))};
  localHumans().forEach(p=>{const rr=S.res.find(x=>x.name===p.name);if(!rr)return;histAdd(mname,{s:p.ms,pl:rr.place,n:S.players.length,m:S.tour?'tour':gameMode(),who:localHumans().length>1?p.name:''});if(!NET.mode&&!S.daily)postResult({kind:'machine',mode:S.tour?'tour':gameMode(),machine:mname,score:p.ms,place:rr.place,players:S.players.length,lp:rr.g,matched:matchOf(p)?1:0});track('machine',{machine:mname,score:p.ms,place:rr.place,players:S.players.length,mode:gameMode()})});
  hsInviteCheck(mname);
  if(S.phase==='over'){const top=Math.max(...S.players.map(q=>q.lp));
   localHumans().forEach(p=>{const place=1+S.players.filter(q=>q.lp>p.lp).length;if(!NET.mode&&!S.tour)postResult({kind:'night',mode:gameMode(),lp:p.lp,place,players:S.players.length,multiballs:p.mbTot||0,wizards:p.wzTot||0})});
   if(NET.mode&&localHumans().length)gotCollectibles(['online']);
   track('end',{nm:S.mnames?S.mnames.length:0,tour:S.tour?1:0,mode:gameMode(),min:Math.round((Date.now()-(ui.g0||Date.now()))/60000),players:S.players.length});flushEv()}}}
try{window.addEventListener('pagehide',()=>{if(S.phase==='play'&&ui.gid){const p=cur();track('quit',{machine:mach().name,mi:S.mi,ball:p?Math.min(p.taken+1,9):0,who:p&&p.bot?'bot':'human',mode:gameMode()})}flushEv(true)});}catch(e){}
setTimeout(()=>track('open',{standalone:isStandalone()?1:0,ios:isIOS()?1:0,android:/android/i.test(navigator.userAgent)?1:0}),500);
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
const PUSH={ok:false,on:false,key:''};
function pushSupported(){return SITE&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window}
function pushCheck(){if(!pushSupported()||!ACCT.signedIn)return;fetch('/api/push/key',{credentials:'same-origin'}).then(r=>r.json()).then(async j=>{PUSH.key=j.key;
 const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();PUSH.on=!!sub&&Notification.permission==='granted';PUSH.ok=true;
 if(sub&&PUSH.on)acctPost('/api/push/sub',{sub:sub.toJSON()}).catch(()=>{});if(['friends'].includes(ui.modal))showModal()}).catch(e=>softErr(e,'push'))}
async function pushEnable(){try{const perm=await Notification.requestPermission();if(perm!=='granted'){toast('Notifications are blocked. You can allow them in your browser\u2019s site settings.');return}
 const reg=await navigator.serviceWorker.ready;const sub=(await reg.pushManager.getSubscription())||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlB64(PUSH.key)});
 const j=await acctPost('/api/push/sub',{sub:sub.toJSON()});if(j.error){toast(j.error);return}PUSH.on=true;toast('Notifications on');showModal()}catch(e){toast('Couldn\u2019t turn on notifications'+(e&&e.message?': '+e.message:''))}}
async function pushDisable(){try{const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(sub){await acctPost('/api/push/unsub',{sub:sub.toJSON()});await sub.unsubscribe()}PUSH.on=false;toast('Notifications off');showModal()}catch(e){}}
function urlB64(s){const p='='.repeat((4-s.length%4)%4);const b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))}
function pushHtml(){if(!SITE||!ACCT.signedIn)return '';
 if(!pushSupported())return isIOS()&&!isStandalone()?'<p class="lbnote pushn">To get notified about invites on iPhone, add League Night to your home screen first (Share, then Add to Home Screen) and open it from there.</p>':'';
 return PUSH.on?`<p class="lbnote pushn">\u{1F514} Notifications are on. <button class="linkb inl" data-a="pushoff">Turn off</button></p>`:`<div class="pushc"><span>\u{1F514} Get a notification when a friend invites you or sends a request</span><button class="fbtn pri" data-a="pushon">Turn on</button></div>`}
try{navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.t==='open'){const u=new URL(e.data.url);openFromUrl(u.searchParams)}})}catch(e){}
async function acctReady(ms=4000){const t=Date.now();while(SITE&&!ACCT.checked&&Date.now()-t<ms)await new Promise(r=>setTimeout(r,100))}
function openFromUrl(q){if(q.get('open')==='league'&&q.get('slug')){openLeague(q.get('slug'));return}if(q.get('open')==='od'){openOD(q.get('slug')||'flippins');return}if(q.get('open')==='daily'){openDaily();return}const j=q.get('join');if(j&&/^[A-Za-z0-9]{3,14}$/.test(j)){acctReady().then(()=>joinTable(j.toUpperCase()));return}if(q.get('open')==='friends'){ui.modal='friends';showModal();socialLoad()}}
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
// ---- daily challenge
function loadDaily(){if(!SITE||!SRV_URL)return Promise.resolve();return fetch('/api/daily?dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.daily=j;if(j&&j.claim&&!ui.claimSeen){ui.claimSeen=1;toast(j.claim==='moved'?'Your daily score from this phone is on the board under your name now':'Your account already has today\u2019s daily try, so this phone\u2019s guest try stays off the board')}if(!$('home').hidden&&ui.home==='main')showHome('main');if(ui.modal==='daily'||S.daily&&S.phase==='over')showModal()}).catch(e=>softErr(e,'loadDaily'))}
setTimeout(loadDaily,900);
function openDaily(){ui.modal='daily';ui.dayView=null;ui.weekView=null;showModal();loadDaily();loadDays();loadWeekly()}
function chGet(u){return fetch(u+(u.includes('?')?'&':'?')+'dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'}).then(r=>r.json())}
function chRefresh(){if(ui.modal==='daily'||S.daily&&S.phase==='over')showModal()}
function loadDays(){if(!SITE)return;chGet('/api/daily/days').then(j=>{ui.days=j.days||[];chRefresh()}).catch(e=>softErr(e,'loadDays'))}
function loadWeekly(){if(!SITE)return;chGet('/api/weekly').then(j=>{if(j&&j.week){ui.weekly=j;chRefresh();if(!$('home').hidden&&ui.home==='main')showHome('main')}}).catch(e=>softErr(e,'loadWeekly'))}
const dShort=d=>new Date(d+'T12:00:00').toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
const lbList=(top,emptyTxt,mn)=>top&&top.length?`<ol class="lb">${top.map(r=>`<li${ACCT.user&&r.uid===ACCT.user.id?' class="me"':''}><span>${esc(r.name)}</span><b>${PF(r.score,mn)}</b></li>`).join('')}</ol>`:`<p class="lbe">${emptyTxt}</p>`;
function pastRows(list,key,act){return list&&list.length?`<div class="pastl">${list.map(d=>`<button class="pastr" data-a="${act}" data-v="${d[key]}"><span class="pd"><b>${key==='week'?'Week of '+dShort(d[key]).replace(/^\w+, /,''):dShort(d[key])}</b><small>${esc(d.machine)} \u00b7 ${d.players} played</small></span><span class="pw">${d.top?`\u{1F3C6} ${esc(d.top.name)} <b>${PF(d.top.score,d.machine)}</b>`:''}${d.me!=null?`<small>you ${PF(d.me,d.machine)}</small>`:''}</span><i>\u203a</i></button>`).join('')}</div>`:'<p class="lbe">Nothing here yet.</p>'}
function pastDayModal(){const D=ui.dayView;if(!D||!D.top)return '<p>Loading\u2026</p>';
 return `<button class="linkb" data-a="pastback">\u2039 Today</button><p class="lbnote">${esc(dShort(D.day))} \u00b7 ${esc(D.machine)} \u00b7 ${D.players} played</p>${D.me&&D.me.done?`<p>Your score: <b>${PF(D.me.score)}</b>${D.me.rank?` \u00b7 <b>#${D.me.rank}</b>`:''}</p>`:''}<h3 class="lbh">Top scores</h3>${lbList(D.top,'No signed-in players that day.')}`}
// the 7 days of a challenge week, each with that day's try (score, practice-free) if there was one
function weekDays(wk){const d=new Date(wk+'T12:00:00Z');return Array.from({length:7},(_,i)=>{const x=new Date(d.getTime()+i*864e5);return x.toISOString().slice(0,10)})}
function weekStrip(wk,runs,today,big){const by={};(runs||[]).forEach(r=>by[r.day]=r);const best=Math.max(-1,...(runs||[]).filter(r=>r.score!=null).map(r=>r.score));
 return `<div class="wstrip${big?' big':''}">${weekDays(wk).map(d=>{const r=by[d],lt='MTWTFSS'[(new Date(d+'T12:00:00Z').getUTCDay()+6)%7];
  const cls=r?(r.score==null?'gone':r.score===best?'best':'done'):d===today?'today':today&&d>today?'later':'miss';
  return `<span class="${cls}"><i>${lt}</i><b>${r?(r.score==null?'\u2013':PK(r.score,ui.wkM)):''}</b></span>`}).join('')}</div>`}
function weekBoard(W,emptyTxt){ui.wkM=W.machine;return W.top&&W.top.length?`<ol class="lb wlb">${W.top.map(r=>`<li${ACCT.user&&r.uid===ACCT.user.id?' class="me"':''}><div class="wlr"><span>${esc(r.name)}</span><b>${PF(r.score,W.machine)}</b></div>${weekStrip(W.week,r.runs,W.current?W.today:null)}</li>`).join('')}</ol>`:`<p class="lbe">${emptyTxt}</p>`}
function weeklyModal(){const W=ui.weekView||ui.weekly;if(!W)return '<p>Loading\u2026</p>';ui.wkM=W.machine;
 if(ui.weekView)return `<button class="linkb" data-a="weekback">\u2039 This week</button><p class="lbnote">Week of ${esc(dShort(W.week))} \u00b7 ${esc(W.machine)} \u00b7 ${W.players} played</p>${W.me&&W.me.best!=null?`<p>Your best: <b>${PF(W.me.best,W.machine)}</b>${W.me.rank?` \u00b7 <b>#${W.me.rank}</b>`:''}</p>${weekStrip(W.week,W.me.runs,null,true)}`:''}<h3 class="lbh">Top scores</h3>${weekBoard(W,'No signed-in players that week.')}`;
 const usedToday=W.me&&W.me.today;
 return `<p class="lbnote">Week of ${esc(dShort(W.week))} \u00b7 ends ${esc(dShort(W.ends))} \u00b7 ${W.players} played</p><div class="dycard wk"><em class="oneball">\u25CF ONE BALL CHALLENGE</em><b>${esc(W.machine)}</b><span>You get a single ball, so make it count. Everyone gets the exact same deck order all week. One official try a day, and your best of the week counts.</span></div>
  ${W.me&&W.me.best!=null?`<p>Your best this week: <b>${PF(W.me.best,W.machine)}</b>${W.me.rank?` \u00b7 <b>#${W.me.rank}</b>`:''}</p>`:''}
  ${weekStrip(W.week,W.me&&W.me.runs,W.today,true)}<p class="lbnote" style="margin-top:4px">${usedToday?'Today\u2019s try is used. Your next one is tomorrow.':'Today\u2019s official try is ready.'}</p>
  <button class="hb pri" data-a="weekplay">${usedToday?'Practice your one ball':'Play your one ball'}<small>${usedToday?'doesn\u2019t count':'today\u2019s official try'}</small></button>
  <h3 class="lbh">This week\u2019s top scores</h3>${weekBoard(W,'No scores yet this week. Be the first!')}
  <h3 class="lbh">Past weeks</h3>${pastRows(W.weeks,'week','pastweek')}
  ${ACCT.signedIn?'':'<p class="lbnote">Sign in to get on the leaderboard.</p>'+signInBtn()}`}
function startWeekly(){if(NET.mode&&!confirm('Leave the game you\u2019re in?'))return;if(NET.mode)netLeave();
 ui.modal=null;showModal();const nm=(ACCT.signedIn&&ACCT.user&&ACCT.user.name)||NET.myName||'You';
 const go=(wk,mi,official,tok)=>{clearTimeout(timer);createGame([{name:nm,bot:false,color:PCOL[0]}],{seed:seedOf('w'+wk),machines:[mi],nm:1,balls:1,mdefs:WEEK_DEFS,daily:{day:wk,kind:'week',official}}); // v0.59: the reworked originals (the server's week list)
  S.dlog=[];S.dtok=tok||null;S.tut=false;S.tips=false;S.tutSeen={};S.tutGame=0;ui.recSeen=0;$('home').hidden=true;render();track('weekly',{official:official?1:0});setTimeout(()=>hero('ONE BALL',official?'Make it count!':'Practice: this one doesn\u2019t count'),400)};
 fetch('/api/weekly/start',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({dev:devId(),nm})}).then(r=>r.json()).then(j=>{if(!j||!j.ok)throw 0;go(j.week,j.mi,j.official,j.tok)})
  .catch(()=>toast('The weekly challenge needs a connection to start.'))}
// ---- Open Doors: a try on one of this week's machines. The server hands out the try (it counts as used from here) and
// its shared shuffle, the phone plays it, and the server replays the taps to check the score (like the daily).
function startOd(slug,slot){if(NET.mode&&!confirm('Leave the game you\u2019re in?'))return;
 acctPost('/api/od/start',{slug,slot}).then(j=>{if(!j||!j.ok){toast((j&&j.error)||'Couldn\u2019t start the try. Check your connection.');loadOD(slug);return}
  const def=odDef(j.key);if(!def){toast('This machine isn\u2019t in this version of the game. Reload to update.');return}
  if(NET.mode)netLeave();ui.modal=null;showModal();clearTimeout(timer);const nm=(ACCT.user&&ACCT.user.name)||'You';
  createGame([{name:nm,bot:false,color:PCOL[0]}],{seed:j.seed,machines:[0],nm:1,mdefs:[def],daily:{day:j.date,kind:'od',official:true,slug:j.slug,slot:j.slot,t:j.try}});
  S.dlog=[];S.dtok=j.tok;S.tut=false;S.tips=false;S.tutSeen={};S.tutGame=0;ui.recSeen=0;$('home').hidden=true;render();track('od',{s:'start',t:j.try,m:j.key});
  setTimeout(()=>hero('OPEN DOORS',`Try ${j.try} of ${OD.tries} \u00b7 make it count`),400)})
  .catch(e=>{softErr(e,'odstart');toast('Couldn\u2019t start the try. Check your connection.')})}
// Practise: the machine on Tonight, as free play (the Machines screen's Play)
function odPractise(k){if(mLocked(k))return;const t=tnGet();t.q=k;t.coin=0;tnSave();ui.modal=null;showModal();showHome('tonight')}
// Today's board with your own score in it: a guest's score is ranked against the signed-in players but isn't on
// the server's list, so it is added in its place, marked, with a nudge to sign in (Sam: "my score shows above but not in the top 5").
function dayTopRows(D,n){const rows=(D.top||[]).map(r=>({name:r.name,score:r.score,me:!!(ACCT.user&&r.uid===ACCT.user.id)}));
 if(D.me&&D.me.done&&!rows.some(r=>r.me)){const at=rows.findIndex(r=>r.score<D.me.score);rows.splice(at<0?rows.length:at,0,{name:ACCT.user?ACCT.user.name:'You',score:D.me.score,me:true,guest:!ACCT.user})}
 return rows.slice(0,n||rows.length).concat(n&&rows.length>n&&!rows.slice(0,n).some(r=>r.me)?rows.filter(r=>r.me):[])}
function dayTopHtml(D,n,empty){const rows=dayTopRows(D,n);return rows.length?`<ol class="lb">${rows.map(r=>`<li${r.me?' class="me"':''}><span>${esc(r.name)}${r.guest?' <small>(not signed in)</small>':''}</span><b>${PF(r.score)}</b></li>`).join('')}</ol>${rows.some(r=>r.guest)?'<p class="lbnote">Sign in to put your score on the board for everyone.</p>'+signInBtn('Sign in to post my score'):''}`:`<p class="lbe">${empty}</p>`}
// an official daily left part way (closed the app, went to the menu) is still saved on this phone: offer to finish it
function dailySaved(day){const sv=store.get('ln_save',null);return sv&&sv.players&&sv.daily&&sv.daily.day===day&&sv.daily.official&&sv.daily.kind!=='week'&&sv.daily.kind!=='od'&&sv.dtok&&!sv.dsent&&sv.phase==='play'?sv:null}
function dailyModal(){const D=ui.daily;if(!D)return '<p>Loading\u2026</p>';const played=D.me&&D.me.started;const done=D.me&&D.me.done;const sv=!done&&dailySaved(D.day);
 const day=new Date(D.day+'T12:00:00').toLocaleDateString([], {weekday:'long',month:'short',day:'numeric'});
 return `<p class="lbnote">${esc(day)} \u00b7 ${D.players} played so far</p><div class="dycard"><b>${esc(D.machine)}</b><span>One machine, three balls, no bots. Everyone gets the same machine and the same shuffle today.</span></div>
 ${done?`<p>Your score today: <b>${PF(D.me.score)}</b>${D.me.rank?` \u00b7 <b>#${D.me.rank}</b>`:''}</p>`:sv?`<p>Your official try isn\u2019t finished yet. Finish it to get on today\u2019s board.</p><button class="hb pri" data-a="dailyresume">Finish your official try<small>${esc(sv.players[0]?'ball '+Math.min(3,(sv.players[0].taken||0)+1)+' \u00b7 '+PF(sv.players[0].ms):'')}</small></button>`:played?'<p>You started today\u2019s official try on another phone or it wasn\u2019t finished, so today\u2019s games are practice.</p>':''}
 ${D.streak?`<p class="streakln">\u{1F525} ${D.streak}-day streak${done?'':'. Play today to keep it going.'}</p>`:''}
 <button class="hb${sv?'':' pri'}" data-a="dailyplay">${played?'Practice':'Play today\u2019s challenge'}<small>${played?'doesn\u2019t count':'your first game today is your official score'}</small></button>
 <h3 class="lbh">Today\u2019s top scores</h3>${dayTopHtml(D,0,'No scores yet today. Be the first!')}
 <h3 class="lbh">Past days</h3>${pastRows(ui.days,'day','pastday')}
 ${ACCT.signedIn?'':'<p class="lbnote">Sign in to get on the daily leaderboard and keep a streak.</p>'+(D.me&&D.me.done?'':signInBtn())}`}
// The daily runs on the phone: the server hands out today's game, then replays your taps to check the score.
function startDailyLocal(){if(NET.mode&&!confirm('Leave the game you\u2019re in?'))return;if(NET.mode)netLeave();
 ui.modal=null;showModal();const nm=(ACCT.signedIn&&ACCT.user&&ACCT.user.name)||NET.myName||'You';
 const go=(day,mi,official,tok)=>{clearTimeout(timer);createGame([{name:nm,bot:false,color:PCOL[0]}],{seed:seedOf('d'+day),machines:[mi],nm:1,mdefs:DAILY_DEFS,daily:{day,official}}); // v0.59: the reworked originals
  S.dlog=[];S.dtok=tok||null;S.tut=false;S.tips=false;S.tutSeen={};S.tutGame=0;ui.recSeen=0;$('home').hidden=true;render();track('daily',{s:'start',local:1,official:official?1:0})};
 fetch('/api/daily/start',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({dev:devId(),nm})}).then(r=>r.json()).then(j=>{
  if(!j||!j.ok)throw 0;go(j.day,j.mi,j.official,j.official?j.tok:null)}).catch(()=>{
  const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Halifax',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());
  go(day,(seedOf('m'+day)>>>0)%DAILY_DEFS.length,false,null);toast('No signal, so this is a practice round. It won\u2019t count.')})}
function dailySubmit(){if(!S.daily||!S.dtok||S.dsent)return;S.dsent=1;S.dres={st:'send'};const tok=S.dtok,log=S.dlog||[];
 const wk=S.daily.kind==='week';const redraw=()=>{if(S.daily&&S.phase==='over')showModal()};
 const od=S.daily.kind==='od';const send=n=>fetch(od?'/api/od/finish':wk?'/api/weekly/finish':'/api/daily/finish',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({dev:devId(),tok,log,ed:(S.cm&&S.cm.ed)||1,rv:S.rv||0})}).then(r=>r.json()).then(j=>{
  if(j&&j.earned&&j.earned.length)gotCollectibles(j.earned);
  // say what really happened to the score: posted, practice, or turned down (Sam, Dec 24: a run that looked posted wasn't on the board)
  S.dres=j&&j.official?{st:'ok',score:j.score,od:od?j:null}:j&&j.ok===false?{st:'bad',msg:j.error||'That score couldn\u2019t be checked, so it wasn\u2019t counted.'}:{st:'no',why:j&&j.why};
  track(od?'od':wk?'weekly':'daily',{s:'sent',r:S.dres.st,why:S.dres.why||''});
  if(wk&&j&&j.newBest)toast('New best this week!');if(od)loadOD(S.daily.slug,true);else if(wk)loadWeekly();else loadDaily();redraw()})
  .catch(()=>{if(n<3)setTimeout(()=>send(n+1),4000*(n+1));else{S.dres={st:'net'};S.dsent=0;redraw()}});send(0);redraw()}
// an error after a fetch (drawing the result) is a bug, not a lost connection: report it instead of swallowing it
function softErr(e,w){if(e&&(e.name==='AbortError'||e instanceof TypeError&&/fetch|network|load failed/i.test(e.message||'')||e instanceof SyntaxError))return;
 reportErr(w,e)}
// the line under a challenge score that says whether it counted
function dresHtml(wk){if(!S.daily||!S.daily.official)return '';const d=S.dres||{st:'send'},p=S.players[0],od=S.daily.kind==='od',brd=od?'tonight\u2019s Open Doors board':wk?'this week\u2019s board':'today\u2019s board';
 if(od&&d.st==='no')return `<p class="dres no" role="status">${d.why==='late'?'This try finished after the last call for scores, so it wasn\u2019t counted.':d.why==='played'?'This try was already posted.':'This try wasn\u2019t counted: the server couldn\u2019t find it.'}</p>`;
 const h=d.st==='send'?'Sending your score\u2026':d.st==='ok'?(ACCT.signedIn?`\u2713 Posted to ${brd}`:'\u2713 Counted as your try on this phone')+(d.score!=null&&Math.abs(d.score-p.ms)>=.25?` (counted as ${PF(d.score)})`:'')
  :d.st==='bad'?esc(d.msg):d.st==='net'?'Couldn\u2019t send your score yet. Check your signal.'
  :d.why==='played'?`This try wasn\u2019t counted: ${wk?'today\u2019s':'today\u2019s official'} try is already on the board.`:d.why==='other'?'This try wasn\u2019t counted: today\u2019s official try was a different game.':'This try wasn\u2019t counted: the server couldn\u2019t find its official start.';
 return `<p class="dres ${d.st}" role="status">${h}</p>${d.st==='net'?'<button class="linkb" data-a="dsend">Try sending again</button>':''}`}
function startDaily(){let custom=false;try{custom=!!localStorage.getItem('ln_cfg')}catch(e){}if(SITE&&!custom){startDailyLocal();return}
 if(!SITE||!SRV_URL){toast('The daily challenge needs the game server');return}if(NET.mode&&!confirm('Leave the game you\u2019re in?'))return;if(NET.mode)netLeave();
 ui.modal=null;showModal();NET.myName=(ACCT.signedIn&&ACCT.user&&ACCT.user.name)||NET.myName||'You';NET.tutL=!SET.tutDone;NET.tipsL=NET.tutL;NET.tutSeenL={};NET.introShown=false;
 NET.dailyWant=true;NET.status='Setting up today\u2019s challenge\u2026';netConnect(genCode(),true,false,{daily:true}).then(ok=>{NET.dailyWant=false;if(!ok){NET.fail=false;netLeave();toast('Can\u2019t reach the game server. Try again when you have signal.');showHome('main')}})}
function chResBoard(wk){if(!SITE)return '';{const key=(S.daily&&S.daily.day)+':'+(S.dlog?S.dlog.length:0)+':'+(wk?'w':'d');if(ui.chResKey!==key){ui.chResKey=key;setTimeout(()=>wk?loadWeekly():loadDaily(),300)}}
 if(wk){const W=ui.weekly;if(!W||!S.daily||W.week!==S.daily.day)return '<div class="chres"><h3 class="lbh">This week\u2019s top 5</h3><p class="lbnote">Loading\u2026</p></div>';
  const top=(W.top||[]).slice(0,5);const me=W.me&&W.me.best!=null?W.me:null;
  return `<div class="chres"><h3 class="lbh">This week\u2019s top 5</h3>${me&&me.rank?`<p class="chrank">You\u2019re <b>#${me.rank}</b> this week \u00b7 best ${PF(me.best,W.machine)}</p>`:''}${top.length?`<ol class="lb">${top.map(r=>`<li${ACCT.user&&r.uid===ACCT.user.id?' class="me"':''}><span>${esc(r.name)}</span><b>${PF(r.score,W.machine)}</b></li>`).join('')}</ol>`:'<p class="lbe">No scores yet this week.</p>'}${ACCT.signedIn?'':'<p class="lbnote">Sign in to put your score on the board for everyone.</p>'+signInBtn('Sign in to post my score')}</div>`}
 const D=ui.daily;if(!D||!S.daily||D.day!==S.daily.day)return '<div class="chres"><h3 class="lbh">Today\u2019s top 5</h3><p class="lbnote">Loading\u2026</p></div>';
 return `<div class="chres"><h3 class="lbh">Today\u2019s top 5</h3>${D.me&&D.me.done&&D.me.rank?`<p class="chrank">You\u2019re <b>#${D.me.rank}</b> today of ${D.players}</p>`:''}${dayTopHtml(D,5,'No scores yet today.')}</div>`}
function dailyOver(){if(S.dlog)dailySubmit();const p=S.players[0];const off=S.daily&&S.daily.official;const ds=(S.dres&&S.dres.st)||'';
 if(S.daily&&S.daily.kind==='od'){const r=S.dres&&S.dres.od;return{k:'overd'+ds,h:`<div class="bh">Open Doors</div><div class="bb"><p class="dyscore">${PF(p.ms)}</p><p class="lbnote" style="text-align:center">${esc(mach().name)} \u00b7 try ${S.daily.t||1} of ${OD.tries}</p>${dresHtml(false)}${r?`<p class="chrank">Your best on ${esc(mach().name)}: <b>${PF(r.best)}</b>${r.place?` \u00b7 <b>${r.place===1?'1st':r.place===2?'2nd':r.place===3?'3rd':'#'+r.place}</b> of ${r.of}`:''} \u00b7 <b>${r.total} pts</b> tonight</p>`:''}<div class="btns"><button data-a="odback">Open Doors board</button><button class="alt" data-a="home">Main menu</button></div></div>`}}
 if(S.daily&&S.daily.kind==='week')return{k:'overd'+ds,h:`<div class="bh">Weekly challenge</div><div class="bb"><p class="dyscore">${PF(p.ms)}</p><p class="lbnote" style="text-align:center">${esc(mach().name)} \u00b7 one ball \u00b7 ${off?'official try':'practice (doesn\u2019t count)'}</p>${dresHtml(true)}${chResBoard(true)}${shareBtn()}<div class="btns"><button data-a="weekopen">Leaderboard</button><button class="alt" data-a="home">Main menu</button></div></div>`};
 return{k:'overd'+ds,h:`<div class="bh">Daily challenge</div><div class="bb"><p class="dyscore">${PF(p.ms)}</p><p class="lbnote" style="text-align:center">${esc(mach().name)} \u00b7 ${off?'your official try today':'practice game (doesn\u2019t count)'}</p>${dresHtml(false)}${chResBoard(false)}${shareBtn()}<div class="btns"><button data-a="dailyopen">Leaderboard</button><button class="alt" data-a="home">Main menu</button></div></div>`}}
// share a picture of your night
// the results frame's small row: Share (on the final results) \u00b7 High scores \u00b7 Feedback (v0.57)
const SHARE_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const CHAT_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>';
function resSlim(fin){const sh=fin&&shareBtn()?`<button data-a="shareres">${SHARE_SVG}Share</button>`:'';
 return `<div class="rslim${sh?'':' two'}">${sh}<button class="hs" data-a="mboard" data-k="${esc(bName(mach()))}">${TROPHY}High scores</button><button data-a="fbopen">${CHAT_SVG}Feedback</button></div>`}
// v0.63 (LN-124): after a challenge the button shares your score and the leaderboard
function shareBtn(){return !IN_CLAUDE&&S.players&&viewer()&&!viewer().bot?`<button class="hb" data-a="shareres">${S.daily&&S.daily.kind!=='od'?'Share my score':'Share my night'}<small>picture for your group chat</small></button>`:''}
// "Share my night": the result summary card as a picture (1080x1350, the shape group chats show whole).
// Draws the cream card and ink of the game's look.
function nightData(){const me=viewer();if(!me||!S.players)return null;
 const ranked=[...S.players].sort((a,b)=>b.lp-a.lp||b.wins-a.wins),place=ranked.indexOf(me)+1;
 const names=S.mnames||(S.order||[]).map(i=>M[i]&&M[i].name),n=Math.min(names.length,(S.mi||0)+1);
 const mach=[];for(let k=0;k<n;k++){const rec=(ui.nres||[])[k],r=rec&&rec.res.find(x=>x.name===me.name);const ms=r?r.ms:(me.mss||[])[k];if(ms==null)continue;
  mach.push({name:rec?rec.name:names[k],ms,pl:r?r.place:null,g:r?r.g:null,m:r?r.m:0})}
 const city=S.tour&&S.tour.city&&CITIES.find(c=>c.key===S.tour.city);
 const venue=city?city.venue:NET.mode?'Online with friends':gameMode()==='pass'?'Pass & play':'vs the house bots';
 const date=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
 return{me,ranked,place,mach,venue,date,n:S.players.length}}
// v0.63 (LN-124): the picture fits what you played. A daily or weekly challenge shows its leaderboard, a one-machine game
// the machine's high scores, and a night the standings plus the board of the machine where you placed highest.
// Teal header with the menu's reel logo and a machine plate (mockups approved by Sam, Dec 27).
function shareKind(){if(S.daily&&S.daily.kind!=='od')return S.daily.kind==='week'?'week':'day';return (S.mnames||S.order||[]).length<=1?'one':'night'}
const shIni=r=>String(r.ini||String(r.name||'???').replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase().padEnd(3,'.'));
const shWait=(p,ms)=>Promise.race([Promise.resolve(p).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),ms))]);
// the machine's board after your score went in (as on the results); null if it can't load in time
function shBoard(mn,mi){ui.t5=ui.t5||{};const k=mn+'|'+(S.mseed||'')+'|'+(mi==null?S.mi||0:mi),T=ui.t5[k];if(T&&T.top)return Promise.resolve(T);if(!SITE)return Promise.resolve(null);
 return shWait(shWait(ui.lastPost,2500).then(()=>fetch('/api/mboard?m='+encodeURIComponent(mn)+'&dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'})).then(r=>r.json()).then(j=>{if(j&&j.top){ui.t5[k]=j;return j}return null}),5000)}
// the board as it stood when this machine started, for "You passed NAME" and "New personal best" (decided with Sam, Dec 27)
function shBase(){if(!SITE||S.daily||!S.players||S.phase!=='play')return;const mn=bName(mach()),k=top5Key(mn);ui.b0=ui.b0||{};if(k in ui.b0)return;ui.b0[k]=null;
 fetch('/api/mboard?m='+encodeURIComponent(mn)+'&dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.b0[k]=j&&j.top?j:null}).catch(()=>{})}
// a machine board's rows with your score in its place: a guest's or unsent score is slotted in and marked
function shMachRows(T,me,ms){const rows=(T&&T.top||[]).map(r=>({ini:shIni(r),name:r.name,score:r.score,me:!!r.me}));let mine=rows.find(r=>r.me);
 if(!mine||mine.score<ms-.01){if(mine)rows.splice(rows.indexOf(mine),1);mine={ini:shIni(ACCT.user&&ACCT.user.initials?{ini:ACCT.user.initials}:{name:me.name}),name:me.name,score:ms,me:true,off:true};
  const at=rows.findIndex(r=>r.score<ms);if(at<0&&rows.length>=10)return{rows,mine:null};rows.splice(at<0?rows.length:at,0,mine)}
 return{rows,mine}}
// what goes on the picture
async function shareInfo(){const me=viewer();if(!me||!S.players)return null;const kind=shareKind();
 const date=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
 const base={kind,me,name:mach().name,date};
 if(kind==='day'||kind==='week'){const wk=kind==='week',p=S.players[0],prac=!S.daily.official;
  let B=wk?ui.weekly:ui.daily;if(!B||(wk?B.week:B.day)!==S.daily.day)B=await shWait(wk?chGet('/api/weekly').then(j=>{if(j&&j.week)ui.weekly=j;return j}):loadDaily().then(()=>ui.daily),4000);
  if(!B||(wk?B.week:B.day)!==S.daily.day||!B.top)return null;
  const mid=r=>!!(ACCT.user&&r.uid===ACCT.user.id);let rows=B.top.map(r=>({name:r.name,score:r.score,me:mid(r)}));
  const mineScore=prac?p.ms:wk?(B.me&&B.me.best!=null?Math.max(B.me.best,p.ms):p.ms):(B.me&&B.me.done?B.me.score:p.ms);
  let mine=rows.find(r=>r.me);if(prac){rows=rows.filter(r=>!r.me);mine=null}
  if(!mine){mine={name:me.name,score:mineScore,me:true,off:!prac,prac};const at=rows.findIndex(r=>r.score<mineScore);rows.splice(at<0?rows.length:at,0,mine)}
  {let k=0;rows.forEach(r=>{r.rank=prac&&r===mine?null:++k})}
  const rank=prac?null:mine.off?mine.rank:(wk?B.me&&B.me.rank:B.me&&B.me.rank)||mine.rank;
  const wkOf=wk?new Date(S.daily.day+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
  return Object.assign(base,{rows,mine,rank,prac,score:mineScore,players:B.players||0,sub:(wk?'Weekly challenge \u00b7 week of '+wkOf:'Daily challenge \u00b7 '+date)})}
 if(kind==='one'){const mn=bName(mach()),T=await shBoard(mn);if(!T)return null;const R=shMachRows(T,me,me.ms);
  const B0=ui.b0&&ui.b0[top5Key(mn)],old=B0&&B0.mine&&B0.mine.n?B0.mine.best:null;let passed=null,more=0,pb=false;
  if(B0&&R.mine&&!R.mine.off){const prev=(B0.top||[]).find(r=>r.me),from=prev?prev.score:old||0;const ps=(B0.top||[]).filter(r=>!r.me&&r.score>from&&r.score<me.ms);if(ps.length){passed=ps[0].name;more=ps.length-1}pb=old!=null&&me.ms>old}
  const N=nightData();return Object.assign(base,{T,rows:R.rows,mine:R.mine,rank:R.mine?R.rows.indexOf(R.mine)+1:null,score:me.ms,passed,more,pb,sub:N.venue+' \u00b7 '+date})}
 const N=nightData();if(!N)return null;const names=S.mnames||(S.order||[]).map(i=>M[i]&&M[i].name);let best=null;
 const Ts=await Promise.all(N.mach.map((m,k)=>{const bn=(ui.nres&&ui.nres[k]&&ui.nres[k].bn)||m.name;return shBoard(bn,k).then(T=>({m,T,bn}))}));
 Ts.forEach(x=>{if(!x.T)return;const R=shMachRows(x.T,me,x.m.ms);if(!R.mine)return;const rk=R.rows.indexOf(R.mine)+1;if(!best||rk<best.rank||rk===best.rank&&(x.m.pl||9)<(best.m.pl||9))best={m:x.m,rows:R.rows,mine:R.mine,rank:rk}});
 return Object.assign(base,{N,best,names:names.slice(0,N.mach.length),sub:N.venue+' \u00b7 '+date})}
async function drawShare(){let D=null;try{D=await shareInfo()}catch(e){reportErr('shareInfo',e)}
 if(!D)D={kind:'night',me:viewer(),name:mach().name,N:nightData(),best:null,names:(S.mnames||[]).slice(0,(nightData()||{mach:[]}).mach.length),sub:''};
 if(D.kind==='night'&&!D.sub&&D.N)D.sub=D.N.venue+' \u00b7 '+D.N.date;
 try{await Promise.race([Promise.all(['400 60px "Alfa Slab One"','400 60px Bungee','700 40px Jost','600 30px Jost','800 30px Jost'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,1500))])}catch(e){}
 const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 const C={bg:'#1d2340',card:'#f6ecd6',ink:'#1d2340',sub:'#4a4f6a',hi:'#b3261e',gold:'#e8b84a',row:'#fffaf0',teal:'#1f8a86',plate:'#0d0a08',hs:'#0d0906',or:'#f3a640',head:'"Alfa Slab One"',body:'Jost',dmd:'Bungee'};
 const F=(wt,sz,fam)=>g.font=`${wt} ${sz}px ${fam},system-ui,sans-serif`;
 let BG=C.card;const texts=[];c._texts=texts;
 const T=(t,x,y,col,al)=>{texts.push({t:String(t),col,bg:BG});g.fillStyle=col;g.textAlign=al||'center';g.fillText(t,x,y)};
 const fit=(t,max)=>{t=String(t);while(t.length>3&&g.measureText(t).width>max)t=t.slice(0,-2)+'\u2026';return t};
 const fitF=(t,wt,sz,fam,max)=>{F(wt,sz,fam);while(sz>40&&g.measureText(t).width>max){sz-=4;F(wt,sz,fam)}return sz};
 const rr=(x,y,w,h,r)=>{g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h)};
 const icon=n=>new Promise(res=>{try{const col=machColor(n),svg=machArt(n).replace(/currentColor/g,col).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ');const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}catch(e){res(null)}});
 g.fillStyle=C.bg;g.fillRect(0,0,W,H);
 g.save();g.translate(W/2,250);for(let i=0;i<24;i++){g.rotate(Math.PI/12);g.fillStyle=i%2?'#262d52':C.bg;g.beginPath();g.moveTo(0,0);g.lineTo(-90,-1400);g.lineTo(90,-1400);g.fill()}g.restore();
 rr(55,55,W-110,H-110,36);g.fillStyle=C.card;g.fill();
 // header: the teal sunburst behind the menu logo
 g.save();rr(55,55,W-110,H-110,36);g.clip();g.fillStyle=C.teal;g.fillRect(55,55,W-110,255);
 g.save();g.beginPath();g.rect(55,55,W-110,255);g.clip();g.translate(W/2,180);for(let i=0;i<28;i++){g.rotate(Math.PI/14);if(i%2){g.fillStyle='#249a95';g.beginPath();g.moveTo(0,0);g.lineTo(-70,-900);g.lineTo(70,-900);g.fill()}}g.restore();g.restore();
 g.fillStyle=C.ink;g.fillRect(55,308,W-110,8);
 // the reel logo: LEAGUE / NIGHT on cream reels in an ink box with a chrome rim
 rr(82,88,386,184,30);g.fillStyle='#c9ccd6';g.fill();rr(90,96,370,168,24);g.fillStyle=C.ink;g.fill();
 const reels=(w,y)=>{const tw=w.length===6?53:56,gap=5,x0=275-(w.length*tw+(w.length-1)*gap)/2;[...w].forEach((ch,i)=>{const x=x0+i*(tw+gap);rr(x,y,tw,64,6);const gr=g.createLinearGradient(0,y,0,y+64);gr.addColorStop(0,'#fff8e6');gr.addColorStop(.55,'#f6ecd6');gr.addColorStop(1,'#d9c9a6');g.fillStyle=gr;g.fill();
  F(400,42,C.head);BG='#f6ecd6';T(ch,x+tw/2,y+48,i%2?C.hi:C.ink)});BG=C.card};
 reels('LEAGUE',110);reels('NIGHT',184);
 // the machine plate: a dot matrix panel with the machine's icon and name glowing in its colour
 rr(492,72,500,216,22);g.fillStyle='#3a2418';g.fill();rr(498,78,488,204,18);g.fillStyle=C.plate;g.fill();
 g.save();rr(498,78,488,204,18);g.clip();g.fillStyle='#1c1612';for(let y=84;y<282;y+=8)for(let x=504;x<986;x+=8)g.fillRect(x,y,2,2);g.restore();
 const night=D.kind==='night',ns=night?(D.names||[]).slice(0,5):[D.name];
 const ims=await Promise.all(ns.map(icon));const isz=ns.length>3?64:ns.length>1?72:84;
 ims.forEach((im,i)=>{if(!im)return;const cx=742+(i-(ns.length-1)/2)*(ns.length>3?92:150);g.save();g.shadowColor=machColor(ns[i]);g.shadowBlur=18;g.drawImage(im,cx-isz/2,92+(84-isz)/2,isz,isz);g.drawImage(im,cx-isz/2,92+(84-isz)/2,isz,isz);g.restore()});
 const pn=night?(ns.length+' MACHINES').toUpperCase():String(D.name).toUpperCase(),pc=night?'#e7b84a':machColor(D.name);
 F(400,44,C.dmd);let psz=44;while(psz>26&&g.measureText(pn).width>450){psz-=2;F(400,psz,C.dmd)}
 g.save();g.shadowColor=pc;g.shadowBlur=14;BG=C.plate;T(pn,742,228,pc);g.restore();
 F(700,D.sub.length>30?25:28,C.body);T(fit(D.sub,470),742,266,'#ffe7b0');BG=C.card;
 const you=n=>n+'  (you)';
 // a list of challenge rows: rank disc, name, score; your row in gold
 const row=(r,y,h)=>{const me=r.me&&!r.prac,bg=me?C.gold:C.row;rr(100,y,880,h,18);g.fillStyle=bg;g.fill();g.lineWidth=me?6:4;g.strokeStyle=C.ink;if(r.prac)g.setLineDash([14,10]);g.stroke();g.setLineDash([]);
  const cy=y+h/2;if(r.rank){rr(122,cy-29,58,58,29);const pb=r.rank===1&&!me?C.gold:r.prac?C.row:C.card;g.fillStyle=me?C.row:pb;g.fill();g.lineWidth=3;g.strokeStyle=C.ink;g.stroke();F(800,30,C.body);BG=me?C.row:pb;T(String(r.rank),151,cy+11,C.ink)}
  BG=bg;F(600,38,C.body);const nm=r.prac?r.name+'  (practice)':r.me?you(r.name):r.name;T(fit(nm,480),204,cy+13,C.ink,'left');
  if(r.off){const w=Math.min(g.measureText(fit(nm,480)).width,480);F(600,22,C.body);T('not on the board yet',214+w,cy+10,C.sub,'left')}
  F(400,40,C.head);T(PF(r.score,D.name),955,cy+14,C.ink,'right');BG=C.card};
 // a machine's high score board: the results screen's amber display
 const board=(title,rows,mine,y,n)=>{let show=rows.slice(0,n);const mi=rows.indexOf(mine);if(mine&&mi>=n)show=show.slice(0,n-1).concat([mine]);
  const h=74+show.length*62+18;rr(100,y,880,h,28);g.fillStyle=C.hs;g.fill();g.lineWidth=6;g.strokeStyle=C.ink;g.stroke();
  BG=C.hs;F(800,28,C.body);if(g.letterSpacing!==undefined)g.letterSpacing='5px';T(fit(title,800),540,y+54,C.or);if(g.letterSpacing!==undefined)g.letterSpacing='0px';
  show.forEach((r,i)=>{const yy=y+74+i*62,idx=rows.indexOf(r),lab=idx?String(idx):'GC';let bg=C.hs;
   if(idx===0){bg='#2a1a0c';rr(118,yy,844,54,12);g.fillStyle=bg;g.fill()}
   if(r.me){bg='#3a2410';rr(118,yy,844,54,12);g.fillStyle=bg;g.fill();g.lineWidth=3;g.strokeStyle='#cdb27a';g.stroke()}
   BG=bg;const cy=yy+39;F(700,32,C.body);T(lab,140,cy,C.or,'left');F(800,34,C.body);T(r.ini,212,cy,C.or,'left');
   F(600,30,C.body);const nm=r.me?you(r.name):r.name;T(fit(nm,r.off?260:380),330,cy,C.or,'left');
   if(r.off){const w=Math.min(g.measureText(fit(nm,260)).width,260);F(600,20,C.body);T('not on the board yet',340+w,cy-2,'#d8b98a','left')}
   F(700,36,C.body);T(PF(r.score,D.name),940,cy,C.or,'right')});BG=C.card;return h};
 const head=(t,y,col,mw)=>{const sz=fitF(t,400,104,C.head,mw||900);T(t,W/2,y,col||C.hi);return sz};
 if(D.kind==='day'||D.kind==='week'){const wk=D.kind==='week';
  head(D.prac?'PRACTICE TRY':D.rank?'#'+D.rank+(wk?' THIS WEEK':' TODAY'):wk?'THIS WEEK':'TODAY',415);
  F(600,46,C.body);T(fit(D.me.name+'  \u00b7  '+(wk&&!D.prac?'best ':'')+PF(D.score,D.name),W-220),W/2,488,C.sub);
  F(600,32,C.body);T(D.prac?'practice game, not on '+(wk?'this week\u2019s':'today\u2019s')+' board':D.mine.off?'not on the board yet':'of '+D.players+' player'+(D.players===1?'':'s')+(wk?' this week':' today'),W/2,535,C.sub);
  const top=D.rows.slice(0,5),out=D.mine&&D.rows.indexOf(D.mine)>=5?D.mine:null;
  const rh=out?80:96,bh=out?66:82;let y=610;F(700,28,C.body);T((wk?'THIS WEEK\u2019S':'TODAY\u2019S')+' TOP 5',110,y,C.sub,'left');T(wk?'BEST':'SCORE',970,y,C.sub,'right');y+=22;
  top.forEach(r=>{row(r,y,bh);y+=rh});
  if(out){g.fillStyle=C.sub;for(let i=0;i<3;i++){g.beginPath();g.arc(540,y+6+i*14,4,0,7);g.fill()}y+=50;row(out,y,bh)}}
 else if(D.kind==='one'){
  head(D.rank===1?'GRAND CHAMPION':D.rank?'#'+D.rank+' ON THE BOARD':'FINAL SCORE',410);
  F(400,72,C.head);T(PF(D.score,D.name),W/2,490,C.ink);F(600,36,C.body);T(fit(D.me.name,W-260),W/2,540,C.sub);
  const chip=[D.passed?'YOU PASSED '+String(D.passed).toUpperCase()+(D.more?' AND '+D.more+' MORE':''):'',D.pb?'NEW PERSONAL BEST':''].filter(Boolean).join('  \u00b7  ');
  let y=580;if(chip){let cs=32;F(700,cs,C.body);while(cs>22&&g.measureText(chip).width>810){cs-=2;F(700,cs,C.body)}const cw=Math.min(g.measureText(chip).width+70,880);rr(W/2-cw/2,y,cw,54,27);g.fillStyle=C.hi;g.fill();g.lineWidth=3;g.strokeStyle=C.ink;g.stroke();BG=C.hi;T(fit(chip,cw-60),W/2,y+38,'#fff3e0');BG=C.card;y+=80}else y+=20;
  board(String(D.name).toUpperCase()+' \u00b7 HIGH SCORES',D.rows,D.mine,y,5)}
 else{const N=D.N;const ord=['1st','2nd','3rd','4th','5th','6th'][N.place-1]||N.place+'th';
  head(N.place===1?'WON THE NIGHT':ord.toUpperCase()+' PLACE',398,N.place===1?C.hi:C.ink,820);
  F(700,42,C.body);T(fit(N.me.name,W-300)+'  \u00b7  '+ptsN(N.me.lp)+'  \u00b7  '+N.me.wins+' win'+(N.me.wins===1?'':'s'),W/2,452,C.sub);
  const rowH=N.mach.length>3?62:72;let y=500;F(700,26,C.body);T('MACHINE BY MACHINE',110,y,C.sub,'left');T('SCORE \u00b7 '+PTS.toUpperCase(),970,y,C.sub,'right');y+=16;
  N.mach.forEach(m=>{BG=C.row;rr(100,y,880,rowH-8,18);g.fillStyle=C.row;g.fill();g.lineWidth=4;g.strokeStyle=C.ink;g.stroke();
   const cy=y+(rowH-8)/2;if(m.pl){rr(122,cy-22,44,44,22);const pb=m.pl===1?C.gold:C.card;g.fillStyle=pb;g.fill();g.lineWidth=3;g.strokeStyle=C.ink;g.stroke();F(800,26,C.body);BG=pb;T(String(m.pl),144,cy+9,C.ink)}
   BG=C.row;F(600,36,C.body);T(fit(m.name,m.m?330:400),186,cy+12,C.ink,'left');
   if(m.m){const w=Math.min(g.measureText(fit(m.name,330)).width,330);rr(196+w,cy-16,104,34,17);g.fillStyle=C.hi;g.fill();F(800,20,C.body);BG=C.hi;T('MATCH',248+w,cy+8,'#fff3e0');BG=C.row}
   F(400,36,C.head);T(PF(m.ms,m.name),m.g!=null?850:955,cy+13,C.ink,'right');
   if(m.g!=null){F(700,30,C.body);T('+'+m.g,955,cy+11,C.hi,'right')}y+=rowH});
  BG=C.card;y+=30;F(700,26,C.body);T('FINAL STANDINGS',110,y,C.sub,'left');y+=16;
  const st=N.ranked.slice(0,6),cw=880/Math.min(st.length,3),rows=Math.ceil(st.length/3);
  st.forEach((p,i)=>{const col=i%3,rw=Math.floor(i/3),x=100+col*cw,yy=y+rw*64;const me=p===N.me;
   rr(x+4,yy,cw-8,54,14);BG=me?C.gold:C.row;g.fillStyle=BG;g.fill();g.lineWidth=3;g.strokeStyle=C.ink;g.stroke();
   F(700,28,C.body);T(fit((i+1)+'. '+p.name,cw-120),x+22,yy+37,C.ink,'left');T(ptsN(p.lp),x+cw-22,yy+37,C.ink,'right')});
  y+=rows*64+16;BG=C.card;
  const room=Math.floor((1180-y-92)/62);if(D.best&&room>=2){const keep=D.name;D.name=D.best.m.name;board(String(D.best.m.name).toUpperCase()+' \u00b7 HIGH SCORES',D.best.rows,D.best.mine,y,Math.min(room,5));D.name=keep}}
 BG=C.card;F(400,44,C.head);T('flippergames.ca/league-night',W/2,H-118,C.hi);
 F(600,28,C.body);T('A pinball league in a deck of cards',W/2,H-78,C.sub);
 c._kind=D.kind;return c}
async function shareNight(){if(ui.sharing)return;ui.sharing=1;
 try{const c=await drawShare();const b=await new Promise(r=>c.toBlob(r,'image/png'));const f=new File([b],'league-night.png',{type:'image/png'});const text='My League Night! flippergames.ca/league-night';
  if(!isDesktop()&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],text,title:'League Night'})}catch(e){}return}
  // no file sharing here (most desktops): copy the picture if we can, and always save it
  let copied=false;try{if(navigator.clipboard&&window.ClipboardItem){await navigator.clipboard.write([new ClipboardItem({'image/png':b})]);copied=true}}catch(e){}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='league-night.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  shareToast(copied?'Picture copied and saved. Paste it into your group chat.':'Picture saved. Add it to your group chat.')}
 catch(e){shareToast('Couldn\u2019t make the picture this time')}finally{ui.sharing=0}}
// this player's own note (toast() would also show it on everyone's phone when hosting)
function shareToast(t){const el=document.createElement('div');el.className='toast';el.textContent=t;const box=$('toasts');if(!box)return;box.appendChild(el);setTimeout(()=>el.remove(),3200)}
function addFriendsHtml(){if(!SITE||!ACCT.signedIn||!NET.mode||!S.players)return '';
 const others=S.players.filter(p=>p.pid&&/^u\d+$/.test(p.pid)&&p.pid!==NET.myId&&!isFriend(+p.pid.slice(1))&&!SOC.sent.some(x=>x.id===+p.pid.slice(1)));
 return others.length?`<div class="addf">${others.map(p=>`<button data-a="fadd" data-id="${p.pid.slice(1)}">+ Add ${esc(p.name)}</button>`).join('')}</div>`:''}
function inviteBtn(){return SITE&&ACCT.signedIn&&NET.srv&&SOC.friends.length?'<button class="hb" data-h="invitef">Invite friends<small>'+SOC.friends.filter(f=>f.online).length+' online</small></button>':''}
// friends
function openProfile(id){ui.prof=null;ui.modal='profile';showModal();fetch('/api/profile?id='+id,{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.prof=j.error?{err:1}:j;if(ui.modal==='profile')showModal()}).catch(()=>{ui.prof={err:1};showModal()})}
// LN-143: four switches for what friends can see and do, saved on the account
const FP_DEF={watch:true,ask:true,free:false,hide:false};
function frPrefs(){return Object.assign({},FP_DEF,ACCT.user&&ACCT.user.fprefs||{})}
function frSetHtml(){if(!SITE||!ACCT.signedIn)return '';const f=frPrefs(),row=(k,l,d)=>`<div class="setrow"><span>${l}<small>${d}</small></span><button class="tog${f[k]?' on':''}" data-ft="${k}">${f[k]?'On':'Off'}</button></div>`;
 return `<div class="sethd">Friends</div>${row('watch','Friends can watch my games','They see your table live, but can\u2019t play')}${row('ask','Friends can ask to join','You get a request and choose yes or no')}${row('free','Friends can join without asking','They take an open seat straight away')}${row('hide','Appear offline','Friends won\u2019t see that you\u2019re online or playing')}`}
function frFbtns(f){const x=f.online&&(SOC.live||[]).find(l=>l.id===f.id);return x?frBtns(x,'fbtn'):''}
function friendsModal(){
 if(!ACCT.signedIn)return `<p>Sign in to add friends, invite them to your table and see their scores.</p>${signInBtn()}`;
 const row=f=>{const fb=frFbtns(f);return `<div class="frow"><span class="odot${f.online?' on':''}"></span><button class="fname" data-a="prof" data-id="${f.id}">${esc(f.name)}<small>${f.online?(f.st?frLine(f.st):'online'):f.seen?ago(f.seen):'offline'}</small></button>${NET.srv&&NET.mode&&S.phase==='setup'?`<button class="fbtn" data-a="finv" data-id="${f.id}">Invite</button>`:`${fb}${SRV_URL&&!NET.mode&&!fb?`<button class="fbtn pri" data-a="fparty" data-id="${f.id}" data-nm="${esc(f.name)}">Invite</button>`:''}${SRV_URL&&!fb?`<button class="fbtn" data-a="fslow" data-id="${f.id}" title="Start a take-your-time game">\u23F3 Game</button>`:''}`}</div>`};
 return `${pushHtml()}<div class="fcode">Your friend code <b class="fcd">${esc(SOC.code||'\u2026')}</b> <button class="fbtn" data-a="fcode" aria-label="Copy your friend code">Copy</button><button class="fbtn" data-a="fcopy">Share link</button></div>
 <div class="joinrow"><input class="namein" id="fcodeIn" maxlength="8" placeholder="FRIEND CODE" autocapitalize="characters" autocomplete="off"><button class="hb" data-a="faddcode">Add</button></div>
 ${SOC.requests.length?`<h3 class="lbh">Requests</h3>${SOC.requests.map(r=>`<div class="frow"><button class="fname" data-a="prof" data-id="${r.id}">${esc(r.name)}</button><button class="fbtn pri" data-a="facc" data-id="${r.id}">Accept</button><button class="fbtn" data-a="fdec" data-id="${r.id}">No</button></div>`).join('')}`:''}
 <h3 class="lbh">Friends</h3>${SOC.friends.length?SOC.friends.map(row).join(''):'<p class="lbe">No friends yet. Share your code, or tap \u201c+ Add\u201d next to people after an online game.</p>'}
 ${SOC.sent.length?`<p class="lbnote">Waiting on: ${SOC.sent.map(x=>esc(x.name)).join(', ')}</p>`:''}
 ${(SOC.blocked||[]).length?`<h3 class="lbh">Blocked</h3>${SOC.blocked.map(x=>`<div class="frow"><span class="fname">${esc(x.name)}</span><button class="fbtn" data-a="funblock" data-id="${x.id}">Unblock</button></div>`).join('')}`:''}`}
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
function profileModal(){const pr=ui.prof;if(!pr)return '<p>Loading\u2026</p>';if(pr.err)return '<p>Couldn\u2019t load this player.</p>';
 if(pr.limited)return `${trophyProfileHtml(pr)}<p>${esc(pr.name)} hasn\u2019t added you yet.</p><button class="hb pri" data-a="fadd" data-id="${pr.id}">Add friend</button><div class="modl"><button class="linkb" data-a="fblock" data-id="${pr.id}">Block</button><button class="linkb" data-a="frep" data-id="${pr.id}">Report</button></div>`;
 const rk=pr.ranked||{};const cards=(pr.cards||[]).map(c=>colInfo(c.k)).filter(Boolean);
 const solo=Object.fromEntries((pr.solo||[]).map(r=>[r.machine,r.score]));
 return `${trophyProfileHtml(pr)}<div class="mystats four"><div><b>${rk.rgames?rk.rating:'\u2013'}</b><small>rating</small></div><div><b>${rk.n||0}</b><small>ranked nights</small></div><div><b>${rk.wins||0}</b><small>wins</small></div><div><b>${cards.length}/${COLLECTIBLES.length}</b><small>collected</small></div></div>
 ${rk.rgames?`<p class="lbnote">Finished ${rk.rgames-(rk.leaves||0)} of ${rk.rgames} ranked games${rk.leaves>=3&&rk.leaves/rk.rgames>0.2?' \u00b7 leaves a lot of games':''}</p>`:''}
 ${cards.length?`<div class="showc">${cards.slice(0,6).map(c=>`<span class="${c.m?'wz':''}">${c.m?'\u2726':'\u2605'} ${esc(c.n)}</span>`).join('')}</div>`:''}
 ${(pr.best||[]).length?`<table class="mst"><tr><th>Machine</th><th>Best</th><th>Solo best</th></tr>${pr.best.map(r=>`<tr><td>${esc(r.machine)}</td><td>${PF(r.score)}</td><td>${solo[r.machine]!=null?PF(solo[r.machine]):'\u2013'}</td></tr>`).join('')}</table>`:'<p class="lbe">No games yet.</p>'}
 ${pr.rel!=='me'?`<div class="modl"><button class="linkb" data-a="fblock" data-id="${pr.id}">Block</button><button class="linkb" data-a="frep" data-id="${pr.id}">Report</button></div>`:''}${pr.rel==='friend'?`<button class="linkb" data-a="frem" data-id="${pr.id}">Remove friend</button>`:pr.rel==='asked'?`<button class="hb pri" data-a="facc" data-id="${pr.id}">Accept friend request</button>`:pr.rel==='sent'?'<p class="lbnote">Friend request sent.</p>':pr.rel==='me'?'':`<button class="hb pri" data-a="fadd" data-id="${pr.id}">Add friend</button>`}`}
// leagues
function leaguesModal(){
 const mine=SOC.leagues||[];const near=ui.near;
 return `${odEntryHtml((mine[0]&&mine[0].slug)||'flippins','Thursdays 7–10 pm')}${mine.length?`<h3 class="lbh">Your leagues</h3>${mine.map(l=>`<button class="hb" data-a="lgopen" data-slug="${esc(l.slug)}">${esc(l.name)}</button>`).join('')}`:'<p>Leagues are local groups based at a bar or arcade. Members get their own season standings, weekly leaderboard, a ★ on the Open Doors board and local achievements.</p>'}
 <button class="hb${mine.length?'':' pri'}" data-a="lgnear">Find leagues near me<small>uses your location once, never saved</small></button>
 ${near==='busy'?'<p>Checking\u2026</p>':near&&near.err?`<p class="lbnote">${esc(near.err)}</p>`:near?near.length?near.map(l=>`<div class="frow"><span class="fname">${esc(l.name)}<small> ${esc(l.venue)} \u00b7 ${l.km} km \u00b7 ${l.members} member${l.members===1?'':'s'}</small></span><button class="fbtn pri" data-a="lgopen" data-slug="${esc(l.slug)}">Open</button></div>`).join(''):'<p class="lbe">No leagues near you yet.</p>':''}`}
function leagueModal(){const L=ui.lg;if(!L)return '<p>Loading\u2026</p>';if(L.err)return '<p>Couldn\u2019t load this league.</p>';const i=L.info;
 const head=`<p class="lbnote">${esc(i.venue)} \u00b7 ${i.members} member${i.members===1?'':'s'}</p>`;
 if(!i.joined)return head+odEntryHtml(i.slug,i.night)+(ACCT.signedIn?`<p>Anyone within ${i.radius} km can join. Members get season standings, a weekly leaderboard, a ★ on the Open Doors board and local achievements.</p><button class="hb pri" data-a="lgjoin">Join ${esc(i.name)}</button>`:'<p>Sign in to join this league.</p>'+signInBtn());
 const g=L.goal,gp=Math.min(100,Math.round(100*g.have/g.n));
 const lv=(SOC.live||[]).filter(x=>x.rel==='league'||x.rel==='friend');
 return `${head}${lv.length?`<div class="livebox inmod"><div class="lvh"><span class="lvdot"></span>Live now</div>${lv.map(liveRow).join('')}</div>`:''}<div class="lgnight">${odEntryHtml(i.slug,i.night)}</div>
 <h3 class="lbh">Monthly goal: ${g.n} multiballs</h3><div class="gbar"><i style="width:${gp}%"></i><span>${g.have} / ${g.n}</span></div>
 <h3 class="lbh">Season standings (this month)</h3>${L.standings.length?`<ol class="lb">${L.standings.map(r=>`<li${r.id===L.me?' class="me"':''}><span><button class="lname" data-a="prof" data-id="${r.id}">${esc(r.name)}</button> <small>${r.nights} night${r.nights===1?'':'s'}, ${r.wins} win${r.wins===1?'':'s'}</small></span><b>${r.lp} ${PTS}</b></li>`).join('')}</ol>`:'<p class="lbe">No ranked nights yet this month.</p>'}
 <h3 class="lbh">This week</h3>${Object.keys(L.week).length?Object.keys(L.week).map(m=>`<p class="lbw"><b>${esc(m)}</b> ${L.week[m].map((r,k)=>`${k+1}. ${esc(r.name)} ${PF(r.score)}`).join(' \u00b7 ')}</p>`).join(''):'<p class="lbe">No ranked scores yet this week.</p>'}
 <h3 class="lbh">Local achievements</h3><div class="colg">${L.badges.map(b=>`<div class="colc${b.got?' got':''}"><i>${b.got?'\u2605':'?'}</i><b>${esc(b.n)}</b><small>${esc(b.d)}${!b.got&&b.prog?' ('+b.prog+')':''}</small></div>`).join('')}</div>
 <p class="lbnote">Only ranked online games count (no bots, 2+ people).</p><button class="linkb" data-a="lgleave">Leave league</button>`}
function openLeague(slug){ui.lg=null;ui.lgSlug=slug;ui.modal='league';showModal();fetch('/api/league?slug='+encodeURIComponent(slug),{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.lg=j.error?{err:1}:j;if(ui.modal==='league')showModal()}).catch(()=>{ui.lg={err:1};showModal()})}
function getPos(){return new Promise((res,rej)=>{if(!navigator.geolocation)return rej(new Error('no geo'));navigator.geolocation.getCurrentPosition(p=>res({lat:+p.coords.latitude.toFixed(3),lng:+p.coords.longitude.toFixed(3)}),rej,{maximumAge:6e5,timeout:15000})})}
function findNear(){ui.near='busy';showModal();getPos().then(p=>fetch(`/api/leagues/near?lat=${p.lat}&lng=${p.lng}`)).then(r=>r.json()).then(j=>{ui.near=j.leagues||[];showModal()}).catch(()=>{ui.near={err:'Couldn\u2019t get your location. Check that location is allowed for this site, or use the league\u2019s QR code.'};showModal()})}
function joinLeague(){const slug=ui.lgSlug,pend=store.get('ln_lgpend',null),k=pend&&pend.slug===slug?pend.k:'';
 const go=pos=>acctPost('/api/league/join',Object.assign({slug,k},pos||{})).then(j=>{if(j.error==='far'){toast('You need to be within '+j.radius+' km of the league to join');return}if(j.error){toast(j.error);return}
  store.set('ln_lgpend',null);toast('Welcome to the league!');socialLoad();openLeague(slug)});
 if(k)go(null);else getPos().then(go,()=>toast('Location is needed to join (or scan the league\u2019s QR code)'))}
function leagueAutoAsk(){ // "You're near Flippins. Join its league?" once, only if location is already allowed
 if(!ACCT.signedIn||(SOC.leagues||[]).length||store.get('ln_lgask',0)||!navigator.permissions)return;store.set('ln_lgask',1);
 navigator.permissions.query({name:'geolocation'}).then(st=>{if(st.state!=='granted')return;return getPos().then(p=>fetch(`/api/leagues/near?lat=${p.lat}&lng=${p.lng}`)).then(r=>r.json()).then(j=>{const l=(j.leagues||[])[0];
  if(l)notify('\u{1F3C6}','You\u2019re near '+l.venue.split(',')[0],'Join the '+l.name+'?',()=>openLeague(l.slug),'inv',9000)})}).catch(e=>softErr(e,'leagueNear'))}
(()=>{try{const q=new URLSearchParams(location.search);const lg=q.get('league');if(lg){store.set('ln_lgpend',{slug:lg.toLowerCase(),k:q.get('k')||''});history.replaceState(null,'',location.pathname+location.hash)}}catch(e){}})();
function leaguePending(){const pend=store.get('ln_lgpend',null);if(pend&&SITE)openLeague(pend.slug)}
// public tables
function loadTables(){if(!SITE||!SRV_URL)return;getJSON('/api/tables').then(j=>{if(!j)return;const t=j.tables||[],same=JSON.stringify(t)===JSON.stringify(ui.pubT);ui.pubT=t;if(!same&&!$('home').hidden&&(ui.home==='join'||ui.home==='cpeople'&&tnGet().who==='quick'))homeKeep(()=>showHome(ui.home))})}
// redraw the home screen without losing what's being typed (the Join screen's name and code)
function homeKeep(fn){const ids=['netName','netCode'],v={},f=document.activeElement&&document.activeElement.id;ids.forEach(i=>{const e=$(i);if(e)v[i]=e.value});fn();
 ids.forEach(i=>{const e=$(i);if(e&&v[i]!=null)e.value=v[i]});if(f&&ids.includes(f)){const e=$(f);if(e){e.focus();try{e.setSelectionRange(e.value.length,e.value.length)}catch(x){}}}}
setInterval(()=>{if(document.visibilityState==='visible'&&!$('home').hidden&&ui.home==='join')loadTables()},6000);
// emotes and idle turns
function showEmote(p){if(!S.players)return;const pl=S.players.find(x=>x.pid===p.id)||(NET.lobby||[]).find(x=>x.id===p.id);const nm=pl?(pl.name||pl.nm):'Someone';
 const b=document.createElement('div');b.className='emob';b.innerHTML=`<b>${esc(nm)}</b><span>${esc(EMO[p.e]||'')}</span>`;document.body.appendChild(b);setTimeout(()=>b.remove(),2600)}
function commUi(){miniReport();try{slowBar()}catch(e){reportErr('slowBar',e)}
 let eb=$('emoBtn');const on=NET.srv&&NET.mode&&!NET.spec&&S.phase&&S.phase!=='setup'&&$('home').hidden&&S.players&&S.players.filter(p=>p.pid&&!p.left).length>=2;
 let wb=$('watchBar');if(!wb&&NET.spec){wb=document.createElement('div');wb.id='watchBar';wb.className='idlebar watchbar';wb.onclick=e=>{if(e.target.closest('button')){netLeave();setS({phase:'setup'});showHome('tonight')}};document.body.appendChild(wb)}
 if(wb){wb.hidden=!NET.spec||S.phase==='play'||S.phase==='between'||!!NET.pty&&S.phase==='setup';if(NET.spec)wb.innerHTML=`<span>\u{1F441} Watching ${esc(NET.code)}</span><button>Stop</button>`}
 if(!eb&&on){eb=document.createElement('button');eb.id='emoBtn';eb.className='emobtn';eb.textContent='\u{1F600}';eb.setAttribute('aria-label','Emotes');
  eb.onclick=()=>{let pop=$('emoPop');if(pop){pop.remove();return}pop=document.createElement('div');pop.id='emoPop';pop.className='emopop';pop.innerHTML=EMO.map((e,i)=>`<button data-e="${i}">${e}</button>`).join('');
   pop.onclick=ev=>{const t=ev.target.closest('[data-e]');if(!t)return;NET.room&&NET.room.cmd({t:'emo',e:+t.dataset.e});pop.remove()};document.body.appendChild(pop)};document.body.appendChild(eb)}
 if(eb)eb.hidden=!on;
 let ib=$('idleBar');const cp=S.phase==='play'&&S.players?cur():null;const mineIdle=NET.srv&&cp&&cp.pid===NET.myId&&cp.idle;
 const left=NET.srv&&cp&&cp.pid===NET.myId&&!cp.bot&&NET.idleDl?Math.ceil((NET.idleDl-Date.now())/1000):null;
 const tnOn=NET.srv&&cp&&cp.pid===NET.myId&&!cp.bot&&ui.tnUntil>Date.now();
 const show=mineIdle||left!=null&&left<=20||tnOn;
 if(!ib&&show){ib=document.createElement('div');ib.id='idleBar';ib.className='idlebar';ib.onclick=e=>{if(e.target.closest('button'))NET.room&&NET.room.cmd({t:'back'})};document.body.appendChild(ib)}
 if(ib){ib.hidden=!show;ib.classList.toggle('tn',!mineIdle);if(show)ib.innerHTML=mineIdle?'<span>A bot is playing your turn</span><button>I\u2019m back</button>':left!=null&&left<=20?`<span>Your turn \u00b7 a bot takes over in ${Math.max(0,left)}s</span>`:'<span>\u{1F514} Your turn! The table is waiting on you</span>'}}
setInterval(()=>{if(NET.srv&&NET.idleDl)try{commUi()}catch(e){reportErr('commUi',e)}},1000);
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
// ---- City Tour (hidden: site owner only while it's being built)
const tourOn=()=>!!(ACCT.user&&ACCT.user.admin)||store.get('ln_tourdev',false);
// ================= CITY TOUR: campaign =================
// Save shape: {v:1, ts, start, at, unlocked:[city keys], anim:city|null, done, c:{[city]:{night, pts:{}, sc:{}, log:[], qual, tries, won}}}
const TCOL={hfx:'#3fb8c8',mct:'#f08a3c',sj:'#93a6dc',fct:'#e8b84a'};
const TOUR_ROUTE=['hfx','mct','sj','fct'];

function tourHomeSub(){const t=store.get('ln_tour',null);if(!t||t.fmt!==2)return 'City Tour and new machines, early';if(t.titles&&t.titles.mc&&!(t.hard&&!t.cs))return '\u265B Maritime Champion'+(t.hard?' \u00b7 hard mode':'');return t.done?'Maritime Championship':Object.keys(t.c||{}).length?'City Tour \u00b7 continue in '+esc(tCity(t.at).name):'City Tour and new machines, early'}
function tourNew(){return{v:1,fmt:2,ts:0,start:Date.now(),at:'hfx',unlocked:['hfx'],anim:null,done:0,c:{}}}
function tourGet(){if(!TOUR){const t=store.get('ln_tour',null);TOUR=t&&t.v===1&&t.fmt===2?t:tourNew()}return TOUR}
function tourCityS(k){const t=tourGet();return t.c[k]||(t.c[k]={night:0,pts:{},sc:{},log:[],qual:null,tries:0,won:0})}
function tourSave(){const t=tourGet();t.ts=Date.now();if(ACCT.signedIn&&ACCT.user)t.uid=ACCT.user.id;store.set('ln_tour',t);
 if(SITE&&ACCT.signedIn){clearTimeout(tourSyncT);tourSyncT=setTimeout(()=>{fetch('/api/tour',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(t)}).catch(()=>{})},600)}}
function tourPull(){if(!SITE||!ACCT.signedIn)return Promise.resolve(false);
 return fetch('/api/tour',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{let loc=tourGet();
  if(loc.uid&&ACCT.user&&loc.uid!==ACCT.user.id){TOUR=loc=tourNew();store.set('ln_tour',loc)}
  const srv=j&&j.data&&j.data.v===1&&j.data.fmt===2?j.data:null;
  if(srv&&(srv.ts||0)>(loc.ts||0)){TOUR=srv;store.set('ln_tour',TOUR);return true}
  if(loc.ts&&(!srv||(srv.ts||0)<loc.ts))tourSave();return false}).catch(()=>false)}
function tourOpen(){if(!tourOk()){toast('City Tour is coming soon.');return}const t0=tourGet();showHome('tour');if(!t0.introSeen){t0.introSeen=1;tourSave();tourIntro(()=>{const c=$('tcar');if(c){c.classList.add('drop');setTimeout(()=>c.classList.remove('drop'),900)}})}tourPull().then(ch=>{if(ch&&/^tour/.test(ui.home||''))showHome(ui.home)})}
const tCity=k=>CITIES.find(c=>c.key===k);
const tOpen=k=>{const t=tourGet();return !!t.testAll||t.unlocked.includes(k)};
const rivalKey=name=>Object.keys(RIVALS).find(k=>RIVALS[k].name===name);
const nightMachines=(c,n)=>{const m=c.machines,L=m.length;return [0,1,2].map(i=>m[(n+i)%L])};
function tourPhase(k){const c=tCity(k),s=tourCityS(k);if(s.won)return 'done';if(s.night<c.nights)return 'season';return s.qual?'champ':'missed'}
function tourTable(k){const c=tCity(k),s=tourCityS(k);
 return ['you'].concat(c.rivals).map(key=>({key,name:key==='you'?tourMe():RIVALS[key].name,pts:s.pts[key]||0,sc:s.sc[key]||0})).sort((a,b)=>b.pts-a.pts||b.sc-a.sc)}
const tourMe=()=>ACCT.user&&ACCT.user.name?ACCT.user.name:'You';
const ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th');

// ---- portraits: small flat cartoon faces, drawn per rival
const FACE={you:{sk:1,h:'cap',hc:'#2b6f7a',bg:'#7cc4c8'},marina:{sk:0,h:'long',hc:'#a0482d'},gus:{sk:1,h:'bald',hc:'#9a9a9a',beard:1},pearl:{sk:0,h:'bun',hc:'#e8e4dc',gl:1},mac:{sk:0,h:'captain',hc:'#f2f2f2',beard:1},
 remi:{sk:2,h:'short',hc:'#1d1410'},chantal:{sk:1,h:'bob',hc:'#5a3a22'},dede:{sk:3,h:'curly',hc:'#1d1410'},josee:{sk:2,h:'long',hc:'#2b1d14'},
 brick:{sk:1,h:'buzz',hc:'#b4532a',beard:1},sully:{sk:0,h:'beanie',hc:'#3d6b3a'},wren:{sk:4,h:'bob',hc:'#e0b85a'},freddy:{sk:1,h:'beanie',hc:'#c2552b',beard:1,bc:'#c2552b'},
 ivy:{sk:3,h:'long',hc:'#141010'},theo:{sk:1,h:'short',hc:'#6b4423',gl:1},nadia:{sk:2,h:'bun',hc:'#1d1410'},prof:{sk:0,h:'bald',hc:'#cfcfcf',gl:1,beard:1}};
const SKIN=['#f6d3b3','#e5b08a','#c48a5c','#8d5a3b','#f2c7a0'];
function faceSvg(key,cls){const f=FACE[key]||FACE.you;const c=key==='you'?null:Object.values(CITIES).find(x=>x.rivals.includes(key)||x.champ===key);
 const shirt=c?TCOL[c.key]:'#2b6f7a',bg=f.bg||(c?TCOL[c.key]+'55':'#7cc4c8'),sk=SKIN[f.sk],hc=f.hc;let back='',front='';
 const fr='<path d="M19,27 C20,16 44,16 45,27 C40,21 35,20 32,20 C27,20 23,21 19,27Z" fill="'+hc+'"/>';
 if(f.h==='long'){back='<path d="M17,30 C15,12 49,12 47,30 L48,48 L39,44 L39,28 L25,28 L25,44 L16,48Z" fill="'+hc+'"/>';front=fr}
 else if(f.h==='bob'){back='<path d="M17,30 C16,11 48,11 47,30 L47,39 L17,39Z" fill="'+hc+'"/>';front='<path d="M19,27 C21,16 43,16 45,27 C38,21 26,21 19,27Z" fill="'+hc+'"/>'}
 else if(f.h==='bun')front=fr+'<circle cx="32" cy="13" r="5.5" fill="'+hc+'"/>';
 else if(f.h==='short')front='<path d="M19,28 C18,14 46,14 45,28 C43,22 38,19 31,20 C25,20 21,23 19,28Z" fill="'+hc+'"/>';
 else if(f.h==='buzz')front='<path d="M20,25 C21,15 43,15 44,25 C38,21 26,21 20,25Z" fill="'+hc+'" opacity=".85"/>';
 else if(f.h==='curly')front=[[22,20],[27,16],[33,15],[39,17],[43,22],[20,26],[44,27]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+hc+'"/>').join('');
 else if(f.h==='bald')front='<path d="M19,30 C19,24 21,22 22,22 L22,31Z M45,30 C45,24 43,22 42,22 L42,31Z" fill="'+hc+'"/>';
 else if(f.h==='beanie')front='<path d="M18,25 C18,9 46,9 46,25Z" fill="'+hc+'"/><rect x="17" y="22" width="30" height="5" rx="2.5" fill="'+hc+'" stroke="#00000033"/>';
 else if(f.h==='captain')front='<path d="M18,21 L46,21 L44,12 C39,8 25,8 20,12Z" fill="#1f2f52"/><rect x="18" y="18" width="28" height="3.5" fill="#e8b84a"/><ellipse cx="32" cy="22.5" rx="16" ry="2.6" fill="#141d33"/><circle cx="32" cy="14" r="2" fill="#e8b84a"/>';
 else if(f.h==='cap')front='<path d="M18,24 C18,12 46,12 46,24Z" fill="'+hc+'"/><path d="M40,23 L54,25 L52,27 L40,26Z" fill="'+hc+'"/><text x="32" y="22" font-size="7" text-anchor="middle" fill="#fff3d6" font-family="Bungee,sans-serif">LN</text>';
 const beard=f.beard?'<path d="M20,30 C21,44 43,44 44,30 C41,37 36,38 32,38 C28,38 23,37 20,30Z" fill="'+(f.bc||hc)+'"/>':'';
 const gl=f.gl?'<g fill="none" stroke="#2b1714" stroke-width="1.4"><circle cx="27" cy="29" r="3.6"/><circle cx="37" cy="29" r="3.6"/><path d="M30.6,29 L33.4,29"/></g>':'';
 return '<svg class="face '+(cls||'')+'" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="'+bg+'"/><clipPath id="fc'+key+'"><circle cx="32" cy="32" r="32"/></clipPath><g clip-path="url(#fc'+key+')">'+back+
  '<path d="M8,66 C10,50 21,45 32,45 C43,45 54,50 56,66Z" fill="'+shirt+'"/><rect x="28" y="38" width="8" height="8" fill="'+sk+'"/><circle cx="32" cy="28" r="13" fill="'+sk+'"/>'+beard+
  '<circle cx="27" cy="29" r="1.7" fill="#2b1714"/><circle cx="37" cy="29" r="1.7" fill="#2b1714"/>'+(f.beard?'':'<path d="M28,34 Q32,37.5 36,34" fill="none" stroke="#2b1714" stroke-width="1.5" stroke-linecap="round"/><circle cx="24" cy="33" r="2" fill="#f08a7a" opacity=".35"/><circle cx="40" cy="33" r="2" fill="#f08a7a" opacity=".35"/>')+gl+front+'</g></svg>'}

// ---- trophies
function trophySvg(k,won,cls){const c=tCity(k)||{name:'Maritimes'};const big=k==='mc';const g=won?'url(#tg'+k+')':'#4a3a33';
 return '<svg class="trophy '+(won?'won ':'')+(cls||'')+'" viewBox="0 0 80 96" aria-hidden="true"><defs><linearGradient id="tg'+k+'" x1="0" x2="1"><stop offset="0" stop-color="#b8862a"/><stop offset=".45" stop-color="#ffe08a"/><stop offset="1" stop-color="#c9952f"/></linearGradient></defs>'+
  '<path d="M18,10 C6,10 4,30 22,36" fill="none" stroke="'+g+'" stroke-width="5"/><path d="M62,10 C74,10 76,30 58,36" fill="none" stroke="'+g+'" stroke-width="5"/>'+
  '<path d="M16,6 L64,6 L62,24 C60,40 50,48 40,50 C30,48 20,40 18,24Z" fill="'+g+'"/><rect x="36" y="49" width="8" height="14" fill="'+g+'"/><path d="M24,63 L56,63 L60,74 L20,74Z" fill="'+g+'"/>'+
  '<rect x="16" y="74" width="48" height="16" rx="2" fill="'+(won?'#3a2418':'#3a2c27')+'"/><text x="40" y="85" font-size="7.5" text-anchor="middle" fill="'+(won?'#ffe08a':'#7a6a62')+'" font-family="Bungee,sans-serif">'+esc(c.name.toUpperCase())+'</text>'+
  (won?'<path d="M28,14 L32,30" stroke="#fff8" stroke-width="3" stroke-linecap="round"/><text x="40" y="34" font-size="13" text-anchor="middle" fill="#8a5a12" font-family="Bungee,sans-serif">'+(big?'\u2605':TOUR_ROUTE.indexOf(k)+1)+'</text>':'<text x="40" y="34" font-size="14" text-anchor="middle" fill="#6a5a52" font-family="Bungee,sans-serif">?</text>')+'</svg>'}

// ---- the map of the Maritimes (real coastlines from Natural Earth, see mapdata.js)
const mapPt=k=>{const c=tCity(k);return[c.x*MAP_W,c.y*MAP_H]};
const PIN_LBL={hfx:[13,6,'start'],mct:[12,20,'start'],sj:[12,17,'start'],fct:[-10,-17,'end']};
function routeD(a,b){const[x1,y1]=mapPt(a),[x2,y2]=mapPt(b);const mx=(x1+x2)/2,my=(y1+y2)/2,dx=x2-x1,dy=y2-y1;const cx=mx-dy*.25,cy=my+dx*.25;return`M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`}
function mapSvg(t){const anim=t.anim;let segs='',pins='';const L=MAP_LAND,W=MAP_W,H=MAP_H;
 for(let i=0;i<TOUR_ROUTE.length-1;i++){const a=TOUR_ROUTE[i],b=TOUR_ROUTE[i+1],d=routeD(a,b),open=tOpen(b);
  if(open&&anim===b)segs+=`<mask id="rm${i}"><path d="${d}" pathLength="1" class="rdraw" stroke="#fff" stroke-width="10" fill="none"/></mask><path id="rt${i}" d="${d}" class="route rnew" mask="url(#rm${i})"/>`;
  else segs+=`<path id="rt${i}" d="${d}" class="route ${open?'':'rlock'}"/>`}
 TOUR_ROUTE.forEach(k=>{const c=tCity(k),[x,y]=mapPt(k),s=t.c[k]||{},open=tOpen(k),st=s.won?'won':!open?'lock':t.at===k&&!t.done?'cur':'open';const [lx,ly,anc]=PIN_LBL[k];
  const nw=c.name.length*6.3+10,vw=c.venue.length*3.4+10,bx=anc==='end'?lx-Math.max(nw,vw):lx;
  pins+=`<g class="pin st-${st}${anim===k?' popin':''}${tPos()===k?' here':''}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})" data-h="tourpin" data-k="${k}" style="--pc:${TCOL[k]}">${st==='cur'?'<circle r="9" class="pulse"/>':''}
   <g class="plbl" transform="translate(${bx.toFixed(1)},${(ly-13).toFixed(1)})"><rect width="${Math.max(nw,vw).toFixed(1)}" height="23" rx="5"/><text x="5" y="10" class="pn">${esc(c.name)}</text><text x="5" y="19" class="pv">${esc(c.venue)}</text></g>
   <ellipse cx="0" cy="4" rx="11" ry="4" class="pshadow"/><circle r="9" class="pb"/><text y="3.2" class="pnum">${TOUR_ROUTE.indexOf(k)+1}</text>
   ${st==='won'?'<path d="M-5,-19 L5,-19 L4,-13 C3,-10 -3,-10 -4,-13Z M-1.5,-10 h3 v3 h-3Z M-4,-7 h8 v2 h-8Z" class="ptro"/>':''}${st==='lock'?'<path d="M-3,-1 v-1.6 a3,3 0 0 1 6,0 v1.6 M-4.2,-1 h8.4 v5.4 h-8.4Z" class="plock"/>':''}</g>`});
 const towns=Object.entries(MAP_TOWNS).map(([n,[x,y]])=>{const lf=x>340;return `<g class="town"><circle cx="${x}" cy="${y}" r="1.6"/><text x="${lf?x-4:x+4}" y="${y+(n==='Charlottetown'?8:3)}"${lf?' text-anchor="end"':''}>${n}</text></g>`}).join('');
 const grid=MAP_GRID.lon.map(([v,x])=>`<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`).join('')+MAP_GRID.lat.map(([v,y])=>`<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`).join('');
 const gl=MAP_GRID.lon.filter((_,i)=>i%2===0).map(([v,x])=>`<text x="${x}" y="${H-4}">${-v}\u00b0W</text>`).join('')+MAP_GRID.lat.map(([v,y])=>`<text x="${W-4}" y="${y-2}" text-anchor="end">${v}\u00b0N</text>`).join('');
 const land=k=>`<path d="${L[k]}" class="land ${k}"/>`;
 return `<svg class="tmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of the Maritimes tour route"><defs>
  <radialGradient id="seag" cx="55%" cy="45%" r="75%"><stop offset="0" stop-color="#1f6f86"/><stop offset="1" stop-color="#0d3d4f"/></radialGradient>
  <pattern id="wv" width="26" height="14" patternUnits="userSpaceOnUse"><path d="M0,9 q6.5,-5 13,0 t13,0" fill="none" stroke="#ffffff10" stroke-width="1"/></pattern>
  <pattern id="paper" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".5" fill="#8a6a4318"/><circle cx="4" cy="4" r=".4" fill="#8a6a4312"/></pattern>
  <filter id="ls" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#04212b" flood-opacity=".55"/></filter></defs>
  <rect width="${W}" height="${H}" fill="url(#seag)"/><rect width="${W}" height="${H}" fill="url(#wv)"/>
  <g class="grid">${grid}</g>
  <g class="shoal">${['qc','me','nl','nb','ns','pei'].map(k=>`<path d="${L[k]}"/>`).join('')}</g>
  <g class="shoal2">${['qc','me','nl','nb','ns','pei'].map(k=>`<path d="${L[k]}"/>`).join('')}</g>
  <g filter="url(#ls)">${land('qc')}${land('me')}${land('nl')}${land('nb')}${land('ns')}${land('pei')}</g>
  <g class="paper">${['nb','ns','pei'].map(k=>`<path d="${L[k]}" fill="url(#paper)"/>`).join('')}</g>
  <text x="70" y="96" class="prov">NEW BRUNSWICK</text><text x="306" y="178" class="prov" transform="rotate(-32 306 178)">NOVA SCOTIA</text><text x="284" y="111" class="prov sm" transform="rotate(-12 284 111)">P.E.I.</text>
  <text x="58" y="24" class="nbr">QU\u00c9BEC</text><text x="22" y="200" class="nbr">MAINE</text><text x="22" y="208" class="nbr sm">U.S.A.</text><text x="392" y="22" class="nbr" text-anchor="end">NEWFOUNDLAND</text>
  <text x="270" y="44" class="sea">Gulf of St. Lawrence</text><text x="262" y="134" class="sea sm" transform="rotate(-6 262 134)">Northumberland Strait</text>
  <text x="116" y="236" class="sea" transform="rotate(-38 116 236)">Bay of Fundy</text><text x="92" y="252" class="sea">Gulf of Maine</text><text x="318" y="262" class="sea big">Atlantic Ocean</text><text x="390" y="96" class="sea sm" transform="rotate(-72 390 96)">Cabot Strait</text>
  <g class="gl">${gl}</g>${towns}
  <g class="ship" transform="translate(346,248) scale(.9)"><path d="M-8,0 L8,0 L5,4 L-5,4Z"/><path d="M0,-11 L0,0 M0,-10 L6,-2 L0,-2"/></g>
  <g class="ship" transform="translate(205,68) scale(.75)"><path d="M-8,0 L8,0 L5,4 L-5,4Z"/><path d="M0,-11 L0,0 M0,-10 L6,-2 L0,-2"/></g>
  <g transform="translate(30,266) scale(.85)" class="compass"><circle r="15"/><circle r="11" class="ci"/><path d="M0,-20 L3.5,0 L0,3 L-3.5,0Z" class="cn"/><path d="M0,20 L3.5,0 L0,-3 L-3.5,0Z"/><path d="M-20,0 L0,-2.5 L2,0 L0,2.5Z M20,0 L0,-2.5 L-2,0 L0,2.5Z" class="ce"/><text y="-23" text-anchor="middle">N</text></g>
  <g transform="translate(${W-14-MAP_KM100},${H-16})" class="scale"><rect width="${MAP_KM100/2}" height="3"/><rect x="${MAP_KM100/2}" width="${MAP_KM100/2}" height="3" class="w"/><text y="-3">0</text><text x="${MAP_KM100}" y="-3" text-anchor="end">100 km</text></g>
  <g class="lhouse" transform="translate(${MAP_LH[0]},${MAP_LH[1]})"><path d="M-2,0 L2,0 L1.2,-9 L-1.2,-9Z" fill="#fff3d6"/><rect x="-1.6" y="-11" width="3.2" height="2" fill="#e0533f"/><path d="M0,-10 L-26,-18 L-26,-2Z" class="beam"/></g>
  ${segs}${pins}<defs><radialGradient id="pbChrome" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#d7dde3"/><stop offset=".7" stop-color="#7d8791"/><stop offset="1" stop-color="#2c333a"/></radialGradient></defs>${carSvg(t)}
  <g class="clouds"><g class="cloud c1"><ellipse cx="0" cy="0" rx="22" ry="7"/><ellipse cx="10" cy="-5" rx="12" ry="7"/><ellipse cx="-9" cy="-3" rx="10" ry="6"/></g><g class="cloud c2"><ellipse cx="0" cy="0" rx="18" ry="6"/><ellipse cx="8" cy="-4" rx="10" ry="6"/></g><g class="cloud c3"><ellipse cx="0" cy="0" rx="26" ry="8"/><ellipse cx="-10" cy="-5" rx="13" ry="7"/><ellipse cx="12" cy="-4" rx="11" ry="6"/></g></g>
  <rect x="3" y="3" width="${W-6}" height="${H-6}" class="frame"/><rect x="6" y="6" width="${W-12}" height="${H-12}" class="frame in"/></svg>`}

const MAP_LH=[248,226];
const tPos=()=>{const t=tourGet();return t.pos&&tOpen(t.pos)?t.pos:t.at};
function carSvg(t){const k=tPos(),[x,y]=mapPt(k);
 // the player marker: a chrome pinball rolling from city to city
 return `<g id="tcar" transform="translate(${x.toFixed(1)},${(y-9).toFixed(1)})"><g class="carbob"><g id="tcarw">
  <ellipse cx="0" cy="9.5" rx="8.5" ry="2.2" class="cshadow"/>
  <g class="ptrail"><path d="M-9,-4 L-24,-6 M-9,0 L-28,0 M-9,4 L-24,6"/></g>
  <circle r="9" fill="url(#pbChrome)" class="pball"/>
  <g class="pspin"><path d="M-8.6,2.6 Q0,6.2 8.6,2.6" class="pseam"/></g>
  <ellipse cx="-3.2" cy="-3.6" rx="3.4" ry="2.3" fill="#fff" opacity=".9" transform="rotate(-30 -3.2 -3.6)"/>
  <circle cx="3.6" cy="4" r="1" fill="#fff" opacity=".5"/>
  <circle r="9" fill="none" class="pring"/></g></g></g>`}
function carTravel(from,to,done){const ia=TOUR_ROUTE.indexOf(from),ib=TOUR_ROUTE.indexOf(to);if(ia<0||ib<0||ia===ib){done&&done();return}
 const segs=[];if(ib>ia)for(let i=ia;i<ib;i++)segs.push([i,1]);else for(let i=ia-1;i>=ib;i--)segs.push([i,-1]);
 const parts=segs.map(([i,d])=>{const el=$('rt'+i);return{el,d,len:el?el.getTotalLength():0}}).filter(p=>p.el);const total=parts.reduce((a,p)=>a+p.len,0);if(!total){done&&done();return}
 const car=$('tcar'),cw=$('tcarw');if(!car){done&&done();return}ui.carBusy=1;car.classList.add('driving');snd('take');
 const dur=Math.max(900,total*14);let t0=null;
 const at=dist=>{let d=dist;for(const p of parts){if(d<=p.len){const L=p.d>0?d:p.len-d;return{pt:p.el.getPointAtLength(L),pt2:p.el.getPointAtLength(Math.min(p.len,Math.max(0,L+p.d*1.5)))}}d-=p.len}const p=parts[parts.length-1];const L=p.d>0?p.len:0;return{pt:p.el.getPointAtLength(L),pt2:p.el.getPointAtLength(L)}};
 const step=ts=>{if(!car.isConnected){ui.carBusy=0;return}if(t0==null)t0=ts;const k=Math.min(1,(ts-t0)/dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;const{pt,pt2}=at(total*e);
  const dx=pt2.x-pt.x,dy=pt2.y-pt.y;let a=Math.atan2(dy,dx)*180/Math.PI;const flip=dx<-0.01?-1:1;if(flip<0)a=180-a;if(a>180)a-=360;a=Math.max(-35,Math.min(35,a));
  car.setAttribute('transform',`translate(${pt.x.toFixed(1)},${(pt.y-9).toFixed(1)})`);{const sp=cw.querySelector('.pspin'),tr=cw.querySelector('.ptrail');if(sp)sp.setAttribute('transform',`rotate(${((total*e)*6.4%360).toFixed(1)})`);if(tr&&Math.abs(dx)+Math.abs(dy)>.05)tr.setAttribute('transform',`rotate(${(Math.atan2(dy,dx)*180/Math.PI).toFixed(1)})`)}
  if(k<1)requestAnimationFrame(step);else{car.classList.remove('driving');car.classList.add('arrive');setTimeout(()=>car.classList.remove('arrive'),500);ui.carBusy=0;done&&done()}};requestAnimationFrame(step)}
function levelCard(k){const t=tourGet(),c=tCity(k),cs=tourCityS(k),ph=tourPhase(k);const pl=tourTable(k).findIndex(r=>r.key==='you')+1;
 const line=ph==='season'?`League night ${cs.night+1} of ${c.nights}`+(cs.night?` \u00b7 you\u2019re ${ord(pl)}`:''):ph==='champ'?`Champion match vs ${RIVALS[c.champ].name}`:ph==='missed'?'Season over: replay to qualify':'City champion \u00b7 trophy won';
 const csBtn=k==='fct'&&(t.done||t.testAll)?`<button class="tgo2" data-h="tourcs">\u2605 Championship</button>`:'';
 return `<div class="tlevel" id="tlevel" style="--pc:${TCOL[k]}"><div class="tlvn">${TOUR_ROUTE.indexOf(k)+1}</div><div class="tlvt"><small>${esc(c.name.toUpperCase())}${cs.won?' \u00b7 \u2605':''}</small><b>${esc(c.venue)}</b><em>${line}</em></div><div class="tlvb"><button class="tgo" data-h="tourcity" data-k="${k}">Enter \u203a</button>${csBtn}</div></div>`}
function tourPin(k){if(ui.carBusy)return;const t=tourGet();
 if(!tOpen(k)){const g=document.querySelector(`.pin[data-k="${k}"]`);if(g){g.classList.remove('nope');void g.getBBox();g.classList.add('nope')}const i=TOUR_ROUTE.indexOf(k);toast(`Win ${tCity(TOUR_ROUTE[i-1]).name} to unlock ${tCity(k).name}`);return}
 const from=tPos();if(k===from){ui.tourCity=k;showHome('tourcity');$('home').scrollTop=0;return}
 const lv=$('tlevel');if(lv)lv.classList.add('away');
 carTravel(from,k,()=>{t.pos=k;tourSave();const l2=$('tlevel');if(l2){l2.outerHTML=levelCard(k)}document.querySelectorAll('.tmap .pin').forEach(g=>g.classList.toggle('here',g.dataset.k===k))})}
function tourIntro(onDone){const ov=document.createElement('div');ov.className='tintro';
 const bld=[[20,60],[34,90],[48,70],[60,120],[74,84],[88,104],[100,66],[112,140],[126,96],[140,78],[152,110],[166,88],[180,64],[194,100],[208,124],[222,82],[236,96],[250,70],[264,112],[278,86],[292,74],[306,98],[320,62],[334,88],[348,76],[362,104],[376,70]].map(([x,h])=>`<rect x="${x}" y="${420-h}" width="13" height="${h}"/>`).join('');
 const lights=Array.from({length:46},(_,i)=>`<rect x="${22+((i*37)%350)}" y="${300+((i*53)%110)}" width="2.2" height="2.6" style="animation-delay:${(i%9)*.3}s"/>`).join('');
 ov.innerHTML=`<svg viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="isky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b1a"/><stop offset=".55" stop-color="#12304a"/><stop offset="1" stop-color="#1d4a5e"/></linearGradient>
   <linearGradient id="isea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f3346"/><stop offset="1" stop-color="#04121c"/></linearGradient><radialGradient id="ichrome" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#dfe6ec"/><stop offset=".68" stop-color="#7b8894"/><stop offset="1" stop-color="#1c252d"/></radialGradient><clipPath id="iwater"><rect x="-60" y="-80" width="120" height="82"/></clipPath><radialGradient id="ifog"><stop offset="0" stop-color="#c9d6dc" stop-opacity=".95"/><stop offset="1" stop-color="#c9d6dc" stop-opacity="0"/></radialGradient></defs>
  <rect width="400" height="700" fill="url(#isky)"/>${Array.from({length:40},(_,i)=>`<circle cx="${(i*71)%400}" cy="${(i*37)%260}" r="${i%3?0.8:1.3}" class="star" style="animation-delay:${(i%7)*.4}s"/>`).join('')}
  <circle cx="352" cy="58" r="15" fill="#f4eccb" opacity=".8"/>
  <g class="icity"><g fill="#0a1a26">${bld}<path d="M150,420 L150,300 L160,288 L170,300 L170,420Z"/><rect x="155" y="270" width="10" height="20"/><circle cx="160" cy="280" r="3.5" fill="#f4eccb"/></g>
   <g class="ilights" fill="#ffd77a">${lights}</g><path d="M230,420 Q290,330 350,420" fill="none" stroke="#0a1a26" stroke-width="3"/><path d="M230,420 Q290,345 350,420" fill="none" stroke="#ffd77a55" stroke-width="1" stroke-dasharray="2 4"/>
   <g class="isign"><rect x="60" y="392" width="62" height="16" rx="3" fill="#0a1a26" stroke="#ff5aa8" stroke-width="1.3"/><text x="91" y="404" text-anchor="middle">SALTY DOG</text></g></g>
  <g class="ilh" transform="translate(300,440)"><path d="M-5,0 L5,0 L3,-26 L-3,-26Z" fill="#e6e0cf"/><rect x="-4" y="-31" width="8" height="5" fill="#e0533f"/><path d="M0,-28 L-90,-44 L-90,-12Z" class="ibeam"/></g>
  <rect y="420" width="400" height="280" fill="url(#isea)"/>
  <g class="iwaves">${Array.from({length:9},(_,i)=>`<path d="M-40,${440+i*28} q20,-6 40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0" class="iw" style="animation-duration:${5+i%3}s;opacity:${.25+i*.07}"/>`).join('')}</g>
  <g class="iboat" transform="translate(200,600)"><g class="isurf"><g class="ibob">
   <ellipse cx="0" cy="2" rx="56" ry="9" fill="#04121c" opacity=".55"/>
   <g clip-path="url(#iwater)"><circle cx="0" cy="-22" r="34" fill="url(#ichrome)"/><path d="M-30,-6 Q0,8 30,-6" fill="none" stroke="#ffffff55" stroke-width="2"/>
    <ellipse cx="-11" cy="-36" rx="11" ry="7" fill="#fff" opacity=".85" transform="rotate(-28 -11 -36)"/><circle cx="14" cy="-12" r="3" fill="#ffd77a" opacity=".7"/><path d="M-24,-44 Q-34,-26 -26,-8" fill="none" stroke="#ffffff66" stroke-width="1.5"/></g>
   <g class="iripple"><ellipse cx="0" cy="2" rx="40" ry="5" fill="none" stroke="#bfe6ee88" stroke-width="1.4"/><ellipse cx="0" cy="3" rx="58" ry="8" fill="none" stroke="#bfe6ee44" stroke-width="1.2"/></g>
   <path d="M-34,0 q8,-4 17,0 t17,0 t17,0 t17,0" fill="none" stroke="#fff3d688" stroke-width="1.6"/></g></g></g></g>
  <g class="ifog f1"><ellipse cx="120" cy="420" rx="260" ry="90" fill="url(#ifog)"/><ellipse cx="320" cy="380" rx="230" ry="80" fill="url(#ifog)"/></g>
  <g class="ifog f2"><ellipse cx="260" cy="470" rx="280" ry="100" fill="url(#ifog)"/><ellipse cx="40" cy="360" rx="200" ry="90" fill="url(#ifog)"/></g>
  <g class="ifog f3"><ellipse cx="200" cy="300" rx="320" ry="160" fill="url(#ifog)"/></g></svg>
  <div class="icap c1">Somewhere off the coast of Nova Scotia\u2026</div>
  <div class="icap c2"><b>HALIFAX</b><span>First stop on the Maritime Pinball League Tour</span></div>
  <button class="iskip">Skip \u203a</button>`;
 document.body.appendChild(ov);setTimeout(()=>snd('mb'),2600);let ended=false;
 const end=()=>{if(ended)return;ended=true;ov.classList.add('out');setTimeout(()=>{ov.remove();onDone&&onDone()},600)};
 ov.querySelector('.iskip').onclick=end;setTimeout(end,10200)}
function tourMapScreen(){const t=tourGet();const anim=t.anim;if(anim)setTimeout(()=>{if(TOUR&&TOUR.anim===anim){TOUR.anim=null;tourSave();if(ui.home==='tour'&&$('tcar')&&tPos()!==anim)tourPin(anim)}},3300);
 const won=TOUR_ROUTE.filter(k=>t.c[k]&&t.c[k].won).length;const cur=tCity(t.at),cs=tourCityS(t.at),ph=tourPhase(t.at);
 const curLine=t.done?'You conquered the Maritimes. Replay any city for fun.':ph==='season'?`League night ${cs.night+1} of ${cur.nights}`+(cs.night?` \u00b7 you\u2019re ${ord(tourTable(t.at).findIndex(r=>r.key==='you')+1)}`:''):ph==='champ'?`Champion match vs ${RIVALS[cur.champ].name}`:ph==='missed'?'Season over: replay to qualify':'City won';
 const stops=TOUR_ROUTE.map((k,i)=>{const c=tCity(k),s=t.c[k]||{},open=tOpen(k);const chip=s.won?'<i class="tchip won">TROPHY</i>':!open?'<i class="tchip">LOCKED</i>':t.at===k?'<i class="tchip cur">NOW PLAYING</i>':'<i class="tchip">OPEN</i>';
  return `<button class="tstop${open?'':' locked'}" ${open?`data-h="tourcity" data-k="${k}"`:'disabled'} style="--pc:${TCOL[k]}"><span class="tsn">${i+1}</span><span class="tst"><b>${esc(c.name)}</b><small>${open?esc(c.venue)+' \u00b7 '+c.machines.length+' machines':'Win '+esc(tCity(TOUR_ROUTE[i-1]).name)+' to unlock'}</small></span>${chip}</button>`}).join('');
 return `<div class="hw tourw"><div class="thead"><div class="tkick">MARITIME PINBALL LEAGUE</div><h1 class="tttl">City Tour</h1><div class="tsub">${t.hard?'<b class="thard">HARD MODE</b> \u00b7 ':''}${won}/4 cities \u00b7 ${TOUR_MACHINES.length} machines \u00b7 16 rivals</div>${t.titles&&t.titles.mc?`<div class="tbadge">\u265B Maritime Champion${t.titles.hard?' \u00b7 Iron Maritimer':''}</div>`:''}</div>
  <div class="tmapcard">${mapSvg(t)}${anim?`<div class="tunlock" style="--pc:${TCOL[anim]}"><small>NEW CITY UNLOCKED</small><b>${esc(tCity(anim).name)}</b></div>`:''}</div>
  ${levelCard(tPos())}${t.done&&false?`<button class="tcur" data-h="tourcs" style="--pc:#e8b84a"><span class="tcurl"><small>${csGet().stage==='won'?'CHAMPION':'FINAL STOP \u00b7 FLIPPINS'}</small><b>Maritime Championship</b><em>${({semi:'Semifinal next',out:'Replay the semifinal',final:'The final is next',lost:'Replay the final',won:'You are the Maritime Champion'})[csGet().stage]}</em></span><span class="tgo">Enter \u203a</span></button>`:false?`<button class="tcur" data-h="tourcity" data-k="${t.at}" style="--pc:${TCOL[t.at]}"><span class="tcurl"><small>NEXT UP \u00b7 ${esc(cur.name.toUpperCase())}</small><b>${esc(cur.venue)}</b><em>${curLine}</em></span><span class="tgo">Enter \u203a</span></button>`:''}
  <div class="tstops">${stops}${t.done||t.testAll?`<button class="tstop cs" data-h="tourcs" style="--pc:#e8b84a"><span class="tsn">\u2605</span><span class="tst"><b>Maritime Championship</b><small>Flippins \u00b7 8 players \u00b7 semifinal and final</small></span>${t.cs&&t.cs.stage==='won'?'<i class="tchip won">CHAMPION</i>':'<i class="tchip">OPEN</i>'}</button>`:''}</div>
  <div class="tshelf"><div class="tshl">Trophy shelf</div><div class="tshr">${TOUR_ROUTE.map(k=>trophySvg(k,!!(t.c[k]&&t.c[k].won),t.hard?'hard':'')).join('')}${trophySvg('mc',!!(t.cs&&t.cs.stage==='won'),'mcs'+(t.hard?' hard':''))}</div></div>
  <div class="tfoot"><button class="hb" data-h="testbench">Back</button><button class="lnk" data-h="tourintro">Replay the intro</button><button class="lnk" data-h="tourreset">Start the tour over</button>${ACCT.user&&ACCT.user.admin?'<button class="lnk" data-h="tourbench">Machine test bench</button>':''}</div>${tourOn()?`<div class="ttest"><span>Testing: unlock every city and the championship</span><button class="tog${t.testAll?' on':''}" data-h="tourtest">${t.testAll?'On':'Off'}</button></div>`:''}
  <p class="lbnote tsave">${SITE&&ACCT.signedIn?'Progress is saved to your account.':'Progress is saved on this device. Sign in to keep it across devices.'+signInBtn()}</p></div>`}

function tourCityHtml(){const k=ui.tourCity||tourGet().at,c=tCity(k),s=tourCityS(k),ph=tourPhase(k),t=tourGet();const ch=RIVALS[c.champ];
 const pips=Array.from({length:c.nights},(_,i)=>`<span class="tpip ${i<s.night?'done':i===s.night&&ph==='season'?'now':''}">${i+1}</span>`).join('<i class="tpl"></i>')+`<i class="tpl"></i><span class="tpip crown ${ph==='champ'?'now':s.won?'done':''}">\u265B</span>`;
 const mcard=mk=>{const m=tourMachine(mk);return `<div class="tmini era-${m.era}" style="--mc:${m.col}"><span class="tmart">${tourArt(m)}</span><span><b>${esc(m.name)}</b><small>${m.year} \u00b7 ${ERA_NAME[m.era]}</small></span></div>`};
 const saved=store.get('ln_save',null),cont=saved&&saved.tour&&saved.tour.city===k&&saved.phase!=='over';
 let cta;
 if(ph==='season'){const ms=nightMachines(c,s.night).map(tourMachine);
  cta=`<div class="tcta"><div class="tctah"><small>LEAGUE NIGHT ${s.night+1} OF ${c.nights}</small><b>Tonight: 3 games</b></div>
   <div class="tminis">${ms.map((m,i)=>`<div class="tmini era-${m.era}" style="--mc:${m.col}"><span class="tmn">${i+1}</span><span class="tmart">${tourArt(m)}</span><span><b>${esc(m.name)}</b><small>${m.year} \u00b7 ${ERA_NAME[m.era]}</small></span></div>`).join('')}</div>
   <div class="tvs"><span class="tfaces">${faceSvg('you')}${c.rivals.map(r=>faceSvg(r)).join('')}</span><span>You vs ${c.rivals.map(r=>esc(RIVALS[r].name)).join(', ')}</span></div>
   <button class="hb pri tplay" data-h="tourgo">${cont?'Continue tonight\u2019s games':'Play League Night '+(s.night+1)}</button></div>`}
 else if(ph==='champ')cta=`<div class="tcta champ"><div class="tctah"><small>YOU QUALIFIED</small><b>Champion match</b></div>
   <div class="tversus"><div>${faceSvg('you','big')}<b>${esc(tourMe())}</b></div><i>VS</i><div class="tcrown">${faceSvg(c.champ,'big')}<b>${esc(ch.name)}</b><small>${esc(c.name)} champion</small></div></div>
   <p class="tquote">\u201c${esc(ch.style)}.\u201d</p><p class="lbnote">Head to head on all ${c.machines.length} machines. Most league points takes the ${esc(c.name)} trophy.${s.tries?` Attempts so far: ${s.tries}.`:''}</p>
   <button class="hb pri tplay" data-h="tourgo">${cont?'Continue the match':s.tries?'Rematch':'Play the champion match'}</button></div>`;
 else if(ph==='missed'){const pl=tourTable(k).findIndex(r=>r.key==='you')+1;cta=`<div class="tcta"><div class="tctah"><small>SEASON OVER</small><b>You finished ${ord(pl)}</b></div><p class="lbnote">Only the top 2 qualify for the champion match. Run the season again: your rivals are waiting.</p><button class="hb pri tplay" data-h="tourreplay">Replay the season</button></div>`}
 else{const nx=TOUR_ROUTE[TOUR_ROUTE.indexOf(k)+1];cta=`<div class="tcta won"><div class="tctah"><small>CITY CHAMPION</small><b>${esc(c.name)} is yours</b></div><div class="twon">${trophySvg(k,true,'big')}</div><p class="lbnote">Won ${new Date(s.won).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}${s.tries>1?` after ${s.tries} tries`:''}.</p>${nx?`<button class="hb pri tplay" data-h="tourcity" data-k="${nx}">Next stop: ${esc(tCity(nx).name)} \u203a</button>`:'<button class="hb pri tplay" data-h="tourcs">Maritime Championship \u203a</button>'}<button class="lnk" data-h="tourreplay">Replay this season for fun</button></div>`}
 const tb=tourTable(k);const rows=tb.map((r,i)=>`<tr class="${r.key==='you'?'me':''}${i===1?' qline':''}"><td class="trk">${i+1}</td><td class="tfc">${faceSvg(r.key,'sm')}</td><td>${esc(r.name)}${i<2&&s.night>0?'<i class="tq">Q</i>':''}</td><td class="tpt">${r.pts}<small>${PTS}</small></td><td class="tsc">${PK(r.sc)}</td></tr>`).join('');
 const rv=c.rivals.map(r=>`<div class="trv">${faceSvg(r)}<span><b>${esc(RIVALS[r].name)}</b><em>${esc(RIVALS[r].style)}</em></span></div>`).join('');
 return `<div class="hw tourw tcityw" style="--pc:${TCOL[k]}"><button class="tback" data-h="tourmap">\u2039 Map</button>
  <div class="thero"><div class="tcityn">${esc(c.name.toUpperCase())}</div><div class="neon">${esc(c.venue)}</div><p>${esc(c.blurb)}</p><div class="tpips">${pips}</div></div>
  ${cta}
  <div class="tsec"><div class="tsech">Season standings<small>${s.night}/${c.nights} nights \u00b7 top 2 qualify</small></div><table class="tstand">${rows}</table></div>
  <div class="tsec"><div class="tsech">The regulars</div><div class="trvs">${rv}<div class="trv champ">${faceSvg(c.champ)}<span><b>\u265B ${esc(ch.name)}</b><em>${esc(c.name)} champion. ${esc(ch.style)}</em></span></div></div></div>
  <div class="tsec"><div class="tsech">Machines at ${esc(c.venue)}<small>you play them in league order</small></div>${barWall(c.machines.map(k=>wallEntry(tourMachine(k))),'view','venue')}</div>
  ${t.unlocked.length<2&&!s.night?'<p class="lbnote">Each league night is 3 games against the three regulars. League points add up over 3 nights (9 games). Finish top 2 and you face the city champion head to head. Beat them to move on.</p>':''}</div>`}

// ================= BAR WALL: machines side by side =================
// Original four machines get an era and year so they sit on the wall with the tour machines.
const ORIG_META={'Haunted Lighthouse':{era:'dmd',year:1993,blurb:'Lock three balls in the lighthouse to light multiball. A classic mid-90s ghost story.'},
 'Kraken Cruise':{era:'dmd',year:1996,blurb:'Sail out, find the Kraken and chase big jackpots. Generous, but greedy shots tilt.'},
 'Disco Inferno':{era:'dmd',year:1991,blurb:'Dance-floor modes and a glittering multiball. Bright, fast and very 70s.'},
 'Space Cowboy':{era:'dmd',year:1994,blurb:'Rope the comets, ride the meteor shower. A frontier space western.'}};
const ALL_DEFS=()=>M.concat(TOUR_MACHINES,ED2);
// results, history and high score boards use bName: the reworked originals (ED2) post to fresh boards, the classic boards keep their plain names
const bName=d=>d?(d.board||d.name):'';
const ED2_BY=Object.fromEntries(ED2.map(d=>[d.name,d]));
// v0.59: online tables play the reworked originals; a machine key (or an old o:Name key) to its index in that list (-1: random)
const onIdx=k=>k?ONLINE_DEFS.findIndex(d=>d.key===tnKey(k)):-1;
const freeDefs=()=>{try{if(localStorage_has_cfg())return M}catch(e){}return ED2}; // the machine editor's custom classics replace the reworked editions while they're on
function wallEntry(def){const tour=!!def.deck&&!def.ed;const meta=def.ed?Object.assign({},ORIG_META[def.name]||{era:'dmd',year:1995},{blurb:def.blurb}):tour?def:(ORIG_META[def.name]||{era:'dmd',year:1995,blurb:''});
 return{key:def.deck?def.key:'o:'+def.name,name:def.name,era:meta.era,year:meta.year,blurb:meta.blurb||'',col:tour?def.col:machColor(def.name),def,tour,city:def.city,ed:def.ed||0}}
// Free play list: the original four plus tour machines from cities you've won (all of them while testing)
function freePlayList(){const t=store.get('ln_tour',null);const won=k=>t&&t.fmt===2&&(t.testAll||(t.c&&t.c[k]&&t.c[k].won)||(t.prev&&t.prev.c&&t.prev.c[k]));
 return freeDefs().map(wallEntry).concat(TOUR_MACHINES.filter(m=>m.city&&won(m.city)).map(wallEntry))}
function cabSvg(e){const c=e.col||'#e7b84a',era=e.era,nm=esc(e.name.length>16?e.name.split(' ')[0]:e.name).toUpperCase();
 const legs='<path d="M20,178 L22,200 M100,178 L98,200 M34,178 L35,196 M86,178 L85,196" stroke="#888" stroke-width="3"/>';
 const body={em:'#7a4a24',ss:'#161616',dmd:'#1c1c22',modern:'#121226'}[era]||'#1c1c22';
 const trim={em:'#d9d9d9',ss:c,dmd:'#555',modern:c}[era];
 const pf=`<path d="M10,146 L110,146 L94,104 L26,104Z" fill="${c}" opacity=".9"/><path d="M26,104 L94,104 L110,146 L10,146Z" fill="url(#pfg)" opacity=".45"/><path d="M26,104 L10,146 M94,104 L110,146" stroke="${trim}" stroke-width="2"/><path d="M45,133 L55,139 M75,133 L65,139" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="60" cy="126" r="2.6" fill="#ddd"/>
  <g class="ins"><circle cx="42" cy="114" r="2.4"/><circle cx="60" cy="110" r="2.4"/><circle cx="78" cy="114" r="2.4"/><circle cx="48" cy="124" r="2"/><circle cx="72" cy="124" r="2"/></g>`;
 const cab=`<path d="M10,146 L110,146 L104,178 L16,178Z" fill="${body}" stroke="${trim}" stroke-width="1.5"/><path d="M10,146 L16,178 L19,178 L14,146Z" fill="#0004"/>
  ${era==='ss'?`<path d="M22,152 L44,176 M80,150 L100,172" stroke="${c}" stroke-width="3" opacity=".7"/>`:''}${era==='modern'?`<path d="M11,147 L17,177" class="blade" stroke="${c}" stroke-width="2.5"/><path d="M109,147 L103,177" class="blade" stroke="${c}" stroke-width="2.5"/>`:''}
  <rect x="50" y="154" width="20" height="14" rx="2" fill="#000a" stroke="${trim}" stroke-width="1"/><circle cx="56" cy="161" r="1.8" class="coin"/><circle cx="64" cy="161" r="1.8" class="coin"/>`;
 let box='';
 if(era==='em')box=`<path d="M26,102 L26,46 Q60,22 94,46 L94,102Z" fill="#7a4a24" stroke="#d9d9d9" stroke-width="2"/><path d="M32,98 L32,50 Q60,30 88,50 L88,98Z" fill="${c}"/><circle cx="60" cy="62" r="11" fill="#fff3" /><text x="60" y="66" class="bxt">${nm}</text>
   <g class="reels"><rect x="36" y="82" width="11" height="10" fill="#111"/><rect x="48" y="82" width="11" height="10" fill="#111"/><rect x="60" y="82" width="11" height="10" fill="#111"/><rect x="72" y="82" width="11" height="10" fill="#111"/><text x="41.5" y="90">0</text><text x="53.5" y="90">0</text><text x="65.5" y="90">0</text><text x="77.5" y="90">0</text></g>`;
 else if(era==='ss')box=`<rect x="24" y="40" width="72" height="62" fill="#111" stroke="${c}" stroke-width="2"/><rect x="29" y="45" width="62" height="38" fill="${c}"/><path d="M29,83 L91,45" stroke="#0003" stroke-width="10"/><text x="60" y="68" class="bxt">${nm}</text><rect x="32" y="87" width="56" height="10" fill="#000"/><text x="60" y="95.5" class="led">00 000</text>`;
 else if(era==='modern')box=`<path d="M48,30 L72,30 L78,38 L42,38Z" fill="${c}" class="topper"/><rect x="20" y="38" width="80" height="66" rx="3" fill="#0c0c1c" stroke="${c}" stroke-width="2"/><rect x="25" y="43" width="70" height="50" rx="2" fill="url(#lcd${e.key.replace(/[^a-z0-9]/gi,'')})"/><text x="60" y="72" class="bxt lcdt">${nm}</text><rect x="25" y="96" width="70" height="4" class="blade" fill="${c}"/>
   <defs><linearGradient id="lcd${e.key.replace(/[^a-z0-9]/gi,'')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="#2a1660"/></linearGradient></defs>`;
 else box=`<rect x="22" y="36" width="76" height="68" fill="#18181e" stroke="#555" stroke-width="2"/><rect x="27" y="41" width="66" height="34" fill="${c}"/><text x="60" y="62" class="bxt">${nm}</text><rect x="27" y="80" width="66" height="18" fill="#120800"/><rect x="27" y="80" width="66" height="18" fill="url(#dmdg)"/><text x="60" y="93" class="dmdt">${({'Haunted Lighthouse':'BOO!','Kraken Cruise':'RELEASE','Disco Inferno':'GROOVY','Space Cowboy':'YEEHAW'})[e.name]||'PRESS START'}</text>
   <circle cx="20" cy="90" r="0" />`;
 return `<svg class="cab era-${era}" viewBox="0 0 120 204" aria-hidden="true"><defs><linearGradient id="pfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><pattern id="dmdg" width="2" height="2" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".45" fill="#ff8a1a33"/></pattern></defs>
  <ellipse cx="60" cy="200" rx="46" ry="4" fill="#0006"/>${legs}${cab}${pf}${box}</svg>`}
// mode: 'cpick' (Tonight's slot picker), 'cplay' (Machines screen), 'view' (tour venue, look only)
function barWall(list,mode,id){ui.walls=ui.walls||{};const sel=Math.min(ui.walls[id]||0,list.length-1);
 return `<div class="barwall" data-wall="${id}" data-mode="${mode}"><div class="bwneon">${mode==='view'?'ON THE FLOOR':'FREE PLAY'}</div><div class="bwrow">${list.map((e,i)=>`<button class="bwcab${i===sel?' on':''}" data-wi="${i}" style="--mc:${e.col}">${cabSvg(e)}<span class="bwn">${esc(e.name)}</span></button>`).join('')}</div>
  <div class="bwfloor"></div><div class="bwinfo" id="bwi-${id}">${wallInfo(list[sel],mode)}</div></div>`}
function wallInfo(e,mode){if(!e)return '';const ERAS={em:'Electromechanical',ss:'Solid state',dmd:'Dot matrix',modern:'Modern'};
 const feats=[];const ob=e.def.obj||[];if(ob.some(o=>o.mb))feats.push('Multiball');if(ob.some(o=>o.video))feats.push('Video mode');if(ob.some(o=>o.sj))feats.push('Super jackpot');if(ob.some(o=>o.hurry||o.hup))feats.push('Hurry-up');if(ob.some(o=>o.fz))feats.push('Frenzy');if(ob.some(o=>o.fog))feats.push('Fog');if(ob.some(o=>o.lap))feats.push('Laps');if(e.era==='em')feats.push('Special');
 const city=e.city?CITIES.find(c=>c.key===e.city):null;
 let act='';
 if(mode==='cpick')act=`<button class="hb pri" data-h="cpickput" data-k="${esc(e.key)}">${ui.cPickQ?'Select this machine':'Put in slot '+((ui.cSlot|0)+1)}</button>`;
 if(mode==='cplay')act=mLocked(e.key)?`<p class="c-lockmsg">\u{1F512} Unlock in the City Tour</p>`:`<button class="hb pri" data-h="cplaym" data-k="${esc(e.key)}">Play this machine</button>`;
 return `<div class="bwt"><b>${esc(e.name)}</b><small>${e.year} \u00b7 ${ERAS[e.era]}${city?' \u00b7 from '+esc(city.venue):''}</small></div><p>${esc(e.blurb)}</p>${feats.length?`<div class="bwf">${feats.map(f=>`<span>${f}</span>`).join('')}</div>`:''}${act}${wallTop5Html(bName(e.def),e.name)}${e.ed?`<button class="linkb mbc hsbtn ghost" data-h="mboard" data-k="${esc(e.name)}">Classic board (before the rework)</button>`:''}`}
// Keep the machine nearest the middle lit, like walking along the wall
function initWalls(){document.querySelectorAll('.barwall').forEach(w=>{if(w._init)return;w._init=1;const row=w.querySelector('.bwrow'),id=w.dataset.wall,mode=w.dataset.mode;const list=WALL_LISTS[id]?WALL_LISTS[id]():[];
  const pick=()=>{const r=row.getBoundingClientRect(),mid=r.left+r.width/2;let best=0,bd=1e9;row.querySelectorAll('.bwcab').forEach((b,i)=>{const br=b.getBoundingClientRect(),d=Math.abs(br.left+br.width/2-mid);if(d<bd){bd=d;best=i}});
   if(best!==ui.walls[id]){ui.walls[id]=best;row.querySelectorAll('.bwcab').forEach((b,i)=>b.classList.toggle('on',i===best));const inf=$('bwi-'+id);if(inf)inf.innerHTML=wallInfo(list[best],mode)}};
  let raf=0;row.addEventListener('scroll',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(pick)},{passive:true});
  row.addEventListener('click',e=>{const b=e.target.closest('.bwcab');if(!b)return;e.stopPropagation();const i=+b.dataset.wi;b.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});if(i===ui.walls[id]){const inf=$('bwi-'+id);if(inf){inf.classList.remove('pop');void inf.offsetWidth;inf.classList.add('pop')}}});
  const cur=row.querySelectorAll('.bwcab')[ui.walls[id]||0];if(cur)cur.scrollIntoView({inline:'center',block:'nearest'})})}
const WALL_LISTS={cpick:()=>tnList(),venue:()=>{const c=CITIES.find(x=>x.key===ui.tourCity)||CITIES[0];return c.machines.map(k=>wallEntry(tourMachine(k)))}};
function fbContext(){const me=S.players&&S.players.find(p=>!p.bot);const t=store.get('ln_tour',null);
 return{v:APP_V,where:ui.fbWhere||($('home').hidden?(S.phase==='over'?'game over':'in game'):'home'),mode:S.players?gameMode()+(S.tour?' \u00b7 tour':''):'',machine:S.cm?S.cm.name:'',machines:(S.mnames||[]).join(', '),
  score:me?PF(me.tt||me.ms)+' \u00b7 '+ptsN(me.lp):'',place:me&&S.phase==='over'?String(1+[...S.players].sort((a,b)=>b.lp-a.lp).indexOf(me)):'',
  tour:t&&t.fmt===2?Object.keys(t.c||{}).filter(k=>t.c[k].won).length+'/4 cities'+(t.hard?' hard':''):'',tut:SET.tutDone?'tutorial done':'in tutorial',w:innerWidth+'x'+innerHeight}}
function fbSend(){const f=ui.fb;if(!f)return;const txt=(($('fbtext')||{}).value||f.text||'').trim();
 const done=ok=>{if(ok){track('fb',{r:f.rating,cat:f.cat});ui.fb=null;ui.modal=null;render();if(!$('home').hidden)showModal();toast('Thanks! Sam reads every one.')}else toast('Couldn\u2019t send right now. Try again in a bit.')};
 if(!SITE){done(true);return}
 fetch('/api/feedback',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({dev:devId(),rating:f.rating,cat:f.cat,text:txt,ctx:fbContext()})}).then(r=>r.json()).then(j=>{if(j&&j.ok)done(true);else{toast(j&&j.error||'Couldn\u2019t send.')}}).catch(()=>done(false))}

function tourArt(m){const keep=S.cm;S.cm={name:m.name,key:m.key};try{return machArt(m.name)}finally{S.cm=keep}}
function tourBegin(ps,mis,tour){clearTimeout(timer);
 createGame(ps,{mdefs:TOUR_MACHINES,machines:mis,nm:mis.length,bank:SET.bank,anyTime:SET.anyTime,modeBonus:SET.modeBonus,keepBonus:!!SET.keepBonus});
 S.tour=tour;S.tut=false;S.tips=false;S.tutSeen={};ui.modal=null;ui.recSeen=0;ui.seenM={};ui.quipAt=0;$('home').hidden=true;render();setTimeout(()=>rivalSay(null,'start'),1400);if(S.phase==='play'&&cur().bot)schedule(botStep,600)}
const rivalP=(r,i)=>{const h=tourGet().hard;return{name:RIVALS[r].name,bot:true,color:PCOL[(i%3)+1],bold:Math.min(.85,RIVALS[r].bold+(h?.12:0)),cap:RIVALS[r].cap+(h?1:0)}};
function startTourMachine(k){const mi=TOUR_MACHINES.findIndex(m=>m.key===k);const c=tCity(TOUR_MACHINES[mi].city);
 tourBegin([{name:'You',bot:false,color:PCOL[0]}].concat(c.rivals.map(rivalP)),[mi],{k,test:1})}
function tourPlay(k){const c=tCity(k),s=tourCityS(k),ph=tourPhase(k);const sv=store.get('ln_save',null);
 if(sv&&sv.players&&sv.tour&&sv.tour.city===k&&sv.phase!=='over'){setS(sv);S.passTo=S.passTo??null;ui.seenM={};$('home').hidden=true;render();if(S.phase==='play'&&cur().bot)schedule(botStep,600);return}
 if(sv&&sv.players&&!sv.tour&&sv.phase!=='over'&&!confirm('Starting a tour game replaces your saved game. Continue?'))return;
 const me={name:tourMe(),bot:false,color:PCOL[0]};const idx=mk=>TOUR_MACHINES.findIndex(m=>m.key===mk);
 if(ph==='season'){const ms=nightMachines(c,s.night);tourBegin([me].concat(c.rivals.map(rivalP)),ms.map(idx),{city:k,kind:'night',night:s.night,ms})}
 else if(ph==='champ')tourBegin([me,Object.assign(rivalP(c.champ,0),{color:'#ffd166'})],c.machines.map(idx),{city:k,kind:'champ'})}
function tourRecord(){const T=S.tour;if(!T||!T.city||T.rec)return;T.rec=1;if(/^cs/.test(T.kind||'')){csRecord(T);return}const k=T.city,c=tCity(k),s=tourCityS(k),t=tourGet();
 const key=p=>p.bot?rivalKey(p.name):'you';
 if(T.kind==='night'){if(T.night!==s.night){return}
  const res=S.players.map(p=>({key:key(p),lp:p.lp,ms:p.tt||p.ms})).sort((a,b)=>b.lp-a.lp||b.ms-a.ms);
  T.before=tourTable(k).map(r=>r.key);
  res.forEach(r=>{s.pts[r.key]=(s.pts[r.key]||0)+r.lp;s.sc[r.key]=(s.sc[r.key]||0)+r.ms});
  s.log.push({n:s.night,ms:T.ms,res,ts:Date.now()});s.night++;
  if(s.night>=c.nights)s.qual=tourTable(k).findIndex(r=>r.key==='you')<2;
  tourSave();track('tour',{city:k,night:T.night,place:1+res.findIndex(r=>r.key==='you')});return}
 if(T.kind==='champ'){const me=S.players.find(p=>!p.bot),ch=S.players.find(p=>p.bot);s.tries=(s.tries||0)+1;
  const win=me.lp!==ch.lp?me.lp>ch.lp:me.wins!==ch.wins?me.wins>ch.wins:(me.tt||0)>=(ch.tt||0);T.win=win;T.score=[me.lp,ch.lp];
  if(win){s.won=Date.now();gotCollectibles(['tour_'+k]);const nx=TOUR_ROUTE[TOUR_ROUTE.indexOf(k)+1];if(nx){const fresh=!t.unlocked.includes(nx);if(fresh){t.unlocked.push(nx);t.anim=nx}if(TOUR_ROUTE.indexOf(nx)>TOUR_ROUTE.indexOf(t.at))t.at=nx}else{t.done=t.done||Date.now()}}
  tourSave();track('tour',{city:k,champ:1,win:win?1:0})}}
// ---- Maritime Championship (after winning Fredericton) and hard mode
const CS_A=['you','josee','freddy','ivy'],CS_B=['mac','prof','theo','nadia'];
const CS_SEMI=['citadel','speedway','fog'],CS_FINAL=['bridge','garrison','fiddle','blues'];
const csOpen=()=>{const t=tourGet();return !!(t.c.fct&&t.c.fct.won)};
function csGet(){const t=tourGet();return t.cs||(t.cs={stage:'semi',tries:0,semi:null,other:null,finalists:null,fin:null,won:0})}
const csName=k=>k==='you'?tourMe():RIVALS[k].name;
function csSimGroup(keys,games){const sk={prof:1.35,mac:1.2,theo:1.05,nadia:1,josee:1.15,freddy:1.1,ivy:1.05};const r={};keys.forEach(k=>r[k]={pts:0,sc:0});
 for(let g=0;g<games;g++){keys.map(k=>[k,(sk[k]||1)*(0.4+Math.random())]).sort((a,b)=>b[1]-a[1]).forEach(([k,v],i)=>{r[k].pts+=[7,5,3,1][i];r[k].sc+=Math.round(30+v*45+Math.random()*25)})}
 return r}
const csRank=r=>Object.keys(r).sort((a,b)=>r[b].pts-r[a].pts||r[b].sc-r[a].sc);
function csPlay(){const cs=csGet();const idx=mk=>TOUR_MACHINES.findIndex(m=>m.key===mk);const sv=store.get('ln_save',null);
 if(sv&&sv.players&&sv.tour&&sv.tour.city==='fct'&&/^cs/.test(sv.tour.kind||'')&&sv.phase!=='over'){setS(sv);S.passTo=S.passTo??null;ui.seenM={};$('home').hidden=true;render();if(S.phase==='play'&&cur().bot)schedule(botStep,600);return}
 if(sv&&sv.players&&!sv.tour&&sv.phase!=='over'&&!confirm('Starting a tour game replaces your saved game. Continue?'))return;
 const me={name:tourMe(),bot:false,color:PCOL[0]};
 if(cs.stage==='semi'||cs.stage==='out'){cs.stage='semi';tourBegin([me].concat(CS_A.slice(1).map(rivalP)),CS_SEMI.map(idx),{city:'fct',kind:'cs_semi'})}
 else if(cs.stage==='final'||cs.stage==='lost'){cs.stage='final';tourBegin(cs.finalists.map((k,i)=>k==='you'?me:rivalP(k,i)),CS_FINAL.map(idx),{city:'fct',kind:'cs_final'})}}
function csRecord(T){const cs=csGet(),t=tourGet();const key=p=>p.bot?rivalKey(p.name):'you';const r={};S.players.forEach(p=>r[key(p)]={pts:p.lp,sc:p.tt||p.ms});cs.tries++;
 if(T.kind==='cs_semi'){cs.semi=r;const a=csRank(r);if(a.indexOf('you')<2){cs.other=csSimGroup(CS_B,3);const b=csRank(cs.other);cs.finalists=[a[0],a[1],b[0],b[1]];cs.stage='final'}else cs.stage='out'}
 else{cs.fin=r;const f=csRank(r);if(f[0]==='you'){cs.stage='won';cs.won=Date.now();t.titles=t.titles||{};if(t.hard){t.titles.hard=t.titles.hard||Date.now();gotCollectibles(['tour_hard'])}else{t.titles.mc=t.titles.mc||Date.now()}gotCollectibles(['tour_mc'])}else cs.stage='lost'}
 tourSave();track('tour',{cs:T.kind,stage:cs.stage})}
function csBoard(r,keys,cut){const order=keys?keys.slice().sort((a,b)=>(r?r[b].pts-r[a].pts||r[b].sc-r[a].sc:0)):[];
 return `<div class="csg">${order.map((k,i)=>`<div class="csr${k==='you'?' me':''}${cut&&i===cut-1?' cut':''}">${faceSvg(k,'sm')}<span>${esc(csName(k))}</span><b>${r?r[k].pts+'<small>${PTS}</small>':''}</b></div>`).join('')}</div>`}
function tourCsHtml(){const cs=csGet(),t=tourGet();const st=cs.stage;
 const fin=cs.finalists||[];const finBox=fin.length?csBoard(cs.fin,fin):`<div class="csg tbd">${[0,1,2,3].map(()=>'<div class="csr"><span>?</span></div>').join('')}</div>`;
 const mlist=ks=>ks.map(k=>{const m=tourMachine(k);return `<span class="csm era-${m.era}" style="--mc:${m.col}">${esc(m.name)}</span>`}).join('');
 let cta;
 if(st==='semi')cta=`<p class="lbnote">Semifinal: you, Jos\u00e9e, Foghorn Freddy and Ivy play 3 games, one machine from each city you conquered. The top 2 reach the final.</p><button class="hb pri tplay" data-h="csgo">Play the semifinal</button>`;
 else if(st==='out')cta=`<div class="tmiss">Knocked out in the semifinal. Champions don\u2019t quit: run it back.</div><button class="hb pri tplay" data-h="csgo">Replay the semifinal</button>`;
 else if(st==='final')cta=`<p class="lbnote">The final: 4 games on every Flippins machine. Most league points is Maritime Champion.</p><button class="hb pri tplay" data-h="csgo">Play the final</button>`;
 else if(st==='lost')cta=`<div class="tmiss">${esc(csName(csRank(cs.fin)[0]))} won the final. You\u2019re still a finalist: take another shot.</div><button class="hb pri tplay" data-h="csgo">Replay the final</button>`;
 else cta=`<div class="twon">${trophySvg('mc',true,'big')}</div><p class="tbig">${t.hard?'Hard mode ':''}Maritime Champion</p><p class="lbnote">Won ${new Date(cs.won).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}.${t.hard?'':' Hard mode is open: run the whole tour again against sharper, bolder rivals.'}</p>${t.hard?'':'<button class="hb pri tplay" data-h="tourhard">Start the hard mode tour</button>'}`;
 return `<div class="hw tourw tcityw" style="--pc:#e8b84a"><button class="tback" data-h="tourmap">\u2039 Map</button>
  <div class="thero cs"><div class="tcityn">FLIPPINS \u00b7 FREDERICTON${t.hard?' \u00b7 HARD MODE':''}</div><div class="neon">Maritime Championship</div><p>Every city champion is back for one last night. Eight players, two semifinals, one final.</p></div>
  <div class="tcta champ">${cta}</div>
  <div class="tsec"><div class="tsech">The bracket</div><div class="bracket">
   <div class="bcol"><div class="bh2">Semifinal A <small>you play this</small></div>${csBoard(cs.semi,CS_A,cs.semi?2:0)}<div class="bh2">Semifinal B <small>simulated</small></div>${csBoard(cs.other,CS_B,cs.other?2:0)}</div>
   <div class="barrow">\u203a</div><div class="bcol"><div class="bh2">Final</div>${finBox}${st==='won'?'<div class="bchamp">\u265B '+esc(tourMe())+'</div>':''}</div></div></div>
  <div class="tsec"><div class="tsech">Machines</div><div class="csml"><small>Semifinal</small>${mlist(CS_SEMI)}</div><div class="csml"><small>Final</small>${mlist(CS_FINAL)}</div></div></div>`}
function csOverModal(T){const cs=csGet();
 if(T.kind==='cs_semi'){const a=csRank(cs.semi);const adv=a.indexOf('you')<2;
  return{k:'tourcs1',h:`<div class="bh rhd"><small>MARITIME CHAMPIONSHIP \u00b7 SEMIFINAL</small>${adv?'You\u2019re in the final!':'Knocked out'}</div><div class="bb"><div class="rsub">Semifinal A</div>${csBoard(cs.semi,CS_A,2)}${cs.other?`<div class="rsub">Semifinal B (simulated)</div>${csBoard(cs.other,CS_B,2)}`:''}
   ${adv?`<div class="tqual">Final: ${cs.finalists.map(k=>esc(csName(k))).join(', ')}.</div>`:'<div class="tmiss">Top 2 advance. Replay the semifinal any time.</div>'}
   <div class="btns">${adv?'<button data-a="csgo">Play the final</button>':'<button data-a="csgo">Replay the semifinal</button>'}<button class="alt" data-a="csback">Back</button></div></div>`}}
 const f=csRank(cs.fin);
 if(f[0]==='you')return{k:'tourcs2',h:`<div class="bh twinh">Maritime Champion!</div><div class="bb twinb">${confettiHtml()}<div class="twon">${trophySvg('mc',true,'big')}</div><p class="tbig">You won the Maritime Championship${tourGet().hard?' in hard mode':''}.</p>${csBoard(cs.fin,cs.finalists)}<p class="lbnote">The big trophy is on your shelf${tourGet().hard?'':' and hard mode is open'}.</p><div class="btns"><button data-a="csback">Take a bow</button></div></div>`};
 return{k:'tourcs3',h:`<div class="bh rhd"><small>MARITIME CHAMPIONSHIP \u00b7 FINAL</small>${esc(csName(f[0]))} wins</div><div class="bb">${csBoard(cs.fin,cs.finalists)}<div class="tmiss">You finished ${ord(f.indexOf('you')+1)}. Finalists can replay the final.</div><div class="btns"><button data-a="csgo">Replay the final</button><button class="alt" data-a="csback">Back</button></div></div>`}}
function tourHard(){const old=tourGet();if(!confirm('Start a new tour in hard mode? Your rivals play sharper and bolder. Your titles and trophies from the first run are kept.'))return;
 TOUR=tourNew();TOUR.hard=1;TOUR.titles=old.titles||{};TOUR.prev=old.prev||{c:Object.fromEntries(TOUR_ROUTE.map(k=>[k,old.c[k]&&old.c[k].won||0]))};tourSave();showHome('tour')}
function confettiHtml(){const cols=['#ffd166','#ef476f','#06d6a0','#7cc4c8','#b9a3ff','#f08a3c'];let h='';for(let i=0;i<34;i++)h+=`<i style="left:${(i*29)%100}%;background:${cols[i%6]};animation-delay:${((i*7)%20)/10}s;animation-duration:${2.2+(i%5)*.35}s;transform:rotate(${i*37}deg)"></i>`;return `<div class="confetti">${h}</div>`}
function tourOverModal(){const T=S.tour;if(!T.rec)tourRecord();if(/^cs/.test(T.kind||''))return csOverModal(T);const k=T.city,c=tCity(k),s=tourCityS(k);
 if(T.kind==='night'){const n=(T.night||0)+1,ms=(T.ms||[]).map(tourMachine).filter(Boolean);
  const res=S.players.map(p=>({p,key:p.bot?rivalKey(p.name):'you'})).sort((a,b)=>b.p.lp-a.p.lp||(b.p.wins||0)-(a.p.wins||0));
  // Sam: never add scores from different machines. Each machine's score and the league points it earned, then the night's points.
  const nM=Math.max(ms.length,...res.map(r=>(r.p.mres||[]).length));
  const rows=`<tr class="thd"><td></td><td></td><td></td>${Array.from({length:nM},(_,j)=>`<td class="tmc">${j+1}</td>`).join('')}<td class="tlp">Night</td></tr>`+res.map((r,i)=>`<tr class="${r.key==='you'?'me':''}"><td>#${i+1}</td><td class="tfc">${faceSvg(r.key,'sm')}</td><td>${esc(r.p.name)}</td>${Array.from({length:nM},(_,j)=>{const x=(r.p.mres||[])[j];return `<td class="tmc">${x?`<b>+${x.lp}</b><small>${PK0(x.ms,x.u)}</small>`:'\u2013'}</td>`}).join('')}<td class="tlp"><b>${r.p.lp}</b> ${PTS}</td></tr>`).join('');
  const before=T.before||[];const tb=tourTable(k);
  const st=tb.map((r,i)=>{const b=before.indexOf(r.key),mv=b<0||b===i?'':b>i?'<i class="mvu">\u25B2</i>':'<i class="mvd">\u25BC</i>';return `<tr class="${r.key==='you'?'me':''}${i===1?' qline':''}"><td>${i+1}</td><td class="tfc">${faceSvg(r.key,'sm')}</td><td>${esc(r.name)} ${mv}</td><td>${r.pts} ${PTS}</td></tr>`}).join('');
  const over=s.night>=c.nights,myPl=tb.findIndex(r=>r.key==='you')+1;
  const nx=over?[]:nightMachines(c,s.night).map(tourMachine);
  const msg=!over?`<p class="tnext">Next: League Night ${s.night+1} on <b>${nx.map(m=>esc(m.name)).join(', ')}</b>.</p>`:s.qual?`<div class="tqual">Season over: you finished ${ord(myPl)} and qualified! Next: the champion match against <b>${esc(RIVALS[c.champ].name)}</b>.</div>`:`<div class="tmiss">Season over: you finished ${ord(myPl)}. Only the top 2 qualify for the champion match. Replay the season to try again.</div>`;
  return{k:'tourover'+n,h:`<div class="bh rhd"><small>${esc(c.venue.toUpperCase())} \u00b7 LEAGUE NIGHT ${n} OF ${c.nights}</small>Night ${n} results</div><div class="bb"><p class="lbnote">${ms.map((m,j)=>`${j+1}. ${esc(m.name)}`).join(' \u00b7 ')}</p><table class="tres tnight">${rows}</table><div class="rsub">${esc(c.name)} season standings \u00b7 ${s.night}/${c.nights} nights \u00b7 top 2 qualify</div><table class="tres">${st}</table>${msg}
   ${hsInviteHtml()}${top5Html(mach())}<div class="btns">${!over||s.qual?`<button data-a="tourgo">${over?'Play the champion match':'Play night '+(s.night+1)}</button>`:''}<button class="${!over||s.qual?'alt':''}" data-a="tourback">Back to ${esc(c.venue)}</button></div></div>`}}
 const ch=RIVALS[c.champ],sc=T.score||[0,0];
 if(T.win){const nx=TOUR_ROUTE[TOUR_ROUTE.indexOf(k)+1];
  return{k:'tourwin',h:`<div class="bh twinh">${nx?esc(c.name)+' champion!':'Maritime champion!'}</div><div class="bb twinb">${confettiHtml()}<div class="twon">${trophySvg(k,true,'big')}</div>
   <p class="tbig">You beat <b>${esc(ch.name)}</b> ${sc[0]}\u2013${sc[1]}.</p><p class="lbnote">${nx?`The ${esc(c.name)} trophy is on your shelf. ${esc(tCity(nx).name)} is open: ${esc(tCity(nx).venue)} awaits.`:'You won every city on the tour. The Maritime Championship is open at Flippins: every champion is back for one last night.'}</p>
   ${hsInviteHtml()}${top5Html(mach())}<div class="btns"><button data-a="${nx?'tourmapgo':'csback'}">${nx?'Next stop: '+esc(tCity(nx).name)+' \u203a':'Enter the Maritime Championship \u203a'}</button></div></div>`}}
 return{k:'tourlose',h:`<div class="bh">${esc(ch.name)} keeps the title</div><div class="bb"><div class="tversus sm"><div>${faceSvg('you','big')}<b>${sc[0]} ${PTS}</b></div><i>VS</i><div class="tcrown">${faceSvg(c.champ,'big')}<b>${sc[1]} ${PTS}</b></div></div>
  <p class="lbnote">You still qualified, so you can challenge again whenever you\u2019re ready.</p>${hsInviteHtml()}${top5Html(mach())}<div class="btns"><button data-a="tourgo">Rematch</button><button class="alt" data-a="tourback">Back to ${esc(c.venue)}</button></div></div>`}}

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
try{window.__ln={cardHtml:(c)=>cardHtml(c,'','tabindex="-1" disabled'),audio:()=>audioState(),notice:n=>notice(n),warnFx:l=>warnFx(l,false),bonusFx:r=>bonusCountFx(r),turnFx:()=>turnFx(),beat:()=>beatStart(),audioCtx:()=>audioCtx(),tourTest:k=>startTourMachine(k),tonightStart:q=>tonightStart(q),boardTest:(w,i)=>{const defs=w==='classic'?M:w==='ed2'?ED2:TOUR_MACHINES;createGame([{name:'You',bot:false,color:PCOL[0]},{name:'Ace',bot:true,color:PCOL[1]}],{mdefs:defs,machines:[i],nm:1,anyTime:true});S.passTo=null;ui.modal=null;showModal();$('home').hidden=true;render();return defs.length},objHtml:()=>objectivesHtml(S.players.find(x=>!x.bot)),resetMbRows:()=>resetMbRows(S.players.find(x=>!x.bot)),openBoard,objPlan,vm:(k,t)=>runVideoMode(k,t,6,a=>{window.__vmA=a}),get NET(){return NET},get S(){return S},get SET(){return SET},get ui(){return ui},get REELS(){return REELS},newGame:(h,b)=>newGame(h,b),render:()=>render(),get M(){return M},act:(f,...x)=>act(f,...x),drawShare:()=>drawShare(),shareInfo:()=>shareInfo(),nightData:()=>nightData(),ready:()=>readyObjs(cur()).map(o=>o.id),setS:x=>setS(x),showModal:()=>showModal(),showHome:v=>showHome(v),socialLoad:()=>socialLoad(),watchTable:(c,n)=>watchTable(c,n),tnEntry:k=>tnEntry(k),snd:k=>snd(k)}}catch(e){}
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
