// v0.62 (LN-104): the bookmark and notification icons. Android draws a notification's small badge from its alpha channel only,
// so a full-colour badge shows as a white square; every icon a page or the service worker names must exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

// a small PNG reader: 8-bit RGBA or RGB, non-interlaced, which is all our icons use
function png(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString('latin1', 1, 4), 'PNG', file + ' is not a PNG');
  let p = 8, w = 0, h = 0, ct = 0, idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); assert.equal(d[8], 8, file + ': 8-bit only'); ct = d[9]; assert.equal(d[12], 0, file + ': not interlaced'); }
    if (type === 'IDAT') idat.push(d);
    p += 12 + len;
  }
  const ch = ct === 6 ? 4 : ct === 2 ? 3 : 0; assert.ok(ch, file + ': RGB or RGBA only');
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * ch, out = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? out[y * stride + x - ch] : 0, up = y ? out[(y - 1) * stride + x] : 0, c = x >= ch && y ? out[(y - 1) * stride + x - ch] : 0;
      const pr = () => { const q = a + up - c, pa = Math.abs(q - a), pb = Math.abs(q - up), pc = Math.abs(q - c); return pa <= pb && pa <= pc ? a : pb <= pc ? up : c; };
      out[y * stride + x] = (row[x] + [0, a, up, (a + up) >> 1, pr()][f]) & 255;
    }
  }
  return { w, h, ch, px: out };
}

test('the notification badge is white on transparent, with something drawn on it', () => {
  const sw = fs.readFileSync('public/sw.js', 'utf8');
  const name = (sw.match(/badge:\s*'\.\/([^']+)'/) || [])[1];
  assert.ok(name, 'the service worker sets a notification badge');
  assert.notEqual(name, 'icon-192.png', 'the full-colour app icon shows as a white square when used as a badge');
  assert.ok(sw.includes(`'./${name}'`) && /SHELL\s*=\s*\[[^\]]*'\.\/badge/.test(sw), 'the badge is cached with the app shell');
  const { w, h, ch, px } = png('public/' + name);
  assert.equal(ch, 4, 'the badge needs an alpha channel');
  assert.ok(w >= 72 && w === h, 'the badge is square and at least 72 px: ' + w + 'x' + h);
  let on = 0, off = 0;
  for (let i = 0; i < px.length; i += 4) {
    const [r, g, b, a] = px.subarray(i, i + 4);
    if (a > 8) assert.ok(r > 240 && g > 240 && b > 240, `badge pixel ${i / 4} is coloured (${r},${g},${b}); only white or clear works`);
    if (a > 128) on++; else off++;
  }
  assert.ok(on > w * h * 0.15 && off > w * h * 0.15, 'the badge should be a shape, not blank or a full square');
});

test('every icon a page names exists and is not blank', () => {
  for (const [page, root] of [['index.html', 'public'], ['site/index.html', 'site']]) {
    const html = fs.readFileSync(page, 'utf8');
    const links = [...html.matchAll(/<link[^>]+rel="(?:icon|apple-touch-icon|shortcut icon)"[^>]*>/g)].map((m) => (m[0].match(/href="([^"]+)"/) || [])[1]);
    assert.ok(links.length, page + ' names an icon');
    for (const href of links) {
      // the game is served at /league-night/ from public (and the build); the portal at / from site
      const file = href.startsWith('/league-night/') ? 'public/' + href.slice('/league-night/'.length) : href.startsWith('/') ? 'site' + href : root + '/' + href.replace(/^\.\//, '');
      assert.ok(fs.existsSync(file), `${page} links ${href}, but ${file} is missing`);
      if (file.endsWith('.png')) { const { px, ch } = png(file); let seen = new Set(); for (let i = 0; i < px.length; i += ch * 97) seen.add(px.readUIntBE(i, 3)); assert.ok(seen.size > 3, file + ' looks blank'); }
    }
  }
  assert.ok(fs.existsSync('site/favicon.ico'), 'browsers ask the portal for /favicon.ico');
});
