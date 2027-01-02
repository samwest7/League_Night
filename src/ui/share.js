import './challenges.js'; // load order: runs after the file before it in the old app.js
import {CITIES} from '../engine/tour.ts';
import {M,S,mach} from '../engine/game.ts';
import {reportErr} from './report.js';
import {NET,PF,PTS,esc,ptsN,ui,viewer} from './state.js';
import {machArt,machColor} from './table/notices.js';
import {IN_CLAUDE} from './net/transport.js';
import {isDesktop} from './net/play.js';
import {ACCT,SITE,devId} from './account.js';
import {TROPHY,gameMode,top5Key} from './results.js';
import {chGet,loadDaily} from './challenges.js';
import {shareToast} from './social/friends.js';
import {bName} from './tour/barwall.js';
import {isNewMachine} from '../engine/newMachines.ts';
// share a picture of your night
// the results frame's small row: Share (on the final results) \u00b7 High scores \u00b7 Feedback (v0.57)
const SHARE_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const CHAT_SVG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>';
function resSlim(fin){const sh=fin&&shareBtn()?`<button data-a="shareres">${SHARE_SVG}Share</button>`:'';
 return `<div class="rslim${sh?'':' two'}">${sh}<button class="hs" data-a="mboard" data-k="${esc(bName(mach()))}">${TROPHY}High scores</button><button data-a="fbopen">${CHAT_SVG}Feedback</button></div>`}
// v0.63 (LN-124): after a challenge the button shares your score and the leaderboard
function shareBtn(){return !IN_CLAUDE&&S.players&&viewer()&&!viewer().bot?`<button class="hb" data-a="shareres">${S.daily&&S.daily.kind!=='od'?'Share my score':'Share my night'}<small>picture for your group chat</small></button>`:''}
// "Share my night": the result summary card as a picture (1080x1350, the shape group chats show whole).
// Draws the cream card and ink of the game's look.
function nightData(){const me=viewer();if(!me||!S.players)return null;
 const ranked=[...S.players].sort((a,b)=>b.lp-a.lp||b.wins-a.wins),place=ranked.indexOf(me)+1;
 const names=S.mnames||(S.order||[]).map(i=>M[i]&&M[i].name),n=Math.min(names.length,(S.mi||0)+1);
 const mach=[];for(let k=0;k<n;k++){const rec=(ui.nres||[])[k],r=rec&&rec.res.find(x=>x.name===me.name);const ms=r?r.ms:(me.mss||[])[k];if(ms==null)continue;
  mach.push({name:rec?rec.name:names[k],ms,pl:r?r.place:null,g:r?r.g:null,m:r?r.m:0})}
 const city=S.tour&&S.tour.city&&CITIES.find(c=>c.key===S.tour.city);
 const venue=city?city.venue:NET.mode?'Online with friends':gameMode()==='pass'?'Pass & play':'vs the house bots';
 const date=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
 return{me,ranked,place,mach,venue,date,n:S.players.length}}
// v0.63 (LN-124): the picture fits what you played. A daily or weekly challenge shows its leaderboard, a one-machine game
// the machine's high scores, and a night the standings plus the board of the machine where you placed highest.
// Teal header with the menu's reel logo and a machine plate (mockups approved by Sam, Dec 27).
function shareKind(){if(S.daily&&S.daily.kind!=='od')return S.daily.kind==='week'?'week':'day';return (S.mnames||S.order||[]).length<=1?'one':'night'}
const shIni=r=>String(r.ini||String(r.name||'???').replace(/[^A-Za-z0-9]/g,'').slice(0,3).toUpperCase().padEnd(3,'.'));
const shWait=(p,ms)=>Promise.race([Promise.resolve(p).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),ms))]);
// the machine's board after your score went in (as on the results); null if it can't load in time
function shBoard(mn,mi){ui.t5=ui.t5||{};const k=mn+'|'+(S.mseed||'')+'|'+(mi==null?S.mi||0:mi),T=ui.t5[k];if(T&&T.top)return Promise.resolve(T);if(!SITE||isNewMachine(mn))return Promise.resolve(null);
 return shWait(shWait(ui.lastPost,2500).then(()=>fetch('/api/mboard?m='+encodeURIComponent(mn)+'&dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'})).then(r=>r.json()).then(j=>{if(j&&j.top){ui.t5[k]=j;return j}return null}),5000)}
