import type { GameState, Player, Objective, Machine, Card } from './types.ts';

const SH={
 LO:{n:'Left Orbit',s:'L Orbit',c:'#86a4e6'},RO:{n:'Right Orbit',s:'R Orbit',c:'#6bbcca'},
 LR:{n:'Left Ramp',s:'L Ramp',c:'#8fc076'},RR:{n:'Right Ramp',s:'R Ramp',c:'#bfc96c'},
 SC:{n:'Scoop',s:'Scoop',c:'#b9a3ff'},DT:{n:'Drop Targets',s:'Drops',c:'#ff9e5e'},
 SP:{n:'Spinner',s:'Spinner',c:'#ecc15a'},PB:{n:'Pop Bumpers',s:'Pops',c:'#f0847a'},
 CB:{n:'Captive Ball',s:'Captive',c:'#e79bc3'},NU:{n:'Nudge',s:'Nudge',c:'#c9bba8',a:'Wild: counts as any one shot in a set'},
 LZ:{n:'Lazarus',s:'Lazarus',c:'#7fd1b9',a:'Play any time to remove 2 warnings'},
 RL:{n:'Return Lane',s:'Return',c:'#9fd27a',a:'Play any time to remove 1 warning'},
 TL:{n:'Top Lanes',s:'Top Lanes',c:'#f2cf63'},ST:{n:'Standup Targets',s:'Standups',c:'#ff8fb1'},
 KH:{n:'Kickout Hole',s:'Kickout',c:'#a98cff'},BT:{n:'Bullseye Target',s:'Bullseye',c:'#ffb13d'},
 MG:{n:'Magnet',s:'Magnet',c:'#ff6b6b'},UF:{n:'Upper Flipper',s:'Upper Flip',c:'#8fe388'},
 TY:{n:'Toy',s:'Toy',c:'#ffa35c'},SW:{n:'Subway',s:'Subway',c:'#93a6bd'},
 // new cards go at the END: the wire format numbers cards by their place in this list
 IL:{n:'Inline Drops',s:'Inline',c:'#7cc3e6'},CR:{n:'Centre Ramp',s:'C Ramp',c:'#a08cf0'}};
const SHOTS=['LO','LR','SC','SP','CB','DT','PB','RR','RO'];
// Kickout (KH) folded into Scoop and Subway (SW) retired, Dec 23. Both stay in SH so the wire format and old saves keep their letters; no machine deals them.
const ORDER=[...SHOTS,'IL','CR','TL','ST','BT','MG','UF','TY','NU','RL','LZ'];
const BASE_WARN={PB:2,SP:1,DT:1,LO:1,RO:1};
const WARN: Record<string,number>={...BASE_WARN};
const SPECIAL=['NU','LZ','RL'];
let COPIES=7,N_NU=5,N_LZ=4,N_RL=5,HAND=6,LIMIT=8,BALLS=3;
const LPT={1:[0],2:[3,1],3:[7,4,1],4:[7,5,3,1]};
const COLS=['#7cc4c8','#e7b84a','#b9a3ff','#f0847a'];
const NAMES=['You','Ace','Rookie','Wizard'];
const BOLD={Ace:.35,Rookie:.12,Wizard:.6};
const DEF_M=[
{name:'Haunted Lighthouse',obj:[
 {id:'l1',lock:1,n:'Lock ball 1',r:['SC','LR'],p:2},
 {id:'l2',lock:1,n:'Lock ball 2',r:['SC','LR','DT'],p:3,after:'l1'},
 {id:'mb',n:'Start multiball',r:['RR','LO','SC'],p:5,after:'l2',mb:1},
 {id:'jp',n:'Jackpot',r:['LR','RR'],p:15,jp:1},
 {id:'m1',n:'Lantern Mode',r:['LO','RO','LO','RO'],p:8,skill:1},
 {id:'m2',n:'Shipwreck',bx:1,r:['DT','DT','PB'],p:6},
 {id:'x3',n:'Ghost Ship',bx:3,after:'m2',r:['DT','DT','PB','CB'],p:4},
 {id:'el',n:'Light extra ball',r:['PB','SP'],p:2,el:1},
 {id:'eb',n:'Collect extra ball',r:['CB','PB','LO'],p:3,eb:1,after:'el'},
 {id:'my',n:'Mystery',pw:'my',r:['SC','PB'],p:1},
 {id:'kb',n:'Light kickback',pw:'kb',r:['LO','DT'],p:1},
 {id:'wz',n:'Beacon of Doom',r:['LO','LR','RR','RO'],p:50,needs:['mb','m1','m2']}]},
{name:'Kraken Cruise',obj:[
 {id:'mb',n:'Lock a tentacle',r:['CB','SP','LO'],p:3,mb:1,slock:3},
 {id:'jp',n:'Ink Jackpot',r:['RR','SC'],p:15,jp:1},
 {id:'m1',n:'Port of Call',bx:1,r:['LR','RR','SC'],p:7},
 {id:'x3',n:"Captain's Bounty",bx:3,after:'m1',r:['LR','RR','SC','LO'],p:4},
 {id:'m2',n:'Whirlpool',r:['SP','PB','PB'],p:6,skill:1},
 {id:'el',n:'Light extra ball',r:['DT','DT'],p:2,el:1},
 {id:'eb',n:'Collect extra ball',r:['DT','CB','RR'],p:3,eb:1,after:'el'},
 {id:'my',n:'Mystery',pw:'my',r:['SC','CB'],p:1},
 {id:'pf',n:'2\u00d7 Playfield',pw:'pf',r:['RR','LO','SP'],p:2},
 {id:'wz',n:"Davy Jones' Locker",r:['CB','SC','LR','RO'],p:50,needs:['mb','m1','m2']}]},
{name:'Disco Inferno',obj:[
 {id:'l1',lock:1,n:'Light the floor',r:['SP','PB'],p:2},
 {id:'l2',lock:1,n:'Dance-off',r:['SP','LR','RO'],p:3,after:'l1'},
 {id:'mb',n:'Disco multiball',r:['SC','RR','LO'],p:5,after:'l2',mb:1},
 {id:'jp',n:'Mirror Ball Jackpot',r:['SP','CB'],p:15,jp:1},
 {id:'m1',n:'Strobe Mode',bx:1,r:['PB','DT','DT'],p:6},
 {id:'x3',n:'Strobe Overdrive',bx:3,after:'m1',r:['PB','DT','DT','SP'],p:4},
 {id:'m2',n:'Soul Train',r:['LR','RR','LR','RR'],p:8,skill:1},
 {id:'el',n:'Light extra ball',r:['DT','CB'],p:2,el:1},
 {id:'eb',n:'Collect extra ball',r:['SC','DT','LR'],p:3,eb:1,after:'el'},
 {id:'my',n:'Mystery',pw:'my',r:['SC','SP'],p:1},
 {id:'pf',n:'2\u00d7 Playfield',pw:'pf',r:['LR','PB','RO'],p:2},
 {id:'wz',n:'Saturday Night',r:['SP','LO','RO','SC'],p:50,needs:['mb','m1','m2']}]},
{name:'Space Cowboy',obj:[
 {id:'mb',n:'Cosmic stampede',r:['LR','LR','LR','LR','LR'],p:10,mb:1},
 {id:'jp',n:'Stampede Jackpot',r:['CB','LR'],p:15,jp:1},
 {id:'m1',n:'Lasso Mode',r:['RO','RO','SP'],p:6,skill:1},
 {id:'m2',n:'Asteroid Rustlers',bx:1,r:['DT','PB','SP'],p:7},
 {id:'x3',n:'Meteor Shower',bx:3,after:'m2',r:['DT','PB','SP','RO'],p:4},
 {id:'el',n:'Light extra ball',r:['CB','PB'],p:2,el:1},
 {id:'eb',n:'Collect extra ball',r:['CB','CB','RO'],p:3,eb:1,after:'el'},
 {id:'my',n:'Mystery',pw:'my',r:['SC','DT'],p:1},
 {id:'kb',n:'Light kickback',pw:'kb',r:['RO','DT'],p:1},
 {id:'wz',n:'Final Frontier',r:['LO','RR','SC','DT'],p:50,needs:['mb','m1','m2']}]}];
