import './machines.js'; // load order: runs after the file before it in the old app.js
import {NAMES,S,botStep,cur,setS} from '../../engine/game.ts';
import {$,NET,PCOL,buzz,esc,schedule,snd,store,timer,ui} from '../state.js';
import {newGame,toast} from '../table/notices.js';
import {cCoinbar,cLobKeys,cOneHtml,cSeatSheet,cSeg,cSlots,mLocked,tnEntry,tnGet} from './tonight.js';
import {showHome} from './start.js';
import {render} from '../table/render.js';
import {SRV_URL,netConnect} from '../net/transport.js';
import {netLeave} from '../net/play.js';
import {ACCT,SITE,track} from '../account.js';
import {SOC,joinTable,startServerSolo} from '../social/community.js';
import {homeKeep} from '../social/friends.js';
import {hbGame} from '../presence.js';
// ---- the ready-up lobby (server tables made from Tonight)
function cLobbyHtml(){const lob=NET.lobby||[],me=lob.find(p=>p.id===NET.myId),host=NET.lobOwner===NET.myId,keys=cLobKeys(),nm=keys.length;
 const humans=lob.length,maxB=4-humans;if(ui.netBots>maxB)ui.netBots=Math.max(0,maxB);
 const iReady=!!(me&&me.rd),out=lob.filter(p=>!p.rd),allIn=humans>0&&!out.length,enough=humans+(host?ui.netBots:NET.lobBots)>=2;
 const waitName=out.length?out.map(p=>p.id===NET.myId?'you':esc(p.nm)).join(', '):'';
 const nudged=NET.nudge===NET.myId&&!iReady,chgS=NET.chgUntil?Math.ceil((NET.chgUntil-Date.now())/1000):0,chg=chgS>0&&iReady;
 let ribbon='';
 if(!iReady)ribbon=`<div class="c-ribbon${nudged?' shake':''}">${nudged?'THEY\u2019RE WAITING ON YOU':out.length===1?'WAITING FOR YOU':'INSERT A COIN'}<small>${nudged||out.length===1?'Everyone else is in. ':''}Insert a coin when you\u2019re ready to play.</small></div>`;
 else if(chg)ribbon=`<div class="c-ribbon shake">LINEUP CHANGED \u00b7 ${chgS}<small>${host?'Giving everyone a moment to take their coin back.':'Check the machines. Press coin return now if you\u2019d rather not play.'}</small></div>`;
 else if(host)ribbon=allIn&&enough?'<div class="c-ribbon ok">EVERYONE\u2019S IN<small>Press start when you\u2019re ready.</small></div>':`<div class="c-ribbon calm">YOU\u2019RE IN<small>${!enough?'Waiting for friends to join, or add a bot.':'Waiting on '+waitName+'.'}</small></div>`;
 else ribbon=`<div class="c-ribbon ok">YOU\u2019RE IN<small>${allIn?'Waiting for '+esc(NET.hostName||'the host')+' to press start.':'Waiting on '+waitName+'.'}</small></div>`;
 let cb;
 if(!iReady)cb=cCoinbar({label:'INSERT COIN',h:'crdy',pulse:true,sub:host?'you coin in too':'one tap and you\u2019re in'});
 else if(chg)cb=host?cCoinbar({credits:1,label:'WAITING\u2026',h:'cnoop',quiet:true,dis:true,sub:'start in '+chgS+' s'}):cCoinbar({credits:1,label:'COIN RETURN',h:'cunrdy',pulse:true,sub:'not for you? back out'});
 else if(host)cb=allIn&&enough?cCoinbar({credits:1,label:'PRESS START',h:'netstart',start:true,pulse:true,sub:`${humans+ui.netBots} players`}):cCoinbar({credits:1,label:'WAITING\u2026',h:'cnoop',quiet:true,dis:true,sub:!enough?'need 2 players':'Waiting on '+waitName});
 else cb=cCoinbar({credits:1,label:'COIN RETURN',h:'cunrdy',quiet:true,sub:'tap to take your coin back'});
 // LN-209: one waiting screen for every game, in the Tonight look: machines and the coin together, then the seats
 const nb=host?ui.netBots:NET.lobBots,hn=esc(NET.hostName||'the host');
 const tiles=lob.map((p,i)=>`<div class="c-seat${p.rd?' coinin':''}"><b><span class="c-pdot" style="background:${PCOL[i]}"></span>${esc(p.nm)}</b><small>${[p.id===NET.lobOwner?'host':'',p.id===NET.myId?'you':'',p.off?'reconnecting':''].filter(Boolean).join(' \u00b7 ')}</small>${p.rd?'<span class="c-cstat rdy"><i></i>READY</span>':p.id===NET.myId?'<span class="c-cstat you"><i></i>INSERT COIN</span>':'<span class="c-cstat wait"><i></i>NO COIN YET</span>'}</div>`)
  .concat(Array.from({length:nb},(_,i)=>`<div class="c-seat coinin"><b><span class="c-pdot" style="background:${PCOL[humans+i]}"></span>${esc(NAMES[1+i])}</b><small>bot</small><span class="c-cstat rdy"><i></i>READY</span></div>`));
 while(tiles.length<4)tiles.push(`<div class="c-seat open"><b>Open</b><small>${host?'share the code or add a bot':'waiting for a friend'}</small></div>`);
 return `<div class="c-scr rays"><div class="c-top"><button class="c-back" data-h="netback">\u2039 ${host?(NET.slow?'Menu':'Close table'):'Leave'}</button><span class="c-kick">${NET.slow?'TAKE YOUR TIME \u00b7 '+NET.slow.hrs+'H':'LIVE'}${nb?' \u00b7 CASUAL':humans>=2?' \u00b7 RANKED':''}</span></div>
  <h1 class="c-ttl">${host?'Your table':hn+'\u2019s table'}</h1>
  ${ribbon}
  <div class="c-panel c-quick"><div class="c-ph"><b>MACHINES</b><small>${host?'you pick \u00b7 tap to change':'picked by '+hn}</small></div>${host?cSeg([[1,'1'],[3,'3'],[5,'5']],nm,'data-clnm'):''}${cSlots(keys,nm,{ro:!host})}${cb}</div>
  <div class="c-panel"><div class="c-ph"><b>SEATS</b><small>${humans+nb} of 4</small></div><div class="c-seats">${tiles.join('')}</div>
   ${host?`<div class="c-row"><span class="c-lbl">bots</span>${cSeg([0,1,2,3].map(n=>[n,String(n),n>maxB]),ui.netBots,'data-nb')}</div><p class="c-note">${ui.netBots?'Bots make this game casual (not ranked).':'Ranked with 2+ people and no bots.'} Changing machines or bots gives everyone a moment to take their coin back.</p>`:''}</div>
  <div class="c-panel"><div class="c-ph"><b>TABLE CODE</b><span class="c-code">${esc(NET.code)}</span></div><div class="c-row2"><button class="c-btn cream" data-h="netshare">Share a code</button>${SITE&&ACCT.signedIn&&SOC.friends.length?'<button class="c-btn cream" data-h="invitef">Invite friends</button>':''}</div></div>
  ${NET.status?`<p class="c-onteal">${esc(NET.status)}</p>`:''}${host&&NET.slow?'<p class="c-onteal"><button class="em-lnk light" data-h="lobclose">Close this lobby</button> (Menu keeps it open)</p>':''}</div>`}
