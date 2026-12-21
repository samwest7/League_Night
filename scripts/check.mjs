// CI check for the `next` (modular) version: the built single-file page must exist and contain the game.
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
for (const must of ['peerjs', 'function netConnect', 'function startMachine', 'function createGame']) {
  if (!html.includes(must)) { console.error(`dist/index.html is missing "${must}"`); process.exit(1); }
}
if (/<script type="module" src=/.test(html)) { console.error('dist/index.html still links an external module (not inlined)'); process.exit(1); }
console.log(`dist/index.html OK (${(html.length / 1024).toFixed(0)} KB)`);
