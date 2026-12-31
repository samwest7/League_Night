import '../state.js'; // load order: runs after the file before it in the old app.js
import {BALLS,E,S,WARN,avail,cur,endBall,isSpecial,mach,readyObjs} from '../../engine/game.ts';
import {eraPanel,eraTiming} from '../em/era.js';
import {reportErr} from '../report.js';
import {runVideoMode} from '../video.js';
import {$,NET,PK,SET,STATS,buzz,esc,ffQuiet,saveSet,saveStats,snd,solo,ui} from '../state.js';
import {machColor,rivalSay,toast} from './notices.js';
import {cardHtml} from './board.js';
import {boardFull,render} from './render.js';
import {dailySubmit} from '../challenges.js';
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
{const _f=E.flip;E.flip=function(p){if(S.tut&&!S.rig&&!p.bot&&!NET.mode&&S.mi===0&&!p.taken&&S.flips===0)stackFirstBall(p);if(S.tut&&!S.rig&&!p.bot&&!NET.mode&&S.mi===0&&!p.taken&&S.flips<3&&S.deck.length){const top=S.deck.length-1;if(WARN[S.deck[top]]){for(let i=top-1;i>=0;i--)if(!WARN[S.deck[i]]&&S.deck[i]!=='NU'){[S.deck[i],S.deck[top]]=[S.deck[top],S.deck[i]];break}}}return _f(p)}}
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
 if(!p.bot&&S.tut&&!S.rig&&(!NET.mode||p.pid===NET.myId)){S.tutP=S.tutP||{};S.tutP[S.cur]=1;const left=S.players.some((q,i)=>!q.bot&&!S.tutP[i]&&(!NET.mode||q.pid===NET.myId));if(!left){S.tut=false;SET.tutDone=true;saveSet()}}
 const tilted=!!(S.ballRec&&S.ballRec.tilt);const me=S.players.find(q=>!q.bot);const preMe=me?me.ms:0,preP=p.ms;
 _finishBall(p);if(p.bot&&S.botNote){toast(S.botNote);S.botNote=null}
 if(S.tour&&!NET.mode&&me){if(tilted){if(p.bot)rivalSay(p,'tilt',.7);else rivalSay(null,'youtilt',.6)}
  else if(p.bot&&p.ms>me.ms&&preP<=preMe)rivalSay(p,'lead',.5)}};
export {eraBox,eraOf,freeCardsFx,notice,rlAnim,turnFx,warnFx};
