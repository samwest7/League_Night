// Which machines online tables, the daily and the weekly play (v0.59, Sam: switch them to the reworked originals).
// ED2 keeps the classics' order (Haunted Lighthouse, Kraken Cruise, Disco Inferno, Space Cowboy) and their card counts, so a
// day's or a week's machine index and shuffle stay the same; only the objectives change. Results post to the II boards (board).
// The server replays a phone's daily/weekly with the edition the phone says it played (ed): a phone still on an older version,
// or a classic daily saved before the update, finishes on the classics (G.M) and still checks out.
import { M } from './game.ts';
import { ED2 } from './originals2.ts';
import { TOUR_MACHINES } from './tour.ts';
export const ONLINE_DEFS: any[] = ED2;
export const DAILY_DEFS: any[] = ED2;
export const WEEK_DEFS: any[] = ED2.concat(TOUR_MACHINES);
export const dailyDefs = (ed?: any): any[] => (ed === 2 ? DAILY_DEFS : M);
export const weekDefsFor = (ed?: any): any[] => (ed === 2 ? WEEK_DEFS : M.concat(TOUR_MACHINES));
