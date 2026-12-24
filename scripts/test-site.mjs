// Unit tests. Run by name because Node 20 does not accept a pattern in --test.
import {readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const files = (await readdir(resolve(root, 'tests/unit'))).filter(name => name.endsWith('.test.mjs')).sort();
process.exitCode = spawnSync(process.execPath, ['--test', ...files.map(name => 'tests/unit/' + name)], {cwd: root, stdio: 'inherit'}).status;
