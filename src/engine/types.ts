// Core shapes of a League Night game. The engine is typed loosely for now
// (strict mode comes later); these interfaces document what each piece holds.

/** A shot card code, e.g. 'LR' (Left Ramp), 'PB' (Pop Bumpers), 'NU' (Nudge, wild). */
export type Card = string;

export interface ShotDef {
  n: string;      // display name
  c: string;      // colour
  a?: string;     // what the card does, for special cards
}

export interface Objective {
  id: string;     // l1, l2, mb, jp, m1, m2, x3, el, eb, wz, my, kb, pf ...
  n: string;      // name
  r: Card[];      // shots needed (a full set)
  p: number;      // points, in units of 10,000
  after?: string; // must complete this objective first
  needs?: string[];
  mb?: 1; jp?: 1; eb?: 1; el?: 1;
  bx?: number;    // ball-bonus multiplier objective (1 = 2x, 3 = 3x)
  slock?: number; // shared ball lock: this many locks start multiball
  lock?: 1;       // v0.63: a ball lock step before a multiball; the row tags it LOCK 1, LOCK 2 by its place among the locks
  pw?: 'my' | 'kb' | 'pf'; // powers
  [k: string]: any;
}

export interface Machine { name: string; obj: Objective[]; [k: string]: any }

export interface Player {
  name: string;
  color?: string;
  bot: boolean;
  pid?: string;     // online player id
  hand: Card[];
  ms: number;       // machine score (units of 10,000)
  lp: number;       // league points
  done: Record<string, 1>;
  ever?: Record<string, 1>;
  mbLeft: number;
  mbCount?: number;
  ballsLeft: number;
  taken: number;
  dsUsed?: boolean;
  ebUsed?: number; // v0.57: the extra ball has started (the EB lamp shows used)
  [k: string]: any;
}

export interface GameState {
  phase: 'setup' | 'play' | 'between' | 'over' | string;
  players: Player[];
  cur: number;
  mi: number;
  order: number[];
  deck: Card[];
  disc: Card[];
  row: Card[];
  lane: Card[];
  laneV: number[];
  takes: number;
  warn: number;
  pot: number;
  flips: number;
  mult?: number;
  log: string[];
  [k: string]: any;
}
