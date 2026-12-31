import './table/input.js'; // load order: runs after the file before it in the old app.js
import {RC} from './report.js';
import {S,setS} from '../engine/game.ts';
import {TOUR_ON} from './em/em.js';
import {openOD} from './opendoors.js';
import {$,NET,esc,store,ui} from './state.js';
import {toast} from './table/notices.js';
import {afterOpening,showModal} from './modals.js';
import {APP_V} from './version.js';
import {tourProg} from './menus/tonight.js';
import {showHome} from './menus/start.js';
import {loadSlow} from './net/play.js';
import {claimHold,syncCollectibles} from './results.js';
import {friendPending,pushCheck,socialLoad} from './social/community.js';
import {loadDaily,loadWeekly,openDaily,softErr} from './challenges.js';
import {leaguePending} from './social/friends.js';
import {tourPull} from './tour/tour.js';
import {isStandalone} from './app.js';
// ---- player account (Google sign-in on flippergames.ca; optional)
const SITE=/(^|\.)flippergames\.ca$/.test(location.hostname);
const ACCT={signedIn:false,user:null,google:false,checked:false};
function acctApply(){if(ACCT.signedIn&&ACCT.user){NET.myId='u'+ACCT.user.id;if(!NET.myName||NET.myName===store.get('ln_name',''))NET.myName=ACCT.user.name}}
function acctLoad(){if(!SITE)return;fetch('/api/me',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{Object.assign(ACCT,{signedIn:!!j.signedIn,user:j.user||null,google:!!j.google,checked:true});acctApply();if(!j.signedIn&&store.get('ln_fpend',''))setTimeout(friendPending,800);syncCollectibles();claimHold();testerClaim();if(ACCT.signedIn&&!TOUR_ON&&!tourProg())tourPull().then(ch=>{if(ch&&tourProg()&&!$('home').hidden&&(ui.home||'main')==='main')showHome('main')});socialLoad().then(friendPending);pushCheck();if(ACCT.signedIn)leaguePending();
  if(SIGNIN_R&&!ui.signinDoneR){ui.signinDoneR=1;signInDone(SIGNIN_R)}
  if(!$('home').hidden)showHome(ui.home||'main');if(ACCT.signedIn)loadSlow()}).catch(e=>softErr(e,'acctLoad'))}
// back from Google: take ?signin= off the address at once, so a saved or home screen link never carries it (signInDone reads it)
const SIGNIN_R=(()=>{try{const q=new URLSearchParams(location.search),r=q.get('signin');if(r){q.delete('signin');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}return r||''}catch(e){return ''}})();
// a private tester link (/league-night/?tester=CODE): whoever signs in with it can play the locked machines
try{const q=new URLSearchParams(location.search),c=q.get('tester');if(c){store.set('ln_tester',c.slice(0,16));q.delete('tester');history.replaceState(null,'',location.pathname+(q.toString()?'?'+q:'')+location.hash)}}catch(e){}
function testerClaim(){const c=store.get('ln_tester','');if(!c)return;if(!ACCT.signedIn){afterOpening(()=>setTimeout(()=>toast('Sign in from the menu to turn on your tester access'),600));return}
 acctPost('/api/me/tester',{code:c}).then(j=>{store.set('ln_tester','');if(j&&j.user&&j.user.tester){ACCT.user.tester=true;toast('Tester access on: the newest machines are unlocked');if(!$('home').hidden)showHome(ui.home||'main')}else toast((j&&j.error)||'That tester link didn\u2019t work')}).catch(e=>softErr(e,'tester'))}
function acctHtml(){if(!SITE||!ACCT.checked||!ACCT.google&&!ACCT.signedIn)return '';
 if(ACCT.signedIn)return `<div class="acct">Signed in as <b>${esc(ACCT.user.name)}</b> \u00b7 Initials <button class="lnk" data-h="acctini">${esc(ACCT.user.initials||'set them')}</button> \u00b7 ${ACCT.user.credits||0} credit${ACCT.user.credits===1?'':'s'} \u00b7 <button class="lnk" data-h="acctname">Change name</button> \u00b7 <button class="lnk" data-h="signout">Sign out</button></div>`;
 return `<button class="instb gsign" data-h="signin"><span class="gg">G</span>Sign in with Google<small>Optional. Keeps your name and lets you rejoin games from any phone.</small></button>`}