// the board as it stood when this machine started, for "You passed NAME" and "New personal best" (decided with Sam, Dec 27)
function shBase(){if(!SITE||S.daily||!S.players||S.phase!=='play')return;const mn=bName(mach()),k=top5Key(mn);ui.b0=ui.b0||{};if(k in ui.b0||isNewMachine(mn))return;ui.b0[k]=null;
 fetch('/api/mboard?m='+encodeURIComponent(mn)+'&dev='+encodeURIComponent(devId()||''),{credentials:'same-origin'}).then(r=>r.json()).then(j=>{ui.b0[k]=j&&j.top?j:null}).catch(()=>{})}
// a machine board's rows with your score in its place: a guest's or unsent score is slotted in and marked
function shMachRows(T,me,ms){const rows=(T&&T.top||[]).map(r=>({ini:shIni(r),name:r.name,score:r.score,me:!!r.me}));let mine=rows.find(r=>r.me);
 if(!mine||mine.score<ms-.01){if(mine)rows.splice(rows.indexOf(mine),1);mine={ini:shIni(ACCT.user&&ACCT.user.initials?{ini:ACCT.user.initials}:{name:me.name}),name:me.name,score:ms,me:true,off:true};
  const at=rows.findIndex(r=>r.score<ms);if(at<0&&rows.length>=10)return{rows,mine:null};rows.splice(at<0?rows.length:at,0,mine)}
 return{rows,mine}}
