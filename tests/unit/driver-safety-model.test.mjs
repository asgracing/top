import test from 'node:test';
import assert from 'node:assert/strict';
import {driverSafetyRaces,safetyPeriodRaces,safetyListRaces,srNumber} from '../../v2/driver-safety-model.js';


test('missing values are not turned into a zero rating',()=>{
  for(const value of [null,undefined,'','  ','bad'])assert.equal(srNumber(value),null);
  assert.equal(srNumber(0),0);
});
test('periods use actual dates; filters preserve the source and newest-first ordering',()=>{
  const rows=[{key:'old',finishedAt:'2026-08-01',delta:1},{key:'gain',finishedAt:'2026-10-28',delta:.1},{key:'loss',finishedAt:'2026-10-29',delta:-.1},{key:'zero',finishedAt:'2026-10-30',delta:0}];
  const copy=structuredClone(rows),now=Date.parse('2026-10-31T12:00:00Z');
  const recent=safetyPeriodRaces(rows,'7',now);
  assert.deepEqual(recent.map(r=>r.key),['gain','loss','zero']);
  assert.deepEqual(safetyListRaces(recent,'all').map(r=>r.key),['zero','loss','gain']);
  assert.deepEqual(safetyListRaces(recent,'loss').map(r=>r.key),['loss']);
  assert.deepEqual(safetyListRaces(recent,'zero').map(r=>r.key),['zero']);
  assert.deepEqual(rows,copy);
});
test('empty or missing history stays empty, without inventing SR races',()=>{
  assert.deepEqual(driverSafetyRaces({race_history:[{race_id:'r1',safety_delta:.1}]}),[]);
  assert.deepEqual(driverSafetyRaces(null),[]);
});
