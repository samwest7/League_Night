// City Tour: a solo campaign across the Maritimes. Halifax -> Moncton -> Saint John -> Fredericton.
// Every tour machine has its own 52-card deck (shot mix, warning values, rescue cards) and an era:
//   em     electromechanical (1960s-70s): no multiball, no jackpots, a "Special" instead of a wizard
//   ss     early solid-state (1978-85): simple 2-ball multiball, no super jackpots
//   dmd    dot-matrix era (1990s): multiball, jackpots, super jackpots, wizard modes
//   modern (2015+): everything, plus video modes
// Objective extras (see game.ts): race (first player to finish gets full value), ot (+value per flip this ball),
// lap (repeatable, worth more each lap), hurry (only within the first N flips of a ball), fog (last N cubes hidden
// until you flip that shot), sj (super jackpot: needs N jackpots since the last super), video (modern video mode).
// v0.58 jackpots: jpOf names the multiball a jackpot belongs to (default: the machine's first multiball). Jackpots score 1x..5x
// their base within a multiball, then lock until the super; each super goes up 1x. Keep a super's base >= 7.5x its jackpot's.
// Rows (design guide "Step rows"): steps link with after, one parent each, at most five steps a row; sn = the row's one-word name.

const deck = (cards: Record<string, number>, warn: Record<string, number>) => ({ cards, warn });

