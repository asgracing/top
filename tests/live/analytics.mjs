// The consent question and the visit counter (legal.js): what is counted after "yes", after "no",
// when the counter is blocked and on closed pages. No request reaches the real counter.
// Usage: node tests/live/analytics.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launch,site as base} from './site-browser.mjs';
const legal=await readFile(resolve(import.meta.dirname,'../../legal.js'),'utf8'),reports=[],browser=await launch();
const controls=`<button data-modal="announce1"><span>Guide</span></button><button data-tour-start>Tour</button><button data-modal="rules">Rules</button><button data-server="private-server-key">Server</button><button data-page-join="private-event-id">Join</button><button data-event-vote class="participation-active">Cancel</button><button data-page-join disabled>Disabled</button><button data-tab="safety">SR</button><a href="/driver/?id=drv_private">Profile</a><a href="https://discord.gg/private-invite">Discord</a><a href="https://donationalerts.com/r/asgracing">Donate</a><div class="track-guide-links"><a href="https://drive.google.com/file/d/private">Setup</a></div><input value="private@email.example">`;
const actions = `<a id="steam" href="https://auth.asgracing.ru/v1/auth/steam/start?return_path=private">Steam</a>
  <a id="vip" href="https://sponsr.ru/checkout/?project=asgracing&lid=50046&type=subscribe"><span>VIP</span></a>
  <a id="pro" href="https://sponsr.ru/checkout/?type=subscribe&lid=50047&project=asgracing">PRO</a>
  <a id="other" href="https://sponsr.ru/checkout/?project=other&lid=50047&type=subscribe">Other</a>`;
try {
 for(const language of ['ru','en'])for(const mode of ['allowed','denied','blocked','private']) {
  const context=await browser.newContext(),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({mode})=>{
   if(!localStorage.getItem('asgPrivacyConsent'))localStorage.setItem('asgPrivacyConsent',JSON.stringify({version:'2026-04-30',analytics:mode!=='denied',savedAt:new Date().toISOString()}));
   document.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()},true);
  },{mode});
  await page.route('**/*',r=>r.request().url().includes('mc.yandex.ru')?(mode==='blocked'?r.abort():r.fulfill({contentType:'application/javascript',body:'window.testAnalyticsCalls=window.ym.a; window.testTagLoaded=true;'})):r.fulfill({contentType:'text/html',body:`<!doctype html><html lang="${language}" data-page-language="${language}"><head><meta name="yandex-metrika-id" content="107697834"></head><body>${controls}</body></html>`}));
  // The map opens the real page with the same debug flag as the standalone diagnostic.
  if (mode === 'allowed' || mode === 'denied') {
   const target = base + (language === 'en' ? '/en' : '') + '/?_ym_debug=1';
   await page.goto(target);
   await page.addScriptTag({content: legal});
   assert.equal(await page.locator('#asg-metrika-diagnostic').count(), 1);
   await page.goto('https://metrika.yandex.ru/inpage/link_map');
   await page.setContent(`<iframe src="${target}"></iframe>`);
   const frame = page.frame({url: target});
   await frame.addScriptTag({content: legal});
   assert.equal(await frame.locator('#asg-metrika-diagnostic').count(), 0);
   assert.equal(await frame.locator('.asg-legal-banner.is-visible').count(), mode === 'denied' ? 1 : 0);
   const init = await frame.evaluate(() => window.ym?.a?.[0]?.[2]);
   if (mode === 'allowed') assert.deepEqual([init.webvisor, init.clickmap, init.trackLinks], [true, true, true]);
   else assert.equal(init, undefined);
  }
  await page.goto(base+(language==='en'?'/en':'')+(mode==='private'?'/account/settings/':'/'));
  await page.addScriptTag({content:legal});
  if(mode==='allowed'||mode==='private')await page.waitForFunction(()=>window.testTagLoaded);
  if(mode==='blocked')await page.waitForFunction(()=>document.querySelector('script[src*="mc.yandex.ru"]'));
  for(const selector of ['[data-modal="announce1"] span','[data-tour-start]','[data-modal="rules"]','[data-server]','[data-page-join]:not(:disabled)','[data-event-vote]','[data-tab]','a[href^="/driver"]','a[href*="discord"]','a[href*="donationalerts"]','.track-guide-links a'])await page.locator(selector).click();
  await page.evaluate(html => {
    document.body.insertAdjacentHTML('beforeend', html);
    window.ASGLegal.sessionReady(false);
    for (const selector of ['#steam', '#vip span', '#pro', '#other']) document.querySelector(selector).click();
    window.ASGLegal.sessionReady(true);
    window.ASGLegal.sessionReady(true);
    window.ASGLegal.oneShotEntry(false);
  }, actions);
  const calls=await page.evaluate(()=>Array.from(window.ym?.a||[],args=>Array.from(args)));
  const goals=calls.filter(a=>a[1]==='reachGoal');
  assert.equal(goals.length,mode==='allowed'?15:0,`${language}/${mode}`);
  if(mode==='allowed') {
   assert.equal(new Set(goals.map(a=>a[2])).size,15,'nested targets must not duplicate events');
   assert.deepEqual(goals.slice(-5).map(row => row[2]), ['asg_steam_click', 'asg_sponsr_vip_click',
    'asg_sponsr_pro_click', 'asg_steam_login', 'asg_one_shot_signup']);
   assert.equal(goals.at(-1)[3].asg.category,'place');
   assert.equal(goals.find(a=>a[2]==='asg_social_click')[3].asg.category,'discord');
   assert.equal(goals.find(a=>a[2]==='asg_race_interest_click')[3].asg.category,'general');
   assert.equal(goals[0][3].asg.language,language);
   assert.doesNotMatch(JSON.stringify(goals),/private|email|drv_|invite/);
   for (const section of ['support', 'faq', 'one-shot/event', 'polls/view']) {
    await page.goto(base + (language === 'en' ? '/en/' : '/') + section + '/');
    await page.addScriptTag({content:legal});
    await page.waitForFunction(() => window.testTagLoaded);
    assert.equal(await page.evaluate(() => window.ym.a[0][2].params.asg.section), section.split('/')[0]);
   }
   await page.evaluate(()=>window.ASGLegal.openSettings());
   await Promise.all([page.waitForEvent('domcontentloaded'),page.locator('.asg-legal-banner-btn-secondary').click()]);
   await page.addScriptTag({content:legal});
   await page.locator('[data-modal="rules"]').click();
   assert.equal(await page.evaluate(()=>window.ASGLegal.hasAnalyticsConsent()),false);
   assert.equal(await page.evaluate(()=>window.ym?.a?.filter(a=>a[1]==='reachGoal').length||0),0,'withdrawal stops events');
  }
  if(mode==='private') {
   const options=calls.find(a=>a[1]==='init')[2];
   assert.equal(options.webvisor,false);assert.equal(options.clickmap,false);assert.equal(options.trackLinks,false);
   for(const path of ['/site-admin/', '/reports/', '/moderation/polls/']) {
    await page.goto(base+(language==='en'?'/en':'')+path);
    await page.addScriptTag({content:legal});
    await page.waitForFunction(()=>window.testTagLoaded);
    const settings=await page.evaluate(()=>window.ym.a[0][2]);
    assert.deepEqual([settings.webvisor,settings.clickmap,settings.trackLinks],[false,false,false]);
   }
  }
  assert.deepEqual(errors,[]);reports.push({language,mode,goals:goals.length});await context.close();
 }
 console.log(`Site analytics: ${reports.length} RU/EN consent, failure, withdrawal and private-page scenarios passed.`);
} finally { await browser.close(); }
