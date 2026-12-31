import './social/community.js'; // load order: runs after the file before it in the old app.js
import {DAILY_DEFS,WEEK_DEFS} from '../engine/challenges.ts';
import {OD,odDef} from '../engine/opendoors.ts';
import {S,createGame,mach,seedOf} from '../engine/game.ts';
import {loadOD} from './opendoors.js';
import {reportErr} from './report.js';
import {$,NET,PCOL,PF,PK,SET,esc,store,timer,ui} from './state.js';
import {toast} from './table/notices.js';
import {showModal} from './modals.js';
import {mLocked,tnGet,tnSave} from './menus/tonight.js';
import {showHome} from './menus/start.js';
import {hero,render} from './table/render.js';
import {SRV_URL,genCode,netConnect} from './net/transport.js';
import {netLeave} from './net/play.js';
import {ACCT,SITE,acctPost,devId,signInBtn,track} from './account.js';
import {gotCollectibles} from './results.js';
import {shareBtn} from './share.js';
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
export {chGet,chRefresh,dailyModal,dailyOver,dailySaved,dailySubmit,loadDaily,loadWeekly,odPractise,openDaily,pastDayModal,softErr,startDaily,startOd,startWeekly,weeklyModal};
