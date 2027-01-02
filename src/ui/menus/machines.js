import './tonight.js'; // load order: runs after the file before it in the old app.js
import {CITIES} from '../../engine/tour.ts';
import {NAMES,S,isSpecial,mach,objById} from '../../engine/game.ts';
import {$,PF,PK,SET,esc,ui} from '../state.js';
import {APP_V} from '../version.js';
import {NEW_MACH,cDice,cSeg,cTop,coinIn,crN,mLocked,tnEntries,tnEntry,tnGet,tnList,tnSave,tourOk} from './tonight.js';
import {localStorage_has_cfg,showHome} from './start.js';
import {ACCT,SITE,acctHtml,devId} from '../account.js';
import {histAll} from '../results.js';
import {pushHtml} from '../social/community.js';
import {bName,cabSvg,freePlayList} from '../tour/barwall.js';
import {installHtml} from '../app.js';
// ===== v0.60 machine flyers (Sam's Quick Play "design 2"): one card for the Quick Play deck, the Machines pop-up and Tonight
const ERA_TAG={em:'EM',ss:'Solid state',dmd:'Dot matrix',modern:'Modern'};
const ordN=n=>n+((n%100>=11&&n%100<=13)?'th':(['th','st','nd','rd'][n%10]||'th'));
function mFeats(e){const feats=[];const ob=e.def.obj||[];if(ob.some(o=>o.mb))feats.push('Multiball');if(ob.some(o=>o.video))feats.push('Video mode');if(ob.some(o=>o.sj))feats.push('Super jackpot');if(ob.some(o=>o.hurry||o.hup))feats.push('Hurry-up');if(ob.some(o=>o.fz))feats.push('Frenzy');if(ob.some(o=>o.fog))feats.push('Fog');if(ob.some(o=>o.lap))feats.push('Laps');if(e.era==='em')feats.push('Special');return feats}
// grand champion, your best, your all-time rank and how often you've played: the boards fetched for the screen plus this phone's history
function mStats(e){const mn=bName(e.def),b=(ui.mbC||{})[mn]||{},c=(ui.qHs||{})[mn],j=c&&c.j,mi=j&&j.mine,loc=histAll()[mn]||[];
 return{mn,gc:b.gc||null,best:Math.max(loc.reduce((m,x)=>Math.max(m,x.s||0),0),b.best||0,mi?mi.best||0:0),rank:(j&&j.rank)||b.rank||0,played:Math.max(loc.length,b.n||0,mi?mi.n||0:0)}}
