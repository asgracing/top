// Opens every page of the live site: errors of scripts, files that are missing, pages without content, data that stopped.
// Runs after a release and once a day (.github/workflows/live-site.yml). Only reads.
// Usage: node tests/live/smoke.mjs [desktop|mobile] [page ...]
import {allPages, inParallel} from './pages.mjs';
import {launch, openPage, site} from './site-browser.mjs';

const [mode = 'desktop', ...chosen] = process.argv.slice(2), browser = await launch();
// The last ones belong to other releases of the VPS, the pages of the registry do not include them.
const pages = chosen.length ? chosen : [...allPages, '/telemetry/', '/me/', '/overlay/driver/', '/hourly/team/'];
// A guest has no account; this check sends nothing, so the number of a voter is not asked for; many pages at once meet the limit of donations.
const expected = reply => reply.request().resourceType() === 'document' || [401, 410].includes(reply.status()) || /voter-token$|donations-api/.test(reply.url());

async function notesOf(path) {
  const failed = new Set();
  const listen = async page => page.on('response', reply => {
    if (reply.status() >= 400 && !expected(reply)) failed.add(reply.status() + ' ' + reply.url().replace(site, '').slice(0, 90));
  });
  let state;
  try { state = await openPage(browser, path, {live: true, mobile: mode === 'mobile', scroll: false, before: listen}); }
  catch (error) { return [error.message.slice(0, 120)]; }
  const text = await state.page.evaluate(() => (document.querySelector('main') || document.body).innerText.length);
  await state.context.close();
  return [...state.errors, ...failed, ...text < 20 && path !== '/overlay/driver/' ? ['almost no text: ' + text] : []];
}

// How long ago every source was renewed. The day of races is written in Moscow time: 261225_001746.
const moscowTime = text => Date.parse(text.replace(/^(\d\d)(\d\d)(\d\d)_(\d\d)(\d\d)(\d\d)$/, '20$1-$2-$3T$4:$5:$6+03:00'));
const sources = [
  {name: 'state of the servers', minutes: 10, url: 'https://data.asgracing.ru/telemetry/v1/status', time: data => Date.parse(data.updated_at)},
  {name: 'schedule of hourly races', minutes: 60, url: 'https://data.asgracing.ru/hourly-data/schedule.json', time: data => Date.parse(data.observed_at)},
  {name: 'races of the day', minutes: 24 * 60, url: site + '/v3/api/front/short', time: data => moscowTime(data.day.updated)},
];
async function stale({name, minutes, url, time}) {
  try {
    const reply = await fetch(url, {signal: AbortSignal.timeout(20000)});
    if (!reply.ok) return [`${name}: answer ${reply.status}`];
    const age = Math.round((Date.now() - time(await reply.json())) / 60000);
    return age <= minutes ? [] : [`${name}: renewed ${age} minutes ago, the limit is ${minutes}`];
  } catch (error) { return [`${name}: ${error.message.slice(0, 100)}`]; }
}

const bad = [];
await inParallel(pages, 6, async path => {
  if ((await notesOf(path)).length) bad.push(path);
});
// A break of the line for a second is not an error of the site: such pages are opened once more, one by one.
const lines = [];
for (const path of bad.sort()) {
  const notes = await notesOf(path);
  if (notes.length) lines.push(path + '\n    ' + notes.join('\n    '));
}
const old = chosen.length ? [] : (await Promise.all(sources.map(stale))).flat();
await browser.close();
console.log([...lines, ...old.map(line => 'Old data: ' + line)].join('\n'));
console.log(`${mode}: ${pages.length} pages of the live site, ${lines.length} with notes, ${old.length} sources with old data`);
process.exitCode = lines.length + old.length ? 1 : 0;
