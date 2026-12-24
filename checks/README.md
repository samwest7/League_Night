# Automatic checks

Every push to `main` (and every pull request) runs these before anything goes live. If one fails, the
update stops and flippergames.ca stays on the last good version.

| Layer | File | What it does | Blocks the update? |
| --- | --- | --- | --- |
| Rules tests | `test/*.test.mjs` | Engine on its own: nights finish, decks are valid, wizard and Special behave, daily and weekly replays give the same score | Yes |
| Bot simulations | `checks/sim.mjs` | 150 four-bot games on every machine, compared with `checks/baseline.json` | Stuck games or broken scores: yes. A big change in a machine's average: warns only |
| Phone walkthroughs | `checks/journeys.mjs` | A real browser plays journeys at small-phone, large-phone and desktop sizes, with a screenshot per step | Yes, on a browser error, a missing screen or action buttons covered by an overlay |
| Report | `checks/report.mjs` | Builds the page at samwest7.github.io/League_Night/checks/ and marks screens that look different from last time | No |

Journeys: new player, bot night, bar wall, City Tour, daily and weekly challenges, online (two players, reconnect),
take-your-time lobby, friend link, trophies (case, pins, friend compare, share picture), admin dashboard.

The walkthroughs run against a private test server started from `checks/wrangler.checks.jsonc`. It is never
deployed. Its entry, `checks/test-worker.js`, adds a sign-in for made-up test accounts that only works when the
checks start it with `DEV_LOGIN=1` and `CHECKS=1`.

Run everything locally with `bash checks/run.sh`. After an intended balance change, refresh the saved averages with
`node --experimental-strip-types checks/sim.mjs --update` and commit `checks/baseline.json`.
