# Automatic checks

Every push to `main` (and every pull request) runs these before anything goes live. If one fails, the
update stops and flippergames.ca stays on the last good version.

| Layer | File | What it does | Blocks the update? |
| --- | --- | --- | --- |
| Rules tests | `test/*.test.mjs` | Engine on its own: nights finish, decks are valid, wizard and Special behave, daily and weekly replays give the same score. `test/actions.test.mjs`: every `data-a` / `data-h` button in `src/` has a handler | Yes |
| Undefined names | `checks/names.mjs` (part of `npm test`) | TypeScript reads the screens (`src/ui`) and fails only on a name that doesn't exist (a typo, a deleted helper). Bare globals are declared in `checks/globals.d.ts` | Yes |
| Bot simulations | `checks/sim.mjs` | 150 four-bot games on every machine, compared with `checks/baseline.json` | Stuck games or broken scores: yes. A big change in a machine's average: warns only |
| Machine themes | `checks/themes.mjs` | Every machine has a theme, picture, floor and name font, and text colours on the glass and objective box keep 4.5 contrast | Yes |
| Phone walkthroughs | `checks/journeys.mjs` | A real browser plays journeys at small-phone, large-phone and desktop sizes, with a screenshot per step | Yes, on a browser error, a missing screen or action buttons covered by an overlay |
| Report | `checks/report.mjs` | Builds the page at samwest7.github.io/League_Night/checks/ and marks screens that look different from last time | No |

Journeys: new player, bot night, picking three machines on Tonight, City Tour, daily and weekly challenges, online
(two players in a ready-up lobby, reconnects), take-your-time lobby, friend link, trophies (case, pins, friend compare,
share picture), the retired classic look's one-time note, admin dashboard, shot cubes on every machine at the smallest phone
(LN-109), and sound waking on a tap when it couldn't wake outside one, as on iPhone (LN-108). Since v0.54 there is one look; every
journey plays it (the old `look` option is gone; `beta: true` opens the City Tour test build).

A journey also fails on any console error. Since v0.54 the game reports its own errors (`src/ui/report.js`): uncaught
errors, unhandled promise rejections and errors it used to swallow are logged to the console as `[where] error`, so a
walkthrough that hits one fails, and on flippergames.ca they reach the admin page's Recent errors.

The walkthroughs run against a private test server started from `checks/wrangler.checks.jsonc`. It is never
deployed. Its entry, `checks/test-worker.js`, adds a sign-in for made-up test accounts that only works when the
checks start it with `DEV_LOGIN=1` and `CHECKS=1`.

Run everything locally with `bash checks/run.sh`. After an intended balance change, refresh the saved averages with
`node --experimental-strip-types checks/sim.mjs --update` and commit `checks/baseline.json`.
