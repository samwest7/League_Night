import './party.js'; // load order: runs after the file before it in the old app.js
import {glide} from './morph.js';
import {deckMoving,initPosters,posterGo} from './poster.js';
import {NAMES,S,botStep,createGame,cur,shuffle} from '../../engine/game.ts';
import {defKey} from '../../engine/challenges.ts';
import {isNewMachine} from '../../engine/newMachines.ts';
import {$,NET,PCOL,SET,saveSet,schedule,store,timer,ui} from '../state.js';
import {histSync,newGame,toast} from '../table/notices.js';
import {showModal} from '../modals.js';
import {homeHtml} from './home.js';
import {cCoinFx,cHomePick,cLineup,cLobKeys,cPut,cStartFx,mLocked,spcBankUse,tnEntry,tnGet,tnList,tnSave,tourOk,modeNow,pickMode} from './tonight.js';
import {cRefresh,deckGo,flyBackFill,flyFlip,initDecks} from './machines.js';
import {pwGo,soloBackGo} from './party.js';
import {render} from '../table/render.js';
import {SRV_URL,cleanName,genCode,netConnect} from '../net/transport.js';
import {loadSlow,netLeave,netShare} from '../net/play.js';
import {ACCT,SITE,acctPost,devId,track} from '../account.js';
import {openBoard} from '../results.js';
import {PUSH,joinTable,pushEnable,startServerSolo,tableOpts} from '../social/community.js';
import {loadTables} from '../social/friends.js';
import {hbSoon} from '../presence.js';
import {ALL_DEFS,freePlayList,initWalls,onIdx} from '../tour/barwall.js';
import {mReveal} from '../reveal.js';
// start a local night from the Tonight card: you, anyone on this phone and the bots, on 1, 3 or 5 machines
function tonightStart(){const t=tnGet();t.slots=t.slots.map(k=>k&&mLocked(k)?null:k);if(t.q&&mLocked(t.q))t.q=null;
 const N=t.n,SL=N===1?[t.q]:t.slots;
 let humans=[t.ps.length?(ACCT.signedIn&&ACCT.user&&ACCT.user.name||'Player 1'):'You'].concat(t.ps.map((n,i)=>n.trim().slice(0,14)||'Player '+(i+2)));const bots=t.bots;
 if(humans.length+bots<1)return;
 const picked=SL.slice(0,N).some(Boolean);
 // v0.72 (Sam, Jan 1): a new player is asked at Start how to learn: the coached first game, quick tips on the machine
 // they picked, or just play (small arrows only). Closing the sheet and pressing Start again counts as just play.
 if(!SET.tutDone&&humans.length===1){
  if(ui.tutPick==='coach'){ui.tutPick=null;SET.hint='off';saveSet();newGame(humans,bots);return}
  if(!ui.tutAsked){ui.tutAsked=1;ui.modal='tutask';showModal();return}
  SET.tutDone=true;SET.hint='arrows';SET.arrowSeen={};saveSet()}
 const defs=ALL_DEFS(),pool=freePlayList(),idx=k=>defs.findIndex(d=>(d.deck?d.key:'o:'+d.name)===k);
 // random slots are filled when the coin drops: never a repeat, original four plus unlocked tour machines
 const chosen=[];const rest=shuffle(pool.map(e=>idx(e.key)).filter(i=>i>=0&&!SL.slice(0,N).map(idx).includes(i)));
 for(let i=0;i<N;i++){const k=SL[i];const j=k?idx(k):-1;chosen.push(j>=0?j:(rest.shift()??-1))}
 const ms=chosen.filter(i=>i>=0);track('tonight',{n:N,who:t.ps.length?'pass':'bots',pick:SL.slice(0,N).filter(Boolean).join(',').slice(0,120)});
 clearTimeout(timer);const all=humans.map(n=>({name:n,bot:false})).concat(NAMES.slice(1,1+bots).map(n=>({name:n,bot:true})));
 if(!t.coin)spcBankUse();t.coin=0;
 const local=()=>{createGame(all.map((x,i)=>({name:x.name,bot:x.bot,color:PCOL[i]})),{bank:SET.bank,anyTime:SET.anyTime,modeBonus:SET.modeBonus,keepBonus:!!SET.keepBonus,mdefs:defs,machines:ms,nm:ms.length});
  S.tut=!SET.tutDone&&humans.length===1;S.tips=S.tut||SET.hint==='tips';S.tutSeen={};ui.modal=null;ui.recSeen=0;$('home').hidden=true;if(S.tut){ui.intro=0;ui.modal='intro'}render();NET.rvl0=0;
  const go=()=>{if(S.phase==='play'&&cur().bot)schedule(botStep,600)};
  // LN-121: a random first machine stays a mystery until now; the first bot waits for the reveal to close
  if(!SL[0]&&S.phase==='play'&&!ui.modal)mReveal(go);else go()};
 // the game server's first table does the same reveal (transport.js)
 NET.rvl0=SL[0]?0:1;
 const rk=[];{let n=0;for(let i=0;i<N;i++)if(chosen[i]>=0){if(!SL[i])rk.push(n);n++}} // LN-121: which machines were random
 // LN-142: one person plays on the game server; pass & play stays on this phone
 // the game server doesn't know the newest machines, so a night with one of them is played on this phone
 if(ms.some(i=>isNewMachine(defs[i].name))){if(NET.mode)netLeave();local();return}
 if(humans.length===1&&ms.length&&startServerSolo(bots,{ms:ms.map(i=>defKey(defs[i])),rk,o:tableOpts()},local))return;
 local()}
