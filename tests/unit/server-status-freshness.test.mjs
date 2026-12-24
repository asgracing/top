import test from "node:test";
import assert from "node:assert/strict";

import {
  SERVER_STATUS_MAX_AGE_MS,
  followServerStatus,
  serverDetailsAreOpen,
  isServerStatusStale,
  isInstanceStatusStale,
  parseServerStatusUpdatedAt
} from "../../src/features/server-status/freshness.js";

test("details refresh follows the server windows, excluding other windows", () => {
  const nodes = {}, doc = {getElementById:id=>nodes[id]};
  assert.equal(serverDetailsAreOpen(doc), false);
  nodes['v2-modal'] = {open:true,dataset:{kind:'server'}};
  assert.equal(serverDetailsAreOpen(doc), true);
  nodes['v2-modal'].dataset.kind = 'servers';
  assert.equal(serverDetailsAreOpen(doc), true);
  nodes['v2-modal'].dataset.kind = 'driver';
  assert.equal(serverDetailsAreOpen(doc), false);
  nodes['v2-modal'].dataset.kind = 'server';nodes['v2-modal'].open = false;
  assert.equal(serverDetailsAreOpen(doc), false);
});

test("open details stay within timing TTL, closed widgets poll slowly and hidden pages pause", () => {
  let tick, interval, visibility, detailsOpen = false, refreshes = 0;
  const documentRef = {
    hidden: false,
    addEventListener(event, callback) { assert.equal(event, 'visibilitychange'); visibility = callback; }
  };
  const windowRef = {
    setInterval(callback, ms) { tick = callback; interval = ms; return 42; }
  };
  followServerStatus({windowRef, documentRef, refresh:()=>refreshes++, isDetailsOpen:()=>detailsOpen});
  assert.equal(interval, 1000);
  for (let i=0;i<29;i++) tick();
  assert.equal(refreshes, 0);
  tick(); assert.equal(refreshes, 1);
  detailsOpen = true;
  for (let i=0;i<30;i++) tick();
  assert.equal(refreshes, 7);
  documentRef.hidden = true;
  for (let i=0;i<6;i++) tick();
  visibility(); assert.equal(refreshes, 7);
  documentRef.hidden = false;
  visibility(); assert.equal(refreshes, 8);
});

test("one fresh publisher cannot refresh another server's expired snapshot", () => {
  const now = Date.parse("2026-10-17T12:00:00Z");
  const row = {producer_epoch:"fixture",observed_at:"2026-10-17T11:55:00Z",bot_connected:true,roster_complete:true};
  assert.equal(isServerStatusStale({updated_at:new Date(now).toISOString()},now),false);
  assert.equal(isInstanceStatusStale(row,now),true);
  assert.equal(isInstanceStatusStale({...row,observed_at:"2026-10-17T11:59:00Z"},now),false);
  assert.equal(isInstanceStatusStale({...row,observed_at:"2026-10-17T11:59:00Z",bot_connected:false},now),true);
  assert.equal(isInstanceStatusStale({status:"stale",players_online:null},now),true);
  assert.equal(isInstanceStatusStale({status:"online",players_online:0},now),false);
});

test('independent hub metadata polls once per second without polling hidden pages',()=>{
  let tick,refreshes=0;const documentRef={hidden:false,addEventListener(){},documentElement:{dataset:{v2Page:'servers'}}};
  followServerStatus({windowRef:{setInterval(fn,ms){tick=fn;assert.equal(ms,1000);return 1;}},
    documentRef,refresh:()=>refreshes++,isDirect:()=>true});
  tick();tick();assert.equal(refreshes,2);documentRef.hidden=true;tick();assert.equal(refreshes,2);
});

test("treats status as stale only after ten minutes", () => {
  const updatedAt = Date.parse("2026-08-25T12:00:00Z");
  const status = { updated_at: "2026-08-25T12:00:00Z" };

  assert.equal(isServerStatusStale(status, updatedAt + SERVER_STATUS_MAX_AGE_MS), false);
  assert.equal(isServerStatusStale(status, updatedAt + SERVER_STATUS_MAX_AGE_MS + 1), true);
});

test("interprets publisher timestamps without an offset as Moscow time", () => {
  assert.equal(
    parseServerStatusUpdatedAt("2026-08-25T15:00:00"),
    Date.parse("2026-08-25T12:00:00Z")
  );
});

test("preserves explicit ISO timezones", () => {
  assert.equal(
    parseServerStatusUpdatedAt("2026-08-25T15:00:00+05:00"),
    Date.parse("2026-08-25T10:00:00Z")
  );
});

test("fails closed when the update timestamp is missing or invalid", () => {
  assert.equal(isServerStatusStale({}, Date.now()), true);
  assert.equal(isServerStatusStale({ updated_at: "not-a-date" }, Date.now()), true);
});

test('direct telemetry polls every second only on the servers pages or with an open server window',()=>{
  let tick,refreshes=0,open=false;const documentRef={hidden:false,addEventListener(){},documentElement:{dataset:{v2Page:'home'}}};
  followServerStatus({windowRef:{setInterval(fn){tick=fn;return 1;}},
    documentRef,refresh:()=>refreshes++,isDetailsOpen:()=>open,isDirect:()=>true});
  const run=seconds=>{refreshes=0;for(let i=0;i<seconds;i++)tick();return refreshes;};
  assert.equal(run(20),4);
  open=true;assert.equal(run(20),20);
  open=false;assert.equal(run(20),4);
  documentRef.documentElement.dataset.v2Page='servers';assert.equal(run(20),20);
});
