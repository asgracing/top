// Proves that the checks notice a broken build: a script is removed, a block is moved, a button does nothing.
// Usage: node tests/live/check-detection.mjs <release folder>
import {cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {resolve, join} from 'node:path';
import {taskScratchPath} from '../../scripts/workspace-scratch.mjs';

const release = resolve(process.argv[2] || 'dist'), parent = taskScratchPath('broken-builds');
await mkdir(parent, {recursive: true});
const work = await mkdtemp(join(parent, 'check-'));
const run = (script, ...args) => new Promise(done => {
  const child = spawn(process.execPath, [resolve(import.meta.dirname, script), ...args], {cwd: resolve(import.meta.dirname, '../..')});
  let text = '';
  child.stdout.on('data', part => { text += part; });
  child.on('close', code => done({code, text}));
});
// A copy with its own scripts and styles; pictures are taken from the real build through links.
async function broken(name, change) {
  const folder = join(work, name);
  await mkdir(folder);
  for (const entry of await readdir(release, {withFileTypes: true})) {
    if (entry.isDirectory() && entry.name !== 'static') await symlink(join(release, entry.name), join(folder, entry.name), 'junction');
    else await cp(join(release, entry.name), join(folder, entry.name), {recursive: true});
  }
  const names = await readdir(join(folder, 'static'));
  const edit = async (pattern, work) => {
    let changed = 0;
    for (const file of names.filter(file => pattern.test(file))) {
      const text = await readFile(join(folder, 'static', file), 'utf8'), next = work(text);
      if (next !== text) { changed++; await writeFile(join(folder, 'static', file), next); }
    }
    if (!changed) throw Error('Nothing was broken: ' + name);
  };
  await change({edit, remove: async pattern => { for (const file of names.filter(file => pattern.test(file))) await rm(join(folder, 'static', file)); }});
  return folder;
}
try {
  const [noScript, moved, button] = await Promise.all([
    broken('no-script', ({remove}) => remove(/^sport-/)),
    broken('moved', ({edit}) => edit(/^design-.*\.css$/, css => css + '\n#page-view{margin-top:3px!important}')),
    broken('button', ({edit}) => edit(/\.js$/, code => code.replaceAll('race-number-submit', 'race-number-nothing'))),
  ]);
  const results = await Promise.all([
    run('compare.mjs', noScript, release, 'desktop', '/,/championships/').then(result => ['a removed script', result]),
    run('compare.mjs', moved, release, 'mobile', '/faq/,/news/').then(result => ['a moved block', result]),
    run('actions.mjs', button, 'number request').then(result => ['a broken button', result]),
    run('compare.mjs', release, release, 'desktop', '/,/faq/').then(result => ['the same build', result]),
  ]);
  for (const [name, {code, text}] of results) {
    const wrong = name === 'the same build' ? code !== 0 : code === 0;
    if (wrong) { process.exitCode = 1; console.log(text.slice(0, 1500)); }
    console.log(`${wrong ? 'FAIL' : 'ok  '} ${name}: exit ${code}`);
  }
} finally { await rm(work, {recursive: true, force: true}); }
