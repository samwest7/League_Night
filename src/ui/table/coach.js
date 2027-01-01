import '../menus/start.js'; // load order: runs after the file before it in the old app.js
import {COST2,S,SH,WARN,alloc,avail,cur,mach,readyObjs} from '../../engine/game.ts';
import {reportErr} from '../report.js';
import {$,PK,SET,VH,VW,esc,myTurnNow,saveSet,ui} from '../state.js';
import {noteTop} from './notices.js';
import {track} from '../account.js';
import {TUT_STEPS,rigOn} from '../../engine/tutorial.ts';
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
// LN-151, v0.71 (Sam, Jan 1: the coached first game, mocks https://claude.ai/artifact/FbSWpDPGpTTb33tmGhY7mH): the
// coach is a panel under the objectives, in the space the table leaves empty, so it never covers the hand, the
// inlane or the objectives. It walks the five steps of the first game card and says why, not just where to tap.
// Nothing tells the player to end the ball: at 2 warnings it shows both sides and the player decides.
const shotsNeeded=(p,o)=>{const have=p.hand.concat(S.lane),miss=[];for(const t of o.r){const i=have.indexOf(t);if(i>=0)have.splice(i,1);else miss.push(t)}return miss};
const nm=t=>(SH[t]&&SH[t].s)||t;
const listOf=a=>{const c={};a.forEach(t=>c[t]=(c[t]||0)+1);const w=Object.keys(c).map(t=>(c[t]>1?c[t]+' ':'a ')+nm(t)+(c[t]>1?'s':''));return w.length>1?w.slice(0,-1).join(', ')+' and '+w[w.length-1]:w[0]||''};
// the open objective closest to ready, for "X needs ..."
function nearest(p){let best=null;for(const o of mach().obj){if(!avail(p,o)||p.done[o.id]&&!o.rep)continue;const m=shotsNeeded(p,o);if(m.length&&(!best||m.length<best.m.length))best={o,m}}return best}
const redShare=()=>{const d=S.deck.length?S.deck:S.disc;if(!d.length)return 0;return Math.round(10*d.filter(c=>WARN[c]).length/d.length)};
const fl=()=>vis(['#flipBtn','#lane'])?(vis(['#flipBtn'])?'#flipBtn':'#lane'):'#lane';
// v0.72 (Sam, Jan 1): say what the card was, and that some cards carry 2 warnings (Pops flipped 2 on at once)
function warnText(bonus){const c=S.lane[S.lane.length-1],w=c&&WARN[c]||0,two=w>=2,dbl=Object.keys(WARN).find(k=>WARN[k]>=2&&k!==c);
 return `${w?`That ${esc(nm(c))} card has ${two?'2 red !':'a red !'}, so ${two?'2 warning lights':'a warning light'} came on. `:''}<b>3 warnings tilt the ball</b> and you lose its bonus, ${bonus} right now.${dbl&&!two?` Some cards, like ${esc(nm(dbl))}, carry 2 warnings.`:''}`}
