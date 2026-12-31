import './net/play.js'; // load order: runs after the file before it in the old app.js
import {BALLS,CFG,DEF_M,E,M,NAMES,PWN,S,SH,SHOTS,applyCfg,defCfg,mach,machToCfg,setCfg,setS,shuffle,startMachine,validCfg} from '../engine/game.ts';
import {$,KIND,PCOL,PF,PK,esc,icon,schedule,setSchedule,store} from './state.js';
import {setToast,toast} from './table/notices.js';
import {showHome} from './menus/start.js';
import {render,setRender} from './table/render.js';
// ================= Machine editor =================
const ED={mi:0,pick:null,stats:null,running:false,prog:0,paste:false};
let edSaveT=0;
function edSave(soon){clearTimeout(edSaveT);const go=()=>{try{localStorage.setItem('ln_cfg',JSON.stringify(CFG))}catch(e){}applyCfg(CFG)};if(soon)edSaveT=setTimeout(go,300);else go()}
function edGet(m,k){const [a,b]=k.split('.');return b!=null?m[a][+b]:m[a]}
function edBadge(mname,id){const st=ED.stats&&ED.stats[mname];if(!st||st[id]==null)return '';const v=st[id];const cls=v>=80?'hi':v>=40?'mid':v>=15?'lo':'vlo';return `<span class="edstat ${cls}" title="Share of bot players who completed it">${id==='jp'?v.toFixed(2)+'/player':v+'%'}</span>`}
function edCard(m,k,label,kd,extra){const o=edGet(m,k);const id=edId(m,k);const pk=ED.pick===k;
 return `<div class="edc" style="--band:${KIND[kd]}"><div class="edlab">${label}${edBadge(m.name,id)}</div>
 <div class="edtop"><input class="edname" data-edn="${k}" value="${esc(o.n)}" maxlength="28" aria-label="${label} name"><div class="edstep"><button data-ed="pts" data-k="${k}" data-d="-1" aria-label="Fewer points">\u2212</button><b>${PK(o.p)}</b><button data-ed="pts" data-k="${k}" data-d="1" aria-label="More points">+</button></div></div>
 <div class="edshots">${o.r.map((t,i)=>`<button class="eshot" data-ed="rmshot" data-k="${k}" data-i="${i}" style="--c:${SH[t].c}" aria-label="Remove ${SH[t].n}" ${o.r.length<=1?'disabled':''}>${icon(t)}<em>${SH[t].s}</em>${o.r.length>1?'<i>\u00d7</i>':''}</button>`).join('')}${o.r.length<5?`<button class="eshot add${pk?' on':''}" data-ed="pick" data-k="${k}" aria-label="Add a shot">+<em>shot</em></button>`:''}</div>
 ${pk?`<div class="edpick">${SHOTS.map(t=>`<button data-ed="addshot" data-k="${k}" data-t="${t}" style="--c:${SH[t].c}">${icon(t)}<em>${SH[t].s}</em></button>`).join('')}</div>`:''}
 ${extra||''}</div>`}
