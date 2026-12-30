// What a page costs a visitor of a built release: requests, weight, the largest picture or text, jumps of the page.
// Data is recorded, so two builds can be compared. A page over its limit stops the release; a limit is raised only by a separate decision.
// Usage: node tests/live/measure.mjs <release> [desktop|mobile] [file for the numbers]
import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {launch, openPage} from './site-browser.mjs';
import {loadRecording, visitor} from './answers.mjs';
import {allPages, inParallel} from './pages.mjs';
import {browserLimits, exceededLimits} from '../page-limits.mjs';

const [release = 'dist', mode = 'mobile', out] = process.argv.slice(2);
const {time, recording} = loadRecording(), mobile = mode === 'mobile';
const browser = await launch(), rows = [], packed = new Map();
const weight = body => { const key = body.length + ':' + body.subarray(0, 200).toString('latin1'); if (!packed.has(key)) packed.set(key, gzipSync(body).length); return packed.get(key); };

function watch() {
  const seen = window.__seen = {lcp: 0, shift: 0, long: 0, observers: 0};
  const listen = (type, add) => new PerformanceObserver(list => list.getEntries().forEach(add)).observe({type, buffered: true});
  listen('largest-contentful-paint', entry => { seen.lcp = Math.round(entry.startTime); });
  listen('layout-shift', entry => { if (!entry.hadRecentInput) seen.shift += entry.value; });
  listen('longtask', entry => { seen.long += entry.duration - 50; });
  const observe = MutationObserver.prototype.observe;
  MutationObserver.prototype.observe = function (target, options) {
    if (options?.subtree && (target === document || target === document.documentElement || target === document.body)) seen.observers++;
    return observe.call(this, target, options);
  };
}
// Speed is measured one page at a time on a slowed-down phone; the other numbers do not depend on the load.
await inParallel(allPages, mobile ? 4 : 8, async path => {
  const row = {path, requests: 0, script: 0, style: 0, picture: 0, data: 0, html: 0};
  const state = await openPage(browser, path, {release, recording, time, mobile, fake: visitor(time), scroll: false,
    before: async page => {
      await page.addInitScript(watch);
      page.on('response', async response => {
        const body = await response.body().catch(() => null), type = response.headers()['content-type'] || '';
        if (!body) return;
        row.requests++;
        const kind = /javascript/.test(type) ? 'script' : /css/.test(type) ? 'style' : /image|font/.test(type) ? 'picture' : /html/.test(type) ? 'html' : 'data';
        row[kind] += kind === 'picture' ? body.length : weight(body);
      });
    }});
  Object.assign(row, await state.page.evaluate(() => ({nodes: document.querySelectorAll('*').length, ...window.__seen})));
  row.shift = +row.shift.toFixed(3);
  rows.push(row);
  await state.context.close();
});
await browser.close();
rows.sort((a, b) => a.path.localeCompare(b.path));
if (out) writeFileSync(out, JSON.stringify({mode, rows}, null, 1) + '\n');
const kb = value => String(Math.round(value / 1024)).padStart(6);
console.log('requests script  style picture   data   html  nodes  shift observers  page');
for (const row of rows) console.log(String(row.requests).padStart(8) + kb(row.script) + kb(row.style) + '  ' + kb(row.picture) + ' ' + kb(row.data) + ' ' + kb(row.html) + String(row.nodes).padStart(7) + String(row.shift).padStart(7) + String(row.observers).padStart(10) + '  ' + row.path);

const over = rows.flatMap(row => {
  const spent = {...row, code: Math.round((row.script + row.style) / 1024), data: Math.round(row.data / 1024)};
  return exceededLimits(row.path, spent, browserLimits(row.path));
});
console.log(over.length ? 'Over the limit:\n' + over.join('\n') : `Limits: ${rows.length} pages (${mode}) are within them`);
process.exitCode = over.length ? 1 : 0;