// friends play on the game server, which doesn't have the newest machines yet: those slots go random
function localOnly(ks){const out=ks.map(k=>isNewMachine(k)?null:k);if(ks.some(isNewMachine))toast('The newest machines can\u2019t be played online yet, so that one is random');return out}
// LN-209: inviting the first friend (or sharing a code) opens Tonight as your party on the game server: your machines, your
// bots and your coin; friends coin in when they arrive. then() runs once the table is open (send the invite, share the code).
function tonightParty(then){const t=tnGet();if(!(SITE&&SRV_URL))return;
 if(t.ps.length){toast('Friends online can\u2019t join a night with someone on this phone yet');return}
 if(NET.mode){if(NET.srv&&NET.rdy&&S.phase==='setup'){then&&then()}else toast('Finish the game you\u2019re in first');return}
 const el=$('netName');const nm=cleanName(ACCT.signedIn&&ACCT.user&&ACCT.user.name||(el?el.value:'')||NET.myName||store.get('ln_name',''));if(!nm){toast('Enter your name first');el&&el.focus();return}
 NET.myName=nm;store.set('ln_name',nm);NET.tutL=!SET.tutDone;NET.tipsL=NET.tutL;NET.tutSeenL={};NET.introShown=false;
 const ks=(t.n===1?[t.q]:Array.from({length:t.n},(_,i)=>t.slots[i]||null)).map(k=>k&&!mLocked(k)?k:null);
 const here=localOnly(ks);
 NET.ptyWant={ks:here,bots:t.bots,o:tableOpts(),dev:devId()};ui.seatOpen=0;ui.ptyInv=[];t.coin=0;track('party_open',{n:ks.length,bots:t.bots});
 netConnect(genCode(),true).then(ok=>{NET.ptyWant=null;if(ok&&then)then()})}