const mLockWhy=e=>{const c=e&&e.city?CITIES.find(x=>x.key===e.city):null;return c?`Win ${c.name} on the City Tour to put it on your wall.`:'Unlock it on the City Tour.'};
const qDrawN=()=>freePlayList().filter(e=>!mLocked(e.key)).length;
// o: {i, on, lk (locked silhouette), pop (Machines pop-up), n (Random: machines in the draw), flipped}
// v0.63 (LN-115, Sam): the step that starts a multiball or Wizard Mode says what starting it does. Both clear every warning
// (never more than 2, since a third tilts) and draw 3 cards (game.ts, the o.mb and o.needs branches). A Special is not a start.
// a shared lock step (slock) only starts the multiball on its last lock; the locks before it get a Lock tag instead
const startsMode=o=>!!o&&((!!o.mb&&!(o.slock&&(S.slocks||0)+1<o.slock))||(!!o.needs&&!isSpecial(o)));
// v0.63 (Sam, Dec 28): lock steps say which lock they are. Found from the data (lock:1), never from id names (design guide, Step rows):
// the number counts the lock steps from the start of the row (a Light Lock step in between doesn't count). One step locked again and again (slock) says LOCK 2 OF 3 until the lock that starts the multiball.
const lockNo=o=>{if(!o.lock)return 0;const ob=mach().obj;let i=1,n=0,a=o.after&&ob.find(y=>y.id===o.after);while(a&&!a.mb&&n<20){if(a.lock)i++;n++;a=a.after&&ob.find(y=>y.id===a.after)}return i};
const lockTag=(o,tb)=>{if(!o)return '';if(o.slock)return tb(`LOCK ${(S.slocks||0)+1} OF ${o.slock}`,'lkt');const n=lockNo(o);return n?tb('LOCK '+n,'lkt'):''};
// v0.63 (Sam, Dec 28): a hurry-up that isn't lit looks disabled (darker paper, faded shots and points)
const huOff=o=>!!(o&&o.hup&&S&&(S.hu||{})[o.id]==null);
// v0.63 (Sam, Dec 28): the shot that lights a hurry-up says so (lightHu in the data), in the hurry-up's red as an outline
const huTag=(o,tb)=>o&&o.lightHu&&(objById(o.lightHu)||{}).hup?tb('LIGHTS HURRY-UP','hut'):'';
const startTags=(o,tb)=>startsMode(o)?(o.mb?tb('MULTIBALL','stg'):tb('WIZARD','wzg')):lockTag(o,tb);
// Sam's look (Dec 28): what starting it does reads as grey text under the name, like Light kickback's '\u22122 warnings \u00b7 once a ball'
const START_SUB='\u22122 warnings \u00b7 +3 cards';const startSub=o=>startsMode(o)?`<small class="mss">${START_SUB}</small>`:'';
function flyHtml(e,o){o=o||{};const on=o.on?' on':'';
 if(!e){const n=o.n|0;return `<div class="fly rnd${on}" data-fk="" data-fi="${o.i|0}"><div class="fin"><div class="ffront"><div class="fa"><span class="fera">Mystery</span><span class="fq" aria-hidden="true">?</span></div><button class="fbd" data-h="qsel" aria-label="Random machine: a different machine every time" aria-pressed="${!!o.on}"><span class="fh">Random</span><span class="fp">A different machine from your wall every time. Stays random.</span><span class="ftg"><span>ANY ERA</span></span><span class="fme"><span>${n} machine${n===1?'':'s'} in the draw</span></span></button></div></div></div>`}
 const st=mStats(e),lk=!!o.lk,nm=esc(e.name);
 const badge=lk?'<span class="fera">Locked</span>':NEW_MACH.has(e.key)&&o.pop?`<span class="fera new">New \u00b7 ${e.year}</span>`:`<span class="fera">${esc((ERA_TAG[e.era]||'')+' \u00b7 '+e.year)}</span>`;
 const gc=!lk&&st.gc?`<span class="fgc">GRAND CHAMPION<b>${gcHtml(e,st.gc.s,{w:118,base:14})}</b>${esc(st.gc.ini||'')}</span>`:'';
 const flip=lk?'':`<span class="fhint" aria-hidden="true">\u21bb Tap for high scores</span>`; // v0.63 (LN-125): the whole card flips
 const tags=lk?'':mFeats(e).map(f=>`<span>${esc(f.toUpperCase())}</span>`).join('');
 const best=`Your best: ${st.best?esc(PK(st.best,e.name)):'\u2014'}${st.rank?' \u00b7 '+ordN(st.rank):''}`;
 const me=lk?'':`<span class="fme"><span>${best}</span>${o.pop&&st.played?`<span>Played ${st.played}\u00d7</span>`:''}</span>`;
 return `<div class="fly${on}${lk?' lk':''}${o.flipped?' flipped':''}" data-fk="${esc(e.key)}" data-fi="${o.i|0}" data-mn="${esc(st.mn)}" style="--mc:${e.col}"><div class="fin"><div class="ffront"><div class="fa">${badge}${gc}${cabSvg(e)}${flip}</div><button class="fbd" data-h="qsel" aria-label="${o.pop?'Show':lk?'Locked:':'Choose'} ${nm}${lk?'':o.on?', tap for high scores':''}" aria-pressed="${!!o.on}"><span class="fh">${nm}</span><span class="fp">${esc(lk?mLockWhy(e):e.blurb)}</span>${tags?`<span class="ftg">${tags}</span>`:''}${me}</button></div><div class="fback">${o.flipped?flyBackHtml(e):''}</div></div></div>`}
