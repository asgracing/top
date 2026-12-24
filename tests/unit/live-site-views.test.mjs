import assert from 'node:assert/strict';
import test from 'node:test';
import {liveSiteView,liveBestlapTracks} from '../../v2/live-stats.js';
import {createCarLapsLoader} from '../../v2/pages/cars-laps-model.js';

const cars={schema_version:1,generated_at:'2026-11-11T12:00:00+00:00',items:[{car_model_id:32,car_name:'Ferrari 296 GT3',races:5}]};
const period={summary:{races:1},awards:{},lists:Object.fromEntries(['active','movers','clean','stable','fastest','cars'].map(key=>[key,[]]))};
const fun={schema_version:1,generated_at:cars.generated_at,week:period,month:period};
const response=(payload,status=200)=>Response.json(payload,{status});
function site(t){globalThis.location={origin:'https://asgracing.ru'};t.after(()=>delete globalThis.location);}

let revision=100;
// The module keeps the last answer of the page, so every test starts with its own revision.
const stats=change=>({revision:++revision,cars,fun,tracks:[{track_code:'spa'}],
  laps:{spa:[{car_model_id:32,best_lap_track:'spa',best_lap_ms:120000}]},...change});

test('cars and period statistics come from one V3 answer and keep its revision',async t=>{
  site(t);const urls=[],data=stats();
  const request=async raw=>{urls.push(new URL(raw).pathname);return response(data);};
  const first=await liveSiteView('cars',{request});
  assert.deepEqual(first.payload,cars);assert.equal(first.revision,data.revision);
  const second=await liveSiteView('fun',{request,revision:first.revision});
  assert.deepEqual(second.payload,fun);
  assert.deepEqual(await liveBestlapTracks({request,revision:first.revision}),[{track_code:'spa'}]);
  assert.deepEqual(urls,['/v3/api/vehicle-stats'],'one revision is read once');
});

test('an unavailable or incomplete V3 answer is an error, old files are never used instead',async t=>{
  site(t);
  await assert.rejects(liveSiteView('fun',{request:async()=>response({error:'stats_legacy'},503)}),/Sport V3 unavailable/);
  await assert.rejects(liveSiteView('fun',{request:async()=>response({revision:1,cars,fun})}),/Invalid Sport V3 statistics/);
  await assert.rejects(liveSiteView('fun',{request:async()=>response(stats({fun:{...fun,month:null}}))}),/period/);
  await assert.rejects(liveSiteView('cars',{request:async()=>response(stats({cars:{...cars,items:[cars.items[0],cars.items[0]]}}))}),/catalog/);
  await assert.rejects(liveBestlapTracks({request:async()=>response(stats({tracks:[{track_code:'spa'},{track_code:'spa'}]}))}),/track catalog/);
});

test('car records keep the revision of the car catalog and are read again after a refresh',async t=>{
  site(t);let calls=0,data=stats(),current=data.revision;
  const loader=createCarLapsLoader({getRevision:()=>current,request:async()=>{calls++;return response(data);}});
  assert.equal((await loader.load('spa')).get(32).best_lap_ms,120000);
  await loader.load('spa');assert.equal(calls,1);
  data=stats({laps:{spa:[{car_model_id:32,best_lap_track:'spa',best_lap_ms:119000}]}});current=data.revision;
  assert.equal((await loader.load('spa')).get(32).best_lap_ms,119000);assert.equal(calls,2);
  const stale=createCarLapsLoader({getRevision:()=>current+1,request:async()=>response(data)});
  await assert.rejects(stale.load('spa'),{status:409});
});
