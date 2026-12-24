// Opens every page of the live site after a release: errors of scripts, files that are missing, pages without content.
// Only reads. Usage: node tests/live/smoke.mjs [desktop|mobile] [page ...]
import {allPages, inParallel} from './pages.mjs';
import {launch, openPage, site} from './site-browser.mjs';

const [mode = 'desktop', ...chosen] = process.argv.slice(2), browser = await launch(), bad = [];
// These belong to other releases of the VPS, the pages of the registry do not include them.
const pages = chosen.length ? chosen : [...allPages, '/telemetry/', '/me/', '/overlay/driver/', '/hourly/team/'];
// A guest has no account; this check sends nothing, so the number of a voter is not asked for; many pages at once meet the limit of donations.
const expected = reply => reply.request().resourceType() === 'document' || [401, 410].includes(reply.status()) || /voter-token$|donations-api/.test(reply.url());
await inParallel(pages, 6, async path => {
  const failed = [];
  const state = await openPage(browser, path, {live: true, mobile: mode === 'mobile', scroll: false,
    before: async page => page.on('response', reply => { if (reply.status() >= 400 && !expected(reply)) failed.push(reply.status() + ' ' + reply.url().replace(site, '').slice(0, 90)); })})
    .catch(error => ({failure: error.message.slice(0, 120)}));
  if (state.failure) { bad.push(path + ' ' + state.failure); return; }
  const text = await state.page.evaluate(() => (document.querySelector('main') || document.body).innerText.length);
  const notes = [...state.errors, ...new Set(failed), ...text < 20 && path !== '/overlay/driver/' ? ['almost no text: ' + text] : []];
  if (notes.length) bad.push(path + '\n    ' + notes.join('\n    '));
  await state.context.close();
});
await browser.close();
console.log(bad.sort().join('\n'));
console.log(`${mode}: ${pages.length} pages of the live site, ${bad.length} with notes`);
