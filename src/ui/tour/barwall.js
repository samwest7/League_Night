import './tour.js'; // load order: runs after the file before it in the old app.js
import {CITIES,RIVALS,TOUR_MACHINES,tourMachine} from '../../engine/tour.ts';
import {ED2} from '../../engine/originals2.ts';
import {NEW_MACHINES} from '../../engine/newMachines.ts';
import {TOUR_ON} from '../em/em.js';
import {M,PK as PK0,S,botStep,createGame,cur,mach,setS} from '../../engine/game.ts';
import {ONLINE_DEFS} from '../../engine/challenges.ts';
import {wallTop5Html} from '../walltop5.js';
import {$,PCOL,PF,PTS,SET,esc,ptsN,schedule,store,timer,ui} from '../state.js';
import {machArt,machColor,rivalSay,toast} from '../table/notices.js';
import {showModal} from '../modals.js';
import {APP_V} from '../version.js';
import {mLocked,tnKey,tnList} from '../menus/tonight.js';
import {localStorage_has_cfg,showHome} from '../menus/start.js';
import {render} from '../table/render.js';
import {SITE,devId,track} from '../account.js';
import {gameMode,gotCollectibles,hsInviteHtml,top5Html} from '../results.js';
import {TOUR,TOUR_ROUTE,faceSvg,nightMachines,ord,rivalKey,setTour,tCity,tourCityS,tourGet,tourMe,tourNew,tourPhase,tourSave,tourTable,trophySvg} from './tour.js';
// ================= BAR WALL: machines side by side =================
// Original four machines get an era and year so they sit on the wall with the tour machines.
const ORIG_META={'Haunted Lighthouse':{era:'dmd',year:1993,blurb:'Lock three balls in the lighthouse to light multiball. A classic mid-90s ghost story.'},
 'Kraken Cruise':{era:'dmd',year:1996,blurb:'Sail out, find the Kraken and chase big jackpots. Generous, but greedy shots tilt.'},
 'Disco Inferno':{era:'dmd',year:1991,blurb:'Dance-floor modes and a glittering multiball. Bright, fast and very 70s.'},
 'Space Cowboy':{era:'dmd',year:1994,blurb:'Rope the comets, ride the meteor shower. A frontier space western.'}};
// the five newest machines: beta only, no city to win first
const newDefs=()=>TOUR_ON?NEW_MACHINES:[];
const ALL_DEFS=()=>M.concat(TOUR_MACHINES,ED2,newDefs());
// results, history and high score boards use bName: the reworked originals (ED2) post to fresh boards, the classic boards keep their plain names
const bName=d=>d?(d.board||d.name):'';
const ED2_BY=Object.fromEntries(ED2.map(d=>[d.name,d]));
// v0.59: online tables play the reworked originals; a machine key (or an old o:Name key) to its index in that list (-1: random)
const onIdx=k=>k?ONLINE_DEFS.findIndex(d=>d.key===tnKey(k)):-1;
const freeDefs=()=>{try{if(localStorage_has_cfg())return M}catch(e){}return ED2}; // the machine editor's custom classics replace the reworked editions while they're on
function wallEntry(def){const tour=!!def.deck&&!def.ed;const meta=def.ed?Object.assign({},ORIG_META[def.name]||{era:'dmd',year:1995},{blurb:def.blurb}):tour?def:(ORIG_META[def.name]||{era:'dmd',year:1995,blurb:''});
 return{key:def.deck?def.key:'o:'+def.name,name:def.name,era:meta.era,year:meta.year,blurb:meta.blurb||'',col:tour?def.col:machColor(def.name),def,tour,city:def.city,ed:def.ed||0}}
// Free play list: the original four plus tour machines from cities you've won (all of them while testing)
function freePlayList(){const t=store.get('ln_tour',null);const won=k=>t&&t.fmt===2&&(t.testAll||(t.c&&t.c[k]&&t.c[k].won)||(t.prev&&t.prev.c&&t.prev.c[k]));
 return freeDefs().map(wallEntry).concat(TOUR_MACHINES.filter(m=>m.city&&won(m.city)).map(wallEntry),newDefs().map(wallEntry))}
