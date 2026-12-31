import '../presence.js'; // load order: runs after the file before it in the old app.js
import {CITIES,RIVALS,TOUR_MACHINES,tourMachine} from '../../engine/tour.ts';
import {MAP_GRID,MAP_H,MAP_KM100,MAP_LAND,MAP_TOWNS,MAP_W} from '../mapdata.js';
import {$,PK,PTS,esc,snd,store,ui} from '../state.js';
import {toast} from '../table/notices.js';
import {ERA_NAME} from '../table/board.js';
import {tourOk} from '../menus/tonight.js';
import {showHome} from '../menus/start.js';
import {ACCT,SITE,signInBtn} from '../account.js';
import {barWall,csGet,tourArt,wallEntry} from './barwall.js';
let TOUR=null,tourSyncT=null;
// ---- City Tour (hidden: site owner only while it's being built)
const tourOn=()=>!!(ACCT.user&&ACCT.user.admin)||store.get('ln_tourdev',false);
// ================= CITY TOUR: campaign =================
// Save shape: {v:1, ts, start, at, unlocked:[city keys], anim:city|null, done, c:{[city]:{night, pts:{}, sc:{}, log:[], qual, tries, won}}}
const TCOL={hfx:'#3fb8c8',mct:'#f08a3c',sj:'#93a6dc',fct:'#e8b84a'};
const TOUR_ROUTE=['hfx','mct','sj','fct'];

function tourHomeSub(){const t=store.get('ln_tour',null);if(!t||t.fmt!==2)return 'City Tour and new machines, early';if(t.titles&&t.titles.mc&&!(t.hard&&!t.cs))return '\u265B Maritime Champion'+(t.hard?' \u00b7 hard mode':'');return t.done?'Maritime Championship':Object.keys(t.c||{}).length?'City Tour \u00b7 continue in '+esc(tCity(t.at).name):'City Tour and new machines, early'}
function tourNew(){return{v:1,fmt:2,ts:0,start:Date.now(),at:'hfx',unlocked:['hfx'],anim:null,done:0,c:{}}}
function tourGet(){if(!TOUR){const t=store.get('ln_tour',null);TOUR=t&&t.v===1&&t.fmt===2?t:tourNew()}return TOUR}
function tourCityS(k){const t=tourGet();return t.c[k]||(t.c[k]={night:0,pts:{},sc:{},log:[],qual:null,tries:0,won:0})}
function tourSave(){const t=tourGet();t.ts=Date.now();if(ACCT.signedIn&&ACCT.user)t.uid=ACCT.user.id;store.set('ln_tour',t);
 if(SITE&&ACCT.signedIn){clearTimeout(tourSyncT);tourSyncT=setTimeout(()=>{fetch('/api/tour',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(t)}).catch(()=>{})},600)}}
function tourPull(){if(!SITE||!ACCT.signedIn)return Promise.resolve(false);
 return fetch('/api/tour',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{let loc=tourGet();
  if(loc.uid&&ACCT.user&&loc.uid!==ACCT.user.id){TOUR=loc=tourNew();store.set('ln_tour',loc)}
  const srv=j&&j.data&&j.data.v===1&&j.data.fmt===2?j.data:null;
  if(srv&&(srv.ts||0)>(loc.ts||0)){TOUR=srv;store.set('ln_tour',TOUR);return true}
  if(loc.ts&&(!srv||(srv.ts||0)<loc.ts))tourSave();return false}).catch(()=>false)}
function tourOpen(){if(!tourOk()){toast('City Tour is coming soon.');return}const t0=tourGet();showHome('tour');if(!t0.introSeen){t0.introSeen=1;tourSave();tourIntro(()=>{const c=$('tcar');if(c){c.classList.add('drop');setTimeout(()=>c.classList.remove('drop'),900)}})}tourPull().then(ch=>{if(ch&&/^tour/.test(ui.home||''))showHome(ui.home)})}
const tCity=k=>CITIES.find(c=>c.key===k);
const tOpen=k=>{const t=tourGet();return !!t.testAll||t.unlocked.includes(k)};
const rivalKey=name=>Object.keys(RIVALS).find(k=>RIVALS[k].name===name);
const nightMachines=(c,n)=>{const m=c.machines,L=m.length;return [0,1,2].map(i=>m[(n+i)%L])};
function tourPhase(k){const c=tCity(k),s=tourCityS(k);if(s.won)return 'done';if(s.night<c.nights)return 'season';return s.qual?'champ':'missed'}
function tourTable(k){const c=tCity(k),s=tourCityS(k);
 return ['you'].concat(c.rivals).map(key=>({key,name:key==='you'?tourMe():RIVALS[key].name,pts:s.pts[key]||0,sc:s.sc[key]||0})).sort((a,b)=>b.pts-a.pts||b.sc-a.sc)}
const tourMe=()=>ACCT.user&&ACCT.user.name?ACCT.user.name:'You';
const ord=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th');

// ---- portraits: small flat cartoon faces, drawn per rival
const FACE={you:{sk:1,h:'cap',hc:'#2b6f7a',bg:'#7cc4c8'},marina:{sk:0,h:'long',hc:'#a0482d'},gus:{sk:1,h:'bald',hc:'#9a9a9a',beard:1},pearl:{sk:0,h:'bun',hc:'#e8e4dc',gl:1},mac:{sk:0,h:'captain',hc:'#f2f2f2',beard:1},
 remi:{sk:2,h:'short',hc:'#1d1410'},chantal:{sk:1,h:'bob',hc:'#5a3a22'},dede:{sk:3,h:'curly',hc:'#1d1410'},josee:{sk:2,h:'long',hc:'#2b1d14'},
 brick:{sk:1,h:'buzz',hc:'#b4532a',beard:1},sully:{sk:0,h:'beanie',hc:'#3d6b3a'},wren:{sk:4,h:'bob',hc:'#e0b85a'},freddy:{sk:1,h:'beanie',hc:'#c2552b',beard:1,bc:'#c2552b'},
 ivy:{sk:3,h:'long',hc:'#141010'},theo:{sk:1,h:'short',hc:'#6b4423',gl:1},nadia:{sk:2,h:'bun',hc:'#1d1410'},prof:{sk:0,h:'bald',hc:'#cfcfcf',gl:1,beard:1}};
