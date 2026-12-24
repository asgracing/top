// Opens every page twice, in the earlier build and in the new one, and compares what a visitor sees:
// text, links, colours, place and size of every element, then the picture of the page.
// Usage: node tests/live/compare.mjs <new build> <earlier build | live> [desktop|mobile] [/page/,/page/]
//   earlier build: both read the recorded answers, so the result does not depend on the races of the day.
//   live:          the site itself with the data of this minute; only reading.
import {launch, openPage, describe, freeze} from './site-browser.mjs';
import {loadRecording, visitor} from './answers.mjs';
import {allPages, inParallel} from './pages.mjs';

const [release, earlier, mode = 'desktop', only] = process.argv.slice(2);
if (!release || !earlier) throw Error('Usage: compare.mjs <new build> <earlier build | live> [desktop|mobile] [pages]');
const live = earlier === 'live', mobile = mode === 'mobile';
const pages = only ? only.split(',') : allPages;
const recorded = live ? {time: new Date(Math.floor(Date.now() / 60000) * 60000)} : loadRecording();
// Scripts and pictures of the live site are asked for once, not once per page.
const liveFiles = new Map();
const browser = await launch();
let different = 0;

// Clocks run on, the photo behind a page is drawn by lot, line breaks inside a text are not visible.
// A name that was changed on purpose: SAME="a.tgNav=a|button.old=button.new".
const renamed = (process.env.SAME || '').split('|').filter(Boolean).map(pair => pair.split('='));
const rename = row => renamed.reduce((text, [from, to]) => text.replace(from, to), row);
const steady = row => row.map(cell => cell.replace(/\d+:\d\d(:\d\d)?/g, '#').replace(/track-scenes\/v1\/\d+\/[\w-]+\.webp/g, 'track-scenes/any')
  .replace(/(bridge-\d|promo-\d)/g, 'any').replace(/\s+/g, ' ')).join(' ¦ ');
const count = list => list.reduce((all, row) => all.set(row, (all.get(row) || 0) + 1), new Map());
const minus = (a, b) => [...a].filter(([row, times]) => (b.get(row) || 0) < times).map(([row]) => row);

async function visit(path, options) {
  const state = await openPage(browser, path, {mobile, time: recorded.time, live, fake: live ? null : visitor(recorded.time), ...options});
  await freeze(state, recorded.time);
  const rows = (await describe(state.page)).map(steady);
  const shot = live ? null : await state.page.screenshot({fullPage: true, animations: 'disabled', caret: 'hide'});
  await state.context.close();
  return {...state, rows: count(rows), elements: rows.length, shot};
}

// Share of pixels that differ visibly, counted by the browser itself.
async function pixels(a, b) {
  if (a.equals(b)) return 0;
  const page = await browser.newPage();
  const share = await page.evaluate(async ([first, second]) => {
    const [x, y] = await Promise.all([first, second].map(async text => createImageBitmap(await (await fetch('data:image/png;base64,' + text)).blob())));
    if (x.width !== y.width || x.height !== y.height) return 1;
    let bad = 0;
    for (let top = 0; top < x.height; top += 2000) {
      const height = Math.min(2000, x.height - top);
      const [p, q] = [x, y].map(image => { const canvas = new OffscreenCanvas(x.width, height), paint = canvas.getContext('2d'); paint.drawImage(image, 0, -top); return paint.getImageData(0, 0, x.width, height).data; });
      for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 48) bad++;
    }
    return bad / (x.width * x.height);
  }, [a.toString('base64'), b.toString('base64')]);
  await page.close();
  return share;
}

async function compare(path, again = false) {
  const recording = live ? new Map(liveFiles) : recorded.recording;
  const old = await visit(path, {recording, ...(live ? {} : {release: earlier})});
  if (live) for (const [key, answer] of recording) if (/\.(js|css|webp|jpg|png|svg|woff2)(\?|$)/.test(key)) liveFiles.set(key, answer);
  const now = await visit(path, {recording, release});
  old.rows = new Map([...old.rows].map(([row, times]) => [rename(row), times]));
  const gone = minus(old.rows, now.rows), added = minus(now.rows, old.rows);
  const errors = now.errors.filter(error => !old.errors.includes(error));
  const missing = now.missing.filter(key => !old.missing.includes(key));
  const share = live ? 0 : await pixels(old.shot, now.shot);
  const bad = gone.length + added.length + errors.length + missing.length + (share > 0.0005 ? 1 : 0);
  // A picture that came late in one of the visits is not a change of the page: a real change repeats.
  if (bad && !again) return compare(path, true);
  if (bad) different++;
  const list = (name, rows, length) => rows.length ? `\n   ${name} ${rows.length}: ` + rows.slice(0, Number(process.env.MORE || 4)).map(row => row.slice(0, length)).join('\n        ') : '';
  console.log(`${bad ? 'DIFF' : 'same'} ${path} elements ${old.elements}/${now.elements}, requests ${old.requests.length}/${now.requests.length}, pixels ${(share * 100).toFixed(2)}%${again ? ' (second try)' : ''}`
    + list('errors', errors, 200) + list('missing', missing, 160) + list('gone', gone, 260) + list('added', added, 260));
}
await inParallel(pages, live ? 3 : 8, path => compare(path).catch(error => { different++; console.log('FAIL', path, error.message.slice(0, 200)); }));
await browser.close();
console.log(`${mode}: pages ${pages.length}, different ${different}`);
process.exitCode = different ? 1 : 0;