// where the player's ball stands: a tip pinned to this stays until something changes
const stKey=()=>{const p=cur();return [S.mi,S.cur,p.taken||0,S.flips,S.warn,S.takes,Object.keys(p.done||{}).length,S.drained?1:0].join(':')};
function beat(){const p=cur(),b=Math.min(2,p.taken||0),seen=k=>S.tutSeen['c'+k],bonus=PK(S.pot),f=fl();
 if(!myTurnNow())return{s:-1,t:'Rookie\u2019s turn',x:'Watch Rookie play this ball. Your hand and your scored objectives wait for your next ball.'};
 if(S.lzAsk)return null; // the Tilt incoming card explains the Death Save itself
 if(S.tiltWait)return{s:2,t:'Tilt',x:'A 3rd warning ended this ball, so its bonus is gone. Your hand and your scored objectives are safe for the next ball.'};
 if(S.takes>0){const n=nearest(p),aim=n&&n.m.some(t=>S.row.includes(t))?` ${esc(n.o.n)} needs ${listOf(n.m)}: look for ${n.m.length>1?'them':'it'} in the Market.`:'';
  return{s:3,k:'refill',t:'Your hand carries over',x:`<b>Tap a card to fill your hand back to 6.</b> Market cards are face up, so you can aim at an objective. The deck is a surprise.${aim}`,ring:'#drawer',a:['#drawer']}}
 // the newest thing first (Sam, Jan 1: a Pops warning came up while the coach still talked about a ready objective)
 if(S.warn>=1&&!S.drained&&(!seen('warn1')||ui.w1K===stKey())){if(!seen('warn1')){S.tutSeen.cwarn1=1;ui.w1K=stKey()}
  return{s:2,k:'warn1',t:S.warn>=2?'2 warnings at once':'That card has a red !',x:warnText(bonus),ring:'#wm',ok:1}}
 const r=readyObjs(p);
 if(r.length&&!S.drained){const o=r[0],sel=`#objs .tile[data-id="${o.id}"]`;return{s:1,k:'match',t:seen('match')?`${esc(o.n)} is ready`:'Hand and inlane work together',x:`You have every shot ${esc(o.n)} needs between your hand and your inlane. <b>Tap ${esc(o.n)} to score ${PK(o.p)}.</b>`,ring:sel,a:[sel]}}
 if(S.drained)return null;
 if(S.warn>=2){const save=!p.dsUsed&&b===2;
  return{s:2,k:'choice',t:'2 warnings: your call',x:'',ch:[`Keep your ${bonus} bonus. Safe.`,save?'A 3rd warning brings up your Death Save, which can keep this ball once per machine.':`About ${redShare()} in 10 cards left have a red !. A 3rd warning loses the ${bonus}.`],ring:'#wm',a:['#mainBtn',f]}}
 const n=nearest(p),need=n?` ${esc(n.o.n)} needs ${listOf(n.m)}.`:'';
 if(S.flips===0){
  if(b===0&&!Object.keys(p.done).length){const tl=mach().obj.find(o=>o.id==='tl'),m=tl?shotsNeeded(p,tl):[];
   return{s:0,k:'hand',t:'These 6 cards are your hand',x:`Each objective needs the shots shown on it. Top Lanes needs 2 Top Lanes and you hold ${2-m.length}. <b>Tap to flip the next card.</b>`,ring:'#objs .tile[data-id="tl"]',a:[f]}}
  if(b===1)return{s:0,k:'b2',t:'Ball 2',x:`Your scored objectives and your hand carry over, and your warnings start again at 0.${need} <b>Tap to flip.</b> You can also tap the machine\u2019s picture on the scoreboard any time for the map and menu.`,a:[f]};
  const rk=S.players.find(q=>q.bot),d=rk?rk.ms-p.ms:0;
  return{s:0,k:'b3',t:'Last ball',x:`${d>0?`Rookie leads by ${PK(d)}. `:''}<b>Tap to flip.</b>${need}${p.dsUsed?'':' Your Death Save is still here if a 3rd warning comes.'}`,a:[f]}}
 if(!seen('bonus')||ui.tcK==='bonus')return{s:0,k:'bonus',t:'Every flip adds bonus',x:`Your bonus is ${bonus}. You keep it when you end the ball, so every card adds to it. <b>Keep flipping to grow it.</b>${need}`,ring:'#bn',a:[f]};
 return{s:S.warn?2:0,k:'flip',t:S.warn?'Flip again, or end the ball':'Keep flipping',x:S.warn?`Bonus ${bonus}.${need} <b>Flip</b> for more, or <b>End ball</b> to keep it.`:`Bonus ${bonus}.${need} <b>Keep flipping</b> to grow it.`,a:S.warn?['#mainBtn',f]:[f]}}