function cabSvg(e){const c=e.col||'#e7b84a',era=e.era,nm=esc(e.name.length>16?e.name.split(' ')[0]:e.name).toUpperCase();
 const legs='<path d="M20,178 L22,200 M100,178 L98,200 M34,178 L35,196 M86,178 L85,196" stroke="#888" stroke-width="3"/>';
 const body={em:'#7a4a24',ss:'#161616',dmd:'#1c1c22',modern:'#121226'}[era]||'#1c1c22';
 const trim={em:'#d9d9d9',ss:c,dmd:'#555',modern:c}[era];
 const pf=`<path d="M10,146 L110,146 L94,104 L26,104Z" fill="${c}" opacity=".9"/><path d="M26,104 L94,104 L110,146 L10,146Z" fill="url(#pfg)" opacity=".45"/><path d="M26,104 L10,146 M94,104 L110,146" stroke="${trim}" stroke-width="2"/><path d="M45,133 L55,139 M75,133 L65,139" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="60" cy="126" r="2.6" fill="#ddd"/>
  <g class="ins"><circle cx="42" cy="114" r="2.4"/><circle cx="60" cy="110" r="2.4"/><circle cx="78" cy="114" r="2.4"/><circle cx="48" cy="124" r="2"/><circle cx="72" cy="124" r="2"/></g>`;
 const cab=`<path d="M10,146 L110,146 L104,178 L16,178Z" fill="${body}" stroke="${trim}" stroke-width="1.5"/><path d="M10,146 L16,178 L19,178 L14,146Z" fill="#0004"/>
  ${era==='ss'?`<path d="M22,152 L44,176 M80,150 L100,172" stroke="${c}" stroke-width="3" opacity=".7"/>`:''}${era==='modern'?`<path d="M11,147 L17,177" class="blade" stroke="${c}" stroke-width="2.5"/><path d="M109,147 L103,177" class="blade" stroke="${c}" stroke-width="2.5"/>`:''}
  <rect x="50" y="154" width="20" height="14" rx="2" fill="#000a" stroke="${trim}" stroke-width="1"/><circle cx="56" cy="161" r="1.8" class="coin"/><circle cx="64" cy="161" r="1.8" class="coin"/>`;
 let box='';
 if(era==='em')box=`<path d="M26,102 L26,46 Q60,22 94,46 L94,102Z" fill="#7a4a24" stroke="#d9d9d9" stroke-width="2"/><path d="M32,98 L32,50 Q60,30 88,50 L88,98Z" fill="${c}"/><circle cx="60" cy="62" r="11" fill="#fff3" /><text x="60" y="66" class="bxt">${nm}</text>
   <g class="reels"><rect x="36" y="82" width="11" height="10" fill="#111"/><rect x="48" y="82" width="11" height="10" fill="#111"/><rect x="60" y="82" width="11" height="10" fill="#111"/><rect x="72" y="82" width="11" height="10" fill="#111"/><text x="41.5" y="90">0</text><text x="53.5" y="90">0</text><text x="65.5" y="90">0</text><text x="77.5" y="90">0</text></g>`;
 else if(era==='ss')box=`<rect x="24" y="40" width="72" height="62" fill="#111" stroke="${c}" stroke-width="2"/><rect x="29" y="45" width="62" height="38" fill="${c}"/><path d="M29,83 L91,45" stroke="#0003" stroke-width="10"/><text x="60" y="68" class="bxt">${nm}</text><rect x="32" y="87" width="56" height="10" fill="#000"/><text x="60" y="95.5" class="led">00 000</text>`;
 else if(era==='modern')box=`<path d="M48,30 L72,30 L78,38 L42,38Z" fill="${c}" class="topper"/><rect x="20" y="38" width="80" height="66" rx="3" fill="#0c0c1c" stroke="${c}" stroke-width="2"/><rect x="25" y="43" width="70" height="50" rx="2" fill="url(#lcd${e.key.replace(/[^a-z0-9]/gi,'')})"/><text x="60" y="72" class="bxt lcdt">${nm}</text><rect x="25" y="96" width="70" height="4" class="blade" fill="${c}"/>
   <defs><linearGradient id="lcd${e.key.replace(/[^a-z0-9]/gi,'')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="#2a1660"/></linearGradient></defs>`;
 else box=`<rect x="22" y="36" width="76" height="68" fill="#18181e" stroke="#555" stroke-width="2"/><rect x="27" y="41" width="66" height="34" fill="${c}"/><text x="60" y="62" class="bxt">${nm}</text><rect x="27" y="80" width="66" height="18" fill="#120800"/><rect x="27" y="80" width="66" height="18" fill="url(#dmdg)"/><text x="60" y="93" class="dmdt">${({'Haunted Lighthouse':'BOO!','Kraken Cruise':'RELEASE','Disco Inferno':'GROOVY','Space Cowboy':'YEEHAW'})[e.name]||'PRESS START'}</text>
   <circle cx="20" cy="90" r="0" />`;
 return `<svg class="cab era-${era}" viewBox="0 0 120 204" aria-hidden="true"><defs><linearGradient id="pfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><pattern id="dmdg" width="2" height="2" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".45" fill="#ff8a1a33"/></pattern></defs>
  <ellipse cx="60" cy="200" rx="46" ry="4" fill="#0006"/>${legs}${cab}${pf}${box}</svg>`}