// Scores are kept in small units; each unit is worth 10,000 points on the classic machines. Tour machines show
// scores the way their era did: an old electromechanical game rolls past 100,000, a modern one runs into the hundreds of millions.
const PU=10000;
export const ERA_UNIT:any={em:1000,ss:10000,dmd:50000,modern:250000};
export const unitOf=(m:any)=>(m&&ERA_UNIT[m.era])||PU;
const curU=()=>(S&&S.cm)?unitOf(S.cm):PU;
const fmtK=(v:number)=>v>=1e9?(+(v/1e9).toFixed(2))+'B':v>=1e6?(+(v/1e6).toFixed(2))+'M':v>=1000?(+(v/1000).toFixed(1))+'K':String(v);
// low digits for looks: real machines score 10s from every switch. Same score -> same digits everywhere; never affects ranking.
const dust=(n:number,u:number)=>{if(n<=0||u<100)return 0;let h=Math.imul(n,2654435761)>>>0;h=(h^(h>>>13))>>>0;h=Math.imul(h,1274126177)>>>0;h=(h^(h>>>16))>>>0;return (h%(u/10))*10};
// flips score quarter units (Dec 23). The low 'dust' digits stay under a quarter unit so a bigger score always shows bigger
const PF=(n:number,u?:number)=>{const U=u||curU(),q=Math.round(n*4)/4,i=Math.round(q*4);return (q*U+(U>=400?Math.floor(dust(i,U)/50)*10:0)).toLocaleString('en-US')};
const PK=(n:number,u?:number)=>fmtK(Math.round(n*4)/4*(u||curU()));
const PWD={my:'random award \u00b7 once a ball',kb:'\u22122 warnings \u00b7 once a ball',pf:'double points this ball'};
const PWN={my:'Mystery',kb:'Light kickback',pf:'2\u00d7 Playfield'};
const BXM=o=>o.bx>=3?o.bx:o.bx?2:1;
// what an objective is worth right now: hurry-ups lose value every flip, frenzies grow with every hit this ball
// v0.58 jackpots multiply (Sam): each jackpot in a multiball is worth 1x, 2x ... 5x its base; each super goes up 1x too
const curVal=(p,o)=>{if(o.jp)return o.p*jpMult(o);if(o.hup){const t=(S.hu||{})[o.id];const el=t==null?0:Math.max(0,(S.flips||0)-t);return Math.max(o.hup.min||2,o.hup.from-o.hup.drop*el)}if(o.fz)return o.p*(1+((S.fz||{})[o.id]||0));return o.p};
const kind=o=>o.pw?'pw':o.jp?'jp':o.mb?'mbs':/^l\d/.test(o.id)?'chain':o.eb||o.el?'eb':o.needs?'wz':'mode';
// ---- machine config (editable in the Machine editor; saved per device)
function machToCfg(m){const g=id=>m.obj.find(o=>o.id===id);const cp=(o,x?)=>Object.assign({n:o.n,r:o.r.slice(),p:o.p},x||{});
 return{name:m.name,locks:m.obj.filter(o=>/^l\d/.test(o.id)).map(cp),mb:cp(g('mb'),g('mb').slock?{slock:g('mb').slock}:null),jp:cp(g('jp')),modes:m.obj.filter(o=>/^m\d/.test(o.id)).map(o=>Object.assign(cp(o),{bx:!!o.bx},o.skill?{skill:1}:{})),el:cp(g('el')),eb:cp(g('eb')),x3:g('x3')?cp(g('x3')):null,powers:m.obj.filter(o=>o.pw).map(o=>Object.assign(cp(o),{pw:o.pw})),wz:cp(g('wz'))}}
function cfgToMach(c){const obj=[];const cp=(o,x?)=>Object.assign({n:String(o.n||'Objective').slice(0,28),r:o.r.filter(t=>SH[t]).slice(0,5),p:Math.max(1,Math.min(100,+o.p||1))},x);
 c.locks.forEach((o,i)=>obj.push(cp(o,i?{id:'l'+(i+1),lock:1,after:'l'+i}:{id:'l1',lock:1})));
 obj.push(cp(c.mb,Object.assign(c.locks.length?{id:'mb',after:'l'+c.locks.length,mb:1}:{id:'mb',mb:1},c.mb.slock?{slock:Math.max(2,Math.min(5,c.mb.slock|0))}:{})));
 obj.push(cp(c.jp,{id:'jp',jp:1}));
 c.modes.forEach((o,i)=>obj.push(cp(o,Object.assign(o.bx?{id:'m'+(i+1),bx:1}:{id:'m'+(i+1)},o.skill?{skill:1}:{}))));
 if(c.x3){const bi=c.modes.findIndex(o=>o.bx);obj.push(cp(c.x3,bi>=0?{id:'x3',bx:3,after:'m'+(bi+1)}:{id:'x3',bx:3}))}(c.powers||[]).filter(o=>o&&PWN[o.pw]).forEach(o=>{if(!obj.some(q=>q.id===o.pw))obj.push(cp(o,{id:o.pw,pw:o.pw}))});obj.push(cp(c.el,{id:'el',el:1}));obj.push(cp(c.eb,{id:'eb',eb:1,after:'el'}));
 obj.push(cp(c.wz,{id:'wz',needs:['mb',...c.modes.map((_,i)=>'m'+(i+1))]}));
 obj.forEach(o=>{if(!o.r.length)o.r=['SC']});return{name:String(c.name||'Machine').slice(0,24),obj}}
const DEF_DECK={copies:7,nudge:5,lazarus:3,ret:5,hand:6,balls:3};
const defCfg=()=>({v:7,deck:Object.assign({},DEF_DECK),machines:DEF_M.map(machToCfg)});
let CFG=defCfg(),M=DEF_M;
function migCfg(c){if(c&&c.v===1&&Array.isArray(c.machines)){c.machines.forEach(m=>{if(!m)return;(m.locks||[]).forEach((o,i)=>{if(o&&o.p===(i?6:4))o.p=i?3:2});if(m.mb&&m.mb.p===8)m.mb.p=5;if(m.jp&&m.jp.p===8)m.jp.p=15;if(m.wz&&m.wz.p===25)m.wz.p=50});c.v=2}
 if(c&&c.v===2&&Array.isArray(c.machines)){c.machines.forEach((m,i)=>{if(!m||m.el)return;const d=DEF_M.find(x=>x.name===m.name)||DEF_M[i%DEF_M.length];const del=d.obj.find(o=>o.id==='el'),deb=d.obj.find(o=>o.id==='eb');m.el={n:del.n,r:del.r.slice(),p:del.p};if(m.eb&&m.eb.n==='Extra ball'){m.eb.n=deb.n;if(m.eb.r.join()===(({'Haunted Lighthouse':'CB,PB,SP','Kraken Cruise':'DT,DT,DT','Disco Inferno':'SC,DT,CB','Space Cowboy':'CB,CB'})[m.name]||'')){m.eb.r=deb.r.slice()}}});c.v=3}
 if(c&&c.v===3&&Array.isArray(c.machines)){c.machines.forEach((m,i)=>{if(!m||m.x3)return;const d=DEF_M.find(x=>x.name===m.name)||DEF_M[i%DEF_M.length];const x=d.obj.find(o=>o.id==='x3');m.x3={n:x.n,r:x.r.slice(),p:x.p}});c.v=4}
 if(c&&c.v===4&&Array.isArray(c.machines)){if(c.deck&&c.deck.lazarus===4)c.deck.lazarus=3;c.machines.forEach((m,i)=>{if(!m)return;const d=DEF_M.find(x=>x.name===m.name);const dc=d?machToCfg(d):null;
  if(!m.powers)m.powers=dc?dc.powers:[];
  if(dc&&m.name==='Space Cowboy'&&m.locks.length===2&&m.locks[0].n==='Corral 1'&&m.mb&&m.mb.n==='Cosmic stampede'&&m.mb.r.join()==='LO,RO,RR'){m.locks=[];m.mb=dc.mb}
  (m.modes||[]).forEach(o=>{if(o.n==='Lantern Mode'&&o.r.join()==='LO,RO,SP'){o.r=['LO','RO','LO','RO'];o.p=8}if(o.n==='Soul Train'&&o.r.join()==='LO,LR,RR'){o.r=['LR','RR','LR','RR'];o.p=8}})});c.v=5}
 if(c&&c.v===5&&Array.isArray(c.machines)){c.machines.forEach(m=>{if(m&&m.name==='Kraken Cruise'&&m.locks&&m.locks.length===2&&m.locks[0].n==='Grab tentacle 1'&&m.mb&&m.mb.n==='Release the Kraken'){m.locks=[];m.mb={n:'Lock a tentacle',r:['CB','SP','LO'],p:3,slock:3}}});c.v=6}
 if(c&&c.v===6&&Array.isArray(c.machines)){const SK={'Haunted Lighthouse':'Lantern Mode','Kraken Cruise':'Whirlpool','Disco Inferno':'Soul Train','Space Cowboy':'Lasso Mode'};c.machines.forEach(m=>{if(!m||!m.modes)return;const o=m.modes.find(x=>x.n===SK[m.name]);if(o)o.skill=1});c.v=7}return c}
function validCfg(c){try{c=migCfg(c);return c&&c.v===7&&Array.isArray(c.machines)&&c.machines.length>=3&&c.machines.every(m=>m&&Array.isArray(m.locks)&&Array.isArray(m.modes)&&m.modes.length>=1&&m.mb&&m.jp&&m.el&&m.eb&&m.wz)}catch(e){return false}}
function applyCfg(c){if(!validCfg(c))c=defCfg();CFG=c;M=c.machines.map(cfgToMach);const d=Object.assign({},DEF_DECK,c.deck||{});
 COPIES=d.copies;N_NU=d.nudge;N_LZ=d.lazarus;N_RL=d.ret;HAND=d.hand;BALLS=d.balls;LIMIT=Math.max(8,HAND+2)}
