import './account.js'; // load order: runs after the file before it in the old app.js
import {BALLS,COLLECTIBLES,S,cur,mach} from '../engine/game.ts';
import {ED2} from '../engine/originals2.ts';
import {eraPanel,eraTiming} from './em/era.js';
import {getJSON,reportErr} from './report.js';
import {initFlyer} from './flyer.js';
import {initOpenDoors} from './opendoors.js';
import {initTrophies} from './trophies.js';
import {initWallTop5} from './walltop5.js';
import {$,NET,PF,SET,esc,snd,store,ui} from './state.js';
import {eraOf} from './table/engine-hooks.js';
import {toast} from './table/notices.js';
import {showModal} from './modals.js';
import {showHome} from './menus/start.js';
import {render} from './table/render.js';
import {IN_CLAUDE,SRV_URL} from './net/transport.js';
import {isDesktop} from './net/play.js';
import {ACCT,SITE,acctPost,devId,flushEv,signInBtn,track} from './account.js';
import {odPractise,softErr,startOd} from './challenges.js';
import {shBase} from './share.js';
import {homeKeep,openLeague,openProfile,shareToast} from './social/friends.js';
import {tourOn} from './tour/tour.js';
import {ED2_BY,bName} from './tour/barwall.js';
import {isNewMachine} from '../engine/newMachines.ts';
import {isIOS,isStandalone} from './app.js';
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
function top5Html(m,n){const mn=bName(m);if(isNewMachine(mn))return '';const btn=n?'':`<button class="hsbtn" data-a="mboard" data-k="${esc(mn)}">${TROPHY}<span>All high scores</span></button>`;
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
 const ach=[];localHumans().forEach(p=>Object.keys(p.ach||{}).forEach(k=>ach.push(k)));if(!S.tutGame)gotCollectibles(ach); // LN-151: the practice game counts for nothing
 // a ball just ended
 const r=S.lastRec;if(r&&r.n!==ui.seenRec){ui.seenRec=r.n;const p=S.players[r.pi];if(p&&localHumans().includes(p))track('ball',{machine:r.mname,ball:r.ball,score:r.obj.reduce((a,x)=>a+x.p,0)+(r.bonus||0),bonus:r.bonus||0,tilt:r.tilt?1:0,objs:r.obj.map(x=>x.id).filter(Boolean),mode:gameMode()})}
 // a machine just ended
 if((S.phase==='between'||S.phase==='over')&&S.res&&!ui.seenM[S.mi]){ui.seenM[S.mi]=1;const mname=bName(mach());
  if(!S.mi)ui.nres=[];(ui.nres=ui.nres||[])[S.mi]={name:mach().name,bn:mname,res:S.res.map(r=>({name:r.name,ms:r.ms,place:r.place,g:r.g,m:matchOf(S.players.find(x=>x.name===r.name))?1:0}))};
  localHumans().forEach(p=>{const rr=S.res.find(x=>x.name===p.name);if(!rr)return;if(!S.tutGame)histAdd(mname,{s:p.ms,pl:rr.place,n:S.players.length,m:S.tour?'tour':gameMode(),who:localHumans().length>1?p.name:''});if(!NET.mode&&!S.daily&&!S.tutGame&&!isNewMachine(mname))postResult({kind:'machine',mode:S.tour?'tour':gameMode(),machine:mname,score:p.ms,place:rr.place,players:S.players.length,lp:rr.g,matched:matchOf(p)?1:0});track('machine',{machine:mname,score:p.ms,place:rr.place,players:S.players.length,mode:gameMode()})});
  if(!S.tutGame&&!isNewMachine(mname))hsInviteCheck(mname);
  if(S.phase==='over'){const top=Math.max(...S.players.map(q=>q.lp));
   localHumans().forEach(p=>{const place=1+S.players.filter(q=>q.lp>p.lp).length;if(!NET.mode&&!S.tour&&!S.tutGame&&!(S.mnames||[]).some(isNewMachine))postResult({kind:'night',mode:gameMode(),lp:p.lp,place,players:S.players.length,multiballs:p.mbTot||0,wizards:p.wzTot||0})});
   if(NET.mode&&localHumans().length)gotCollectibles(['online']);
   track('end',{nm:S.mnames?S.mnames.length:0,tour:S.tour?1:0,mode:gameMode(),min:Math.round((Date.now()-(ui.g0||Date.now()))/60000),players:S.players.length});flushEv()}}}
try{window.addEventListener('pagehide',()=>{if(S.phase==='play'&&ui.gid){const p=cur();track('quit',{machine:mach().name,mi:S.mi,ball:p?Math.min(p.taken+1,9):0,who:p&&p.bot?'bot':'human',mode:gameMode()})}flushEv(true)});}catch(e){}
setTimeout(()=>track('open',{standalone:isStandalone()?1:0,ios:isIOS()?1:0,android:/android/i.test(navigator.userAgent)?1:0}),500);
export {MYCOL,PLAY_BOTS_ONLINE,TROPHY,beatRun,beatStart,boardHtml,claimHold,colInfo,colVis,gameMode,gotCollectibles,histAll,hsInviteHtml,iniAct,iniOpen,initialsHtml,matchOf,matchStrip,notify,openBoard,openCollection,statsWatch,syncCollectibles,top5Html,top5Key};
