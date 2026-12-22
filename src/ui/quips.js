// Rival chatter for the City Tour. Personal lines first, then the city's mood as a fallback.
export const QUIPS = {
  marina: { start: ['Nice night for it. Go easy on the ferry, eh?', 'Bank early, sleep well.'], big: ['Slow and steady fills the hold.', 'See? No need to rush.'], tilt: ['Oh dear. That was not like me.'], lead: ['Just a little cushion, that\u2019s all.'] },
  gus: { start: ['Evening. Flippers feel tight tonight.', 'I\u2019ve played this ferry since it was new.'], big: ['Still got it.', 'Steady hands, steady points.'], tilt: ['Huh. First one this year.'], lead: ['Don\u2019t mind me, just passing through.'] },
  pearl: { start: ['Take your time, dear. I always do.', 'Full sets only. That\u2019s the secret.'], big: ['Patience pays.', 'Waited for that one all ball.'], tilt: ['Well, that\u2019s embarrassing.'], lead: ['Oh my, look at that.'] },
  mac: { start: ['Welcome aboard. Mind the swells.', 'I don\u2019t gamble. I don\u2019t have to.'], big: ['Steady as she goes.', 'By the book, every time.'], tilt: ['...We will not speak of this.'], lead: ['The captain takes the helm.'] },
  remi: { start: ['Chains, chains, chains. Let\u2019s go!', 'Hope you like multiball.'], big: ['Chain complete! Ha!', 'Locked and loaded.'], tilt: ['Pushed it too far. Worth it.'], lead: ['Right on schedule.'] },
  chantal: { start: ['I finish what I start. Every time.', 'Bonne chance, you\u2019ll need it.'], big: ['Done and dusted.', 'That set had my name on it.'], tilt: ['Merde.'], lead: ['Told you I finish things.'] },
  dede: { start: ['MULTIBALL OR BUST!', 'I\u2019m only here for the multiball.'], big: ['Balls everywhere!', 'Now THAT\u2019S pinball.'], tilt: ['Too much shimmy.'], lead: ['Woo! Top of the board!'] },
  josee: { start: ['I time my multiballs. You should try it.', 'Welcome to the Hub City.'], big: ['Right on time.', 'Modes stacked, just like I planned.'], tilt: ['Hm. Bad timing.'], lead: ['And there\u2019s the lead.'] },
  brick: { start: ['Flip till it hurts. That\u2019s my motto.', 'I don\u2019t do safe.'], big: ['BOOM.', 'Fortune favours the reckless.'], tilt: ['Worth it.', 'Again! AGAIN!'], lead: ['Who\u2019s scared now?'] },
  sully: { start: ['Brakes are for quitters.', 'Fog\u2019s rolling in. Good luck seeing anything.'], big: ['All gas!', 'Didn\u2019t even look.'], tilt: ['Yeah, yeah, I know.'], lead: ['Eat my wake.'] },
  wren: { start: ['Let\u2019s see how far we can push it.', 'One more flip. Always one more flip.'], big: ['Pushed my luck and it pushed back. Nicely.', 'Ha! Called it.'], tilt: ['One flip too many. Classic.'], lead: ['Pushing ahead.'] },
  freddy: { start: ['Two warnings? That\u2019s when I get comfortable.', 'Welcome to the fog, friend.'], big: ['FOGHORN!', 'Out of the mist, into the money.'], tilt: ['Ah, the fog got me.'], lead: ['Can\u2019t see me? I\u2019m ahead.'] },
  ivy: { start: ['Good luck. Play smart.', 'Flippins is a different league.'], big: ['Clean.', 'Just reading the table.'], tilt: ['Misread that one.'], lead: ['Smart play adds up.'] },
  theo: { start: ['I\u2019ve read the rule sheet. Twice.', 'Did you know this one has a hidden lane?'], big: ['Exactly as the rules intended.', 'Textbook.'], tilt: ['That\u2019s... not in the rule sheet.'], lead: ['Optimal.'] },
  nadia: { start: ['It\u2019s all about the bonus.', 'I\u2019ll let my bonus do the talking.'], big: ['Bonus, bonus, bonus.', 'Multiplied and banked.'], tilt: ['My poor bonus!'], lead: ['The bonus always wins.'] },
  prof: { start: ['Class is in session.', 'I\u2019ve held this title a long time.'], big: ['As I lectured.', 'Elementary.'], tilt: ['Even professors make mistakes.'], lead: ['And that is how it\u2019s done.'] },
};
const MOOD = {
  hfx: { youtilt: ['Easy now, it\u2019s not a boat!', 'Gentle on the cabinet, love.'], youbig: ['Well played!', 'Oh, nicely done.'], turn: ['My turn, my turn.', 'Here goes nothing.'] },
  mct: { youtilt: ['Off the rails!', 'Ooh, that\u2019s gonna sting.'], youbig: ['Not bad. Not bad.', 'You\u2019re keeping up!'], turn: ['Watch and learn.', 'Chain time.'] },
  sj: { youtilt: ['HA! Welcome to Saint John!', 'Now you\u2019re playing like us.'], youbig: ['Lucky.', 'Okay, okay, that was good.'], turn: ['Hold my beer.', 'Full send.'] },
  fct: { youtilt: ['Patience. It\u2019s a long night.', 'Careful, the Prof is watching.'], youbig: ['Strong shot.', 'You might belong here.'], turn: ['Let\u2019s see.', 'My go.'] },
};
const pick = (a) => (a && a.length ? a[Math.floor(Math.random() * a.length)] : null);
export function quipFor(key, city, ev) { const q = QUIPS[key] || {}; return pick(q[ev]) || pick((MOOD[city] || {})[ev]); }