const SKIN=['#f6d3b3','#e5b08a','#c48a5c','#8d5a3b','#f2c7a0'];
function faceSvg(key,cls){const f=FACE[key]||FACE.you;const c=key==='you'?null:Object.values(CITIES).find(x=>x.rivals.includes(key)||x.champ===key);
 const shirt=c?TCOL[c.key]:'#2b6f7a',bg=f.bg||(c?TCOL[c.key]+'55':'#7cc4c8'),sk=SKIN[f.sk],hc=f.hc;let back='',front='';
 const fr='<path d="M19,27 C20,16 44,16 45,27 C40,21 35,20 32,20 C27,20 23,21 19,27Z" fill="'+hc+'"/>';
 if(f.h==='long'){back='<path d="M17,30 C15,12 49,12 47,30 L48,48 L39,44 L39,28 L25,28 L25,44 L16,48Z" fill="'+hc+'"/>';front=fr}
 else if(f.h==='bob'){back='<path d="M17,30 C16,11 48,11 47,30 L47,39 L17,39Z" fill="'+hc+'"/>';front='<path d="M19,27 C21,16 43,16 45,27 C38,21 26,21 19,27Z" fill="'+hc+'"/>'}
 else if(f.h==='bun')front=fr+'<circle cx="32" cy="13" r="5.5" fill="'+hc+'"/>';
 else if(f.h==='short')front='<path d="M19,28 C18,14 46,14 45,28 C43,22 38,19 31,20 C25,20 21,23 19,28Z" fill="'+hc+'"/>';
 else if(f.h==='buzz')front='<path d="M20,25 C21,15 43,15 44,25 C38,21 26,21 20,25Z" fill="'+hc+'" opacity=".85"/>';
 else if(f.h==='curly')front=[[22,20],[27,16],[33,15],[39,17],[43,22],[20,26],[44,27]].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+hc+'"/>').join('');
 else if(f.h==='bald')front='<path d="M19,30 C19,24 21,22 22,22 L22,31Z M45,30 C45,24 43,22 42,22 L42,31Z" fill="'+hc+'"/>';
 else if(f.h==='beanie')front='<path d="M18,25 C18,9 46,9 46,25Z" fill="'+hc+'"/><rect x="17" y="22" width="30" height="5" rx="2.5" fill="'+hc+'" stroke="#00000033"/>';
 else if(f.h==='captain')front='<path d="M18,21 L46,21 L44,12 C39,8 25,8 20,12Z" fill="#1f2f52"/><rect x="18" y="18" width="28" height="3.5" fill="#e8b84a"/><ellipse cx="32" cy="22.5" rx="16" ry="2.6" fill="#141d33"/><circle cx="32" cy="14" r="2" fill="#e8b84a"/>';
 else if(f.h==='cap')front='<path d="M18,24 C18,12 46,12 46,24Z" fill="'+hc+'"/><path d="M40,23 L54,25 L52,27 L40,26Z" fill="'+hc+'"/><text x="32" y="22" font-size="7" text-anchor="middle" fill="#fff3d6" font-family="Bungee,sans-serif">LN</text>';
 const beard=f.beard?'<path d="M20,30 C21,44 43,44 44,30 C41,37 36,38 32,38 C28,38 23,37 20,30Z" fill="'+(f.bc||hc)+'"/>':'';
 const gl=f.gl?'<g fill="none" stroke="#2b1714" stroke-width="1.4"><circle cx="27" cy="29" r="3.6"/><circle cx="37" cy="29" r="3.6"/><path d="M30.6,29 L33.4,29"/></g>':'';
 return '<svg class="face '+(cls||'')+'" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="'+bg+'"/><clipPath id="fc'+key+'"><circle cx="32" cy="32" r="32"/></clipPath><g clip-path="url(#fc'+key+')">'+back+
  '<path d="M8,66 C10,50 21,45 32,45 C43,45 54,50 56,66Z" fill="'+shirt+'"/><rect x="28" y="38" width="8" height="8" fill="'+sk+'"/><circle cx="32" cy="28" r="13" fill="'+sk+'"/>'+beard+
  '<circle cx="27" cy="29" r="1.7" fill="#2b1714"/><circle cx="37" cy="29" r="1.7" fill="#2b1714"/>'+(f.beard?'':'<path d="M28,34 Q32,37.5 36,34" fill="none" stroke="#2b1714" stroke-width="1.5" stroke-linecap="round"/><circle cx="24" cy="33" r="2" fill="#f08a7a" opacity=".35"/><circle cx="40" cy="33" r="2" fill="#f08a7a" opacity=".35"/>')+gl+front+'</g></svg>'}

