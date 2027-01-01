import './notices.js'; // load order: runs after the file before it in the old app.js
import {BXM,COPIES,JP_MAX,N_LZ,N_NU,N_RL,PWD,S,SH,SHOTS,WARN,avail,canPlay,cur,curVal,hasSuper,isSpecial,jpMult,jpOfO,kind,mach,mbLive,modeB,needDone,objById,rowsOf} from '../../engine/game.ts';
import {$,CH_BAND,KIND,PK,SET,allocFor,bandOf,esc,icon,myTurnView,viewer} from '../state.js';
import {START_SUB,huOff,huTag,startSub,startTags,startsMode} from '../menus/machines.js';
import {H,REP_TAG} from './render.js';
import {ORIG_META} from '../tour/barwall.js';
import {themeArt,themeOf} from '../em/themes.js';
const EM_NEW={IL:{color:'#2b7fa3',head:'#2b7fa3'},CR:{color:'#5d4a9e',head:'#5d4a9e'}}; // new-look colours for cards newer than the kit bundle
// Bright Kit (Sam, Dec 24, option B): every shot keeps its own bright colour; the header text is ivory or ink, whichever passes 4.5:1
const PAL_BK={LO:['#2f66c4',0],RO:['#1c9dab',1],LR:['#3f9f4c',1],RR:['#9aa31f',1],CR:['#6750b8',0],UF:['#23a062',1],SP:['#eba91a',1],TL:['#d99a10',1],PB:['#d4341f',0],DT:['#e8731c',1],IL:['#2f97c4',1],ST:['#e25f87',1],BT:['#d8701f',1],SC:['#7a50b3',0],CB:['#dc6a9f',1],MG:['#c4302a',0],TY:['#c57a3c',1],RL:['#68a631',1],LZ:['#269d81',1],KH:['#8356c4',0],SW:['#5e94dc',1],NU:['#eba91a',1]};
const PAL_B=Object.fromEntries(Object.entries(PAL_BK).map(([k,v])=>[k,v[0]]));
const emInk=c=>PAL_BK[c]&&PAL_BK[c][1]?'#1d2340':'#fff6df';
const emCol=c=>PAL_B[c]||(SH[c]&&SH[c].c);
function emShot(c){const K=window.LeagueNight&&LeagueNight.SHOTS[c],n=EM_NEW[c],b=PAL_B[c],ink=emInk(c);if(K)return b?{...K,color:b,head:b,ink}:{...K,ink};return n&&SH[c]?{...n,color:b||n.color,head:b||n.head,ink,short:SH[c].s}:null}
function cardHtml(c,cls,attrs,val){
 if(val&&(WARN[c]||c==='RL'||c==='LZ'))cls=(cls?cls+' hv':'hv'); // both badges: the warning sits above the bonus value (v0.57)
 const w=WARN[c]?`<i class="wn">${'!'.repeat(WARN[c])}</i>`:c==='RL'?'<i class="wn calm">-1</i>':c==='LZ'?'<i class="wn calm">-2</i>':'';
 const v=val?`<i class="valm">+${PK(val)}</i>`:'';const a=SH[c].a?`: ${SH[c].a}`:'';
 if(window.LeagueNight&&emShot(c)){const K=emShot(c),disc=`<span class="emic">${icon(c)}</span>`;
  return `<button class="cardx emc${c==='NU'?' wild':''}${cls?' '+cls:''}" style="--shot:${c==='NU'?'#1d2340':K.color};--shot-head:${K.head};--shot-ink:${K.ink}" aria-label="${SH[c].n}${a}${val?', worth '+PK(val)+' bonus':''}" ${attrs||''}><span class="emh">${esc(K.short)}</span><span class="emd">${disc}</span>${w}${v}</button>`}
 return `<button class="cardx${c==='NU'?' wild':''}${cls?' '+cls:''}" style="--band:${SH[c].c}" aria-label="${SH[c].n}${a}${val?', worth '+PK(val)+' bonus':''}" ${attrs||''}><span class="b">${SH[c].s}</span>${icon(c)}${w}${v}</button>`}
