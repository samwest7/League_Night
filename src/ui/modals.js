import './table/board.js'; // load order: runs after the file before it in the old app.js
import {M,S,SH,alloc,allocWith,avail,cur,curVal,mach,objById,readyObjs} from '../engine/game.ts';
import {odModal} from './opendoors.js';
import {trophyEntryHtml,trophyModal} from './trophies.js';
import {$,NET,PF,PK,PTS,QUICK,RULES,SET,SKULL,STATS,esc,myTurnNow,myTurnView,solo,ui,viewer} from './state.js';
import {afterShot,bankChoices,histSync} from './table/notices.js';
import {cardHtml,introHtml,mapHtml,ptsHtml} from './table/board.js';
import {changesHtml} from './menus/home.js';
import {pwCan,soloBack} from './menus/party.js';
import {againNote,render} from './table/render.js';
import {ACCT,signInBtn,track} from './account.js';
import {rigOn} from '../engine/tutorial.ts';
import {tourOk} from './menus/tonight.js';
import {TOUR_ON} from './em/em.js';
import {MYCOL,beatRun,boardHtml,colVis,hsInviteHtml,initialsHtml,matchOf,matchStrip,top5Html} from './results.js';
import {leaveNote,pushSetHtml,ratingHtml} from './social/community.js';
import {dailyModal,dailyOver,pastDayModal,weeklyModal} from './challenges.js';
import {resSlim} from './share.js';
import {addFriendsHtml,frSetHtml,friendsModal,leagueModal,leaguesModal,profileModal} from './social/friends.js';
import {tourOverModal} from './tour/barwall.js';
import {isIOS,isStandalone} from './app.js';
import {peekSync} from './endpeek.js';
import {nameFont,themeArt,themeOf} from './em/themes.js';
// ---- modals
// LN-236: the top of the results, the machine's picture in a lit frame. Its lettering only holds the letters of its own
// name, so the machine name is set in it and the winner line in the script face
function heroHtml(title,sub,score){const mc=mach(),t=themeOf(mc.name);
 return `<div class="bh rhd mo-hero"><div class="mo-frame" style="--mg:${t.bg};--mc:${t.a}"><span class="mo-pic" aria-hidden="true">${themeArt(mc.name,300)}</span><div class="mo-cap"><span class="mo-mach" style="font-family:${nameFont(mc.name)}">${esc(mc.name)}</span><b class="mo-t">${esc(title)}</b><small>${esc(sub)}</small></div></div>${score==null?'':`<div class="mo-score">${PF(score)}</div>`}</div>`}
const winLine=()=>{const w=S.res.filter(r=>r.place===1),p=w.length===1&&S.players.find(x=>x.name===w[0].name);
 return {title:p&&solo()&&!p.bot&&(!NET.mode||p.pid===NET.myId)?'You win':w.map(r=>r.name).join(' & ')+(w.length>1?' win':' wins'),score:w[0]&&w[0].ms}};