// what goes on the picture
async function shareInfo(){const me=viewer();if(!me||!S.players)return null;const kind=shareKind();
 const date=new Date().toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
 const base={kind,me,name:mach().name,date};
 if(kind==='day'||kind==='week'){const wk=kind==='week',p=S.players[0],prac=!S.daily.official;
  let B=wk?ui.weekly:ui.daily;if(!B||(wk?B.week:B.day)!==S.daily.day)B=await shWait(wk?chGet('/api/weekly').then(j=>{if(j&&j.week)ui.weekly=j;return j}):loadDaily().then(()=>ui.daily),4000);
  if(!B||(wk?B.week:B.day)!==S.daily.day||!B.top)return null;
  const mid=r=>!!(ACCT.user&&r.uid===ACCT.user.id);let rows=B.top.map(r=>({name:r.name,score:r.score,me:mid(r)}));
  const mineScore=prac?p.ms:wk?(B.me&&B.me.best!=null?Math.max(B.me.best,p.ms):p.ms):(B.me&&B.me.done?B.me.score:p.ms);
  let mine=rows.find(r=>r.me);if(prac){rows=rows.filter(r=>!r.me);mine=null}
  if(!mine){mine={name:me.name,score:mineScore,me:true,off:!prac,prac};const at=rows.findIndex(r=>r.score<mineScore);rows.splice(at<0?rows.length:at,0,mine)}
  {let k=0;rows.forEach(r=>{r.rank=prac&&r===mine?null:++k})}
  const rank=prac?null:mine.off?mine.rank:(wk?B.me&&B.me.rank:B.me&&B.me.rank)||mine.rank;
  const wkOf=wk?new Date(S.daily.day+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'}):'';
  return Object.assign(base,{rows,mine,rank,prac,score:mineScore,players:B.players||0,sub:(wk?'Weekly challenge \u00b7 week of '+wkOf:'Daily challenge \u00b7 '+date)})}
 if(kind==='one'){const mn=bName(mach()),T=await shBoard(mn);if(!T)return null;const R=shMachRows(T,me,me.ms);
  const B0=ui.b0&&ui.b0[top5Key(mn)],old=B0&&B0.mine&&B0.mine.n?B0.mine.best:null;let passed=null,more=0,pb=false;
  if(B0&&R.mine&&!R.mine.off){const prev=(B0.top||[]).find(r=>r.me),from=prev?prev.score:old||0;const ps=(B0.top||[]).filter(r=>!r.me&&r.score>from&&r.score<me.ms);if(ps.length){passed=ps[0].name;more=ps.length-1}pb=old!=null&&me.ms>old}
  const N=nightData();return Object.assign(base,{T,rows:R.rows,mine:R.mine,rank:R.mine?R.rows.indexOf(R.mine)+1:null,score:me.ms,passed,more,pb,sub:N.venue+' \u00b7 '+date})}
 const N=nightData();if(!N)return null;const names=S.mnames||(S.order||[]).map(i=>M[i]&&M[i].name);let best=null;
 const Ts=await Promise.all(N.mach.map((m,k)=>{const bn=(ui.nres&&ui.nres[k]&&ui.nres[k].bn)||m.name;return shBoard(bn,k).then(T=>({m,T,bn}))}));
 Ts.forEach(x=>{if(!x.T)return;const R=shMachRows(x.T,me,x.m.ms);if(!R.mine)return;const rk=R.rows.indexOf(R.mine)+1;if(!best||rk<best.rank||rk===best.rank&&(x.m.pl||9)<(best.m.pl||9))best={m:x.m,rows:R.rows,mine:R.mine,rank:rk}});
 return Object.assign(base,{N,best,names:names.slice(0,N.mach.length),sub:N.venue+' \u00b7 '+date})}
async function drawShare(){let D=null;try{D=await shareInfo()}catch(e){reportErr('shareInfo',e)}
 if(!D)D={kind:'night',me:viewer(),name:mach().name,N:nightData(),best:null,names:(S.mnames||[]).slice(0,(nightData()||{mach:[]}).mach.length),sub:''};
 if(D.kind==='night'&&!D.sub&&D.N)D.sub=D.N.venue+' \u00b7 '+D.N.date;
 try{await Promise.race([Promise.all(['400 60px "Alfa Slab One"','400 60px Bungee','700 40px Jost','600 30px Jost','800 30px Jost'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,1500))])}catch(e){}
 const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
 const C={bg:'#1d2340',card:'#f6ecd6',ink:'#1d2340',sub:'#4a4f6a',hi:'#b3261e',gold:'#e8b84a',row:'#fffaf0',teal:'#1f8a86',plate:'#0d0a08',hs:'#0d0906',or:'#f3a640',head:'"Alfa Slab One"',body:'Jost',dmd:'Bungee'};
 const F=(wt,sz,fam)=>g.font=`${wt} ${sz}px ${fam},system-ui,sans-serif`;
 let BG=C.card;const texts=[];c._texts=texts;
 const T=(t,x,y,col,al)=>{texts.push({t:String(t),col,bg:BG});g.fillStyle=col;g.textAlign=al||'center';g.fillText(t,x,y)};
 const fit=(t,max)=>{t=String(t);while(t.length>3&&g.measureText(t).width>max)t=t.slice(0,-2)+'\u2026';return t};
 const fitF=(t,wt,sz,fam,max)=>{F(wt,sz,fam);while(sz>40&&g.measureText(t).width>max){sz-=4;F(wt,sz,fam)}return sz};
 const rr=(x,y,w,h,r)=>{g.beginPath();g.roundRect?g.roundRect(x,y,w,h,r):g.rect(x,y,w,h)};
 const icon=n=>new Promise(res=>{try{const col=machColor(n),svg=machArt(n).replace(/currentColor/g,col).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ');const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}catch(e){res(null)}});
 g.fillStyle=C.bg;g.fillRect(0,0,W,H);
 g.save();g.translate(W/2,250);for(let i=0;i<24;i++){g.rotate(Math.PI/12);g.fillStyle=i%2?'#262d52':C.bg;g.beginPath();g.moveTo(0,0);g.lineTo(-90,-1400);g.lineTo(90,-1400);g.fill()}g.restore();
 rr(55,55,W-110,H-110,36);g.fillStyle=C.card;g.fill();
 // header: the teal sunburst behind the menu logo
 g.save();rr(55,55,W-110,H-110,36);g.clip();g.fillStyle=C.teal;g.fillRect(55,55,W-110,255);
 g.save();g.beginPath();g.rect(55,55,W-110,255);g.clip();g.translate(W/2,180);for(let i=0;i<28;i++){g.rotate(Math.PI/14);if(i%2){g.fillStyle='#249a95';g.beginPath();g.moveTo(0,0);g.lineTo(-70,-900);g.lineTo(70,-900);g.fill()}}g.restore();g.restore();
 g.fillStyle=C.ink;g.fillRect(55,308,W-110,8);
 // the reel logo: LEAGUE / NIGHT on cream reels in an ink box with a chrome rim
 rr(82,88,386,184,30);g.fillStyle='#c9ccd6';g.fill();rr(90,96,370,168,24);g.fillStyle=C.ink;g.fill();
 const reels=(w,y)=>{const tw=w.length===6?53:56,gap=5,x0=275-(w.length*tw+(w.length-1)*gap)/2;[...w].forEach((ch,i)=>{const x=x0+i*(tw+gap);rr(x,y,tw,64,6);const gr=g.createLinearGradient(0,y,0,y+64);gr.addColorStop(0,'#fff8e6');gr.addColorStop(.55,'#f6ecd6');gr.addColorStop(1,'#d9c9a6');g.fillStyle=gr;g.fill();
  F(400,42,C.head);BG='#f6ecd6';T(ch,x+tw/2,y+48,i%2?C.hi:C.ink)});BG=C.card};
 reels('LEAGUE',110);reels('NIGHT',184);
 // the machine plate: a dot matrix panel with the machine's icon and name glowing in its colour
 rr(492,72,500,216,22);g.fillStyle='#3a2418';g.fill();rr(498,78,488,204,18);g.fillStyle=C.plate;g.fill();
 g.save();rr(498,78,488,204,18);g.clip();g.fillStyle='#1c1612';for(let y=84;y<282;y+=8)for(let x=504;x<986;x+=8)g.fillRect(x,y,2,2);g.restore();
 const night=D.kind==='night',ns=night?(D.names||[]).slice(0,5):[D.name];
 const ims=await Promise.all(ns.map(icon));const isz=ns.length>3?64:ns.length>1?72:84;
 ims.forEach((im,i)=>{if(!im)return;const cx=742+(i-(ns.length-1)/2)*(ns.length>3?92:150);g.save();g.shadowColor=machColor(ns[i]);g.shadowBlur=18;g.drawImage(im,cx-isz/2,92+(84-isz)/2,isz,isz);g.drawImage(im,cx-isz/2,92+(84-isz)/2,isz,isz);g.restore()});
 const pn=night?(ns.length+' MACHINES').toUpperCase():String(D.name).toUpperCase(),pc=night?'#e7b84a':machColor(D.name);
 F(400,44,C.dmd);let psz=44;while(psz>26&&g.measureText(pn).width>450){psz-=2;F(400,psz,C.dmd)}
 g.save();g.shadowColor=pc;g.shadowBlur=14;BG=C.plate;T(pn,742,228,pc);g.restore();
 F(700,D.sub.length>30?25:28,C.body);T(fit(D.sub,470),742,266,'#ffe7b0');BG=C.card;
 const you=n=>n+'  (you)';
 // a list of challenge rows: rank disc, name, score; your row in gold
 const row=(r,y,h)=>{const me=r.me&&!r.prac,bg=me?C.gold:C.row;rr(100,y,880,h,18);g.fillStyle=bg;g.fill();g.lineWidth=me?6:4;g.strokeStyle=C.ink;if(r.prac)g.setLineDash([14,10]);g.stroke();g.setLineDash([]);
  const cy=y+h/2;if(r.rank){rr(122,cy-29,58,58,29);const pb=r.rank===1&&!me?C.gold:r.prac?C.row:C.card;g.fillStyle=me?C.row:pb;g.fill();g.lineWidth=3;g.strokeStyle=C.ink;g.stroke();F(800,30,C.body);BG=me?C.row:pb;T(String(r.rank),151,cy+11,C.ink)}
  BG=bg;F(600,38,C.body);const nm=r.prac?r.name+'  (practice)':r.me?you(r.name):r.name;T(fit(nm,480),204,cy+13,C.ink,'left');
  if(r.off){const w=Math.min(g.measureText(fit(nm,480)).width,480);F(600,22,C.body);T('not on the board yet',214+w,cy+10,C.sub,'left')}
  F(400,40,C.head);T(PF(r.score,D.name),955,cy+14,C.ink,'right');BG=C.card};
 // a machine's high score board: the results screen's amber display
 const board=(title,rows,mine,y,n)=>{let show=rows.slice(0,n);const mi=rows.indexOf(mine);if(mine&&mi>=n)show=show.slice(0,n-1).concat([mine]);
  const h=74+show.length*62+18;rr(100,y,880,h,28);g.fillStyle=C.hs;g.fill();g.lineWidth=6;g.strokeStyle=C.ink;g.stroke();
  BG=C.hs;F(800,28,C.body);if(g.letterSpacing!==undefined)g.letterSpacing='5px';T(fit(title,800),540,y+54,C.or);if(g.letterSpacing!==undefined)g.letterSpacing='0px';
  show.forEach((r,i)=>{const yy=y+74+i*62,idx=rows.indexOf(r),lab=idx?String(idx):'GC';let bg=C.hs;
   if(idx===0){bg='#2a1a0c';rr(118,yy,844,54,12);g.fillStyle=bg;g.fill()}
   if(r.me){bg='#3a2410';rr(118,yy,844,54,12);g.fillStyle=bg;g.fill();g.lineWidth=3;g.strokeStyle='#cdb27a';g.stroke()}
   BG=bg;const cy=yy+39;F(700,32,C.body);T(lab,140,cy,C.or,'left');F(800,34,C.body);T(r.ini,212,cy,C.or,'left');
   F(600,30,C.body);const nm=r.me?you(r.name):r.name;T(fit(nm,r.off?260:380),330,cy,C.or,'left');
   if(r.off){const w=Math.min(g.measureText(fit(nm,260)).width,260);F(600,20,C.body);T('not on the board yet',340+w,cy-2,'#d8b98a','left')}
   F(700,36,C.body);T(PF(r.score,D.name),940,cy,C.or,'right')});BG=C.card;return h};
 const head=(t,y,col,mw)=>{const sz=fitF(t,400,104,C.head,mw||900);T(t,W/2,y,col||C.hi);return sz};
 if(D.kind==='day'||D.kind==='week'){const wk=D.kind==='week';
  head(D.prac?'PRACTICE TRY':D.rank?'#'+D.rank+(wk?' THIS WEEK':' TODAY'):wk?'THIS WEEK':'TODAY',415);
  F(600,46,C.body);T(fit(D.me.name+'  \u00b7  '+(wk&&!D.prac?'best ':'')+PF(D.score,D.name),W-220),W/2,488,C.sub);
  F(600,32,C.body);T(D.prac?'practice game, not on '+(wk?'this week\u2019s':'today\u2019s')+' board':D.mine.off?'not on the board yet':'of '+D.players+' player'+(D.players===1?'':'s')+(wk?' this week':' today'),W/2,535,C.sub);
  const top=D.rows.slice(0,5),out=D.mine&&D.rows.indexOf(D.mine)>=5?D.mine:null;
  const rh=out?80:96,bh=out?66:82;let y=610;F(700,28,C.body);T((wk?'THIS WEEK\u2019S':'TODAY\u2019S')+' TOP 5',110,y,C.sub,'left');T(wk?'BEST':'SCORE',970,y,C.sub,'right');y+=22;
  top.forEach(r=>{row(r,y,bh);y+=rh});
  if(out){g.fillStyle=C.sub;for(let i=0;i<3;i++){g.beginPath();g.arc(540,y+6+i*14,4,0,7);g.fill()}y+=50;row(out,y,bh)}}
 else if(D.kind==='one'){
  head(D.rank===1?'GRAND CHAMPION':D.rank?'#'+D.rank+' ON THE BOARD':'FINAL SCORE',410);
  F(400,72,C.head);T(PF(D.score,D.name),W/2,490,C.ink);F(600,36,C.body);T(fit(D.me.name,W-260),W/2,540,C.sub);
  const chip=[D.passed?'YOU PASSED '+String(D.passed).toUpperCase()+(D.more?' AND '+D.more+' MORE':''):'',D.pb?'NEW PERSONAL BEST':''].filter(Boolean).join('  \u00b7  ');
  let y=580;if(chip){let cs=32;F(700,cs,C.body);while(cs>22&&g.measureText(chip).width>810){cs-=2;F(700,cs,C.body)}const cw=Math.min(g.measureText(chip).width+70,880);rr(W/2-cw/2,y,cw,54,27);g.fillStyle=C.hi;g.fill();g.lineWidth=3;g.strokeStyle=C.ink;g.stroke();BG=C.hi;T(fit(chip,cw-60),W/2,y+38,'#fff3e0');BG=C.card;y+=80}else y+=20;
  board(String(D.name).toUpperCase()+' \u00b7 HIGH SCORES',D.rows,D.mine,y,5)}
 else{const N=D.N;const ord=['1st','2nd','3rd','4th','5th','6th'][N.place-1]||N.place+'th';
  head(N.place===1?'WON THE NIGHT':ord.toUpperCase()+' PLACE',398,N.place===1?C.hi:C.ink,820);
  F(700,42,C.body);T(fit(N.me.name,W-300)+'  \u00b7  '+ptsN(N.me.lp)+'  \u00b7  '+N.me.wins+' win'+(N.me.wins===1?'':'s'),W/2,452,C.sub);
  const rowH=N.mach.length>3?62:72;let y=500;F(700,26,C.body);T('MACHINE BY MACHINE',110,y,C.sub,'left');T('SCORE \u00b7 '+PTS.toUpperCase(),970,y,C.sub,'right');y+=16;
  N.mach.forEach(m=>{BG=C.row;rr(100,y,880,rowH-8,18);g.fillStyle=C.row;g.fill();g.lineWidth=4;g.strokeStyle=C.ink;g.stroke();
   const cy=y+(rowH-8)/2;if(m.pl){rr(122,cy-22,44,44,22);const pb=m.pl===1?C.gold:C.card;g.fillStyle=pb;g.fill();g.lineWidth=3;g.strokeStyle=C.ink;g.stroke();F(800,26,C.body);BG=pb;T(String(m.pl),144,cy+9,C.ink)}
   BG=C.row;F(600,36,C.body);T(fit(m.name,m.m?330:400),186,cy+12,C.ink,'left');
   if(m.m){const w=Math.min(g.measureText(fit(m.name,330)).width,330);rr(196+w,cy-16,104,34,17);g.fillStyle=C.hi;g.fill();F(800,20,C.body);BG=C.hi;T('MATCH',248+w,cy+8,'#fff3e0');BG=C.row}
   F(400,36,C.head);T(PF(m.ms,m.name),m.g!=null?850:955,cy+13,C.ink,'right');
   if(m.g!=null){F(700,30,C.body);T('+'+m.g,955,cy+11,C.hi,'right')}y+=rowH});
  BG=C.card;y+=30;F(700,26,C.body);T('FINAL STANDINGS',110,y,C.sub,'left');y+=16;
  const st=N.ranked.slice(0,6),cw=880/Math.min(st.length,3),rows=Math.ceil(st.length/3);
  st.forEach((p,i)=>{const col=i%3,rw=Math.floor(i/3),x=100+col*cw,yy=y+rw*64;const me=p===N.me;
   rr(x+4,yy,cw-8,54,14);BG=me?C.gold:C.row;g.fillStyle=BG;g.fill();g.lineWidth=3;g.strokeStyle=C.ink;g.stroke();
   F(700,28,C.body);T(fit((i+1)+'. '+p.name,cw-120),x+22,yy+37,C.ink,'left');T(ptsN(p.lp),x+cw-22,yy+37,C.ink,'right')});
  y+=rows*64+16;BG=C.card;
  const room=Math.floor((1180-y-92)/62);if(D.best&&room>=2){const keep=D.name;D.name=D.best.m.name;board(String(D.best.m.name).toUpperCase()+' \u00b7 HIGH SCORES',D.best.rows,D.best.mine,y,Math.min(room,5));D.name=keep}}
 BG=C.card;F(400,44,C.head);T('flippergames.ca/league-night',W/2,H-118,C.hi);
 F(600,28,C.body);T('A pinball league in a deck of cards',W/2,H-78,C.sub);
 c._kind=D.kind;return c}
async function shareNight(){if(ui.sharing)return;ui.sharing=1;
 try{const c=await drawShare();const b=await new Promise(r=>c.toBlob(r,'image/png'));const f=new File([b],'league-night.png',{type:'image/png'});const text='My League Night! flippergames.ca/league-night';
  if(!isDesktop()&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],text,title:'League Night'})}catch(e){}return}
  // no file sharing here (most desktops): copy the picture if we can, and always save it
  let copied=false;try{if(navigator.clipboard&&window.ClipboardItem){await navigator.clipboard.write([new ClipboardItem({'image/png':b})]);copied=true}}catch(e){}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='league-night.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  shareToast(copied?'Picture copied and saved. Paste it into your group chat.':'Picture saved. Add it to your group chat.')}
 catch(e){shareToast('Couldn\u2019t make the picture this time')}finally{ui.sharing=0}}
export {drawShare,nightData,resSlim,shBase,shareBtn,shareInfo,shareNight};
