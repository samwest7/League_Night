import '../modals.js'; // load order: runs after the file before it in the old app.js
import {NET,ui} from '../state.js';
import {CHANGES} from './changes.js';
import {cHomeHtml,cJoinHtml,cLoadTops,cPeopleHtml,cPickHtml,cTonightHtml} from './tonight.js';
import {cMachinesHtml,cProfileHtml,cQuickHtml} from './machines.js';
import {cLobbyHtml,cPartyHtml} from './party.js';
import {lobbyHtml} from '../net/play.js';
import {editorHtml} from '../editor.js';
import {tourCityHtml,tourMapScreen} from '../tour/tour.js';
import {tourCsHtml} from '../tour/barwall.js';
// ---- home screen
function changesHtml(){return CHANGES.map(([v,d,l],i)=>`<div class="chv${i?'':' new'}"><b>v${v}</b><small>${d}</small></div><ul class="chl">${l.map(x=>`<li>${x}</li>`).join('')}</ul>`).join('')}
const ART=`<svg class="art" viewBox="0 0 300 150" aria-hidden="true"><defs><radialGradient id="bl" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#a9b3ba"/><stop offset="1" stop-color="#56626a"/></radialGradient></defs>
<path d="M20 140 Q20 20 150 14 Q280 20 280 140" fill="none" stroke="#e7b84a" stroke-width="4" opacity=".55"/>
<circle cx="105" cy="58" r="16" fill="#f0847a" stroke="#ffd7cf" stroke-width="3"/><circle cx="150" cy="44" r="16" fill="#b9a3ff" stroke="#e5dcff" stroke-width="3"/><circle cx="195" cy="58" r="16" fill="#7cc4c8" stroke="#d6f1f2" stroke-width="3"/>
<path d="M70 120 L128 136" stroke="#e7b84a" stroke-width="10" stroke-linecap="round"/><path d="M230 120 L172 136" stroke="#e7b84a" stroke-width="10" stroke-linecap="round"/>
<circle cx="150" cy="98" r="11" fill="url(#bl)"><animate attributeName="cy" values="98;84;98" dur="1.6s" repeatCount="indefinite"/></circle></svg>`;
function homeHtml(){const h=ui.home;
 if(h==='tonight'){cLoadTops();return cTonightHtml()}if(h==='cpeople'){cLoadTops();return cPeopleHtml()}if(h==='cpick')return cPickHtml();if(h==='cquick'){cLoadTops();return cQuickHtml()}if(h==='join')return cJoinHtml();if(h==='machines'){cLoadTops();return cMachinesHtml()}if(h==='profile')return cProfileHtml();
 if(h==='lobby'&&NET.srv&&NET.rdy&&NET.mode==='guest'&&!NET.fail&&(!NET.spec||NET.pty)&&!NET.soloGame&&NET.hostSeen){cLoadTops();return NET.pty?cPartyHtml():cLobbyHtml()}
 if(h==='tour')return tourMapScreen();if(h==='tourcity')return tourCityHtml();if(h==='tourcs')return tourCsHtml();
 if(h==='editor')return editorHtml();
 if(h==='lobby')return lobbyHtml();
 return cHomeHtml()}
export {changesHtml,homeHtml};