// One sign-in button for every "sign in to ..." note (Sam, Dec 24: the daily said "sign in" with nothing to tap).
// Every data-a/data-h="signin" button in the app goes through one capture-phase listener, so it works on any screen or overlay.
function signInBtn(t){return SITE&&!ACCT.signedIn?`<button class="sgnb" data-a="signin"><span class="gg">G</span>${esc(t||'Sign in with Google')}</button>`:''}
// Messenger, Facebook, Instagram and other in-app browsers: Google refuses sign-in there ("Error 403: disallowed_useragent")
// and their cookies aren't the phone browser's, so say so before sending anyone to Google (v0.57)
const IN_APP_UA=/FBAN|FBAV|FB_IAB|FBIOS|FB4A|MessengerForiOS|Messenger|Instagram|Snapchat|musical_ly|TikTok|BytedanceWebview|LinkedInApp|\bLine\/|; wv\)/i;
function signIn(){if(IN_APP_UA.test(navigator.userAgent||'')){track('signin',{inapp:1});ui.modal='inapp';showModal();return}
 const wk=(S.daily&&S.daily.kind==='week'&&S.phase==='over')||(ui.modal==='daily'&&ui.chTab==='week');
 const back=ui.modal==='od'?'od:'+(ui.odSlug||'flippins'):ui.modal==='daily'||(S.daily&&S.phase==='over')?(wk?'week':'daily'):'';store.set('ln_sback',{m:back,t:Date.now()});
 track('signin',{from:back||ui.modal||ui.home||'',pwa:isStandalone()?1:0});flushEv(true);
 location.href='/api/auth/google/start?return='+encodeURIComponent(location.pathname)}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-a="signin"],[data-h="signin"],[data-a="trosignin"]');if(!b)return;e.preventDefault();e.stopPropagation();signIn()},true);
// back from Google: say so, refresh today's board (the server moves a guest's daily try to the account on this fetch)
// and reopen the challenge screen the player signed in from. Signed in at Google but still signed out here: explain why.
function signInDone(r){const sb=store.get('ln_sback',null);store.set('ln_sback',null);const fresh=sb&&Date.now()-sb.t<20*60e3;
 const tried=sb&&Date.now()-sb.t<10*60e3; // a sign-in started from this phone in the last 10 minutes (an old ?signin=ok in a saved link is not one)
 if(ACCT.signedIn){toast(`Signed in as ${ACCT.user.name}`);track('signin',{ok:1,pwa:isStandalone()?1:0});ui.claimSeen=0;
  loadDaily();loadWeekly();if(fresh&&sb.m&&/^od:/.test(sb.m)&&S.phase!=='play'){openOD(sb.m.slice(3));return}if(fresh&&sb.m&&S.phase!=='play'){ui.chTab=sb.m==='week'?'week':'day';if(S.daily&&S.phase==='over')setS({phase:'setup'});openDaily()}return}
 track('signin',{ok:0,r:String(r).slice(0,8),pwa:isStandalone()?1:0});
 if(!tried)return; // never prompt about sign-in on page load (Sam): only right after a real attempt
 if(r==='ok'){ui.modal='signinhelp';showModal()}else if(r==='cancelled')afterOpening(()=>toast('Sign-in cancelled.'));else afterOpening(()=>toast('Sign-in didn\u2019t work. Try again?'))}
// a home screen app (Android) can finish Google sign-in in a browser tab on top: check again when the player comes back
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||!SITE||ACCT.signedIn)return;const sb=store.get('ln_sback',null);
 if(sb&&Date.now()-sb.t<20*60e3)fetch('/api/me',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{if(j&&j.signedIn&&!ACCT.signedIn){Object.assign(ACCT,{signedIn:true,user:j.user,google:!!j.google,checked:true});acctApply();signInDone('ok');if(!$('home').hidden)showHome(ui.home||'main')}}).catch(e=>softErr(e,'signinBack'))});
function acctPost(path,body){return fetch(path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})}).then(r=>r.json())}
setTimeout(acctLoad,0);
// ---- stats, collectibles and analytics (flippergames.ca only)
const EVQ=[];let EVT=0;
function devId(){const d=store.get('ln_pid','');return /^p[a-z0-9]+$/.test(d)?d:null}
RC.v=APP_V;RC.dev=devId;RC.on=SITE;RC.scr=()=>ui.modal?'modal:'+ui.modal:$('home').hidden?'table':'home:'+(ui.home||'main');
function track(t,d){if(!SITE||ui.mini)return;EVQ.push({t,d:d||{}});if(EVQ.length>=20)flushEv();else if(!EVT)EVT=setTimeout(flushEv,8000)}
function flushEv(beacon){clearTimeout(EVT);EVT=0;if(!EVQ.length)return;const body=JSON.stringify({dev:devId(),v:APP_V,events:EVQ.splice(0,40)});
 try{if(beacon&&navigator.sendBeacon){navigator.sendBeacon('/api/ev',new Blob([body],{type:'application/json'}));return}fetch('/api/ev',{method:'POST',credentials:'same-origin',keepalive:true,headers:{'Content-Type':'application/json'},body}).catch(()=>{})}catch(e){}} // offline: dropped quietly
export {ACCT,SITE,acctHtml,acctPost,devId,flushEv,signIn,signInBtn,track};