function edId(m,k){const [a,b]=k.split('.');return a==='locks'?'l'+(+b+1):a==='modes'?'m'+(+b+1):a==='powers'?m.powers[+b].pw:a}
function edMachHtml(m,mi){
 const locks=m.locks.map((o,i)=>edCard(m,'locks.'+i,`Lock step ${i+1}`,'chain',`<div class="edrow"><button class="lnk" data-ed="rmlock" data-i="${i}">Remove step</button></div>`)).join('<div class="edarr">\u25bc</div>');
 const modes=m.modes.map((o,i)=>edCard(m,'modes.'+i,`Mode ${i+1}`,'mode',`<div class="edrow"><label class="edtog"><input type="checkbox" data-ed="bx" data-i="${i}" ${o.bx?'checked':''}> 2\u00d7 ball bonus</label>${m.modes.length>1?`<button class="lnk" data-ed="rmmode" data-i="${i}">Remove mode</button>`:''}</div>`)).join('');
 return `<input class="edmname" data-edm="1" value="${esc(m.name)}" maxlength="24" aria-label="Machine name">
 <div class="edsec">Multiball chain <small>steps carry over between balls</small></div>
 ${locks}${m.locks.length?'<div class="edarr">\u25bc</div>':''}${m.locks.length<4?`<button class="edadd" data-ed="addlock">+ Add a lock step</button><div class="edarr">\u25bc</div>`:''}
 ${edCard(m,'mb','Start multiball','mbs','<div class="edhint">Also draws 3 random cards and clears warnings. Multiball lasts the rest of that ball; then the locks reset.</div>')}
 <div class="edarr">\u25bc</div>
 ${edCard(m,'jp','Jackpot (repeatable during multiball)','jp')}
 <div class="edsec">Modes <small>any time, any order</small></div>
 ${modes}${m.modes.length<3?'<button class="edadd" data-ed="addmode">+ Add a mode</button>':''}
 ${m.x3?`<div class="edsec">Triple bonus</div>${edCard(m,'x3','3\u00d7 ball bonus','mode','<div class="edhint">Unlocks after the 2\u00d7 bonus mode on the same ball. Triples that ball\u2019s bonus. Both reset each ball.</div>')}`:''}${(m.powers||[]).length?`<div class="edsec">Powers <small>once per ball</small></div>${m.powers.map((o,i)=>edCard(m,'powers.'+i,PWN[o.pw]||'Power','pw',`<div class="edhint">${({my:'Random award: draw 2, \u22121 warning, +20K bonus or a free Nudge.',kb:'Removes 2 warnings.',pf:'Objectives score double for the rest of the ball.'})[o.pw]||''}</div>`)).join('')}`:''}<div class="edsec">Extra ball</div>${edCard(m,'el','Light extra ball','eb','<div class="edhint">Step 1. Stays lit for the rest of this machine.</div>')}<div class="edarr">\u25bc</div>${edCard(m,'eb','Collect extra ball','eb','<div class="edhint">Step 2. Gives the player one more ball on this machine.</div>')}
 <div class="edsec">Finale</div>${edCard(m,'wz','Wizard Mode','wz',`<div class="edhint">Opens after multiball and ${m.modes.length===1?'the mode':m.modes.length===2?'both modes':'all '+m.modes.length+' modes'}.</div>`)}
 ${ED.stats&&ED.stats[m.name]?`<p class="edfoot">Bots average <b>${PF(+ED.stats[m.name].avg)}</b> points here, over ${ED.stats[m.name].plays} player-games.</p>`:''}
 <div class="edbtns"><button class="hb" data-ed="dupm">Duplicate machine</button>${CFG.machines.length>3?'<button class="hb" data-ed="delm">Delete machine</button>':''}<button class="hb" data-ed="resetm">Reset to default</button></div>`}
function edDeckHtml(){const d=CFG.deck;const row=(f,l,sub,min,max)=>`<div class="eddk"><span>${l}<small>${sub}</small></span><div class="edstep"><button data-ed="deck" data-f="${f}" data-d="-1" ${d[f]<=min?'disabled':''}>\u2212</button><b>${d[f]}</b><button data-ed="deck" data-f="${f}" data-d="1" ${d[f]>=max?'disabled':''}>+</button></div></div>`;
 const total=d.copies*SHOTS.length+d.nudge+d.lazarus+d.ret;
 return `<div class="edsec">Deck <small>${total} cards</small></div>
 ${row('copies','Copies of each shot',`${SHOTS.length} shots`,3,12)}${row('nudge','Nudge','wild',0,10)}${row('lazarus','Lazarus','\u22122 warnings',0,10)}${row('ret','Return Lane','\u22121 warning',0,10)}
 <div class="edsec">Players</div>${row('hand','Hand size','refill to',4,8)}${row('balls','Balls per machine','plus extra balls',2,5)}
 <p class="edfoot">Pop Bumpers add 2 warnings; Spinner, Drop Targets and Orbits add 1. A Nudge or Lazarus taken from the Market costs 2 draws.</p>`}