// mode: 'cpick' (Tonight's slot picker), 'cplay' (Machines screen), 'view' (tour venue, look only)
function barWall(list,mode,id){ui.walls=ui.walls||{};const sel=Math.min(ui.walls[id]||0,list.length-1);
 return `<div class="barwall" data-wall="${id}" data-mode="${mode}"><div class="bwneon">${mode==='view'?'ON THE FLOOR':'FREE PLAY'}</div><div class="bwrow">${list.map((e,i)=>`<button class="bwcab${i===sel?' on':''}" data-wi="${i}" style="--mc:${e.col}">${cabSvg(e)}<span class="bwn">${esc(e.name)}</span></button>`).join('')}</div>
  <div class="bwfloor"></div><div class="bwinfo" id="bwi-${id}">${wallInfo(list[sel],mode)}</div></div>`}
function wallInfo(e,mode){if(!e)return '';const ERAS={em:'Electromechanical',ss:'Solid state',dmd:'Dot matrix',modern:'Modern'};
 const feats=[];const ob=e.def.obj||[];if(ob.some(o=>o.mb))feats.push('Multiball');if(ob.some(o=>o.video))feats.push('Video mode');if(ob.some(o=>o.sj))feats.push('Super jackpot');if(ob.some(o=>o.hurry||o.hup))feats.push('Hurry-up');if(ob.some(o=>o.fz))feats.push('Frenzy');if(ob.some(o=>o.fog))feats.push('Fog');if(ob.some(o=>o.lap))feats.push('Laps');if(e.era==='em')feats.push('Special');
 const city=e.city?CITIES.find(c=>c.key===e.city):null;
 let act='';
 if(mode==='cpick')act=`<button class="hb pri" data-h="cpickput" data-k="${esc(e.key)}">${ui.cPickQ?'Select this machine':'Put in slot '+((ui.cSlot|0)+1)}</button>`;
 if(mode==='cplay')act=mLocked(e.key)?`<p class="c-lockmsg">\u{1F512} Unlock in the City Tour</p>`:`<button class="hb pri" data-h="cplaym" data-k="${esc(e.key)}">Play this machine</button>`;
 return `<div class="bwt"><b>${esc(e.name)}</b><small>${e.year} \u00b7 ${ERAS[e.era]}${city?' \u00b7 from '+esc(city.venue):''}</small></div><p>${esc(e.blurb)}</p>${feats.length?`<div class="bwf">${feats.map(f=>`<span>${f}</span>`).join('')}</div>`:''}${act}${wallTop5Html(bName(e.def),e.name)}${e.ed?`<button class="linkb mbc hsbtn ghost" data-h="mboard" data-k="${esc(e.name)}">Classic board (before the rework)</button>`:''}`}
// Keep the machine nearest the middle lit, like walking along the wall
function initWalls(){document.querySelectorAll('.barwall').forEach(w=>{if(w._init)return;w._init=1;const row=w.querySelector('.bwrow'),id=w.dataset.wall,mode=w.dataset.mode;const list=WALL_LISTS[id]?WALL_LISTS[id]():[];
  const pick=()=>{const r=row.getBoundingClientRect(),mid=r.left+r.width/2;let best=0,bd=1e9;row.querySelectorAll('.bwcab').forEach((b,i)=>{const br=b.getBoundingClientRect(),d=Math.abs(br.left+br.width/2-mid);if(d<bd){bd=d;best=i}});
   if(best!==ui.walls[id]){ui.walls[id]=best;row.querySelectorAll('.bwcab').forEach((b,i)=>b.classList.toggle('on',i===best));const inf=$('bwi-'+id);if(inf)inf.innerHTML=wallInfo(list[best],mode)}};
  let raf=0;row.addEventListener('scroll',()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(pick)},{passive:true});
  row.addEventListener('click',e=>{const b=e.target.closest('.bwcab');if(!b)return;e.stopPropagation();const i=+b.dataset.wi;b.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});if(i===ui.walls[id]){const inf=$('bwi-'+id);if(inf){inf.classList.remove('pop');void inf.offsetWidth;inf.classList.add('pop')}}});
  const cur=row.querySelectorAll('.bwcab')[ui.walls[id]||0];if(cur)cur.scrollIntoView({inline:'center',block:'nearest'})})}
