// Quick sanity check run by CI before deploying: the page's inline game script must parse.
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) { console.error('No inline game script found in index.html'); process.exit(1); }
for (const [i, code] of scripts.entries()) {
  try { new Function(code); } catch (e) { console.error(`Inline script ${i + 1} has a syntax error: ${e.message}`); process.exit(1); }
}
for (const must of ['peerjs', 'function netConnect', 'function startMachine']) {
  if (!html.includes(must)) { console.error(`index.html is missing "${must}"`); process.exit(1); }
}
console.log(`index.html OK (${scripts.length} inline script, ${(html.length / 1024).toFixed(0)} KB)`);
