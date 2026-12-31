import '../menus/start.js'; // load order: runs after the file before it in the old app.js
import {COST2,S,alloc,avail,cur,mach,readyObjs} from '../../engine/game.ts';
import {reportErr} from '../report.js';
import {$,VH,VW,myTurnNow,ui} from '../state.js';
import {noteTop} from './notices.js';
import {track} from '../account.js';
import {rigOn} from '../../engine/tutorial.ts';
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
// LN-151: the first game on Boardwalk. One tip at a time, in lesson order. An x key is an explainer: it dims the
// table and waits for Got it; the rest glow one control.
const RGLOW={rend:['#mainBtn','End ball to keep your bonus'],catch:['#flipBtn','Flip to catch up'],win:['#mainBtn','You\u2019re ahead: end ball to bank it']};
const XPL={xdraw:['#drawer','Draw back to 6','Pick a card from the Market, or tap the deck for a surprise.'],
 xwarn:['#wm','Warnings','Red ! cards add a warning. A 3rd warning tilts your ball and you lose its bonus.'],
 xwarn2:['#wm','One more tilts you','A 3rd warning would tilt this ball. End the ball now to keep your bonus.']};
function rigKey(){const p=cur(),b=p.taken,seen=k=>S.tutSeen[S.cur+k];
 if(S.tiltWait||S.drained)return null;
 if(S.takes>0)return seen('xdraw')?'refill':'xdraw';
 if(readyObjs(p).length)return 'play';
 if(b===0)return S.flips===0?'first':S.flips<3?'flip':'end';
 if(b===1){if(S.flips===0)return 'first';if(S.warn>=1&&!seen('xwarn'))return 'xwarn';if(S.warn<2)return 'flip';return seen('xwarn2')?'rend':'xwarn2'}
 const me=p.ms+S.pot*(S.mult||1),top=Math.max(...S.players.filter(q=>q!==p).map(q=>q.ms));
 return !p.dsUsed||me<=top?'catch':'win'}
const NOTE={warn:'<b>Warning!</b> Red ! cards add warnings. 3 warnings tilts your ball and loses your bonus.',dsave:'<b>One more ! tilts you.</b> Your skull Death Save can rescue you once per machine.',
 heal:'<b>Return Lane and Lazarus</b> remove warnings: tap the card with the green arrow.',wild:'<b>Nudge is wild:</b> it counts as any one shot.',bank:'<b>Bank shot!</b> Three of the same card count as any one shot.',
 mb:'<b>Multiball!</b> 3 free cards, warnings reset, and jackpots are open this ball.',tilt:'<b>Tilt!</b> That ball is over and its bonus is lost. Your hand is safe for next ball.'};
function coachKey(){
 if(!myTurnNow()||ui.modal||S.lzAsk||!S.tutSeen)return null;
 if(rigOn())return rigKey();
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
 const x=XPL[k],[sel,label]=x||RGLOW[k]||GLOW[k];const el=document.querySelector(sel);if(!el||!el.offsetParent){c.hidden=true;ui.coachK=null;return}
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

export {coachKey,renderCoach};
