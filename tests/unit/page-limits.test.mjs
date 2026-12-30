import test from 'node:test';
import assert from 'node:assert/strict';
import {buildLimits, browserLimits, exceededLimits} from '../page-limits.mjs';

test('the rules and account changes fit without relaxing layout checks', () => {
  assert.deepEqual(exceededLimits('/', {kilobytes: 186, files: 21}, buildLimits('/')), []);
  for (const path of ['/account/settings/', '/en/portal-ops/']) {
    const spent = {code: 269, data: 10, requests: 45, shift: 0.1, observers: 2};
    assert.deepEqual(exceededLimits(path, spent, browserLimits(path)), []);
    const problems = exceededLimits(path, {...spent, shift: 0.101, observers: 3}, browserLimits(path));
    assert.deepEqual(problems, [path + ': shift 0.101, the limit is 0.1', path + ': observers 3, the limit is 2']);
  }
});

test('the same limits apply to both languages and to individual cards', () => {
  assert.deepEqual(buildLimits('/en/'), {kilobytes: 370, files: 42});
  assert.deepEqual(buildLimits('/faq/'), {kilobytes: 270, files: 34});
  assert.deepEqual(buildLimits('/driver/'), {kilobytes: 470, files: 44});
  assert.deepEqual(browserLimits('/'), {requests: 150, code: 530, data: 300, shift: 0.1, observers: 2});
  assert.deepEqual(browserLimits('/en/driver/?id=example'), {requests: 160, code: 550, data: 520, shift: 0.15, observers: 2});
  assert.deepEqual(browserLimits('/servers/track-week/'), {requests: 210, code: 520, data: 300, shift: 0.1, observers: 2});
  assert.equal(browserLimits('/en/support/').code, 680);
  assert.equal(browserLimits('/moderation/').shift, 1);
});

test('a value at the limit passes and an excess identifies the metric and page', () => {
  for (const limits of [buildLimits('/'), browserLimits('/')]) {
    assert.deepEqual(exceededLimits('/', limits, limits), []);
    for (const [metric, limit] of Object.entries(limits)) {
      const spent = {...limits, [metric]: limit + 1};
      assert.deepEqual(exceededLimits('/', spent, limits), ['/: ' + metric + ' ' + (limit + 1) + ', the limit is ' + limit]);
    }
  }
});
