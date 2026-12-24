// Bare globals the screens use (set by bundled scripts or the page), for checks/names.mjs.
declare var LeagueNight: any;
declare var EMReels: any;
declare var LeagueNightOpening: any; // em/bundle.js
declare var Peer: any; // PeerJS, loaded on demand for in-Claude play
interface Window { [k: string]: any }
interface Element { zRect(): DOMRect }
