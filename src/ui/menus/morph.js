// Posters that travel (LN-243a): the same poster on two screens moves from one place to the other while the old screen fades.
// Any poster carries data-mp (its machine's key, '' for Random). glide(key, go, dir): go() draws the next screen; dir 'in' = opening something, 'out' = stepping back.
import {$} from '../state.js';
import {fitPosters} from './poster.js';
const EASE='cubic-bezier(.22,1,.36,1)';
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const box=e=>{const r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}};
const seen=r=>r.w>0&&r.x+r.w>0&&r.x<innerWidth&&r.y+r.h>0&&r.y<innerHeight;
// the poster for a machine on this screen; an open card wins over the grid behind it
const find=(H,k)=>{const L=[...H.querySelectorAll('[data-mp]')].filter(e=>e.dataset.mp===k&&!e.closest('.g-old')&&!e.closest('.flipped'));return L.find(e=>e.closest('.fpop'))||(H.querySelector('.fpop')?null:L.find(e=>!e.closest('.hdeck')||e.classList.contains('on')))||null};
const parts=e=>{const n=e.querySelector('.pst-n'),a=e.querySelector('.pst-a,.pst-q');return{n:n&&box(n),fs:n?parseFloat(getComputedStyle(n).fontSize):0,a:a&&box(a)}};
let layer=null;const clear=()=>{document.querySelectorAll('.g-old,.g-fly').forEach(x=>x.remove());document.querySelectorAll('.g-hide').forEach(x=>x.classList.remove('g-hide'));layer=null};
function wave(tiles,key,c,show){for(const t of tiles){if(t.dataset.mp===key)continue;const r=box(t);if(!seen(r))continue;const dx=r.x+r.w/2-c.x-c.w/2,dy=r.y+r.h/2-c.y-c.h/2,d=Math.hypot(dx,dy)||1,o=`translate(${dx/d*34}px,${dy/d*34}px) scale(.86)`;
 t.animate(show?[{opacity:0,transform:o},{opacity:1,transform:'none'}]:[{opacity:1,transform:'none'},{opacity:0,transform:o}],{duration:show?380:240,delay:show?Math.min(160,d*.3):0,easing:EASE,fill:show?'backwards':'both'})}}
function glide(key,go,dir){const H=$('home');clear();
 const a=!H.hidden&&!still()&&H.animate?find(H,key):null,ra=a&&box(a);
 if(H.hidden||still()||!H.animate){go();return}
 const pa=a&&parts(a),ca=a&&a.cloneNode(true),tilesA=[...H.querySelectorAll('.c-grid .pst')],hadPop=!!H.querySelector('.fpop'),wasGrid=tilesA.length&&!hadPop;
 const y=H.scrollTop,w=H.clientWidth,h=H.clientHeight,scrolls=[...H.querySelectorAll('.hdeck,.fdeck')].map(x=>[x,x.scrollLeft]);if(a)a.classList.add('g-hide');
 const old=document.createElement('div');old.className='g-old';old.inert=true;old.setAttribute('aria-hidden','true');const inn=document.createElement('div');inn.style.cssText=`position:absolute;left:0;top:${-y}px;width:${w}px;min-height:${h}px`;old.append(inn);
 const pop=H.querySelector('.fpop');if(pop)old.append(pop);inn.append(...H.childNodes);
 go();fitPosters();
 const H2=$('home'),b=find(H2,key),rb=b&&box(b),T=dir==='out'?460:500;layer=old;H2.append(old);scrolls.forEach(([x,l])=>{x.scrollLeft=l});
 const me=old,end=()=>{if(layer===me)clear()};setTimeout(end,T+30);
 old.animate([{opacity:1},{opacity:0}],{duration:220,fill:'forwards',easing:'ease-out'});
 const np=H2.querySelector('.fpop:not(.g-old *)'),scr=np||H2.firstElementChild;if(scr)scr.animate([{opacity:0},{opacity:1}],{duration:280,easing:'ease-out'});
 const isGrid=!np&&H2.querySelector('.m-scr:not(.g-old *)');
 if(!ra||!rb||!seen(ra)||!seen(rb)){if(a)a.classList.remove('g-hide');return}
 if(wasGrid)wave(tilesA.filter(t=>t!==a),key,ra,false);
 if(isGrid)wave([...H2.querySelectorAll('.c-grid .pst')].filter(t=>!t.closest('.g-old')),key,rb,true);
 if(np){const act=np.querySelector('.fact');if(act)act.animate([{transform:'translateY(90px)'},{transform:'none'}],{duration:T,easing:EASE});
  const f=b.closest('.fly');[[f.previousElementSibling,-1],[f.nextElementSibling,1]].forEach(([n,s])=>n&&n.animate([{translate:s*70+'px 0'},{translate:'0 0'}],{duration:T+80,easing:EASE}))}
 // one poster in the air: the new one, starting at the old one's size and place. Its name and picture start where the old ones were; the small print fades over
 const pb=parts(b),cb=b.cloneNode(true),fly=document.createElement('div');fly.className='g-fly';fly.inert=true;
 const set=(c,r)=>{c.style.cssText+=`;position:absolute;left:0;top:0;width:${r.w}px;height:${r.h}px;margin:0;transform-origin:0 0;filter:none`;c.classList.remove('g-hide');c.classList.add('on')};set(ca,ra);set(cb,rb);
 const host=document.createElement('div');host.style.cssText=(b.closest('.fly')||b).getAttribute('style')||'';host.append(cb);const hb=document.createElement('div');hb.style.cssText=(a.closest('.fly')||a).getAttribute('style')||'';hb.append(ca);
 ca.style.background='none';ca.style.borderColor='transparent';ca.style.boxShadow='none';ca.querySelectorAll('.pst-a,.pst-f,.pst-n,.pst-q').forEach(x=>{x.style.visibility='hidden'});
 fly.append(host,hb);H2.append(fly);b.classList.add('g-hide');
 const tr=(r,n)=>`translate(${r.x}px,${r.y}px) scale(${r.w/n.w},${r.h/n.h})`,op={duration:T,easing:EASE,fill:'both'},kx=rb.w/ra.w,ky=rb.h/ra.h;
 ca.animate([{transform:tr(ra,ra)},{transform:tr(rb,ra)}],op);cb.animate([{transform:tr(ra,rb)},{transform:tr(rb,rb)}],op);
 ca.animate([{opacity:1},{opacity:0}],{duration:140,fill:'both'});
 const n=cb.querySelector('.pst-n'),p=cb.querySelector('.pst-a,.pst-q');
 if(n&&pa.n){const A=pa.n,B=pb.n;n.animate([{transform:`translate(${(A.x+A.w/2-ra.x)*kx-(B.x+B.w/2-rb.x)}px,${(A.y+A.h/2-ra.y)*ky-(B.y+B.h/2-rb.y)}px) scale(${pa.fs*kx/pb.fs})`},{transform:'none'}],op)}
 if(p&&p.matches('.pst-a')&&pa.a){p.style.transformOrigin='50% 0';p.animate([{transform:`translateX(-50%) scale(${pa.a.h*ky/pb.a.h})`},{transform:'translateX(-50%)'}],op)}
 cb.querySelectorAll('.pst-e,.pst-s,.pst-l,.fp,.ftg,.fgc,.mbg,.mrk').forEach(x=>x.animate([{opacity:0},{opacity:1}],{duration:T*.5,delay:T*.35,fill:'both',easing:'ease-out'}))}
export {glide};