// the back of the card: top 5 in LED digits (all time, this week, you and your friends)
// v0.61 (Sam): a Grand Champion score in its machine's own display: EM small cream reel tiles, SS red 7-segment on a dark panel,
// dot matrix (and the originals) amber dots on the dot-grid panel, modern white digits. The full number when it fits (o.max chars),
// else the short form (digits stay digits; the dot and K/M/B in the UI font). The font shrinks so it fits o.w px, never clips.
const gcEra=e=>e&&['em','ss','modern'].includes(e.era)?e.era:'dmd';
const GC_EM={em:1.08,ss:.82,dmd:.62,modern:.6},GC_SEP={em:.4,ss:.25,dmd:.62,modern:.3};
function gcHtml(e,s,o){o=o||{};const era=gcEra(e);let t=PF(s,e.name);if(o.max&&t.length>o.max)t=PK(s,e.name);
 const nd=(t.match(/\d/g)||[]).length,ns=t.length-nd,u=nd*GC_EM[era]+ns*GC_SEP[era]+(era==='em'?nd*.12:0);
 const fs=Math.max(o.min||7,Math.min(o.base||13,Math.floor((o.w||120)/Math.max(1,u)*10)/10));
 const inner=era==='em'?[...t].map(c=>/\d/.test(c)?`<i>${c}</i>`:c===','?'<b class="rc" aria-hidden="true">,</b>':c==='.'?'<em class="sgd">.</em>':`<em class="sgu">${esc(c)}</em>`).join(''):segK(t);
 return `<span class="gce gce-${era}" style="font-size:${fs}px">${inner}</span>`}
// v0.61: a short score (46.6M) on a red 7-segment display. DSEG7 has no letters and its decimal point is a hairline at small sizes
// ("46.6M" read as "466n"), so the digits stay in DSEG7 and the dot and the unit (K / M / B) are drawn in the UI font, same colour.
function segK(t){t=String(t);const m=/^([\d,]+)(?:\.(\d+))?([KMB]?)$/.exec(t);if(!m)return esc(t);return `${m[1]}${m[2]?`<i class="sgd">.</i>${m[2]}`:''}${m[3]?`<i class="sgu">${m[3]}</i>`:''}`}
function flyBackHtml(e){const st=mStats(e),c=(ui.qHs||{})[st.mn],j=c&&c.j,tab=ui.qHsTab||'all';
 const ini=r=>esc(r.ini||String(r.name||'???').replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase());
 const note=t=>`<li class="fbn">${t}</li>`;let rows;
 if(!SITE)rows=note('High scores live on the online game at flippergames.ca. Your best on this phone is below.');
 else if(!c||(!j&&!c.err))rows=[0,1,2,3,4].map(i=>`<li class="ph${i?'':' gc'}"><span>\u00b7\u00b7\u00b7</span>\u2013</li>`).join('');
 else if(c.err||j.error)rows=note('Board unavailable right now.');
 else{const L=tab==='week'?j.week:tab==='friends'?j.friends:j.top;
  if(tab==='friends'&&!ACCT.signedIn)rows=note('Sign in and add friends to see their best here.');
  else if(!Array.isArray(L))rows=note('Not available right now.');
  else if(!L.length)rows=note(tab==='week'?'No scores this week yet. Be the first.':tab==='friends'?'No scores from you or your friends yet.':'No scores yet. Be the first on the board.');
  else rows=L.slice(0,5).map((r,i)=>`<li class="${i?'':tab==='all'?'gc':'top'}${r.me?' me':''}"><span>${r.me?'YOU':ini(r)}</span>${esc(PF(r.score,e.name))}</li>`).join('')}
 const tabs=[['all','All time'],['week','This week'],['friends','Friends']].map(([v,l])=>`<button role="tab" data-h="qhst" data-v="${v}" aria-selected="${v===tab}">${l}</button>`).join('');
 return `<div class="fbh"><b>HIGH SCORES</b><small>${esc(e.name)}</small></div><div class="fbt" role="tablist" aria-label="Which high scores">${tabs}</div><ol class="fbl">${rows}</ol><div class="fbm"><span>Your best: ${st.best?esc(PK(st.best,e.name)):'\u2014'}${st.rank?' \u00b7 '+ordN(st.rank):''}</span>${SITE?`<button class="fbfull mbl" data-h="mboard" data-k="${esc(st.mn)}">Full board \u203a</button>`:''}</div><button class="fhint fhb" data-h="qflip" aria-label="Back to ${esc(e.name)}">\u21bb Tap to flip back</button>`}
