// LN-121: the mystery machine reveal. When Tonight's machine was left random, nobody (host included) sees it until the
// game starts. Then a full-screen card spins through machine names and lands on the real one; a tap skips it.
// Reduced motion skips the spin and shows the landed card. Walkthrough checks skip it unless they set ln_rvl.
import {S} from '../engine/game.ts';
import {NET,esc,store} from './state.js';
import {cabSvg,freePlayList,wallEntry} from './tour/barwall.js';

const ERA={em:'EM',ss:'Solid state',dmd:'Dot matrix',modern:'Modern'};
const CSS=`
.rvl{position:fixed;inset:0;z-index:90;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;margin:0;border:0;border-radius:0;width:100%;cursor:pointer;color:#fff8e8;
 background:repeating-linear-gradient(135deg,rgba(42,27,61,.96) 0 14px,rgba(35,22,51,.96) 14px 28px);animation:rvIn .18s ease-out;font:600 14px Jost,sans-serif;text-align:center}
.rvl .rvk{font:400 22px/1.15 Bungee,'Alfa Slab One',sans-serif;color:#ffe08a;text-shadow:0 0 12px #ff5aa8;letter-spacing:.5px}
.rvl .qmf{max-width:340px;pointer-events:none;box-shadow:0 6px 0 #120806;transition:transform .25s}
.rvl.land .qmf{animation:rvPop .32s ease-out}
.rvl .rvr{display:flex;flex-direction:column;align-items:center;gap:3px;min-height:76px;font:700 13px/18px Jost,sans-serif}
.rvl .rvr span{opacity:.45;white-space:nowrap}
.rvl .rvr span.on{opacity:1;font:400 17px/22px 'Alfa Slab One',serif;color:#ffc94a}
.rvl .rvf{font:600 13px Jost,sans-serif;opacity:.85}
.rvl .rvu{font:800 16px Jost,sans-serif;color:#ffc94a}
@keyframes rvIn{from{opacity:0}to{opacity:1}}
@keyframes rvPop{0%{transform:scale(.9)}60%{transform:scale(1.04)}100%{transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.rvl,.rvl.land .qmf{animation:none}}`;
let cssOn=false,live=null;
const mystery=()=>`<span class="qmf rnd"><span class="qma"><span class="fq" aria-hidden="true">?</span></span><span class="qmb"><span class="qme">Mystery</span><span class="qmt">? ? ?</span><span class="qmd">Spinning through your wall\u2026</span></span></span>`;
const real=e=>`<span class="qmf" style="--mc:${e.col}"><span class="qma">${cabSvg(e)}</span><span class="qmb"><span class="qme">${esc((ERA[e.era]||'')+' \u00b7 '+e.year)}</span><span class="qmt">${esc(e.name)}</span><span class="qmd">${esc(e.blurb)}</span></span></span>`;
// should this start show the reveal? walkthroughs drive the browser and expect the table at once
function rvlOn(){try{if(navigator.webdriver&&!store.get('ln_rvl',0))return false}catch(e){}return true}
// the player who shoots first, as this phone says it
function firstUp(){const p=S.players&&S.players[S.cur];if(!p)return '';if(p.pid&&p.pid===NET.myId)return 'You';return p.name||''}
// show the reveal for the machine now on the table; done() runs once it closes (at once when it is skipped)
function mReveal(done){done=done||(()=>{});
 if(live){live.close();live=null}
 const def=S.cm;if(!def||!rvlOn()){done();return}
 let e;try{e=wallEntry(def)}catch(x){done();return}
 if(!cssOn){const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);cssOn=true}
 const pool=freePlayList().map(x=>x.name).filter(n=>n&&n!==e.name);
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
 while(pool.length&&pool.length<10)pool.push(...pool.slice(0,10-pool.length));
 const names=pool.slice(0,9).concat(e.name);
 const el=document.createElement('button');el.className='rvl';el.id='rvl';el.type='button';
 el.setAttribute('aria-label',`Tonight\u2019s machine is ${e.name}. Tap to skip`);
 el.innerHTML=`<span class="rvk">Tonight\u2019s machine is\u2026</span>${mystery()}<span class="rvr" aria-hidden="true"></span><span class="rvf">Tap to skip</span>`;
 document.body.appendChild(el);
 const reel=el.querySelector('.rvr');let timers=[],closed=false;
 const close=()=>{if(closed)return;closed=true;timers.forEach(clearTimeout);el.remove();if(live===api)live=null;done()};
 const api={close};live=api;
 const show=i=>{const at=k=>names[(k+names.length)%names.length];reel.innerHTML=`<span>${esc(at(i-1))}</span><span class="on">${esc(at(i))}</span><span>${i>=names.length-1?'&nbsp;':esc(at(i+1))}</span>`};
 const land=()=>{if(closed)return;el.classList.add('land');const f=firstUp();
  el.innerHTML=`<span class="rvk">Tonight\u2019s machine is\u2026</span>${real(e)}<span class="rvu">${esc(f)} ${f==='You'?'are':'is'} up first</span><span class="rvf">Tap to skip \u00b7 the game opens by itself</span>`;
  timers.push(setTimeout(close,1500))};
 el.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();close()});
 const calm=(()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(x){return false}})();
 if(calm){land();return}
 // the spin: quick at first, slowing to a stop on the real machine, about 1.1s
 const gaps=[70,70,75,85,95,110,130,155,190,230];let t=0;
 names.forEach((_,i)=>{timers.push(setTimeout(()=>{if(!closed)show(i)},t));t+=gaps[i]||120});
 timers.push(setTimeout(land,t+120))}
// is the reveal showing? (bots wait for it)
const rvlLive=()=>!!live;
export {mReveal,rvlLive};
