import test from 'node:test';
import assert from 'node:assert/strict';
import {createPilotSearch} from '../../src/pages/account/pilot-search-model.js';
import {liveDirectoryPage} from '../../v2/live-stats.js';
import {loadOverlayApi} from '../../overlay/data.js';

const driver=i=>({public_id:'drv_'+i.toString(16).padStart(12,'0'),driver:'Pilot '+i,is_banned:false});
const json=(data,status=200)=>Response.json(data,{status});
function site(t){globalThis.location={origin:'https://asgracing.ru'};t.after(()=>delete globalThis.location);}
const page=(items,{revision=5,total=items.length,p=1,limit=100}={})=>({revision,generated_at:'2026-11-11T09:00:00Z',items,page:p,total_items:total,total_pages:Math.max(1,Math.ceil(total/limit))});

// The list of pilots is kept for 30 seconds. Every test moves the clock, so it always reads its own list.
let clock=Date.parse('2026-12-24T12:00:00Z');
function people(t,rows,banned=[]){
 site(t);clock+=3600_000;t.mock.timers.enable({apis:['Date'],now:clock});
 const calls=[];
 const state={calls,rows,request:async url=>{
  calls.push(url);
  if(url==='https://data.asgracing.ru/top-data/bans.json')return json({items:banned.map(public_id=>({public_id}))});
  assert.equal(url,'/v3/api/people');
  return json(Object.fromEntries(state.rows.map(({public_id,driver})=>[public_id,{driver}])));
 }};
 return state;
}

test('picker reads the V3 list once, shows more from it and keeps the excluded pilots out',async t=>{
 const state=people(t,Array.from({length:230},(_,i)=>driver(i))),search=createPilotSearch({request:state.request});
 assert.deepEqual(await search.search('p'),{items:[],more:false});assert.equal(state.calls.length,0);
 const excluded=driver(0).public_id,a=await search.search('pilot',{limit:50,excludedPublicIds:[excluded]});
 assert.equal(a.items.length,50);assert.ok(a.items.every(p=>p.publicId!==excluded));assert.equal(a.more,true);
 const all=await search.search('pilot',{limit:300});
 assert.equal(all.items.length,230);assert.equal(new Set(all.items.map(p=>p.publicId)).size,230);assert.equal(all.more,false);
 assert.equal(state.calls.filter(url=>url==='/v3/api/people').length,1);
});

test('picker starts again when the list was renewed between two pages',async t=>{
 const state=people(t,Array.from({length:130},(_,i)=>driver(i))),search=createPilotSearch({request:state.request});
 await search.search('Pilot',{limit:50});
 state.rows=Array.from({length:130},(_,i)=>driver(1000+i));t.mock.timers.tick(31_000);
 const next=await search.search('Pilot',{limit:120});
 assert.equal(next.items.length,120);assert.ok(next.items.every(p=>Number.parseInt(p.publicId.slice(4),16)>=1000));
});

test('an unavailable list is an error and is asked again next time',async t=>{
 const state=people(t,[driver(1)]);
 const search=createPilotSearch({request:async()=>json({},502),client:{requestJson(){assert.fail('old index requested');}}});
 await assert.rejects(search.search('Pilot'),/Public lookup unavailable/);
 assert.equal((await createPilotSearch({request:state.request}).search('Pilot')).items.length,1);
});

test('directory rejects private searches and incomplete lists, and marks banned pilots',async t=>{
 const state=people(t,[driver(1),driver(2)],[driver(2).public_id]);
 await assert.rejects(liveDirectoryPage('76561198000000000',{request:()=>assert.fail()}),{code:'invalid_query'});
 await assert.rejects(liveDirectoryPage('Pilot',{request:async url=>json(url.endsWith('bans.json')?{items:[]}:{})}),/Empty V3 index/);
 await assert.rejects(liveDirectoryPage('Pilot',{request:async url=>json(url.endsWith('bans.json')?{}:{[driver(1).public_id]:{driver:'Pilot'}})}),/Access data incomplete/);
 t.mock.timers.tick(31_000);
 const found=await liveDirectoryPage('Pilot',{request:state.request});
 assert.deepEqual(found.items.map(row=>row.is_banned),[false,true]);
});

test('a complete public ID finds exactly this pilot',async t=>{
 const state=people(t,[driver(1),driver(2)]),search=createPilotSearch({request:state.request});
 assert.deepEqual(await search.search(driver(1).public_id),{items:[{publicId:driver(1).public_id,displayName:'Pilot 1'}],more:false});
});

test('overlay reads top 100 and Monza record at a coherent revision',async()=>{
 const urls=[];let turn=0;
 const data=await loadOverlayApi({request:async url=>{const u=new URL(url);urls.push(u);const rank=u.pathname.endsWith('/rankings');turn++;return json(page([driver(1)],{revision:turn<=2?(rank?5:6):7}));}});
 assert.equal(urls.length,4);assert.equal(data.leaderboard.length,1);assert.equal(urls[0].searchParams.get('limit'),'100');assert.equal(urls[1].searchParams.get('track'),'monza');assert.equal(urls[1].searchParams.get('limit'),'1');
});

test('overlay rollback is explicit; network failure does not select an old snapshot',async()=>{
 assert.equal(await loadOverlayApi({request:async()=>json({error:'stats_legacy'},503)}),null);
 await assert.rejects(loadOverlayApi({request:async()=>json({},502)}),/Overlay statistics HTTP 502/);
});