function qHsLoad(mn){if(!SITE)return;ui.qHs=ui.qHs||{};const c=ui.qHs[mn];if(c&&(c.busy||Date.now()-c.at<120e3))return;ui.qHs[mn]=Object.assign(c||{},{busy:1});
 fetch('/api/mboard?m='+encodeURIComponent(mn)+'&full=1&dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.qHs[mn]={at:Date.now(),j}}).catch(()=>{ui.qHs[mn]={at:Date.now()-105e3,err:1}})
  .finally(()=>document.querySelectorAll('.fly.flipped').forEach(f=>{if(f.dataset.mn===mn)flyBackFill(f)}))}
const flyEntry=f=>f&&f.dataset.fk?tnEntry(f.dataset.fk):null;
function flyBackFill(f){const e=flyEntry(f);if(e)f.querySelector('.fback').innerHTML=flyBackHtml(e)}
function flyFlip(f,on,kb){const e=flyEntry(f);if(!e)return;if(on==null)on=!f.classList.contains('flipped');
 if(on){document.querySelectorAll('.fly.flipped').forEach(x=>{if(x!==f)flyFlip(x,false)});flyBackFill(f);f.classList.add('flipped');ui.qFlip=e.key;qHsLoad(bName(e.def));if(kb)setTimeout(()=>{const b=f.querySelector('.fback [aria-selected=true]');if(b&&f.classList.contains('flipped'))b.focus({preventScroll:true})},60)}
 else{const had=kb&&f.contains(document.activeElement);f.classList.remove('flipped');if(ui.qFlip===e.key)ui.qFlip=null;if(had){const b=f.querySelector('.ffront .fbd');if(b)b.focus({preventScroll:true})}}}
function deckGo(f){const d=f.closest('.fdeck');if(!d)return;ui.deckAt=Date.now();d.scrollTo({left:f.offsetLeft-(d.clientWidth-f.offsetWidth)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})}
const dotsHtml=(n,on,id)=>`<div class="fdots${n>13?' many':''}" data-for="${id}" aria-hidden="true">${Array.from({length:n},(_,i)=>`<i${i===on?' class="on"':''}></i>`).join('')}</div>`;
// a deck keeps the card nearest the middle lit; landing on a card picks it (Quick Play) or shows it (Machines)
function initDecks(){document.querySelectorAll('.fdeck').forEach(d=>{if(d._init)return;d._init=1;const cards=()=>[...d.querySelectorAll('.fly')];
 const cur=d.querySelector('.fly.on');if(cur)d.scrollLeft=cur.offsetLeft-(d.clientWidth-cur.offsetWidth)/2;
 const pick=()=>{const r=d.getBoundingClientRect(),mid=r.left+r.width/2;let best=null,bd=1e9;for(const c of cards()){const cr=c.getBoundingClientRect(),x=Math.abs(cr.left+cr.width/2-mid);if(x<bd){bd=x;best=c}}
  if(!best||best.classList.contains('on'))return;cards().forEach(x=>{const on=x===best;x.classList.toggle('on',on);const bt=x.querySelector('.fbd');if(bt)bt.setAttribute('aria-pressed',String(on));if(!on&&x.classList.contains('flipped'))flyFlip(x,false)});
  const dots=document.querySelector(`.fdots[data-for="${d.dataset.deck}"]`);if(dots)[...dots.children].forEach((x,i)=>x.classList.toggle('on',i===+best.dataset.fi));
  if(d.dataset.deck==='q')qCentre(best);else if(d.dataset.deck==='m')mCentre(best)};
 let raf=0;d.addEventListener('scroll',()=>{ui.deckAt=Date.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(pick)},{passive:true})})}
// ---- Quick play: era chips, the deck (Random first, your wall, locked tour machines last), and the dock with bots and the coin
function qItems(){const era=ui.qEra||'all',f=e=>era==='all'||e.era===era;const wall=tnList().filter(e=>!mLocked(e.key)),keys=new Set(wall.map(e=>e.key));
 const locked=tourOk()?tnEntries().filter(e=>e.tour&&!keys.has(e.key)):[];
 return [{e:null}].concat(wall.filter(f).map(e=>({e})),locked.filter(f).map(e=>({e,lk:1})))}
function cQuickHtml(){const t=tnGet(),era=ui.qEra||'all';ui.cPickQ=true;ui.cPickLob=false;const items=qItems();
 const want=ui.qCur!=null?ui.qCur:(t.q||'');let on=items.findIndex(x=>(x.e?x.e.key:'')===want);if(on<0)on=0;
 const it=items[on];ui.qCur=it.e?it.e.key:'';ui.qLk=!!it.lk;if(!it.lk&&t.q!==(it.e?it.e.key:null)){t.q=it.e?it.e.key:null;tnSave()}
 const n=qDrawN();
 return `<div class="c-scr rays q-scr">${cTop('ctonight','Quick play')}
  <div class="q-chips" role="group" aria-label="Show machines by era">${[['all','All'],['em','EM'],['ss','SS'],['dmd','DMD'],['modern','Modern']].map(([v,l])=>`<button data-qera="${v}" aria-pressed="${v===era}">${l}</button>`).join('')}</div>
  <div class="fdeck" data-deck="q">${items.map((x,i)=>flyHtml(x.e,{i,on:i===on,lk:x.lk,n,flipped:i===on&&x.e&&!x.lk&&ui.qFlip===x.e.key})).join('')}</div>
  ${dotsHtml(items.length,on,'q')}
  <div class="q-dock" id="qdock">${qDockHtml()}</div></div>`}
function qDockHtml(){const t=tnGet(),lk=!!ui.qLk,e=t.q?tnEntry(t.q):null,c=lk?tnEntry(ui.qCur):null;
 const lc=c&&c.city?CITIES.find(x=>x.key===c.city):null,sub=lk?(lc?`Locked: win ${esc(lc.name)} on the City Tour`:'Locked: unlock it on the City Tour'):`${e?esc(e.name):'Random machine'} \u00b7 you vs ${t.bots} bot${t.bots>1?'s':''}`;
 const seats=[0,1,2].map(i=>{const on=i<t.bots,bn=NAMES[i+1]||'Bot',to=on&&i>0&&i===t.bots-1?i:i+1;
  const lab=on?(to<t.bots?`Remove ${bn} (play ${to} bot${to>1?'s':''})`:`${bn}, bot ${i+1}`):`Add a bot (play ${i+1} bots)`;
  return `<button class="${on?'on':''}" data-cbots="${to}" aria-label="${lab}">${on?'\u{1F916} '+esc(bn):'+ bot'}</button>`}).join('');
 return `<span class="c-coin" id="ccoin"></span><div class="q-vs">VS<div class="q-seats" role="group" aria-label="Bots">${seats}</div></div>
  <div class="q-go"><div class="q-cr">CREDITS<b>${crN(t)}</b></div><button class="c-coinbtn${coinIn(t)?' start':''}${coinIn(t)&&!lk?' pulse':''}" data-h="${coinIn(t)?'cgo':'ccoin'}" ${lk?'disabled':''} aria-label="${coinIn(t)?'Press start':'Insert coin'}: ${lk&&c?esc(c.name)+' is locked':sub}">${coinIn(t)?'PRESS START':'INSERT COIN'}<small>${sub}</small></button></div>`}
function qDockUpdate(){const d=$('qdock');if(d)d.innerHTML=qDockHtml()}
function qCentre(f){const k=f.dataset.fk||'',lk=f.classList.contains('lk');ui.qCur=k;ui.qLk=lk;if(!lk){const t=tnGet();t.q=k||null;tnSave()}qDockUpdate()}
// ---- Tonight: the Quick Play machine as a small flyer
function qCardHtml(e){
 if(!e)return `<div class="qmw"><button class="qmf rnd" data-h="cqpick" aria-label="Machine: random. Change the machine or bots"><span class="qma"><span class="fq" aria-hidden="true">?</span></span><span class="qmb"><span class="qme">Mystery</span><span class="qmt">Random machine</span><span class="qmd">A different machine from your wall every time.</span><span class="qmg"><span></span><span class="qrnd on" aria-hidden="true">${cDice(5,16)}Random</span></span></span></button></div>`;
 const st=mStats(e);
 return `<div class="qmw"><button class="qmf" data-h="cqpick" style="--mc:${e.col}" aria-label="Machine: ${esc(e.name)}. Change the machine or bots"><span class="qma">${cabSvg(e)}</span><span class="qmb"><span class="qme">${esc((ERA_TAG[e.era]||'')+' \u00b7 '+e.year)}</span><span class="qmt">${esc(e.name)}</span><span class="qmd">${esc(e.blurb)}</span><span class="qmg">${st.gc?`<span>GC ${esc(st.gc.ini||'')} <b>${gcHtml(e,st.gc.s,{w:96,base:12,max:10,min:9})}</b></span>`:'<span></span>'}</span></span></button><button class="qrnd" data-h="cqrnd" aria-label="Make the machine random">${cDice(5,16)}Random</button></div>`}
// ---- Machines: tiles with an art window; a tap opens the flyer as a pop-up you can swipe through
function cMachinesList(){const rk=e=>NEW_MACH.has(e.key)?2:e.ed?1:0,L=tnEntries().filter(e=>!/^o:/.test(e.key)).sort((a,b)=>rk(b)-rk(a)),era=ui.cEra||'all';return L.filter(e=>era==='all'||e.era===era)}
function cMachinesHtml(){const era=ui.cEra||'all',shown=cMachinesList(),free=new Set(freePlayList().map(e=>e.key));
 const sel=ui.cMach?shown.find(e=>e.key===ui.cMach):null;if(ui.cMach&&!sel)ui.cMach=null;
 const tile=e=>{const st=mStats(e);const badge=mLocked(e.key)?'<i class="mbg c-lock">\u{1F512} LOCKED</i>':NEW_MACH.has(e.key)?'<i class="mbg new">NEW</i>':e.tour&&!free.has(e.key)?'<i class="mbg">TOUR</i>':`<i class="mbg">${e.year}</i>`;
  return `<button class="c-mc" data-cmach="${esc(e.key)}" style="--mc:${e.col}"><span class="mw">${cabSvg(e)}${badge}</span>${st.rank&&st.rank<=5?`<i class="mrk" aria-label="You are ${ordN(st.rank)} on the board">\u2605 ${ordN(st.rank)}</i>`:''}<b>${esc(e.name)}</b>${st.gc?`<span class="mgc">GC <em>${gcHtml(e,st.gc.s,{w:74,base:11,max:9,min:8})}</em></span>`:'<span class="mgc none" aria-hidden="true">GC</span>'}</button>`};
 return `<div class="c-scr rays">${cTop('back','Machines')}
  ${cSeg([['all','All'],['em','EM'],['ss','SS'],['dmd','DMD'],['modern','Modern']],era,'data-cera')}
  <p class="c-onteal">Tap a machine to see it and play it.</p>
  <div class="c-grid">${shown.map(tile).join('')}</div>
  ${sel?`<div class="fpop" role="dialog" aria-modal="true" aria-label="${esc(sel.name)}"><button class="fx" data-h="cmclose" aria-label="Close"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg></button>
   <div class="fdeck" data-deck="m">${shown.map((e,i)=>flyHtml(e,{i,on:e===sel,pop:1,flipped:e===sel&&ui.qFlip===e.key})).join('')}</div>
   <div class="fact" id="fact">${mActHtml(sel)}</div><p class="fhint">Swipe for the next machine</p></div>`:''}</div>`}
function mActHtml(e){return (mLocked(e.key)?`<p class="c-lockmsg">\u{1F512} Unlock in the City Tour</p>`:`<button class="c-btn" data-h="cplaym" data-k="${esc(e.key)}">Play this machine</button>`)+(e.ed?`<button class="mbc" data-h="mboard" data-k="${esc(e.name)}">Classic board (before the rework)</button>`:'')}
function mCentre(f){const e=flyEntry(f);if(!e)return;ui.cMach=e.key;const a=$('fact');if(a)a.innerHTML=mActHtml(e);const p=f.closest('.fpop');if(p)p.setAttribute('aria-label',e.name)}
// re-draw the screen in place (boards arriving), keeping where you'd scrolled to
function cRefresh(){const H=$('home');if(H.hidden)return;clearTimeout(ui.crT);
 // not while a deck is moving: a re-draw would stop the swipe (or the slide to a tapped card) half way
 if(document.querySelector('.fdeck')&&Date.now()-(ui.deckAt||0)<800){ui.crT=setTimeout(()=>{if(['tonight','lobby','machines','cquick'].includes(ui.home))cRefresh()},800);return}
 const y=H.scrollTop;showHome(ui.home);H.scrollTop=y}

function cProfileHtml(){
 return `<div class="c-scr rays">${cTop('back','Profile')}
  ${SITE?`<div class="c-panel">${ACCT.signedIn?`<div class="c-acct"><b>${esc(ACCT.user.name)}</b><small>Signed in with Google \u00b7 ${ACCT.user.credits||0} credit${ACCT.user.credits===1?'':'s'}</small></div><div class="c-row"><button class="c-mini" data-h="acctini">${ACCT.user.initials?'Initials: '+esc(ACCT.user.initials):'Set initials'}</button><button class="c-mini" data-h="acctname">Change name</button><button class="c-mini" data-h="signout">Sign out</button></div>`:acctHtml()||'<p class="c-note">Sign-in is loading\u2026</p>'}</div>`:''}
  <div class="c-list">
   <button class="c-li" data-h="settings"><span><b>Settings</b><small>sound, chimes, speed, rules</small></span><span class="go">\u203a</span></button>
   <button class="c-li" data-h="stats"><span><b>Your stats</b><small>nights, wins, best scores</small></span><span class="go">\u203a</span></button>
   ${SITE?'<button class="c-li" data-h="leaders"><span><b>Weekly leaderboard</b><small>ranked league points this week</small></span><span class="go">\u203a</span></button>':''}
   <button class="c-li" data-h="rules"><span><b>How to play</b><small>rules and tips</small></span><span class="go">\u203a</span></button>
   <button class="c-li" data-h="tuttoggle"><span><b>Coached first game</b><small>3 short balls against Rookie, with a coach</small></span><span class="go">Play</span></button>
   <button class="c-li" data-h="tipmode"><span><b>Tips</b><small>${SET.hint==='tips'?'quick tips as things happen':SET.hint==='arrows'?'small arrows only':'off'}</small></span><span class="go">${SET.hint==='tips'?'Quick tips':SET.hint==='arrows'?'Arrows':'Off'}</span></button>
   <button class="c-li" data-h="fbhome"><span><b>Send feedback</b><small>Sam reads every one</small></span><span class="go">\u203a</span></button>
   <button class="c-li" data-h="changes"><span><b>What\u2019s new</b><small>version ${APP_V}</small></span><span class="go">\u203a</span></button>
   <button class="c-li" data-h="editor"><span><b>Machine editor</b><small>${localStorage_has_cfg()?'custom machines on':'for testers'}</small></span><span class="go">\u203a</span></button>
  </div>${SITE&&ACCT.signedIn?pushHtml('h'):''}${installHtml()}</div>`}

export {START_SUB,cMachinesHtml,cProfileHtml,cQuickHtml,cRefresh,deckGo,flyBackFill,flyFlip,huOff,huTag,initDecks,mStats,ordN,qCardHtml,qDockUpdate,startSub,startTags,startsMode};