function stepsDone(){const d=S.tutSeen;return TUT_STEPS.map((_,i)=>!!d['cs'+i])}
let tcRing=null;
function renderTCoach(){const c=$('tcoach');if(!c)return;
 const on=rigOn()&&S.phase==='play'&&!ui.modal&&!!S.tutSeen,bt=on?beat():null;
 if(tcRing&&(!bt||bt.ring!==tcRing.sel)){document.querySelectorAll('.tring').forEach(e=>e.classList.remove('tring'));tcRing=null}
 ui.tcArr=bt&&bt.a||null;
 if(!bt){c.hidden=true;ui.tcK=null;return}
 if(ui.tcK&&ui.tcK!==bt.k)S.tutSeen['c'+ui.tcK]=1;ui.tcK=bt.k||null;
 if(bt.s>=0)S.tutSeen['cs'+bt.s]=1;
 if(S.lzAsk||p0DsUsed())S.tutSeen.cs4=1;
 // v0.72 (Sam, Jan 1): dots, not five chips, so no step name gets cut off on a phone
 const done=stepsDone(),dots=TUT_STEPS.map((n,i)=>`<i class="${i===bt.s?'on':done[i]?'ok':''}"></i>`).join('');
 const h=`<div class="thd"><span class="tdots" aria-hidden="true">${dots}</span><span class="tst">${bt.s>=0?`Step ${bt.s+1} of 5: ${TUT_STEPS[bt.s]}`:'Coach'}</span><button class="lnk" data-c="skip">Skip tips</button></div><h4>${bt.t}</h4>${bt.x?`<p>${bt.x}</p>`:''}${bt.ch?`<div class="tch"><div class="safe"><b>End ball</b>${bt.ch[0]}</div><div class="risk"><b>Flip again</b>${bt.ch[1]}</div></div>`:''}${bt.ok?'<div class="tok"><button data-c="tok">Got it</button></div>':''}`;
 if(c._h!==h){c._h=h;c.innerHTML=h}c.hidden=false;
 if(bt.ring){const el=document.querySelector(bt.ring);if(el&&!el.classList.contains('tring')){document.querySelectorAll('.tring').forEach(e=>e.classList.remove('tring'));el.classList.add('tring')}tcRing={sel:bt.ring}}}
const p0DsUsed=()=>{const p=S.players&&S.players.find(q=>!q.bot);return !!(p&&p.dsUsed)};
// ---- v0.72 (Sam, Jan 1): arrows and quick tips. Arrows point at what to tap (coached game, quick tips and just play);
// quick tips are a small bubble beside the thing that just happened, newest first, each shown once per browser.
const vis=s=>{for(const q of [].concat(s)){const el=document.querySelector(q);if(el&&el.offsetParent)return el}return null};
let hintBox=null;
function hintHost(){if(hintBox&&hintBox.isConnected)return hintBox;hintBox=document.createElement('div');hintBox.id='hints';hintBox.innerHTML='<div class="qtip" role="status" hidden></div>';document.body.appendChild(hintBox);
 hintBox.addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(!b)return;if(b.dataset.q==='off'){SET.hint='off';saveSet();track('tips',{s:'off'})}ui.hK=null;ui.hSt=null;renderHints()});return hintBox}
document.addEventListener('click',e=>{if(e.target.closest('[data-c="tok"]')){ui.w1K=null;renderTCoach();renderHints()}});
function setArrows(list){const h=hintHost(),want=(list||[]).map(s=>vis(s)).filter(Boolean);let arr=[...h.querySelectorAll('.tarw')];
 while(arr.length<want.length){const a=document.createElement('div');a.className='tarw';a.setAttribute('aria-hidden','true');h.appendChild(a);arr.push(a)}
 arr.forEach((a,i)=>{const el=want[i],r=el&&el.zRect();if(!r||r.width<4||r.bottom<0||r.top>VH()){a.hidden=true;return}const up=r.top<VH()*.3;
  a.hidden=false;a.classList.toggle('up',up);a.style.left=Math.round(r.left+r.width/2-11)+'px';a.style.top=Math.round(up?r.bottom+2:r.top-28)+'px'});ui.arrList=list}
