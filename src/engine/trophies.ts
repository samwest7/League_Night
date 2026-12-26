// Trophies: the show-off awards on a player's profile (Sam, Dec 24). One table, used by the server
// (which works out who has what) and the phone (which draws them). Add new ones here, City Tour ones included.
//   k: key stored on the server · n: name · d: how to earn it · cat: group in the trophy case
//   g: the short mark on the medal · tier: gold | silver | bronze | rare | plain
//   held: 1 = held now or once held (a high score board spot); the rest are kept for good once earned
//   local: 1 = a guest can see it from this phone's collectibles (never shared until signed in)
//   ticket: 1 = each win is also a dated prize ticket in the trophy case (Open Doors)
// Free play machines everyone can play today (the reworked editions keep their own boards, named "... II").
export const ALL_MACHINES = ['Haunted Lighthouse', 'Kraken Cruise', 'Disco Inferno', 'Space Cowboy'];
export const TROPHY_CATS: any = { boards: 'High score boards', chal: 'Challenges', league: 'Leagues', play: 'Milestones' };
export const TROPHIES: any[] = [
  { k: 'gc', n: 'Grand Champion', d: 'Top a machine\u2019s high score board', cat: 'boards', g: '\u265B', tier: 'gold', held: 1 },
  { k: 'top5', n: 'Top 5', d: 'Make the top 5 on a machine\u2019s high score board', cat: 'boards', g: 'T5', tier: 'silver', held: 1 },
  { k: 'd1', n: 'Daily Winner', d: 'Finish 1st in a daily challenge', cat: 'chal', g: '1st', tier: 'gold' },
  { k: 'd3', n: 'Daily Podium', d: 'Finish in the top 3 of a daily challenge', cat: 'chal', g: 'T3', tier: 'silver' },
  { k: 'd10', n: 'Daily Top 10', d: 'Finish in the top 10 of a daily challenge', cat: 'chal', g: 'T10', tier: 'bronze' },
  { k: 'w1', n: 'Weekly Winner', d: 'Win a weekly challenge', cat: 'chal', g: 'WK', tier: 'gold' },
  { k: 'lg_founder', n: 'Founding Member', d: 'Join a league in its first month', cat: 'league', g: '\u2691', tier: 'plain' },
  { k: 'lg_regular', n: 'League Regular', d: 'Play 5 ranked nights as a league member', cat: 'league', g: 'R5', tier: 'bronze' },
  { k: 'lg_champ', n: 'House Champion', d: 'Top your league\u2019s standings for a month', cat: 'league', g: '\u265C', tier: 'gold' },
  { k: 'od_win', n: 'Open Doors Winner', d: 'Win an Open Doors league night (a dated prize ticket for each win)', cat: 'league', g: 'OD', tier: 'gold', ticket: 1 },
  { k: 'od_podium', n: 'Open Doors Podium', d: 'Finish in the top 3 at an Open Doors league night', cat: 'league', g: 'T3', tier: 'silver' },
  { k: 'lg_goal', n: 'Team Player', d: 'Be a member when your league hits its monthly goal', cat: 'league', g: '\u271A', tier: 'plain' },
  { k: 'wizard', n: 'Wizard', d: 'Reach a wizard mode', cat: 'play', g: '\u2726', tier: 'silver', local: 1 },
  { k: 'special', n: 'Special', d: 'Collect a Special', cat: 'play', g: 'SP', tier: 'silver', local: 1 }, // v0.61: EM and SS machines' Specials (Wizard stays for wizard modes)
  { k: 'million', n: 'Millionaire', d: 'Score 1,000,000 on one machine', cat: 'play', g: '1M', tier: 'bronze', local: 1 },
  { k: 'allm', n: 'Full Lineup', d: 'Play every free play machine', cat: 'play', g: 'ALL', tier: 'plain' },
  { k: 'jackpot', n: 'Jackpot', d: 'Score a multiball jackpot', cat: 'play', g: 'JP', tier: 'bronze', local: 1 },
  { k: 'sable', n: 'Wild Horses', d: 'Play Sable Stampede, the rare bonus stop machine', cat: 'play', g: '\u265E', tier: 'rare' },
];
export const trophyOf = (k: string) => TROPHIES.find((t) => t.k === k) || null;
// which of this phone's collectibles count as a local (guest) milestone
export const LOCAL_FROM: any = { wizard: (c: any) => Object.keys(c).some((k) => /^wz:/.test(k)), special: (c: any) => !!c.spc, million: (c: any) => !!c.million, jackpot: (c: any) => !!(c.jp || c.jp3) };
