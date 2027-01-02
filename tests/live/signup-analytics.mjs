// Run on a built site: node tests/live/signup-analytics.mjs dist
// Real pages, local answers. Neither the sign-in link nor the checkout links leave the test.
import assert from 'node:assert/strict';
import {launch, openPage, settle} from './site-browser.mjs';
import {loadRecording, signedIn, json, visitor} from './answers.mjs';

const release = process.argv[2] || 'dist';
const {time, recording} = loadRecording();
const date = days => new Date(time.getTime() + days * 86400000).toISOString().slice(0, 10);
const event = {
  slug: 'first-lap', name: {ru: 'Первый круг', en: 'First lap'}, theme: 'winter',
  entry: {mode: 'entries', opens_at: date(-2) + 'T12:00', closes_at: date(3) + 'T20:00', places: 2, queue: true},
  race: {date: date(3), start_time_local: '20:00', track_code: 'spa', track_name: 'Spa',
    server: {password: 'fixture<&>'},
    session: {practice_duration_minutes: 60, qualifying_duration_minutes: 20, race_duration_minutes: 90}},
};

async function before(page) {
  await page.route('https://mc.yandex.ru/**', route => route.fulfill({contentType: 'application/javascript', body: '/* test counter */'}));
  await page.addInitScript(() => {
    localStorage.setItem('asgPrivacyConsent', JSON.stringify({version: '2026-04-30', analytics: true, savedAt: new Date().toISOString()}));
    document.addEventListener('click', e => { if (e.target.closest('a')) e.preventDefault(); }, true);
  });
}
const goals = page => page.evaluate(() => Array.from(window.ym?.a || [], args => Array.from(args))
  .filter(row => row[1] === 'reachGoal').map(row => [row[2], row[3].asg.category]));

async function signup(browser, result) {
  const guest = visitor(time), member = signedIn(time, [], recording);
  let authenticated = false, attempts = 0;
  const fake = request => {
    const path = new URL(request.url()).pathname;
    if (request.method() === 'OPTIONS') return json({});
    if (path === '/v1/me' && !authenticated) return json({authenticated: false});
    if (path === '/v1/events') return json({items: [event]});
    if (path !== '/v1/events/first-lap/entries') return (authenticated ? member : guest)(request);
    const entries = result === 'queue' ? [{name: 'One'}, {name: 'Two'}] : [];
    if (request.method() === 'PUT') {
      attempts++;
      return json({entries, places: 2, me: {pending: 'join'}});
    }
    if (attempts) {
      if (result === 'refused') return json({entries, places: 2, me: {refused: 'entry_full'}});
      entries.push({name: 'Test', me: true, queue: result === 'queue' ? 1 : null});
    }
    return json({entries, places: 2, me: {}});
  };
  const path = (result === 'queue' ? '/en' : '') + '/one-shot/event/?id=first-lap';
  const state = await openPage(browser, path, {time, recording, release, scroll: false, before, fake});
  const {page, context} = state;
  page.setDefaultTimeout(8000);
  await page.locator('[data-os="join"]').first().click();
  await page.locator('dialog[open] a[href*="/auth/steam/start"]').first().click();
  assert.deepEqual(await goals(page), [['asg_steam_click', 'login']]);
  authenticated = true;
  await page.reload();
  // The PUT only acknowledges delivery. Wait for the calendar to answer.
  const final = result === 'refused' ? '[data-part="hero"] .is-error' : '[data-os="leave"]';
  await page.locator(final).first().waitFor();
  assert.equal(attempts, 1);
  const expected = [['asg_steam_login', 'general']];
  if (result !== 'refused') expected.push(['asg_one_shot_signup', result]);
  assert.deepEqual(await goals(page), expected);
  // Check both renderers with synthetic text that also needs HTML escaping.
  if (result === 'place') {
    const masked = page.locator('[data-part="hero"] .os-password.ym-hide-content');
    const value = masked.locator('b');
    const toggle = masked.locator('[data-os="reveal"]');
    assert.equal(await value.innerText(), '••••••');
    // Capture the copy inside the test without touching the system clipboard.
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {value: {writeText: async text => { window.copied = text; }}});
    });
    await masked.locator('[data-os="copy"]').click();
    assert.equal(await page.evaluate(() => window.copied), event.race.server.password);
    assert.equal(await value.innerText(), '••••••');
    await toggle.click();
    assert.equal(await value.innerText(), event.race.server.password);
    await toggle.click();
    assert.equal(await value.innerText(), '••••••');
    await page.locator('[data-os="details"]').first().click();
    assert.equal(await page.locator('.event-connection .ym-hide-content').innerText(), event.race.server.password);
  } else {
    assert.equal(await page.locator('.os-password').count(), 0);
  }
  await page.reload();
  await settle(state);
  assert.deepEqual(await goals(page), []);
  assert.deepEqual(state.errors, []);
  await context.close();
}

const browser = await launch();
try {
  for (const result of ['place', 'queue', 'refused']) await signup(browser, result);
  for (const path of ['/support/', '/en/']) {
    const {page, context} = await openPage(browser, path, {time, recording, release, scroll: false, before, fake: visitor(time)});
    for (const level of ['50046', '50047']) {
      await page.locator(`a[href*="sponsr.ru/checkout/"][href*="lid=${level}"]`).first().evaluate(link => link.click());
    }
    assert.deepEqual(await goals(page), [['asg_sponsr_vip_click', 'vip'], ['asg_sponsr_pro_click', 'pro']]);
    await context.close();
  }
  console.log('Signup analytics: Steam return, place, queue, refusal, reload and both Sponsr checkouts passed.');
} finally { await browser.close(); }
