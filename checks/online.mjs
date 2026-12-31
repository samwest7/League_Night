// Online-play checks that need no browser or server: drives server/room.js and the phone's connection code
// with fake sockets. Exit code 0 = all passed.   node --experimental-strip-types --no-warnings checks/online.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ln-online-'));
// a copy of the room with the Cloudflare import stubbed and the engine imported from the repo
let src = fs.readFileSync(path.join(root, 'server/room.js'), 'utf8')
  .replace("import { DurableObject } from 'cloudflare:workers';", 'class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }\nglobalThis.WebSocketRequestResponsePair ||= class { constructor(a, b) { this.a = a; this.b = b; } };')
  .replace("'../src/engine/game.ts'", JSON.stringify(pathToFileURL(path.join(root, 'src/engine/game.ts')).href))
  .replace("'../src/engine/challenges.ts'", JSON.stringify(pathToFileURL(path.join(root, 'src/engine/challenges.ts')).href))
  .replace("'./names.js'", JSON.stringify(pathToFileURL(path.join(root, 'server/names.js')).href));
const room = path.join(dir, 'room.mjs'); fs.writeFileSync(room, src);
let bad = 0;
const run = (name, args, need) => {
  const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', ...args], { cwd: root, env: { ...process.env, ROOM: pathToFileURL(room).href }, encoding: 'utf8', timeout: 120000 });
  const out = (r.stdout || '') + (r.stderr || '');
  const fail = r.status !== 0 || /BUG/.test(out) || (need && !need.test(out));
  if (fail) bad++;
  console.log(`${fail ? 'FAIL' : 'ok  '} ${name}`); if (fail || process.env.VERBOSE) console.log(out.replace(/^/gm, '     '));
};
run('room scenarios', ['checks/online/room-scenarios.mjs'], /ok +G lobby[\s\S]*ok +N old-client[\s\S]*ok +Q no locked[\s\S]*ok +R visible[\s\S]*ok +S hidden[\s\S]*ok +T old[\s\S]*ok +U solo[\s\S]*ok +V flip on tap[\s\S]*ok +W admin watches a friend[\s\S]*ok +X idle starts when a friend joins[\s\S]*ok +Y party[\s\S]*ok +Z tonight party[\s\S]*ok +AA play next[\s\S]*ok +AB party host leaves[\s\S]*ok +AC solo while you wait/);
run('room plays a full night', ['checks/online/room-night.mjs'], /night finished/);
run('phone connection code', ['checks/online/transport.mjs', 'src/ui/net/transport.js'], /ok +3 /);
fs.rmSync(dir, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