function placeTip(el){const t=hintHost().querySelector('.qtip'),w=Math.min(300,VW()-20);t.style.width=w+'px';
 if(!el){t.style.left=(VW()-w)/2+'px';t.style.top='38%';t.style.bottom='auto';return}
 const r=el.zRect(),mid=r.left+r.width/2,above=r.top>VH()*.45;t.style.left=Math.max(10,Math.min(VW()-w-10,mid-w/2))+'px';
 if(above){t.style.top='auto';t.style.bottom=Math.round(VH()-r.top+32)+'px'}else{t.style.bottom='auto';t.style.top=Math.round(r.bottom+32)+'px'}}
const hintMode=()=>{if(rigOn())return null;const m=SET.hint;return m==='tips'||m==='arrows'?m:null};
const hSeen=m=>m==='tips'?(SET.tipSeen=SET.tipSeen||{}):(SET.arrowSeen=SET.arrowSeen||{});
function hintBeat(m){if(S.phase!=='play'||!S.players||!myTurnNow()||ui.modal||S.lzAsk)return null;
 const p=cur(),tips=m==='tips',sn=hSeen(m),bonus=PK(S.pot),f=fl(),keep=(k,c)=>!!c&&(!sn[k]||ui.hK===k&&ui.hSt===stKey());
 if(tips&&keep('tilt',S.tiltWait))return{k:'tilt',el:'#wm',x:'<b>Tilt.</b> A 3rd warning ended this ball, so its bonus is gone. Your hand and your scored objectives are safe.',ok:1};
 if(S.tiltWait)return null;
 if(S.takes>0){if(!keep('refill',1))return null;const n=nearest(p),aim=n&&n.m.some(t=>S.row.includes(t))?` ${esc(n.o.n)} needs ${listOf(n.m)}: look in the Market.`:'';
  return{k:'refill',el:'#drawer',a:['#drawer'],x:`Your hand carries over. <b>Tap a card to fill it back to 6.</b> Market cards are face up, so you can aim at an objective.${aim}`}}
 if(tips&&keep('warn1',S.warn>=1&&!S.drained))return{k:'warn1',el:'#wm',x:warnText(bonus),ok:1};
 if(keep('w2',S.warn>=2&&!S.drained))return tips?{k:'w2',el:'#wm',a:['#mainBtn',f],x:`<b>2 warnings. One more tilts the ball.</b> End ball keeps your ${bonus} bonus for sure. Flip again and about ${redShare()} in 10 cards left have a red !. Your call.`}:{k:'w2',a:['#mainBtn']};
 const r=!S.drained&&readyObjs(p);
 if(r&&r.length&&keep('ready',1)){const o=r[0],sel=`#objs .tile[data-id="${o.id}"]`;return{k:'ready',el:sel,a:[sel],x:`${esc(o.n)} has every shot it needs, between your hand and your inlane. <b>Tap ${esc(o.n)} to score ${PK(o.p)}.</b>`}}
 if(tips&&keep('map',(p.taken||0)>=1&&S.flips===0&&!S.drained))return{k:'map',el:'#players .bmid',a:['#players .bmid'],x:'<b>Tap the machine\u2019s picture</b> any time for the map and the menu.',ok:1};
 if(keep('flip',S.flips===0&&!S.drained))return tips?{k:'flip',el:f,a:[f],x:'The cards at the bottom are your hand. Each objective needs the shots shown on it. <b>Tap to flip a card.</b>'}:{k:'flip',a:[f]};
 if(tips&&keep('bonus',S.flips>=2&&!S.drained))return{k:'bonus',el:'#bn',a:[f],x:`Your bonus is ${bonus} and grows with every card. You keep it when you end the ball. <b>Keep flipping to grow it.</b>`};
 return null}
