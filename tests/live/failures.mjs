// What a visitor sees when one source of data does not answer. Every source of every main page is switched off in turn.
// A row "silent" needs a look: the page has changed but neither says so nor writes to the console.
// Usage: node tests/live/failures.mjs <release> [page ...]
import {json, loadRecording, visitor} from './answers.mjs';
import {inParallel} from './pages.mjs';
import {launch, openPage, site} from './site-browser.mjs';

const [release = 'dist', ...chosen] = process.argv.slice(2);
const pages = chosen.length ? chosen : ['/', '/hourly/', '/races/', '/servers/', '/championships/', '/hourly/championship/?slug=december-2026', '/teams/',
  '/news/', '/cars/', '/bans/', '/polls/', '/faq/', '/support/', '/driver/?id=drv_f46727fa9e5b'];
const {time, recording} = loadRecording(), browser = await launch();
const isData = address => !/\.(js|css|svg|png|jpe?g|webp|ico|woff2)(\?|$)/.test(address);
const source = address => address.replace(site, '').split('?')[0].replace(/drv_[0-9a-f]+(,drv_[0-9a-f]+)*/g, '<pilot>').replace(/[0-9a-f]{40,}/g, '<race>');
const spoken = /не удалось|недоступ|ошибк|повтор|не загру|попробуй|временно|unavailable|failed|could not|try again|retry/gi;

async function visit(path, broken) {
  const guest = visitor(time), notes = [], asked = new Set();
  const state = await openPage(browser, path, {release, recording, time, scroll: false,
    fake: request => {
      const address = request.url();
      if (!isData(address) || request.resourceType() === 'document') return guest(request);
      asked.add(source(address));
      return source(address) === broken ? json({error: 'switched off'}, 503) : guest(request);
    },
    before: async page => page.on('console', message => { if (/error|warning/.test(message.type()) && !/Failed to load resource/.test(message.text())) notes.push(message.text().slice(0, 90)); })});
  const text = await state.page.evaluate(() => document.body.innerText);
  await state.context.close();
  return {asked: [...asked], notes, errors: state.errors.filter(error => !error.startsWith('console:')), text, spoken: (text.match(spoken) || []).length, lines: new Set(text.split('\n').map(line => line.trim()).filter(line => line && !/\d:\d\d/.test(line)))};
}

const normal = new Map(), jobs = [];
await inParallel(pages, 8, async path => { const row = await visit(path); normal.set(path, row); jobs.push(...row.asked.map(name => [path, name])); });
const rows = [];
await inParallel(jobs, 8, async ([path, name]) => {
  const good = normal.get(path), bad = await visit(path, name);
  const lost = [...good.lines].filter(line => !bad.lines.has(line)), added = [...bad.lines].filter(line => !good.lines.has(line));
  const verdict = bad.errors.length ? 'BROKEN' : bad.spoken > good.spoken ? 'says' : !lost.length && !added.length ? 'same' : bad.notes.length > good.notes.length ? 'console' : 'silent';
  rows.push(`${verdict.padEnd(8)}${path.slice(0, 22).padEnd(23)}${name.padEnd(44)} -${lost.length} +${added.length} ${bad.errors[0] || added.slice(0, 3).map(line => line.slice(0, 60)).join(' | ')}`);
});
await browser.close();
console.log(rows.sort().join('\n'));
