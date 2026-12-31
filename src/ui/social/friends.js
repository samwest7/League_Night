import '../share.js'; // load order: runs after the file before it in the old app.js
import {COLLECTIBLES,S,cur,setS} from '../../engine/game.ts';
import {getJSON,reportErr} from '../report.js';
import {odEntryHtml} from '../opendoors.js';
import {trophyProfileHtml} from '../trophies.js';
import {$,NET,PF,PTS,esc,store,ui} from '../state.js';
import {toast} from '../table/notices.js';
import {showModal} from '../modals.js';
import {tnGet} from '../menus/tonight.js';
import {showHome} from '../menus/start.js';
import {SRV_URL} from '../net/transport.js';
import {netLeave,slowBar} from '../net/play.js';
import {ACCT,SITE,acctPost,signInBtn} from '../account.js';
import {colInfo,notify} from '../results.js';
import {EMO,SOC,frBtns,frLine,isFriend,liveRow,pushHtml,socialLoad} from './community.js';
import {softErr} from '../challenges.js';
import {miniReport} from '../presence.js';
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
export {addFriendsHtml,ago,commUi,findNear,frPrefs,frSetHtml,friendsModal,homeKeep,inviteBtn,joinLeague,leagueAutoAsk,leagueModal,leaguePending,leaguesModal,loadTables,openLeague,openProfile,profileModal,shareToast,showEmote};
