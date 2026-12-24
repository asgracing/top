// Makes the folder that the web server gives to visitors, from the finished build in dist/.
//   <out>/public/          pages, scripts, styles, pictures; texts also as ready .gz copies
//   <out>/pages.txt        addresses that are opened after the installation
//   <out>/checksums.sha256 every file of the release
//   <out>/release.json     what it was made from
// Usage: node scripts/build-release.mjs [out folder]
import {createHash} from 'node:crypto';
import {mkdir, readFile, readdir, rm, utimes, writeFile} from 'node:fs/promises';
import {dirname, extname, resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {dist} from './dist-paths.mjs';
import {taskScratchPath} from './workspace-scratch.mjs';
import {pageRegistry} from '../v2/page-registry.js';

const out = resolve(process.argv[2] || taskScratchPath('site-release'));
const packed = new Set(['.html', '.js', '.css', '.json', '.svg', '.xml', '.txt']);
// Service files of the build, addresses that always redirect, and the background videos that no page uses.
const skipped = /^(CNAME|asset-manifest\.json|build-meta\.json|checksums\.sha256|route-map\.json|media\/|ru\/|v2\/(ru|en)\/|index\.ru\.html)/;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

async function list(folder, prefix = '') {
  const files = [];
  for (const entry of await readdir(resolve(folder, prefix), {withFileTypes: true})) {
    if (entry.isDirectory()) files.push(...await list(folder, prefix + entry.name + '/'));
    else files.push(prefix + entry.name);
  }
  return files;
}
await rm(out, {recursive: true, force: true});
const checksums = [];
async function put(path, bytes, stamp) {
  const target = resolve(out, path);
  await mkdir(dirname(target), {recursive: true});
  await writeFile(target, bytes);
  if (stamp) await utimes(target, stamp, stamp);
  checksums.push(sha256(bytes) + '  ' + path);
}
const files = (await list(dist)).filter(path => !skipped.test(path)).sort();
let bytes = 0;
for (const path of files) {
  const body = await readFile(resolve(dist, path)), hash = sha256(body);
  // nginx recognises a file by its size and time. The time is made from the content,
  // so that after a release browsers download only what has really changed.
  const stamp = 1577836800 + parseInt(hash.slice(0, 7), 16) % 189000000;
  await put('public/' + path, body, stamp);
  bytes += body.length;
  if (packed.has(extname(path)) && body.length > 1000) await put('public/' + path + '.gz', gzipSync(body, {level: 9}), stamp);
}
const pages = pageRegistry.flatMap(page => [page.target.ru, page.target.en]);
await put('pages.txt', pages.join('\n') + '\n');
const {revision, sourceSnapshotSha256, worktreeDirty} = JSON.parse(await readFile(resolve(dist, 'build-meta.json'), 'utf8'));
if (worktreeDirty) console.warn('Attention: the source has changes that are not committed.');
await put('release.json', JSON.stringify({component: 'site', revision, sourceSnapshotSha256, worktreeDirty, pages: pages.length, files: files.length, bytes}, null, 2) + '\n');
await writeFile(resolve(out, 'checksums.sha256'), checksums.sort((a, b) => a.slice(66).localeCompare(b.slice(66), 'en')).join('\n') + '\n');
console.log(`Release: ${files.length} files, ${(bytes / 1048576).toFixed(1)} MB, ${pages.length} pages, ${revision.slice(0, 8)}, ${out}`);
