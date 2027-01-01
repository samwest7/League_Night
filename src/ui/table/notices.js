import './engine-hooks.js'; // load order: runs after the file before it in the old app.js
import {E,NAMES,S,SH,alloc,allocWith,avail,bankOpts,busy,canFlip,createGame,cur,mach,need,objById,unitOf} from '../../engine/game.ts';
import {TOUR_MACHINES} from '../../engine/tour.ts';
import {BOARDWALK,TUT_BOT,rigStart} from '../../engine/tutorial.ts';
import {quipFor} from '../quips.js';
import {reportErr} from '../report.js';
import {$,NET,PCOL,PF,PK,SET,STATS,esc,ffQuiet,myTurnNow,saveSet,saveStats,snd,solo,store,timer,ui} from '../state.js';
import {eraBox,notice} from './engine-hooks.js';
import {cardHtml} from './board.js';
import {showModal} from '../modals.js';
import {showHome} from '../menus/start.js';
import {H,REELS,bannerRoom,boardFull,emScore,pfNum,render} from './render.js';
import {IN_CLAUDE} from '../net/transport.js';
import {act} from '../net/play.js';
import {mine} from './input.js';
import {faceSvg,rivalKey} from '../tour/tour.js';
import {freeDefs,tourRecord} from '../tour/barwall.js';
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
 if(solo()&&!S.tutGame){const me=S.players.find(p=>!p.bot);STATS.best=Math.max(STATS.best,me.ms);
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
 const sl=S.rig&&S.rig.on?2:1,dur=plan.reduce((t,m,i)=>Math.max(t,(i*140+(m.bank?900:520))*sl),0); // v0.72: twice as slow in the coached first game, so new players can follow the cards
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
 const sl=S.rig&&S.rig.on?2:1;P.plan.forEach((m,i)=>{const d=i*140*sl;m.cards.forEach(x=>{if(x.el)x.el.style.visibility='hidden'});
  if(!m.bank){fly(m.cards[0].c,m.cards[0].r,m.to,d,520*sl,'',()=>pop(m.k));return}
  // bank shot: the three cards gather above the slot, flash, and a wild drops in
  const meet={left:m.to.left+m.to.width/2-30,top:m.to.top>100?m.to.top-74:m.to.top+m.to.height+12,width:60,height:84};
  m.cards.forEach((x,j)=>fly(x.c,x.r,{left:meet.left+(j-1)*10,top:meet.top,width:meet.width,height:meet.height},d+j*40*sl,380*sl,'bk'));
  setTimeout(()=>{const f=document.createElement('div');f.className='objbank';f.textContent='BANK';f.style.cssText=`left:${meet.left-20}px;top:${meet.top+20}px`;fx.appendChild(f);setTimeout(()=>f.remove(),600);snd('mult');
   fly('NU',meet,m.to,0,360*sl,'wild',()=>pop(m.k))},d+460*sl)})}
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
 clearTimeout(timer);const tutGame=!SET.tutDone&&humans.length===1;if(tutGame)bots=1;
 const all=humans.map(n=>({name:n,bot:false})).concat(tutGame?[{name:TUT_BOT,bot:true}]:NAMES.slice(1,1+bots).map(n=>({name:n,bot:true})));
 createGame(all.map((x,i)=>({name:x.name,bot:x.bot,color:PCOL[i]})),Object.assign({bank:SET.bank,anyTime:SET.anyTime,modeBonus:SET.modeBonus,keepBonus:!!SET.keepBonus},tutGame?{mdefs:[BOARDWALK],machines:[0],nm:1,anyTime:true}:{mdefs:freeDefs()})); // free play: the reworked originals (the tutorial keeps the classic; custom editor machines win)
 S.tut=!SET.tutDone;S.tips=S.tut;S.tutSeen={};S.tutGame=tutGame?1:0;
 if(tutGame){rigStart();SET.tutTries=(SET.tutTries||0)+1;saveSet()} // LN-151: the scripted first game on Boardwalk against Rookie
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
// ---- LN-131: other files change these values, and an imported value can't be assigned, so they call these setters
function setToast(f){toast=f}
export {afterShot,autoFirstFlip,bankChoices,bankFx,bonusCountFx,ecBall,ecReopen,histSync,machArt,machColor,mktFly,mktState,newGame,noteTop,objEl,objPlan,playObjAnim,rivalSay,setToast,shootObj,toast};