function renderHints(){try{const h=hintHost(),t=h.querySelector('.qtip'),m=hintMode();
 const busyFx=!!document.querySelector('#fx .hero,#fx .dmdwarn,#fx .erafx,#fx .bankfx,#fx .stamp,.vmode')||$('modal').classList.contains('open');
 const hb=m&&!busyFx?hintBeat(m):null;
 if(!hb){ui.hK=null;t.hidden=true;setArrows(rigOn()&&S.phase==='play'&&!ui.modal&&!busyFx?ui.tcArr:null);if(m&&busyFx){clearTimeout(ui.hintT);ui.hintT=setTimeout(renderHints,300)}return}
 if(ui.hK!==hb.k){ui.hK=hb.k;ui.hSt=stKey();const o=hSeen(m);o[hb.k]=1;saveSet();track('tips',{s:hb.k,m})}
 setArrows(hb.a);
 if(m==='tips'&&hb.x){const html=`<p>${hb.x}</p><div class="qrow">${hb.ok?'<button data-q="ok">Got it</button>':''}<button class="lnk" data-q="off">Tips off</button></div>`;if(t._h!==html){t._h=html;t.innerHTML=html}t.hidden=false;placeTip(vis(hb.el))}else t.hidden=true}catch(e){reportErr('hints',e)}}
{let raf=0;const on=()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;if(ui.arrList)setArrows(ui.arrList);const t=hintBox&&hintBox.querySelector('.qtip');if(t&&!t.hidden&&ui.hK){const hb=hintMode()&&hintBeat(hintMode());if(hb)placeTip(vis(hb.el))}})};document.addEventListener('scroll',on,{capture:true,passive:true});addEventListener('resize',on)}
const NOTE={warn:'<b>Warning!</b> Red ! cards add warnings. 3 warnings tilts your ball and loses your bonus.',dsave:'<b>One more ! tilts you.</b> Your skull Death Save can rescue you once per machine.',
 heal:'<b>Return Lane and Lazarus</b> remove warnings: tap the card with the green arrow.',wild:'<b>Nudge is wild:</b> it counts as any one shot.',bank:'<b>Bank shot!</b> Three of the same card count as any one shot.',
 mb:'<b>Multiball!</b> 3 free cards, warnings reset, and jackpots are open this ball.',tilt:'<b>Tilt!</b> That ball is over and its bonus is lost. Your hand is safe for next ball.'};
