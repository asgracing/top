// Checks the finished site in dist/: heads of the pages, local addresses, old addresses, and the weight of a page.
// Usage: npm run check:build
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {extname, posix, resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {dist} from '../../scripts/dist-paths.mjs';
import {pageRegistry} from '../../v2/page-registry.js';
import {articles} from '../../scripts/seo/pages.mjs';
import {nodes, escape} from '../../scripts/seo/html-source.mjs';
import {redirects, redirectFor} from '../../scripts/root-redirects.mjs';

const ORIGIN = 'https://asgracing.ru';
// The most that scripts and styles of one page may weigh, in KB after compression, and how many files there may be.
const LIMITS = {
  default: {kilobytes: 235, files: 22},
  '/': {kilobytes: 185, files: 21},
  ...Object.fromEntries(['/about/', '/instructions/', '/join/', '/faq/', '/documents/', '/privacy/', '/cookies/', '/404/'].map(page => [page, {kilobytes: 135, files: 17}])),
};
const text = path => readFile(resolve(dist, path), 'utf8');
const files = new Set((await readdir(dist, {recursive: true, withFileTypes: true}))
  .filter(entry => entry.isFile()).map(entry => posix.join(entry.parentPath.slice(dist.length).replaceAll('\\', '/'), entry.name).replace(/^\//, '')));

/* Only what a visitor needs is published. */
for (const path of files) {
  assert.doesNotMatch(path, /^(tests|scripts|v2-source|donations-worker|community-likes-worker|stats_tool)\/|^(src|v2)\/.*\.(js|css)$/, 'a source file is published: ' + path);
  assert.doesNotMatch(path, /\.(map|md|py|ps1)$|\.original\./, 'a working file is published: ' + path);
}

/* The head of every page. */
const sitemap = await text('sitemap.xml');
const news = articles(JSON.parse(await text('news-content/news.json')));
const inSitemap = [...pageRegistry.filter(page => page.indexable && page.sitemap !== false), ...news];
const faq = JSON.parse(await readFile(new URL('../../v2-source/faq.json', import.meta.url), 'utf8'));
const titles = new Map();
for (const page of [...pageRegistry, ...news]) for (const lang of ['ru', 'en']) {
  const address = page.target[lang];
  const file = page.slug ? `_search${address.split('?')[0]}${page.slug}.html` : address.slice(1) + 'index.html';
  const html = await text(file), all = nodes(html);
  const attr = (name, value) => all.filter(node => node.attrs[name] === value).map(node => node.attrs.content ?? node.attrs.href);
  const inside = name => { const node = all.find(item => item.name === name); return node && html.slice(node.openEnd, node.close).trim(); };
  assert.equal(all.find(node => node.name === 'html').attrs.lang, lang, file);
  assert.deepEqual(attr('rel', 'canonical'), [ORIGIN + address], file);
  for (const [code, target] of [['ru-RU', page.target.ru], ['en', page.target.en], ['x-default', page.target.ru]])
    assert.deepEqual(attr('hreflang', code).filter(Boolean).slice(0, 1), [ORIGIN + target], file + ' ' + code);
  assert.deepEqual(attr('name', 'robots'), [page.indexable ? 'index,follow' : 'noindex,follow'], file);
  assert.deepEqual(attr('name', 'description'), [escape(page.description[lang])], file);
  assert.deepEqual(attr('property', 'og:url'), [ORIGIN + address], file);
  if (['driver', 'bans', 'club', 'team', 'race', 'article'].includes(page.screen) && !page.slug)
    assert.deepEqual(attr('name', 'robots'), ['noindex,follow'], file);
  if (page.indexable) {
    assert.equal(all.filter(node => node.name === 'h1').length, 1, file + ' has one initial heading');
    assert.ok(inside('h1') && inside('p'), file + ' has initial text');
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]+?)<\/script>/)[1])['@graph'];
    const schema = type => graph.find(node => node['@type'] === type);
    if (page.screen !== 'home') assert.equal(schema('BreadcrumbList').itemListElement.at(-1).item, ORIGIN + address);
    if (page.slug) assert.equal(schema('NewsArticle').headline, page.title[lang]);
    if (page.screen === 'faq') assert.deepEqual(schema('FAQPage').mainEntity.map(row => row.acceptedAnswer.text),
      faq.questions.map(row => row[lang].answer));
  }
  assert.equal(attr('name', 'yandex-metrika-id')[0], '107697834', file);
  assert.equal(attr('name', 'google-site-verification').length, 1, file);
  assert.ok(attr('name', 'yandex-verification').length, file);
  assert.ok(all.some(node => node.attrs.src?.startsWith('/static/legal-')), file + ': cookie consent');
  const title = inside('title');
  assert.ok(title && !titles.has(lang + title), `${file}: title "${title}" is also on ${titles.get(lang + title)}`);
  titles.set(lang + title, file);
  if (lang === 'ru') assert.match(title + attr('name', 'description')[0], /[а-яё]/i, file);
  assert.doesNotMatch(html, /\{\{|undefined|\[object Object\]/, file + ': an unfilled place of the template');
  assert.equal(sitemap.includes(`<loc>${ORIGIN + address}</loc>`), inSitemap.includes(page), file + ' in the sitemap');
}
const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
assert.equal(locations.length, inSitemap.length * 2);
assert.equal(new Set(locations).size, locations.length);
assert.doesNotMatch(sitemap, /\/(?:driver|bans)\//);
assert.ok((await readFile(resolve(dist, 'social/og.jpg'))).length < 200_000);
assert.match(await text('robots.txt'), /Sitemap: https:\/\/asgracing\.ru\/sitemap\.xml/);
assert.match(await text('robots.txt'), /Sitemap: https:\/\/asgracing\.ru\/sitemap-sport\.xml/);

/* Old addresses lead to an existing page at once. */
for (const {source, target} of redirects) {
  assert.ok(files.has(target.slice(1) + 'index.html'), `${source} leads to a missing page ${target}`);
  assert.equal(redirectFor(target), null, `${source} -> ${target} is redirected again`);
}

/* Every local address exists. Services and pictures of tracks on the same domain are released separately. */
const services = /^\/(telemetry|v3-client|driver-reports-api|site|race-archive-shadow|public|metrika|asg-widget|assets\/track-scenes)\//;
const missing = new Set();
let addresses = 0;
function known(owner, address) {
  const [path] = address.split(/[?#]/);
  if (!path || /^([a-z]+:|\/\/)/i.test(path) || path.includes('$') || services.test(path)) return;
  let file = path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(owner), path);
  if (!file || file.endsWith('/')) file += 'index.html';
  addresses++;
  if (!files.has(file) && !files.has(file + '/index.html') && !redirectFor(path)) missing.add(`${owner}: ${address}`);
}
const folders = '(?:static|assets|v2|hourly|community|overlay|social|ads|news-content|fun-stats)';
for (const file of files) {
  const type = extname(file);
  if (!['.html', '.css', '.js'].includes(type)) continue;
  const body = await text(file);
  if (type === '.html') for (const [, address] of body.matchAll(/\s(?:href|src|poster)="([^"]*)"/g)) known(file, address);
  if (type === '.css') for (const [, address] of body.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) known(file, address);
  if (type === '.js') for (const [, address] of body.matchAll(/(?:\bfrom|\bimport\(?)\s*["'](\.?\.?\/[^"']+)["']/g)) known(file, address);
  for (const [, address] of body.matchAll(new RegExp(`["'\`(](/${folders}/[^"'\`()\\s$<>\\\\?#]+\\.\\w{2,5})`, 'g'))) known(file, address);
}
assert.deepEqual([...missing].slice(0, 20), [], 'addresses of missing files');

/* Weight of the scripts and styles that a page asks for before anything else happens. */
const sizes = new Map();
const size = async path => sizes.get(path) ?? sizes.set(path, gzipSync(await readFile(resolve(dist, path)), {level: 9}).length).get(path);
const heaviest = [];
for (const page of pageRegistry) {
  const file = page.target.ru.slice(1) + 'index.html', wanted = new Set();
  const all = nodes(await text(file));
  const add = async path => {
    if (wanted.has(path) || !files.has(path)) return;
    wanted.add(path);
    if (path.endsWith('.js')) for (const [, next] of (await text(path)).matchAll(/(?:\bfrom|\bimport)\s*["'](\.\/[^"']+)["']/g)) await add(posix.join(posix.dirname(path), next));
  };
  for (const {name, attrs} of all) {
    const address = name === 'script' ? attrs.src : name === 'link' && /stylesheet|modulepreload/.test(attrs.rel || '') ? attrs.href : '';
    if (address?.startsWith('/static/')) await add(address.slice(1));
  }
  let bytes = 0;
  for (const path of wanted) bytes += await size(path);
  heaviest.push({page: page.target.ru, kilobytes: Math.round(bytes / 1024), files: wanted.size, limit: LIMITS[page.target.ru] || LIMITS.default});
}
const over = heaviest.filter(row => row.kilobytes > row.limit.kilobytes || row.files > row.limit.files);
heaviest.sort((a, b) => b.kilobytes - a.kilobytes);
if (process.env.WEIGHTS) for (const row of heaviest) console.log(`${String(row.kilobytes).padStart(5)} KB ${String(row.files).padStart(3)} files  ${row.page}`);
assert.deepEqual(over.map(({page, kilobytes, files: count}) => `${page}: ${kilobytes} KB, ${count} files`), [], 'pages became too heavy');
console.log(`Build: ${pageRegistry.length * 2} pages, ${files.size} files, ${addresses} local addresses, ${redirects.length} old addresses; the heaviest page is ${heaviest[0].page}, ${heaviest[0].kilobytes} KB in ${heaviest[0].files} files`);
