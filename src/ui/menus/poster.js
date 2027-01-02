// The machine poster (LN-237): one look for a machine on every menu. Picture, name in its own lettering, then a line under it.
// Home's deck of posters lives here too: flick to a machine and Play starts that one.
import {esc,PK,$} from '../state.js';
import {nameFont,themeArt,themeOf} from '../em/themes.js';
const ERA_L={em:'Electromechanical',ss:'Solid state',dmd:'Dot matrix',modern:'Modern'};
const P={user:'<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',code:'<rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 12h.01M12 12h.01M17 12h.01"/>',cal:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',friends:'<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5.2a3.4 3.4 0 0 1 0 6M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',cup:'<path d="M7 4h10v4a5 5 0 0 1-10 0V4ZM7 5H4v1a4 4 0 0 0 4 4M17 5h3v1a4 4 0 0 1-4 4M12 13v5M8 20h8"/>',gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/>',grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.1.9-1.1 1.7M12 16.6h.01"/>',chart:'<path d="M5 20v-7M12 20V5M19 20v-10"/>'};
const lineIc=k=>`<svg class="h-ic" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
// the picture, the fade into the machine's colour and the corner label: the same on Home, the grid, the card and the table
const posterArt=(e,cls,tag)=>`<span class="pst-a${cls?' '+cls:''}" aria-hidden="true">${themeArt(e.name)}</span><span class="pst-f"></span>${tag||''}`;
const posterSty=e=>{const t=themeOf(e.name);return `--pg:${t.bg};--pa:${t.a}`};
const posterName=(e,cls)=>`<span class="pst-n${cls?' '+cls:''}" style="font-family:${nameFont(e.name)}">${esc(e.name)}</span>`;
const eraL=e=>`${ERA_L[e.era]||''}, ${e.year}`;
// e: a wall entry, or null for Random. o: {i, on, best, rank, sub}
function posterHtml(e,o){o=o||{};const on=o.on?' on':'';
 if(!e)return `<button class="pst rnd${on}" data-h="hpst" data-mp="" data-pk="" data-i="${o.i|0}" aria-pressed="${!!o.on}" aria-label="Random machine: a different one every time"><span class="pst-q" aria-hidden="true">?</span><span class="pst-b"><span class="pst-n" style="font-family:Barlow,sans-serif">Random</span><span class="pst-s">${esc(o.sub||'A different machine every time')}</span></span></button>`;
 return `<button class="pst${on}" data-h="hpst" data-mp="${esc(e.key)}" data-pk="${esc(e.key)}" data-i="${o.i|0}" aria-pressed="${!!o.on}" aria-label="${esc(e.name)}, ${eraL(e)}" style="${posterSty(e)}">${posterArt(e,'',`<span class="pst-e">${eraL(e)}</span>`)}<span class="pst-b">${posterName(e)}<span class="pst-s">${o.best?'Your best '+esc(PK(o.best,e.name))+(o.rank?', '+o.rank:''):'Not played yet'}</span></span></button>`}
// names keep their own lettering: one line if it fits at a good size, otherwise two
function fitPosters(){document.querySelectorAll('#home .pst-n,#rvl .pst-n').forEach(n=>{const k=n.textContent+n.clientWidth;if(!n.clientWidth||n._fit===k+document.fonts.status)return;const c=n.closest('.t')?[22,15,18,9]:n.closest('.sm')?[27,20,24,11]:n.closest('.big')?[56,36,48,18]:n.closest('.rnd')?[40,32,40,16]:[50,32,42,16],fit=(s,lo)=>{for(;s>=lo;s-=s>24?2:1){n.style.fontSize=s+'px';if(n.scrollWidth<=n.clientWidth+1&&n.offsetHeight<=s*2.3)return true}return false};
 n.style.whiteSpace='nowrap';if(!fit(c[0],c[1])){n.style.whiteSpace='';fit(c[2],c[3])}n._fit=k+document.fonts.status})}
if(document.fonts)document.fonts.addEventListener('loadingdone',fitPosters);
addEventListener('resize',fitPosters);
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let moved=0;const deckMoving=()=>Date.now()-moved<400&&!!document.querySelector('#home .hdeck');
const near=d=>{const m=d.scrollLeft+d.clientWidth/2;let b=null,g=1e9;for(const c of d.children){const x=Math.abs(c.offsetLeft+c.offsetWidth/2-m);if(x<g){g=x;b=c}}return b};
const posterGo=c=>{const d=c.parentNode;d.scrollTo({left:c.offsetLeft-(d.clientWidth-c.offsetWidth)/2,behavior:calm()?'auto':'smooth'})};
// the poster in the middle is the machine Play starts
function initPosters(pick){fitPosters();const d=document.querySelector('#home .hdeck');if(!d||d._init)return;d._init=1;
 const on=d.querySelector('.pst.on');if(on)d.scrollLeft=on.offsetLeft-(d.clientWidth-on.offsetWidth)/2;
 let last=d.scrollLeft;
 d.addEventListener('scroll',()=>{if(Math.abs(d.scrollLeft-last)<1)return;last=d.scrollLeft;moved=Date.now();const c=near(d);if(!c||c.classList.contains('on'))return;
  for(const x of d.children){const y=x===c;x.classList.toggle('on',y);x.setAttribute('aria-pressed',String(y))}
  const dots=$('home').querySelector('.h-dots');if(dots)[...dots.children].forEach((x,i)=>x.classList.toggle('on',i===+c.dataset.i));
  pick(c.dataset.pk||null)},{passive:true});
 d.addEventListener('keydown',ev=>{const s=ev.key==='ArrowRight'?1:ev.key==='ArrowLeft'?-1:0;if(!s)return;const c=d.children[[...d.children].indexOf(d.querySelector('.on'))+s];if(c){ev.preventDefault();posterGo(c);c.focus({preventScroll:true})}})}
export {deckMoving,eraL,fitPosters,posterArt,posterName,posterSty,initPosters,lineIc,posterGo,posterHtml};
