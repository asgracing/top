import test from 'node:test';
import assert from 'node:assert/strict';

import {canWatchLive} from '../../src/features/server-status/live-viewer.js';

test('the right to watch LIVE is asked once, and a failure is asked again after a minute', async t => {
  let status = 503, calls = 0;
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++;
    assert.equal(url, 'https://auth.asgracing.ru/v1/asg-live/access');
    assert.equal(options.credentials, 'include');
    if (!status) throw new TypeError('network');
    return {status};
  });

  assert.equal(await canWatchLive('', 0), false);
  assert.equal(calls, 0, 'nobody to ask about');

  assert.equal(await canWatchLive('a', 0), false);
  status = 204;
  assert.equal(await canWatchLive('a', 59_000), false);
  assert.equal(calls, 1, 'the window is drawn every second, the service is not asked again');
  assert.equal(await canWatchLive('a', 60_000), true);
  assert.equal(await canWatchLive('a', 9e9), true);
  assert.equal(calls, 2, 'a definite answer holds');

  status = 403;
  assert.equal(await canWatchLive('b', 9e9), false, 'another pilot has his own answer');
  assert.equal(await canWatchLive('b', 9e10), false);
  assert.equal(calls, 3);

  status = 0;
  assert.equal(await canWatchLive('c', 0), false);
  status = 204;
  assert.equal(await canWatchLive('c', 60_000), true);
});
