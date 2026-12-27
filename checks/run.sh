#!/usr/bin/env bash
# Runs every automatic check locally or in CI. Exit code 0 = all passed.
#   bash checks/run.sh            (builds the game, starts a private test server, runs everything)
set -u
cd "$(dirname "$0")/.."
mkdir -p checks-report
STATUS=0
echo "== rules tests"; npm test > checks-report/unit.txt 2>&1 || STATUS=1; tail -3 checks-report/unit.txt
echo "== bot simulations"; node --experimental-strip-types --no-warnings checks/sim.mjs || STATUS=1
echo "== online play (fake sockets)"; node --experimental-strip-types --no-warnings checks/online.mjs || STATUS=1
echo "== build"; npm run build > checks-report/build.txt 2>&1 || { STATUS=1; tail -20 checks-report/build.txt; }
rm -rf _cf && mkdir -p _cf/league-night && cp -r site/. _cf/ && cp -r dist/. _cf/league-night/
# the hidden test build (City Tour unlocked), as /league-night-beta/ serves it (its own walkthroughs below)
BETA_OUT=$(mktemp -d); VITE_TOUR=1 npx vite build --outDir "$BETA_OUT" > checks-report/build-beta.txt 2>&1 && mkdir -p _cf/league-night-beta && cp -r "$BETA_OUT"/. _cf/league-night-beta/ || { STATUS=1; tail -20 checks-report/build-beta.txt; }
STATE=$(mktemp -d)
npx wrangler dev -c checks/wrangler.checks.jsonc --port 8787 --ip 127.0.0.1 --persist-to "$STATE" \
  --var DEV_LOGIN:1 --var CHECKS:1 --var GOOGLE_CLIENT_ID:checks --var ADMIN_USER_IDS:1 --var SLOW_HOUR_MS:6000 --var IDLE_MS:6000 --var NUDGE_MS:3000 --var CHG_MS:2500 \
  > checks-report/server.txt 2>&1 &
SRV=$!
for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:8787/ && break; sleep 1; done
echo "== phone walkthroughs"; NO_RETRY=1 node checks/journeys.mjs --only mb-banner --size iphone "$@" || STATUS=1 # DIAGNOSTIC BRANCH ONLY: runs just the LN-103 banner journey. Never merge.
kill $SRV 2>/dev/null; sleep 1; pkill -f "wrangler.checks" 2>/dev/null; rm -rf _cf "$STATE"
node checks/report.mjs "$STATUS"
exit $STATUS