// LN-204: the party between games. Everyone from the last game is here with their coin in; the host presses start and the same machines play again.
// Anyone can coin out to sit a game out (they watch it), and a watcher can coin in to take a free seat.
function cPartyHtml(){const lob=NET.lobby||[],me=lob.find(p=>p.id===NET.myId),host=!!me&&NET.lobOwner===NET.myId,keys=cLobKeys(),nm=keys.length||1;
 const seats=lob.filter(p=>p.rd).length,bots=Math.max(0,Math.min(NET.lobBots||0,4-seats)),full=seats>=4,iIn=!!(me&&me.rd),watcher=!me;
 const goS=NET.goUntil?Math.ceil((NET.goUntil-Date.now())/1000):0,going=goS>0,enough=seats+bots>=2,hn=esc(NET.hostName||'The host'),first=!(NET.pty&&NET.pty.n);
 const wl=NET.wl||[],here=lob.filter(p=>!p.off).length+wl.length,inv=host?(ui.ptyInv||[]).filter(x=>!lob.some(p=>p.id==='u'+x.id)):[];
 let ribbon;
 if(going)ribbon=`<div class="c-ribbon shake">${first?'GAME':'NEXT GAME'} STARTING \u00b7 ${goS}<small>${iIn?(host?'Everyone with a coin in plays.':'Press coin return now if you\u2019d rather sit this one out.'):full?'All four seats are taken, so you\u2019ll watch this one.':'Insert a coin now to play this one.'}</small></div>`;
 else if(!iIn&&full)ribbon=`<div class="c-ribbon calm">ALL FOUR SEATS ARE TAKEN<small>You\u2019ll watch the next game. A seat may open up after it.</small></div>`;
 else if(watcher)ribbon=`<div class="c-ribbon">TAKE A SEAT<small>Insert a coin to play the next game with everyone.</small></div>`;
 else if(!iIn)ribbon=first?`<div class="c-ribbon">PUT A COIN IN<small>Insert a coin to take your seat at ${hn}\u2019s table.</small></div>`:`<div class="c-ribbon">YOU\u2019RE SITTING OUT<small>Insert a coin to play the next game, or stay and watch it.</small></div>`;
 else if(host)ribbon=enough?`<div class="c-ribbon ok">${seats>1?'EVERYONE\u2019S HERE':'READY WHEN YOU ARE'}<small>${seats>1?'Everyone seated has a coin in.':'Friends who arrive later can sit in next game.'}</small></div>`:`<div class="c-ribbon calm">WAITING FOR FRIENDS<small>${inv.length?esc(inv[0].nm)+' is invited. Press start once they coin in.':'Fill a seat below to start.'}</small></div>`;
 else ribbon=`<div class="c-ribbon ok">YOU\u2019RE IN<small>Waiting for ${hn} to start${first?'':' the next game'}.</small></div>`;
 let cb;
 if(!iIn)cb=full?cCoinbar({label:'SEATS TAKEN',h:'cnoop',quiet:true,dis:true,sub:'you\u2019ll watch this one'}):cCoinbar({label:'INSERT COIN',h:watcher?'psit':'crdy',pulse:true,sub:watcher?'take a seat':first?'put a coin in to take your seat':'play the next game'});
 else if(host)cb=going?cCoinbar({credits:1,label:'STARTING\u2026',h:'cnoop',quiet:true,dis:true,sub:'in '+goS+' s'}):enough?cCoinbar({credits:1,label:'PRESS START',h:'netstart',start:true,pulse:true,sub:`everyone seated has a coin in \u00b7 ${seats+bots} players`}):cCoinbar({credits:1,label:'WAITING\u2026',h:'cnoop',quiet:true,dis:true,sub:'need 2 players'});
 else cb=cCoinbar({credits:1,label:'COIN RETURN',h:'cunrdy',pulse:going,quiet:!going,sub:'your coin stays in \u00b7 tap to sit out'});
 const nx={1:3,3:5}[nm],pv={5:3,3:1}[nm],locked=keys.filter(k=>k&&mLocked(k)).map(k=>tnEntry(k)).filter(Boolean);
 const mtxt=host?(first?'Tap a machine to change it.':'Same machines as last game. Tap one to change it.'):`${hn} picks the machines.${locked.length?` You can play ${locked.map(e=>esc(e.name)).join(' and ')} here even though ${locked.length>1?'they\u2019re':'it\u2019s'} still locked for you.`:''}`;
 const tiles=[];
 lob.forEach((p,i)=>tiles.push(`<div class="c-seat${p.rd?' coinin':''}"><b><span class="c-pdot" style="background:${PCOL[i]}"></span>${esc(p.nm)}</b><small>${[p.id===NET.lobOwner?'host':'',p.id===NET.myId?'you':'',p.off?'reconnecting':'',p.rd?'coin in':'no coin'].filter(Boolean).join(' \u00b7 ')}</small></div>`));
 for(let i=0;i<bots;i++)tiles.push(host?`<button class="c-seat coinin" data-cseat="pbot" aria-label="Take a bot out"><b><span class="c-pdot" style="background:${PCOL[lob.length+i]}"></span>${esc(NAMES[1+i])}</b><small>bot, tap to remove</small></button>`:`<div class="c-seat coinin"><b><span class="c-pdot" style="background:${PCOL[lob.length+i]}"></span>${esc(NAMES[1+i])}</b><small>bot</small></div>`);
 inv.slice(0,Math.max(0,4-tiles.length)).forEach(x=>tiles.push(`<div class="c-seat inv"><b>${esc(x.nm)}</b><small>invited</small></div>`));
 while(tiles.length<4)tiles.push(host?`<button class="c-seat open" data-cseat="open"><b>+ Add player</b></button>`:`<div class="c-seat open"><b>Open</b><small>${hn} fills it</small></div>`);
 return `<div class="c-scr rays"><div class="c-top"><button class="c-back" data-h="pleave">\u2039 Leave party</button><span class="c-kick">${host?'YOUR PARTY':hn.toUpperCase()+'\u2019S PARTY'} \u00b7 ${here} HERE${bots?' \u00b7 CASUAL':seats>=2?' \u00b7 RANKED':''}</span></div>
  <h1 class="c-ttl">${host?'Tonight':hn+'\u2019s table'}</h1>
  ${ribbon}
  <div class="c-panel c-quick">${host&&nm===1&&!going?cOneHtml(keys[0]?tnEntry(keys[0]):null,'data-h="pnm" data-v="3"','data-cslot="0"'):`<div class="c-ph"><b>${nm>1?nm+' MACHINES':'THE MACHINE'}</b>${host?'':`<small>${hn} is picking</small>`}</div>${cSlots(keys,nm,Object.assign(host?{}:{ro:true},{go:going?goS:0}))}${host?`<div class="l-two">${pv?`<button class="q-b" data-h="pnm" data-v="${pv}"><b>\u2212 Fewer machines</b></button>`:''}${nx?`<button class="q-b" data-h="pnm" data-v="${nx}"><b>+ More machines</b></button>`:''}</div>`:''}`}
   <p class="c-note">${mtxt}</p>${cb}</div>
  <div class="c-panel"><div class="c-ph"><b>SEATS</b><small>${seats+bots} of 4</small></div><div class="c-seats">${tiles.join('')}</div>
   ${host&&ui.seatOpen&&seats+bots<4?cSeatSheet({party:true,ps:0,inLob:lob.map(p=>p.id)}):''}
   ${host&&inv.length&&enough?`<p class="c-note">If you start first, ${inv.map(x=>esc(x.nm)).join(' and ')} can sit in next game.</p>`:''}
   ${wl.length?`<p class="c-note">Watching: ${wl.map(esc).join(', ')}</p>`:''}${(NET.ps||[]).length?`<p class="c-note">Playing solo: ${NET.ps.map(esc).join(', ')}</p>`:''}</div>
  ${pwCan()?`<p class="c-onteal">${soloBack()?'<button class="em-lnk light" data-h="soloback">Resume your solo night</button>':'<button class="em-lnk light" data-h="psolo">Play solo while you wait</button>'}</p>`:''}
  ${NET.status?`<p class="c-onteal">${esc(NET.status)}</p>`:''}</div>`}