// ---- trophies
function trophySvg(k,won,cls){const c=tCity(k)||{name:'Maritimes'};const big=k==='mc';const g=won?'url(#tg'+k+')':'#4a3a33';
 return '<svg class="trophy '+(won?'won ':'')+(cls||'')+'" viewBox="0 0 80 96" aria-hidden="true"><defs><linearGradient id="tg'+k+'" x1="0" x2="1"><stop offset="0" stop-color="#b8862a"/><stop offset=".45" stop-color="#ffe08a"/><stop offset="1" stop-color="#c9952f"/></linearGradient></defs>'+
  '<path d="M18,10 C6,10 4,30 22,36" fill="none" stroke="'+g+'" stroke-width="5"/><path d="M62,10 C74,10 76,30 58,36" fill="none" stroke="'+g+'" stroke-width="5"/>'+
  '<path d="M16,6 L64,6 L62,24 C60,40 50,48 40,50 C30,48 20,40 18,24Z" fill="'+g+'"/><rect x="36" y="49" width="8" height="14" fill="'+g+'"/><path d="M24,63 L56,63 L60,74 L20,74Z" fill="'+g+'"/>'+
  '<rect x="16" y="74" width="48" height="16" rx="2" fill="'+(won?'#3a2418':'#3a2c27')+'"/><text x="40" y="85" font-size="7.5" text-anchor="middle" fill="'+(won?'#ffe08a':'#7a6a62')+'" font-family="Bungee,sans-serif">'+esc(c.name.toUpperCase())+'</text>'+
  (won?'<path d="M28,14 L32,30" stroke="#fff8" stroke-width="3" stroke-linecap="round"/><text x="40" y="34" font-size="13" text-anchor="middle" fill="#8a5a12" font-family="Bungee,sans-serif">'+(big?'\u2605':TOUR_ROUTE.indexOf(k)+1)+'</text>':'<text x="40" y="34" font-size="14" text-anchor="middle" fill="#6a5a52" font-family="Bungee,sans-serif">?</text>')+'</svg>'}