let lastKey='';
function modalHtml(){
 if(ui.modal==='mboard')return boardHtml();
 const me=S.players?viewer():null;
 if(S.recap&&(!NET.mode||S.players[S.recapP].pid===NET.myId)){const r=S.recap;const objPts=r.obj.reduce((a,x)=>a+x.p,0);const tot=objPts+r.bonus;
  return{k:'recap',h:`<div class="bh">Ball ${r.ball} recap</div><div class="bb recap">${r.obj.map(x=>`<div class="line"><span>${esc(x.n)}${x.bx?` (${x.bx===true?2:x.bx}\u00d7 bonus)`:''}${x.bp?` (+${PK(x.bp)} to bonus)`:''}</span><b>+${PK(x.p)}</b></div>`).join('')||'<div class="line"><span>No objectives this ball</span><b>0</b></div>'}
  ${r.tilt?`<div class="line"><span>Tilt: lost a ${PK(r.lost)} bonus and ${r.lostCards} inlane card${r.lostCards===1?'':'s'}</span><b>0</b></div>`:`<div class="line"><span>Inlane bonus${r.mult>1?' \u00d72':''}</span><b>+${PK(r.bonus)}</b></div>`}
  <div class="tot"><span>Total</span><span>+${PK(tot)}</span></div><p style="color:var(--brown);margin:6px 0 0">${S.players[S.recapP].bot||S.players.filter(x=>!x.bot).length>1?esc(r.name)+' now has':'You now have'} ${PF(S.players[S.recapP].ms)} points on ${esc(mach().name)}.</p>
  <div class="btns"><button data-a="recapok">${S.players[S.recapP].ballsLeft>1||S.players.some((q,i)=>i!==S.recapP&&q.ballsLeft>0)?'Next player':'See results'}</button></div></div>`}}
 if(S.lzAsk&&myTurnView()){const k=S.flips+':'+S.lzAsk.w+':'+S.deck.length+':'+S.cur;if(ui.lzKey!==k){ui.lzKey=k;ui.lzHold=Date.now()+1250;setTimeout(()=>render(),1300)}}
 if(S.lzAsk&&S.lzAsk.c&&myTurnView()&&!(ui.lzHold>Date.now())){const lose=S.pot*(S.mult||1);return{k:'lz',h:`<div class="bh lzh">Tilt incoming!</div><div class="bb lzb"><div class="lzline"><div class="lzcard">${cardHtml(S.lzAsk.c,'','tabindex="-1" disabled')}</div><p><b>${esc(SH[S.lzAsk.c].n)} is warning ${S.warn}</b>${cur().ballsLeft>1?'<span>Death Save works once on each machine.</span>':''}</p></div>
  <button class="lzopt save${rigOn()?' rigglow':''}" data-a="lzuse"><b>${SKULL} Death Save</b><small>keep your ball</small></button>
  <button class="lzopt tilt" data-a="lzno"><b>Tilt</b><small>lose ${PK(lose)} bonus${S.lane.length?' and your inlane':''}</small></button>${rigOn()?'<div class="lztip"><b>Coach:</b> you get one Death Save per machine. It throws this card away and keeps your ball and its bonus.</div>':''}</div>`}}
 if((S.phase==='between'||S.phase==='over')&&S.res&&beatRun())return null;
 if(ui.modal==='initials')return initialsHtml();
 const fbUp=ui.modal==='feedback'||ui.modal==='daily'; // Send feedback (and a challenge's Leaderboard) from a results screen open over it; closing goes back to the results // Send feedback from a results screen opens over it; closing it goes back to the results
 if(!fbUp&&S.phase==='over'&&S.tour&&S.tour.city){const rc=$('recapc');if(rc)rc.hidden=true;return tourOverModal()}
 if(!fbUp&&(S.phase==='between'||S.phase==='over')){
  const isMe=p=>p&&(NET.mode?p.pid===NET.myId:!p.bot);const pOf=r=>S.players.find(x=>x.name===r.name);
  const rows=`<div class="rboard">${S.res.map(r=>`<div class="rrow${isMe(pOf(r))?' me':''}${r.place===1?' first':''}"><span class="rpl">${r.place}</span><i class="dot" style="background:${r.color}"></i><span class="rnm">${esc(r.name)}</span><span class="rsc">${PF(r.ms)}</span><span class="rlp">+${r.g}<span class="u">${PTS}</span></span>${matchOf(pOf(r))?'<i class="rmt">MATCH</i>':''}</div>`).join('')}</div>${matchStrip()}`;
  const stand=[...S.players].sort((a,b)=>b.lp-a.lp||b.wins-a.wins);
  const st=`<div class="rsub">League standings</div><div class="rboard sm">${stand.map((p,i)=>`<div class="rrow${isMe(p)?' me':''}"><span class="rpl">${i+1}</span><i class="dot" style="background:${p.color}"></i><span class="rnm">${esc(p.name)}</span><span class="rwn">${p.wins} win${p.wins===1?'':'s'}</span><span class="rlp tot">${p.lp}<span class="u">${PTS}</span></span></div>`).join('')}</div>`;
  const nextName=S.phase==='between'?esc((S.mnames?S.mnames[S.mi+1]:M[S.order[S.mi+1]].name)):'';
  // v0.57 results frame (Sam's "Option 2: no scroll"): a bottom sheet the size of the screen at most, only its middle scrolls
  // if it ever has to, and the buttons sit in a footer that never moves
  if(S.phase==='between')return{k:'between'+S.mi,fr:1,h:`${heroHtml(winLine().title,`Machine ${S.mi+1} of ${S.nm||3} \u00b7 final scores`,winLine().score)}<div class="bb">${rows}${hsInviteHtml(true)}${top5Html(mach(),2)}${st}${addFriendsHtml()}${resSlim(false)}</div><div class="rfoot"><div class="btns">${NET.mode==='guest'&&!NET.srv?`<button disabled>Waiting for the host to start ${nextName}\u2026</button>`:`<button data-a="next">Next machine: ${nextName} \u203a</button>`}</div></div>`};
  if(S.daily)return dailyOver();
  const w=[...S.players].sort((a,b)=>b.lp-a.lp||b.wins-a.wins)[0];
  if(S.tutGame&&!ui.tutDoneTr){ui.tutDoneTr=1;track('tut',{s:'gameover'})}
  const fullNudge=S.tutGame&&!NET.mode?'<div class="tqual">Nice first game! Ready for a full league night? 3 machines, 3 bots.</div><div class="btns"><button data-a="fullnight">Play a full night</button></div>':'';
  if(S.tutGame&&S.rig&&!NET.mode)return tutOverCard(w,rows);
  // one machine: no league points to total, so no Final standings (Sam, Dec 25)
  const nmN=S.nm||(S.mnames&&S.mnames.length)||3,multi=nmN>1;
  return{k:'over',fr:1,h:`${heroHtml(isMe(w)&&solo()?'You win':w.name+' wins',`Game over \u00b7 ${multi?`${w.lp} points on the night`:isMe(w)?'you win the night':'wins the night'}`,w.ms)}<div class="bb">${fullNudge}${multi?st.replace('League standings',`Final standings \u00b7 ${nmN} machines`):''}<div class="rsub">${multi?'Last machine':'Final scores'} \u00b7 ${esc(mach().name)}</div>${rows}${hsInviteHtml(true)}${top5Html(mach(),multi?2:3)}${ratingHtml()}${addFriendsHtml()}${againNote()}${resSlim(true)}</div><div class="rfoot"><div class="btns">${NET.pok&&NET.spec?'':`<button data-a="again">${NET.srv&&NET.lobOwner&&NET.lobOwner!==NET.myId&&(!NET.soloGame||NET.pok)?(ui.againAsked?'Asked the host\u2026':'Ask for a rematch'):NET.pok?'Next game':'Play again'}</button>`}${pwCan()?(soloBack()?'<button class="alt" data-a="soloback">Resume your solo night</button>':'<button class="alt" data-a="psolo">Play solo while you wait</button>'):''}<button class="alt" data-a="home">${NET.pok?'Leave':'Main menu'}</button></div></div>`}}
 const m=ui.modal;if(!m)return null;
 if(m==='intro')return introHtml();
 // v0.72 (Sam, Jan 1): asked once at Start, the three ways to learn (tonightStart in menus/start.js)
 if(m==='tutask'){const o=(a,t,d)=>`<button class="tk" data-a="${a}"><b>${t}</b><span>${d}</span></button>`;
  return{k:'tutask',h:`<div class="bh">New to League Night?</div><div class="bb tutask"><p>How would you like to learn?</p>${o('tutcoach','Coached first game','3 short balls on Boardwalk against Rookie. A coach walks you through each step.')}${o('tuttips','Quick tips as I play','Play the machine you picked. Short tips pop up as things happen.')}${o('tutplay','Just play','Small arrows point at what to tap in your first game.')}</div>`}}
 if(m==='bank'){const p=viewer();const o=objById(ui.bankId);if(!o||!myTurnNow()){ui.modal=null;return null}const ch=ui.bankPref==='choose';const {a,lost}=afterShot(p,o,ch?'bank':undefined);if(!a.ok||!a.bank){ui.modal=null;return null}
  const sets=bankChoices(p,o,ch?'bank':undefined),three=t=>[0,1,2].map(()=>cardHtml(t,'','tabindex="-1" disabled')).join('');
  const setOpt=(x,i)=>`<div class="bkopt${i===0&&sets.length>1?' best':''}" role="button" tabindex="0" data-a="bankgo" data-bt="${x.t}"><span class="bkrow">${three(x.t)}</span><b>${sets.length>1?'3 '+esc(SH[x.t].n):'Bank shot'}</b><small>${i===0&&sets.length>1?'<i class="bkbest">Keeps your better cards</i> ':''}${ch&&sets.length<2?'trades 3 '+esc(SH[x.t].n)+', keeps your Nudge':x.lost.length?`${x.lost.length} other objective${x.lost.length>1?'s':''} won\u2019t be ready after`:'everything else stays ready'}${x.a.cost?` \u00b7 \u2212${PK(x.a.cost*(S.mult||1))} bonus`:''}</small></div>`;
  if(ch){const n=allocWith(p,o,null);const t=a.bank[0];return{k:'bankc',h:`<div class="bh">Nudge or Bank shot?</div><div class="bb"><p>You can shoot <b>${esc(o.n)}</b> (${PK(curVal(p,o))}) ${sets.length+1} ways. Pick which cards to use:</p>
   <div class="bkchoice${sets.length>1?' n3':''}"><div class="bkopt" role="button" tabindex="0" data-a="nudgego"><span class="bkrow">${cardHtml('NU','wild','tabindex="-1" disabled')}</span><b>Use a Nudge</b><small>plays ${n.pick.length} card${n.pick.length===1?'':'s'}, keeps ${sets.length>1?'every set of 3':'your 3 '+esc(SH[t].n)}</small></div>
   ${sets.map(setOpt).join('')}</div>
   <div class="btns"><button class="alt" data-a="close">Cancel</button></div></div>`}}
  if(sets.length>1)return{k:'bankc',h:`<div class="bh">Which bank shot?</div><div class="bb"><p>To shoot <b>${esc(o.n)}</b> (${PK(curVal(p,o))}) you can trade any of these sets of 3 cards as one wild shot. Pick one:</p>
   <div class="bkchoice${sets.length>2?' n3':''}">${sets.map(setOpt).join('')}</div>
   <div class="btns"><button class="alt" data-a="close">Cancel</button></div></div>`};
  const t=a.bank[0],rest=a.pick.filter(x=>!(a.bank&&x.c===t)||false);const fromL=a.pick.filter(x=>x.z==='l').length;
  return{k:'bank',h:`<div class="bh">Use a Bank shot?</div><div class="bb"><p>To shoot <b>${esc(o.n)}</b> (${PK(o.p)}), you'd trade <b>3 ${esc(SH[t].n)}</b> as one wild shot.</p>
  <div class="bkrow">${[0,1,2].map(()=>cardHtml(t,'','tabindex="-1" disabled')).join('')}<span class="bkeq">=</span>${cardHtml('NU','wild','tabindex="-1" disabled')}</div>
  <p class="bkuse">This plays <b>${a.pick.length} cards</b>${fromL?`, including ${fromL} from your inlane (\u2212${PK(a.cost)} bonus)`:''}.</p>
  ${lost.length?`<p class="bkwarn">\u26a0 Afterwards you <b>won't</b> have the cards for: ${lost.map(q=>`<b>${esc(q.n)}</b>`).join(', ')}.</p>`:''}
  <div class="btns"><button class="alt" data-a="close">Cancel</button><button data-a="bankgo">Bank it!</button></div></div>`}}
 if(m==='endconfirm'){const p=viewer();const rs=myTurnNow()?readyObjs(p):[];
  if(!rs.length){if(ui.ecAfter&&myTurnNow())return{k:m,h:`<div class="bh">All shot!</div><div class="bb"><p>Nothing else you can shoot this ball.</p><div class="btns"><button data-a="ecclose">Back to my ball</button><button class="alt" data-a="ecend">End ball</button></div></div>`};ui.modal=null;return null}
  return{k:m,h:`<div class="bh">Still points on the table!</div><div class="bb"><p>You can still shoot ${rs.length===1?'this objective':'these objectives'}:</p>
  <div class="ecl">${rs.map(o=>{const a=alloc(p,o);return `<button class="ecrow" data-a="ecshoot" data-id="${o.id}"><span><b>${esc(o.n)}</b>${a.cost?`<small>uses inlane cards worth ${PK(a.cost)} bonus</small>`:''}</span>${ptsHtml(o)}</button>`}).join('')}</div>
  <div class="btns"><button data-a="ecclose">Back to my ball</button><button class="alt" data-a="ecend">End ball anyway</button></div></div>`}}
 const close='<button data-a="close">Close</button>';
 if(m==='feedback'){const f=ui.fb||(ui.fb={rating:0,cat:'',text:''});const faces=['\u{1F616}','\u{1F615}','\u{1F610}','\u{1F642}','\u{1F60D}'];
  return{k:'fb',h:`<div class="bh">Send feedback ${close}</div><div class="bb fbb"><p class="fbq">How\u2019s League Night so far?</p>
   <div class="fbfaces">${faces.map((e,i)=>`<button class="${f.rating===i+1?'on':''}" data-a="fbrate" data-v="${i+1}" aria-label="${i+1} of 5">${e}</button>`).join('')}</div>
   <div class="fbcats">${[['bug','\u{1F41E} Bug'],['idea','\u{1F4A1} Idea'],['confusing','\u{1F914} Confusing'],['love','\u2764\uFE0F Love it']].map(([k,l])=>`<button class="${f.cat===k?'on':''}" data-a="fbcat" data-v="${k}">${l}</button>`).join('')}</div>
   <textarea id="fbtext" maxlength="1000" rows="4" placeholder="What happened? What would make it better?">${esc(f.text)}</textarea>
   <p class="lbnote">Your version, device and what you were playing are included automatically.</p>
   <div class="btns"><button class="alt" data-a="close">Cancel</button><button data-a="fbsend" ${f.rating||f.text.trim()?'':'disabled'}>Send</button></div></div>`}}
 // LN-239: the menu opens inside the machine's backglass
 if(m==='menu'){const mc=mach(),t=themeOf(mc.name),me=viewer(),L=mc.obj.filter(o=>!o.jp&&!o.rep),nD=me?L.filter(o=>me.done[o.id]).length:0,ic=(d,z)=>`<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  return{k:m,cls:'bgm',h:`<span class="bgm-pic" aria-hidden="true">${themeArt(mc.name)}</span><div class="bgm-w bb"><h2 style="font-family:${nameFont(mc.name)}${mc.name.length>12?';font-size:34px':''}">${esc(mc.name)}</h2><p>${S.ballsN===1?'One ball':me?`Ball ${Math.min((me.taken||0)+1,9)} of ${S.ballsN||3}`:''}${me&&!NET.spec?`, ${nD} of ${L.length} objectives done`:''}</p><button class="lit" data-a="close">Back to the game</button><button data-a="map">${ic('<path d="M3 6l6-2.500 6 2.500 6-2.500v14.500l-6 2.500-6-2.500-6 2.500zM9 3.500V18M15 6v14.500"/>',22)}Machine map</button><div class="r3"><button data-a="rules">${ic('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',21)}How to play</button><button data-a="settings">${ic('<circle cx="12" cy="12" r="3.500"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>',21)}Settings</button><button data-a="fbopen">${ic('<path d="M4 5h16v11H11l-5 4v-4H4z"/>',21)}Feedback</button></div><div class="r2"><button data-a="home">Main menu<small>your game is saved</small></button>${NET.spec?'':'<button class="lv" data-a="abandon">Leave game</button>'}</div>${leaveNote()}</div>`}}
 if(m==='inapp'){const ios=isIOS();return{k:m,h:`<div class="bh">Open in ${ios?'Safari':'your browser'} ${close}</div><div class="bb"><p>Google doesn\u2019t allow sign-in inside apps like Messenger, Facebook or Instagram.</p><p>Copy this link, open ${ios?'Safari':'Chrome'} and paste it, then tap Sign in there:</p>
  <div class="inapl">${esc(location.origin+location.pathname)}</div><div class="btns"><button data-a="inappcopy">Copy link</button><button class="alt" data-a="close">Not now</button></div><p class="lbnote">${ios?'Or tap \u2022\u2022\u2022 (or the compass) and choose Open in Safari.':'Or tap \u22ee and choose Open in browser.'} Your guest scores on this phone stay here.</p></div>`}}
 if(m==='signinhelp'){const pwa=isStandalone(),ios=isIOS();return{k:m,h:`<div class="bh">Not signed in yet ${close}</div><div class="bb"><p>Google sign-in finished, but this ${pwa?'home screen app':'browser'} didn\u2019t get the sign-in.</p>
  ${pwa?`<p>${ios?'On iPhone, an app added to the home screen keeps its own sign-in, separate from Safari, and Google can\u2019t always hand it back.':'Apps added to the home screen sometimes finish Google sign-in in a separate browser window.'} Try once more below. If it still says signed out, open <b>flippergames.ca/league-night</b> in ${ios?'Safari':'your browser'} and sign in there: your scores and daily try go to your account from that page.</p>`
   :'<p>This usually means the browser blocked the sign-in cookie (private browsing, or a link opened inside another app like Messenger or Instagram). Try once more, or open <b>flippergames.ca/league-night</b> in Safari or Chrome.</p>'}
  ${signInBtn('Try signing in again')}<div class="btns"><button class="alt" data-a="close">Not now</button></div></div>`}}
 if(m==='map')return{k:m,h:`<div class="bh">Machine map ${close}</div><div class="bb">${mapHtml(me)}</div>`};
 if(m==='rules')return{k:m,h:`<div class="bh">How to play ${close}</div><div class="bb">${QUICK}<details><summary>Full rules</summary>${RULES}</details><div class="btns"><button data-a="tutor">Replay the guided first ball next game</button></div></div>`};
 if(m==='mboard')return boardHtml();
 if(m==='settings'){const tg=(k,l,d)=>`<div class="setrow"><span>${l}<small>${d}</small></span><button class="tog${SET[k]?' on':''}" data-t="${k}">${SET[k]?'On':'Off'}</button></div>`;
  return{k:m,h:`<div class="bh">Settings ${close}</div><div class="bb"><div class="setrow"><span>Look<small>For the menus. Machines keep their own colours</small></span></div><div class="seg" style="margin-bottom:6px">${[['light','Light'],['dark','Dark'],['phone','Match phone']].map(([v,l])=>`<button class="tog${(SET.mode||'dark')===v?' on':''}" data-mode-pick="${v}" aria-pressed="${(SET.mode||'dark')===v}">${l}</button>`).join('')}</div><div class="setrow"><span>Bot speed<small>How fast bots play their balls</small></span></div><div class="seg" style="margin-bottom:6px">${['normal','fast','instant'].map(v=>`<button class="tog${SET.speed===v?' on':''}" data-sp="${v}">${v[0].toUpperCase()+v.slice(1)}</button>`).join('')}</div>${tg('sound','Sound','Little arcade blips and chimes')}${tg('reelScroll','EM reel scroll sound','Try it: a crisp chick-chick as each score reel advances, instead of the heavier thunk')}${tg('bigUI','Bigger on large screens','Scales the game up on tablets and computers (never so much that objectives scroll)')}${tg('vib','Vibration','Buzz on tilts and big moments, where your phone allows')}${tg('calm','Calm playfields','A plain colour instead of the picture on the floor')}${TOUR_ON?tg('bigCubes','Bigger shot cubes (trial)','Bigger, solid cubes on objectives. Sam is choosing'):''}${tg('letters','Shot letters','Adds LO, RR and so on to objective slots, handy for colour-blind players')}${tg('emCircles','Round shot circles','Try round shot circles with the new drawings on objectives, instead of the simple shot cubes')}${tg('anyTime','Score objectives any time','Tap a ready objective even while flipping. A tilt only costs your bonus. Off: you must Stop flipping first (new games)')}${tg('modeBonus','Modes pay part as bonus','Modes put about 40% of their value into your ball bonus, which a tilt can lose (new games)')}${tg('keepBonus','Used inlane cards keep bonus','Inlane cards you play into objectives still count toward your ball bonus (new games)')}${frSetHtml()}${pushSetHtml()}${ACCT.signedIn?`<div class="setrow"><span>Account<small>Signed in with Google as ${esc(ACCT.user.name)}. We store your Google account id and this name, nothing else. <a href="/privacy" target="_blank" rel="noopener">Privacy</a></small></span><button class="tog" data-a="acctdelete">Delete</button></div>`:''}</div>`}}
 if(m==='daily')return{k:m,h:`<div class="bh">Challenges ${close}</div><div class="bb"><div class="chtabs"><button class="${ui.chTab!=='week'?'on':''}" data-a="chtab" data-v="day">Daily</button><button class="${ui.chTab==='week'?'on':''}" data-a="chtab" data-v="week">Weekly</button></div>${ui.chTab==='week'?weeklyModal():ui.dayView?pastDayModal():dailyModal()}</div>`};
 if(m==='friends')return{k:m,h:`<div class="bh">Friends ${close}</div><div class="bb">${friendsModal()}</div>`};
 {const tm=trophyModal(m);if(tm)return tm} // trophies
 {const om=odModal(m);if(om)return om} // Open Doors
 if(m==='profile')return{k:m+(ui.prof&&ui.prof.id),h:`<div class="bh">${esc(ui.prof&&ui.prof.name||'Player')} ${close}</div><div class="bb">${profileModal()}</div>`};
 if(m==='leagues')return{k:m,h:`<div class="bh">Leagues ${close}</div><div class="bb">${leaguesModal()}</div>`};
 if(m==='league')return{k:m+ui.lgSlug,h:`<div class="bh">${esc(ui.lg&&ui.lg.info?ui.lg.info.name:'League')} ${close}</div><div class="bb">${leagueModal()}</div>`};
 if(m==='leaders'){const lb=ui.lb;const ws=lb&&lb.since?new Date(lb.since).toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
  const tabs=lb&&lb.friends?`<div class="seg lbtabs"><button class="${ui.lbTab!=='f'?'on':''}" data-a="lbtab" data-v="e">Everyone</button><button class="${ui.lbTab==='f'?'on':''}" data-a="lbtab" data-v="f">Friends</button></div>`:'';
  if(lb&&lb.friends&&ui.lbTab==='f'){const by={};lb.friends.forEach(r=>{(by[r.machine]=by[r.machine]||[]).push(r)});
   return{k:m+'f',h:`<div class="bh">Leaderboard ${close}</div><div class="bb">${tabs}<p class="lbnote">You and your friends this week, solo games included.</p>${Object.keys(by).length?Object.keys(by).sort().map(mm=>`<h3 class="lbh">${esc(mm)}</h3><ol class="lb">${by[mm].map(r=>`<li${r.me?' class="me"':''}><span>${esc(r.name)}${r.ranked?'':' <small>solo</small>'}</span><b>${PF(r.score)}</b></li>`).join('')}</ol>`).join(''):'<p class="lbe">No scores from you or your friends yet this week.</p>'}</div>`}}
  const body=!lb?'<p>Loading\u2026</p>':lb.err?'<p>Couldn\u2019t load the leaderboard. Check your connection.</p>':`${tabs}<p class="lbnote">Week of ${ws} \u00b7 resets Monday. High scores count games against bots too; league points are online games with 2+ people. Sign in to appear.</p>${M.map(mm=>{const rows=(lb.byMachine||{})[mm.name]||[];return `<h3 class="lbh">${esc(mm.name)}</h3>${rows.length?`<ol class="lb">${rows.map(r=>`<li><span>${esc(r.name)}</span><b>${PF(r.score)}</b></li>`).join('')}</ol>`:'<p class="lbe">No scores yet this week.</p>'}`}).join('')}<h3 class="lbh">League points this week</h3>${(lb.lp||[]).length?`<ol class="lb">${lb.lp.map(r=>`<li><span>${esc(r.name)} <small>${r.nights} night${r.nights===1?'':'s'}, ${r.wins} win${r.wins===1?'':'s'}</small></span><b>${+(+r.lp).toFixed(1)} ${PTS}</b></li>`).join('')}</ol>`:'<p class="lbe">No finished nights yet this week.</p>'}${ACCT.signedIn?'':'<p class="lbnote">Sign in to get on the board.</p>'+signInBtn()}`;
  return{k:m,h:`<div class="bh">Leaderboard ${close}</div><div class="bb">${body}</div>`}}
 if(m==='collection'){const st=ui.ms;const card=c=>{const got=MYCOL[c.k];return `<div class="colc${got?' got':''}${c.m?' wz':''}" title="${esc(c.d)}"><i>${got?(c.m?'\u2726':'\u2605'):'?'}</i><b>${got?esc(c.n):'Locked'}</b><small>${esc(c.d)}</small></div>`};
  const stats=!ACCT.signedIn?'<p class="lbnote">Sign in to keep your collection and stats on every phone. Cards you earn now are saved on this phone.</p>'+signInBtn():!st?'<p>Loading your stats\u2026</p>':`<div class="mystats"><div><b>${(st.nights&&st.nights.n)||0}</b><small>nights</small></div><div><b>${(st.nights&&st.nights.wins)||0}</b><small>wins</small></div><div><b>${+((st.nights&&st.nights.lp)||0).toFixed(1)}</b><small>league pts</small></div></div>${(st.machines||[]).length?`<table class="mst"><tr><th>Machine</th><th>Played</th><th>Best</th></tr>${st.machines.map(r=>`<tr><td>${esc(r.machine)}</td><td>${r.n}</td><td>${PF(r.best)}</td></tr>`).join('')}</table>`:''}`;
  return{k:m,h:`<div class="bh">Collection ${close}</div><div class="bb">${trophyEntryHtml()}${stats}<p class="lbnote">${Object.keys(MYCOL).filter(k=>colVis().some(c=>c.k===k)).length} of ${colVis().length} collected</p><div class="colg">${colVis().map(card).join('')}</div></div>`}}
 if(m==='changes')return{k:m,h:`<div class="bh">What\u2019s new ${close}</div><div class="bb"><p class="betan">League Night is in <b>beta</b>. It changes often while it\u2019s being built, so expect rough edges and rules that move around. Saved games may not carry over between versions.</p>${changesHtml()}</div>`};
 if(m==='stats')return{k:m,h:`<div class="bh">Your stats ${close}</div><div class="bb"><table class="stats"><tr><td>Nights played vs bots</td><td>${STATS.nights}</td></tr><tr><td>Nights won</td><td>${STATS.wins}</td></tr><tr><td>Best machine score</td><td>${STATS.best}</td></tr><tr><td>Multiballs started</td><td>${STATS.multiballs}</td></tr><tr><td>Wizard Modes</td><td>${STATS.wizards}</td></tr><tr><td>Specials collected</td><td>${STATS.specials||0}</td></tr></table><p style="color:var(--brown)">Stats are kept on this device only.</p></div>`};
 if(m&&m.startsWith('board:')){const q=S.players[+m.slice(6)];const st=id=>{const o=objById(id);return q.done[id]?'\u2713':avail(q,o)?'open':'locked'};
  return{k:m,h:`<div class="bh">${esc(q.name)} ${close}</div><div class="bb"><table><tr><td>Machine points</td><td>${PF(q.ms)}</td></tr><tr><td>League points</td><td>${q.lp}</td></tr><tr><td>Cards in hand</td><td>${q.hand.length}</td></tr><tr><td>Balls left</td><td>${q.ballsLeft}</td></tr><tr><td>Multiball</td><td>${q.mbLeft>0?'Live!':q.done.mb?'Done':st('l1')==='\u2713'?(q.done.l2?'Ready to start':'1 lock'):'Not started'}</td></tr>${['m1','m2',...(objById('x3')?['x3']:[]),'el','eb','wz'].map(id=>`<tr><td>${esc(objById(id).n)}</td><td>${st(id)}</td></tr>`).join('')}</table></div>`}}
 return null}
// Nothing opens over the opening animation (Sam, Dec 24: a sign-in pop-up sat on top of it, and taps on it started the
// opening underneath). A modal asked for while it plays waits until the menu is in.
function openingOn(){const B=document.body;return !!B&&(B.classList.contains('c-intro')||B.classList.contains('c-in'))&&!$('home').hidden}
function afterOpening(fn){if(!openingOn())return fn();document.addEventListener('em-intro-done',()=>fn(),{once:true})}
// LN-154: the first game's results. No high scores or ratings yet: just the scores and one next step.
// With City Tour open to them, the tour is the next step; otherwise a full night.
function tutOverCard(w,rows){const won=!w.bot,tour=tourOk(),main=tour?['tuttour','Start the City Tour']:['fullnight','Play a full night'],alt=tour?['fullnight','Play a full night']:['home','Back to the menu'];
 return{k:'over',fr:1,h:`${heroHtml(won?'Nice first game!':'Good game!',`Your first game${won?' \u00b7 you win':''}`,w.ms)}<div class="bb"><div class="rsub">Final scores \u00b7 ${esc(mach().name)}</div>${rows}<div class="tqual">${won?'You beat Rookie. ':''}</div><ul class="tlearn">${['Flip cards: every card adds bonus','Match the shots: hand and inlane count together','Watch the warnings: end ball to bank, or push your luck','Refill your hand: the Market lets you aim','Death Save: once per machine'].map(t=>`<li>${t}</li>`).join('')}</ul></div><div class="rfoot"><div class="btns"><button data-a="${main[0]}">${main[1]}</button><button class="alt" data-a="${alt[0]}">${alt[1]}</button></div></div>`}}
function showModal(){queueMicrotask(histSync);
 if(ui.modal&&openingOn()){if(!ui.modalWait){ui.modalWait=1;afterOpening(()=>{ui.modalWait=0;showModal()})}return}
 const mm=$('modal'),b=$('mbox');const r=modalHtml();
 if(!r){mm.classList.remove('open');lastKey='';peekSync(null);return}
 const isRes=/^(between|over|tour)/.test(r.k);
 if(isRes&&!mm.classList.contains('open')&&ui.resHold>Date.now()){clearTimeout(ui.resHoldT);ui.resHoldT=setTimeout(showModal,ui.resHold-Date.now()+30);return}
 if(isRes){const rc=$('recapc');if(rc)rc.hidden=true;document.querySelectorAll('.bcnt').forEach(e=>e.remove())}
 const fr=!!r.fr;b.classList.toggle('mk',fr);b.classList.toggle('cpt',fr);mm.classList.toggle('mkm',fr);
 if(b._h!==r.h){const ob=b.querySelector('.bb'),keep=r.k===lastKey&&ob?ob.scrollTop:0;b._h=r.h;b.innerHTML=r.h;const nb=b.querySelector('.bb');if(keep&&nb)nb.scrollTop=keep}
 b.classList.toggle('bgm',r.cls==='bgm');b.classList.add('res');mm.classList.toggle('sheet',['lz','bank','endconfirm','tutask'].includes(r.k));mm.classList.add('open');if(r.k!==lastKey){mm.scrollTop=0;const nb=b.querySelector('.bb');if(nb)nb.scrollTop=0;lastKey=r.k}
 peekSync(r)} // LN-122: the results sheet's slide-down handle

export {afterOpening,showModal};