// the brighter version of each shot colour, for cubes on the dark blue boxes (5.4:1 or better)
const LIFT={LO:'#6c9ff5',SC:'#b08cf0',PB:'#f4664d',LR:'#5cc76c',RO:'#35c3d3',RR:'#bcc63a',CB:'#f08aba',LZ:'#3cc7a5',RL:'#8bcc50',DT:'#f58a3c',SP:'#f7bd3c',NU:'#f7e27a',CR:'#a596ee',MG:'#f07a72',KH:'#b08cf0',UF:'#4ecb8c',ST:'#f28ba8',IL:'#5bb9e2',BT:'#f0934a',TY:'#e0a060'};
const ABBR={LO:'LO',RO:'RO',LR:'LR',RR:'RR',SC:'SC',DT:'DT',SP:'SP',PB:'PB',CB:'CB',TL:'TL',ST:'ST',KH:'KH',BT:'BT',MG:'MG',UF:'UF',TY:'TY',SW:'SW',IL:'IL',CR:'CR'};
function slotsHtml(o,cover,show,bankAt,nuAt){const vp=S.players?viewer():null,fogR=o.fog&&vp?((vp.fogR||{})[o.id]||[]):[];return o.r.map((t,i)=>{if(o.fog&&i>=o.r.length-o.fog&&!fogR.includes(i)&&!(show&&cover[i]))return `<span class="sl fogsl" title="Hidden in the fog: flip this shot to reveal it">?</span>`;const bk=show&&bankAt&&bankAt.includes(i),wd=show&&Array.isArray(nuAt)?nuAt.includes(i):show&&nuAt===i;return `<span class="sl${show&&cover[i]?' f':''}${bk?' bk':''}${wd?' wd':''}${SET.emCircles?' emsl':' emcube'}" style="--c:${emCol(t)};--cl:${LIFT[t]||emCol(t)}${emShot(t)?';--ch:'+emShot(t).head+';--chi:'+emShot(t).ink:''}" title="${SH[t].n}${bk?' (bank shot)':wd?' (uses your Nudge)':''}">${SET.emCircles&&window.LeagueNight&&LeagueNight.SHOTS[t]?(LeagueNight.chip(t,true).match(/<svg[\s\S]*<\/svg>/)||[''])[0]:icon(t)}${SET.letters?`<em>${ABBR[t]}</em>`:''}${bk?'<b class="bkstar">3\u00d7</b>':''}${wd?'<b class="wdstar">\u2605</b>':''}</span>`}).join('')}
function ptsVal(o){if(S&&S.players&&(o.hup||o.fz||o.jp))o={...o,p:curVal(cur(),o)};const sk=o.skill&&S&&S.skillLive&&S.phase==='play'&&!cur().done[o.id]?2:1,b=modeB(o)*sk,m=(S&&S.pfx>1?S.pfx:1);return {p:o.p*sk,b,m}}
function ptsHtml(o){const {p,b,m}=ptsVal(o);return b?`<span class="pts sp${m>1?' pfx':''}">${PK((p-b)*m)}<em>+${PK(b)}<i>bonus</i></em></span>`:`<span class="pts${m>1?' pfx':''}">${PK(p*m)}</span>`}
// v0.59 (Sam's option 2): on the board the reward box is the points on one line, and a mode's bonus is a small red line under the name
function ptsOne(o){const {p,b,m}=ptsVal(o);return `<span class="pts${m>1?' pfx':''}">${PK((p-b)*m)}</span>`}
function bonusSub(o){const {b}=ptsVal(o);return b?`<span class="bsub">+${PK(b)} bonus</span>`:''}
function tileHtml(o,p,opt){
 opt=opt||{};const k=kind(o),done=!o.jp&&p.done[o.id],av=avail(p,o),mt=myTurnView()&&cur()===p;
 if(opt.preview){
  const why=o.after?`Next \u00b7 after ${objById(o.after).n}`:o.jp?'Next \u00b7 during multiball':o.needs?(mach().deck?`Locked \u00b7 ${o.needs.filter(x=>needDone(p,x)).length}/${o.needs.length}: ${o.needs.map(x=>x==='mb'?'multiball':x==='sj'?'super jackpot':(objById(x)||{n:x}).n).join(' + ')}`:`Locked \u00b7 ${o.needs.filter(x=>needDone(p,x)).length}/${o.needs.length}: multiball + ${o.needs.length===2?'the mode':o.needs.length===3?'both modes':'all modes'}`):'Next';
  // a wizard lists what it needs, ticked off as you finish each one
  if(o.needs){const nm=x=>x==='mb'?'Multiball':x==='sj'?'Super jackpot':(objById(x)||{n:x}).n;const dn=o.needs.filter(x=>needDone(p,x)).length;
   return `<div class="tile next wzt" style="--band:${KIND[k]}" data-pid="${o.id}"${opt.inc?` data-inc="${opt.inc}"`:''}><span class="t">${esc(o.n)}</span><span class="k">${isSpecial(o)?'Special \u00b7 lights at':'Wizard'+(opt.inc?' MB':'')+' \u00b7'} ${dn}/${o.needs.length}${isSpecial(o)?'':' done'}</span><div class="wzl">${o.needs.map(x=>`<span class="${needDone(p,x)?'y':''}">${needDone(p,x)?'\u2713':'\u25CB'} ${esc(nm(x))}</span>`).join('')}</div>${ptsOne(o)}</div>`}
  return `<div class="tile next" style="--band:${bandOf(o,k)}" data-pid="${o.id}"><span class="t">${esc(o.n)}</span>${bonusSub(o)}<span class="k">${why}</span><div class="os">${slotsHtml(o,[],false)}</div>${ptsOne(o)}</div>`}
 const a=av?allocFor(p,o):{ok:false,cover:o.r.map(()=>false)};
 const ready=mt&&av&&a.ok&&canPlay();const have=a.cover.filter(Boolean).length;
 let sub;const tb=(t,c)=>`<span class="tb ${c}">${t}</span>`;const skl=o.skill&&S.skillLive&&!done&&S.phase==='play'&&cur()===p;const pi=S.players?S.players.indexOf(p):-1,rb=o.race&&S.raceBy?S.raceBy[o.id]:null;const keys=[skl?tb('SKILL \u00d72','sk'):'',opt.label?tb(esc(opt.label),'st'):'',o.bx?tb(BXM(o)+'\u00d7 BONUS','bx'):'',o.eb?tb('+1 BALL','eb'):'',startTags(o,tb),huTag(o,tb),o.needs&&isSpecial(o)?tb('+1 CREDIT','cr'):'',o.collect?tb(o.collect===2?'COLLECT \u00b7 KEEPS':S.atMax&&cur()===p&&S.phase==='play'?'COLLECT \u00b7 BONUS AT MAX':'COLLECT BONUS','cl'):'',o.hurry&&!done?(()=>{const live=cur()===p&&S.phase==='play';const left=o.hurry-S.flips;return !live?tb(`HURRY \u2264${o.hurry} FLIPS`,'hu'):left<0?tb('NEXT BALL','hu off'):left===0?tb('HURRY \u00b7 LAST CHANCE','hu last'):tb(`HURRY \u00b7 ${left} FLIP${left>1?'S':''} LEFT`,left===1?'hu last':'hu')})():'',o.hup?(()=>{const t=(S.hu||{})[o.id];const left=t==null?-1:o.hup.flips-((S.flips||0)-t)-1;return t==null||left<-1?tb('HURRY-UP \u00b7 NOT LIT','hu off'):left<=0?tb('HURRY-UP \u00b7 LAST CHANCE','hu last'):tb(`HURRY-UP \u00b7 ${left+1} FLIPS`,left<=1?'hu last':'hu')})():'',o.fz?tb('FRENZY \u00d7'+(((S.fz||{})[o.id]||0)+1),'lapt'):'',o.race?tb(rb==null?'RACE':rb===pi?'WON':'HALF VALUE','rc'):'',o.rep?REP_TAG:'',o.lap?tb('LAP '+((p.laps&&p.laps[o.id]||0)+1),'lapt'):'',o.ot?tb('+'+PK(o.ot)+' / FLIP','ot'):'',o.video?tb('VIDEO MODE','vd'):'',o.fog?tb('FOG','fg'):''].join('');
 if(done)sub=tb('\u2713 DONE','dn');
 else if(ready)sub=keys+(a.cost?tb(`\u2212${PK(a.cost*(S.mult||1))} bonus`,'cost'):'');
 else if(o.jp)sub=jpTags(p,o,tb);
 else sub=keys;
 if(opt.chain){const c=opt.chain;// one full-width tile for a whole step row (Sam's design "E"): a sideways header, then the steps.
  // The current step's shots sit in its card (the play animation flies cards to .os). v0.58: a multiball row can have two current
  // steps (jackpot and super both lit); each gets its own slots, and when both are ready the player taps the step card itself.
  const lab=opt.label?tb(esc(opt.label),'st'):'';
  const R=c.minis.map(m=>{if(m.st!=='cur')return m;const v=avail(p,m.o),aa=v?allocFor(p,m.o):{ok:false,cover:m.o.r.map(()=>false)};return {...m,av:v,a:aa,rdy:mt&&v&&aa.ok&&canPlay()}});
  const rd=R.filter(m=>m.rdy),pick=rd.length>1,lead=rd[0]||R.find(m=>m.st==='cur'),tid=lead?lead.o.id:o.id;
  const pay=m=>m.rdy?(m.a.cost?tb(`\u2212${PK(m.a.cost*(S.mult||1))} bonus`,'cost'):''):'';
  const tags=m=>{const x=m.o;if(x.jp)return pay(m);if(m.st==='cur'&&x===o)return keys.replace(lab,'')+pay(m);return [x.bx?tb(BXM(x)+'\u00d7 BONUS','bx'):'',x.eb?tb('+1 BALL','eb'):'',startTags(x,tb),huTag(x,tb),x.skill?tb('SKILL','sk'):'',x.collect?tb('COLLECT','cl'):''].join('')+pay(m)};
  const val=x=>x.jp?curVal(p,x):x.p;
  // v0.58 (Sam, mocks 2b/3): points top-right beside the name; a multiball row's start drops the word Multiball (the side label says it)
  const sn=x=>{const n=String(x.n);if(c.head.t==='MULTIBALL'&&x.mb){const t=n.replace(/\s*\bMultiball\b/i,'').trim();if(t)return t}if(c.head.t==='WIZARD'&&x.jp){const t=n.replace(/^\s*Wizard\s+/i,'').trim();if(t)return t}return n}; // v0.59: Jackpot / Super under the WIZARD label
  const cards=R.map(m=>{const x=m.o,st=m.st,tg=tags(m);return `<div class="chm ${st}${m.rdy?' rdy':''}${m.lk?' lk':''}${startsMode(x)?' mbst':''}" data-sid="${x.id}"${pick&&m.rdy?` data-id="${x.id}" role="button" tabindex="0" aria-label="Shoot ${esc(x.n)} for ${PK(val(x))} points"`:''}><div class="chh"><b class="chn" title="${esc(x.n)}">${st==='done'?'\u2713 ':''}${esc(sn(x))}</b><span class="chp">${PK(val(x))}</span></div>${startSub(x)}<div class="chf">${st==='cur'?`<div class="os">${slotsHtml(x,m.a.cover,m.av,m.a.ok?m.a.bankAt:null,m.a.nuAts||[])}</div>`:`<div class="mos">${slotsHtml(x,st==='done'?x.r.map(()=>true):[],st==='done')}</div>`}${tg?`<div class="cht">${tg}</div>`:''}${x.jp?jpChip(p,x):''}</div></div>`}).join('');
  // v0.59 (Sam's wizard option B): before it starts, the wizard row has two lines: what it needs (n/N and a chip per mode), then
  // three step cards (the start, Jackpot, Super) that fit the width without swiping; the jackpots stay locked until it runs
  const wzw=c.wzw?(()=>{const nd=o.needs||[],nm=x=>x==='mb'?'Multiball':x==='sj'?'Super jackpot':(objById(x)||{n:x}).n,dn=nd.filter(x=>needDone(p,x)).length;
   return `<div class="wzreq"><b class="rh">${dn}/${nd.length}</b><span class="rl">${nd.map(x=>`<span class="${needDone(p,x)?'ok':''}">${needDone(p,x)?'\u2713':'\u25CB'} ${esc(nm(x))}</span>`).join('')}</span></div>`})():'';
  const strip=c.wzw?`<div class="chs wzw n${R.length}" data-ch="${esc(c.key)}" data-cur="${tid}">${wzw}<div class="wzc">${cards}</div></div>`:`<div class="chs n${R.length}" data-ch="${esc(c.key)}" data-cur="${tid}">${cards}</div>`;
  const h=c.head,fs=Math.min(10.5,Math.max(8,56/(Math.max(...h.t.split(' ').map(w=>w.length))*.68))).toFixed(1),one=rd.length===1?rd[0].o:null;
  const wzr=c.head.t==='WIZARD';
  return `<div class="tile chain${wzr?' wzrow':''}${c.wzw?' wzwait':''}${rd.length?' ready':''}${pick?' pick':''}" style="--band:${wzr?KIND.wz:CH_BAND[c.head.t]||KIND[k]}" data-id="${tid}" ${one?`role="button" tabindex="0" aria-label="Shoot ${esc(one.n)} for ${PK(val(one))} points, ${esc(opt.label||'')}"`:`aria-label="${esc(h.t)}${h.w?' '+esc(h.w):''}, ${esc(pick?'tap the step to shoot':opt.label||'')}"`}><span class="chlw"><span class="chl" style="font-size:${fs}px"><b>${esc(h.t)}</b>${h.w?`<small>${esc(h.w)}</small>`:''}</span></span>${strip}</div>`}
 const tag=ready?'button':'div';
 const osH=`<div class="os">${slotsHtml(o,a.cover,av,a.ok?a.bankAt:null,a.nuAts||[])}</div>`;
 // v0.58 (Sam, mock 1b): the tags sit on the shots line at the bottom-right, so tiles are shorter (powers keep their own layout)
 return `<${tag} class="tile${opt.mini?' mini':' ftl'}${done?' done':ready?' ready':''}${huOff(o)?' huoff':''}" style="--band:${bandOf(o,k)}" data-id="${o.id}"${opt.inc?` data-inc="${opt.inc}"`:''} ${ready?`aria-label="Shoot ${esc(o.n)} for ${PK(o.p)} points"`:''}><span class="t">${esc(o.n)}${opt.mini&&o.pw?`<small>${PWD[o.pw]}</small>`:''}${opt.mini&&startsMode(o)?`<small>${START_SUB}</small>`:''}</span>${opt.mini?`<span class="k">${sub}</span>${osH}`:`${bonusSub(o)}${startSub(o)}<div class="ft">${osH}<span class="k">${sub}</span></div>`}${opt.mini?ptsHtml(o):ptsOne(o)}</${tag}>`}
