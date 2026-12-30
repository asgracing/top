import test from 'node:test';
import assert from 'node:assert/strict';
import {useFront,listOnce,pilotName} from '../../src/data/sport/state.js';
import {normalizeAuthPayload} from '../../src/features/auth/auth-model.js';

const id='drv_0123456789ab';

test('a name revision refreshes cached rows without a new sports revision',()=>{
  const show=(nameVersion,driver)=>useFront({version:42,nameVersion,now:{},people:{[id]:{driver}}});
  const row=()=>listOnce('board',()=>pilotName(id));
  show('6.2','Илья Воробьёв');
  assert.equal(row(),'Илья Воробьёв');
  show('8.2','New Test Driver');
  assert.equal(row(),'New Test Driver');
});

test('only an explicit Auth capability enables driver name actions',()=>{
  for(const value of [undefined,false,'true',1,true]){
    const state=normalizeAuthPayload({authenticated:true,driver_names_enabled:value});
    assert.equal(Boolean(state.driverNamesEnabled),value===true);
  }
});
