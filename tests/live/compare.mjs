// Compares a built release with the live site: every page is opened twice with the same answers of the data services.
// Usage: node tests/live/compare.mjs <release folder> [desktop|mobile] [/page/,/page/]
import {launch, openPage, describe} from './site-browser.mjs';
import {pageRegistry} from '../../v2/page-registry.js';

const [release, mode = 'desktop', only] = process.argv.slice(2);
const pages = only ? only.split(',') : pageRegistry.flatMap(page => [page.target.ru, page.target.en]);
const time = new Date(Math.floor(Date.now() / 60000) * 60000);
const browser = await launch();
const files = new Map();
let different = 0;

async function compare(path) {
  const options = {mobile: mode === 'mobile', time};
  const recording = new Map(files);
  const before = await openPage(browser, path, {...options, recording, live: true});
  const old = await describe(before.page);
  await before.context.close();
  for (const [key, answer] of recording) if (/\.(js|css|webp|jpg|png|svg|woff2)(\?|$)/.test(key)) files.set(key, answer);
  const after = await openPage(browser, path, {...options, recording, release, live: true});
  const now = await describe(after.page);
  await after.context.close();
  // Clocks run on, and the picture behind the page is drawn by lot.
  const clock = row => row.map(cell => cell.replace(/\d+:\d\d(:\d\d)?/g, '#')
    .replace(/(track-scenes\/v1\/\d+)\/[\w-]+\.webp/g, /track-layer|faq-promo/.test(row[0]) ? '$1/any' : '$&')).join(' ¦ ');
  const count = list => list.reduce((all, row) => all.set(row, (all.get(row) || 0) + 1), new Map());
  const a = count(old.map(clock)), b = count(now.map(clock));
  const gone = [...a].filter(([row, n]) => (b.get(row) || 0) < n).map(([row]) => row);
  const added = [...b].filter(([row, n]) => (a.get(row) || 0) < n).map(([row]) => row);
  const errors = after.errors.filter(error => !before.errors.includes(error));
  const missing = after.missing.filter(key => !before.missing.includes(key));
  const bad = gone.length + added.length + errors.length + missing.length;
  if (bad) different++;
  console.log(`${bad ? 'DIFF' : 'same'} ${path} elements ${old.length}/${now.length}, requests ${before.requests.length}/${after.requests.length}`
    + (errors.length ? '\n   errors ' + JSON.stringify(errors.slice(0, 3)) : '') + (missing.length ? '\n   missing ' + missing.slice(0, 3).join(' ; ') : '')
    + (gone.length ? `\n   gone ${gone.length}: ` + gone.slice(0, 4).map(row => row.slice(0, 260)).join('\n        ') : '')
    + (added.length ? `\n   added ${added.length}: ` + added.slice(0, 4).map(row => row.slice(0, 260)).join('\n        ') : ''));
}
const queue = [...pages];
await Promise.all(Array.from({length: 3}, async () => {
  while (queue.length) { const path = queue.shift(); await compare(path).catch(error => { different++; console.log('FAIL', path, error.message.slice(0, 200)); }); }
}));
await browser.close();
console.log(`Pages ${pages.length}, different ${different}`);
process.exitCode = different ? 1 : 0;