const WALL_LISTS={cpick:()=>tnList(),venue:()=>{const c=CITIES.find(x=>x.key===ui.tourCity)||CITIES[0];return c.machines.map(k=>wallEntry(tourMachine(k)))}};
function fbContext(){const me=S.players&&S.players.find(p=>!p.bot);const t=store.get('ln_tour',null);
 return{v:APP_V,where:ui.fbWhere||($('home').hidden?(S.phase==='over'?'game over':'in game'):'home'),mode:S.players?gameMode()+(S.tour?' \u00b7 tour':''):'',machine:S.cm?S.cm.name:'',machines:(S.mnames||[]).join(', '),
  score:me?PF(me.tt||me.ms)+' \u00b7 '+ptsN(me.lp):'',place:me&&S.phase==='over'?String(1+[...S.players].sort((a,b)=>b.lp-a.lp).indexOf(me)):'',
  tour:t&&t.fmt===2?Object.keys(t.c||{}).filter(k=>t.c[k].won).length+'/4 cities'+(t.hard?' hard':''):'',tut:SET.tutDone?'tutorial done':'in tutorial',w:innerWidth+'x'+innerHeight}}
function fbSend(){const f=ui.fb;if(!f)return;const txt=(($('fbtext')||{}).value||f.text||'').trim();
 const done=ok=>{if(ok){track('fb',{r:f.rating,cat:f.cat});ui.fb=null;ui.modal=null;render();if(!$('home').hidden)showModal();toast('Thanks! Sam reads every one.')}else toast('Couldn\u2019t send right now. Try again in a bit.')};
 if(!SITE){done(true);return}
 fetch('/api/feedback',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({dev:devId(),rating:f.rating,cat:f.cat,text:txt,ctx:fbContext()})}).then(r=>r.json()).then(j=>{if(j&&j.ok)done(true);else{toast(j&&j.error||'Couldn\u2019t send.')}}).catch(()=>done(false))}

function tourArt(m){const keep=S.cm;S.cm={name:m.name,key:m.key};try{return machArt(m.name)}finally{S.cm=keep}}
function tourBegin(ps,mis,tour){clearTimeout(timer);
 createGame(ps,{mdefs:TOUR_MACHINES,machines:mis,nm:mis.length,bank:SET.bank,anyTime:SET.anyTime,modeBonus:SET.modeBonus,keepBonus:!!SET.keepBonus});
 S.tour=tour;S.tut=false;S.tips=false;S.tutSeen={};ui.modal=null;ui.recSeen=0;ui.seenM={};ui.quipAt=0;$('home').hidden=true;render();setTimeout(()=>rivalSay(null,'start'),1400);if(S.phase==='play'&&cur().bot)schedule(botStep,600)}
const rivalP=(r,i)=>{const h=tourGet().hard;return{name:RIVALS[r].name,bot:true,color:PCOL[(i%3)+1],bold:Math.min(.85,RIVALS[r].bold+(h?.12:0)),cap:RIVALS[r].cap+(h?1:0)}};
function startTourMachine(k){const mi=TOUR_MACHINES.findIndex(m=>m.key===k);const c=tCity(TOUR_MACHINES[mi].city);
 tourBegin([{name:'You',bot:false,color:PCOL[0]}].concat(c.rivals.map(rivalP)),[mi],{k,test:1})}
function tourPlay(k){const c=tCity(k),s=tourCityS(k),ph=tourPhase(k);const sv=store.get('ln_save',null);
 if(sv&&sv.players&&sv.tour&&sv.tour.city===k&&sv.phase!=='over'){setS(sv);S.passTo=S.passTo??null;ui.seenM={};$('home').hidden=true;render();if(S.phase==='play'&&cur().bot)schedule(botStep,600);return}
 if(sv&&sv.players&&!sv.tour&&sv.phase!=='over'&&!confirm('Starting a tour game replaces your saved game. Continue?'))return;
 const me={name:tourMe(),bot:false,color:PCOL[0]};const idx=mk=>TOUR_MACHINES.findIndex(m=>m.key===mk);
 if(ph==='season'){const ms=nightMachines(c,s.night);tourBegin([me].concat(c.rivals.map(rivalP)),ms.map(idx),{city:k,kind:'night',night:s.night,ms})}
 else if(ph==='champ')tourBegin([me,Object.assign(rivalP(c.champ,0),{color:'#ffd166'})],c.machines.map(idx),{city:k,kind:'champ'})}