// ---- LN-207: solo while you wait. A guest leaves Up next (or the end screen) to play a solo night against bots and stays in
// the party as "playing solo". A light second connection to the party room (this, not NET) hears when the next game starts,
// and the party bar offers Join or Skip this one. Join saves the solo night for Resume, on Tonight and the end screen.
const PW={ws:null,code:'',h:'',pr:null,skip:-1,t:0,tries:0,ping:0,goN:-1};
function pwCan(){return !!(SRV_URL&&ACCT.signedIn&&NET.srv&&NET.room&&NET.mode==='guest'&&!NET.spec&&NET.lobOwner&&NET.lobOwner!==NET.myId&&(NET.pok||NET.pty&&S.phase==='setup'))}
function pwGo(resume){if(!pwCan())return;const code=NET.code,h=NET.hostName||'A friend';const sk=NET.pty&&!NET.pok?NET.pty.n|0:-1;NET.room.cmd({t:'psolo'});store.set('ln_pwait',{code,h,ts:Date.now(),skip:sk});PW.skip=sk;PW.goN=sk;ui.modal=null;track('party_solo',{resume:resume?1:0});
 setTimeout(()=>{netLeave();setS({phase:'setup'});pwOpen();if(resume){soloResume(resume);return}const nb=Math.max(1,tnGet().bots|0);if(!startServerSolo(nb))newGame(['You'],nb)},250)}