function editorHtml(){
 const tabs=CFG.machines.map((m,i)=>`<button class="${ED.mi===i?'on':''}" data-ed="tab" data-i="${i}">${esc(m.name)}</button>`).join('')+`<button class="${ED.mi==='deck'?'on':''}" data-ed="tab" data-i="deck">Deck &amp; rules</button>`;
 const body=ED.mi==='deck'?edDeckHtml():edMachHtml(CFG.machines[ED.mi],ED.mi);
 return `<div class="hw edw"><div class="edhead"><button class="hb edback" data-ed="back">\u2039 Menu</button><h1 class="ttl">Machine editor</h1></div>
 <p class="sub">Edits save on this phone and apply to your next game. Online, everyone plays the host's machines.</p>
 <div class="edtabs">${tabs}</div>
 <button class="hb pri" data-ed="test" ${ED.running?'disabled':''}>${ED.running?`Testing\u2026 ${ED.prog}%`:'Test with bots'}<small>${ED.running?'':'60 quick nights'}</small></button>
 ${body}
 <div class="edsec">Share or back up</div>
 <div class="edbtns"><button class="hb" data-ed="copy">Copy settings</button><button class="hb" data-ed="paste">Paste settings</button></div>
 ${ED.paste?`<textarea id="edpaste" class="namein edta" placeholder="Paste settings here"></textarea><div class="edbtns"><button class="hb pri" data-ed="pastego">Load these settings</button><button class="hb" data-ed="pastecancel">Cancel</button></div>`:''}
 <button class="hb edreset" data-ed="resetall">Reset everything to default</button></div>`}
function edRender(){const y=$('home').scrollTop;showHome('editor');$('home').scrollTop=y}
function edChanged(m){if(ED.stats&&m)delete ED.stats[m.name];edSave()}
function edClick(b){const a=b.dataset.ed,k=b.dataset.k,i=+b.dataset.i;const m=typeof ED.mi==='number'?CFG.machines[ED.mi]:null;
 if(a==='back'){ED.pick=null;showHome('main');return}
 if(a==='tab'){ED.mi=b.dataset.i==='deck'?'deck':i;ED.pick=null;showHome('editor');$('home').scrollTop=0;return}
 if(a==='pick'){ED.pick=ED.pick===k?null:k;edRender();return}
 if(a==='addshot'){const o=edGet(m,k);if(o.r.length<5)o.r.push(b.dataset.t);if(o.r.length>=5)ED.pick=null;edChanged(m);edRender();return}
 if(a==='rmshot'){const o=edGet(m,k);if(o.r.length>1)o.r.splice(i,1);edChanged(m);edRender();return}
 if(a==='pts'){const o=edGet(m,k);o.p=Math.max(1,Math.min(100,o.p+(+b.dataset.d)));edChanged(m);edRender();return}
 if(a==='addlock'){const n=m.locks.length;m.locks.push({n:'Lock '+(n+1),r:m.locks.length?m.locks[n-1].r.slice(0,3):['SC','LR'],p:Math.min(60,4+2*n)});edChanged(m);edRender();return}
 if(a==='rmlock'){m.locks.splice(i,1);edChanged(m);edRender();return}
 if(a==='addmode'){m.modes.push({n:'New mode',r:['LO','RO','SP'],p:6,bx:false});edChanged(m);edRender();return}
 if(a==='rmmode'){if(m.modes.length>1)m.modes.splice(i,1);edChanged(m);edRender();return}
 if(a==='bx'){m.modes[i].bx=b.checked;edChanged(m);return}
 if(a==='dupm'){const c=JSON.parse(JSON.stringify(m));c.name=(m.name+' copy').slice(0,24);CFG.machines.push(c);ED.mi=CFG.machines.length-1;edSave();showHome('editor');$('home').scrollTop=0;return}
 if(a==='delm'){if(CFG.machines.length>3&&confirmDel()){CFG.machines.splice(ED.mi,1);ED.mi=0;edSave();showHome('editor')}return}
 if(a==='resetm'){const d=DEF_M.find(x=>x.name===m.name)||DEF_M[Math.min(ED.mi,DEF_M.length-1)];CFG.machines[ED.mi]=machToCfg(d);edChanged(m);edRender();toast('Machine reset');return}
 if(a==='deck'){const f=b.dataset.f,lim={copies:[3,12],nudge:[0,10],lazarus:[0,10],ret:[0,10],hand:[4,8],balls:[2,5]}[f];CFG.deck[f]=Math.max(lim[0],Math.min(lim[1],CFG.deck[f]+(+b.dataset.d)));ED.stats=null;edSave();edRender();return}
 if(a==='copy'){const txt=JSON.stringify(CFG);if(navigator.clipboard)navigator.clipboard.writeText(txt).then(()=>toast('Settings copied. Paste them to Claude or a friend.'),()=>{ED.paste=true;edRender();setTimeout(()=>{const t=$('edpaste');if(t){t.value=txt;t.select()}},0)});else{ED.paste=true;edRender();setTimeout(()=>{const t=$('edpaste');if(t){t.value=txt;t.select()}},0)}return}
 if(a==='paste'){ED.paste=true;edRender();setTimeout(()=>$('edpaste')&&$('edpaste').focus(),0);return}
 if(a==='pastecancel'){ED.paste=false;edRender();return}
 if(a==='pastego'){let c=null;try{c=JSON.parse($('edpaste').value)}catch(e){}if(!validCfg(c)){toast('Those settings didn\u2019t look right');return}setCfg(c);applyCfg(c);edSave();ED.paste=false;ED.stats=null;ED.mi=0;showHome('editor');toast('Settings loaded');return}
 if(a==='resetall'){if(!window.confirm||window.confirm('Reset all machines and deck settings to the defaults?')){setCfg(defCfg());edSave();ED.stats=null;ED.mi=0;showHome('editor');toast('Back to the default machines')}return}
 if(a==='test'){edTest();return}}