function tourRecord(){const T=S.tour;if(!T||!T.city||T.rec)return;T.rec=1;if(/^cs/.test(T.kind||'')){csRecord(T);return}const k=T.city,c=tCity(k),s=tourCityS(k),t=tourGet();
 const key=p=>p.bot?rivalKey(p.name):'you';
 if(T.kind==='night'){if(T.night!==s.night){return}
  const res=S.players.map(p=>({key:key(p),lp:p.lp,ms:p.tt||p.ms})).sort((a,b)=>b.lp-a.lp||b.ms-a.ms);
  T.before=tourTable(k).map(r=>r.key);
  res.forEach(r=>{s.pts[r.key]=(s.pts[r.key]||0)+r.lp;s.sc[r.key]=(s.sc[r.key]||0)+r.ms});
  s.log.push({n:s.night,ms:T.ms,res,ts:Date.now()});s.night++;
  if(s.night>=c.nights)s.qual=tourTable(k).findIndex(r=>r.key==='you')<2;
  tourSave();track('tour',{city:k,night:T.night,place:1+res.findIndex(r=>r.key==='you')});return}
 if(T.kind==='champ'){const me=S.players.find(p=>!p.bot),ch=S.players.find(p=>p.bot);s.tries=(s.tries||0)+1;
  const win=me.lp!==ch.lp?me.lp>ch.lp:me.wins!==ch.wins?me.wins>ch.wins:(me.tt||0)>=(ch.tt||0);T.win=win;T.score=[me.lp,ch.lp];
  if(win){s.won=Date.now();gotCollectibles(['tour_'+k]);const nx=TOUR_ROUTE[TOUR_ROUTE.indexOf(k)+1];if(nx){const fresh=!t.unlocked.includes(nx);if(fresh){t.unlocked.push(nx);t.anim=nx}if(TOUR_ROUTE.indexOf(nx)>TOUR_ROUTE.indexOf(t.at))t.at=nx}else{t.done=t.done||Date.now()}}
  tourSave();track('tour',{city:k,champ:1,win:win?1:0})}}
// ---- Maritime Championship (after winning Fredericton) and hard mode
const CS_A=['you','josee','freddy','ivy'],CS_B=['mac','prof','theo','nadia'];
const CS_SEMI=['citadel','speedway','fog'],CS_FINAL=['bridge','garrison','fiddle','blues'];
const csOpen=()=>{const t=tourGet();return !!(t.c.fct&&t.c.fct.won)};
function csGet(){const t=tourGet();return t.cs||(t.cs={stage:'semi',tries:0,semi:null,other:null,finalists:null,fin:null,won:0})}
const csName=k=>k==='you'?tourMe():RIVALS[k].name;
function csSimGroup(keys,games){const sk={prof:1.35,mac:1.2,theo:1.05,nadia:1,josee:1.15,freddy:1.1,ivy:1.05};const r={};keys.forEach(k=>r[k]={pts:0,sc:0});
 for(let g=0;g<games;g++){keys.map(k=>[k,(sk[k]||1)*(0.4+Math.random())]).sort((a,b)=>b[1]-a[1]).forEach(([k,v],i)=>{r[k].pts+=[7,5,3,1][i];r[k].sc+=Math.round(30+v*45+Math.random()*25)})}
 return r}
const csRank=r=>Object.keys(r).sort((a,b)=>r[b].pts-r[a].pts||r[b].sc-r[a].sc);
function csPlay(){const cs=csGet();const idx=mk=>TOUR_MACHINES.findIndex(m=>m.key===mk);const sv=store.get('ln_save',null);
 if(sv&&sv.players&&sv.tour&&sv.tour.city==='fct'&&/^cs/.test(sv.tour.kind||'')&&sv.phase!=='over'){setS(sv);S.passTo=S.passTo??null;ui.seenM={};$('home').hidden=true;render();if(S.phase==='play'&&cur().bot)schedule(botStep,600);return}
 if(sv&&sv.players&&!sv.tour&&sv.phase!=='over'&&!confirm('Starting a tour game replaces your saved game. Continue?'))return;
 const me={name:tourMe(),bot:false,color:PCOL[0]};
 if(cs.stage==='semi'||cs.stage==='out'){cs.stage='semi';tourBegin([me].concat(CS_A.slice(1).map(rivalP)),CS_SEMI.map(idx),{city:'fct',kind:'cs_semi'})}
 else if(cs.stage==='final'||cs.stage==='lost'){cs.stage='final';tourBegin(cs.finalists.map((k,i)=>k==='you'?me:rivalP(k,i)),CS_FINAL.map(idx),{city:'fct',kind:'cs_final'})}}
