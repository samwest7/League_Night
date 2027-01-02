import '../editor.js'; // load order: runs after the file before it in the old app.js
import {glide} from '../menus/morph.js';
import {CFG,S,botStep,busy,canFlip,cardUseWhy,cur,readyObjs,setS,startMachine} from '../../engine/game.ts';
import {odClick,openOD} from '../opendoors.js';
import {openCase,trophyClick} from '../trophies.js';
import {$,NET,SET,ffStart,fitZoom,hot,myTurnNow,saveSet,schedule,snd,store,timer,ui} from '../state.js';
import {ecBall,ecReopen,newGame,shootObj,toast} from './notices.js';
import {showModal} from '../modals.js';
import {isTester,pickMode,tnGet} from '../menus/tonight.js';
import {pwGo,soloBackGo} from '../menus/party.js';
import {cClick,ptyInvite,showHome,tonightParty,tonightStart} from '../menus/start.js';
import {coachKey,renderCoach} from './coach.js';
import {layoutHand,render} from './render.js';
import {SRV_URL,cleanName,genCode,netConnect,netLobbyPlayers,netSync} from '../net/transport.js';
import {act,botCover,copyText,netLeave,netResumeHost,netShare,netStart,savedOnline,shareLink} from '../net/play.js';
import {ED,edChanged,edClick,edGet,edSave} from '../editor.js';
import {ACCT,SITE,acctPost,signIn,track} from '../account.js';
import {gameMode,iniAct,iniOpen,openBoard,openCollection} from '../results.js';
import {PUSH,SOC,friendPost,joinTable,pushDisable,pushEnable,pushGroupSet,pushOpenSettings,socialLoad,startServerSolo} from '../social/community.js';
import {chGet,chRefresh,dailySaved,dailySubmit,openDaily,softErr,startDaily,startWeekly} from '../challenges.js';
import {shareNight} from '../share.js';
import {findNear,frPrefs,joinLeague,loadTables,openLeague,openProfile} from '../social/friends.js';
import {watchTable} from '../presence.js';
import {TOUR,setTour,tCity,tourCityS,tourGet,tourIntro,tourNew,tourOpen,tourPin,tourSave} from '../tour/tour.js';
import {csPlay,fbSend,tourHard,tourPlay} from '../tour/barwall.js';
import {INSTALL,setInstall} from '../app.js';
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
$('tcoach').addEventListener('click',e=>{if(!e.target.closest('[data-c="skip"]'))return;if(S.rig&&S.rig.on){track('tut',{s:'skip',b:cur().taken});S.rig.on=0;S.noBank=0}S.tut=false;S.tips=false;NET.tipsL=false;NET.tutL=false;SET.tutDone=true;saveSet();render()}); // v0.71: the first game's coach panel
$('coach').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;if(b.dataset.c==='skip'){if(S.rig&&S.rig.on){track('tut',{s:'skip',b:cur().taken});S.rig.on=0;S.noBank=0}S.tut=false;S.tips=false;NET.tipsL=false;NET.tutL=false;SET.tutDone=true;saveSet()}else{const k=coachKey();if(k)S.tutSeen[S.cur+k]=1}render()});
addEventListener('resize',()=>{layoutHand();renderCoach()});
$('mbox').addEventListener('input',e=>{if(e.target.id==='fbtext'&&ui.fb){ui.fb.text=e.target.value;const sb=document.querySelector('#mbox [data-a=fbsend]');if(sb)sb.disabled=!(ui.fb.rating||ui.fb.text.trim())}});
$('mbox').addEventListener('click',e=>{
 const ft=e.target.closest('[data-ft]');if(ft){const k=ft.dataset.ft,f=frPrefs();f[k]=!f[k];if(k==='free'&&f.free)f.ask=true;if(ACCT.user)ACCT.user.fprefs=f;showModal();
  acctPost('/api/me/fprefs',{[k]:f[k],...(k==='free'&&f.free?{ask:true}:{})}).then(j=>{if(j&&j.user){ACCT.user=j.user;if(ui.modal==='settings')showModal()}else toast('Couldn\u2019t save that. Try again in a moment.')}).catch(()=>toast('Couldn\u2019t save that. Try again in a moment.'));return}
 const ng=e.target.closest('[data-ng]');if(ng){pushGroupSet(ng.dataset.ng);return}
 const t=e.target.closest('[data-t]');if(t){SET[t.dataset.t]=!SET[t.dataset.t];saveSet();if(t.dataset.t==='bigUI')fitZoom();showModal();if(S.phase!=='setup')render();return}
 const mp=e.target.closest('[data-mode-pick]');if(mp){pickMode(mp.dataset.modePick);showModal();return}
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
 if(a==='tuttour'){ui.modal=null;store.set('ln_save',null);setS({phase:'setup'});tourOpen();return} // LN-154: after the first game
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
 if(a==='pushset'){pushOpenSettings();return}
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
 else if(a==='lzuse'&&S.lzAsk){if(S.rig&&S.rig.on)track('tut',{s:'dsave'});act('lzuse')}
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
 else if(a==='tutcoach'){ui.modal=null;showModal();ui.tutPick='coach';track('tut',{s:'ask',pick:'coach'});tonightStart()}
 else if(a==='tuttips'||a==='tutplay'){const tips=a==='tuttips';ui.modal=null;showModal();SET.tutDone=true;SET.hint=tips?'tips':'arrows';if(tips)SET.tipSeen={};else SET.arrowSeen={};saveSet();track('tut',{s:'ask',pick:SET.hint});tonightStart()}
  else if(a==='introrules'){ui.modal='rules';showModal()}
 else if(a==='introskip'&&S.rig){track('tut',{s:'introskip'});SET.tutDone=true;saveSet();ui.modal=null;store.set('ln_save',null);setS({phase:'setup'});if(!startServerSolo(3))newGame(['You'],3)} // LN-151: they know how to play, so a full night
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
 if(a==='back')glide(tnGet().q||'',()=>showHome('main'),'out');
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
 else if(a==='play')glide(tnGet().q||'',()=>{showHome('play');$('home').scrollTop=0},'in');
 else if(a==='toplay')showHome('play');
 else if(a==='netresume'){netResumeHost()}
 else if(a==='netrejoin'){const so=savedOnline();if(so.guest){if(so.guest.solo&&!NET.myName)NET.myName=(ACCT.user&&ACCT.user.name)||'You';if(!NET.myName){showHome('online');return}NET.tutL=false;NET.tipsL=false;NET.tutSeenL={};NET.introShown=true;NET.code=so.guest.code;netConnect(so.guest.code,false)}}
 else if(a==='editor'){ED.mi=0;ED.pick=null;showHome('editor');$('home').scrollTop=0}
 else if(a==='nethost'||a==='netjoin'){const ne=$('netName'),nm=cleanName(ACCT.signedIn&&ACCT.user&&ACCT.user.name||(ne?ne.value:NET.myName));if(!nm){toast('Enter your name first');ne&&ne.focus();return}NET.myName=nm;store.set('ln_name',nm);NET.tutL=!SET.tutDone;NET.tipsL=NET.tutL;NET.tutSeenL={};NET.introShown=false;
  if(a==='nethost'){if(ui.slowHrs&&SITE&&SRV_URL){if(!ACCT.signedIn){toast('Sign in on the home screen to host a take-your-time game');return}NET.slowWant=ui.slowHrs;if(PUSH.ok&&!PUSH.on)pushEnable()}NET.rdyWant=1;netConnect(genCode(),true).then(()=>{NET.rdyWant=0})}else{const c=($('netCode').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length<3){toast('Enter the game code');$('netCode').focus();return}NET.code=c;netConnect(c,false)}}
 else if(a==='netshare')netShare();
 else if(a==='netstart'){if(NET.srv&&NET.room){NET.room.cmd({t:'start',bots:ui.netBots,nm:ui.netNm||3,ms:(ui.netMs||[]).slice(0,ui.netNm||3)})}else if(NET.mode==='host'&&netLobbyPlayers().length+ui.netBots>=2)netStart()}
 else if(a==='netback'){const solo=!!NET.soloWant;NET.soloTok=(NET.soloTok||0)+1;netLeave();NET.fail=false;showHome(solo?'play':'online')}
 else if(a==='tuttoggle'){SET.tutDone=false;SET.hint='off';saveSet();setS({phase:'setup'});newGame([ACCT.signedIn&&ACCT.user&&ACCT.user.name||'You'],1)} // v0.72: plays the coached first game now
 else if(a==='tipmode'){const n={tips:'arrows',arrows:'off'}[SET.hint]||'tips';SET.hint=n;if(n==='tips')SET.tipSeen={};if(n==='arrows')SET.arrowSeen={};saveSet();showHome('main')}
 else if(a==='daily')openDaily();
 else if(a==='odopen')openOD(b.dataset.slug); // the Open Doors card on the home screen
 else if(a==='tour'||a==='tourmap')tourOpen();
 else if(a==='tourcity'){if(!b.dataset.k)return;ui.tourCity=b.dataset.k;showHome('tourcity');$('home').scrollTop=0}
 else if(a==='tourgo')tourPlay(ui.tourCity||tourGet().at);
 else if(a==='tourreplay'){const k=ui.tourCity,s=tourCityS(k);if(!confirm('Replay the '+tCity(k).name+' season from night 1?'))return;const w=s.won,tr=s.tries;tourGet().c[k]={night:0,pts:{},sc:{},log:[],qual:null,tries:tr||0,won:w||0};tourSave();showHome('tourcity')}
 else if(a==='tourreset'&&!isTester()){toast('Starting over opens with the new City Tour, coming soon.')}
 else if(a==='tourreset'){if(confirm('Start the whole City Tour over? Trophies and standings are cleared.')){setTour(tourNew());tourSave();showHome('tour')}}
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
 else if(a==='install'){if(INSTALL){INSTALL.prompt();INSTALL.userChoice.finally(()=>{setInstall(null);showHome('main')})}}
 else if(a==='iostip'){SET.iosTipOff=true;saveSet();showHome('main')}
 else if(a==='mboard'){openBoard(b.dataset.k);return}
 else if(a==='mhist'){openBoard(b.dataset.k);ui.mbTab='mine';showModal();return} // History on a machine panel: the board's Your scores tab
 else if(a==='mbtab'){ui.mbTab=b.dataset.k;showModal();return}
 else if(a==='pushon')pushEnable();
 else if(a==='pushoff')pushDisable();
 else if(a==='pushset')pushOpenSettings();
 else if(a==='leaders'){ui.lb=null;ui.modal='leaders';showModal();fetch('/api/leaderboard').then(r=>r.json()).then(j=>{ui.lb=j;if(ui.modal==='leaders')showModal()}).catch(()=>{ui.lb={err:1};showModal()})}
 else if(a==='collection')openCollection();
 else if(a==='trophycase')openCase(); // trophies: the menu's Trophies tile opens the trophy case (Sam)
 else if(a==='rules'||a==='settings'||a==='stats'||a==='changes'){ui.modal=a;showModal()}});
hot?.snapshot?.(()=>S);
export {mine};
