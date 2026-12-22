import test from 'node:test';
import assert from 'node:assert/strict';
import {bundleFromProfile,lapValidity,paceChart,progressReport} from '../../v2/driver-support-model.js';

const lap=(number,ms,valid)=>[0,0,number,ms,0,0,0,valid];
const race=(bestLapMs,index=0)=>({id:'r'+index,bestLapMs});

test('valid laps are counted from the laps V3 publishes',()=>{
  assert.deepEqual(lapValidity([lap(1,107000,1),lap(2,108000,0),lap(3,107500,1)]),{laps:3,invalid:1});
  assert.equal(lapValidity([]),null);
  assert.equal(lapValidity(undefined),null);
  // ACC writes the maximum integer for a lap without a time.
  assert.deepEqual(lapValidity([lap(1,2147483647,1),lap(2,108000,1)]),{laps:1,invalid:0});
});

test('a race without laps stays unknown and does not become zero',()=>{
  const row=(id,laps)=>({race_id:id,finished_at:'2026-12-01T18:00:00Z',track_code:'monza',car_name:'Ford Mustang GT3',best_lap_ms:107000,laps});
  const {races}=bundleFromProfile({public_id:'drv_test',race_history:[row('a',[lap(1,107000,1),lap(2,109000,0)]),row('b')]},'2026-12-02T00:00:00Z');
  const byId=Object.fromEntries(races.map(item=>[item.id,item]));
  assert.deepEqual([byId.a.laps,byId.a.invalid],[2,1]);
  assert.deepEqual([byId.b.laps,byId.b.invalid],[null,null]);
  assert.equal(progressReport(races).races,2);
});

test('the pace scale has readable steps and keeps every point inside',()=>{
  const chart=paceChart([106265,106600,107100,108200].map(race),105500);
  assert.ok(chart.ticks.length>=3 && chart.ticks.length<=7);
  assert.ok(chart.low<105500 && chart.high>108200);
  assert.ok(chart.points.every(point=>point.top>=0 && point.top<=100 && !point.slow));
  assert.equal(chart.points.filter(point=>point.best).length,1);
  assert.ok(chart.target<chart.points[0].top,'A faster target is higher on the chart');
});

test('one very slow race does not flatten the rest of the chart',()=>{
  const chart=paceChart([106300,106400,106500,106600,106700,190000].map(race));
  assert.equal(chart.points.at(-1).slow,true);
  assert.equal(chart.points.at(-1).top,100);
  assert.ok(chart.high-chart.low<10000);
});

test('the chart handles no times, one race and an unreachable target',()=>{
  assert.equal(paceChart([race(null)]),null);
  assert.equal(paceChart([race(106000)]).points[0].left,50);
  assert.equal(paceChart([race(106000)],60000).target,null);
});