function csRecord(T){const cs=csGet(),t=tourGet();const key=p=>p.bot?rivalKey(p.name):'you';const r={};S.players.forEach(p=>r[key(p)]={pts:p.lp,sc:p.tt||p.ms});cs.tries++;
 if(T.kind==='cs_semi'){cs.semi=r;const a=csRank(r);if(a.indexOf('you')<2){cs.other=csSimGroup(CS_B,3);const b=csRank(cs.other);cs.finalists=[a[0],a[1],b[0],b[1]];cs.stage='final'}else cs.stage='out'}
 else{cs.fin=r;const f=csRank(r);if(f[0]==='you'){cs.stage='won';cs.won=Date.now();t.titles=t.titles||{};if(t.hard){t.titles.hard=t.titles.hard||Date.now();gotCollectibles(['tour_hard'])}else{t.titles.mc=t.titles.mc||Date.now()}gotCollectibles(['tour_mc'])}else cs.stage='lost'}
 tourSave();track('tour',{cs:T.kind,stage:cs.stage})}
function csBoard(r,keys,cut){const order=keys?keys.slice().sort((a,b)=>(r?r[b].pts-r[a].pts||r[b].sc-r[a].sc:0)):[];
 return `<div class="csg">${order.map((k,i)=>`<div class="csr${k==='you'?' me':''}${cut&&i===cut-1?' cut':''}">${faceSvg(k,'sm')}<span>${esc(csName(k))}</span><b>${r?r[k].pts+'<small>${PTS}</small>':''}</b></div>`).join('')}</div>`}
function tourCsHtml(){const cs=csGet(),t=tourGet();const st=cs.stage;
 const fin=cs.finalists||[];const finBox=fin.length?csBoard(cs.fin,fin):`<div class="csg tbd">${[0,1,2,3].map(()=>'<div class="csr"><span>?</span></div>').join('')}</div>`;
 const mlist=ks=>ks.map(k=>{const m=tourMachine(k);return `<span class="csm era-${m.era}" style="--mc:${m.col}">${esc(m.name)}</span>`}).join('');
 let cta;
 if(st==='semi')cta=`<p class="lbnote">Semifinal: you, Jos\u00e9e, Foghorn Freddy and Ivy play 3 games, one machine from each city you conquered. The top 2 reach the final.</p><button class="hb pri tplay" data-h="csgo">Play the semifinal</button>`;
 else if(st==='out')cta=`<div class="tmiss">Knocked out in the semifinal. Champions don\u2019t quit: run it back.</div><button class="hb pri tplay" data-h="csgo">Replay the semifinal</button>`;
 else if(st==='final')cta=`<p class="lbnote">The final: 4 games on every Flippins machine. Most league points is Maritime Champion.</p><button class="hb pri tplay" data-h="csgo">Play the final</button>`;
 else if(st==='lost')cta=`<div class="tmiss">${esc(csName(csRank(cs.fin)[0]))} won the final. You\u2019re still a finalist: take another shot.</div><button class="hb pri tplay" data-h="csgo">Replay the final</button>`;
 else cta=`<div class="twon">${trophySvg('mc',true,'big')}</div><p class="tbig">${t.hard?'Hard mode ':''}Maritime Champion</p><p class="lbnote">Won ${new Date(cs.won).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}.${t.hard?'':' Hard mode is open: run the whole tour again against sharper, bolder rivals.'}</p>${t.hard?'':'<button class="hb pri tplay" data-h="tourhard">Start the hard mode tour</button>'}`;
 return `<div class="hw tourw tcityw" style="--pc:#e8b84a"><button class="tback" data-h="tourmap">\u2039 Map</button>
  <div class="thero cs"><div class="tcityn">FLIPPINS \u00b7 FREDERICTON${t.hard?' \u00b7 HARD MODE':''}</div><div class="neon">Maritime Championship</div><p>Every city champion is back for one last night. Eight players, two semifinals, one final.</p></div>
  <div class="tcta champ">${cta}</div>
  <div class="tsec"><div class="tsech">The bracket</div><div class="bracket">
   <div class="bcol"><div class="bh2">Semifinal A <small>you play this</small></div>${csBoard(cs.semi,CS_A,cs.semi?2:0)}<div class="bh2">Semifinal B <small>simulated</small></div>${csBoard(cs.other,CS_B,cs.other?2:0)}</div>
   <div class="barrow">\u203a</div><div class="bcol"><div class="bh2">Final</div>${finBox}${st==='won'?'<div class="bchamp">\u265B '+esc(tourMe())+'</div>':''}</div></div></div>
  <div class="tsec"><div class="tsech">Machines</div><div class="csml"><small>Semifinal</small>${mlist(CS_SEMI)}</div><div class="csml"><small>Final</small>${mlist(CS_FINAL)}</div></div></div>`}
