// Opens the pages of asgracing.ru in Chrome in a repeatable way: files come from a built release or from the live site,
// data comes from a recording, the clock starts at the same moment. Nothing is ever written to the site.
import {existsSync, readFileSync, statSync} from 'node:fs';
import {extname, resolve, sep} from 'node:path';
import {chromium} from 'playwright';

export const site = 'https://asgracing.ru';
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2'};
// Counters, players and the antivirus of a developer's computer are not a part of the site.
const foreign = /kaspersky|mc\.yandex|twitch\.tv|donationalerts|google|gstatic|youtube|jtvnw/;

export const launch = () => chromium.launch({channel: 'chrome', headless: true});

// The file a release would give for this address, or null.
export function releaseFile(folder, pathname) {
  const root = resolve(folder);
  const file = resolve(root, '.' + decodeURIComponent(pathname.endsWith('/') ? pathname + 'index.html' : pathname));
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return null;
  return {body: readFileSync(file), contentType: mime[extname(file)] || 'application/octet-stream'};
}

// The time in "?t=" and similar parameters differs in every visit.
export const requestKey = request => request.method() + ' ' + request.url().replace(/([?&](?:t|ts|_|cb)=)\d{10,}/g, '$1*');

/**
 * release   folder of a built site; without it the files of the live site are used
 * recording Map of answers; new answers are added when "live" is true, otherwise a missing answer is an error of the test
 */
export async function openPage(browser, path, {release, recording = new Map(), live = false, mobile = false, time, storage, before} = {}) {
  const context = await browser.newContext({
    viewport: mobile ? {width: 390, height: 844} : {width: 1400, height: 1000},
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1, locale: 'ru-RU', timezoneId: 'Europe/Moscow', reducedMotion: 'reduce',
    serviceWorkers: 'block', ...(storage ? {storageState: storage} : {}),
  });
  const page = await context.newPage();
  const state = {page, context, errors: [], missing: [], requests: [], pending: 0};
  page.on('pageerror', error => state.errors.push(error.message.slice(0, 200)));
  page.on('console', message => {
    if (message.type() === 'error' && !/Failed to load resource|ERR_/.test(message.text())) state.errors.push('console: ' + message.text().slice(0, 200));
  });
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (foreign.test(url.hostname)) return route.abort();
    state.requests.push(requestKey(request));
    state.pending++;
    try {
      const local = release && url.origin === site && request.method() === 'GET' && releaseFile(release, url.pathname);
      if (local) return await route.fulfill(local);
      const key = requestKey(request), known = recording.get(key);
      if (known) return await route.fulfill(known);
      if (!live || !['GET', 'HEAD', 'OPTIONS'].includes(request.method())) {
        state.missing.push(key);
        return await route.fulfill({status: 404, contentType: 'application/json', body: '{}', headers: {'access-control-allow-origin': '*'}});
      }
      const response = await route.fetch({timeout: 20000});
      const headers = {...response.headers()};
      for (const name of ['content-encoding', 'content-length', 'transfer-encoding', 'set-cookie']) delete headers[name];
      const answer = {status: response.status(), headers, body: await response.body()};
      recording.set(key, answer);
      await route.fulfill(answer);
    } catch (error) {
      if (!/closed|disposed/.test(error.message)) state.missing.push(requestKey(request) + ' ' + error.message.slice(0, 80));
      await route.abort().catch(() => {});
    } finally {
      state.pending--;
    }
  });
  if (time) await page.clock.install({time});
  // The same "random" track pictures and orders in every visit.
  await page.addInitScript(() => { let seed = 7; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647; });
  if (before) await before(page, context);
  await page.goto(site + path, {waitUntil: 'load', timeout: 40000});
  await settle(state);
  return state;
}

// Ready: nothing is being loaded and the text has not changed for a second.
export async function settle(state, limit = 15000) {
  const until = Date.now() + limit;
  let last = null, same = 0;
  while (Date.now() < until && same < 4) {
    await new Promise(done => setTimeout(done, 250));
    const now = await state.page.evaluate(() => document.body.innerText.replace(/\d+/g, '')).catch(() => last);
    same = now === last && state.pending === 0 && !/Загрузка…|Loading…|Загружаем/.test(now) ? same + 1 : 0;
    last = now;
  }
}

// What a visitor sees: text, addresses of links, colours and places of every visible element.
export const describe = page => page.evaluate(() => {
  const rows = [];
  for (const element of document.body.querySelectorAll('*')) {
    if (['SCRIPT', 'STYLE', 'BR'].includes(element.tagName) || element.closest('svg') && element.tagName !== 'svg') continue;
    const box = element.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const style = getComputedStyle(element);
    if (style.visibility === 'hidden') continue;
    const text = [...element.childNodes].filter(node => node.nodeType === 3).map(node => node.data.trim()).filter(Boolean).join(' ');
    rows.push([element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + (typeof element.className === 'string' && element.className ? '.' + element.className.trim().split(/\s+/).slice(0, 2).join('.') : ''),
      text, element.getAttribute('href') || '', [box.x, box.y + scrollY, box.width, box.height].map(Math.round).join(' '),
      [style.color, style.backgroundColor, style.borderTopColor, style.fontSize, style.fontWeight].join('|'),
      style.backgroundImage.replace(/https:\/\/asgracing\.ru/g, '').slice(0, 160)]);
  }
  return rows;
});