const fmt=x=>Math.round(x*10)/10;
export let S: GameState = {phase:'setup'} as GameState;
export function setS(v: GameState){S=v;syncRules()}
// A machine with its own deck (City Tour) brings its own warning values and shot list.
function syncRules(){const dk=S&&S.cm&&S.cm.deck;for(const k in WARN)delete WARN[k];Object.assign(WARN,dk?dk.warn:BASE_WARN)}
const curShots=()=>{const dk=S&&S.cm&&S.cm.deck;return dk?Object.keys(dk.cards).filter(k=>!SPECIAL.includes(k)):SHOTS};
export function setCfg(v){CFG=v}
const mach=()=>S.cm||M[S.order[S.mi]];
const objById=id=>mach().obj.find(o=>o.id===id);
const cur=()=>S.players[S.cur];
// Random numbers: seeded per game when S.rs is set (daily challenge: everyone gets the same shuffles), otherwise Math.random.
function rnd(){if(S&&typeof S.rs==='number'){S.rs=(S.rs+0x6D2B79F5)|0;let t=S.rs;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}return Math.random()}
export function seedOf(str){let h=2166136261;for(const c of String(str)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h|0}
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function newDeck(){const d=[];const dk=S.cm&&S.cm.deck;if(dk){for(const k in dk.cards)for(let i=0;i<dk.cards[k];i++)d.push(k);return shuffle(d)}for(const k of SHOTS)for(let i=0;i<COPIES;i++)d.push(k);for(let i=0;i<N_NU;i++)d.push('NU');for(let i=0;i<N_LZ;i++)d.push('LZ');for(let i=0;i<N_RL;i++)d.push('RL');return shuffle(d)}
function deal1(){if(!S.deck.length){if(!S.disc.length)return null;S.deck=shuffle(S.disc);S.disc=[]}return S.deck.pop()}
function sortHand(p){p.hand.sort((a,b)=>ORDER.indexOf(a)-ORDER.indexOf(b))}
function log(t){S.log.unshift(t);S.log=S.log.slice(0,4)}
const gain=n=>Math.ceil(n/3);
const syncPot=()=>{S.pot=(S.laneV||[]).reduce((a,b)=>a+b,0)+(S.kept||0);const m=(S.cm&&+S.cm.bmax)||0;S.atMax=m&&S.pot>=m-1e-9?1:0};
const potAll=()=>S.pot/(1-(S.flipNow||0));
// Bonus max (Sam, Dec 24): older machines cap the ball bonus (before the multiplier), like a real bonus ladder that tops out.
// Bonus past the cap is wasted (the score-now quarter of a flip still scores). collect:1 empties the bonus so it can build again.
const bmaxOf=()=>(S&&S.cm&&+S.cm.bmax)||0;
const bonusRoom=(v:number)=>{const m=bmaxOf();if(!m||v<=0)return v;const r=Math.max(0,m-(S.pot||0));const got=Math.min(v,r);if(got<v){S.wasted=(S.wasted||0)+(v-got);if(r>0)log(`Bonus max! This ball's bonus is capped at ${PK(m)}`)}return got};
const addKept=(v:number)=>{syncPot();S.kept=(S.kept||0)+bonusRoom(v);syncPot()}; // for bot risk choices: the bonus as it would be without the score-now split
const busy=()=>!!(S.lzAsk||S.trim>0);
const canPlay=()=>!busy()&&!S.tilted&&(S.anyTime||!(S.flips>0&&!S.drained));
const modeB=o=>S.modeBonus&&/^m\d/.test(o.id)?Math.round(o.p*.43):0;
const cardsOf=p=>p.hand.map((c,i)=>({z:'h',i,c})).concat(S.cur===S.players.indexOf(p)?S.lane.map((c,i)=>({z:'l',i,c})):[]);
const needDone=(p,x)=>x==='mb'?(p.mbCount||0)>0:!!(p.done[x]||(p.ever&&p.ever[x]));
// ---- step rows (v0.58, design guide "Step rows: rules for building objectives"). Rows come from the data, never from id names:
// a row is a start objective plus everything linked to it by `after`; a multiball row also takes every jackpot linked to one of
// its multiballs (jpOf; a jackpot without jpOf belongs to the machine's first multiball), jackpots before supers.
// The board, the step headers, the multiball reset and the checks all use this one list.
const firstMb=(m:any)=>{const x=(m&&m.obj||[]).find(o=>o.mb);return x?x.id:null};
const jpOfIn=(m:any,o:any)=>o.jpOf||firstMb(m);
const jpOfO=(o:any)=>jpOfIn(mach(),o);
const ROWS=new WeakMap();
export function rowsOf(m:any){
 if(!m||!Array.isArray(m.obj))return [];if(ROWS.has(m))return ROWS.get(m);
 const ob=m.obj,by:any={};ob.forEach(o=>{by[o.id]=o});const steps=ob.filter(o=>!o.jp),placed=new Set(),rows:any[]=[];
 const kids=id=>steps.filter(o=>o.after===id&&!placed.has(o.id));
 const isHead=o=>!o.after||!by[o.after]||by[o.after].jp;
 const jpT=o=>ob.some(x=>x.jp&&x.jpOf===o.id); // a wizard multiball (v0.58): jackpots that point at the wizard
 const build=h=>{const st=[h];placed.add(h.id);let c=h,k;while((k=kids(c.id)).length&&st.length<12){c=k[0];placed.add(c.id);st.push(c)}
  const mbs=st.filter(o=>o.mb||jpT(o)).map(o=>o.id);const wz=st.find(o=>o.needs&&!o.mini&&jpT(o))||null;const jps=mbs.length?ob.filter(o=>o.jp&&mbs.includes(jpOfIn(m,o))).sort((a,b)=>(a.sj?1:0)-(b.sj?1:0)):[];jps.forEach(o=>placed.add(o.id));
  rows.push({key:h.id,steps:st,jps,all:st.concat(jps),mb:mbs.length>0&&!wz,mbs,wz})};
 for(const h of steps)if(!placed.has(h.id)&&isHead(h)&&(h.mb||jpT(h)||kids(h.id).length))build(h);
 // a second child of one parent (branching breaks rule 4; the checks flag it) still shows, as its own row
 for(let g=0;g<20;g++){const h=steps.find(o=>!placed.has(o.id)&&o.after&&placed.has(o.after));if(!h)break;build(h)}
 ROWS.set(m,rows);return rows}
// the row an objective is in (null: a single tile)
export function rowOf(m:any,id:string){return rowsOf(m).find(r=>r.all.some(o=>o.id===id))||null}
// automatic machine check (rule 7): every after / jpOf resolves, no loops, no branching, jackpots point at a multiball,
// rows of at most five steps (long rows are listed as warnings)
export function checkMachine(m:any){const err:string[]=[],warn:string[]=[],ob=m.obj||[],by:any={};
 ob.forEach(o=>{if(by[o.id])err.push(`${m.name}: two objectives with id ${o.id}`);by[o.id]=o});
 for(const o of ob){if(o.after&&!by[o.after])err.push(`${m.name}: ${o.id} after ${o.after}, which doesn't exist`);
  if(o.after&&by[o.after]&&by[o.after].jp)err.push(`${m.name}: ${o.id} comes after a jackpot`);
  if(o.jpOf&&!(by[o.jpOf]&&(by[o.jpOf].mb||by[o.jpOf].needs)))err.push(`${m.name}: jackpot ${o.id} jpOf ${o.jpOf}, which is not a multiball or a wizard`);
  if(o.jp&&!jpOfIn(m,o))err.push(`${m.name}: jackpot ${o.id} has no multiball`);
  if(o.jp&&o.after)err.push(`${m.name}: jackpot ${o.id} uses after (jackpots link with jpOf)`);
  for(const x of o.needs||[])if(x!=='mb'&&!by[x])err.push(`${m.name}: ${o.id} needs ${x}, which doesn't exist`);
  let c=o,n=0;while(c&&c.after&&n<50){c=by[c.after];n++;if(c===o){err.push(`${m.name}: ${o.id} is in a loop of after links`);break}}}
 for(const o of ob)if(o.lock){let c=ob.find((x:any)=>x.after===o.id),n=0;while(c&&!c.mb&&n<20){c=ob.find((x:any)=>x.after===c.id);n++}if(!c||!c.mb)err.push(`${m.name}: lock ${o.id} doesn't lead to a multiball`)}
 const kidN:any={};ob.forEach(o=>{if(o.after)kidN[o.after]=(kidN[o.after]||0)+1});for(const k in kidN)if(kidN[k]>1)err.push(`${m.name}: ${k} has ${kidN[k]} next steps (one parent per step, no branching)`);
 const seen:any={};for(const r of rowsOf(m)){for(const o of r.all){if(seen[o.id])err.push(`${m.name}: ${o.id} is in two rows`);seen[o.id]=1}if(r.all.length>5)warn.push(`${m.name}: row ${r.steps[0].n} has ${r.all.length} steps (more than five)`)}
 return {err,warn}}
// jackpots: per multiball, jpN = jackpots since the last super (the multiplier), sjN = supers this multiball
const hasSuper=(mid:string)=>mach().obj.some(o=>o.jp&&o.sj&&jpOfO(o)===mid);
const JP_MAX=5;
function jpMult(o:any){let mid;try{mid=jpOfO(o)}catch(e){return 1}if(!S)return 1;if(o.sj)return ((S.sjN||{})[mid]||0)+1;const n=(S.jpN||{})[mid]||0;return hasSuper(mid)?Math.min(n,JP_MAX-1)+1:(n%JP_MAX)+1}
const mbLive=(p,mid)=>p.mbLeft>0&&(S.mbOn?!!S.mbOn[mid]:S.mbId===mid||!S.mbId);
function avail(p,o){
 if(o.jp){const mid=jpOfO(o);if(!mbLive(p,mid))return false;const jn=(S.jpN||{})[mid]||0;return o.sj?jn>=o.sj:!(jn>=JP_MAX&&hasSuper(mid))}
 if(o.hup){const t=(S.hu||{})[o.id];if(t==null||(S.flips||0)-t>=o.hup.flips)return false}
 if(p.done[o.id]&&!o.lap&&!o.rep)return false;
 if(o.hurry&&S.flips>o.hurry)return false;
 if(o.bx&&(S.mult||1)>=BXM(o))return false; // a bonus multiplier is once per ball, and never a step down
 if(o.after&&!p.done[o.after])return false;
 if(o.needs&&!o.needs.every(x=>needDone(p,x)))return false;
 return true}
// allocate cards for an objective: lane first (it's at risk), exact before wild, max one Nudge
function alloc(p,o){
 const pool=p.hand.map((c,i)=>({z:'h',i,c})).concat(S.lane.map((c,i)=>({z:'l',i,c,v:(S.laneV||[])[i]||0})));
 const used=new Set(),pick=[],cover=o.r.map(()=>false);
 o.r.forEach((t,k)=>{const e=pool.findIndex((x,j)=>!used.has(j)&&x.c===t);if(e>=0){used.add(e);pick.push(pool[e]);cover[k]=true}});
 let bank=null;const bankAt=[],nuAts=[];
 const useNu=()=>{while(cover.includes(false)){const e=pool.findIndex((x,j)=>!used.has(j)&&x.c==='NU');if(e<0)break;used.add(e);pick.push(pool[e]);const k=cover.indexOf(false);cover[k]=true;nuAts.push(k)}};
 const bankFirst=S.payPref==='bank';if(!bankFirst)useNu();
 while(cover.includes(false)&&!S.noBank){ // noBank: the first-game tutorial teaches no bank shots (LN-151)
  let bestT=null,bestCost=1e9;
  for(const t of curShots()){const ix=[];pool.forEach((x,j)=>{if(!used.has(j)&&x.c===t)ix.push(j)});if(ix.length>=3){const cst=t===S.bankT?-1:ix.slice(0,3).reduce((a,j)=>a+(pool[j].v||0),0);if(cst<bestCost){bestCost=cst;bestT=ix.slice(0,3)}}} // bankT: the player picked which 3 cards (v0.58)
  if(!bestT)break;bestT.forEach(j=>{used.add(j);pick.push(pool[j])});bank=bestT.map(j=>pool[j].c);const bi=cover.indexOf(false);cover[bi]=true;bankAt.push(bi)}
 if(bankFirst)useNu();
 const nuAt=nuAts.length?nuAts[0]:-1;
 const laneVal=pick.reduce((a,x)=>a+(x.z==='l'?x.v:0),0);return{ok:cover.every(Boolean),pick,cover,bank,bankAt,nuAt,nuAts,laneVal,cost:S.keepBonus?0:laneVal}}
function removeCards(p,list){
 const ls=list.filter(x=>x.z==='l').map(x=>x.i).sort((a,b)=>b-a),hs=list.filter(x=>x.z==='h').map(x=>x.i).sort((a,b)=>b-a);
 const out=[];ls.forEach(i=>{out.push(S.lane.splice(i,1)[0]);S.laneV.splice(i,1)});hs.forEach(i=>out.push(p.hand.splice(i,1)[0]));if(ls.length)syncPot();return out}
function complete(p,o){
 if(!canPlay()||!avail(p,o))return false;const a=alloc(p,o);if(!a.ok)return false;
 if(S.keepBonus&&a.laneVal){S.kept=(S.kept||0)+a.laneVal;log(`${p.name}'s used inlane cards keep their ${PK(a.laneVal)} bonus`)}
 removeCards(p,a.pick).forEach(c=>S.disc.push(c));if(a.bank)log(`Bank shot! ${p.name} traded 3 ${SH[a.bank[0]].n} as a wild`);if(a.cost)log(`${p.name} used inlane cards worth ${PK(a.cost)} bonus`);
 const sk=o.skill&&S.skillLive?2:1;S.skillHit=sk>1;S.skillLive=false;if(sk>1)log(`Skill shot! ${o.n} scores double for ${p.name}`);
 const jx=o.jp?jpMult(o):0;let pv=curVal(p,o);if(o.fz){S.fz=S.fz||{};S.fz[o.id]=(S.fz[o.id]||0)+1;p.done[o.id]=1}if(o.hup&&S.hu)delete S.hu[o.id];if(o.lightHu){S.hu=S.hu||{};S.hu[o.lightHu]=S.flips||0;log(`${p.name} lit a hurry-up: ${objById(o.lightHu).n}`)}
 if(o.lap){p.laps=p.laps||{};pv+=o.lap*(p.laps[o.id]||0);p.laps[o.id]=(p.laps[o.id]||0)+1}
 if(o.ot)pv+=o.ot*(S.flips||0);
 if(o.race){S.raceBy=S.raceBy||{};if(S.raceBy[o.id]==null){S.raceBy[o.id]=S.cur;log(`${p.name} won the race: ${o.n}!`)}else if(S.raceBy[o.id]!==S.cur)pv=Math.round(pv/2)}
 const mbn=modeB(o)*sk,pgain=(pv*sk-mbn)*(S.pfx||1);S.lastGain=pgain;p.ms+=pgain;if(mbn)addKept(mbn);if(!o.jp&&!o.lap&&!o.rep&&!(o.slock&&(S.slocks||0)+1<o.slock))p.done[o.id]=1;
 if(o.jp){const mid=jpOfO(o);S.jpN=S.jpN||{};S.sjN=S.sjN||{};if(o.sj){S.jpN[mid]=0;S.sjN[mid]=(S.sjN[mid]||0)+1;log(`Super jackpot! ${p.name}'s jackpots start again at 1\u00d7`)}else S.jpN[mid]=(S.jpN[mid]||0)+1;p.ever=p.ever||{};p.ever[o.id]=1} // jackpots are never 'done': the ever flag keeps wizard needs and stats
 if(o.bx&&S.mult<BXM(o)){S.mult=BXM(o);log(`${o.n}: this ball's bonus is ${S.mult===2?'doubled':S.mult===3?'tripled':S.mult+'\u00d7'}!`)}
 const lockOnly=!!o.slock&&(S.slocks=(S.slocks||0)+1)<o.slock;S.lockFx=lockOnly?S.slocks:0;if(o.slock){S.lockN=S.slocks;if(!lockOnly)S.slocks=0;log(`${p.name} locked a ball (${lockOnly?S.lockN:o.slock}/${o.slock}, shared)`)}
 if(o.mb&&!lockOnly){if(S.warn)log(`Multiball resets ${p.name}'s warnings`);S.warn=0;p.mbLeft=1;p.mbCount=(p.mbCount||0)+1;S.mbId=o.id;S.jpBy=S.jpBy||{};S.jpBy[o.id]=0;S.mbOn=S.mbOn||{};S.mbOn[o.id]=1;S.jpN=S.jpN||{};S.jpN[o.id]=0;S.sjN=S.sjN||{};S.sjN[o.id]=0;p.ever=p.ever||{};p.ever[o.id]=1;let got=0;S.drawn=[];for(let i=0;i<3;i++){const c=deal1();if(c){p.hand.push(c);S.drawn.push(c);got++}}sortHand(p);S.mbDraw=got;log(`Multiball! ${p.name} draws ${got} cards`)}
 const special=isSpecial(o); // an electromechanical machine's Special (or one marked spc, e.g. on solid state) is just a big score, not a wizard mode
 const wzMb=!!o.needs&&!special&&mach().obj.some(x=>x.jp&&x.jpOf===o.id); // v0.58 (Sam): the wizard is a multiball with its own jackpots and super
 if(wzMb){p.mbLeft=Math.max(1,p.mbLeft||0);S.mbOn=S.mbOn||{};S.mbOn[o.id]=1;S.jpN=S.jpN||{};S.jpN[o.id]=0;S.sjN=S.sjN||{};S.sjN[o.id]=0;p.ever=p.ever||{};p.ever[o.id]=1}
 if(o.needs&&!special){if(S.warn)log(`Wizard Mode resets ${p.name}'s warnings`);S.warn=0;let got=0;S.drawn=[];for(let i=0;i<3;i++){const c=deal1();if(c){p.hand.push(c);S.drawn.push(c);got++}}sortHand(p);log(`Wizard Mode! ${p.name} draws ${got} cards`)}
 if(special)log(`SPECIAL! ${p.name} collected the Special`);
 // v0.61 (Sam): a Special scores its points and a credit (+1 CREDIT on this phone; never part of the score), then relights:
 // only the objectives it needs go back to not done, so it can be earned again. Nothing else resets; no multiball, no jackpots.
 const relight=special&&spc61();
 if(relight){p.spcN=(p.spcN||0)+1;S.spcCr=1;p.ever=p.ever||{};p.ever[o.id]=1;delete p.done[o.id];for(const x of o.needs){if(x==='mb')continue;delete p.done[x];delete p.ever[x]}log(`${p.name} won a credit! The Special relights: ${o.needs.map(x=>(objById(x)||{n:x}).n).join(', ')} start again`)}
 // Tour machines: finishing the wizard (and, before v0.61, the Special) resets the modes for another round, so there's always something to shoot.
 if(o.needs&&!o.mini&&S.cm.deck&&!wzMb&&!relight){p.round=(p.round||0)+1;for(const x of S.cm.obj){if(x.el||x.eb||x.bx)continue;delete p.done[x.id]}if(o.once)p.done[o.id]=1;p.ever={};p.mbCount=0;if(p.laps)p.laps={};log(`${p.name} starts round ${p.round+1}: every mode resets`)}
 if((o.mb&&!lockOnly||o.needs&&!special)&&S.drained&&!S.tilted&&!S.tiltWait){S.drained=false;S.resumed=1;log(`The ball is back in play: ${p.name} can keep flipping`)}
 // Bonus collect (o.collect): bank this ball's bonus now, multiplier and all, safe from a tilt. collect:1 spends the bonus (it drops to 0); collect:2 keeps it building, like machines that collect without resetting (Sam, Dec 24: some of both).
 let colN=0;if(o.collect){syncPot();colN=S.pot*(S.mult||1);if(colN){p.ms+=colN;if(o.collect!==2){S.laneV=(S.laneV||[]).map(()=>0);S.kept=0;syncPot()}S.colN=(S.colN||0)+1;S.colAmt=colN}}
 S.pwTxt='';if(o.pw)powerUp(p,o);if(o.eb)p.ballsLeft++;if(o.el)log(`${p.name} lit the extra ball`);
 S.sel=[];S.lastFlip=null;
 log(`${p.name} completed ${o.n}${jx>1?` (\u00d7${jx})`:''} for ${PK(pgain)}${mbn?` + ${PK(mbn)} bonus`:''}${o.mb?' \u2014 Multiball!':''}${o.eb?' \u2014 Extra ball!':''}${colN?` \u2014 collected a ${PK(colN)} bonus`:o.collect?' (no bonus to collect yet)':''}`);return true}
function powerUp(p,o){
 if(o.pw==='kb'){const w=S.warn;S.warn=Math.max(0,S.warn-2);S.pwTxt=w?`Warnings ${w} \u2192 ${S.warn}`:'No warnings to clear';log(`Kickback! ${p.name}: ${S.pwTxt}`)}
 else if(o.pw==='pf'){S.pfx=2;S.pwTxt='Objectives score double this ball';log(`2\u00d7 Playfield for the rest of ${p.name}'s ball`)}
 else if(o.pw==='my'){const opts=['draw','bonus','nudge'];if(S.warn>0)opts.push('warn','warn');const k=opts[Math.floor(rnd()*opts.length)];
  if(k==='draw'){let g=0;for(let i=0;i<2;i++){const c=deal1();if(c){p.hand.push(c);g++}}sortHand(p);S.pwTxt=`Draw ${g} card${g===1?'':'s'}`}
  else if(k==='warn'){S.warn--;S.pwTxt='\u22121 warning'}
  else if(k==='nudge'){let i=S.deck.indexOf('NU'),src=S.deck;if(i<0){i=S.disc.indexOf('NU');src=S.disc}if(i>=0){src.splice(i,1);p.hand.push('NU');sortHand(p);S.pwTxt='Free Nudge (wild)'}else{addKept(2);S.pwTxt='+20K bonus'}}
  else{addKept(2);S.pwTxt='+20K bonus'}
  log(`Mystery award for ${p.name}: ${S.pwTxt}`)}}
function discardCards(p,list,forced?){
 const out=removeCards(p,list);out.forEach(c=>S.disc.push(c));S.sel=[];
 log(`${p.name} discarded ${out.map(c=>SH[c].n).join(', ')}`);
 if(S.trim>0){S.trim=Math.max(0,S.trim-out.length);if(!S.trim)E.finishBall(p)}}
function useRL(p,x){
 const out=removeCards(p,[x]);S.disc.push(out[0]);const was=S.warn,lz=out[0]==='LZ';S.warn=Math.max(0,S.warn-(lz?2:1));S.sel=[];
 log(`${p.name} played a ${lz?'Lazarus':'Return Lane'}${was?': warnings '+was+' \u2192 '+S.warn:''}`)}
const COST2={NU:1,LZ:1};
function fixRow(){let t=0,did: any=false;while(t<4&&S.row.length>=4){const cnt={};S.row.forEach(c=>{cnt[c]=(cnt[c]||0)+1});const mx=Math.max(...(Object.values(cnt) as number[]));if(mx<4)break;
  const same=Object.keys(cnt).find(k=>cnt[k]===mx);S.row.forEach(c=>S.disc.push(c));S.row=[];for(let i=0;i<5;i++){const c=deal1();if(c)S.row.push(c)}t++;did=same}
 if(did){log(`The Shot Lineup had ${4}+ ${SH[did].n} cards, so it was reshuffled`);S.rowShuf=(S.rowShuf||0)+1}return did}
function takeRow(p,i){
 const c=S.row[i],cost=COST2[c]?2:1;if(!c||S.takes<cost)return false;S.takes-=cost;
 p.hand.push(c);const n=deal1();if(n)S.row[i]=n;else S.row.splice(i,1);fixRow();
 sortHand(p);log(`${p.name} took ${SH[c].n} from the Shot Lineup${cost>1?' (cost 2 draws)':''}`);fixTakes();return true}
function fixTakes(){if(!S.deck.length&&!S.disc.length&&!S.row.some(c=>!COST2[c]||S.takes>=2))S.takes=0}
function takeDeck(p){if(S.takes<=0)return false;const c=deal1();if(!c){fixTakes();return false}S.takes--;p.hand.push(c);sortHand(p);log(`${p.name} drew blind from the Deck`);fixTakes();return true}
function canFlip(){return S.phase==='play'&&!S.drained&&S.takes===0&&!busy()&&(S.deck.length||S.disc.length)}
function flip(p){
 if(!canFlip())return;const c=deal1();if(!c)return;
 S.flips++;const fv=gain(S.flips);const w=WARN[c]||0;S.warn+=w;S.sel=[];
 const fnow=c==='RL'||c==='LZ'?0:fv*(S.flipNow||0); // Sam, Dec 23: a quarter of each flip scores now, three quarters goes to the ball bonus
 S.lastFlip={c,w,res:'lane',pot:S.pot+fv-fnow,fv,now:fnow,who:p.name};
 if(c!=='RL')log(`${p.name} flipped ${SH[c].n}${w?` (+${w} warning${w>1?'s':''})`:''}, ${fnow?`, +${PK(fnow)} now and +${PK(fv-fnow)} bonus`:`, worth +${PK(fv)} bonus`}`);
 if(S.warn>=3){
  const hasDS=!p.dsUsed;
  if(hasDS&&p.bot){if(potAll()*(S.mult||1)>=4||p.ballsLeft<=1){useLazarus(p,c,w);return}}
  else if(hasDS){S.lzAsk={c,w};S.lastFlip.res='lzask';return}
  S.disc.push(c);S.lastFlip.res='tilt';E.tilt(p);return}
 if(c==='LZ'){S.disc.push(c);const was=S.warn;S.warn=Math.max(0,S.warn-2);S.lastFlip.res='lzr';S.lastFlip.had=was;S.lastFlip.pot=S.pot;log(`Lazarus flipped! Warnings ${was} \u2192 ${S.warn} (no bonus)`);return}
 if(c==='RL'){S.disc.push(c);const was=S.warn;S.warn=Math.max(0,S.warn-1);S.lastFlip.res='rl';S.lastFlip.pot=S.pot;log(`Return Lane! Warnings ${was} \u2192 ${S.warn} (no bonus)`);return}
 if(fnow){p.ms+=fnow;S.flipPts=(S.flipPts||0)+fnow}syncPot();S.lane.push(c);S.laneV.push(bonusRoom(fv-fnow));syncPot();
}
function useLazarus(p,c,w){
 if(p.dsUsed)return;p.dsUsed=true;earn(p,'save');
 S.disc.push(c);S.warn-=w;S.lzAsk=null;if(S.lastFlip)S.lastFlip.res='saved';
 log(`Death Save! ${p.name} saved the ball (${SH[c].n} discarded). No more saves on this machine.`)}
function refuseLazarus(p){const a=S.lzAsk;if(!a)return;S.lzAsk=null;S.disc.push(a.c);if(S.lastFlip){S.lastFlip.res='tilt';S.lastFlip.asked=1}E.tilt(p)}
function tilt(p){
 const lost=S.lane.length;
 if(S.lastFlip){S.lastFlip.lostPot=S.pot;S.lastFlip.lost=lost;S.lastFlip.lane=S.lane.slice();S.lastFlip.laneV=(S.laneV||[]).slice()} // phones show the tilting card in the lane before the tilt (v0.57)
 S.lane.forEach(c=>S.disc.push(c));S.lane=[];S.laneV=[];
 log(`TILT! ${p.name} lost a ${PK(S.pot)} bonus and ${lost} inlane card${lost===1?'':'s'}`);
 S.pot=0;S.kept=0;S.drained=true;S.tilted=true;
 if(!p.bot)S.tiltWait=true}
function drain(p){
 if(S.drained||busy())return;if(S.flips===0&&!S.tilted&&canFlip())return; // flip at least once before the ball can end
S.drained=true;S.lastFlip=null;S.sel=[];syncPot();log(`${p.name} drained with ${S.lane.length} inlane card${S.lane.length===1?'':'s'} (bonus ${PK(S.pot)})`)}
function endBall(p){
 if(S.lzAsk)return;if(!S.drained&&S.flips===0&&!S.tilted&&canFlip())return;S.tiltWait=false;
 if(!S.drained)drain(p);
 if(!S.tilted){syncPot();const b=S.pot*S.mult;p.ms+=b;S.banked=b;if(b||S.lane.length)log(`${p.name} banked a ${PK(b)} bonus${S.mult>1?` (\u00d7${S.mult})`:''}`)}
 S.lane.forEach(c=>S.disc.push(c));S.lane=[];S.laneV=[];S.kept=0;S.pot=0;
 S.sel=[];S.lastFlip=null;
 if(p.hand.length>LIMIT){
  if(p.bot){while(p.hand.length>LIMIT){let w=0,ws=1e9;p.hand.forEach((c,i)=>{const u=need(p,c);if(u<ws){ws=u;w=i}});discardCards(p,[{z:'h',i:w}],true)}E.finishBall(p)}
  else{S.trim=p.hand.length-LIMIT}
  return}
 E.finishBall(p)}
// v0.58 (Sam): when a multiball ends (the ball it started on is over) its row starts again: every step of a row whose last multiball
// was started goes back to not done. The ever flag remembers them for wizard needs, stats and trophies. A row with two multiballs
// in a ladder (Fundy Fin's Pursuit then Shark Cage) keeps the first until the last one has been played.
// A wizard multiball ends: a wizard that can repeat un-ticks only the modes it needs (and itself) for another run; other modes in
// progress are never touched. A once-only wizard stays done (Completed). The ever flag keeps it for trophies and stats.
function endWizard(p,r){const w=r.wz;if(!(S.mbOn&&S.mbOn[w.id])||!p.done[w.id])return 0;if(w.once)return 0;
 p.ever=p.ever||{};p.ever[w.id]=1;delete p.done[w.id];for(const x of w.needs){if(x==='mb')p.mbCount=0;delete p.done[x];if(p.ever)delete p.ever[x]}
 p.round=(p.round||0)+1;log(`${p.name}'s wizard multiball is over: its modes start again for another run`);return 1}
function resetMbRows(p){let n=0;for(const r of rowsOf(mach())){if(r.wz){n+=endWizard(p,r);continue}if(!r.mb)continue;const last=r.steps.filter(o=>o.mb).pop();if(!last||!p.done[last.id])continue;
  for(const o of r.all)if(p.done[o.id]){p.ever=p.ever||{};p.ever[o.id]=1;delete p.done[o.id];n++}}return n}
function finishBall(p){
 S.trim=0;
 {for(const o of mach().obj)if((o.pw||o.hurry)&&p.done[o.id]){p.ever=p.ever||{};p.ever[o.id]=1;delete p.done[o.id]}}
 {const x3=objById('x3');if(x3&&x3.after){let r=0;for(const k of [x3.after,'x3'])if(p.done[k]){p.ever=p.ever||{};p.ever[k]=1;delete p.done[k];r=1}if(r)log(`${p.name}'s bonus multipliers reset for the next ball`)}}
 {if(S.cm.deck){let r=0;for(const o of mach().obj)if(o.bx&&p.done[o.id]){p.ever=p.ever||{};p.ever[o.id]=1;delete p.done[o.id];r=1}if(r)log(`${p.name}'s bonus multiplier relights for the next ball`)}}
 if(p.mbLeft>0){p.mbLeft--;if(!p.mbLeft){resetMbRows(p);log(`${p.name}'s multiball is over: its steps start again next ball`)}}
 p.ballsLeft--;p.taken++;
 const n=S.players.length;
 for(let k=1;k<=n;k++){const j=(S.cur+k)%n;if(S.players[j].ballsLeft>0){S.cur=j;E.startBall();return}}
 E.endMachine()}

function startGame(nb){
 const bankOpt=!!S.bankOpt;
 S={phase:'play',bankOpt,order:shuffle(M.map((_,i)=>i)).slice(0,3),mi:-1,players:[],log:[],deck:[],disc:[],row:[],lane:[],laneV:[],cur:0,takes:0,warn:0,pot:0,flips:0,sel:[]};
 for(let i=0;i<=nb;i++)S.players.push({name:NAMES[i],color:COLS[i],bot:i>0,lp:0,wins:0,hand:[],ms:0,done:{},mbLeft:0,ballsLeft:BALLS,taken:0});
 startMachine()}
function startMachine(){
 const src=S.mdefs||M;S.mi++;S.phase='play';S.cm=JSON.parse(JSON.stringify(src[S.order[S.mi]]));syncRules();if(!S.mnames)S.mnames=S.order.map(i=>src[i].name);S.deck=newDeck();S.raceBy={};S.disc=[];S.log=[];S.res=null;
 for(const p of S.players){p.hand=[];p.ms=0;p.done={};p.ever={};p.mbLeft=0;p.mbCount=0;p.dsUsed=false;p.ebUsed=0;p.ballsLeft=S.ballsN||BALLS;p.taken=0}
 S.slocks=0;S.lockBy=[];S.row=[];for(let i=0;i<5;i++)S.row.push(deal1());fixRow();
 S.disc.push(deal1());
 S.cur=S.mi%S.players.length;log(`Now playing ${mach().name}. ${S.cur?S.players[S.cur].name+' shoots':'You shoot'} first.`);E.startBall()}
function startBall(){
 const p=cur();if(p.done&&p.done.eb&&!p.ebUsed&&p.taken>=(S.ballsN||BALLS))p.ebUsed=1; // the extra ball is being played (v0.57: shown as a used EB lamp)
S.lane=[];S.laneV=[];S.kept=0;S.mult=1;S.pfx=1;S.warn=0;S.pot=0;S.flips=0;S.flipPts=0;S.atMax=0;S.wasted=0;S.drained=false;S.tilted=false;S.banked=0;S.sel=[];S.lastFlip=null;S.tiltWait=false;S.lzAsk=null;S.trim=0;
 S.lit=null;
 S.takes=Math.max(0,HAND-p.hand.length);S.takeTot=S.takes;
 if(p.taken===0&&p.hand.length===0){for(let i=0;i<HAND;i++){const c=deal1();if(c)p.hand.push(c)}sortHand(p);S.takes=0;S.dealt=S.cur;log(`${p.name} was dealt ${HAND} random cards for their first ball`)}else S.dealt=null;
 fixTakes();
 E.render();if(p.bot)E.schedule(botStep,900)}
function endMachine(){
 E.cancel();
 const ps=S.players,t=LPT[ps.length],srt=[...ps.keys()].sort((a,b)=>ps[b].ms-ps[a].ms),res=[];
 let i=0;
 while(i<srt.length){
  let j=i;while(j+1<srt.length&&ps[srt[j+1]].ms===ps[srt[i]].ms)j++;
  let sum=0;for(let k=i;k<=j;k++)sum+=t[k];const g=fmt(sum/(j-i+1));
  for(let k=i;k<=j;k++){const p=ps[srt[k]];p.lp=fmt(p.lp+g);if(i===0)p.wins++;res.push({name:p.name,color:p.color,ms:p.ms,place:i+1,g})}
  i=j+1}
 S.res=res;for(const p of ps){if(p.ms>=100)earn(p,'million');(p.mss=p.mss||[])[S.mi]=p.ms}
 drawMatch();
 const last=S.mi>=(S.nm||3)-1;
 if(last&&ps.length>1&&!S.daily){const top=Math.max(...ps.map(p=>p.lp));for(const p of ps){if(p.lp===top)earn(p,'win');if(!p.tilts)earn(p,'clean')}}
 S.phase=last?'over':'between';E.render()}

// Match (Sam, Dec 23): at the end of every machine one number is drawn (00-90) and each player gets theirs; 1 in 10 per player.
// Bots never match. Drawn from the game's own match seed plus the machine number, so every phone agrees and the server's copy is the record.
// It uses a hash, not rnd(), so shuffles and the daily replay stay exactly as they were.
// FNV alone leaves the low bits tied to the last characters, so the draw is mixed (murmur3's finaliser) before taking a digit
function mix32(h:number){h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return h|0}
function drawMatch(){
 const base=S.mseed!=null?S.mseed:seedOf(S.players.map(p=>p.name).join('|')+':'+(S.order||[]).join(','));
 const h=(k:string)=>(mix32(seedOf(base+':'+S.mi+':'+k))>>>0)%10;
 const n=h('m');
 S.match={mi:S.mi,n,p:S.players.map((p,i)=>{const d=h('p'+i);const hit=!p.bot&&!p.left&&d===n;if(hit)p.matches=(p.matches||0)+1;return{d,hit}})}}

// ---- bots
function need(p,c){
 if(c==='LZ')return 7;if(c==='RL')return 5;if(c==='NU')return 6;
 const all=p.hand.concat(S.players[S.cur]===p?S.lane:[]);let s=0;
 for(const o of mach().obj){
  if(!o.jp&&p.done[o.id])continue;if(o.jp&&o.jpOf&&mach().obj.some(x=>x.id===o.jpOf&&x.needs)&&!avail(p,o))continue; // wizard jackpots only matter once the wizard runs
  const req=o.r.filter(t=>t===c).length;if(!req)continue;
  const have=all.filter(x=>x===c).length;let w=avail(p,o)?1:.35;
  if(p.skill&&(o.mb||o.slock||o.needs||feeds(o)))w*=2.2;
  if(have<req)s+=w*(o.p/o.r.length)*1.2;else s+=w*.4}
 const dup=all.filter(x=>x===c).length;if(dup>=2)s+=1.2;
 return s}
// can the hand pay for a and then b? (bots: take a jackpot before the super when the cards cover both)
function fitsBoth(p,a,b){const x=alloc(p,a);if(!x.ok)return false;const keep=[p.hand.slice(),S.lane.slice(),(S.laneV||[]).slice(),S.pot,S.atMax];
 try{removeCards(p,x.pick);return alloc(p,b).ok}finally{[p.hand,S.lane,S.laneV,S.pot,S.atMax]=keep}}
function feeds(o){for(const x of mach().obj){if(x.needs&&x.needs.includes(o.id))return true;if(x.after===o.id&&(x.mb||x.slock))return true}return false}
function botStep(){
 if(S.phase!=='play')return;const p=cur();if(!p.bot)return;
 if(E.botTurn&&E.botTurn(p))return; // the first-game tutorial plays Rookie's scripted turns (LN-151)
 const again=(ms?)=>{E.render();E.schedule(botStep,ms||700)};
 if(S.lzAsk){useLazarus(p,S.lzAsk.c,S.lzAsk.w);return again()}
 if(S.takes>0){let bi=-1,bv=-1;S.row.forEach((c,i)=>{if(COST2[c]&&S.takes<2)return;const v=need(p,c)-(COST2[c]?2.5:0);if(v>bv){bv=v;bi=i}});if(bi>=0&&bv>=2.5)E.takeRow(p,bi);else if(!E.takeDeck(p))S.takes=0;return again()}
 if(canPlay()){let best=null;for(const o of mach().obj){if(!avail(p,o))continue;if(o.collect&&!S.atMax&&S.pot*(S.mult||1)<(bmaxOf()?bmaxOf()*0.6:6))continue; // collect when the bonus is worth banking (near its max, or big)
const a=alloc(p,o);const val=(o.jp?curVal(p,o):o.p)+(o.needs?mach().obj.filter(x=>x.jp&&x.jpOf===o.id&&!x.sj).reduce((t,x)=>t+x.p*2,0):0)+(o.collect?S.pot*(S.mult||1)*((S.atMax&&o.collect!==2?0.9:0.25)+0.2*(S.warn||0)):0)+(BXM(o)>S.mult?S.pot*(BXM(o)-S.mult):0)+(p.skill&&(o.mb||o.slock||o.needs||feeds(o))?6:0);if(a.ok&&val>=a.cost*S.mult&&(!best||val>best.v))best={o,v:val}}
 if(best)best=best.o;
 if(best&&best.sj){const j=mach().obj.find(q=>q.jp&&!q.sj&&jpOfO(q)===jpOfO(best)&&avail(p,q));if(j&&fitsBoth(p,j,best))best=j} // collect the jackpot first while the super stays lit: the super resets jackpots to 1x
 if(best){E.complete(p,best);return again()}}
 if(!S.drained){
  const rl=p.hand.indexOf('RL');
  if(S.warn>=2&&rl>=0){E.useRL(p,{z:'h',i:rl});return again()}
  const lzi=p.hand.indexOf('LZ');if(S.warn>=2&&lzi>=0){E.useRL(p,{z:'h',i:lzi});return again()}
  const go=canFlip()&&(S.warn<=1&&S.flips<(p.cap||7)||S.warn===2&&(!p.dsUsed&&potAll()<4||Math.random()<(p.bold!=null?p.bold:BOLD[p.name])));
  if(go){E.flip(p);return again(800)}
  drain(p);return again()}
 // finishing: discard lit singles and dead cards for fresh draws
 const all=cardsOf(p);
 const dead=all.find(x=>need(p,x.c)<.3);
 if(dead&&p.hand.length+S.lane.length>4){discardCards(p,[dead]);return again(500)}
 endBall(p);E.render()}


export function createGame(players: any[], opts: any = {}){
 setS({phase:'play',rv:opts.rv!=null?(+opts.rv||0):RULES_V,rs:typeof opts.seed==='number'?opts.seed:undefined,mseed:typeof opts.seed==='number'?opts.seed:(Math.random()*2**31)|0,nm:opts.nm||3,ballsN:opts.balls||undefined,daily:opts.daily||undefined,bankOpt:!!opts.bank,order:[],mi:-1,players:[],log:[],deck:[],disc:[],row:[],lane:[],laneV:[],cur:0,takes:0,warn:0,pot:0,flips:0,sel:[],lastHuman:null,passTo:null});
 players.forEach(x=>S.players.push({name:x.name,color:x.color,bot:!!x.bot,bold:x.bold,cap:x.cap,skill:x.skill?1:0,lp:0,wins:0,hand:[],ms:0,done:{},mbLeft:0,ballsLeft:S.ballsN||BALLS,taken:0}));
 if(opts.mdefs)S.mdefs=opts.mdefs;
 S.order=opts.machines?opts.machines.slice(0,S.nm):shuffle((S.mdefs||M).map((_,i)=>i)).slice(0,S.nm);
 S.anyTime=opts.anyTime!==false;S.flipNow=opts.flipNow!=null?+opts.flipNow:0.25;S.modeBonus=opts.modeBonus!==false;S.keepBonus=opts.keepBonus!==false;
 startMachine();return S}

export const E: any={render(){},schedule(_f?,_ms?){},cancel(){},complete,useRL,takeRow,takeDeck,flip,tilt,finishBall,startBall,endMachine};
export {jpMult,jpOfO,hasSuper,mbLive,JP_MAX,firstMb,resetMbRows,fitsBoth,curVal,SH,SHOTS,ORDER,WARN,BASE_WARN,curShots,COPIES,N_NU,N_LZ,N_RL,HAND,LIMIT,BALLS,LPT,COLS,NAMES,BOLD,DEF_M,PU,PF,PK,PWD,PWN,BXM,kind,machToCfg,cfgToMach,DEF_DECK,defCfg,CFG,M,migCfg,validCfg,applyCfg,fmt,mach,objById,cur,shuffle,newDeck,deal1,sortHand,log,gain,syncPot,busy,canPlay,modeB,cardsOf,needDone,avail,alloc,removeCards,complete,powerUp,discardCards,useRL,COST2,fixRow,takeRow,fixTakes,takeDeck,canFlip,flip,useLazarus,refuseLazarus,tilt,drain,endBall,finishBall,startGame,startMachine,startBall,endMachine,need,botStep};

// ---------------------------------------------------------------------------
// Game-record layer: ball recaps, effect cues and the hand-in marker are game
// state (the server sends them to every phone), so they live here, not in the UI.
{
 const _startBall=E.startBall;
 E.startBall=function(){S.ballRec={obj:[],bonus:0,tilt:false,lost:0,lostCards:0};S.hu={};S.fz={};S.mbId=null;S.jpBy={};S.mbOn={};S.jpN={};S.sjN={};S.newLane=false;S.skillLive=true;S.jpBall=0;_startBall()};
 const _useRL=E.useRL;
 E.useRL=function(p,x){const w=S.warn,lz=(x.z==='h'?p.hand[x.i]:S.lane[x.i])==='LZ';_useRL(p,x);S.fx={t:lz?'lzr':'rl',bot:p.bot,from:x.z,had:w}};
 const _complete=E.complete;
 E.complete=function(p,o){const pre=canPlay()&&avail(p,o)?alloc(p,o):null;const w0=S.warn;S.drawn=null;const pfOn=(S.pfx||1)>1,locks0=S.lockBy||[];S.spcCr=0;const r=_complete(p,o);
  if(r){if(o.hurry||o.hup)p.huTot=(p.huTot||0)+1;if(o.needs&&!o.mini){if(isSpecial(o)){earn(p,'spc');p.spcTot=(p.spcTot||0)+1}else{earn(p,'wz:'+mach().name);p.wzTot=(p.wzTot||0)+1}} // v0.61 (Sam): a Special earns the Special trophy, never Wizard
   if(o.mb&&!S.lockFx){earn(p,'mb');p.mbTot=(p.mbTot||0)+1}if(o.slock){if(S.lockFx){S.lockBy=locks0.concat([S.cur])}else{if(locks0.some(i=>i!==S.cur))earn(p,'steal');S.lockBy=[]}}
   if(o.jp){earn(p,'jp');S.jpBall=(S.jpBall||0)+1;{const mid=jpOfO(o);S.jpBy=S.jpBy||{};S.jpBy[mid]=(S.jpBy[mid]||0)+1}if(S.jpBall>=3)earn(p,'jp3')}if(S.skillHit)earn(p,'skill');if(o.bx>=3)earn(p,'x3');if(pfOn)earn(p,'pf');if(o.pw==='kb')earn(p,'kick');if(o.pw==='my')earn(p,'mystery');if(o.eb)earn(p,'eb')}
  if(r){S.ballRec&&S.ballRec.obj.push({id:o.id,n:o.n,p:S.lastGain,bp:modeB(o),bx:o.bx?BXM(o):0,bank:!!(pre&&pre.bank)});
   S.fx={t:'obj',id:o.id,pts:S.lastGain,pw:o.pw||null,aw:S.pwTxt||'',sk:!!S.skillHit,mb:!!o.mb&&!S.lockFx,lk:S.lockFx||0,wz:!!o.needs&&!isSpecial(o),spc:isSpecial(o),cr:S.spcCr?1:0,bot:p.bot,bank:pre&&pre.bank?pre.bank[0]:null,res:!!S.resumed,cards:(o.mb&&!S.lockFx)||(o.needs&&!isSpecial(o))?(S.drawn||[]).slice():null,had:w0};S.resumed=0;S.drawn=null;S.spcCr=0}
  return r};
 const _flip=E.flip;
 E.flip=function(p){const n=S.lane.length;_flip(p);const lf=S.lastFlip;if(!lf)return;
  if(S.lane.length>n){const c=S.lane[S.lane.length-1];for(const o of mach().obj)if(o.fog){p.fogR=p.fogR||{};const got=p.fogR[o.id]=p.fogR[o.id]||[];for(let i=o.r.length-o.fog;i<o.r.length;i++)if(o.r[i]===c&&!got.includes(i)){got.push(i);break}}}S.newLane=S.lane.length>n;
  if(lf.res==='lane')S.fx={t:'flip',bot:p.bot};else if(lf.res==='rl')S.fx={t:'rl',bot:p.bot};else if(lf.res==='lzr')S.fx={t:'lzr',bot:p.bot,had:lf.had};else if(lf.res==='saved')S.fx={t:'saved',bot:p.bot};else if(lf.res==='lzask')S.fx={t:'danger',bot:p.bot};
  if(S.fx&&lf.w>0&&lf.res==='lane')S.fx.warn=S.warn};
 const _tilt=E.tilt;
 E.tilt=function(p){p.tilts=(p.tilts||0)+1;if(S.ballRec){S.ballRec.tilt=true;S.ballRec.lost=S.pot;S.ballRec.lostCards=S.lane.length}S.fx={t:'tilt',bot:p.bot,pid:p.pid||null};_tilt(p)};
 const _finishBall=E.finishBall;
 E.finishBall=function(p){
  const rec=S.ballRec||{obj:[]};rec.bonus=S.tilted?0:(S.banked||0);rec.mult=S.mult||1;S.recap=null;
  if(!p.bot){S.recN=(S.recN||0)+1;S.lastRec=Object.assign({},rec,{name:p.name,ball:p.taken+1,pi:S.cur,pid:p.pid||null,ms:p.ms,mname:mach().name,n:S.recN})}
  else S.botNote=botBallText(p,rec);
  _finishBall(p)};
 const _takeRow=E.takeRow,_takeDeck=E.takeDeck;
 E.takeRow=function(p,i){const c=S.row[i];const r=_takeRow(p,i);if(r)S.handIn=c;return r};
 E.takeDeck=function(p){const n=p.hand.slice();const r=_takeDeck(p);if(r)S.handIn=p.hand.find((c,i)=>c!==n[i])||null;return r};
}
// ---------------------------------------------------------------------------
// Collectibles: milestones a player reaches in a game. Phones read player.ach at the end
// of a machine and save new ones to the player's account.
export const COLLECTIBLES=[
 {k:'tour_hfx',n:'Halifax Champion',d:'Win the Halifax league on the City Tour',tour:1},
 {k:'tour_mct',n:'Moncton Champion',d:'Win the Moncton league on the City Tour',tour:1},
 {k:'tour_sj',n:'Saint John Champion',d:'Win the Saint John league on the City Tour',tour:1},
 {k:'tour_fct',n:'Fredericton Champion',d:'Win the Fredericton league on the City Tour',tour:1},
 {k:'tour_mc',n:'Maritime Champion',d:'Win the Maritime Championship at Flippins',tour:1,m:1},
 {k:'tour_hard',n:'Iron Maritimer',d:'Win the Maritime Championship in hard mode',tour:1,m:1},
 {k:'st7',n:'On a Roll',d:'Play the daily challenge 7 days in a row',streak:7},
 {k:'st30',n:'Regular',d:'Play the daily challenge 30 days in a row',streak:30},
 {k:'st90',n:'Season Ticket',d:'Play the daily challenge 3 months in a row (90 days)',streak:90,m:1},
 {k:'st180',n:'Half-Year Hero',d:'Play the daily challenge 6 months in a row (180 days)',streak:180,m:1},
 {k:'st365',n:'Every Single Day',d:'Play the daily challenge every day for a full year',streak:365,m:1},
 {k:'mb',n:'First Multiball',d:'Start a multiball'},
 {k:'jp',n:'Jackpot!',d:'Score a jackpot'},
 {k:'jp3',n:'Jackpot Frenzy',d:'Score 3 jackpots on one ball'},
 {k:'steal',n:'Lock Thief',d:'Make the 3rd shared lock on Kraken Cruise after someone else locked'},
 {k:'skill',n:'Skill Shot',d:'Make a skill shot'},
 {k:'x3',n:'Triple Bonus',d:'Score a 3\u00d7 ball bonus objective'},
 {k:'pf',n:'Double Trouble',d:'Score an objective during 2\u00d7 Playfield'},
 {k:'kick',n:'Kickback',d:'Light the kickback'},
 {k:'mystery',n:'Mystery Award',d:'Collect a Mystery award'},
 {k:'eb',n:'Extra Ball',d:'Collect an extra ball'},
 {k:'save',n:'Back From the Dead',d:'Use a Death Save'},
 {k:'spc',n:'Special!',d:'Collect a Special on an electromechanical or solid-state machine'},
 {k:'million',n:'Millionaire',d:'Score 1,000,000 on one machine'},
 {k:'wz:Haunted Lighthouse',n:'Beacon of Doom',d:'Reach Wizard Mode on Haunted Lighthouse',m:'Haunted Lighthouse'},
 {k:'wz:Kraken Cruise',n:'Davy Jones\u2019 Locker',d:'Reach Wizard Mode on Kraken Cruise',m:'Kraken Cruise'},
 {k:'wz:Disco Inferno',n:'Saturday Night Fever',d:'Reach Wizard Mode on Disco Inferno',m:'Disco Inferno'},
 {k:'wz:Space Cowboy',n:'Final Frontier',d:'Reach Wizard Mode on Space Cowboy',m:'Space Cowboy'},
 {k:'win',n:'League Champion',d:'Win a league night'},
 {k:'clean',n:'Steady Hands',d:'Finish a league night without a tilt'},
 {k:'online',n:'Night Out',d:'Finish an online night with friends'}];
export function earn(p,k){if(!p||p.bot)return;p.ach=p.ach||{};p.ach[k]=1}
export function botBallText(p,rec){const tot=rec.obj.reduce((a,x)=>a+x.p,0)+rec.bonus;
 return rec.tilt?`${p.name} tilted${rec.obj.length?` after ${rec.obj.map(x=>x.n).join(', ')}`:''}`:`${p.name}: +${PK(tot)}${rec.obj.length?' \u00b7 '+rec.obj.map(x=>x.n).join(', '):''}${rec.bonus?` \u00b7 bonus ${PK(rec.bonus)}`:''}`}
export function allocWith(p,o,pref,bt?){const k=S.payPref,kb=S.bankT;S.payPref=pref;S.bankT=bt&&SH[bt]?bt:null;try{return alloc(p,o)}finally{S.payPref=k;S.bankT=kb}}
// v0.58 bank choice: every different set of 3 cards that can pay a bank shot for o (one per card type), [] when there's no bank
export function bankOpts(p,o,pref?){const a=allocWith(p,o,pref);if(!a.ok||!a.bank)return [];const out=[];
 for(const t of curShots()){const b=allocWith(p,o,pref,t);if(b.ok&&b.bank&&b.bank[0]===t)out.push({t,a:b})}return out.length?out:[{t:a.bank[0],a}]}
// v0.58 tilt guard: can player p use a Return Lane / Lazarus from x now? '' = yes, otherwise the reason. Rescue cards only do
// something while the ball is live (flipping), so after a tilt, after the ball drains, while the ball ends (hand limit), while
// drawing cards or on someone else's turn the tap is refused and the card stays in the hand.
export function cardUseWhy(p,x){
 if(S.phase!=='play')return 'not in play';if(!p||cur()!==p)return 'not your turn';if(S.recap)return 'ball recap';
 if(S.tilted||S.tiltWait)return 'tilted';if(S.drained)return 'the ball is over';if(S.lzAsk)return 'death save';if(S.trim>0)return 'hand limit';if(S.takes>0)return 'drawing cards';
 const c=x&&(x.z==='h'?p.hand[x.i]:x.z==='l'?S.lane[x.i]:null);if(c!=='RL'&&c!=='LZ')return 'not a rescue card';if(!(S.warn>0))return 'no warnings';return ''}
export function readyObjs(p){return canPlay()?mach().obj.filter(o=>avail(p,o)&&alloc(p,o).ok):[]}

// ---------------------------------------------------------------------------
// Player actions. The same table runs on a phone (solo / pass & play) and on the
// game server, which checks every action a phone sends before applying it.
export const ACTIONS={
 takeRow:(p,i)=>!busy()&&S.takes>0&&Number.isInteger(i)&&i>=0&&i<S.row.length&&E.takeRow(p,i),
 takeDeck:p=>!busy()&&S.takes>0&&E.takeDeck(p),
 flip:p=>E.flip(p),
 drain:p=>{if(!S.drained&&!busy()&&S.takes===0){drain(p);if(!p.bot&&!S.trim&&!readyObjs(p).length){S.autoEnd=1;endBall(p)}}},
 end:p=>{if((S.drained||S.tiltWait||S.anyTime&&S.takes===0&&S.flips>0&&!busy())&&!S.trim&&!S.lzAsk)endBall(p)},
 obj:(p,id,pref,bt)=>{const o=typeof id==='string'&&objById(id);if(o&&!busy()){S.payPref=pref==='bank'?'bank':null;S.bankT=typeof bt==='string'&&SH[bt]?bt:null;try{E.complete(p,o)}finally{S.payPref=null;S.bankT=null}}},
 disc:(p,l)=>{if(!Array.isArray(l)||!l.length||l.length>12)return;const ok=l.every(x=>x&&(x.z==='h'?Number.isInteger(x.i)&&x.i>=0&&x.i<p.hand.length:x.z==='l'&&Number.isInteger(x.i)&&x.i>=0&&x.i<S.lane.length));
  if(!ok||new Set(l.map(x=>x.z+x.i)).size!==l.length||S.lzAsk)return;if(S.trim&&l.length>S.trim)return;if(!S.trim&&busy())return;discardCards(p,l.map(x=>({z:x.z,i:x.i})))},
 rl:(p,x)=>{if(!x||cardUseWhy(p,x))return;E.useRL(p,{z:x.z,i:x.i})},
 lzuse:p=>{if(S.lzAsk){useLazarus(p,S.lzAsk.c,S.lzAsk.w);S.fx={t:'saved'}}},
 lzno:p=>{if(S.lzAsk)refuseLazarus(p)},
 recapok:()=>{if(!S.recap)return;S.recap=null;S.recapOk=true;E.finishBall(S.players[S.recapP])}};
// Apply an action sent by player `pl` (a phone). Returns true if the game changed.
// a Special scores but isn't a wizard: always on electromechanical machines, and on any objective marked spc (solid-state Specials).
// A mini-wizard (mini) plays like a wizard but doesn't reset the modes or count as the machine's wizard.
// v0.61 (Sam): every electromechanical and solid-state machine's finale is a Special (never a wizard). Games started by an older phone
// (rules version below 61, replayed on the server) keep the old rules: only EM and spc were Specials and finishing one reset every mode.
export const RULES_V=61;
export const spc61=()=>!!S&&(S.rv||0)>=61;
export const isSpecial=(o:any)=>!!o.needs&&(S.cm.era==='em'||!!o.spc||(spc61()&&S.cm.era==='ss'));
export function applyAction(pl,f,x){
 if(!Object.prototype.hasOwnProperty.call(ACTIONS,f)||S.phase!=='play')return false;x=Array.isArray(x)?x:[];
 if(f==='recapok'){if(!S.recap||S.players[S.recapP]!==pl)return false}
 else if(cur()!==pl||S.recap||pl.bot)return false;
 if(f==='rl'&&cardUseWhy(pl,x[0]))return false; // refused, the card stays in the hand
 try{ACTIONS[f](pl,...x)}catch(e){return false}S.sel=[];return true}
// Timed steps a human ball needs without anyone tapping: the free first flip, and
// ending a tilted ball when nothing is left to shoot. Returns [ms, fn] or null.
export function pendingAuto(){
 if(S.phase!=='play'||S.recap)return null;const p=cur();if(!p||p.bot)return null;
 if(S.tiltWait&&!S.trim)return[2500,()=>{if(cur()===p&&S.tiltWait&&!S.trim){endBall(p);return true}return false}];
 return null}

// ---------------------------------------------------------------------------
// Wire format for sending the game to phones: card lists become short letter strings.
const CK=Object.keys(SH),CC='abcdefghijklmnopqrstuvwxyz';
export function encS(v){if(Array.isArray(v)){if(v.length&&v.every(x=>typeof x==='string'&&SH[x]))return '~'+v.map(x=>CC[CK.indexOf(x)]).join('');return v.map(encS)}
 if(v&&typeof v==='object'){const o={};for(const k in v){if(v[k]!==undefined)o[k]=encS(v[k])}return o}return v}
export function decS(v){if(typeof v==='string'&&v[0]==='~')return [...v.slice(1)].map(c=>CK[CC.indexOf(c)]);if(Array.isArray(v))return v.map(decS);
 if(v&&typeof v==='object'){const o={};for(const k in v)o[k]=decS(v[k]);return o}return v}
export const NOSEND={mdefs:1,log:1,sel:1,tut:1,tips:1,tutSeen:1,tutP:1,skip:1,fx:1,ballRec:1,lastHuman:1,passTo:1,recapOk:1,botNote:1};
export function packS(st=S){const o:any={};for(const k in st)if(!NOSEND[k])o[k]=st[k];o.log=[];return encS(o)}
