import assert from 'node:assert/strict';
import {test} from 'node:test';
import {admission, itinerary, limits} from '../../v2/guide/route.js';

test('Tour compares both ratings with the selected event, including zero SR and comma decimals', () => {
  const event = limits('SA 55 · SR 3.3');
  assert.deepEqual(admission('54', '3,29', event), ['SA 55', 'SR 3.3']);
  assert.deepEqual(admission('55', '3,30', event), []);
  assert.deepEqual(admission('60', '0', limits('SA 60 / SR 0')), []);
  assert.deepEqual(admission('30', '3.30', limits('SA 25 · SR 3,31')), ['SR 3.31']);
  assert.equal(admission('5e1', '7', event), 'invalid');
  assert.equal(admission('100', '1', event), 'invalid');
  assert.equal(admission('80', '10', event), 'invalid');
  assert.equal(admission('', '4', event), null);
  assert.equal(admission('99', '9.99', limits('SA — · SR 3.30')), null);
  assert.equal(limits('SA 40 · SR —'), null);
});

test('Both languages use the same route, every optional stop returns to its own chapter', () => {
  const ru = itinerary(a => a);
  const en = itinerary((a, b) => b);
  const structure = ({steps, branches}) => [...steps, ...branches].map(({id, parent, screen, focus}) => [id, parent, screen, focus]);
  assert.deepEqual(structure(ru), structure(en));
  for (const {steps, branches} of [ru, en]) {
    const ids = new Set([...steps, ...branches].map(s => s.id));
    assert.equal(ids.size, steps.length + branches.length);
    assert.equal(steps.filter(s => s.chapter).length, 4);
    for (const step of [...steps, ...branches]) {
      assert.match(step.id, /^[a-z]+$/);
      assert.ok(step.title && step.hint && step.next);
      assert.ok(step.nav || step.focus);
      if (step.extra) assert.ok(ids.has(step.extra[0]));
      if (step.parent) assert.equal(steps.find(s => s.id === step.parent)?.extra?.[0], step.id);
    }
  }
});
