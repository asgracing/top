import test from 'node:test';
import assert from 'node:assert/strict';
import {byMinutes,eloMultiplier,eloText,eloDurationPanel} from '../../v2/elo-duration.js';

const race=(race_format,race_duration_minutes,extra={})=>({race_format,race_duration_minutes,...extra});

// The same table as SportRulesTests.EloMultiplierHasDiminishingReturnsFromItsDate in V3.
test('the coefficient equals the official V3 table',()=>{
  const table={15:1,20:1.1,30:1.25,60:1.5,90:1.65,120:1.75,180:1.9,240:2,360:2.15,480:2.25,720:2.4,1440:2.65};
  for(const [minutes,value] of Object.entries(table))assert.equal(byMinutes(Number(minutes)),value,minutes);
  assert.equal(byMinutes(1),1);
});
test('only standalone hourly and endurance races have it',()=>{
  assert.equal(eloMultiplier(race('hourly',60)),1.5);
  assert.equal(eloMultiplier(race('endurance',null,{session:{race_duration_minutes:120}})),1.75);
  assert.equal(eloMultiplier(race('hourly',60,{competition_mode:'championship'})),null);
  assert.equal(eloMultiplier(race('hourly',60,{event_type:'championship'})),null);
  assert.equal(eloMultiplier(race('hourly',null)),null);
  assert.equal(eloMultiplier(race('open',60)),null);
  assert.equal(eloMultiplier(null),null);
});
test('the panel marks the length of the next race',()=>{
  assert.equal(eloText(1.75),'×1,75');
  assert.equal(eloText(1.75,'en'),'×1.75');
  const marked=eloDurationPanel(race('endurance',120),'ru');
  assert.equal(marked.match(/is-next/g).length,1);
  assert.match(marked,/is-next"[^>]*><b>×1,75</);
  assert.doesNotMatch(eloDurationPanel(race('hourly',60,{competition_mode:'championship'}),'en'),/is-next/);
  assert.doesNotMatch(eloDurationPanel(null,'en'),/is-next|undefined|NaN/);
});
