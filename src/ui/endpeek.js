// LN-122: the results sheet slides down to show the final board and scores, and a tap brings it back (Sam, Dec 31).
// Works on the results frame (fr: the "Option 2" bottom sheet between machines and at the end of the night).
// While the sheet is down the board is for looking at only: nothing on it can be tapped or focused, but the objectives
// still scroll, so a long board can be read to the bottom.
import {$,ui} from './state.js';

// parts of the table that stop taking taps and focus while the sheet is down (#machine itself stays live so it scrolls)
const LOOK_ONLY=['#app>.topbar','#players','#machine>.mhead','#objs','#table'];
const GRAB_DOWN='<i class="rgbar" aria-hidden="true"></i><span class="rglab">See the board <b aria-hidden="true">\u25be</b></span>';
const GRAB_UP='<i class="rgbar" aria-hidden="true"></i><span class="rglab">Back to results <b aria-hidden="true">\u25b4</b></span>';
let curK='';

function peekOn(){const mm=$('modal');return !!mm&&mm.classList.contains('peek')}
function grabSet(g,on){if(!g)return;g.innerHTML=on?GRAB_UP:GRAB_DOWN;g.setAttribute('aria-label',on?'Back to results':'Slide the results down to see the board');g.setAttribute('aria-expanded',on?'false':'true')}
function lookOnly(on){for(const q of LOOK_ONLY){const e=document.querySelector(q);if(e)e.inert=on}document.body.classList.toggle('respeek',on)}

// how much of the sheet stays on screen while it is down: the handle and the header, so it reads as the same sheet
function peekH(b){const g=b.querySelector('.rgrab'),h=b.querySelector('.bh');const n=(g?g.offsetHeight:0)+(h?h.offsetHeight:0);return Math.max(56,Math.min(n||84,132))}

function setPeek(on){const mm=$('modal'),b=$('mbox');if(!mm||!b)return;on=!!on&&!!curK;ui.resPeek=on?curK:null;
 if(on)b.style.setProperty('--peekh',peekH(b)+'px');
 mm.classList.toggle('peek',on);lookOnly(on);grabSet(b.querySelector('.rgrab'),on);
 const bb=b.querySelector('.bb'),ft=b.querySelector('.rfoot');[bb,ft].forEach(e=>{if(e)e.inert=on});
 if(on){const g=b.querySelector('.rgrab');if(g)g.focus({preventScroll:true})}}

// called by showModal each time it draws (r is the modal it drew, or null when nothing is open)
function peekSync(r){const mm=$('modal'),b=$('mbox');if(!mm||!b)return;
 if(!r||!r.fr){if(curK||mm.classList.contains('peek')){curK='';setPeek(false)}curK='';ui.resPeek=null;return}
 if(r.k!==curK){curK=r.k;if(ui.resPeek&&ui.resPeek!==r.k)ui.resPeek=null}
 let g=b.querySelector('.rgrab');
 if(!g){b.insertAdjacentHTML('afterbegin','<button class="rgrab" data-a="respeek" type="button"></button>');g=b.querySelector('.rgrab')}
 setPeek(ui.resPeek===curK)}

// a tap on the handle slides the sheet down; while it is down, a tap anywhere on what shows of it brings it back
let swipeAt=0;
document.addEventListener('click',e=>{const t=e.target;if(!(t instanceof Element))return;
 const g=t.closest('[data-a="respeek"]');const inBox=t.closest('#mbox');
 if(!g&&!(peekOn()&&inBox))return;
 e.preventDefault();e.stopPropagation();if(Date.now()-swipeAt<450)return;setPeek(!peekOn())},true);
// a swipe down on the handle or the header does the same, and a swipe up on the lowered sheet brings it back
let y0=null;
document.addEventListener('pointerdown',e=>{const t=e.target;if(!(t instanceof Element)||!curK)return;
 y0=t.closest('#mbox .rgrab,#mbox>.bh')||(peekOn()&&t.closest('#mbox'))?e.clientY:null},true);
document.addEventListener('pointerup',e=>{if(y0==null)return;const dy=e.clientY-y0;y0=null;
 if(!peekOn()&&dy>36){swipeAt=Date.now();setPeek(true)}else if(peekOn()&&dy<-24){swipeAt=Date.now();setPeek(false)}},true);
document.addEventListener('pointercancel',()=>{y0=null},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&peekOn()){e.preventDefault();e.stopPropagation();setPeek(false)}},true);

export {peekSync,setPeek};