function confirmDel(){return !window.confirm||window.confirm('Delete this machine?')}
// bots-only test nights, run in small chunks so the screen stays responsive
function edTest(N=60){
 if(ED.running)return;edSave();ED.running=true;ED.prog=0;edRender();
 const keep={S,render,toast,schedule,set:store.set};let pending=null;
 setRender(function(){});setToast(function(){});setSchedule(function(f){pending=f});store.set=function(){};
 const acc={};const tally=()=>{const m=mach();const a=acc[m.name]=acc[m.name]||{plays:0,pts:0,jp:0,c:{}};
  for(const p of S.players){a.plays++;a.pts+=p.ms;for(const o of m.obj){if(!o.jp&&(p.done[o.id]||p.ever&&p.ever[o.id]||o.mb&&p.mbCount))a.c[o.id]=(a.c[o.id]||0)+1}a.jp+=p.jpN||0}};
 const _c=E.complete;E.complete=function(p,o){const r=_c(p,o);if(r&&o.jp)p.jpN=(p.jpN||0)+1;return r};
 let n=0;
 const finish=()=>{setS(keep.S);setRender(keep.render);setToast(keep.toast);setSchedule(keep.schedule);store.set=keep.set;E.complete=_c;
  ED.stats={};for(const k in acc){const a=acc[k];const st={plays:a.plays,avg:(a.pts/a.plays).toFixed(1),jp:a.jp/a.plays};for(const id in a.c)st[id]=Math.round(100*a.c[id]/a.plays);
   const m=M.find(x=>x.name===k);if(m)m.obj.forEach(o=>{if(!o.jp&&st[o.id]==null)st[o.id]=0});ED.stats[k]=st}
  ED.running=false;edRender();toast('Test done: '+N+' bot nights')};
 const chunk=()=>{try{const t0=Date.now();
  while(n<N&&Date.now()-t0<40){
   setS({phase:'play',order:shuffle(M.map((_,i)=>i)).slice(0,3),mi:-1,players:[],log:[],deck:[],disc:[],row:[],lane:[],laneV:[],cur:0,takes:0,warn:0,pot:0,flips:0,sel:[],tut:false,tutSeen:{}});
   NAMES.slice(1,4).forEach((nm,i)=>S.players.push({name:nm,color:PCOL[i],bot:true,lp:0,wins:0,hand:[],ms:0,done:{},mbLeft:0,ballsLeft:BALLS,taken:0}));
   pending=null;startMachine();let g=0;
   while(S.phase!=='over'&&g<100000){g++;if(S.phase==='between'){tally();S.players.forEach(p=>p.jpN=0);startMachine();continue}const f=pending;pending=null;if(f)f();else break}
   if(S.phase==='over')tally();n++}
  ED.prog=Math.round(100*n/N);const btn=document.querySelector('[data-ed="test"]');if(btn)btn.firstChild.textContent=`Testing\u2026 ${ED.prog}%`;
  if(n<N)setTimeout(chunk,0);else finish()}catch(e){console.error(e);finish();toast('Test stopped: '+e.message)}};
 setTimeout(chunk,30)}

export {ED,edChanged,edClick,edGet,edSave,editorHtml};