function pwOpen(){const sv=store.get('ln_pwait',null);clearTimeout(PW.t);PW.t=0;
 if(!sv||!sv.code||Date.now()-sv.ts>6*3600e3||!SRV_URL){if(sv)store.set('ln_pwait',null);return}
 if(PW.ws&&PW.ws.readyState<=1&&PW.code===sv.code)return;if(PW.code!==sv.code){PW.skip=PW.goN=sv.skip??-1}PW.code=sv.code;PW.h=sv.h||'A friend';
 let ws;try{ws=PW.ws=new WebSocket(SRV_URL.replace(/^http/,'ws')+'/room/'+encodeURIComponent(sv.code))}catch(e){return}
 ws.onopen=()=>{if(PW.ws!==ws)return;PW.tries=0;ws.send(JSON.stringify({t:'pr',p:{ln:1,r:'g',spec:1,psolo:1,nm:NET.myName||(ACCT.user&&ACCT.user.name)||''}}));clearInterval(PW.ping);PW.ping=setInterval(()=>{try{ws.send('{"t":"ping"}')}catch(e){}},20000)};
 ws.onmessage=e=>{if(PW.ws!==ws)return;let m;try{m=JSON.parse(e.data)}catch(_){return}
  if(m.t==='err'||m.t==='closed'){pwEnd(true);return}
  if(m.t!=='host'||!m.p)return;const p=m.p;PW.pr=p;
  if(!p.pty&&!p.pok&&!p.pg&&!p.st){pwEnd(true);return} // the party is over
  if(p.pty&&PW.goN!==p.pty.n){PW.goN=p.pty.n;if(PW.skip!==p.pty.n&&!pwHere()){toast(`${PW.h}\u2019s party is starting a game.`);try{navigator.vibrate&&navigator.vibrate(150)}catch(_){}}}
  pwRender()};
 ws.onclose=ev=>{clearInterval(PW.ping);if(PW.ws!==ws)return;PW.ws=null;if(ev&&ev.code===4005){pwEnd(true);return}if(!store.get('ln_pwait',null))return;PW.t=setTimeout(pwOpen,Math.min(30000,1000*2**PW.tries++))}}
