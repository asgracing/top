// Addresses of earlier versions of the site and the pages they lead to.
// Exact addresses only: no rule here can catch a script, a picture or a service.
import {readFileSync} from 'node:fs';
import {pageRegistry} from '../v2/page-registry.js';
import {isSeparatePage, movedRoutes, screenPath, siteHref} from '../v2/site-routing.js';

// Pages of versions that no longer exist: "preview" (summer) and the first site with its index.ru.html.
const old = JSON.parse(readFileSync(new URL('./old-addresses.json', import.meta.url), 'utf8'));
const map = new Map();
function add(source, target, kind) {
  if (source === target) return;
  if (map.has(source) && map.get(source).target !== target) throw Error('Conflicting redirect ' + source);
  const addresses = source.endsWith('/') && source !== '/' ? [source, source.slice(0, -1)] : [source];
  for (const address of addresses) map.set(address, {source: address, target, status: 301, preserveQuery: true, kind});
}
const pageOf = path => path === '/404.html' ? '404/' : movedRoutes[screenPath(path)] || screenPath(path);

for (const page of pageRegistry) {
  // These pages appeared after the move and never had another address.
  if (page.route === 'site-admin/' || page.route.startsWith('one-shot/')) continue;
  add('/ru/' + page.route, page.target.ru, 'language');
  for (const lang of ['ru', 'en']) add(`/v2/${lang}/${page.route}`, page.target[lang], 'v2');
}
add('/v2/', '/', 'v2');
for (const path of old.preview) {
  const route = pageOf(path), lang = path.startsWith('/ru/') ? 'ru' : 'en';
  // The root of "preview" was English but always opened the main page.
  add('/preview' + path, path === '/' ? '/' : isSeparatePage(route) ? '/' + route : siteHref(route, lang), 'preview');
}
add('/preview', '/', 'preview');
for (const [folder, lang] of [['/old/', 'ru'], ['/old/en/', 'en']]) for (const route of old.first) {
  add(folder + route, siteHref(pageOf(route), lang), 'old');
  add(folder + route + 'index.html', siteHref(pageOf(route), lang), 'old');
}
for (const path of old.russianFiles) add('/' + path, siteHref(pageOf(path), 'ru'), 'language');
for (const [source, target] of Object.entries(movedRoutes)) {
  for (const [folder, lang] of [['/', 'ru'], ['/en/', 'en'], ['/ru/', 'ru']]) add(folder + source, siteHref(target, lang), 'alias');
}

export const redirects = [...map.values()].sort((a, b) => a.source.localeCompare(b.source));
export function redirectFor(address) {
  const url = new URL(address, 'https://asgracing.ru'), found = map.get(url.pathname);
  return found ? found.target + url.search + url.hash : null;
}
export const cloudflareCsv = () => redirects.map(({source, target}) => `https://asgracing.ru${source},https://asgracing.ru${target},301,true,false,false,false`).join('\n') + '\n';
