// A number decision waits for the answer from Main: real controller, all external requests are fixtures.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const candidate = path.resolve(process.env.ASG_DIST_OUTPUT_DIR || fileURLToPath(new URL('../../dist', import.meta.url)));
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'};
const server = http.createServer(async (request, response) => {
  try {
    let pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const filename = path.resolve(candidate, '.' + pathname);
    const relative = path.relative(candidate, filename);
    if (relative.startsWith('..') || path.isAbsolute(relative)) throw Error('outside candidate');
    const body = await fs.readFile(filename);
    response.writeHead(200, {'Content-Type':types[path.extname(filename)] || 'application/octet-stream'});
    response.end(body);
  } catch { response.writeHead(404); response.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
process.env.ASG_V2_PREVIEW = origin;
const {browser, fixture} = await import('../deployment/v2-browser-fixtures.mjs');
const operationId = '00000000-0000-4000-8000-000000000001';
try {
  await Promise.all([['applied','ok'],['rejected','race_number_taken']].map(async ([outcome,code]) => {
    const page = await browser.newPage({viewport:{width:1280,height:1000},reducedMotion:'reduce'});
    const errors = [];
    let writes = 0, reads = 0;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.hostname !== 'auth.asgracing.ru') return fixture(route, [], {signed:true,admin:true});
      const headers = {'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-headers':'X-CSRF-Token,X-Number-Operation,Content-Type,Accept','access-control-allow-methods':'GET,POST,OPTIONS'};
      if (request.method() === 'OPTIONS') return route.fulfill({status:204,headers});
      let payload;
      if (url.pathname === '/v1/me') payload = {authenticated:true,linked:true,driver:{public_id:'drv_admin',display_name:'Fixture Admin',profile_url:'/driver/?id=drv_admin'},steam:{},csrf_token:'fixture-csrf',permissions:{moderation_issue:true}};
      else if (url.pathname === '/v1/moderation/race-number-requests') payload = {requests:[{request_id:'fixture_a',public_id:'drv_a',display_name:'Pilot',requested_number:44,current_race_number:9,eligible:true}]};
      else if (url.pathname === '/v1/moderation/race-number-requests/fixture_a/approve') { writes++; payload = {number_operation:{operationId,status:'queued',code:'queued'}}; }
      // The first three reads are one built-in wait; the answer arrives only after it.
      else if (url.pathname === '/v1/race-number-operations/' + operationId) payload = ++reads < 5 ? {operationId,status:'queued',code:'queued'} : {operationId,status:outcome,code};
      else if (url.pathname === '/v1/moderation/mottos') payload = {pending:[],published:[]};
      else if (url.pathname === '/v1/me/notifications') payload = {items:[],unread:0};
      else return fixture(route, [], {signed:true,admin:true});
      return route.fulfill({status:200,headers,json:payload});
    });
    await page.goto(origin + '/moderation/');
    await page.locator('[data-mod-view="numbers"]').click();
    const row = page.locator('#race-number-review-list .moderation-number-request');
    await row.locator('.moderation-number-actions > button').first().click();
    // A session refresh while the dialog is open replaces the object, not the session.
    await page.evaluate(async () => {
      const bridge = await import('/v2/bridge.js?v=20261006v2k');
      let model;
      bridge.subscribe(value => { model = value; })();
      bridge.publish({...model,auth:{...model.auth}});
    });
    await page.locator('[data-control-confirm]').click();
    const message = page.locator('#race-number-review-message');
    await page.waitForFunction(() => document.getElementById('race-number-review-message').dataset.kind === 'info');
    assert.equal(await row.count(), 1, 'the row stays until Main answers');
    await page.waitForFunction(() => ['success','error'].includes(document.getElementById('race-number-review-message').dataset.kind));
    assert.equal(await message.getAttribute('data-kind'), outcome === 'applied' ? 'success' : 'error');
    assert.equal(await row.count(), outcome === 'applied' ? 0 : 1);
    assert.deepEqual([writes, reads], [1, 5]);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${outcome}: waited for Main and showed the outcome`);
  }));
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