function pwEnd(said){const had=!!store.get('ln_pwait',null);store.set('ln_pwait',null);const w=PW.ws;PW.ws=null;PW.pr=null;clearTimeout(PW.t);PW.t=0;clearInterval(PW.ping);if(w){w.onclose=null;try{w.close(1000)}catch(e){}}if(said&&had)toast(`${PW.h}\u2019s party has ended.`);pwRender()}
const pwHere=()=>!!(NET.mode&&NET.code===PW.code);
function pwState(){const p=PW.pr;if(!p||pwHere())return null;if(p.pty)return PW.skip===p.pty.n?'skip':'go';return p.pok?'pick':'play'}
function pwRender(){let b=$('pwBar');const st=pwState();
 if(!b&&st){b=document.createElement('div');b.id='pwBar';b.className='pwbar';b.onclick=e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.pw==='join')pwJoin();else if(t.dataset.pw==='skip'){PW.skip=PW.pr&&PW.pr.pty?PW.pr.pty.n:-1;pwRender()}};document.body.appendChild(b)}
 if(!b)return;b.hidden=!st;if(!st)return;const h=esc(PW.h);
 b.classList.toggle('go',st==='go');
 b.innerHTML=st==='go'?`<span><b>${h}\u2019s party</b> is starting a game</span><button data-pw="join">Join</button><button class="alt" data-pw="skip">Skip this one</button>`:st==='skip'?`<span><b>${h}\u2019s party</b> \u00b7 you\u2019re sitting this one out</span><button class="alt" data-pw="join">Join</button>`:st==='pick'?`<span><b>${h}\u2019s party</b> \u00b7 picking the next game</span>`:`<span><b>${h}\u2019s party</b> \u00b7 playing a game</span>`}
function pwJoin(){const code=PW.code;if(!code)return;soloStash();pwEnd(false);if(NET.mode)netLeave(true);clearTimeout(timer);ui.modal=null;setS({phase:'setup'});NET.autoRdy=true;track('party_solo_join');joinTable(code)}
// the solo night they leave for the party: saved for Resume (a server table keeps going while they're away; a phone game is saved here)
function soloStash(){const g=hbGame();if(!g.m)return;
 if(NET.mode&&NET.soloSet&&NET.code)store.set('ln_soloback',{code:NET.code,m:g.m,ball:g.ball,mi:g.mi,nm:g.nm,ts:Date.now()});
 else if(!NET.mode&&(S.phase==='play'||S.phase==='between')){store.set('ln_save',S);store.set('ln_soloback',{local:1,m:g.m,ball:g.ball,mi:g.mi,nm:g.nm,ts:Date.now()})}}