// ---- the map of the Maritimes (real coastlines from Natural Earth, see mapdata.js)
const mapPt=k=>{const c=tCity(k);return[c.x*MAP_W,c.y*MAP_H]};
const PIN_LBL={hfx:[13,6,'start'],mct:[12,20,'start'],sj:[12,17,'start'],fct:[-10,-17,'end']};
function routeD(a,b){const[x1,y1]=mapPt(a),[x2,y2]=mapPt(b);const mx=(x1+x2)/2,my=(y1+y2)/2,dx=x2-x1,dy=y2-y1;const cx=mx-dy*.25,cy=my+dx*.25;return`M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`}
function mapSvg(t){const anim=t.anim;let segs='',pins='';const L=MAP_LAND,W=MAP_W,H=MAP_H;
 for(let i=0;i<TOUR_ROUTE.length-1;i++){const a=TOUR_ROUTE[i],b=TOUR_ROUTE[i+1],d=routeD(a,b),open=tOpen(b);
  if(open&&anim===b)segs+=`<mask id="rm${i}"><path d="${d}" pathLength="1" class="rdraw" stroke="#fff" stroke-width="10" fill="none"/></mask><path id="rt${i}" d="${d}" class="route rnew" mask="url(#rm${i})"/>`;
  else segs+=`<path id="rt${i}" d="${d}" class="route ${open?'':'rlock'}"/>`}
 TOUR_ROUTE.forEach(k=>{const c=tCity(k),[x,y]=mapPt(k),s=t.c[k]||{},open=tOpen(k),st=s.won?'won':!open?'lock':t.at===k&&!t.done?'cur':'open';const [lx,ly,anc]=PIN_LBL[k];
  const nw=c.name.length*6.3+10,vw=c.venue.length*3.4+10,bx=anc==='end'?lx-Math.max(nw,vw):lx;
  pins+=`<g class="pin st-${st}${anim===k?' popin':''}${tPos()===k?' here':''}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})" data-h="tourpin" data-k="${k}" style="--pc:${TCOL[k]}">${st==='cur'?'<circle r="9" class="pulse"/>':''}
   <g class="plbl" transform="translate(${bx.toFixed(1)},${(ly-13).toFixed(1)})"><rect width="${Math.max(nw,vw).toFixed(1)}" height="23" rx="5"/><text x="5" y="10" class="pn">${esc(c.name)}</text><text x="5" y="19" class="pv">${esc(c.venue)}</text></g>
   <ellipse cx="0" cy="4" rx="11" ry="4" class="pshadow"/><circle r="9" class="pb"/><text y="3.2" class="pnum">${TOUR_ROUTE.indexOf(k)+1}</text>
   ${st==='won'?'<path d="M-5,-19 L5,-19 L4,-13 C3,-10 -3,-10 -4,-13Z M-1.5,-10 h3 v3 h-3Z M-4,-7 h8 v2 h-8Z" class="ptro"/>':''}${st==='lock'?'<path d="M-3,-1 v-1.6 a3,3 0 0 1 6,0 v1.6 M-4.2,-1 h8.4 v5.4 h-8.4Z" class="plock"/>':''}</g>`});
 const towns=Object.entries(MAP_TOWNS).map(([n,[x,y]])=>{const lf=x>340;return `<g class="town"><circle cx="${x}" cy="${y}" r="1.6"/><text x="${lf?x-4:x+4}" y="${y+(n==='Charlottetown'?8:3)}"${lf?' text-anchor="end"':''}>${n}</text></g>`}).join('');
 const grid=MAP_GRID.lon.map(([v,x])=>`<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`).join('')+MAP_GRID.lat.map(([v,y])=>`<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`).join('');
 const gl=MAP_GRID.lon.filter((_,i)=>i%2===0).map(([v,x])=>`<text x="${x}" y="${H-4}">${-v}\u00b0W</text>`).join('')+MAP_GRID.lat.map(([v,y])=>`<text x="${W-4}" y="${y-2}" text-anchor="end">${v}\u00b0N</text>`).join('');
 const land=k=>`<path d="${L[k]}" class="land ${k}"/>`;
 return `<svg class="tmap" viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of the Maritimes tour route"><defs>
  <radialGradient id="seag" cx="55%" cy="45%" r="75%"><stop offset="0" stop-color="#1f6f86"/><stop offset="1" stop-color="#0d3d4f"/></radialGradient>
  <pattern id="wv" width="26" height="14" patternUnits="userSpaceOnUse"><path d="M0,9 q6.5,-5 13,0 t13,0" fill="none" stroke="#ffffff10" stroke-width="1"/></pattern>
  <pattern id="paper" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".5" fill="#8a6a4318"/><circle cx="4" cy="4" r=".4" fill="#8a6a4312"/></pattern>
  <filter id="ls" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#04212b" flood-opacity=".55"/></filter></defs>
  <rect width="${W}" height="${H}" fill="url(#seag)"/><rect width="${W}" height="${H}" fill="url(#wv)"/>
  <g class="grid">${grid}</g>
  <g class="shoal">${['qc','me','nl','nb','ns','pei'].map(k=>`<path d="${L[k]}"/>`).join('')}</g>
  <g class="shoal2">${['qc','me','nl','nb','ns','pei'].map(k=>`<path d="${L[k]}"/>`).join('')}</g>
  <g filter="url(#ls)">${land('qc')}${land('me')}${land('nl')}${land('nb')}${land('ns')}${land('pei')}</g>
  <g class="paper">${['nb','ns','pei'].map(k=>`<path d="${L[k]}" fill="url(#paper)"/>`).join('')}</g>
  <text x="70" y="96" class="prov">NEW BRUNSWICK</text><text x="306" y="178" class="prov" transform="rotate(-32 306 178)">NOVA SCOTIA</text><text x="284" y="111" class="prov sm" transform="rotate(-12 284 111)">P.E.I.</text>
  <text x="58" y="24" class="nbr">QU\u00c9BEC</text><text x="22" y="200" class="nbr">MAINE</text><text x="22" y="208" class="nbr sm">U.S.A.</text><text x="392" y="22" class="nbr" text-anchor="end">NEWFOUNDLAND</text>
  <text x="270" y="44" class="sea">Gulf of St. Lawrence</text><text x="262" y="134" class="sea sm" transform="rotate(-6 262 134)">Northumberland Strait</text>
  <text x="116" y="236" class="sea" transform="rotate(-38 116 236)">Bay of Fundy</text><text x="92" y="252" class="sea">Gulf of Maine</text><text x="318" y="262" class="sea big">Atlantic Ocean</text><text x="390" y="96" class="sea sm" transform="rotate(-72 390 96)">Cabot Strait</text>
  <g class="gl">${gl}</g>${towns}
  <g class="ship" transform="translate(346,248) scale(.9)"><path d="M-8,0 L8,0 L5,4 L-5,4Z"/><path d="M0,-11 L0,0 M0,-10 L6,-2 L0,-2"/></g>
  <g class="ship" transform="translate(205,68) scale(.75)"><path d="M-8,0 L8,0 L5,4 L-5,4Z"/><path d="M0,-11 L0,0 M0,-10 L6,-2 L0,-2"/></g>
  <g transform="translate(30,266) scale(.85)" class="compass"><circle r="15"/><circle r="11" class="ci"/><path d="M0,-20 L3.5,0 L0,3 L-3.5,0Z" class="cn"/><path d="M0,20 L3.5,0 L0,-3 L-3.5,0Z"/><path d="M-20,0 L0,-2.5 L2,0 L0,2.5Z M20,0 L0,-2.5 L-2,0 L0,2.5Z" class="ce"/><text y="-23" text-anchor="middle">N</text></g>
  <g transform="translate(${W-14-MAP_KM100},${H-16})" class="scale"><rect width="${MAP_KM100/2}" height="3"/><rect x="${MAP_KM100/2}" width="${MAP_KM100/2}" height="3" class="w"/><text y="-3">0</text><text x="${MAP_KM100}" y="-3" text-anchor="end">100 km</text></g>
  <g class="lhouse" transform="translate(${MAP_LH[0]},${MAP_LH[1]})"><path d="M-2,0 L2,0 L1.2,-9 L-1.2,-9Z" fill="#fff3d6"/><rect x="-1.6" y="-11" width="3.2" height="2" fill="#e0533f"/><path d="M0,-10 L-26,-18 L-26,-2Z" class="beam"/></g>
  ${segs}${pins}<defs><radialGradient id="pbChrome" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#d7dde3"/><stop offset=".7" stop-color="#7d8791"/><stop offset="1" stop-color="#2c333a"/></radialGradient></defs>${carSvg(t)}
  <g class="clouds"><g class="cloud c1"><ellipse cx="0" cy="0" rx="22" ry="7"/><ellipse cx="10" cy="-5" rx="12" ry="7"/><ellipse cx="-9" cy="-3" rx="10" ry="6"/></g><g class="cloud c2"><ellipse cx="0" cy="0" rx="18" ry="6"/><ellipse cx="8" cy="-4" rx="10" ry="6"/></g><g class="cloud c3"><ellipse cx="0" cy="0" rx="26" ry="8"/><ellipse cx="-10" cy="-5" rx="13" ry="7"/><ellipse cx="12" cy="-4" rx="11" ry="6"/></g></g>
  <rect x="3" y="3" width="${W-6}" height="${H-6}" class="frame"/><rect x="6" y="6" width="${W-12}" height="${H-12}" class="frame in"/></svg>`}