export const TOUR_MACHINES: any[] = [
  // ------------------------------------------------------------------ Halifax
  { key: 'ferry', name: 'Harbour Ferry', era: 'em', year: 1968, city: 'hfx', bmax: 10, col: '#5fb3c9',
    blurb: 'Gentle 1960s add-a-ball game about the oldest saltwater ferry crossing. Spell FERRY to light the Special.',
    deck: deck({ TL: 7, ST: 8, SC: 7, PB: 9, SP: 6, DT: 7, NU: 4, RL: 3, LZ: 1 }, { PB: 1, SP: 2 }), // LN-112: the spinner's 6 cards carry 2 warnings (one spinner card became a pop); the drop bank is safe now, so the danger stays the same
    obj: [
      { id: 'm1', n: 'Top Lanes A-B-C', bx: 1, r: ['TL', 'TL', 'TL'], p: 3 },              // rollovers light 2× bonus
      { id: 'el', n: 'Drop the Nets', r: ['DT', 'DT', 'DT'], p: 3, el: 1 },               // drop bank lights the saucer for an extra ball
      { id: 'eb', n: 'Collect extra ball', r: ['SC'], p: 3, eb: 1, after: 'el' },
      { id: 'f1', n: 'F-E-R', r: ['ST', 'ST', 'ST'], p: 4 },                              // standups spell FERRY
      { id: 'f2', n: 'R-Y', r: ['ST', 'ST', 'TL'], p: 5, after: 'f1', skill: 1 },
      { id: 'dk', n: 'Dock the Ferry', r: ['SC', 'PB', 'SP'], p: 4 },
      { id: 'cb', n: 'Purser Collects', rep: 1, collect: 1, r: ['SC', 'TL', 'PB'], p: 1 },      // saucer collects the bonus ladder (max 10,000) so it can build again
      { id: 'r1', n: 'Ring the Bell', rep: 1, r: ['SP', 'PB'], p: 2 },
      { id: 'r2', n: 'Harbour Lights', rep: 1, r: ['PB', 'PB', 'DT'], p: 2 },
      { id: 'wz', n: 'Ferry Special', r: ['SC', 'TL', 'ST', 'PB', 'DT'], p: 25, needs: ['f2', 'dk', 'el', 'm1'] }
    ] },
  { key: 'citadel', name: 'Citadel Noon Gun', era: 'dmd', year: 1991, city: 'hfx', col: '#ff5a4e',
    blurb: 'Early dot matrix fortress game. Wind the clock and fire the noon gun before it goes quiet.',
    deck: deck({ LO: 5, RO: 5, LR: 6, TL: 4, ST: 4, DT: 6, SC: 5, PB: 4, BT: 5, NU: 4, RL: 3, LZ: 1 }, { PB: 2, LO: 1, RO: 1 }),
    obj: [
      { id: 'm1', n: 'Fortress Walls', bx: 1, r: ['DT', 'DT', 'DT'], p: 6 },
      { id: 'x3', n: 'Full Broadside', bx: 3, after: 'm1', r: ['DT', 'DT', 'BT'], p: 4 },
      { id: 'l1', lock: 1, n: 'Load the Cannon', r: ['LR', 'LR', 'SC'], p: 3 },
      { id: 'mb', n: 'Cannon Barrage', r: ['SC', 'LR', 'BT'], p: 5, after: 'l1', mb: 1 },
      { id: 'jp', n: 'Barrage Jackpot', jpOf: 'mb', r: ['LO', 'RO'], p: 7, jp: 1 },
      { id: 'sj', n: 'Super Barrage', jpOf: 'mb', sj: 2, jp: 1, r: ['SC', 'BT', 'LR'], p: 53 },
      { id: 'fz', n: 'Rampart Frenzy', fz: 1, rep: 1, r: ['LR', 'LR'], p: 2 },
      { id: 'm2', n: 'Signal Flags', r: ['TL', 'TL', 'ST'], p: 7, skill: 1 },
      { id: 'm3', n: 'Hold the Fort', r: ['DT', 'DT', 'BT', 'ST'], p: 7 },
      { id: 'wc', n: 'Wind the Clock', rep: 1, lightHu: 'hu', r: ['RO', 'PB'], p: 2 },
      { id: 'hu', n: 'Noon Gun', rep: 1, hup: { from: 20, drop: 4, flips: 4 }, r: ['SC'], p: 20 },
      { id: 'kb', n: 'Light kickback', pw: 'kb', r: ['LO', 'ST'], p: 1 },
      { id: 'el', n: 'Light extra ball', r: ['ST', 'BT'], p: 2, el: 1 },
      { id: 'eb', n: 'Collect extra ball', r: ['SC', 'RO', 'ST'], p: 3, eb: 1, after: 'el' },
      { id: 'r1', n: 'Sentry Rounds', rep: 1, r: ['TL', 'PB', 'RO'], p: 2 },
      { id: 'wz', n: "Twelve O'Clock", r: ['BT', 'LO', 'RO', 'SC'], p: 13, needs: ['fz', 'm2', 'm3', 'mb'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 13 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['BT', 'SC', 'LR'], p: 104 }] },
  { key: 'schooner', name: 'Schooner Race', era: 'modern', year: 2019, city: 'hfx', col: '#3fa7ff',
    blurb: 'Modern racing-schooner game. Two multiballs, five races to win, and a wizard mode almost nobody sees.',
    deck: deck({ LO: 4, RO: 4, LR: 5, RR: 5, SC: 6, SP: 5, MG: 5, UF: 5, PB: 4, DT: 2, NU: 4, RL: 2, LZ: 1 }, { PB: 2, SP: 1, LO: 1, RO: 1, MG: 1 }),
    obj: [
      { id: 'b2', n: 'Trim the Sails', bx: 1, r: ['PB', 'PB'], p: 3 },
      { id: 'b3', n: 'Gale Force', bx: 3, after: 'b2', r: ['SP', 'MG'], p: 4 },
      { id: 'b4', n: 'Storm Surge', bx: 4, after: 'b3', r: ['SP', 'UF', 'MG'], p: 5 },
      { id: 'pf', n: '2\u00d7 Playfield', pw: 'pf', r: ['MG', 'DT'], p: 1 },
      { id: 'l1', lock: 1, n: 'Hoist sail 1', r: ['SC', 'MG'], p: 2 },
      { id: 'l2', lock: 1, n: 'Hoist sail 2', r: ['SC', 'UF'], p: 3, after: 'l1' },
      { id: 'mb', n: 'Full Sail Multiball', r: ['RR', 'LR'], p: 5, after: 'l2', mb: 1 },
      { id: 'jp', n: 'Full Sail Jackpot', jpOf: 'mb', r: ['LR', 'RR'], p: 8, jp: 1 },
      { id: 'sj', n: 'Full Sail Super', jpOf: 'mb', sj: 2, jp: 1, r: ['UF', 'MG', 'SC'], p: 60 },
      { id: 'rw', n: 'Read the Weather', r: ['DT', 'DT'], p: 3, lightHu: 'hu' },
      { id: 'mb2', n: 'Storm Multiball', r: ['UF', 'UF', 'MG'], p: 6, after: 'rw', mb: 1 },
      { id: 'jp2', n: 'Storm Jackpot', jpOf: 'mb2', r: ['MG', 'SP'], p: 9, jp: 1 },
      { id: 'sj2', n: 'Storm Super', jpOf: 'mb2', sj: 3, jp: 1, r: ['LO', 'RO', 'SC'], p: 68 },
      { id: 't1', n: 'Tack to the Mark', race: 1, r: ['LO', 'RO', 'LO'], p: 8 },
      { id: 't2', n: 'Round the Mark', after: 't1', r: ['UF', 'LR'], p: 10 },
      { id: 'v1', n: 'Round the Buoy', video: 'regatta', r: ['UF', 'LR'], p: 6 },
      { id: 'v2', n: 'Buoy Run', after: 'v1', r: ['UF', 'LR', 'SC'], p: 9 },
      { id: 's1', n: 'Storm Run', r: ['PB', 'SP', 'SP'], p: 6, skill: 1, lightHu: 'hu' },
      { id: 's2', n: 'Ride the Gale', after: 's1', r: ['SP', 'MG'], p: 8 },
      { id: 'h1', n: 'Harbour Pilot', r: ['RO', 'DT', 'SC'], p: 6 },
      { id: 'h2', n: 'Pilot Home', after: 'h1', r: ['SC', 'LR'], p: 8 },
      { id: 'k1', n: 'Spinnaker', r: ['SP', 'SP', 'UF'], p: 6 },
      { id: 'k2', n: 'Full Spinnaker', after: 'k1', r: ['MG', 'RR'], p: 8 },
      { id: 'hu', n: 'Rogue Wave', rep: 1, hup: { from: 25, drop: 3, flips: 6 }, r: ['SC'], p: 25 },
      { id: 'r1', n: 'Harbour Traffic', rep: 1, r: ['LO', 'SP', 'PB'], p: 2, lightHu: 'hu' },
      { id: 'wz', n: 'Fastest Fleet', once: 1, r: ['LO', 'LR', 'RR', 'RO', 'SC'], p: 20, needs: ['sj', 'sj2', 't2', 'v2', 's2', 'h2', 'k2'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 20 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['SC', 'LR', 'RR'], p: 160 }] },
  // ------------------------------------------------------------------ Moncton
  { key: 'rail', name: 'Hub City Rail', era: 'em', year: 1972, city: 'mct', bmax: 12, col: '#e0a64a',
    blurb: 'Railway-yard EM from 1972. Run the old line from Moncton to Halifax station by station, couple the cars for an extra ball, and the Express Line Special.',
    deck: deck({ SC: 7, ST: 8, TL: 7, PB: 8, DT: 8, SP: 6, NU: 4, RL: 3, LZ: 1 }, { PB: 1, SP: 2 }), // LN-112: the spinner's 6 cards carry 2 warnings; the drop bank is safe now, so the danger stays the same
    obj: [
      // the timetable: each station on the old line, saucer = the platform, standups = mile posts
      { id: 't1', n: 'Depart Moncton', r: ['SC'], p: 2 },
      { id: 't2', n: 'Shediac Spur', after: 't1', r: ['ST', 'ST'], p: 3 },
      { id: 't3', n: 'Sackville Marsh', after: 't2', r: ['TL', 'TL', 'DT'], p: 5 },
      { id: 't4', n: 'Arrive Halifax', after: 't3', r: ['SC', 'ST', 'TL', 'DT'], p: 8 },
      { id: 'm1', n: 'Whistle Stop 2×', bx: 1, skill: 1, r: ['PB', 'PB', 'SP'], p: 6 },  // EM: 2× is the only multiplier
      { id: 'cp', n: 'Couple the Cars', el: 1, r: ['DT', 'DT', 'DT'], p: 4 },           // drop bank lights the extra ball
      { id: 'eb', n: 'Collect extra ball', after: 'cp', eb: 1, r: ['SC', 'TL'], p: 3 },
      { id: 'fc', n: 'Freight Collect', rep: 1, collect: 1, r: ['SC', 'TL', 'DT'], p: 1 },     // saucer collects the bonus (max 12,000)
      { id: 'r1', n: 'Crossing Bell', rep: 1, r: ['PB', 'SP', 'TL'], p: 2 },
      { id: 'r2', n: 'Coal Tender', rep: 1, r: ['ST', 'PB', 'SP'], p: 2 },
      { id: 'wz', n: 'Express Line Special', r: ['SC', 'TL', 'ST', 'DT', 'PB'], p: 25, needs: ['t4', 'm1'] }
    ] },
  { key: 'hill', name: 'Magnetic Hill', era: 'dmd', year: 1995, city: 'mct', col: '#b46bff',
    blurb: '90s dot-matrix game where the ball rolls uphill. Put it in neutral for Roll Uphill Multiball, coast back down for the hurry-up, and visit the zoo and water park on the way to Anti-Gravity.',
    deck: deck({ LO: 5, RO: 5, LR: 5, RR: 4, SC: 5, SP: 5, MG: 5, CB: 4, PB: 5, NU: 5, RL: 3, LZ: 1 }, { PB: 2, SP: 1, MG: 1, LO: 1 }),
    obj: [
      // the magnet holds the ball at the foot of the hill; in neutral it rolls back 'uphill'
      { id: 'l1', lock: 1, n: 'Park at the Bottom', r: ['MG', 'SC'], p: 2 },
      { id: 'l2', lock: 1, n: 'Put It in Neutral', after: 'l1', r: ['MG', 'LR'], p: 3 },
      { id: 'mb', n: 'Roll Uphill Multiball', after: 'l2', mb: 1, r: ['LR', 'RR', 'MG'], p: 5 },
      { id: 'jp', n: 'Hill Jackpot', jpOf: 'mb', jp: 1, r: ['LR', 'RR'], p: 8 },
      { id: 'sj', n: 'Super Jackpot', jpOf: 'mb', sj: 2, jp: 1, r: ['MG', 'MG', 'CB'], p: 60 },
      { id: 'b2', n: 'Coast Backwards 2\u00d7', bx: 1, skill: 1, r: ['LO', 'RO', 'LO'], p: 5 },
      { id: 'b3', n: 'Downhill Run 3\u00d7', bx: 3, after: 'b2', r: ['LO', 'RO', 'SC'], p: 4 },
      // three modes for the wizard
      { id: 'm1', n: 'Hill Climb', ot: 1, r: ['SP', 'SP', 'PB'], p: 4 },               // the spinner climbs the hill
      { id: 'm2', n: 'Wildlife Park', r: ['CB', 'PB', 'SC'], p: 6 },                   // the zoo next door
      { id: 'm3', n: 'Water Park Slide', r: ['RR', 'LR', 'RR'], p: 6 },
      // hurry-up
      { id: 'nu', n: 'Car in Neutral', rep: 1, lightHu: 'hu', r: ['SP', 'PB'], p: 2 },
      { id: 'hu', n: 'Coast Back Down', rep: 1, hup: { from: 20, drop: 2, flips: 8 }, r: ['LO'], p: 20 },
      { id: 'my', n: 'Mystery', pw: 'my', r: ['SC', 'PB'], p: 1 },
      { id: 'fz', n: 'Gift Shop Frenzy', fz: 1, rep: 1, r: ['PB', 'PB'], p: 1 },
      { id: 'el', n: 'Light extra ball', el: 1, r: ['CB', 'CB'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', after: 'el', eb: 1, r: ['SC', 'MG'], p: 3 },
      { id: 'wz', n: 'Anti-Gravity', r: ['MG', 'LR', 'RR'], p: 14, needs: ['mb', 'm1', 'm2', 'm3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 14 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['MG', 'LR', 'RR'], p: 112 }
    ] },
  { key: 'speedway', name: 'Rocket Speedway', era: 'modern', year: 2021, city: 'mct', col: '#ff7a1a',
    blurb: 'Modern stock-car game. Qualify for Green Flag Multiball, bring out the pace car under caution, beat the pit clock, and win the photo finish.',
    deck: deck({ LO: 5, RO: 6, LR: 5, RR: 5, UF: 5, SP: 4, TY: 6, DT: 4, PB: 4, NU: 5, RL: 2, LZ: 1 }, { PB: 2, LO: 1, RO: 1, SP: 1, TY: 1 }),
    obj: [
      { id: 'lp', n: 'Lap', lap: 2, r: ['LO', 'RO'], p: 4 },                            // orbits = laps, worth more each time
      { id: 'q1', n: 'Qualify', r: ['TY'], p: 2 },                                 // the stock car toy
      { id: 'q2', n: 'Pole Position', after: 'q1', r: ['TY', 'RO'], p: 3 },
      { id: 'mb', n: 'Green Flag Multiball', sn: 'Green', after: 'q2', mb: 1, r: ['LR', 'RR'], p: 5 },
      { id: 'jp', n: 'Draft Jackpot', jpOf: 'mb', jp: 1, r: ['LR', 'RR'], p: 8 },
      { id: 'sj', n: 'Super Jackpot', jpOf: 'mb', sj: 2, jp: 1, r: ['UF', 'TY', 'LO'], p: 60 },
      { id: 'c1', n: 'Caution Flag', r: ['DT', 'DT', 'TY'], p: 4 },
      { id: 'mb2', n: 'Pace Car Multiball', sn: 'Pace', after: 'c1', mb: 1, r: ['UF', 'TY', 'RR'], p: 6 },
      { id: 'jp2', n: 'Pace Car Jackpot', jpOf: 'mb2', jp: 1, r: ['UF', 'LR'], p: 14 },
      { id: 'ps', n: 'Pit Stop', video: 'pitstop', r: ['TY', 'UF'], p: 6 },
      { id: 'b2', n: 'Burnout 2\u00d7', bx: 1, skill: 1, r: ['SP', 'SP', 'PB'], p: 5 },
      { id: 'b3', n: 'Nitro 3\u00d7', bx: 3, after: 'b2', r: ['SP', 'PB', 'TY'], p: 4 },
      { id: 'rc', n: 'Photo Finish', race: 1, r: ['LO', 'LR', 'RR', 'RO'], p: 14 },
      { id: 'r1', n: 'Pit Lane', rep: 1, collect: 2, r: ['SP', 'PB', 'DT'], p: 2 },          // collects the bonus and keeps it
      { id: 'pc', n: 'Pit Crew Signal', rep: 1, lightHu: 'hu', r: ['SP', 'PB'], p: 2 }, // lights the pit clock
      { id: 'hu', n: 'Beat the Pit Clock', rep: 1, hup: { from: 25, drop: 3, flips: 6 }, r: ['UF'], p: 25 },
      { id: 'r2', n: 'Draft Pass', rep: 1, r: ['TY', 'UF', 'LO'], p: 2 },
      { id: 'pf', n: '2\u00d7 Playfield', pw: 'pf', r: ['TY', 'DT'], p: 1 },
      { id: 'el', n: 'Lead a Lap', el: 1, r: ['LO', 'RO', 'LO'], p: 3 },
      { id: 'eb', n: 'Collect extra ball', after: 'el', eb: 1, r: ['TY'], p: 3 },
      { id: 'wz', n: 'Checkered Flag', once: 1, r: ['LO', 'LR', 'RR', 'RO', 'TY'], p: 20, needs: ['mb2', 'ps', 'rc', 'b3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 20 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['TY', 'LR', 'RR'], p: 160 }
    ] },
  // ------------------------------------------------------------------ Saint John
  { key: 'steps', name: 'Uptown Steps', era: 'em', year: 1966, city: 'sj', bmax: 12, col: '#d9534f',
    blurb: 'Steep-hill EM from 1966. Climb Saint John from Market Slip to Fort Howe; every step up costs one more shot than the last.',
    deck: deck({ TL: 8, ST: 8, SC: 7, PB: 6, DT: 7, SP: 8, NU: 4, RL: 3, LZ: 1 }, { PB: 2, SP: 1 }), // one pop card became a spinner: 6 two-warning cards, the top of the 3 to 6 range
    obj: [
      // the climb up King Street: each step needs one more shot
      { id: 's1', n: 'Market Slip', r: ['ST'], p: 2 },
      { id: 's2', n: 'King Street', after: 's1', r: ['ST', 'TL'], p: 4 },
      { id: 's3', n: 'King Square', after: 's2', r: ['ST', 'TL', 'SC'], p: 6 },
      { id: 's4', n: 'Fort Howe Lookout', after: 's3', r: ['ST', 'TL', 'SC', 'DT'], p: 10 },
      { id: 'm1', n: 'Double Bonus', bx: 1, r: ['TL', 'TL', 'TL'], p: 4 },            // A-B-C rollovers
      { id: 'm2', n: 'City Market', skill: 1, r: ['PB', 'PB', 'SP'], p: 6 },
      { id: 'el', n: 'Light extra ball', el: 1, r: ['DT', 'DT', 'SC'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', after: 'el', eb: 1, r: ['TL', 'ST'], p: 3 },
      { id: 'r1', n: 'Corner Store Collect', rep: 1, collect: 1, r: ['PB', 'SP', 'TL'], p: 2 }, // collects the bonus (max 12,000)
      { id: 'r2', n: 'Brick Sidewalk', rep: 1, r: ['DT', 'ST', 'SC'], p: 2 },
      { id: 'wz', n: 'Hilltop Special', r: ['SC', 'TL', 'ST', 'PB', 'DT'], p: 28, needs: ['s4', 'm1', 'm2'] }
    ] },
  { key: 'fog', name: 'Fog City', era: 'dmd', year: 1997, city: 'sj', col: '#9fb4c7',
    blurb: 'Brutal 90s harbour game. Shots hide in the fog until you flip them, the foghorn lights the Partridge Island rescue, and Reversing Falls runs backwards.',
    deck: deck({ LO: 4, RO: 5, LR: 5, RR: 5, SC: 5, DT: 5, PB: 5, SP: 5, CB: 4, NU: 5, RL: 3, LZ: 1 }, { PB: 2, SP: 1, LO: 1, RO: 1, DT: 1 }),
    obj: [
      { id: 'l1', lock: 1, n: 'Ship in the Fog', r: ['SC', 'LR', 'DT'], p: 2 },
      { id: 'mb', n: 'Harbour Lights Multiball', after: 'l1', mb: 1, r: ['RR', 'LO', 'CB'], p: 5 },
      { id: 'jp', n: 'Foghorn Jackpot', jpOf: 'mb', jp: 1, r: ['LR', 'RR'], p: 10 },
      { id: 'sj', n: 'Super Jackpot', jpOf: 'mb', sj: 2, jp: 1, r: ['CB', 'SC', 'RO'], p: 75 },
      // three modes for the wizard
      { id: 'm1', n: 'Lost in the Fog', fog: 2, r: ['LO', 'DT', 'RR', 'CB'], p: 10 },   // shots hide until you flip them
      { id: 'm2', n: 'Lighthouse Beam', fog: 1, skill: 1, r: ['LO', 'RO', 'LO'], p: 8 },
      { id: 'm3', n: 'Reversing Falls', r: ['LR', 'RR', 'LR'], p: 8 },                 // the river that runs backwards
      { id: 'b2', n: 'Clearing Skies 2\u00d7', bx: 1, r: ['DT', 'DT', 'SC'], p: 4 },
      { id: 'b3', n: 'Sunshine 3\u00d7', bx: 3, after: 'b2', r: ['LR', 'RR', 'DT'], p: 4 },
      // hurry-up
      { id: 'fh', n: 'Sound the Foghorn', rep: 1, lightHu: 'hu', r: ['PB', 'SP', 'RO'], p: 2 },
      { id: 'hu', n: 'Partridge Island Rescue', rep: 1, hup: { from: 20, drop: 3, flips: 6 }, r: ['SC'], p: 20 },
      { id: 'kb', n: 'Light kickback', pw: 'kb', r: ['LO', 'DT'], p: 1 },
      { id: 'r1', n: 'Buoy Bell', rep: 1, r: ['PB', 'SP', 'DT'], p: 2 },
      { id: 'el', n: 'Light extra ball', el: 1, r: ['CB', 'DT'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', after: 'el', eb: 1, r: ['SC', 'LO'], p: 3 },
      { id: 'wz', n: 'Clear Skies', r: ['LO', 'RR', 'RO'], p: 14, needs: ['mb', 'm1', 'm2', 'm3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 14 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['CB', 'LR', 'RR'], p: 112 }
    ] },
  { key: 'port', name: 'Container Port', era: 'modern', year: 2018, city: 'sj', col: '#2ec4b6',
    blurb: 'Modern cargo game. Stack three containers for multiball, signal the pilot to berth the ship, and run the crane in the video mode. Payday collects your bonus and keeps it.',
    deck: deck({ LO: 5, RO: 5, LR: 5, RR: 5, SC: 4, MG: 4, TY: 5, CB: 5, PB: 2, DT: 4, NU: 5, RL: 2, LZ: 1 }, { PB: 2, LO: 1, RO: 1, MG: 1 }),
    obj: [
      { id: 'mb', n: 'Load a Container', slock: 3, mb: 1, r: ['TY', 'CB'], p: 3 },        // three locks stack the containers, then multiball
      { id: 'jp', n: 'Cargo Jackpot', jpOf: 'mb', jp: 1, r: ['LR', 'RR'], p: 8 },
      { id: 'sj', n: 'Super Jackpot', jpOf: 'mb', sj: 2, jp: 1, r: ['TY', 'MG', 'SC'], p: 60 },
      // second multiball (design guide: moderns have two or three, later ones harder to start): the Fundy tide lifts the ships
      { id: 't1', n: 'Watch the Tide', r: ['MG', 'DT', 'DT'], p: 3 },
      { id: 't2', n: 'Tide Turns', after: 't1', r: ['CB', 'SC'], p: 4 },
      { id: 'mb2', n: 'High Tide Multiball', after: 't2', mb: 1, r: ['LR', 'RR', 'MG'], p: 6 },
      { id: 'jp2', n: 'High Tide Jackpot', jpOf: 'mb2', jp: 1, r: ['MG', 'CB'], p: 9 },
      { id: 'sj2', n: 'High Tide Super', jpOf: 'mb2', sj: 3, jp: 1, r: ['LO', 'RO', 'SC'], p: 68 },
      { id: 'm1', n: 'Crane Operator', video: 'crane', r: ['MG', 'CB'], p: 6 },
      { id: 'b2', n: 'Customs Check 2\u00d7', bx: 1, skill: 1, r: ['DT', 'DT', 'TY'], p: 5 },
      { id: 'b3', n: 'Bonded Warehouse 3\u00d7', bx: 3, after: 'b2', r: ['DT', 'TY', 'MG'], p: 4 },
      { id: 'm3', n: 'Night Shift', ot: 1, r: ['PB', 'DT', 'LO'], p: 4 },
      { id: 'pf', n: '2\u00d7 Playfield', pw: 'pf', r: ['TY', 'DT'], p: 1 },
      // hurry-up
      { id: 'sp', n: 'Signal the Pilot', rep: 1, lightHu: 'hu', r: ['RO', 'DT', 'LO'], p: 2 },
      { id: 'hu', n: 'Berth the Ship', rep: 1, hup: { from: 25, drop: 3, flips: 7 }, r: ['TY'], p: 25 },
      { id: 'el', n: 'Light extra ball', el: 1, r: ['TY', 'CB'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', after: 'el', eb: 1, r: ['SC', 'RO', 'TY'], p: 3 },
      { id: 'pd', n: 'Payday', rep: 1, collect: 2, r: ['RO', 'TY', 'SC'], p: 2 },          // the dock crew's payday collects the bonus and keeps it
      { id: 'r1', n: 'Forklift', rep: 1, r: ['PB', 'DT', 'LO'], p: 2 },
      { id: 'wz', n: 'Full Manifest', once: 1, r: ['LO', 'LR', 'RR', 'RO', 'TY'], p: 15, needs: ['mb', 'sj', 'b3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 15 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['TY', 'LR', 'RR'], p: 120 }
    ] },
  // ------------------------------------------------------------------ Fredericton (Flippins)
  { key: 'bridge', name: 'Covered Bridge', era: 'em', year: 1964, city: 'fct', bmax: 15, col: '#c98a4b',
    blurb: "Country-road EM from 1964. Cross the world's longest covered bridge, pay the toll to collect your bonus, and win the Special.",
    deck: deck({ TL: 8, ST: 8, SC: 8, PB: 6, SP: 8, DT: 6, NU: 4, RL: 3, LZ: 1 }, { PB: 2, SP: 1 }), // one pop card became a spinner: 6 two-warning cards, the top of the 3 to 6 range
    obj: [
      { id: 'm1', n: 'Hartland Crossing', r: ['ST', 'ST', 'ST'], p: 6 },               // standups = the bridge spans
      { id: 'm2', n: 'Hay Wagon 2×', bx: 1, r: ['TL', 'TL', 'SC'], p: 5 },
      { id: 'm3', n: 'Barn Dance', skill: 1, r: ['PB', 'PB', 'SP'], p: 6 },
      { id: 'kb', n: 'Kissing Bridge', r: ['SC', 'ST', 'PB'], p: 7 },                         // what locals called covered bridges
      { id: 'pt', n: 'Pay the Toll', rep: 1, collect: 1, r: ['SC', 'SP', 'TL'], p: 1 },          // saucer collects the bonus (max 15,000)
      { id: 'el', n: 'Light extra ball', el: 1, r: ['DT', 'DT', 'TL'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', after: 'el', eb: 1, r: ['SC', 'SP'], p: 3 },
      { id: 'r1', n: 'Hay Bales', rep: 1, r: ['PB', 'DT', 'TL'], p: 2 },
      { id: 'r2', n: 'Saint John River', rep: 1, r: ['SP', 'ST', 'SC'], p: 2 },
      { id: 'wz', n: 'Longest Bridge Special', r: ['SC', 'TL', 'ST', 'PB', 'DT'], p: 30, needs: ['m1', 'm2', 'm3', 'kb'] }
    ] },
  { key: 'garrison', name: 'Garrison Guard', era: 'ss', year: 1980, city: 'fct', bmax: 15, col: '#ff4040',
    blurb: 'Early solid-state redcoat game from 1980. Muster the guard for Parade Multiball, alternate sides for the changing of the guard, and fire the twenty-one gun salute.',
    deck: deck({ LO: 6, RO: 6, ST: 6, BT: 4, DT: 7, SC: 5, PB: 5, TL: 5, NU: 4, RL: 3, LZ: 1 }, { PB: 2, LO: 1, RO: 1, BT: 1 }),
    obj: [
      { id: 'm1', n: 'Changing of the Guard', skill: 1, r: ['LO', 'RO', 'LO', 'RO'], p: 8 }, // alternate orbits, like the sentries swapping posts
      { id: 'm2', n: 'Long Watch', ot: 1, r: ['ST', 'ST', 'SC'], p: 4 },
      { id: 'l1', lock: 1, n: 'Muster the Guard', r: ['DT', 'DT', 'SC'], p: 3 },                 // drop bank = the ranks
      { id: 'l2', lock: 1, n: 'Fall In', after: 'l1', r: ['BT', 'TL'], p: 4 },
      { id: 'mb', n: 'Parade Multiball', after: 'l2', mb: 1, r: ['SC', 'BT', 'TL'], p: 6 },
      { id: 'jp', n: 'Parade Jackpot', jpOf: 'mb', jp: 1, r: ['LO', 'RO'], p: 10 },
      { id: 'm3', n: 'Cannon Salute 2×', bx: 1, r: ['DT', 'DT', 'BT'], p: 6 },
      { id: 'x3', n: 'Twenty-One Guns 3×', bx: 3, after: 'm3', r: ['DT', 'DT', 'BT', 'SC'], p: 4 },
      { id: 'rc', n: 'Sentry Duty', race: 1, r: ['ST', 'TL', 'ST', 'TL'], p: 12 },
      { id: 'kb', n: 'Light kickback', pw: 'kb', r: ['LO', 'ST'], p: 1 },
      { id: 'sc', n: 'Sentry Box Collect', rep: 1, collect: 1, r: ['SC', 'TL', 'ST'], p: 1 },  // collects the bonus (max 150K)
      { id: 'r1', n: 'Drum Roll', rep: 1, r: ['BT', 'PB', 'TL'], p: 2 },
      { id: 'os', n: 'Officers\' Square Review', r: ['LO', 'RO', 'BT', 'SC'], p: 18 }  // solid state: no wizard mode, a big award instead
    ] },
  { key: 'fiddle', name: 'Fiddlehead Frenzy', era: 'modern', year: 2022, city: 'fct', col: '#62c462',
    blurb: 'Balanced modern game: lots of small modes, no single best route. Forage in the video mode.',
    deck: deck({ LO: 5, RO: 5, LR: 5, RR: 5, SC: 4, UF: 5, TY: 5, SP: 3, PB: 3, DT: 4, NU: 5, RL: 2, LZ: 1 }, { PB: 2, SP: 1, LO: 1, RO: 1, TY: 1 }),
    obj: [
      { id: 'm1', n: 'Forage', video: 'forage', r: ['TY', 'SC'], p: 6 },
      { id: 'b2', n: 'River Picnic 2\u00d7', bx: 1, r: ['LR', 'RR', 'SC'], p: 5 },
      { id: 'b3', n: 'Riverbank Feast 3\u00d7', bx: 3, after: 'b2', r: ['LR', 'RR', 'TY'], p: 4 },
      { id: 'm3', n: 'Spring Thaw', skill: 1, r: ['UF', 'UF', 'LO'], p: 7 },
      { id: 'l1', lock: 1, n: 'Fill the Basket', lightHu: 'hu', r: ['SC', 'TY'], p: 2 },        // a full basket also starts the sap run,
      { id: 'mb', n: 'Fiddlehead Multiball', after: 'l1', mb: 1, r: ['LR', 'RR'], p: 5 },
      { id: 'jp', n: 'Jackpot', jpOf: 'mb', jp: 1, r: ['LR', 'RR'], p: 8 },
      { id: 'sj', n: 'Super Jackpot', jpOf: 'mb', sj: 2, jp: 1, r: ['UF', 'TY', 'SC'], p: 60 },
      // second multiball (design guide: moderns have two or three, later ones harder to start): the spring ice breakup floods the river
      { id: 'f1', n: 'Ice Breakup', r: ['DT', 'DT', 'UF'], p: 3 },
      { id: 'f2', n: 'River Rising', after: 'f1', r: ['SP', 'TY'], p: 4 },
      { id: 'mb2', n: 'Spring Freshet Multiball', after: 'f2', mb: 1, r: ['UF', 'LO', 'RO'], p: 6 },
      { id: 'jp2', n: 'Freshet Jackpot', jpOf: 'mb2', jp: 1, r: ['UF', 'TY'], p: 9 },
      { id: 'sj2', n: 'Freshet Super', jpOf: 'mb2', sj: 3, jp: 1, r: ['LR', 'RR', 'SC'], p: 68 },
      // hurry-up: tap the maples
      { id: 'ss', n: 'Sap Bucket', rep: 1, lightHu: 'hu', r: ['SP', 'DT', 'PB'], p: 2 },
      { id: 'hu', n: 'Maple Sap Run', rep: 1, hup: { from: 25, drop: 3, flips: 6 }, r: ['UF'], p: 25 },
      { id: 'lp', n: 'Trail Loops', lap: 2, r: ['LO', 'RO'], p: 3 },
      { id: 'my', n: 'Mystery', pw: 'my', r: ['SC', 'PB'], p: 1 },
      { id: 'r1', n: 'Riverside Trail', rep: 1, r: ['SP', 'DT', 'PB'], p: 2 },
      { id: 'r2', n: 'Canoe Launch', rep: 1, r: ['UF', 'TY', 'SC'], p: 2 },
      { id: 'wz', n: 'Fiddlehead Feast', once: 1, r: ['LO', 'LR', 'RR', 'RO', 'UF'], p: 15, needs: ['m1', 'b3', 'mb', 'm3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 15 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['UF', 'LR', 'RR'], p: 120 }
    ] },
  { key: 'blues', name: 'Blues on the River', era: 'dmd', year: 1994, city: 'fct', col: '#4f7dff',
    blurb: '90s dot-matrix music game. Tune up for the Jam Session, soundcheck to light the last-call encore, and play three sets to headline.',
    deck: deck({ LO: 5, RO: 5, LR: 5, RR: 5, SC: 5, SP: 5, CB: 4, PB: 4, DT: 5, NU: 5, RL: 3, LZ: 1 }, { PB: 2, SP: 1, LO: 1, RO: 1 }),
    obj: [
      { id: 'l1', lock: 1, n: 'Tune Up', r: ['SC', 'CB'], p: 2 },
      { id: 'l2', lock: 1, n: 'Check the Mics', after: 'l1', r: ['SC', 'DT'], p: 3 },
      { id: 'mb', n: 'Jam Session Multiball', after: 'l2', mb: 1, r: ['LR', 'RR', 'SC'], p: 5 },
      { id: 'jp', n: 'Jackpot', jpOf: 'mb', jp: 1, r: ['LR', 'RR'], p: 8 },
      { id: 'sj', n: 'Super Jackpot', jpOf: 'mb', sj: 2, jp: 1, r: ['CB', 'SC', 'LO'], p: 60 },
      // three sets for the wizard
      { id: 'm1', n: 'Late Set', ot: 1, skill: 1, r: ['LO', 'RO', 'SC'], p: 5 },
      { id: 'm2', n: 'Harmonica Solo', r: ['SP', 'SP', 'CB'], p: 6 },
      { id: 'm3', n: 'Riverboat Gig', r: ['LR', 'DT', 'RR'], p: 7 },
      { id: 'b2', n: 'Turn It Up 2\u00d7', bx: 1, r: ['DT', 'DT', 'PB'], p: 3 },
      { id: 'b3', n: 'After Hours 3\u00d7', bx: 3, after: 'b2', r: ['LO', 'RO', 'CB'], p: 4 },
      // hurry-up
      { id: 'sc', n: 'Soundcheck', rep: 1, lightHu: 'hu', r: ['SP', 'PB'], p: 2 },
      { id: 'hu', n: 'Last Call Encore', rep: 1, hup: { from: 20, drop: 2, flips: 8 }, r: ['CB'], p: 20 },
      { id: 'pf', n: '2\u00d7 Playfield', pw: 'pf', r: ['CB', 'DT'], p: 1 },
      { id: 'el', n: 'Light extra ball', el: 1, r: ['DT', 'DT'], p: 2 },
      { id: 'eb', n: 'Collect extra ball', after: 'el', eb: 1, r: ['CB', 'LR', 'DT'], p: 3 },
      { id: 'r1', n: 'Encore', rep: 1, r: ['SP', 'PB', 'DT'], p: 2 },
      { id: 'r2', n: 'Tip Jar', rep: 1, collect: 1, r: ['CB', 'SC', 'RO'], p: 2 },         // the band collects the bonus (it empties)
      { id: 'wz', n: 'Headliner Set', r: ['LO', 'LR', 'RR', 'RO', 'SC'], p: 14, needs: ['mb', 'm1', 'm2', 'm3'] },
      { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 14 },
      { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['SC', 'LR', 'RR'], p: 112 }
    ] },
  // Built from the real-machine study (parody names, original wording). Playable from Machines on the beta; no city yet.
  {
  key: 'chalkitup', name: 'Chalk It Up', era: 'ss', year: 1981, bmax: 10 /* bonus max 100K; Corner Pocket collects it */, home: 'flippins' /* Sam, Dec 23: lives at Flippins in Fredericton (World 3) */, col: '#2f8f5b',
  blurb: 'Early solid-state pool hall. Clear the rack, sink the eight, spell POCKET. The rack carries over between balls.',
  // 52 cards: drops lead like the real 7-bank; no ramps, no orbits except the left loop; no multiball.
  deck: deck(
    { DT: 11, TL: 5, ST: 7, PB: 5, LO: 5, IL: 5, SC: 5, BT: 3, NU: 3, RL: 2, LZ: 1 },
    { PB: 2, DT: 1 }), // pops are wild; drop-bank shots send the ball sideways toward the outlanes
  obj: [
    // The rack: one chain tile. Stage progress keeps between balls, just like the real bank stays down.
    { id: 'k1', n: 'Balls 1-2-3', r: ['DT', 'DT'], p: 1 },
    { id: 'k2', n: 'Balls 4 to 7', after: 'k1', r: ['DT', 'DT', 'TL'], p: 2 },          // TL: A-B-C-D spots a ball
    { id: 'k3', n: 'Sink the Eight', after: 'k2', r: ['SC', 'TL'], p: 6 },                // A-B-C-D raises the 8's value; 56k super bonus
    { id: 'k4', n: 'Spell P-O-C-K-E-T', after: 'k3', r: ['ST', 'ST', 'ST'], p: 5 },       // 50k award, resets the rack
    // Bonus multiplier ladder at the inline drops: one chain tile, 2x -> 5x.
    { id: 'b2', n: '2\u00d7 Bonus', bx: 1, r: ['IL', 'PB'], p: 1 },
    { id: 'b3', n: '3\u00d7 Bonus', bx: 3, after: 'b2', r: ['IL', 'TL'], p: 1 },
    { id: 'b4', n: '4\u00d7 Bonus', bx: 4, after: 'b3', r: ['IL', 'IL'], p: 2 },
    { id: 'b5', n: '5\u00d7 Bonus', bx: 5, after: 'b4', r: ['IL', 'IL', 'BT'], p: 2 },
    // Left loop award ladder: 1, 3, 5, 7 units = 10k, 30k, 50k, 70k, then stays at 70k+.
    { id: 'lp', n: 'Left Loop Lane', lap: 2, r: ['LO', 'TL'], p: 1 },
    { id: 'el', n: 'Loop lights extra ball', r: ['LO', 'LO', 'TL'], p: 3, el: 1 },
    { id: 'eb', n: 'Collect extra ball', after: 'el', r: ['LO'], p: 3, eb: 1 },          // 25k score alternative
    { id: 'ab', n: 'A-B-C-D Lanes', rep: 1, r: ['TL', 'TL', 'PB'], p: 1 },
    { id: 'fz', n: 'Flashing Thumpers', fz: 1, rep: 1, r: ['PB', 'PB'], p: 1 },          // grows each hit this ball
    { id: 'bk', n: 'Bank Shot', r: ['BT', 'IL', 'IL'], p: 5 },                           // 50k (or special): a hard backhand
    { id: 'cp', n: 'Corner Pocket Collect', rep: 1, r: ['SC', 'TL'], p: 3, collect: 1 },             // ball returns to the A-B lanes
    // The Special. Completing it resets the modes for another round (tour rule) = racking up again.
    { id: 'wz', n: 'Run the Table', r: ['DT', 'DT', 'DT', 'SC'], p: 16, needs: ['k4'] } /* one more drop: bots stopped wasting cards on early collects, which had been holding the Special down */] },
  {
  key: 'fundyfin', name: 'Fundy Fin', era: 'modern', year: 2024, home: 'saintjohn' /* Sam, Dec 23: lives in Saint John, on the Bay of Fundy (World 3) */, col: '#1f6f9e',
  blurb: 'Something big came in with the tide. Chum the water, harpoon barrels to the fin, close the beaches and win three multiballs before the showdown.',
  deck: deck(
    { LO: 5, LR: 5, CR: 5, SP: 4, RR: 5, CB: 5, TY: 5, BT: 4, ST: 5, UF: 4, PB: 1, NU: 2, RL: 1, LZ: 1 },
    { PB: 2, SP: 2, LO: 1, TY: 1 }), // LN-112: the spinner joins the pops at 2 warnings (5 cards of 52); the upper flipper is safe now, so the danger stays the same
  obj: [
    // Multiball 1 row (repeatable path)
    { id: 'l1', lock: 1, n: 'Chum the Water', r: ['BT', 'LR'], p: 2 },
    { id: 'l2', lock: 1, n: 'Harpoon a Barrel', after: 'l1', r: ['UF', 'TY'], p: 3 },
    { id: 'mb', n: 'Fin Sighting Multiball', after: 'l2', r: ['CR', 'LO'], p: 5, mb: 1 },
    { id: 'jp', n: 'Jackpot', jpOf: 'mb', r: ['LR', 'RR'], p: 8, jp: 1 },
    { id: 'sj', n: 'Super Jackpot', jpOf: 'mb', sj: 2, jp: 1, r: ['TY', 'CB'], p: 60 },
    // Multiballs 2 and 3: one chain tile
    { id: 'p1', n: 'Chum + Two Barrels', r: ['BT', 'TY'], p: 4 },
    { id: 'mb2', n: 'Pursuit Multiball', after: 'p1', r: ['RR', 'LR', 'CR'], p: 6, mb: 1 },
    { id: 'p2', n: 'Chum + Three Barrels', after: 'mb2', r: ['BT', 'UF', 'TY', 'TY'], p: 6 },
    { id: 'mb3', n: 'Shark Cage Multiball', after: 'p2', r: ['CR', 'CB'], p: 8, mb: 1 },
    // Five beach encounters (encounter strip): captive ball lights, beach shot starts, fin finishes
    { id: 'm1', n: 'Midnight Swim', r: ['CB', 'LO', 'TY'], p: 8 },
    { id: 'm2', n: 'Tidal Bore Bite', r: ['CB', 'LR', 'TY'], p: 8 },
    { id: 'm3', n: 'Wharf Attack', lightHu: 'hu', r: ['CB', 'CR', 'TY'], p: 9 },
    { id: 'm4', n: 'Lobster Boat Scare', r: ['CB', 'SP'], p: 8 },
    { id: 'm5', n: 'Kayak Rescue', r: ['CB', 'RR', 'TY'], p: 9 },
    { id: 'fw', n: 'Lighthouse Night', mini: 1, needs: ['m1', 'm2', 'm3', 'm4', 'm5'], r: ['TY'], p: 40 }, // mini-wizard
    // Bounty hunts: chain of 3, the last is a multiball
    { id: 'h1', n: 'Bounty: Mako', r: ['RR', 'RR', 'SP'], p: 6 },
    { id: 'h3', n: 'Bounty: Hammerhead', after: 'h1', r: ['RR', 'LR', 'SP', 'CB'], p: 10 },
    { id: 'h4', n: 'Bounty: Tiger Multiball', after: 'h3', r: ['RR', 'RR', 'SP', 'SP', 'TY'], p: 12, mb: 1 },
    // Swimmers -> hurry-up
    { id: 'rs', n: 'Rescue Swimmers', rep: 1, skill: 1, lightHu: 'hu', r: ['ST', 'ST'], p: 2 },
    { id: 'hu', n: 'Close the Beach', rep: 1, hup: { from: 25, drop: 3, flips: 6 }, r: ['CR'], p: 25 },
    // Quickshots -> extra ball
    { id: 'el', n: 'Two Quickshots', r: ['UF', 'TY', 'UF'], p: 3, el: 1 },
    { id: 'eb', n: 'Third Quickshot', after: 'el', r: ['UF', 'TY'], p: 4, eb: 1 },
    // Powers row
    { id: 'pf', n: 'Gaff Hook 2\u00d7', pw: 'pf', r: ['TY', 'CB'], p: 1 },
    // Final wizard
    { id: 'wz', n: 'Showdown at Sea', once: 1, r: ['LO', 'LR', 'CR', 'SP', 'RR'], p: 20, needs: ['mb3', 'fw', 'h4'] },
    { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'CR'], p: 20 },
    { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['TY', 'LR', 'RR'], p: 160 }] },
  // Sable Stampede (Dec 24): the Sable Island bonus stop machine, dot matrix, wizard under 5% (Sam).
  // LN-111: dot matrix machines get one multiball plus the wizard, so Storm Multiball is gone.
  {
  key: 'sable', name: 'Sable Stampede', era: 'dmd', year: 1993, home: 'sable' /* the Sable Island bonus stop */, col: '#d9a441',
  blurb: 'Wild horses, shifting dunes and a lone weather station far out at sea. Follow the herd to start the Stampede, chart the old wrecks the sand gives back, and run Wild and Free.',
  // 52 cards. Standups (S-A-B-L-E) and the sandbar drop bank lead; the galloping horse toy is the star shot.
  deck: deck(
    { ST: 6, DT: 6, TY: 4, SC: 4, SP: 4, PB: 3, TL: 3, LO: 3, RO: 3, LR: 3, RR: 3, BT: 2, CB: 1, NU: 3, RL: 3, LZ: 1 },
    { PB: 2, LO: 1, RO: 1 }), // seal pops are wild (2 warnings, LN-111); the beach loops kick toward the outlanes. The wind gauge spinner is safe now, so the danger stays about the same
  obj: [
    // Stampede Multiball: spot a band, follow it, then both ramps start the stampede
    { id: 'l1', lock: 1, n: 'Spot a Band', r: ['LO', 'TY'], p: 2 },
    { id: 'l2', lock: 1, n: 'Follow the Band', after: 'l1', r: ['RO', 'TY'], p: 3 },
    { id: 'mb', n: 'Stampede Multiball', after: 'l2', r: ['LR', 'RR'], p: 5, mb: 1 },
    { id: 'jp', n: 'Stampede Jackpot', jpOf: 'mb', r: ['TY', 'SC'], p: 7, jp: 1 },
    { id: 'sj', n: 'Super Stampede', jpOf: 'mb', sj: 2, jp: 1, r: ['TY', 'LR', 'RR'], p: 53 },
    // The four island modes (all needed for the wizard, with a multiball)
    { id: 'm1', n: 'Count the Herd', r: ['BT', 'LR', 'BT'], p: 7 },                 // horse census at the station
    { id: 'm2', n: 'Shifting Dunes', r: ['DT', 'DT', 'DT', 'ST'], p: 8 },            // the wind knocks the dune (drop bank) down; a standup marks what it uncovered
    { id: 'm3', n: 'Seal Pup Patrol', r: ['PB', 'PB', 'RO'], p: 6 },                 // tiptoe past the grey seal nursery
    { id: 'm4', n: 'Fog Bank', fog: 2, r: ['LO', 'SP', 'RO'], p: 8 },                // the last two shots stay hidden until you flip them
    // Graveyard of the Atlantic: chart the wrecks the sand gives back (a chain of three)
    { id: 'w1', n: 'Chart a Wreck', r: ['SC', 'ST'], p: 3 },
    { id: 'w2', n: 'Chart a Second Wreck', after: 'w1', r: ['DT', 'DT', 'DT'], p: 6 },
    { id: 'w3', n: 'Old Ship\u2019s Bell', after: 'w2', r: ['SC', 'CB', 'TL'], p: 10 },
    // S-A-B-L-E standups light the extra ball
    { id: 'sa', n: 'S-A-B', r: ['ST', 'ST', 'ST'], p: 4 },
    { id: 'el', n: 'L-E lights extra ball', after: 'sa', r: ['ST', 'ST'], p: 3, el: 1 },
    { id: 'eb', n: 'Collect extra ball', after: 'el', r: ['SC'], p: 3, eb: 1 },
    // W-I-N-D top lanes: bonus multiplier ladder
    { id: 'b2', n: 'W-I-N-D 2\u00d7', bx: 1, r: ['TL', 'TL', 'PB'], p: 1 },
    { id: 'b3', n: 'W-I-N-D 3\u00d7', bx: 3, after: 'b2', r: ['TL', 'SP'], p: 2 },
    // Wind gauge -> hurry-up
    { id: 'wg', n: 'Spin the Wind Gauge', rep: 1, lightHu: 'hu', r: ['SP', 'PB'], p: 2 },
    { id: 'hu', n: 'Gale Warning', rep: 1, hup: { from: 20, drop: 2, flips: 8 }, r: ['LR'], p: 20 },
    // Repeatables and powers
    { id: 'fz', n: 'Seal Bumper Frenzy', fz: 1, rep: 1, r: ['PB', 'PB'], p: 1 },
    { id: 'fw', n: 'Foal Watch', lap: 2, r: ['CB', 'TL'], p: 1 },                    // captive ball: worth more each time
    { id: 'kb', n: 'Light kickback', pw: 'kb', r: ['LO', 'ST'], p: 1 },
    // Wizard
    { id: 'wz', n: 'Wild and Free', r: ['TY', 'LO', 'SC', 'ST'], p: 13, needs: ['mb', 'm4'] },
    { id: 'wj', n: 'Wizard Jackpot', jpOf: 'wz', jp: 1, r: ['LO', 'RO'], p: 13 },
    { id: 'ws', n: 'Wizard Super', jpOf: 'wz', sj: 2, jp: 1, r: ['TY', 'LR', 'RR'], p: 104 }] },
];

// Bot personalities: bold = how often they push on at 2 warnings, cap = max flips per ball
export const RIVALS: Record<string, any> = {
  // Halifax: cautious locals
  marina: { name: 'Marina', bold: 0.08, cap: 5, style: 'Plays it safe, banks early' },
  gus: { name: 'Gus', bold: 0.12, cap: 6, style: 'Steady flipper, rarely tilts' },
  pearl: { name: 'Pearl', bold: 0.15, cap: 6, style: 'Patient, waits for full sets' },
  mac: { name: 'Captain Mac', bold: 0.1, cap: 7, style: 'Never gambles. Wins on consistency', champ: 1 },
  // Moncton: chain-chasers
  remi: { name: 'R\u00e9mi', bold: 0.3, cap: 7, style: 'Chases chains and locks' },
  chantal: { name: 'Chantal', bold: 0.25, cap: 7, style: 'Finishes every set she starts' },
  dede: { name: 'D\u00e9d\u00e9', bold: 0.35, cap: 8, style: 'Loves a multiball' },
  josee: { name: 'Jos\u00e9e', bold: 0.3, cap: 8, style: 'Mode hunter. Times her multiballs', champ: 1 },
  // Saint John: reckless
  brick: { name: 'Brick', bold: 0.6, cap: 9, style: 'Flips until it hurts' },
  sully: { name: 'Sully', bold: 0.55, cap: 9, style: 'All gas, no brakes' },
  wren: { name: 'Wren', bold: 0.5, cap: 8, style: 'Pushes her luck on every ball' },
  freddy: { name: 'Foghorn Freddy', bold: 0.65, cap: 10, style: 'Risk-taker. Flips to two warnings', champ: 1 },
  // Fredericton: balanced and smart
  ivy: { name: 'Ivy', bold: 0.35, cap: 8, style: 'Balanced and sharp' },
  theo: { name: 'Theo', bold: 0.4, cap: 8, style: 'Knows every rule sheet' },
  nadia: { name: 'Nadia', bold: 0.3, cap: 8, style: 'Bonus specialist' },
  prof: { name: 'The Professor', bold: 0.4, cap: 9, style: 'Reigning Maritime champ', champ: 1 },
};

export const CITIES: any[] = [
  { key: 'hfx', name: 'Halifax', venue: 'Salty Dog Arcade Bar', blurb: 'Start of the tour. A friendly harbourfront league to learn the ropes.',
    x: 0.5816, y: 0.7275, rivals: ['marina', 'gus', 'pearl'], champ: 'mac', machines: ['ferry', 'citadel', 'schooner'], nights: 3 },
  { key: 'mct', name: 'Moncton', venue: 'Hub City Pinball Pub', blurb: 'Fast and tricky. These rivals finish every chain they start.',
    x: 0.4549, y: 0.4368, rivals: ['remi', 'chantal', 'dede'], champ: 'josee', machines: ['rail', 'hill', 'speedway'], nights: 3 },
  { key: 'sj', name: 'Saint John', venue: 'Foghorn Lounge', blurb: 'Foggy port city with reckless, high-scoring regulars.',
    x: 0.3197, y: 0.6014, rivals: ['brick', 'sully', 'wren'], champ: 'freddy', machines: ['steps', 'fog', 'port'], nights: 3 },
  { key: 'fct', name: 'Fredericton', venue: 'Flippins', blurb: 'The final stop: the toughest league, more machines, and the Maritime Championship.',
    x: 0.2586, y: 0.4619, rivals: ['ivy', 'theo', 'nadia'], champ: 'prof', machines: ['bridge', 'garrison', 'fiddle', 'blues'], nights: 3 },
];

export const tourMachine = (k: string) => TOUR_MACHINES.find((m) => m.key === k);
