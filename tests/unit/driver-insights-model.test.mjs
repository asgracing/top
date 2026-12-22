import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanLaps,groupResults,matchesWeather,paceInsight,raceReview,sectorInsight,startInsight} from '../../v2/driver-insights-model.js';

const lap=(number,sectors,valid=1)=>[1,0,number,sectors.reduce((sum,value)=>sum+value,0),...sectors,valid];
const steady=(count,shift=0)=>Array.from({length:count},(_,index)=>lap(index+1,[30000+shift,40000+shift,35000+shift]));

test('clean laps leave out the start, invalid laps, stops and laps without a time',()=>{
  const laps=[lap(1,[30000,40000,35000]),lap(2,[30000,40000,35000]),lap(3,[30000,40000,35000],0),lap(4,[30000,40000,95000]),lap(5,[30100,40000,35000]),[1,0,6,2147483647,0,0,0,1]];
  assert.deepEqual(cleanLaps(laps).map(row=>row[2]),[2,5]);
  assert.deepEqual(cleanLaps(undefined),[]);
});

test('the ideal lap joins the best valid sectors and names the weakest one',()=>{
  const lapRows=steady(12);
  lapRows[3]=lap(4,[29800,40000,35000]);
  lapRows[5]=lap(6,[30000,39000,35000]);
  lapRows[7]=lap(8,[20000,40000,35000],0);
  const report=sectorInsight([{lapRows}]);
  assert.equal(report.ideal,29800+39000+35000);
  assert.equal(report.best,104000);
  assert.equal(report.weakest,1);
  assert.deepEqual(report.sectors.map(sector=>sector.loss),[200,1000,0]);
  assert.equal(sectorInsight([{lapRows:steady(5)}]),null);
});

test('pace by phase compares every third with the usual lap of the same race',()=>{
  const lapRows=Array.from({length:12},(_,index)=>lap(index+1,[30000,40000,35000+(index<4?300:index<8?0:-300)]));
  const report=paceInsight([{lapRows}]);
  assert.deepEqual(report.phases,[300,0,-300]);
  assert.equal(report.change,null);
  assert.equal(paceInsight([{lapRows:steady(3)}]),null);
});

test('results and starts keep unknown values unknown',()=>{
  const races=[{track:'monza',start:2,finish:1,bestLapMs:106000,laps:10,invalid:2,wet:0},{track:'monza',start:20,finish:5,bestLapMs:null,laps:null,invalid:null,wet:1},{track:'spa',start:null,finish:3,wet:null}];
  const [monza,spa]=groupResults(races,'track');
  assert.deepEqual([monza.key,monza.races,monza.wins,monza.podiums,monza.finish,monza.best,monza.validShare],['monza',2,1,1,3,106000,80]);
  assert.deepEqual([spa.best,spa.validShare],[null,null]);
  assert.deepEqual(groupResults(races,'weather').map(row=>row.key).sort(),['dry','unknown','wet']);
  assert.deepEqual(startInsight(races).map(zone=>zone.races),[1,0,1]);
  assert.equal(matchesWeather(races[2],'dry'),false);
  assert.equal(matchesWeather(races[2],'all'),true);
});

const car=(id,place,laps,delay)=>({pilot:id,driver:id,raw_pos:place,grid:place,laps,elapsed:laps.reduce((sum,row)=>sum+row[3],0)+delay});
test('the running order counts the delay of the grid',()=>{
  // B has the smaller lap sum but starts four seconds later and never passes A.
  const review=raceReview([car('A',1,steady(8),1000),car('B',2,steady(8,-100),5000),car('C',3,steady(8,200),6000)],'B');
  assert.equal(review.reliable,true);
  assert.deepEqual(new Set(review.laps.map(row=>row.place)),new Set([2]));
  assert.equal(review.pace.rank,1);
  assert.equal(review.led,0);
  assert.equal(review.laps[0].toLeader,3700);
});

test('a race whose laps disagree with the results shows no places',()=>{
  const review=raceReview([car('A',4,steady(8),1000),car('B',3,steady(8,200),2000),car('C',2,steady(8,400),3000),car('D',1,steady(8,600),4000)],'A');
  assert.equal(review.reliable,false);
  assert.equal(review.led,null);
  assert.ok(review.laps.every(row=>row.place===null));
  assert.deepEqual(review.rivals,[]);
});

test('a retired car and a missing pilot are handled',()=>{
  const rows=[car('A',1,steady(8),1000),car('B',2,steady(8,100),2000),car('C',3,steady(8,200),3000),car('D',4,steady(5),500)];
  const review=raceReview(rows,'D');
  assert.equal(review.behind,3);
  assert.equal(review.led,5);
  assert.equal(raceReview(rows,'nobody'),null);
});