const MAP_LH=[248,226];
const tPos=()=>{const t=tourGet();return t.pos&&tOpen(t.pos)?t.pos:t.at};
function carSvg(t){const k=tPos(),[x,y]=mapPt(k);
 // the player marker: a chrome pinball rolling from city to city
 return `<g id="tcar" transform="translate(${x.toFixed(1)},${(y-9).toFixed(1)})"><g class="carbob"><g id="tcarw">
  <ellipse cx="0" cy="9.5" rx="8.5" ry="2.2" class="cshadow"/>
  <g class="ptrail"><path d="M-9,-4 L-24,-6 M-9,0 L-28,0 M-9,4 L-24,6"/></g>
  <circle r="9" fill="url(#pbChrome)" class="pball"/>
  <g class="pspin"><path d="M-8.6,2.6 Q0,6.2 8.6,2.6" class="pseam"/></g>
  <ellipse cx="-3.2" cy="-3.6" rx="3.4" ry="2.3" fill="#fff" opacity=".9" transform="rotate(-30 -3.2 -3.6)"/>
  <circle cx="3.6" cy="4" r="1" fill="#fff" opacity=".5"/>
  <circle r="9" fill="none" class="pring"/></g></g></g>`}
function carTravel(from,to,done){const ia=TOUR_ROUTE.indexOf(from),ib=TOUR_ROUTE.indexOf(to);if(ia<0||ib<0||ia===ib){done&&done();return}
 const segs=[];if(ib>ia)for(let i=ia;i<ib;i++)segs.push([i,1]);else for(let i=ia-1;i>=ib;i--)segs.push([i,-1]);
 const parts=segs.map(([i,d])=>{const el=$('rt'+i);return{el,d,len:el?el.getTotalLength():0}}).filter(p=>p.el);const total=parts.reduce((a,p)=>a+p.len,0);if(!total){done&&done();return}
 const car=$('tcar'),cw=$('tcarw');if(!car){done&&done();return}ui.carBusy=1;car.classList.add('driving');snd('take');
 const dur=Math.max(900,total*14);let t0=null;
 const at=dist=>{let d=dist;for(const p of parts){if(d<=p.len){const L=p.d>0?d:p.len-d;return{pt:p.el.getPointAtLength(L),pt2:p.el.getPointAtLength(Math.min(p.len,Math.max(0,L+p.d*1.5)))}}d-=p.len}const p=parts[parts.length-1];const L=p.d>0?p.len:0;return{pt:p.el.getPointAtLength(L),pt2:p.el.getPointAtLength(L)}};
 const step=ts=>{if(!car.isConnected){ui.carBusy=0;return}if(t0==null)t0=ts;const k=Math.min(1,(ts-t0)/dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;const{pt,pt2}=at(total*e);
  const dx=pt2.x-pt.x,dy=pt2.y-pt.y;let a=Math.atan2(dy,dx)*180/Math.PI;const flip=dx<-0.01?-1:1;if(flip<0)a=180-a;if(a>180)a-=360;a=Math.max(-35,Math.min(35,a));
  car.setAttribute('transform',`translate(${pt.x.toFixed(1)},${(pt.y-9).toFixed(1)})`);{const sp=cw.querySelector('.pspin'),tr=cw.querySelector('.ptrail');if(sp)sp.setAttribute('transform',`rotate(${((total*e)*6.4%360).toFixed(1)})`);if(tr&&Math.abs(dx)+Math.abs(dy)>.05)tr.setAttribute('transform',`rotate(${(Math.atan2(dy,dx)*180/Math.PI).toFixed(1)})`)}
  if(k<1)requestAnimationFrame(step);else{car.classList.remove('driving');car.classList.add('arrive');setTimeout(()=>car.classList.remove('arrive'),500);ui.carBusy=0;done&&done()}};requestAnimationFrame(step)}
function levelCard(k){const t=tourGet(),c=tCity(k),cs=tourCityS(k),ph=tourPhase(k);const pl=tourTable(k).findIndex(r=>r.key==='you')+1;
 const line=ph==='season'?`League night ${cs.night+1} of ${c.nights}`+(cs.night?` \u00b7 you\u2019re ${ord(pl)}`:''):ph==='champ'?`Champion match vs ${RIVALS[c.champ].name}`:ph==='missed'?'Season over: replay to qualify':'City champion \u00b7 trophy won';
 const csBtn=k==='fct'&&(t.done||t.testAll)?`<button class="tgo2" data-h="tourcs">\u2605 Championship</button>`:'';
 return `<div class="tlevel" id="tlevel" style="--pc:${TCOL[k]}"><div class="tlvn">${TOUR_ROUTE.indexOf(k)+1}</div><div class="tlvt"><small>${esc(c.name.toUpperCase())}${cs.won?' \u00b7 \u2605':''}</small><b>${esc(c.venue)}</b><em>${line}</em></div><div class="tlvb"><button class="tgo" data-h="tourcity" data-k="${k}">Enter \u203a</button>${csBtn}</div></div>`}
function tourPin(k){if(ui.carBusy)return;const t=tourGet();
 if(!tOpen(k)){const g=document.querySelector(`.pin[data-k="${k}"]`);if(g){g.classList.remove('nope');void g.getBBox();g.classList.add('nope')}const i=TOUR_ROUTE.indexOf(k);toast(`Win ${tCity(TOUR_ROUTE[i-1]).name} to unlock ${tCity(k).name}`);return}
 const from=tPos();if(k===from){ui.tourCity=k;showHome('tourcity');$('home').scrollTop=0;return}
 const lv=$('tlevel');if(lv)lv.classList.add('away');
 carTravel(from,k,()=>{t.pos=k;tourSave();const l2=$('tlevel');if(l2){l2.outerHTML=levelCard(k)}document.querySelectorAll('.tmap .pin').forEach(g=>g.classList.toggle('here',g.dataset.k===k))})}
function tourIntro(onDone){const ov=document.createElement('div');ov.className='tintro';
 const bld=[[20,60],[34,90],[48,70],[60,120],[74,84],[88,104],[100,66],[112,140],[126,96],[140,78],[152,110],[166,88],[180,64],[194,100],[208,124],[222,82],[236,96],[250,70],[264,112],[278,86],[292,74],[306,98],[320,62],[334,88],[348,76],[362,104],[376,70]].map(([x,h])=>`<rect x="${x}" y="${420-h}" width="13" height="${h}"/>`).join('');
 const lights=Array.from({length:46},(_,i)=>`<rect x="${22+((i*37)%350)}" y="${300+((i*53)%110)}" width="2.2" height="2.6" style="animation-delay:${(i%9)*.3}s"/>`).join('');
 ov.innerHTML=`<svg viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="isky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b1a"/><stop offset=".55" stop-color="#12304a"/><stop offset="1" stop-color="#1d4a5e"/></linearGradient>
   <linearGradient id="isea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f3346"/><stop offset="1" stop-color="#04121c"/></linearGradient><radialGradient id="ichrome" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#dfe6ec"/><stop offset=".68" stop-color="#7b8894"/><stop offset="1" stop-color="#1c252d"/></radialGradient><clipPath id="iwater"><rect x="-60" y="-80" width="120" height="82"/></clipPath><radialGradient id="ifog"><stop offset="0" stop-color="#c9d6dc" stop-opacity=".95"/><stop offset="1" stop-color="#c9d6dc" stop-opacity="0"/></radialGradient></defs>
  <rect width="400" height="700" fill="url(#isky)"/>${Array.from({length:40},(_,i)=>`<circle cx="${(i*71)%400}" cy="${(i*37)%260}" r="${i%3?0.8:1.3}" class="star" style="animation-delay:${(i%7)*.4}s"/>`).join('')}
  <circle cx="352" cy="58" r="15" fill="#f4eccb" opacity=".8"/>
  <g class="icity"><g fill="#0a1a26">${bld}<path d="M150,420 L150,300 L160,288 L170,300 L170,420Z"/><rect x="155" y="270" width="10" height="20"/><circle cx="160" cy="280" r="3.5" fill="#f4eccb"/></g>
   <g class="ilights" fill="#ffd77a">${lights}</g><path d="M230,420 Q290,330 350,420" fill="none" stroke="#0a1a26" stroke-width="3"/><path d="M230,420 Q290,345 350,420" fill="none" stroke="#ffd77a55" stroke-width="1" stroke-dasharray="2 4"/>
   <g class="isign"><rect x="60" y="392" width="62" height="16" rx="3" fill="#0a1a26" stroke="#ff5aa8" stroke-width="1.3"/><text x="91" y="404" text-anchor="middle">SALTY DOG</text></g></g>
  <g class="ilh" transform="translate(300,440)"><path d="M-5,0 L5,0 L3,-26 L-3,-26Z" fill="#e6e0cf"/><rect x="-4" y="-31" width="8" height="5" fill="#e0533f"/><path d="M0,-28 L-90,-44 L-90,-12Z" class="ibeam"/></g>
  <rect y="420" width="400" height="280" fill="url(#isea)"/>
  <g class="iwaves">${Array.from({length:9},(_,i)=>`<path d="M-40,${440+i*28} q20,-6 40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0" class="iw" style="animation-duration:${5+i%3}s;opacity:${.25+i*.07}"/>`).join('')}</g>
  <g class="iboat" transform="translate(200,600)"><g class="isurf"><g class="ibob">
   <ellipse cx="0" cy="2" rx="56" ry="9" fill="#04121c" opacity=".55"/>
   <g clip-path="url(#iwater)"><circle cx="0" cy="-22" r="34" fill="url(#ichrome)"/><path d="M-30,-6 Q0,8 30,-6" fill="none" stroke="#ffffff55" stroke-width="2"/>
    <ellipse cx="-11" cy="-36" rx="11" ry="7" fill="#fff" opacity=".85" transform="rotate(-28 -11 -36)"/><circle cx="14" cy="-12" r="3" fill="#ffd77a" opacity=".7"/><path d="M-24,-44 Q-34,-26 -26,-8" fill="none" stroke="#ffffff66" stroke-width="1.5"/></g>
   <g class="iripple"><ellipse cx="0" cy="2" rx="40" ry="5" fill="none" stroke="#bfe6ee88" stroke-width="1.4"/><ellipse cx="0" cy="3" rx="58" ry="8" fill="none" stroke="#bfe6ee44" stroke-width="1.2"/></g>
   <path d="M-34,0 q8,-4 17,0 t17,0 t17,0 t17,0" fill="none" stroke="#fff3d688" stroke-width="1.6"/></g></g></g></g>
  <g class="ifog f1"><ellipse cx="120" cy="420" rx="260" ry="90" fill="url(#ifog)"/><ellipse cx="320" cy="380" rx="230" ry="80" fill="url(#ifog)"/></g>
  <g class="ifog f2"><ellipse cx="260" cy="470" rx="280" ry="100" fill="url(#ifog)"/><ellipse cx="40" cy="360" rx="200" ry="90" fill="url(#ifog)"/></g>
  <g class="ifog f3"><ellipse cx="200" cy="300" rx="320" ry="160" fill="url(#ifog)"/></g></svg>
  <div class="icap c1">Somewhere off the coast of Nova Scotia\u2026</div>
  <div class="icap c2"><b>HALIFAX</b><span>First stop on the Maritime Pinball League Tour</span></div>
  <button class="iskip">Skip \u203a</button>`;
 document.body.appendChild(ov);setTimeout(()=>snd('mb'),2600);let ended=false;
 const end=()=>{if(ended)return;ended=true;ov.classList.add('out');setTimeout(()=>{ov.remove();onDone&&onDone()},600)};
 ov.querySelector('.iskip').onclick=end;setTimeout(end,10200)}
function tourMapScreen(){const t=tourGet();const anim=t.anim;if(anim)setTimeout(()=>{if(TOUR&&TOUR.anim===anim){TOUR.anim=null;tourSave();if(ui.home==='tour'&&$('tcar')&&tPos()!==anim)tourPin(anim)}},3300);
 const won=TOUR_ROUTE.filter(k=>t.c[k]&&t.c[k].won).length;const cur=tCity(t.at),cs=tourCityS(t.at),ph=tourPhase(t.at);
 const curLine=t.done?'You conquered the Maritimes. Replay any city for fun.':ph==='season'?`League night ${cs.night+1} of ${cur.nights}`+(cs.night?` \u00b7 you\u2019re ${ord(tourTable(t.at).findIndex(r=>r.key==='you')+1)}`:''):ph==='champ'?`Champion match vs ${RIVALS[cur.champ].name}`:ph==='missed'?'Season over: replay to qualify':'City won';
 const stops=TOUR_ROUTE.map((k,i)=>{const c=tCity(k),s=t.c[k]||{},open=tOpen(k);const chip=s.won?'<i class="tchip won">TROPHY</i>':!open?'<i class="tchip">LOCKED</i>':t.at===k?'<i class="tchip cur">NOW PLAYING</i>':'<i class="tchip">OPEN</i>';
  return `<button class="tstop${open?'':' locked'}" ${open?`data-h="tourcity" data-k="${k}"`:'disabled'} style="--pc:${TCOL[k]}"><span class="tsn">${i+1}</span><span class="tst"><b>${esc(c.name)}</b><small>${open?esc(c.venue)+' \u00b7 '+c.machines.length+' machines':'Win '+esc(tCity(TOUR_ROUTE[i-1]).name)+' to unlock'}</small></span>${chip}</button>`}).join('');
 return `<div class="hw tourw"><div class="thead"><div class="tkick">MARITIME PINBALL LEAGUE</div><h1 class="tttl">City Tour</h1><div class="tsub">${t.hard?'<b class="thard">HARD MODE</b> \u00b7 ':''}${won}/4 cities \u00b7 ${TOUR_MACHINES.length} machines \u00b7 16 rivals</div>${t.titles&&t.titles.mc?`<div class="tbadge">\u265B Maritime Champion${t.titles.hard?' \u00b7 Iron Maritimer':''}</div>`:''}</div>
  <div class="tmapcard">${mapSvg(t)}${anim?`<div class="tunlock" style="--pc:${TCOL[anim]}"><small>NEW CITY UNLOCKED</small><b>${esc(tCity(anim).name)}</b></div>`:''}</div>
  ${levelCard(tPos())}${t.done&&false?`<button class="tcur" data-h="tourcs" style="--pc:#e8b84a"><span class="tcurl"><small>${csGet().stage==='won'?'CHAMPION':'FINAL STOP \u00b7 FLIPPINS'}</small><b>Maritime Championship</b><em>${({semi:'Semifinal next',out:'Replay the semifinal',final:'The final is next',lost:'Replay the final',won:'You are the Maritime Champion'})[csGet().stage]}</em></span><span class="tgo">Enter \u203a</span></button>`:false?`<button class="tcur" data-h="tourcity" data-k="${t.at}" style="--pc:${TCOL[t.at]}"><span class="tcurl"><small>NEXT UP \u00b7 ${esc(cur.name.toUpperCase())}</small><b>${esc(cur.venue)}</b><em>${curLine}</em></span><span class="tgo">Enter \u203a</span></button>`:''}
  <div class="tstops">${stops}${t.done||t.testAll?`<button class="tstop cs" data-h="tourcs" style="--pc:#e8b84a"><span class="tsn">\u2605</span><span class="tst"><b>Maritime Championship</b><small>Flippins \u00b7 8 players \u00b7 semifinal and final</small></span>${t.cs&&t.cs.stage==='won'?'<i class="tchip won">CHAMPION</i>':'<i class="tchip">OPEN</i>'}</button>`:''}</div>
  <div class="tshelf"><div class="tshl">Trophy shelf</div><div class="tshr">${TOUR_ROUTE.map(k=>trophySvg(k,!!(t.c[k]&&t.c[k].won),t.hard?'hard':'')).join('')}${trophySvg('mc',!!(t.cs&&t.cs.stage==='won'),'mcs'+(t.hard?' hard':''))}</div></div>
  <div class="tfoot"><button class="hb" data-h="testbench">Back</button><button class="lnk" data-h="tourintro">Replay the intro</button><button class="lnk" data-h="tourreset">Start the tour over</button>${ACCT.user&&ACCT.user.admin?'<button class="lnk" data-h="tourbench">Machine test bench</button>':''}</div>${tourOn()?`<div class="ttest"><span>Testing: unlock every city and the championship</span><button class="tog${t.testAll?' on':''}" data-h="tourtest">${t.testAll?'On':'Off'}</button></div>`:''}
  <p class="lbnote tsave">${SITE&&ACCT.signedIn?'Progress is saved to your account.':'Progress is saved on this device. Sign in to keep it across devices.'+signInBtn()}</p></div>`}

function tourCityHtml(){const k=ui.tourCity||tourGet().at,c=tCity(k),s=tourCityS(k),ph=tourPhase(k),t=tourGet();const ch=RIVALS[c.champ];
 const pips=Array.from({length:c.nights},(_,i)=>`<span class="tpip ${i<s.night?'done':i===s.night&&ph==='season'?'now':''}">${i+1}</span>`).join('<i class="tpl"></i>')+`<i class="tpl"></i><span class="tpip crown ${ph==='champ'?'now':s.won?'done':''}">\u265B</span>`;
 const mcard=mk=>{const m=tourMachine(mk);return `<div class="tmini era-${m.era}" style="--mc:${m.col}"><span class="tmart">${tourArt(m)}</span><span><b>${esc(m.name)}</b><small>${m.year} \u00b7 ${ERA_NAME[m.era]}</small></span></div>`};
 const saved=store.get('ln_save',null),cont=saved&&saved.tour&&saved.tour.city===k&&saved.phase!=='over';
 let cta;
 if(ph==='season'){const ms=nightMachines(c,s.night).map(tourMachine);
  cta=`<div class="tcta"><div class="tctah"><small>LEAGUE NIGHT ${s.night+1} OF ${c.nights}</small><b>Tonight: 3 games</b></div>
   <div class="tminis">${ms.map((m,i)=>`<div class="tmini era-${m.era}" style="--mc:${m.col}"><span class="tmn">${i+1}</span><span class="tmart">${tourArt(m)}</span><span><b>${esc(m.name)}</b><small>${m.year} \u00b7 ${ERA_NAME[m.era]}</small></span></div>`).join('')}</div>
   <div class="tvs"><span class="tfaces">${faceSvg('you')}${c.rivals.map(r=>faceSvg(r)).join('')}</span><span>You vs ${c.rivals.map(r=>esc(RIVALS[r].name)).join(', ')}</span></div>
   <button class="hb pri tplay" data-h="tourgo">${cont?'Continue tonight\u2019s games':'Play League Night '+(s.night+1)}</button></div>`}
 else if(ph==='champ')cta=`<div class="tcta champ"><div class="tctah"><small>YOU QUALIFIED</small><b>Champion match</b></div>
   <div class="tversus"><div>${faceSvg('you','big')}<b>${esc(tourMe())}</b></div><i>VS</i><div class="tcrown">${faceSvg(c.champ,'big')}<b>${esc(ch.name)}</b><small>${esc(c.name)} champion</small></div></div>
   <p class="tquote">\u201c${esc(ch.style)}.\u201d</p><p class="lbnote">Head to head on all ${c.machines.length} machines. Most league points takes the ${esc(c.name)} trophy.${s.tries?` Attempts so far: ${s.tries}.`:''}</p>
   <button class="hb pri tplay" data-h="tourgo">${cont?'Continue the match':s.tries?'Rematch':'Play the champion match'}</button></div>`;
 else if(ph==='missed'){const pl=tourTable(k).findIndex(r=>r.key==='you')+1;cta=`<div class="tcta"><div class="tctah"><small>SEASON OVER</small><b>You finished ${ord(pl)}</b></div><p class="lbnote">Only the top 2 qualify for the champion match. Run the season again: your rivals are waiting.</p><button class="hb pri tplay" data-h="tourreplay">Replay the season</button></div>`}
 else{const nx=TOUR_ROUTE[TOUR_ROUTE.indexOf(k)+1];cta=`<div class="tcta won"><div class="tctah"><small>CITY CHAMPION</small><b>${esc(c.name)} is yours</b></div><div class="twon">${trophySvg(k,true,'big')}</div><p class="lbnote">Won ${new Date(s.won).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}${s.tries>1?` after ${s.tries} tries`:''}.</p>${nx?`<button class="hb pri tplay" data-h="tourcity" data-k="${nx}">Next stop: ${esc(tCity(nx).name)} \u203a</button>`:'<button class="hb pri tplay" data-h="tourcs">Maritime Championship \u203a</button>'}<button class="lnk" data-h="tourreplay">Replay this season for fun</button></div>`}
 const tb=tourTable(k);const rows=tb.map((r,i)=>`<tr class="${r.key==='you'?'me':''}${i===1?' qline':''}"><td class="trk">${i+1}</td><td class="tfc">${faceSvg(r.key,'sm')}</td><td>${esc(r.name)}${i<2&&s.night>0?'<i class="tq">Q</i>':''}</td><td class="tpt">${r.pts}<small>${PTS}</small></td><td class="tsc">${PK(r.sc)}</td></tr>`).join('');
 const rv=c.rivals.map(r=>`<div class="trv">${faceSvg(r)}<span><b>${esc(RIVALS[r].name)}</b><em>${esc(RIVALS[r].style)}</em></span></div>`).join('');
 return `<div class="hw tourw tcityw" style="--pc:${TCOL[k]}"><button class="tback" data-h="tourmap">\u2039 Map</button>
  <div class="thero"><div class="tcityn">${esc(c.name.toUpperCase())}</div><div class="neon">${esc(c.venue)}</div><p>${esc(c.blurb)}</p><div class="tpips">${pips}</div></div>
  ${cta}
  <div class="tsec"><div class="tsech">Season standings<small>${s.night}/${c.nights} nights \u00b7 top 2 qualify</small></div><table class="tstand">${rows}</table></div>
  <div class="tsec"><div class="tsech">The regulars</div><div class="trvs">${rv}<div class="trv champ">${faceSvg(c.champ)}<span><b>\u265B ${esc(ch.name)}</b><em>${esc(c.name)} champion. ${esc(ch.style)}</em></span></div></div></div>
  <div class="tsec"><div class="tsech">Machines at ${esc(c.venue)}<small>you play them in league order</small></div>${barWall(c.machines.map(k=>wallEntry(tourMachine(k))),'view','venue')}</div>
  ${t.unlocked.length<2&&!s.night?'<p class="lbnote">Each league night is 3 games against the three regulars. League points add up over 3 nights (9 games). Finish top 2 and you face the city champion head to head. Beat them to move on.</p>':''}</div>`}

// ---- LN-131: other files change these values, and an imported value can't be assigned, so they call these setters
function setTour(t){TOUR=t}
export {TOUR,TOUR_ROUTE,faceSvg,nightMachines,ord,rivalKey,setTour,tCity,tourCityHtml,tourCityS,tourGet,tourHomeSub,tourIntro,tourMapScreen,tourMe,tourNew,tourOn,tourOpen,tourPhase,tourPin,tourPull,tourSave,tourTable,trophySvg};
