// npm run build: makes dist/, the complete site. scripts/build-release.mjs turns it into the folder for the web server.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFile, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {dirname, extname, resolve} from 'node:path';
import {pageRegistry} from '../v2/page-registry.js';
import {articles, origin} from './seo/pages.mjs';
import {buildPages} from './build-pages.mjs';
import {buildProfileSample} from './build-profile-sample.mjs';
import {buildScripts} from './build-scripts.mjs';
import {createTextModules, readTexts} from './build-texts.mjs';
import {dist, root} from './dist-paths.mjs';
import {redirects} from './root-redirects.mjs';
import {createStaticFiles} from './static-files.mjs';

// Pictures, data and other files that are published as they are.
const publicFiles = ['CNAME', 'yandex_c76adf2164af15e6.html', 'favicon.ico', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png',
  'assets/track-credits.html', 'styles/components/rating-palette.css'];
const publicFolders = ['ads', 'assets', 'community', 'fun-stats', 'hourly', 'media', 'news-content', 'social', 'src', 'styles', 'v2'];
const publicTypes = new Set(['.gif', '.jpeg', '.jpg', '.json', '.mp4', '.pdf', '.png', '.svg', '.txt', '.webm', '.webp']);
// The original of a background video, kept for editing only.
const workingFiles = /^media\/background\.original/;
// The screens for a broadcast: a streaming program opens them by address, so their files keep simple names.
const broadcastFolder = 'overlay';
// Pages outside the common template.
const separatePages = ['account/asg-lab', 'asg-lab', 'portal-ops/asg-lab'];

const sha256 = content => createHash('sha256').update(content).digest('hex');
/** Files that the build makes itself: path → text. */
const made = new Map();
const read = async path => made.get(path) ?? (await readFile(resolve(root, path), 'utf8')).replace(/\r\n/g, '\n');

async function emit(path, content) {
  const target = resolve(dist, path);
  await mkdir(dirname(target), {recursive: true});
  await writeFile(target, content);
}

async function list(folder, prefix) {
  const files = [];
  for (const entry of await readdir(resolve(folder, prefix), {withFileTypes: true})) {
    const path = prefix + (prefix && '/') + entry.name;
    if (entry.isDirectory()) files.push(...await list(folder, path));
    else files.push(path);
  }
  return files;
}

async function copyPublicFiles() {
  const files = [...publicFiles];
  for (const folder of publicFolders) files.push(...await list(root, folder));
  files.push(...await list(root, broadcastFolder));
  for (const path of files) {
    const known = publicFiles.includes(path) || path.startsWith(broadcastFolder + '/') || publicTypes.has(extname(path));
    if (!known || workingFiles.test(path)) continue;
    const target = resolve(dist, path);
    await mkdir(dirname(target), {recursive: true});
    await copyFile(resolve(root, path), target);
  }
}

// A short page for an address that has moved. The web server redirects by itself, this is for other hostings.
const movedPage = target => `<!doctype html><html lang="${target.startsWith('/en/') ? 'en' : 'ru'}"><head><meta charset="utf-8">`
  + `<meta name="robots" content="noindex,follow"><link rel="canonical" href="${origin + target}"><title>ASG Racing</title></head>`
  + `<body><a href="${target}">ASG Racing</a><script>location.replace(${JSON.stringify(target)}+location.search+location.hash)</script></body></html>`;

// Scripts and styles of a separate page also get addresses with a content hash.
async function buildSeparatePages({scripts, files}) {
  for (const folder of separatePages) {
    let html = await read(folder + '/index.html');
    for (const [tag, start, address] of html.matchAll(/(<(?:script|link)\b[^>]*\b(?:src|href)=")([^"]+\.(?:js|css)[^"]*)"/g)) {
      const path = new URL(address, `${origin}/${folder}/`).pathname.slice(1);
      const built = path.endsWith('.css') ? await files.style('/' + path) : scripts.separate.get(path);
      if (!built) throw Error(`Unknown script in ${folder}: ${address}`);
      html = html.replace(tag, `${start}${built}"`);
    }
    await emit(folder + '/index.html', html);
  }
}

async function writeServicePages(news) {
  await emit('404.html', await read('v2-source/404.html'));
  await emit('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\nSitemap: ${origin}/sitemap-sport.xml\n`);
  const addresses = [...pageRegistry.filter(page => page.indexable && page.sitemap !== false), ...news]
    .flatMap(({target}) => ['ru', 'en'].map(language => `  <url><loc>${origin + target[language]}</loc>`
      + `<xhtml:link rel="alternate" hreflang="ru-RU" href="${origin + target.ru}"/><xhtml:link rel="alternate" hreflang="en" href="${origin + target.en}"/>`
      + `<xhtml:link rel="alternate" hreflang="x-default" href="${origin + target.ru}"/></url>`));
  await emit('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
    + `xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${addresses.join('\n')}\n</urlset>\n`);
  for (const {source, target, kind} of redirects) {
    if (['preview', 'old'].includes(kind) || !/(\/|\.html)$/.test(source)) continue;
    await emit(source.slice(1) + (source.endsWith('/') ? 'index.html' : ''), movedPage(target));
  }
  // Registration of crews is not connected to V3. To bring hourly/team back, add it to separatePages and separateScripts.
  await emit('hourly/team/index.html', movedPage('/hourly/'));
}

async function writeMetadata() {
  const files = [];
  for (const path of (await list(dist, '')).sort()) files.push({path, sha256: sha256(await readFile(resolve(dist, path)))});
  const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
  await emit('build-meta.json', JSON.stringify({
    schemaVersion: 2,
    revision: git('rev-parse', 'HEAD'),
    worktreeDirty: Boolean(git('status', '--porcelain')),
    sourceSnapshotSha256: sha256(JSON.stringify(files)),
    files: files.length,
  }, null, 2) + '\n');
  console.log(`Site: ${pageRegistry.length * 2} pages, ${files.length} files in ${dist}`);
}

await rm(dist, {recursive: true, force: true});
await copyPublicFiles();
for (const [path, text] of await createTextModules(read)) made.set(path, text);
for (const [path, text] of Object.entries(await buildProfileSample(read))) made.set(path, text);
const files = createStaticFiles({read, emit});
const scripts = await buildScripts({root, read, emit, files});
const news = articles(JSON.parse(await read('news-content/news.json')));
await buildPages({read, emit, scripts, files, information: await readTexts(read), news});
await buildSeparatePages({scripts, files});
await writeServicePages(news);
await writeMetadata();
