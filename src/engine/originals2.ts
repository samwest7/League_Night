// The four original free-play machines, reworked (Sam, Dec 24). Since v0.59 they are what free play, online tables, the daily and the weekly play
// (src/engine/challenges.ts); the classics (G.M) stay for the tutorial, the machine editor and replays from older phones.
// Same nine shots and the same card counts as today's classics; only the objectives change.
// Rules depth is early dot matrix (modes, one multiball with jackpots and a super, a hurry-up, a hard wizard),
// but scores stay at 10,000 per unit like today (no era field = classic scoring and look).
const deck: any = { cards: { LO: 7, LR: 7, SC: 7, SP: 7, CB: 7, DT: 7, PB: 7, RR: 7, RO: 7, NU: 5, LZ: 3, RL: 5 }, warn: { PB: 2, SP: 1, DT: 1, LO: 1, RO: 1 } };

// board: the name their results and high score boards use, so the classic boards (by plain name) stay as they were
export const ED2: any[] = [
  {
    key: 'lighthouse2', name: 'Haunted Lighthouse', board: 'Haunted Lighthouse II', ed: 2, deck,
    blurb: 'Climb the tower, lock the lantern and light the beacon. Something is out there in the fog.',
    obj: [
      // Bonus ladder at the drop bank (tops out at 3x)
      { id: 'b2', n: 'Light the Lamp', bx: 1, r: ['DT', 'DT'], p: 1 },
      { id: 'b3', n: 'Fog Horn', bx: 3, after: 'b2', r: ['DT', 'CB'], p: 2 },
      // One lock path: up the left ramp into the lantern room (the scoop)
      { id: 'l1', lock: 1, n: 'Lock the Lantern', r: ['LR', 'SC'], p: 2 },
      { id: 'l2', lock: 1, n: 'Lock the Lens', after: 'l1', r: ['LR', 'SC'], p: 3 },
      { id: 'mb', n: 'Beacon Multiball', after: 'l2', mb: 1, r: ['SC', 'RR'], p: 5 },
      { id: 'jp', n: 'Beam Jackpot', jpOf: 'mb', jp: 1, r: ['RR', 'LO'], p: 8 },
      { id: 'sj', n: 'Super Beam', jpOf: 'mb', jp: 1, sj: 2, r: ['SC', 'CB'], p: 60 },
      // Three modes, started at the scoop
      { id: 'm1', n: 'Lantern Sweep', skill: 1, r: ['LO', 'RO', 'LO'], p: 8 },  // the beam sweeps the orbits
      { id: 'm2', n: 'Shipwreck Salvage', r: ['SC', 'DT', 'PB'], p: 7 },
      { id: 'm3', n: 'Ghost Ship', r: ['SC', 'CB', 'SP', 'RR'], p: 8 },
      // Frenzy: the pops are spirits, worth more every hit this ball
      { id: 'fz', n: 'Spirit Frenzy', fz: 1, rep: 1, r: ['PB', 'PB'], p: 1 },
      // Hurry-up: spin the fog in, then rescue the keeper at the scoop before the value runs out
      { id: 'tr', n: 'Fog Rolls In', rep: 1, lightHu: 'hu', r: ['SP', 'PB'], p: 1 },
      { id: 'hu', n: "Rescue the Keeper", rep: 1, hup: { from: 20, drop: 2, flips: 12 }, r: ['SC'], p: 20 },
      // Extra ball: captive ball lights, scoop collects
      { id: 'el', n: "Keeper's Log", el: 1, r: ['CB', 'CB', 'PB'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', eb: 1, after: 'el', r: ['SC', 'LO'], p: 3 },
      { id: 'my', n: 'Mystery', pw: 'my', r: ['SC', 'PB'], p: 1 },
      { id: 'kb', n: 'Light kickback', pw: 'kb', r: ['LO', 'DT'], p: 1 },
      // Wizard: every mode, a super jackpot and a keeper rescue
      { id: 'wz', n: 'Beacon of Doom', r: ['LO', 'LR', 'RR'], p: 13, needs: ['mb', 'm1', 'm2', 'm3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 13 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['SC', 'LR', 'RR'], p: 104 }],
  },
  {
    key: 'kraken2', name: 'Kraken Cruise', board: 'Kraken Cruise II', ed: 2, deck,
    blurb: 'Lock three tentacles on the captive ball, ink the deck with jackpots, and find Davy Jones.',
    obj: [
      // Bonus ladder at the spinner and drops (tops out at 4x)
      { id: 'b2', n: 'Swab the Deck', bx: 1, r: ['SP', 'PB'], p: 1 },
      { id: 'b3', n: 'Batten Down', bx: 3, after: 'b2', r: ['DT', 'DT'], p: 2 },
      { id: 'b4', n: 'Ink Cloud', bx: 4, after: 'b3', r: ['SP', 'SP', 'CB'], p: 2 },
      // One lock path: the captive ball, then up the right ramp. Three locks, shared like a real saucer
      { id: 'mb', n: 'Lock a Tentacle', mb: 1, slock: 5, r: ['CB'], p: 3 },
      { id: 'jp', n: 'Ink Jackpot', jpOf: 'mb', jp: 1, r: ['RR', 'SC'], p: 8 },
      { id: 'sj', n: 'Kraken Super', jpOf: 'mb', jp: 1, sj: 2, r: ['CB', 'SC'], p: 60 },
      // Three modes
      { id: 'm1', n: 'Port of Call', r: ['SC', 'LR', 'RR'], p: 7 },
      { id: 'm2', n: 'Whirlpool', skill: 1, r: ['SP', 'PB', 'CB'], p: 6 },
      { id: 'm3', n: 'Man Overboard', r: ['SC', 'RO', 'LR', 'CB'], p: 9 },          // a rescue in order
      // Frenzy: tentacles slap the captive ball
      { id: 'fz', n: 'Tentacle Frenzy', fz: 1, rep: 1, r: ['CB', 'PB'], p: 1 },
      // Hurry-up: spot the kraken on the orbits, then harpoon it at the captive ball
      { id: 'tr', n: 'Spot the Kraken', rep: 1, lightHu: 'hu', r: ['LO', 'RO'], p: 1 },
      { id: 'hu', n: 'Harpoon the Kraken', rep: 1, hup: { from: 20, drop: 2, flips: 8 }, r: ['CB'], p: 20 },
      // Extra ball: the drop bank lights, the scoop collects
      { id: 'el', n: "Captain's Bounty", el: 1, r: ['DT', 'DT', 'LO'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', eb: 1, after: 'el', r: ['SC', 'RR'], p: 3 },
      { id: 'my', n: 'Mystery', pw: 'my', r: ['SC', 'CB'], p: 1 },
      { id: 'pf', n: '2\u00d7 Playfield', pw: 'pf', r: ['RR', 'LO', 'SP'], p: 2 },
      { id: 'wz', n: "Davy Jones' Locker", r: ['CB', 'SC', 'LR'], p: 13, needs: ['mb', 'm1', 'm2', 'm3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 13 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['SC', 'LR', 'RR'], p: 104 }],
  },
  {
    key: 'disco2', name: 'Disco Inferno', board: 'Disco Inferno II', ed: 2, deck,
    blurb: 'Spin the turntable, lock two in the mirror ball and win the dance-off before Saturday Night.',
    obj: [
      // Bonus ladder at the pops and spinner (tops out at 3x)
      { id: 'b2', n: 'Light the Floor', bx: 1, r: ['PB', 'SP'], p: 1 },
      { id: 'b3', n: 'Glitter Ball', bx: 3, after: 'b2', r: ['SP', 'DT'], p: 2 },
      // One lock path: the spinner lights the mirror ball (captive ball) lock
      { id: 'l1', lock: 1, n: 'Lock the Mirror Ball', r: ['SP', 'CB'], p: 2 },
      { id: 'l2', lock: 1, n: 'Lock the Disco Ball', after: 'l1', r: ['CB', 'SC'], p: 3 },
      { id: 'mb', n: 'Disco Multiball', after: 'l2', mb: 1, r: ['SC', 'RR'], p: 5 },
      { id: 'jp', n: 'Mirror Ball Jackpot', jpOf: 'mb', jp: 1, r: ['LR', 'RR'], p: 8 },
      { id: 'sj', n: 'Super Disco', jpOf: 'mb', jp: 1, sj: 2, r: ['SC', 'CB'], p: 60 },
      // Three modes; the dance-off is a race: the first player to finish scores full points
      { id: 'm1', n: 'Strobe Mode', r: ['SC', 'PB', 'DT'], p: 7 },
      { id: 'm2', n: 'Soul Train', skill: 1, r: ['LR', 'RR', 'LR'], p: 8 },
      { id: 'm3', n: 'Dance-Off', race: 1, r: ['SC', 'LO', 'RO', 'SP'], p: 8 },
      // Frenzy: the turntable (spinner) scores more every spin this ball
      { id: 'fz', n: 'Turntable Frenzy', fz: 1, rep: 1, r: ['SP', 'SP'], p: 1 },
      // Hurry-up: request a song at the drops, dance the last dance at the scoop
      { id: 'tr', n: 'Request a Song', rep: 1, lightHu: 'hu', r: ['PB', 'LO'], p: 1 },
      { id: 'hu', n: 'Last Dance', rep: 1, hup: { from: 20, drop: 2, flips: 12 }, r: ['SC'], p: 20 },
      { id: 'el', n: 'Light extra ball', el: 1, r: ['DT', 'CB'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', eb: 1, after: 'el', r: ['SC', 'LR'], p: 3 },
      { id: 'my', n: 'Mystery', pw: 'my', r: ['SC', 'SP'], p: 1 },
      { id: 'pf', n: '2\u00d7 Playfield', pw: 'pf', r: ['LR', 'PB', 'RO'], p: 2 },
      { id: 'wz', n: 'Saturday Night', r: ['SP', 'LO', 'SC'], p: 13, needs: ['mb', 'm1', 'm2', 'm3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 13 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['SC', 'LR', 'RR'], p: 104 }],
  },
  {
    key: 'cowboy2', name: 'Space Cowboy', board: 'Space Cowboy II', ed: 2, deck,
    blurb: 'Round up the herd on the left ramp, lasso the orbits and ride out the stampede to the final frontier.',
    obj: [
      // Bonus ladder at the asteroid drops (tops out at 3x)
      { id: 'b2', n: 'Saddle Up', bx: 1, r: ['DT', 'DT'], p: 1 },
      { id: 'b3', n: 'Spurs', bx: 3, after: 'b2', r: ['DT', 'RO'], p: 2 },
      // One lock path: the left ramp corral. Fixes today's 5x Left Ramp multiball that almost never starts
      { id: 'l1', lock: 1, n: "Round 'Em Up", r: ['LR', 'CB'], p: 2 },
      { id: 'l2', lock: 1, n: 'Close the Corral', after: 'l1', r: ['LR', 'SC'], p: 3 },
      { id: 'mb', n: 'Cosmic Stampede', after: 'l2', mb: 1, r: ['LR', 'RR'], p: 5 },
      { id: 'jp', n: 'Stampede Jackpot', jpOf: 'mb', jp: 1, r: ['RR', 'LO'], p: 8 },
      { id: 'sj', n: 'Super Stampede', jpOf: 'mb', jp: 1, sj: 2, r: ['CB', 'SC'], p: 60 },
      // Three modes; the duel is a race
      { id: 'm1', n: 'Lasso Mode', skill: 1, r: ['RO', 'RO', 'SP'], p: 6 },
      { id: 'm2', n: 'Asteroid Rustlers', r: ['SC', 'DT', 'PB'], p: 7 },
      { id: 'm3', n: 'High Noon Duel', race: 1, r: ['SC', 'LO', 'RO', 'CB'], p: 8 },
      // Frenzy: laser ramps
      { id: 'fz', n: 'Laser Frenzy', fz: 1, rep: 1, r: ['LR', 'RR'], p: 1 },
      // Hurry-up: a comet streaks past the spinner; catch it at the captive ball
      { id: 'tr', n: 'Comet Sighted', rep: 1, lightHu: 'hu', r: ['SP', 'PB'], p: 1 },
      { id: 'hu', n: 'Catch the Comet', rep: 1, hup: { from: 20, drop: 2, flips: 11 }, r: ['CB'], p: 20 },
      { id: 'el', n: 'Light extra ball', el: 1, r: ['CB', 'PB'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', eb: 1, after: 'el', r: ['SC', 'RO'], p: 3 },
      { id: 'my', n: 'Mystery', pw: 'my', r: ['SC', 'DT'], p: 1 },
      { id: 'kb', n: 'Light kickback', pw: 'kb', r: ['RO', 'DT'], p: 1 },
      { id: 'wz', n: 'Final Frontier', r: ['LO', 'RR', 'SC'], p: 13, needs: ['mb', 'm1', 'm2', 'm3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 13 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['SC', 'LR', 'RR'], p: 104 }],
  },
];
