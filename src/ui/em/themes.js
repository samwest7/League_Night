// A theme per machine (LN-233): ground, panel, line, quiet text and accent colours, the name's size on the glass, how far the picture shifts up (top), a picture and a floor
// (themeArt.js) and the lettering for its name (fonts/names, only the letters it needs). To add a machine: a row here, ART and FLOOR there.
import {ART,FLOOR} from './themeArt.js';
export const THEMES={
 boardwalk:{name:"Boardwalk",bg:'#2a1030',p:'#47204c',l:'#754070',mu:'#eed3dc',a:'#ffd27a',fs:22},
 ferry:{name:"Harbour Ferry",bg:'#0d2f3b',p:'#15485a',l:'#2c6b7c',mu:'#b4d6de',a:'#ffc46b',fs:21,top:-22},
 rail:{name:"Hub City Rail",bg:'#2b1a14',p:'#4a2c20',l:'#7a4e36',mu:'#e5c9b0',a:'#ffc15e',fs:17,top:-6},
 steps:{name:"Uptown Steps",bg:'#3a1a1e',p:'#5e2b2c',l:'#93504a',mu:'#f0cdbd',a:'#ffcf8a',fs:21,top:-20},
 bridge:{name:"Covered Bridge",bg:'#33160f',p:'#57271a',l:'#8a4b31',mu:'#f0cfb4',a:'#ffcb73',fs:22,top:-26},
 garrison:{name:"Garrison Guard",bg:'#33141a',p:'#5b2229',l:'#8f4440',mu:'#f2cfc0',a:'#ffd37a',fs:20,top:-16},
 chalk:{name:"Chalk It Up",bg:'#0a2f22',p:'#124836',l:'#2b6f55',mu:'#b7dccb',a:'#ffd668',fs:22,top:-14},
 light:{name:"Haunted Lighthouse",bg:'#110c33',p:'#231b59',l:'#40368a',mu:'#c3b9ee',a:'#ffd25e',fs:11,top:-4},
 kraken:{name:"Kraken Cruise",bg:'#08232c',p:'#0f3c48',l:'#22616f',mu:'#b0d2d5',a:'#ffc766',fs:23,top:-14},
 disco:{name:"Disco Inferno",bg:'#220a2c',p:'#411750',l:'#6d3480',mu:'#dfbde8',a:'#ffd05e',fs:16},
 cowboy:{name:"Space Cowboy",bg:'#1c0e33',p:'#3c1d4f',l:'#6b3a72',mu:'#e2bfd6',a:'#ffb45c',fs:15,top:-14},
 citadel:{name:"Citadel Noon Gun",bg:'#2c1028',p:'#4f1f38',l:'#83395a',mu:'#eec3cd',a:'#ffcf7a',fs:19,top:-44},
 hill:{name:"Magnetic Hill",bg:'#1a0f3d',p:'#33206a',l:'#5b3fa0',mu:'#d3c2f5',a:'#ffd86a',fs:16,top:-34},
 fog:{name:"Fog City",bg:'#14202c',p:'#243647',l:'#456078',mu:'#bccddb',a:'#ffdf9a',fs:19},
 blues:{name:"Blues on the River",bg:'#10123a',p:'#232760',l:'#454b9a',mu:'#c2c9f5',a:'#ffb35c',fs:18},
 sable:{name:"Sable Stampede",bg:'#3d2113',p:'#63391f',l:'#8f5a2d',mu:'#f3d6b0',a:'#ffd27d',fs:20,top:-26},
 schooner:{name:"Schooner Race",bg:'#0a2747',p:'#12406f',l:'#2c68a3',mu:'#b9d5ee',a:'#ffce6b',fs:23},
 speedway:{name:"Rocket Speedway",bg:'#1e1a26',p:'#3a2630',l:'#7a3a34',mu:'#eac6bb',a:'#ffc93f',fs:19,top:-50},
 port:{name:"Container Port",bg:'#08302f',p:'#0f4a49',l:'#27716d',mu:'#b2dad6',a:'#ffc34d',fs:16,top:-14},
 fiddle:{name:"Fiddlehead Frenzy",bg:'#0c2c20',p:'#174733',l:'#33704f',mu:'#b9dcc4',a:'#c9f58a',fs:14,top:-36},
 fin:{name:"Fundy Fin",bg:'#0a2740',p:'#123f62',l:'#2b6690',mu:'#b5d3e6',a:'#ffb667',fs:23,top:-18},
 pond:{name:"Pond Hockey",bg:'#1c2147',p:'#30386f',l:'#5563a8',mu:'#cdd5f3',a:'#ffbd8f',fs:19,top:-8},
 hoops:{name:"Peach Basket",bg:'#34180c',p:'#58290f',l:'#8f4c22',mu:'#f3cfae',a:'#ffc06a',fs:17,top:-14},
 pins:{name:"Candlepin",bg:'#2b1236',p:'#4b2259',l:'#7f4791',mu:'#e8c6ee',a:'#ffce7a',fs:20},
 donair:{name:"Donair Night",bg:'#35091f',p:'#5c1534',l:'#96355a',mu:'#f4c4d2',a:'#ffcf5a',fs:14,top:-6},
 timber:{name:"Timber!",bg:'#0f2c28',p:'#1d4a42',l:'#3a7568',mu:'#bddcd0',a:'#ffbe6e',fs:19},
 falls:{name:"Reversing Falls",bg:'#0a2f38',p:'#124b58',l:'#2b7685',mu:'#b5dbe1',a:'#ffcb8a',fs:16,top:-18},
 hurry:{name:"Hurry Hard",bg:'#0d2b4a',p:'#17426e',l:'#3670a6',mu:'#bcd6ec',a:'#ffcf4a',fs:17,top:-10}};
const BY={};for(const [k,t] of Object.entries(THEMES))BY[t.name.toLowerCase()]=k;
// a machine by name; the older editions ("Haunted Lighthouse II" on a board) share the newer ones' themes. Unknown machines (the editor's) get plain navy
export const themeKey=n=>BY[String(n||'').toLowerCase().replace(/ ii$/,'')]||null;
const PLAIN={name:'',bg:'#0b1022',p:'#171d37',l:'#39436f',mu:'#b5bee0',a:'#ffd873',fs:18};
export const themeOf=n=>THEMES[themeKey(n)]||PLAIN;
export const themeArt=(n,h=322)=>{const k=themeKey(n);return k&&ART[k]?ART[k](h):''};
export const themeFloor=n=>{const k=themeKey(n);return k&&FLOOR[k]?FLOOR[k]():''};
export const nameFont=n=>{const k=themeKey(n);return k&&!THEMES[k].nofont?`'nm-${k}',Barlow,sans-serif`:'Barlow,sans-serif'};
