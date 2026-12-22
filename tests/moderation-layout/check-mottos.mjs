// PRO card mottos on the moderation page: real controller, all external requests are fixtures.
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
try {
  for (const language of ['ru','en']) for (const width of [390,1280]) {
    const page = await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});
    const errors = [], writes = [];
    let pending = [{public_id:'drv_a',display_name:'<b>Pilot</b>',motto:'Doubtful words',current:'Old motto',reasons:[{code:'profanity',match:'words'}]}];
    let published = [{public_id:'drv_b',display_name:'Clean pilot',motto:'Fast and fair'}];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.hostname !== 'auth.asgracing.ru') return fixture(route, [], {signed:true,admin:true});
      const headers = {'access-control-allow-origin':origin,'access-control-allow-credentials':'true','access-control-allow-headers':'X-CSRF-Token,Content-Type,Accept','access-control-allow-methods':'GET,POST,OPTIONS'};
      if (request.method() === 'OPTIONS') return route.fulfill({status:204,headers});
      let payload;
      const decision = url.pathname.match(/^\/v1\/moderation\/mottos\/([^/]+)\/(approve|reject|hide)$/);
      if (url.pathname === '/v1/me') payload = {authenticated:true,linked:true,driver:{public_id:'drv_admin',display_name:'Fixture Admin',profile_url:'/driver/?id=drv_admin'},steam:{},csrf_token:'fixture-csrf',permissions:{moderation_issue:true}};
      else if (url.pathname === '/v1/moderation/race-number-requests') payload = {requests:[]};
      else if (url.pathname === '/v1/moderation/mottos') payload = {pending,published};
      else if (decision) {
        assert.equal(request.method(), 'POST');
        assert.equal(request.headers()['x-csrf-token'], 'fixture-csrf');
        writes.push([decision[1],decision[2],request.postDataJSON().motto]);
        pending = pending.filter(item => item.public_id !== decision[1]);
        published = published.filter(item => item.public_id !== decision[1]);
        payload = {status:'ok'};
      } else if (url.pathname === '/v1/me/notifications') payload = {items:[],unread:0};
      else return fixture(route, [], {signed:true,admin:true});
      return route.fulfill({status:200,headers,json:payload});
    });
    await page.goto(origin + (language === 'en' ? '/en' : '') + '/moderation/');
    await page.locator('[data-mod-view="numbers"]').click();
    const panel = page.locator('section.moderation-number-review', {has:page.locator('details')}).last();
    const waiting = panel.locator('> div .moderation-number-request');
    await waiting.waitFor();
    const text = await waiting.innerText();
    assert.ok(text.includes('Doubtful words') && text.includes('Old motto') && text.includes('<b>Pilot</b>'), text);
    assert.ok(text.includes(language === 'en' ? 'profanity' : 'мат'), text);
    async function decide(button, accept) {
      await button.click();
      await page.locator(accept ? '[data-control-confirm]' : '[data-control-cancel]').click();
    }
    await decide(waiting.getByRole('button').first(), false);
    assert.deepEqual(writes, []);
    await decide(waiting.getByRole('button').first(), true);
    await waiting.waitFor({state:'detached'});
    await panel.locator('summary').click();
    await decide(panel.locator('details').getByRole('button').first(), true);
    await page.waitForFunction(() => !document.querySelector('details .moderation-number-request'));
    assert.deepEqual(writes, [['drv_a','approve','Doubtful words'],['drv_b','hide','Fast and fair']]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'no horizontal overflow');
    assert.deepEqual(errors, []);
    await page.close();
    console.log(`${language} ${width}px: motto reasons, cancellation, approval and hiding passed`);
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
