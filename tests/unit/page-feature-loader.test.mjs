import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPageFeatures} from '../../src/runtime/page-feature-loader.js';

test('a page loads only its own group', async () => {
  const loaded = [];
  const group = name => async () => { loaded.push(name); return {[name]: true}; };
  const features = await loadPageFeatures('cars', {home: group('home'), cars: group('cars')});
  assert.deepEqual(loaded, ['cars']);
  assert.deepEqual(features, {cars: true});
  assert.ok(Object.isFrozen(features));
});

test('pages without a group get nothing', async () => {
  for (const page of ['documents', 'constructor', undefined]) assert.deepEqual(await loadPageFeatures(page), {});
});

// "export *" silently drops a name that two modules export, so the real groups are checked against the modules.
test('every group keeps all names of its modules', async () => {
  const {readFile} = await import('node:fs/promises');
  for (const page of ['home', 'driver', 'bans', 'cars', 'community', 'fun-stats', 'news', 'races']) {
    const url = new URL(`../../src/runtime/page-features/${page}.js`, import.meta.url);
    const names = [];
    for (const [, path] of (await readFile(url, 'utf8')).matchAll(/from '([^']+)'/g)) names.push(...Object.keys(await import(new URL(path, url))));
    assert.equal(new Set(names).size, names.length, page);
    assert.deepEqual(Object.keys(await loadPageFeatures(page)).sort(), names.sort(), page);
  }
});
