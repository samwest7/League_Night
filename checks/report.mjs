// Builds checks-report/index.html from the checks' results. Screenshots that look different from the
// last published run (checks-prev/, when present) are marked for a look; that never blocks an update.
import fs from 'node:fs';
import { chromium } from 'playwright';
const R = 'checks-report', STATUS = +(process.argv[2] || 0);
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(`${R}/${f}`, 'utf8')); } catch { return d; } };
const sim = read('sim.json', { machines: {}, fail: [], warn: [] });
const journeys = read('journeys.json', []);
const unit = fs.existsSync(`${R}/unit.txt`) ? fs.readFileSync(`${R}/unit.txt`, 'utf8') : '';
const unitPass = (unit.match(/# pass (\d+)/) || [])[1] || '?', unitFail = +((unit.match(/# fail (\d+)/) || [])[1] || 0);
const failedTests = [...unit.matchAll(/^not ok \d+ - (.*)$/gm)].map((m) => m[1]);
const ver = (fs.readFileSync('src/ui/version.js', 'utf8').match(/const APP_V='([^']+)'/) || [])[1] || '?';
const commit = (process.env.GITHUB_SHA || '').slice(0, 7);
const base = (() => { try { return JSON.parse(fs.readFileSync('checks/baseline.json', 'utf8')); } catch { return {}; } })();

// compare each screenshot with the previous run's, in a browser canvas (no extra tools needed)
const changed = {};
if (fs.existsSync('checks-prev')) {
  const b = await chromium.launch(); const pg = await b.newPage();
  for (const j of journeys) for (const s of j.steps) {
    const prev = `checks-prev/${s.file}`; if (!fs.existsSync(prev) || !fs.existsSync(`${R}/shots/${s.file}`)) continue;
    const a = fs.readFileSync(`${R}/shots/${s.file}`).toString('base64'), p = fs.readFileSync(prev).toString('base64');
    const pct = await pg.evaluate(async ([a, p]) => {
      const load = (d) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/png;base64,' + d; });
      const [x, y] = await Promise.all([load(a), load(p)]);
      if (x.width !== y.width || x.height !== y.height) return 100;
      const c = (i) => { const cv = document.createElement('canvas'); cv.width = i.width; cv.height = i.height; const g = cv.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
      const d1 = c(x), d2 = c(y); let diff = 0;
      for (let k = 0; k < d1.length; k += 4) if (Math.abs(d1[k] - d2[k]) + Math.abs(d1[k + 1] - d2[k + 1]) + Math.abs(d1[k + 2] - d2[k + 2]) > 60) diff++;
      return (100 * diff) / (d1.length / 4);
    }, [a, p]);
    if (pct > 3) changed[s.file] = Math.round(pct);
  }
  await b.close();
}

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ok = STATUS === 0;
const jPass = journeys.filter((j) => j.ok).length;
const rows = Object.entries(sim.machines).map(([n, m]) => {
  const b = base[n], d = b && b.avg ? Math.round((100 * (m.avg - b.avg)) / b.avg) : 0;
  return `<tr><td>${esc(n)}</td><td>${esc(m.era)}</td><td class="n">${m.avg.toLocaleString('en-US')}</td><td class="n ${Math.abs(d) > 25 ? 'w' : ''}">${d > 0 ? '+' : ''}${d}%</td><td class="n">${m.multiballsPerGame}</td><td class="n">${m.wizardPct}%</td><td class="n ${m.stuck ? 'f' : ''}">${m.stuck}</td></tr>`;
}).join('');
const jHtml = journeys.map((j) => `<section class="j ${j.ok ? '' : 'bad'}"><h3>${j.ok ? '✓' : '✗'} ${esc(j.name)} <small>${esc(j.size)} · ${j.secs}s</small></h3>${j.error ? `<p class="err">${esc(j.error)}</p>` : ''}${j.errors.length > 1 ? `<details><summary>${j.errors.length} browser errors</summary><pre>${esc(j.errors.join('\n'))}</pre></details>` : ''}
<div class="shots">${j.steps.map((s) => `<a href="shots/${esc(s.file)}" target="_blank" class="${changed[s.file] ? 'chg' : ''}"><img loading="lazy" src="shots/${esc(s.file)}" alt="${esc(s.label)}"><span>${esc(s.label)}${changed[s.file] ? ` · changed ${changed[s.file]}%` : ''}</span></a>`).join('')}</div></section>`).join('');
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>League Night checks</title>
<style>body{margin:0;background:#1d110d;color:#fff3d6;font:15px/1.4 system-ui,sans-serif}main{max-width:1200px;margin:0 auto;padding:16px}h1{margin:0;color:#e7b84a}h2{margin:26px 0 8px;color:#e7b84a;font-size:18px}
.top{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:10px 0}.pill{border-radius:999px;padding:4px 12px;font-weight:700}.ok{background:#2f7d4a}.no{background:#c9553f}.muted{color:#b49c86}
table{border-collapse:collapse;width:100%;font-size:13px}th,td{padding:5px 8px;border-bottom:1px solid #4a3128;text-align:left}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}.w{color:#f0b27a;font-weight:700}.f{color:#ff8a75;font-weight:700}
.j{background:#2b1a15;border:1px solid #4a3128;border-radius:12px;padding:10px 12px;margin:10px 0}.j.bad{border-color:#c9553f}.j h3{margin:0 0 6px;font-size:15px}.j small{color:#b49c86;font-weight:400}.err{color:#ff8a75;margin:4px 0}
.shots{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px}.shots a{flex:0 0 auto;text-decoration:none;color:#b49c86;font-size:12px;width:150px}.shots img{width:150px;border-radius:8px;border:2px solid #4a3128;display:block}.shots a.chg img{border-color:#f0b27a}.shots a.chg span{color:#f0b27a}
ul{margin:4px 0}pre{white-space:pre-wrap;font-size:12px}</style></head><body><main>
<h1>League Night checks</h1><div class="top"><span class="pill ${ok ? 'ok' : 'no'}">${ok ? 'All checks passed' : 'Checks failed: this version was not put live'}</span><span class="muted">version ${esc(ver)}${commit ? ' · ' + commit : ''} · ${new Date().toUTCString()}</span></div>
<p class="muted">Rules tests: ${unitPass} passed${unitFail ? `, <b class="f">${unitFail} failed</b>` : ''} · Bot simulations: ${Object.keys(sim.machines).length} machines${sim.fail.length ? `, <b class="f">${sim.fail.length} failures</b>` : ''}${sim.warn.length ? `, <b class="w">${sim.warn.length} to look at</b>` : ''} · Walkthroughs: ${jPass} of ${journeys.length} passed${Object.keys(changed).length ? ` · <b class="w">${Object.keys(changed).length} screens look different</b> from last time` : ''}</p>
${failedTests.length ? `<h2>Failed rules tests</h2><ul>${failedTests.map((t) => `<li class="f">${esc(t)}</li>`).join('')}</ul>` : ''}
${sim.fail.length || sim.warn.length ? `<h2>Bot simulations: to look at</h2><ul>${sim.fail.map((t) => `<li class="f">${esc(t)}</li>`).join('')}${sim.warn.map((t) => `<li class="w">${esc(t)}</li>`).join('')}</ul>` : ''}
<h2>Walkthroughs</h2>${jHtml || '<p class="muted">Not run.</p>'}
<h2>Bot simulations: 150 four-bot games per machine</h2><table><tr><th>Machine</th><th>Era</th><th class="n">Average score</th><th class="n">vs saved</th><th class="n">Multiballs a game</th><th class="n">Wizard or Special</th><th class="n">Stuck</th></tr>${rows}</table>
</main></body></html>`;
fs.writeFileSync(`${R}/index.html`, html);
if (process.env.GITHUB_STEP_SUMMARY) {
  const md = [`## ${ok ? '✅ All checks passed' : '❌ Checks failed: not put live'}`, `Rules tests ${unitPass} passed${unitFail ? `, ${unitFail} failed` : ''} · walkthroughs ${jPass}/${journeys.length}`, ...failedTests.map((t) => `- ❌ test: ${t}`), ...sim.fail.map((t) => `- ❌ ${t}`), ...sim.warn.map((t) => `- ⚠️ ${t}`), ...journeys.filter((j) => !j.ok).map((j) => `- ❌ ${j.name} (${j.size}): ${j.error}`)].join('\n');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
}
console.log(`report: ${R}/index.html (${ok ? 'pass' : 'FAIL'})`);
