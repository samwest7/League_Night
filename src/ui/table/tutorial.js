// LN-151: the scripted first game on Boardwalk against Rookie (design: LN-151 tutorial doc). app.js imports this
// file last, so these hooks wrap every other one. The script itself, with no screen, is in engine/tutorial.ts.
import {E,S,cur} from '../../engine/game.ts';
import {rigBallStart,rigFlip,rigOn,rookieStep} from '../../engine/tutorial.ts';
import {NET,PK,SET,saveSet} from '../state.js';
import {hero,render} from './render.js';
import {track} from '../account.js';

E.botTurn=p=>!NET.mode&&rookieStep(p);
// the player's next card is the one this ball's lesson needs
{const _f=E.flip;E.flip=function(p){if(rigOn()&&!NET.mode)rigFlip(p);return _f(p)}}
// each ball sets up its lesson; on the last ball, Rookie's lead is the reason to push
{const _s=E.startBall;E.startBall=function(...a){const r=_s.apply(this,a);
 if(rigOn()&&!NET.mode&&S.phase==='play'){const p=cur();if(!p.bot){rigBallStart(p);track('tut',{s:'b'+(p.taken+1)});
  const rk=S.players.find(q=>q.bot),d=rk?rk.ms-p.ms:0;
  if(p.taken===2&&d>0)setTimeout(()=>{if(rigOn()&&cur()===p&&S.flips===0)hero(`ROOKIE LEADS BY ${PK(d)}`,'Last ball')},1000);
  render()}}
 return r}}
// the first game counts as done once it ends, won or lost
{const _e=E.endMachine;E.endMachine=function(...a){const r=_e.apply(this,a);
 if(S.tutGame&&S.rig){const me=S.players.find(q=>!q.bot),rk=S.players.find(q=>q.bot);SET.tutDone=true;saveSet();track('tut',{s:'done',won:me&&rk&&me.ms>rk.ms?1:0,tips:S.rig.on?1:0})}
 return r}}