function csOverModal(T){const cs=csGet();
 if(T.kind==='cs_semi'){const a=csRank(cs.semi);const adv=a.indexOf('you')<2;
  return{k:'tourcs1',h:`<div class="bh rhd"><small>MARITIME CHAMPIONSHIP \u00b7 SEMIFINAL</small>${adv?'You\u2019re in the final!':'Knocked out'}</div><div class="bb"><div class="rsub">Semifinal A</div>${csBoard(cs.semi,CS_A,2)}${cs.other?`<div class="rsub">Semifinal B (simulated)</div>${csBoard(cs.other,CS_B,2)}`:''}
   ${adv?`<div class="tqual">Final: ${cs.finalists.map(k=>esc(csName(k))).join(', ')}.</div>`:'<div class="tmiss">Top 2 advance. Replay the semifinal any time.</div>'}
   <div class="btns">${adv?'<button data-a="csgo">Play the final</button>':'<button data-a="csgo">Replay the semifinal</button>'}<button class="alt" data-a="csback">Back</button></div></div>`}}
 const f=csRank(cs.fin);
 if(f[0]==='you')return{k:'tourcs2',h:`<div class="bh twinh">Maritime Champion!</div><div class="bb twinb">${confettiHtml()}<div class="twon">${trophySvg('mc',true,'big')}</div><p class="tbig">You won the Maritime Championship${tourGet().hard?' in hard mode':''}.</p>${csBoard(cs.fin,cs.finalists)}<p class="lbnote">The big trophy is on your shelf${tourGet().hard?'':' and hard mode is open'}.</p><div class="btns"><button data-a="csback">Take a bow</button></div></div>`};
 return{k:'tourcs3',h:`<div class="bh rhd"><small>MARITIME CHAMPIONSHIP \u00b7 FINAL</small>${esc(csName(f[0]))} wins</div><div class="bb">${csBoard(cs.fin,cs.finalists)}<div class="tmiss">You finished ${ord(f.indexOf('you')+1)}. Finalists can replay the final.</div><div class="btns"><button data-a="csgo">Replay the final</button><button class="alt" data-a="csback">Back</button></div></div>`}}
function tourHard(){const old=tourGet();if(!confirm('Start a new tour in hard mode? Your rivals play sharper and bolder. Your titles and trophies from the first run are kept.'))return;
 setTour(tourNew());TOUR.hard=1;TOUR.titles=old.titles||{};TOUR.prev=old.prev||{c:Object.fromEntries(TOUR_ROUTE.map(k=>[k,old.c[k]&&old.c[k].won||0]))};tourSave();showHome('tour')}