function ptyInvite(id,nm){acctPost('/api/invite',{to:id,room:NET.code}).then(j=>{if(j.error){toast(j.error);return}toast('Invite sent to '+nm);if(!(ui.ptyInv||[]).some(x=>x.id===id))(ui.ptyInv=ui.ptyInv||[]).push({id,nm});if(ui.home==='lobby'&&!$('home').hidden)showHome('lobby')})}
// the party's lineup as the host changes it (LN-203): any machine the host has, 1, 3 or 5 of them, and 0 to 3 bots
function ptyLineup(ks,bots){if(!(NET.room&&NET.pty))return;ks=localOnly(ks);NET.room.cmd({t:'plu',ks,bots});NET.pty.plu={ks,nm:ks.length};NET.lobBots=bots;showHome('lobby')}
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
 const cbt=e.target.closest('[data-cbots]');if(cbt){const t=tnGet();t.bots=+cbt.dataset.cbots;tnSave();t.coin=0;showHome(ui.home==='cpick'?'cpick':'tonight');return true}
 // a card off to the side: bring it to the middle (that picks it); the flip and board buttons do their own thing
 const fc=e.target.closest('.fdeck .fly');if(fc&&!fc.classList.contains('on')&&!e.target.closest('[data-h=qflip],[data-h=mboard]')){deckGo(fc);return true}
 // v0.63 (LN-125, Sam): a tap anywhere on the centred card flips it to its high scores and back; locked cards and Random don't flip
 if(fc&&!fc.classList.contains('lk')&&!fc.classList.contains('rnd')&&!e.target.closest('[data-h=qhst],[data-h=mboard]')){flyFlip(fc,null,e.detail===0);return true}
 const cs=e.target.closest('[data-cslow]');if(cs){ui.slowHrs=+cs.dataset.cslow;showHome('cpeople');return true}
 const ce=e.target.closest('[data-cera]');if(ce){ui.cEra=ce.dataset.cera;showHome('machines');return true}
 const cm=e.target.closest('[data-cmach]');if(cm){const k=cm.dataset.cmach;glide(k,()=>{ui.cMach=k;ui.qFlip=null;cKeep()},'in');const x=document.querySelector('.fpop .fx');if(x&&e.detail===0)x.focus({preventScroll:true});return true}
 const cl=e.target.closest('[data-clnm]');if(cl){ui.netNm=+cl.dataset.clnm;ui.netMs=(ui.netMs||[]).slice(0,ui.netNm);cLineup();showHome('lobby');return true}
 const sl=e.target.closest('[data-cslot]');if(sl){if(sl.dataset.ro){const k=cLobKeys()[+sl.dataset.cslot];if(k)openBoard(tnEntry(k).name);return true}if(ui.home!=='cpick')ui.cPickFrom=ui.home;ui.cSlot=+sl.dataset.cslot;ui.cPickLob=ui.home==='lobby'||(ui.home==='cpick'&&ui.cPickLob);ui.cPickQ=!ui.cPickLob&&(!!sl.dataset.cq||(ui.home==='cpick'&&!!ui.cPickQ));ui.cMach=null;ui.qFlip=null;glide(sl.dataset.mp||'',()=>{showHome('cpick');$('home').scrollTop=0},'out');return true}
 if(!b)return false;const a=b.dataset.h;
 if(a==='cmode'){pickMode(modeNow()==='light'?'dark':'light');showHome(ui.home||'main');return true}
 if(a==='qsel'){const f=b.closest('.fly');if(f&&!f.classList.contains('on'))deckGo(f);return true}
 if(a==='qflip'){const f=b.closest('.fly');if(f){if(!f.classList.contains('on'))deckGo(f);flyFlip(f,null,e.detail===0)}return true}
 if(a==='qhst'){ui.qHsTab=b.dataset.v;const f=b.closest('.fly');if(f){flyBackFill(f);const n=f.querySelector(`.fback [data-v="${b.dataset.v}"]`);if(n)n.focus({preventScroll:true})}return true}
 if(a==='cmclose'){const k=ui.cMach;glide(k,()=>{ui.cMach=null;ui.qFlip=null;cKeep();const t=k&&document.querySelector(`[data-cmach="${CSS.escape(k)}"]`);if(t){const r=t.getBoundingClientRect();if(r.top<60||r.bottom>innerHeight)t.scrollIntoView({block:'center'});if(e.detail===0)t.focus({preventScroll:true})}},'out');return true}
 if(a==='ccoin'){const t=tnGet();t.coin=1;cCoinFx();showHome('tonight');return true}
 if(a==='psolo'){pwGo();return true}
 if(a==='soloback'){soloBackGo();return true}
 if(a==='solobackx'){store.set('ln_soloback',null);showHome(ui.home);return true}
 if(a==='cgo'){if(ui.home==='cpeople'){cCoinFx();tonightOnline()}else{cStartFx();tonightStart()}return true}
 if(a==='seatph'){ui.seatOpen=1;showHome('tonight');const p=$('seatPn');if(p){p.scrollIntoView({block:'center'});p.focus({preventScroll:true})}return true}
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
 if(a==='cpickput'){if(mLocked(b.dataset.k)){toast('Unlock this machine in the City Tour');return true}glide(b.dataset.k,()=>{cPut(b.dataset.k);$('home').scrollTop=0},'in');return true}
 if(a==='cleave'){glide('',()=>{cPut(null);$('home').scrollTop=0},'in');return true}
 if(a==='ptyback'){showHome('lobby');return true}
 if(a==='hpst'){if(!b.classList.contains('on'))posterGo(b);else if(b.closest('.hdeck')){const p=document.querySelector('#home .c-play');if(p)p.click()}return true}
 if(a==='cprofile'){showHome('profile');return true}
 if(a==='cjoin'){ui.pubT=null;showHome('join');loadTables();return true}
 if(a==='cmachines'){ui.mFrom=null;ui.cMach=null;const k=tnGet().q||'';glide(k,()=>{showHome('machines');$('home').scrollTop=0},'out');return true}
 if(a==='cplaym'){if(mLocked(b.dataset.k)){toast('Unlock this machine in the City Tour');return true}const t=tnGet();t.q=b.dataset.k;t.n=1;t.coin=0;tnSave();ui.cMach=null;glide(t.q,()=>{showHome('tonight');$('home').scrollTop=0},'in');return true}
 if(a==='cqrnd'){const t=tnGet();t.q=null;t.n=1;t.coin=0;tnSave();glide('',()=>{showHome('tonight');$('home').scrollTop=0},'in');return true}
 if(a==='cqpick'){ui.cPickQ=false;ui.cPickLob=false;ui.cMach=null;ui.qFlip=null;ui.mFrom='tonight';glide(tnGet().q||'',()=>{showHome('machines');$('home').scrollTop=0},'out');return true}
 if(a==='cpeople'){showHome('cpeople');return true}
 if(a==='ctonight'){tnGet().coin=0;glide(tnGet().q||'',()=>showHome('tonight'),'in');return true}
 return false}