function soloBack(){const r=store.get('ln_soloback',null);if(!r)return null;if(Date.now()-r.ts>6*3600e3||r.local&&!(store.get('ln_save',null)||{}).players){store.set('ln_soloback',null);return null}return r}
function soloBackCard(){const r=soloBack();if(!r)return '';return `<button class="c-card ink" data-h="soloback"><span><b>Resume your solo night</b><small>${esc(r.m)}${r.nm>1?` (${(r.mi|0)+1} of ${r.nm})`:''} \u00b7 ball ${r.ball||1}</small></span><span class="go">\u203a</span></button><button class="em-link" data-h="solobackx">Discard it</button>`}
function soloBackGo(){const r=soloBack();if(!r)return;if(pwCan()){pwGo(r);return}if(NET.mode)netLeave();soloResume(r)}
function soloResume(r){store.set('ln_soloback',null);
 if(r.local){const sv=store.get('ln_save',null);if(sv&&sv.players){setS(sv);S.passTo=S.passTo??null;$('home').hidden=true;render();if(S.phase==='play'&&cur().bot)schedule(botStep,600)}return}
 store.set('ln_guest',{code:r.code,ts:Date.now(),solo:true});NET.myName=NET.myName||(ACCT.user&&ACCT.user.name)||'You';NET.tutL=false;NET.tipsL=false;NET.tutSeenL={};NET.introShown=true;NET.code=r.code;netConnect(r.code,false,false,{solo:true})}
setInterval(()=>{if(!PW.ws&&!PW.t&&store.get('ln_pwait',null))pwOpen();else if(PW.pr)pwRender()},4000);
function cGoTick(){clearTimeout(ui.goT);if(!NET.goUntil)return;if(S.phase==='setup'&&ui.home==='lobby'&&!$('home').hidden)homeKeep(()=>showHome('lobby'));if(NET.goUntil-Date.now()>0)ui.goT=setTimeout(cGoTick,1000-((NET.goUntil-Date.now())%1000)+20)}
// the game started without this phone's coin: it watches the game from here
function partyUnseated(m){NET.spec=true;NET.sid=m.id||null;NET.watchNm=NET.hostName||'';NET.asking=false;NET.wAsk=false;toast('You\u2019re sitting this one out and watching. You can take a seat after it.')}
// the nudge: a buzz and a flashing tab title when the table has been waiting on you a while
function cChgTick(){clearTimeout(ui.chgT);if(!NET.chgUntil)return;const left=NET.chgUntil-Date.now();if(S.phase==='setup'&&ui.home==='lobby')showHome('lobby');if(left>0)ui.chgT=setTimeout(cChgTick,(left%1000||1000)+20);else{NET.chgUntil=0;if(S.phase==='setup'&&ui.home==='lobby')showHome('lobby')}}
function cNudgeWatch(){const me=(NET.lobby||[]).find(p=>p.id===NET.myId);const on=NET.rdy&&NET.nudge===NET.myId&&me&&!me.rd&&S.phase==='setup';
 if(on&&ui.cNudged!==NET.nudge+'|'+NET.popN){ui.cNudged=NET.nudge+'|'+NET.popN;buzz([200,100,200]);snd('warn');
  clearInterval(ui.cTitleT);const t0=document.title;let k=0;ui.cTitle0=t0;ui.cTitleT=setInterval(()=>{document.title=(k++%2)?t0:'\u{1FA99} Your coin!';if(k>40){clearInterval(ui.cTitleT);document.title=t0}},900)}
 if(!on&&ui.cTitleT){clearInterval(ui.cTitleT);ui.cTitleT=0;if(ui.cTitle0)document.title=ui.cTitle0}}
// every online table hears whether this page is showing (v0.57): ready-up nudges, and a bot never takes the turn of a phone that shows the game
document.addEventListener('visibilitychange',()=>{try{if(NET.srv&&NET.room)NET.room.cmd({t:'vis',h:document.visibilityState==='hidden'?1:0})}catch(e){}
 // back from another app: the table is drawn as it stands; what happened meanwhile (or was already seen) doesn't animate again
 if(document.visibilityState==='visible'&&NET.mode==='guest'&&S.phase==='play'){ui.quiet=1;S.fx=null;render()}});

export {cChgTick,cGoTick,cLobbyHtml,cNudgeWatch,cPartyHtml,partyUnseated,pwCan,pwGo,soloBack,soloBackCard,soloBackGo};