function confettiHtml(){const cols=['#ffd166','#ef476f','#06d6a0','#7cc4c8','#b9a3ff','#f08a3c'];let h='';for(let i=0;i<34;i++)h+=`<i style="left:${(i*29)%100}%;background:${cols[i%6]};animation-delay:${((i*7)%20)/10}s;animation-duration:${2.2+(i%5)*.35}s;transform:rotate(${i*37}deg)"></i>`;return `<div class="confetti">${h}</div>`}
function tourOverModal(){const T=S.tour;if(!T.rec)tourRecord();if(/^cs/.test(T.kind||''))return csOverModal(T);const k=T.city,c=tCity(k),s=tourCityS(k);
 if(T.kind==='night'){const n=(T.night||0)+1,ms=(T.ms||[]).map(tourMachine).filter(Boolean);
  const res=S.players.map(p=>({p,key:p.bot?rivalKey(p.name):'you'})).sort((a,b)=>b.p.lp-a.p.lp||(b.p.wins||0)-(a.p.wins||0));
  // Sam: never add scores from different machines. Each machine's score and the league points it earned, then the night's points.
  const nM=Math.max(ms.length,...res.map(r=>(r.p.mres||[]).length));
  const rows=`<tr class="thd"><td></td><td></td><td></td>${Array.from({length:nM},(_,j)=>`<td class="tmc">${j+1}</td>`).join('')}<td class="tlp">Night</td></tr>`+res.map((r,i)=>`<tr class="${r.key==='you'?'me':''}"><td>#${i+1}</td><td class="tfc">${faceSvg(r.key,'sm')}</td><td>${esc(r.p.name)}</td>${Array.from({length:nM},(_,j)=>{const x=(r.p.mres||[])[j];return `<td class="tmc">${x?`<b>+${x.lp}</b><small>${PK0(x.ms,x.u)}</small>`:'\u2013'}</td>`}).join('')}<td class="tlp"><b>${r.p.lp}</b> ${PTS}</td></tr>`).join('');
  const before=T.before||[];const tb=tourTable(k);
  const st=tb.map((r,i)=>{const b=before.indexOf(r.key),mv=b<0||b===i?'':b>i?'<i class="mvu">\u25B2</i>':'<i class="mvd">\u25BC</i>';return `<tr class="${r.key==='you'?'me':''}${i===1?' qline':''}"><td>${i+1}</td><td class="tfc">${faceSvg(r.key,'sm')}</td><td>${esc(r.name)} ${mv}</td><td>${r.pts} ${PTS}</td></tr>`}).join('');
  const over=s.night>=c.nights,myPl=tb.findIndex(r=>r.key==='you')+1;
  const nx=over?[]:nightMachines(c,s.night).map(tourMachine);
  const msg=!over?`<p class="tnext">Next: League Night ${s.night+1} on <b>${nx.map(m=>esc(m.name)).join(', ')}</b>.</p>`:s.qual?`<div class="tqual">Season over: you finished ${ord(myPl)} and qualified! Next: the champion match against <b>${esc(RIVALS[c.champ].name)}</b>.</div>`:`<div class="tmiss">Season over: you finished ${ord(myPl)}. Only the top 2 qualify for the champion match. Replay the season to try again.</div>`;
  return{k:'tourover'+n,h:`<div class="bh rhd"><small>${esc(c.venue.toUpperCase())} \u00b7 LEAGUE NIGHT ${n} OF ${c.nights}</small>Night ${n} results</div><div class="bb"><p class="lbnote">${ms.map((m,j)=>`${j+1}. ${esc(m.name)}`).join(' \u00b7 ')}</p><table class="tres tnight">${rows}</table><div class="rsub">${esc(c.name)} season standings \u00b7 ${s.night}/${c.nights} nights \u00b7 top 2 qualify</div><table class="tres">${st}</table>${msg}
   ${hsInviteHtml()}${top5Html(mach())}<div class="btns">${!over||s.qual?`<button data-a="tourgo">${over?'Play the champion match':'Play night '+(s.night+1)}</button>`:''}<button class="${!over||s.qual?'alt':''}" data-a="tourback">Back to ${esc(c.venue)}</button></div></div>`}}
 const ch=RIVALS[c.champ],sc=T.score||[0,0];
 if(T.win){const nx=TOUR_ROUTE[TOUR_ROUTE.indexOf(k)+1];
  return{k:'tourwin',h:`<div class="bh twinh">${nx?esc(c.name)+' champion!':'Maritime champion!'}</div><div class="bb twinb">${confettiHtml()}<div class="twon">${trophySvg(k,true,'big')}</div>
   <p class="tbig">You beat <b>${esc(ch.name)}</b> ${sc[0]}\u2013${sc[1]}.</p><p class="lbnote">${nx?`The ${esc(c.name)} trophy is on your shelf. ${esc(tCity(nx).name)} is open: ${esc(tCity(nx).venue)} awaits.`:'You won every city on the tour. The Maritime Championship is open at Flippins: every champion is back for one last night.'}</p>
   ${hsInviteHtml()}${top5Html(mach())}<div class="btns"><button data-a="${nx?'tourmapgo':'csback'}">${nx?'Next stop: '+esc(tCity(nx).name)+' \u203a':'Enter the Maritime Championship \u203a'}</button></div></div>`}}
 return{k:'tourlose',h:`<div class="bh">${esc(ch.name)} keeps the title</div><div class="bb"><div class="tversus sm"><div>${faceSvg('you','big')}<b>${sc[0]} ${PTS}</b></div><i>VS</i><div class="tcrown">${faceSvg(c.champ,'big')}<b>${sc[1]} ${PTS}</b></div></div>
  <p class="lbnote">You still qualified, so you can challenge again whenever you\u2019re ready.</p>${hsInviteHtml()}${top5Html(mach())}<div class="btns"><button data-a="tourgo">Rematch</button><button class="alt" data-a="tourback">Back to ${esc(c.venue)}</button></div></div>`}}

export {ALL_DEFS,ED2_BY,ORIG_META,bName,barWall,cabSvg,csGet,csPlay,fbSend,freeDefs,freePlayList,initWalls,onIdx,startTourMachine,tourArt,tourCsHtml,tourHard,tourOverModal,tourPlay,tourRecord,wallEntry};