// re-draw the same screen without losing the scroll
const cKeep=()=>{const H=$('home'),y=H.scrollTop;showHome(ui.home);H.scrollTop=y};
// old screen names (links, saved state, older code paths) map onto the current screens
const C_MAP={cquick:'machines',play:'tonight',bots:'tonight',pass:'tonight',pickm:'tonight',online:'join',testbench:'main',tourbench:'machines'};

function localStorage_has_cfg(){try{return !!localStorage.getItem('ln_cfg')}catch(e){return false}}
function showHome(v){queueMicrotask(histSync);queueMicrotask(hbSoon);if(C_MAP[v])v=C_MAP[v];if(!tourOk()&&/^(tour|tourcity|tourbench)$/.test(v||'')){toast('City Tour is coming soon.');v='main'}document.body.dataset.era='';if(((v||'main')==='join'||(v||'main')==='main')&&(v||'main')!==ui.home)setTimeout(loadSlow,0);if((v||'main')!==ui.lastScr){ui.lastScr=v||'main';if(ui.lastScr!=='main')track('screen',{s:ui.lastScr})}{const rc=$('recapc');if(rc)rc.hidden=true}ui.home=v||'main';homeRender();$('home').hidden=false;showModal();initWalls();initDecks();initPosters(cHomePick)}
// While the opening plays in the home banner, a re-render (account, friends, live tables arriving) must not
// replace the banner: that dropped the playfield for a few frames and flashed the bare teal banner (Sam, Dec 24).
// Keep the live banner, swap everything around it, and re-render once when the opening is done.
function homeRender(){const H=$('home'),oh=H.querySelector('.c-home>.c-hero'),B=document.body;
 if(oh&&oh.querySelector('.ck-box')&&(B.classList.contains('c-intro')||B.classList.contains('c-in'))){const t=document.createElement('div');t.innerHTML=homeHtml();const nh=t.querySelector('.c-home>.c-hero'),op=oh.parentNode;
  if(nh){const np=nh.parentNode,kids=[...np.childNodes],i=kids.indexOf(nh);[...op.childNodes].forEach(n=>{if(n!==oh)n.remove()});kids.slice(0,i).forEach(n=>op.insertBefore(n,oh));kids.slice(i+1).forEach(n=>op.appendChild(n));op.className=np.className;ui.heroStale=true;return}}
 // a re-draw (friends, scores arriving) waits until a flick through the posters has settled
 if(ui.home==='main'&&deckMoving()){clearTimeout(ui.hpT);ui.hpT=setTimeout(()=>{if(ui.home==='main'&&S.phase==='setup'&&!$('home').hidden)showHome('main')},450);return}
 H.innerHTML=homeHtml()}
document.addEventListener('em-intro-done',()=>{if(ui.heroStale){ui.heroStale=false;if(S.phase==='setup'&&!$('home').hidden)showHome(ui.home)}});

export {cClick,localStorage_has_cfg,ptyInvite,ptyLineup,showHome,tonightParty,tonightStart};