function coachKey(){
 if(!myTurnNow()||ui.modal||S.lzAsk||!S.tutSeen)return null;
 if(rigOn())return null; // v0.71: the first game uses the coach panel (renderTCoach)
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
function noteKey(){if(rigOn()||!S.tips||!S.tutSeen||!myTurnNow()||ui.modal)return null;const p=cur(),seen=k=>S.tutSeen[S.cur+k];const c=[];
 if(S.tiltWait)c.push('tilt');if(!S.takes){if(p.mbLeft>0)c.push('mb');if(S.warn>=1)c.push('warn');if(S.warn>=2&&!p.dsUsed)c.push('dsave');
  if(S.warn>0&&(p.hand.includes('RL')||p.hand.includes('LZ')))c.push('heal');if(document.querySelector('#objs .wdstar'))c.push('wild');if(document.querySelector('#objs .bkstar'))c.push('bank')}
 return c.find(k=>!seen(k)&&!(SET.hint==='tips'&&(k==='warn'||k==='tilt')))||null}
function showNote(k){S.tutSeen[S.cur+k]=1;const ts=$('toasts');if(!ts)return;noteTop(true);const el=document.createElement('div');el.className='toast tnote';el.innerHTML=NOTE[k];ts.appendChild(el);while(ts.children.length>2)ts.firstChild.remove();setTimeout(()=>el.remove(),5200)}
function renderCoach(){
 try{renderTCoach()}catch(e){reportErr('tcoach',e)}
 renderHints();
 {const nk=noteKey();if(nk)setTimeout(()=>{if(noteKey()===nk)showNote(nk)},900)}
 const k=coachKey(),c=$('coach');if(!k){c.hidden=true;if(ui.coachK==='refill')S.tutSeen[S.cur+'refill']=1;ui.coachK=null;return}
 // wait until the big effects (banners, bank shot, tilt, bonus count) have finished, then a short beat
 const busyFx=!!document.querySelector('#fx .hero,#fx .dmdwarn,#fx .erafx,#fx .bankfx,#fx .stamp,#fx .redflash,.rlfly,.drawfly,.bcnt,.vmode')||$('modal').classList.contains('open');
 if(busyFx){ui.fxClearAt=0;c.hidden=true;ui.coachK=null;clearTimeout(ui.coachT);ui.coachT=setTimeout(renderCoach,200);return}
 if(!ui.fxClearAt){ui.fxClearAt=Date.now()}
 if(Date.now()-ui.fxClearAt<250){c.hidden=true;clearTimeout(ui.coachT);ui.coachT=setTimeout(renderCoach,260-(Date.now()-ui.fxClearAt));return}
 const x=null,[sel,label]=GLOW[k];const el=document.querySelector(sel);if(!el||!el.offsetParent){c.hidden=true;ui.coachK=null;return}
 if(ui.coachK!==k){if(ui.coachK)S.tutSeen[S.cur+ui.coachK]=1;if(!ui.tutTr)ui.tutTr={};if(!ui.tutTr[k]){ui.tutTr[k]=1;track('tut',{s:k})}}ui.coachK=k;c.classList.toggle('glow',!x);c.classList.toggle('wait',!!x);
 const bub=c.querySelector('.bub'),skip=rigOn()?'<button class="lnk sk" data-c="skip">Skip tips</button>':'';
 bub.innerHTML=x?`<b>${label}</b>${x[2]}<div class="row"><button data-c="ok">Got it</button>${skip}</div>`:`<b>${label}</b>${skip}`;ui.coachEl=el;placeCoach()}
// The pointer follows its target when the objectives (or a step row) scroll, or the screen resizes (v0.57: Sam saw
// "Tap to score!" pointing at the wrong place after scrolling). Hidden while the target is scrolled out of sight.
function placeCoach(){const c=$('coach'),el=ui.coachEl;if(!c||!ui.coachK||!el||!el.isConnected||!el.offsetParent)return;
 const r=el.zRect(),pad=5;let vis={left:0,top:0,right:VW(),bottom:VH()};
 for(let a=el.parentElement;a&&a!==document.body;a=a.parentElement){const cs=getComputedStyle(a);if(/(auto|scroll|hidden)/.test(cs.overflowY+cs.overflowX)){const q=a.zRect();vis={left:Math.max(vis.left,q.left),top:Math.max(vis.top,q.top),right:Math.min(vis.right,q.left+q.width),bottom:Math.min(vis.bottom,q.top+q.height)}}}
 const cut={left:Math.max(r.left,vis.left),top:Math.max(r.top,vis.top),right:Math.min(r.left+r.width,vis.right),bottom:Math.min(r.top+r.height,vis.bottom)};
 if(cut.right-cut.left<12||cut.bottom-cut.top<12){c.hidden=true;return}
 c.hidden=false;const ring=c.querySelector('.ring');Object.assign(ring.style,{left:cut.left-pad+'px',top:cut.top-pad+'px',width:cut.right-cut.left+pad*2+'px',height:cut.bottom-cut.top+pad*2+'px'});
 const bub=c.querySelector('.bub'),below=cut.top<VH()/2,mid=(cut.left+cut.right)/2;
 const bw=c.classList.contains('wait')?270:230;bub.style.left=Math.max(10,Math.min(VW()-bw,mid-(bw-10)/2))+'px';bub.style.right='auto';bub.style.top=below?(cut.bottom+12)+'px':'auto';bub.style.bottom=below?'auto':(VH()-cut.top+12)+'px';bub.classList.toggle('up',!below)}
{let raf=0;const on=()=>{if(raf||!ui.coachK)return;raf=requestAnimationFrame(()=>{raf=0;try{placeCoach()}catch(e){reportErr('coach',e)}})};document.addEventListener('scroll',on,{capture:true,passive:true});addEventListener('resize',on)}

export {coachKey,renderCoach,renderHints,renderTCoach};
