import assert from 'node:assert/strict';
import test from 'node:test';
import {rewardPlan} from '../../src/features/one-shot/rewards.js';
import {prizeName} from '../../src/features/one-shot/prize-name.js';
import {grantForecast} from '../../src/pages/portal-ops/support-grants.js';
import {normalizeNotifications, notificationTarget} from '../../src/features/auth/personal-notifications.js';

const ru = russian => russian;
const pro = {from: 1, to: 2, kind: 'pro', days: 30}, prize = {from: 3, to: 3, kind: 'prize', title: {ru: 'Кубок', en: 'Cup'}};
const event = {prizes: [pro, prize], badge: {ru: 'Знак', en: 'Badge'}};
const row = (position, more = {}) => ({position, id: 'drv_' + position, name: 'P' + position, finished: true, prize: [null, pro, pro, prize][position] || null, ...more});

test('everybody who finished is rewarded once, a crew without a profile is only shown', () => {
  const results = {rows: [row(1), row(2, {id: null}), row(3), row(4), row(5, {finished: false, prize: null})]};
  const {groups, ready, wrong} = rewardPlan(event, results, [{public_id: 'drv_1', place: 1, kind: 'pro'}]);
  assert.deepEqual(groups.map(group => group.pilots.length), [2, 1, 1]);
  assert.deepEqual(ready.map(pilot => pilot.id), ['drv_3', 'drv_4']);
  assert.deepEqual(wrong, []);
  assert.deepEqual(rewardPlan({...event, badge: null}, results, []).ready.map(pilot => pilot.id), ['drv_1', 'drv_3']);
});

test('a reward that no longer agrees with the table is named', () => {
  const results = {rows: [row(1, {id: 'drv_2', name: 'B'}), row(2, {id: 'drv_1', name: 'A'}), row(3, {finished: false, prize: null})]};
  const {ready, wrong} = rewardPlan(event, results, [{public_id: 'drv_1', place: 1}, {public_id: 'drv_3', place: 3}, {public_id: 'drv_2', place: 1}]);
  assert.deepEqual(wrong.map(award => award.name), ['A', 'P3']);
  assert.deepEqual(ready, []);
});

test('names of the rewards', () => {
  assert.equal(prizeName(prize, ru, 'ru'), 'Кубок');
  assert.deepEqual([30, 90, 7].map(days => prizeName({kind: 'vip', days}, ru, 'ru')), ['VIP, месяц', 'VIP, 3 мес.', 'VIP, 7 дн.']);
});

test('the forecast tells when the days start', () => {
  const paid = {tier: 'pro', ends_at: '2027-02-01T00:00:00Z'}, none = {tier: null};
  assert.equal(grantForecast({paid: none, grants: []}, 'vip', '30').state, 'now');
  assert.deepEqual(grantForecast({paid, grants: []}, 'vip', '30'), {state: 'later', until: paid.ends_at, endless: false});
  assert.equal(grantForecast({paid: {tier: 'vip', ends_at: paid.ends_at}, grants: []}, 'pro', '30').state, 'now');
  assert.equal(grantForecast({paid, grants: [{tier: 'pro', state: 'active', ends_at: null}]}, 'pro', '7').endless, true);
  assert.equal(grantForecast({paid: none, grants: [{tier: 'pro', state: 'waiting', ends_at: null}]}, 'pro', '7').state, 'now');
  assert.equal(grantForecast({paid, grants: []}, 'pro', 'endless').state, 'beside');
});

test('a notice about a reward names the event and leads to the account', () => {
  const [item] = normalizeNotifications({items: [{id: 1, event_type: 'reward.event', details: {slug: 'x', name: {ru: 'Первый круг', en: 'First lap'}}}]}).items;
  assert.deepEqual([item.details.name, item.details.nameEn, notificationTarget(item, 'drv_1')], ['Первый круг', 'First lap', '/account/']);
});