// v0.56 (Sam's "half width" multiball tile): a step chain (locks to multiball, bonus ladders, timetables) is one normal tile.
// Title, Step x/N, the current step's points, and a sideways row of mini steps (done, current, later). The current step lights
// the whole tile when it's ready and a tap scores it, as before. Rendering only: the rules still see separate objectives.
// the sideways header (Sam): the chain's type, MULTIBALL / MODE / EXTRA BALL / BONUS. A machine with two or more chains of one
// type adds one word naming each (MULTIBALL / Disco, MODE / Lamp). Machine data can set ct (type) and sn (short name) on a step.
const CH_SKIP=new Set(['the','a','an','of','to','and','in','on','at','for','multiball','mode','lock','light','start','collect','extra','ball','bonus','2\u00d7','3\u00d7','4\u00d7','5\u00d7']);
function chainType(st){const x=st.find(o=>o.ct);return x?String(x.ct).toUpperCase():st.some(o=>o.needs&&!o.mini)?'WIZARD':st.some(o=>o.mb||o.slock)?'MULTIBALL':st.some(o=>o.el||o.eb)?'EXTRA BALL':st.every(o=>o.bx)?'BONUS':'MODE'}
function chainWord(st,type,last){const x=st.find(o=>o.sn);if(x)return String(x.sn);const src=type==='MULTIBALL'?(st.find(o=>o.mb||o.slock)||st[0]).n:st[0].n;
 const w=String(src).replace(/[^A-Za-z0-9'\- ]/g,' ').split(/\s+/).filter(t=>t&&!CH_SKIP.has(t.toLowerCase())&&!/^\d+$/.test(t));const pick=w.length?(last?w[w.length-1]:w[0]):String(src).split(' ')[0];return pick.charAt(0).toUpperCase()+pick.slice(1)}
// every step row on this machine (for the one-or-several header rule). v0.58: rows come from the machine data (engine rowsOf):
// a start objective plus everything linked by `after`; a multiball row also holds its jackpots. Never from id names.
function machChains(){return rowsOf(mach()).map(r=>r.steps)}
function chainHead(steps){const t=chainType(steps);if(t==='WIZARD')return {t,w:chainWord(steps,t,false)};let same=[];try{same=machChains().filter(c=>chainType(c)===t)}catch(e){}
 if(same.length<2&&!steps.some(o=>o.sn))return {t};
 // one word each; if two chains would get the same word, use the other end of their names
 const L=true; // the last telling word: Storm, Sail, Disco, Lamp, Deck (the first if two would match)
 let w=chainWord(steps,t,L);if(same.some(c=>c[0].id!==steps[0].id&&chainWord(c,t,L)===w))w=chainWord(steps,t,!L);return {t,w}}
// jackpot tags (v0.58): x n on a live jackpot, the super's state, locked after five jackpots until the super
function jpTags(p,x,tb){const mid=jpOfO(x),live=mbLive(p,mid),n=(S.jpN||{})[mid]||0;
 if(x.sj){if(!live)return tb(`AFTER ${x.sj} JACKPOT${x.sj>1?'S':''}`,'st');if(n>=x.sj)return tb('SUPER LIT \u00d7'+jpMult(x),'go');const l=x.sj-n;return tb(`${l} MORE JACKPOT${l>1?'S':''}`,'st')}
 if(!live)return tb('DURING MULTIBALL','st');if(hasSuper(mid)&&n>=JP_MAX)return tb('LOCKED \u00b7 GET THE SUPER','st');return tb('JACKPOT \u00d7'+jpMult(x),'go')}
// v0.58 (Sam): small chips on the jackpot steps instead of tags: x n on a jackpot (from x2), MAX when jackpots are locked until
// the super, and n/N JPs on the super once a jackpot is in (green when the super is lit)
function jpChip(p,x){const mid=jpOfO(x);if(!mbLive(p,mid))return '';const n=(S.jpN||{})[mid]||0;
 if(x.sj)return n>=1?`<span class="jpc${n>=x.sj?' ok':''}" title="Jackpots toward the super">${Math.min(n,x.sj)}/${x.sj} JPs</span>`:'';
 if(hasSuper(mid)&&n>=JP_MAX)return '<span class="jpc mx" title="Jackpots are locked: collect the super">MAX</span>';const k=jpMult(x);return k>1?`<span class="jpc ok">\u00d7${k}</span>`:''}
// one step row as one tile. Done steps, the current step(s), later steps. During its multiball the row stays: the qualify steps and the
// start are done and the jackpots are the current steps (both lit when the super is lit too). A finished row shows every step done.
// v0.59: a wizard multiball that hasn't started: the full-width two-line row (see wzw in tileHtml). The start card is current
// (lit when it can be shot) once every required mode is done; Jackpot and Super are locked until the wizard runs.
function wzWaitTile(p,row){const wz=row.wz,av=avail(p,wz);
 const minis=row.all.map(x=>({o:x,st:x===wz&&av?'cur':'next',lk:!(x===wz&&av)}));
 return tileHtml(wz,p,{label:'Wizard multiball',chain:{head:chainHead(row.steps),minis,key:row.key,wzw:1}})}
function rowTile(p,row){const st=row.steps,si=st.findIndex(x=>!p.done[x.id]),run=(row.mb||!!row.wz)&&row.mbs.some(id=>mbLive(p,id));
 const minis=row.all.map((x,i)=>({o:x,st:x.jp?(run&&avail(p,x)?'cur':'next'):si<0||i<si?'done':i===si?'cur':'next'}));
 const c1=minis.find(m=>m.st==='cur'),o=c1?c1.o:st[st.length-1];
 const label=row.wz&&!o.jp?'Wizard multiball':o.jp?(row.jps.filter(x=>minis.find(m=>m.o===x).st==='cur').length>1?'Jackpot or super':'Multiball live'):o.slock&&!p.done[o.id]?`Locks ${S.slocks||0}/${o.slock} \u00b7 shared`:si<0?'Complete':st.length>1?`Step ${si+1}/${st.length}`:row.mb?'Multiball':'';
 return tileHtml(o,p,{label,chain:{head:chainHead(st),minis,key:row.key}})}
// objectives re-render often: a step row keeps where it was swiped to, or shows the current step when it changes
function objsSet(html){const box=$('objs'),keep={};box.querySelectorAll('.chs[data-ch]').forEach(c=>{keep[c.dataset.ch]={x:c.scrollLeft,cur:c.dataset.cur}});H(box).innerHTML=html;
 box.querySelectorAll('.chs[data-ch]').forEach(c=>{const k=keep[c.dataset.ch];if(k&&k.cur===c.dataset.cur){c.scrollLeft=k.x;return}const m=c.querySelector('.chm.cur');if(m)c.scrollLeft=Math.max(0,m.offsetLeft-c.offsetLeft-(m.previousElementSibling?22:0))})}
// The board (v0.58: one builder for every machine; rule 1: every objective appears in exactly one place).
// Order: multiball rows, other step rows, then single objectives in machine order (a mode and its bonus step sit where the mode is),
// extra ball rows, the wizard / Special / Finale, and the powers strip.
const rowIsEB=r=>r.steps.some(o=>o.el||o.eb),rowIsPair=r=>!r.mb&&r.steps.length===2&&!!r.steps[1].bx&&!rowIsEB(r);
function objectivesHtml(p){
 const m=mach(),ob=m.obj,rows=rowsOf(m),inRow=new Set(),out=[],last=[];rows.forEach(r=>r.all.forEach(o=>inRow.add(o.id)));
 const F=h=>({h,full:1}),Hf=h=>({h,full:0}); // full-width rows and half tiles (v0.59: packed so no half tile sits alone)
 const wzs=ob.filter(o=>o.needs&&!o.mini&&!inRow.has(o.id)),em=m.era==='em'||wzs.some(o=>o.spc),pairAt={};rows.filter(rowIsPair).forEach(r=>{pairAt[r.key]=r});
 // v0.58 wizard multiball (Sam, mocks 4b-4h): while it runs, the wizard is a full-width row at the top (start, Wizard Jackpot, Wizard
 // Super); before that (v0.59) a two-line row with the same three steps; a finished once-only wizard is a Completed tile
 // standing for its jackpots too (data-inc). v0.59 (Sam): the wizard (any kind) is always the last thing on the board.
 const wzRows=rows.filter(r=>r.wz),wzRun=r=>r.mbs.some(id=>mbLive(p,id)),wzLate=[];
 for(const r of wzRows){if(wzRun(r))out.push(F(rowTile(p,r)));else wzLate.push(r)}
 rows.filter(r=>r.mb).forEach(r=>out.push(F(rowTile(p,r))));
 rows.filter(r=>!r.mb&&!r.wz&&!rowIsEB(r)&&!rowIsPair(r)).forEach(r=>out.push(F(rowTile(p,r))));
 for(const o of ob){if(pairAt[o.id]){out.push(F(rowTile(p,pairAt[o.id])));continue}if(inRow.has(o.id)||o.pw||wzs.includes(o))continue;out.push(Hf(tileHtml(o,p)))}
 rows.filter(rowIsEB).forEach(r=>out.push(F(rowTile(p,r))));
 // powers: half tiles like the rest (they were a separate two-across strip), so one can fill a gap beside a lone tile
 ob.filter(o=>o.pw&&!inRow.has(o.id)).forEach(o=>out.push(Hf(tileHtml(o,p,{mini:true}))));
 for(const wz of wzs)last.push(isSpecial(wz)?F(specialRow(p,wz)):Hf(avail(p,wz)||p.done[wz.id]?tileHtml(wz,p,{label:!m.deck?'Finale':em?'Special':'Wizard'}):tileHtml(wz,p,{preview:true})));
 for(const r of wzLate){const wz=r.wz,inc=r.jps.map(o=>o.id).join(',');last.push(p.done[wz.id]?Hf(tileHtml(wz,p,{label:'Completed',inc})):F(wzWaitTile(p,r)))}
 return packTiles(out).concat(last).map(x=>x.h).join('')}
// v0.61 (Sam's option A): an EM / SS machine's Special is a full-width row, always last, with a red SPECIAL side label.
// Line 1: LIGHTS AT n/N and a chip per objective it needs (green tick when done). Line 2: the Special's step card (name, points,
// shots) with a backglass SPECIAL lamp (dark until lit, then red and softly flashing) and +1 CREDIT. Lit and payable, the card
// turns gold like any ready step and a tap scores it. Collecting it gives a credit on this phone and relights it.
const SPC_BAND='#e8321f';
function specialRow(p,o){
 const nd=o.needs||[],nm=x=>x==='mb'?'Multiball':x==='sj'?'Super jackpot':(objById(x)||{n:x}).n,dn=nd.filter(x=>needDone(p,x)).length;
 const lit=avail(p,o),mt=myTurnView()&&cur()===p,a=lit?allocFor(p,o):{ok:false,cover:o.r.map(()=>false)},ready=mt&&lit&&a.ok&&canPlay(),done=!lit&&!!p.done[o.id];
 const tb=(t,c)=>`<span class="tb ${c}">${t}</span>`;
 const pay=ready?(a.cost?tb(`\u2212${PK(a.cost*(S.mult||1))} bonus`,'cost'):''):'';
 const req=`<div class="spq"><b class="rh">LIGHTS AT ${dn}/${nd.length}</b>${nd.map(x=>`<span class="c${needDone(p,x)?' ok':''}">${needDone(p,x)?'\u2713':'\u25CB'} ${esc(nm(x))}</span>`).join('')}</div>`;
 const card=`<div class="chm ${lit?'cur':done?'done':'next'}${ready?' rdy':''}" data-sid="${o.id}"><div class="chh"><b class="chn" title="${esc(o.n)}">${done?'\u2713 ':''}${esc(o.n)}</b><span class="chp">${PK(o.p)}</span></div><div class="chf"><div class="os">${slotsHtml(o,lit?a.cover:[],lit,a.ok?a.bankAt:null,a.nuAts||[])}</div><div class="cht spt"><span class="lamp${lit?' on':''}" aria-hidden="true">SPECIAL</span>${tb('+1 CREDIT','cr')}${pay}</div></div></div>`;
 const al=ready?`role="button" tabindex="0" aria-label="Shoot ${esc(o.n)} for ${PK(o.p)} points and a credit, Special lit"`:`aria-label="Special, ${esc(o.n)}: ${lit?'lit':'lights at '+dn+' of '+nd.length}"`;
 return `<div class="tile chain sprow${lit?' lit':''}${ready?' ready':''}" style="--band:${SPC_BAND}" data-id="${o.id}" ${al}><span class="chlw"><span class="chl" style="font-size:10.5px"><b>SPECIAL</b></span></span><div class="chs sps" data-cur="${o.id}">${req}${card}</div></div>`}
// keep the order, but a half tile left alone before a full-width row takes the next half tile from further down beside it
function packTiles(list){const res=[],used=new Set();let odd=false;
 for(let i=0;i<list.length;i++){if(used.has(i))continue;const it=list[i];
  if(it.full){if(odd){const j=list.findIndex((x,k)=>k>i&&!used.has(k)&&!x.full);if(j>=0){used.add(j);res.push(list[j])}odd=false}res.push(it)}
  else{res.push(it);odd=!odd}}
 return res}
const ERA_NAME={em:'Electromechanical',ss:'Solid-state',dmd:'Dot matrix',modern:'Modern'};
// v0.59: the deck of the machine being shown; a classic (no deck of its own) shows the standard deck it deals from
function deckOf(m){if(m&&m.deck)return m.deck;const cards={};for(const k of SHOTS)cards[k]=COPIES;if(N_NU)cards.NU=N_NU;if(N_LZ)cards.LZ=N_LZ;if(N_RL)cards.RL=N_RL;const warn={};for(const k in cards)if(WARN[k])warn[k]=WARN[k];return {cards,warn}}
function deckHtml(m){m=m||mach();const dk=deckOf(m);if(!dk)return '';const tot=Object.values(dk.cards).reduce((a,b)=>a+b,0);
 return `<h3 class="lbh">This machine\u2019s deck: ${tot} cards</h3><div class="deckl">${Object.keys(dk.cards).map(k=>`<span style="--c:${emCol(k)+';--ci:'+emInk(k)}"><i>${icon(k)}</i>${esc(SH[k].s)} <b>\u00d7${dk.cards[k]}</b>${dk.warn[k]?`<em>${'!'.repeat(dk.warn[k])}</em>`:''}</span>`).join('')}</div><p class="lbnote">! = warnings when flipped. ${m&&m.deck?'Every machine has its own deck.':'The classic machines all deal from this standard deck.'}</p>`}
// the machine map: every objective once, in its row (v0.58: the same rows as the board)
function mapHtml(p){
 const m=mach(),ob=m.obj,rows=rowsOf(m),inRow=new Set();rows.forEach(r=>r.all.forEach(o=>inRow.add(o.id)));
 const t=o=>avail(p,o)||(p.done[o.id]&&!o.jp)?tileHtml(o,p):tileHtml(o,p,{preview:true}),arr='<span class="maparr">\u203a</span>';
 const wzs=ob.filter(o=>o.needs&&!o.mini&&!inRow.has(o.id)),sec=[];
 for(const r of rows.filter(r=>r.mb)){const h=chainHead(r.steps);sec.push([`Multiball${h.w?' \u00b7 '+esc(h.w):''} (steps carry over between balls and start again when the multiball ends)`,r.all.map(t).join(arr)])}
 for(const r of rows.filter(r=>!r.mb&&!r.wz))sec.push([rowIsEB(r)?'Extra ball (in order)':'Step by step (in order)',r.all.map(t).join(arr)]);
 const rest=ob.filter(o=>!inRow.has(o.id)&&!o.pw&&!o.rep&&!wzs.includes(o));if(rest.length)sec.push(['Modes and extras (any time)',rest.map(t).join('')]);
 const reps=ob.filter(o=>o.rep&&!inRow.has(o.id));if(reps.length)sec.push(['Repeatable (shoot as often as you like)',reps.map(t).join('')]);
 const pws=ob.filter(o=>o.pw&&!inRow.has(o.id));if(pws.length)sec.push(['Powers (once per ball)',pws.map(t).join('')]);
 const nm=x=>x==='mb'?'multiball':x==='sj'?'a super jackpot':esc((ob.find(o=>o.id===x)||{n:x}).n);
 for(const r of rows.filter(r=>r.wz))sec.push([`Wizard multiball${r.wz.once?' (once)':' (its modes start again after it ends)'}: needs ${r.wz.needs.map(nm).join(', ')}`,r.all.map(t).join(arr)]);
 for(const wz of wzs)sec.push([!m.deck?`Finale: needs ${wz.needs.map(nm).join(', ')}`:isSpecial(wz)?`Special (lights when ${wz.needs.map(nm).join(', ')} ${wz.needs.length>1?'are':'is'} done; collecting it scores and gives +1 credit, then those start again so it relights)`:`Wizard mode (completing it resets every mode for another round): needs ${wz.needs.map(nm).join(', ')}`,t(wz)]);
 const mt=m.ed?(ORIG_META[m.name]||{}):m; // v0.59: the reworked originals take year and era from the originals (they showed undefined)
 return `${m.blurb?`<p class="lbnote">${[mt.year?esc(mt.year):'',ERA_NAME[mt.era]||'',esc(m.blurb)].filter(Boolean).join(' \u00b7 ')}</p>`:''}${deckHtml(m)}${!m.deck?`<p>The order of everything on <b>${esc(m.name)}</b>. Locked objectives show what opens them.</p>`:''}${sec.map(([h,b])=>`<div class="mapsec">${h}</div><div class="maprow">${b}</div>`).join('')}`}

const TUT_MACHINE=0;
const INTRO=[['Welcome to League Night','']];
function introHtml(){
 // LN-151: the first game is Boardwalk against Rookie, so the demo shows Boardwalk's first objective. After two
 // tutorials left part way, "I know how to play" leads (LN-154)
 const rig=!!S.rig,dc=rig?['TL','TL']:['LR','SC'],quit=rig&&(SET.tutTries||0)>=3;
 const go='<button data-a="introdone">Let\u2019s play'+(rig&&!quit?'<small>ball 1 starts easy</small>':'')+'</button>',skip='<button data-a="introskip">I know how to play</button>';
 // v0.71 (Sam, Jan 1): the first game card is the 3 step card Sam picked from the redesign canvas. The coach then
 // walks the same steps in the game (src/ui/table/coach.js), and balls 2 and 3 add one step each.
 // v0.72 (Sam, Jan 1): navy card, step numbers navy on cream so they read clearly.
 if(rig){const t=themeOf('Boardwalk'),ic=(w,h,d,a='')=>`<svg viewBox="0 0 ${w} ${h}" width="${w>30?40:34}" height="${w>30?14:34}" ${a} aria-hidden="true">${d}</svg>`,
   line=c=>`fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"`,
   mini=(i,h,d)=>`<li><span class="wic" aria-hidden="true">${i}</span><span><b>${h}</b>${d}</span></li>`;
  return{k:'intro0',h:`<div class="bh mo-first"><div class="mo-frame" style="--mg:${t.bg}"><span class="mo-pic" aria-hidden="true">${themeArt('Boardwalk',290)}</span><div class="mo-cap"><b class="mo-t">Your first game</b><small class="wsub">3 short balls on Boardwalk against Rookie</small></div></div></div><div class="bb intro welcome wfg">
  <ol class="wm3">${mini(ic(24,24,'<path d="M6 4v13M12 4v13M18 4v13M3.5 14L6 17.5 8.5 14M9.5 14l2.5 3.5 2.5-3.5M15.5 14l2.5 3.5 2.5-3.5"/>',line('#8f6200')),'Flip cards','Fill your inlane. Every card adds bonus.')}${mini(ic(24,24,'<rect x="3" y="6" width="8" height="12" rx="2"/><rect x="13" y="6" width="8" height="12" rx="2"/><path d="M5 12l1.5 2L9 10.5M15 12l1.5 2 2.5-3.5"/>',line('#23742f')),'Match the shots','Fill an objective, then tap it to score.')}${mini(ic(36,12,'<circle cx="6" cy="6" r="5"/><circle cx="18" cy="6" r="5"/><circle cx="30" cy="6" r="5"/>','fill="#b8260f"'),'Watch the warnings','Three warnings tilt your ball. Some cards carry 2. End your ball first to bank your bonus.')}</ol>
  <p class="wnext">Ball 2 adds refilling your hand. Ball 3 adds the Death Save.</p>
  <div class="btns">${quit?skip:go}</div>
  ${quit?go.replace('<button','<button class="lnk"'):skip.replace('<button','<button class="lnk"')}</div>`}}
 return{k:'intro0',h:`<div class="bh">Welcome to League Night</div><div class="bb intro welcome">${rig?'<div class="wsub">A short practice game against Rookie</div>':''}
  <div class="wdemo"><div class="wcards">${dc.map((c,i)=>`<span class="wc wc${i}">${cardHtml(c,'','tabindex="-1" disabled')}</span>`).join('')}</div><div class="wobj"><b>${rig?'Top Lanes':'Skill Shot'}</b><span class="wslots">${dc.map(c=>`<i>${icon(c)}</i>`).join('')}</span><em>${rig?'+3K':'+50K'}</em></div></div>
  <ol class="w3">
   <li><b>Flip cards</b> to fill your inlane.</li>
   <li><b>Match the shots</b> on an objective to score it.</li>
   <li><b>3 red <span class="wbang">!</span> = tilt.</b> End your ball before that to bank your points.</li></ol>
  <div class="btns">${quit?skip:go}</div>
  ${quit?go.replace('<button','<button class="lnk"'):skip.replace('<button','<button class="lnk"')}</div>`}}

export {ERA_NAME,TUT_MACHINE,cardHtml,introHtml,mapHtml,objectivesHtml,objsSet,ptsHtml};
