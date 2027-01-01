import './coach.js'; // load order: runs after the file before it in the old app.js
import {nameFont,themeArt,themeFloor,themeOf} from '../em/themes.js';
import {TUT_LESSONS,rigOn} from '../../engine/tutorial.ts';
import {COST2,S,SH,WARN,alloc,avail,busy,canFlip,canPlay,cardUseWhy,cur,gain,mach,objById,setS} from '../../engine/game.ts';
import {audioCtx,audioOut,withAudio} from '../audio.js';
import {reportErr} from '../report.js';
import {$,NET,PF,PK,SET,SKULL,VH,VW,ZF,buzz,esc,ffEnd,ffOn,ffQuiet,ffTrack,fitZoom,myTurnView,snd,solo,store,ui,viewer} from '../state.js';
import {freeCardsFx,notice,rlAnim,turnFx,warnFx} from './engine-hooks.js';
import {autoFirstFlip,bankFx,bonusCountFx,histSync,machArt,machColor,mktFly,mktState,objEl,toast} from './notices.js';
import {cardHtml,objectivesHtml,objsSet} from './board.js';
import {showModal} from '../modals.js';
import {spcBankAdd} from '../menus/tonight.js';
import {showHome} from '../menus/start.js';
import {renderCoach} from './coach.js';
import {netSync} from '../net/transport.js';
import {FLIP_Q,netAwayCheck,netLeave,pendFlips,slowTag,tapFlipped} from '../net/play.js';
import {ACCT,SITE} from '../account.js';
import {statsWatch} from '../results.js';
import {softErr} from '../challenges.js';
import {commUi} from '../social/friends.js';
import {askToken,hbSoon,joinCard,watchName} from '../presence.js';
import {tCity} from '../tour/tour.js';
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
// a long machine name shrinks to fit the glass (126 px wide on every phone)
function fitName(){const e=document.querySelector('.bgl-pl .bmn');if(!e||e._fit===e.textContent+e.style.fontFamily+(document.fonts&&document.fonts.status))return;const fs=themeOf(e.textContent).fs;e.style.fontSize=Math.min(20,fs)+'px';const w=e.parentElement.clientWidth-8;e.classList.remove('two');if(e.scrollWidth>w){const z=Math.min(20,fs)*w/e.scrollWidth;if(z<11){e.classList.add('two');e.style.fontSize=Math.min(12,fs)+'px'}else e.style.fontSize=z.toFixed(1)+'px'}e._fit=e.textContent+e.style.fontFamily+(document.fonts&&document.fonts.status)}
function fitScores(){fitTags();fitName();document.querySelectorAll('.bsc .bs').forEach(el=>{el.style.fontSize='';const er=el.querySelector('.emreel');if(er){er.style.transform='';el.style.width='';const box=el.parentElement,cs=getComputedStyle(box),es=getComputedStyle(el),pad=parseFloat(es.paddingLeft)+parseFloat(es.paddingRight)+parseFloat(es.borderLeftWidth)+parseFloat(es.borderRightWidth),max=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-pad-2,w=er.getBoundingClientRect().width/ZF;if(max>30&&w>max){const k=max/w;er.style.transform=`scale(${k.toFixed(3)})`;er.style.transformOrigin='left center';el.style.width=Math.ceil(w*k+pad+1)+'px';el.style.boxSizing='border-box'}return} /* v0.61: the reel panel shrinks with the scaled reels (commas make reels wider), so it never runs past its box */const box=el.parentElement,cs=getComputedStyle(box),es=getComputedStyle(el);const max=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)-parseFloat(es.paddingLeft)-parseFloat(es.paddingRight)-2;if(max<30)return;const rg=document.createRange();rg.selectNodeContents(el);const tw=()=>rg.getBoundingClientRect().width/ZF;let fs=parseFloat(getComputedStyle(el).fontSize),n=0;while(tw()>max&&fs>9&&n++<24){fs-=1;el.style.fontSize=fs+'px'}})}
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
// LN-239: the line under the machine's name: whose game you're watching, the first game's lesson, or the ball
function plateTxt(cp,me,n){if(NET.spec)return `Watching ${esc(watchName())}`;if(rigOn())return `Ball ${Math.min(me.taken,2)+1}: ${esc(TUT_LESSONS[Math.min(me.taken,2)])}`;if(S.phase!=='play')return 'Game over';return S.ballsN===1?'One ball':`Ball ${n}${n<=(S.ballsN||3)?' of '+(S.ballsN||3):''}`}
// LN-233: the machine's floor and colours; drawn once per machine
function floorSet(n){if(ui.floorN===n)return;ui.floorN=n;let f=$('tfloor');if(!f){f=document.createElement('div');f.id='tfloor';f.setAttribute('aria-hidden','true');$('app').prepend(f)}f.innerHTML=themeFloor(n);
 const t=themeOf(n),st=document.body.style;st.setProperty('--tg',t.bg);st.setProperty('--ta',t.a);st.setProperty('--tl',t.l);st.setProperty('--tsh',(t.top??-8)+'px')}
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
  H($('players')).innerHTML=`<div class="bbx" style="--mc:${machColor(m.name)}">${cell(0)}<button class="bmid" data-bb="menu" aria-label="${esc(m.name)}, ${S.ballsN===1?'one ball':'ball '+ballNo}. Open the map and menu"><span class="bgl-pic" aria-hidden="true">${themeArt(m.name)}</span><span class="bgl-mk" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 7.500h14M5 12h14M5 16.500h14"/></svg></span><span class="bgl-pl"><span class="bmn" style="font-family:${nameFont(m.name)};font-size:${Math.min(20,themeOf(m.name).fs)}px">${esc(m.name)}</span><span class="bball">${plateTxt(cp,me,ballNo)}${S.tour&&S.tour.city?`<i class="rktag tr">${S.tour.kind==='champ'?'\u265B CHAMPION MATCH':S.tour.kind==='cs_semi'?'\u2605 SEMIFINAL':S.tour.kind==='cs_final'?'\u2605 FINAL':'NIGHT '+(S.tour.night+1)+'/'+tCity(S.tour.city).nights}</i>`:''}${SITE&&!NET.spec&&!S.tour?`<i class="rktag${S.daily?' dy':NET.slow?' slw':NET.ranked?' on':''}" id="rktag">${S.daily?(S.daily.kind==='week'?'WEEKLY':'DAILY'):NET.slow?slowTag():NET.ranked?'RANKED':S.offline&&!NET.mode?'OFFLINE':'CASUAL'}</i>`:''}</span></span></button>${cell(1)}${cell(2)}${cell(3)}</div>${slimBar(first)}`}
 if($('machine').scrollTop<8&&Date.now()>=(ui.slimHold||0))slimSet(false);
 attachReels(m);floorSet(m.name);document.body.classList.toggle('calm',!!SET.calm);document.body.classList.toggle('bigcubes',!!SET.bigCubes);
 document.body.dataset.era=m.era||'dmd';
 // objectives
 const nDone=m.obj.filter(o=>!o.jp&&me.done[o.id]).length;
 // your own board stays put on other players' turns (spectators still follow the player up)
 const showOther=S.phase==='play'&&NET.spec||watching&&!S.players.includes(me);
 $('ohead').textContent=showOther?`${cp.name}'s objectives`:'Your objectives';
 if(NET.spec)$('oprog').innerHTML=`<span class="wpill">\u{1F441} Watching ${esc(watchName())}</span>`;else $('oprog').textContent=rigOn()?`Ball ${Math.min(me.taken,2)+1} of 3 \u00b7 ${TUT_LESSONS[Math.min(me.taken,2)]}`:`${nDone}/7 done \u00b7 full sets only`; // LN-151: the lesson for this ball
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
 const ghost=canTapFlip&&np<FLIP_Q?`<div class="flipghost" aria-hidden="true"><b>Flip</b><small>+${PK(gain(S.flips+1+np))}</small></div>`:'';
 H(ln).innerHTML=S.lane.length?S.lane.map((c,i)=>cardHtml(c,i===S.lane.length-1&&rev?('new'+(WARN[c]?' newwarn':'')+rv2+(cp.bot&&(SET.speed==='instant'||S.skip)?' quick':'')):'','tabindex="-1" disabled',S.laneV[i])).join('')+pendHtml+ghost:np?pendHtml+ghost:canTapFlip?`<div class="flipghost" aria-hidden="true"><b>Flip</b><small>+${PK(gain(S.flips+1))}</small></div><span class="deckmsg">${S.flips?'Tap the deck to flip':'Tap the deck to flip your first card'}</span>`:`<span class="hint">${S.tilted?'Tilted: the inlane was lost.':S.drained?'Lane empty.':cp.bot?esc(cp.name)+' is about to flip.':(S.anyTime?'Flipped cards land here. Use them in objectives any time; a tilt loses their bonus.':'Flipped cards land here. Usable once you stop flipping; a tilt loses them.')}</span>`;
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

// ---- LN-131: other files change these values, and an imported value can't be assigned, so they call these setters
function setRender(f){render=f}
export {H,REELS,REP_TAG,againNote,bannerRoom,boardFull,emScore,hero,layoutHand,pfNum,reelSound,render,setRender};
