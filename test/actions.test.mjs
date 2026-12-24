// Every button's action has a handler: each data-a / data-h name written in src/ is compared with somewhere
// (a==='name', ['name',...].includes(a), case 'name', closest('[data-a="name"]'), or a startsWith prefix). A typo or a deleted handler
// leaves a button that does nothing, which no walkthrough may happen to tap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const files = [];
(function walk(d) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (/\.(js|ts)$/.test(f.name) && !/bundle\.js$/.test(f.name)) files.push(p); } })('src');
const src = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n') + fs.readFileSync('index.html', 'utf8');

function emitted(attr) {
  const out = new Set();
  const re = new RegExp(`data-${attr}=(?:\\\\?["'])?([A-Za-z][\\w-]*)`, 'g');
  for (const m of src.matchAll(re)) out.add(m[1]);
  return out;
}
const handled = new Set(), prefixes = [];
for (const m of src.matchAll(/===?\s*['"]([A-Za-z][\w-]*)['"]/g)) handled.add(m[1]);
for (const m of src.matchAll(/['"]([A-Za-z][\w-]*)['"]\s*===?/g)) handled.add(m[1]);
for (const m of src.matchAll(/case\s+['"]([A-Za-z][\w-]*)['"]/g)) handled.add(m[1]);
for (const m of src.matchAll(/\[([^\[\]]*)\]\.includes\(/g)) for (const s of m[1].matchAll(/['"]([A-Za-z][\w-]*)['"]/g)) handled.add(s[1]);
// a listener of its own: el.closest('[data-a="name"]')
for (const m of src.matchAll(/(?:closest|querySelector(?:All)?)\(['"`]\[data-[ah]=["']?([\w-]+)/g)) handled.add(m[1]);
for (const m of src.matchAll(/startsWith\(['"]([\w-]+)['"]\)/g)) prefixes.push(m[1]);
// object maps of actions, e.g. {name:()=>...} looked up by the action name
for (const m of src.matchAll(/\b([A-Za-z][\w]*)\s*:\s*\(\)\s*=>/g)) handled.add(m[1]);
const ok = (n) => handled.has(n) || prefixes.some((p) => n.startsWith(p));

for (const attr of ['a', 'h']) {
  test(`every data-${attr} button has a handler`, () => {
    const names = [...emitted(attr)];
    assert.ok(names.length > 20, `found only ${names.length} data-${attr} names (the scan is broken)`);
    const orphans = names.filter((n) => !ok(n)).sort();
    assert.deepEqual(orphans, [], `data-${attr} buttons with no handler: ${orphans.join(', ')}`);
  });
}
