// How fast a built release appears on a phone: 5 Mbit/s, 100 ms to the server, a processor four times slower.
// Files and recorded data are handed to the browser as a line of that speed would do it: all requests share the line,
// scripts and styles go before pictures. So the numbers do not depend on the network of this computer.
// Usage: node tests/live/speed.mjs <release> [visits of each page] [page ...]     FILES=1 lists the files of a visit
import {gzipSync} from 'node:zlib';
import {loadRecording, visitor} from './answers.mjs';
import {launch, releaseFile, requestKey, site} from './site-browser.mjs';

const [release = 'dist', visits = '3', ...chosen] = process.argv.slice(2);
const pages = chosen.length ? chosen : ['/', '/hourly/', '/races/', '/servers/', '/privacy/', '/support/'];
const {time, recording} = loadRecording(), guest = visitor(time);
const bytesPerSecond = 5e6 / 8, roundTrip = 100, connection = 300;
const texts = /text|javascript|json|svg/, order = ['VeryHigh', 'High', 'Medium', 'Low', 'VeryLow'];

// The answer to a request and its size on the line.
const known = new Map();
function answer({method, url, postData}) {
  const key = method + ' ' + url;
  if (known.has(key)) return known.get(key);
  const request = {method: () => method, url: () => url, headers: () => ({}), postData: () => postData || null};
  const file = method === 'GET' && url.startsWith(site) && releaseFile(release, new URL(url).pathname);
  const {status = 200, headers = {}, contentType, body = ''} = guest(request) || file || recording.get(requestKey(request)) || {status: 404, contentType: 'application/json', body: '{}'};
  const type = contentType || headers['content-type'] || 'application/octet-stream', raw = Buffer.from(body);
  const ready = {status, type, body: raw.toString('base64'), size: (texts.test(type) ? gzipSync(raw, {level: 6}).length : raw.length) + 200};
  known.set(key, ready);
  return ready;
}

// One line shared by everything that is being loaded; the most important requests first.
function openLine() {
  const waiting = [];
  let last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    let bytes = (now - last) / 1000 * bytesPerSecond;
    last = now;
    while (bytes > 0) {
      const ready = waiting.filter(item => item.from <= now);
      if (!ready.length) break;
      const first = Math.min(...ready.map(item => item.priority)), group = ready.filter(item => item.priority === first);
      const share = Math.min(bytes / group.length, ...group.map(item => item.left));
      for (const item of group) if ((item.left -= share) < 1) { waiting.splice(waiting.indexOf(item), 1); item.done(); }
      bytes -= share * group.length;
    }
  }, 5);
  return {
    send: (size, priority, delay) => new Promise(done => waiting.push({left: size, priority: Math.max(0, order.indexOf(priority)), from: performance.now() + delay, done})),
    close: () => clearInterval(timer),
  };
}

// The pages must believe that it is the day of the recording.
function moveClock(start) {
  const Real = Date, shift = start - Real.now();
  window.Date = class extends Real {
    constructor(...parts) { if (parts.length) super(...parts); else super(Real.now() + shift); }
    static now() { return Real.now() + shift; }
  };
}

function watch() {
  const seen = window.__seen = {paint: 0, main: 0, what: '', shift: 0, busy: 0};
  const listen = (type, add) => new PerformanceObserver(list => list.getEntries().forEach(add)).observe({type, buffered: true});
  listen('paint', entry => { if (entry.name === 'first-contentful-paint') seen.paint = Math.round(entry.startTime); });
  listen('largest-contentful-paint', ({element, startTime, url}) => {
    seen.main = Math.round(startTime);
    seen.what = (element ? element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + '.' + String(element.className).split(' ')[0] : '?') + ' ' + (url || '').split('/').pop();
    (seen.steps ||= []).push(seen.main + ' ' + seen.what);
  });
  listen('layout-shift', entry => { if (!entry.hadRecentInput) seen.shift += entry.value; });
  listen('longtask', entry => { seen.busy += entry.duration - 50; });
}

async function visit(browser, path) {
  const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'ru-RU', timezoneId: 'Europe/Moscow', serviceWorkers: 'block'});
  const page = await context.newPage(), session = await context.newCDPSession(page), line = openLine(), files = [];
  let begin = 0;
  session.on('Fetch.requestPaused', async ({requestId, request}) => {
    begin ||= performance.now();
    const local = request.url.startsWith(site);
    if (!local) return session.send('Fetch.failRequest', {requestId, errorReason: 'BlockedByClient'}).catch(() => {});
    const {status, type, body, size} = answer(request), start = performance.now() - begin;
    await line.send(size, request.initialPriority, files.length ? roundTrip : roundTrip + connection);
    files.push({start: Math.round(start), end: Math.round(performance.now() - begin), size, priority: request.initialPriority, url: request.url.replace(site, '')});
    await session.send('Fetch.fulfillRequest', {requestId, responseCode: status, body, responseHeaders: [{name: 'content-type', value: type}, {name: 'cache-control', value: 'public, max-age=3600'}]}).catch(() => {});
  });
  await session.send('Fetch.enable', {patterns: [{urlPattern: '*'}]});
  await session.send('Emulation.setCPUThrottlingRate', {rate: 4});
  await page.addInitScript(moveClock, time.getTime());
  await page.addInitScript(watch);
  await page.goto(site + path, {waitUntil: 'load', timeout: 60000});
  await new Promise(done => setTimeout(done, 5000));
  const seen = await page.evaluate(() => ({...window.__seen, ready: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd)}));
  await context.close();
  line.close();
  return {...seen, files};
}

const middle = list => list.sort((a, b) => a - b)[list.length >> 1];
const total = files => `${files.length}/${Math.round(files.reduce((sum, file) => sum + file.size, 0) / 1024)}`;
const browser = await launch();
console.log('page            paint  main ready  busy  shift  files/KB before the main content, in all; the main content');
for (const path of pages) {
  const rows = [];
  for (let count = 0; count < +visits; count++) rows.push(await visit(browser, path));
  const take = name => middle(rows.map(row => row[name])), row = rows.find(item => item.main === take('main'));
  console.log(`${path.padEnd(14)} ${['paint', 'main', 'ready', 'busy'].map(name => String(Math.round(take(name))).padStart(6)).join('')}  ${take('shift').toFixed(3)}  ${total(row.files.filter(file => file.end <= row.main))}, ${total(row.files)}; ${row.what}`);
  if (process.env.FILES) {
    console.log('    ' + (row.steps || []).join(' | '));
    for (const file of row.files.sort((a, b) => a.start - b.start)) console.log(`    ${String(file.start).padStart(5)}-${String(file.end).padStart(5)} ${String(Math.round(file.size / 1024)).padStart(4)} KB ${file.priority.padEnd(8)} ${file.url.slice(0, 100)}`);
  }
}
await browser.close();
