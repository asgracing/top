// Saves the answers of the data services for all pages, so that checks do not depend on the races of the day.
// The repository is public: names of pilots, donation texts, avatars and logos are replaced before writing.
// Usage: node tests/live/record.mjs <release folder>      writes tests/live/recording.json.gz
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {gzipSync} from 'node:zlib';
import {launch, openPage} from './site-browser.mjs';
import {allPages, inParallel} from './pages.mjs';

const [release = 'dist'] = process.argv.slice(2);
const time = new Date(), recording = new Map(), browser = await launch();
const visits = [...allPages.map(path => [path, false]), ...['/', '/hourly/', '/servers/', '/championships/', '/support/'].map(path => [path, true])];
await inParallel(visits, 10, async ([path, mobile]) => {
  const state = await openPage(browser, path, {release, recording, live: true, mobile, time});
  await state.context.close();
});
// Complete lists are asked for only after a search or a filter. A small part of them is enough here.
const page = await browser.newPage();
await page.goto('https://asgracing.ru/robots.txt');
const [races, people, experience, board, second, compact] = await page.evaluate(() => Promise.all(['/v3/api/races', '/v3/api/people', '/v3/live/experience', '/v3/api/board', '/v3/api/page/board/all/2', '/v3/api/front/compact'].map(async path => (await fetch(path)).json())));
await browser.close();
const recent = races.slice(0, 600), leaders = board.slice(0, 300);
const wanted = new Set([...leaders.map(row => row.pilot), ...recent.flatMap(race => [race.winner, race.fastest]), ...[...recording.values()].flatMap(answer => answer.body.toString('latin1').match(/drv_[a-f0-9]{12}/g) || [])]);
const part = all => Object.fromEntries(Object.entries(all).filter(([id]) => wanted.has(id)));
const whole = value => ({status: 200, headers: {'content-type': 'application/json'}, body: Buffer.from(JSON.stringify(value))});
// The long answer of the front page is needed only by the safety table and the list of drivers on a server.
recording.set('GET https://asgracing.ru/v3/api/front/compact', whole(compact));
recording.set('GET https://asgracing.ru/v3/api/races', whole(recent));
recording.set('GET https://asgracing.ru/v3/api/board', whole(leaders));
recording.set('GET https://asgracing.ru/v3/api/page/board/all/2', whole(second));
recording.set('GET https://asgracing.ru/v3/api/people', whole(part(people)));
recording.set('GET https://asgracing.ru/v3/live/experience', whole({...experience, now: part(experience.now)}));

const personFields = new Set(['person_driver', 'driver', 'best_lap_driver', 'winner_name', 'fastest_name', 'actor', 'username', 'driver_name', 'player_name']);
const texts = new Set(['message', 'reason', 'summary', 'description', 'description_ru', 'description_en']);
// Nicknames that are also names of cars or tracks: replacing them would change the data itself.
const ordinaryWords = new Set(['Aston Martin', 'Ferrari', 'Porsche', 'Bentley', 'Lexus', 'Monza', 'Spa', 'Imola']);
const names = new Map();
const isPilot = value => typeof value === 'string' && value.startsWith('drv_');

function walk(value, visit, key = '', owner = null, address = '') {
  if (Array.isArray(value)) return value.map(item => walk(item, visit, key, owner, address));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, walk(item, visit, name, value, address)]));
  return typeof value === 'string' ? visit(value, key, owner, address) : value;
}
// The shape of the name stays: a tag, a long name and letters of other alphabets break pages in their own ways.
function replacement(name) {
  const number = String(names.size + 1).padStart(4, '0');
  const tag = name.match(/\s*\[[^\]]{1,8}\]\s*$/)?.[0] || '';
  if (name.length > 24) return ('Pilot With A Very Long Name ' + number).slice(0, name.length - tag.length) + tag;
  return (/[\u0E00-\u0E7F]/.test(name) ? 'นักแข่ง ' : /[А-Яа-я]/.test(name) ? 'Пилот ' : 'Pilot ') + number + tag;
}
function collect(value, key, owner, address) {
  const person = personFields.has(key) || isPilot(key)
    || key === 'display_name' && (isPilot(owner.public_id) || isPilot(owner.driver_id) || isPilot(owner.driver_public_id))
    || ['name', 'current'].includes(key) && (/bans\.json|\/api\/names\//.test(address) || isPilot(owner.public_id));
  if (person && value.length > 1 && !ordinaryWords.has(value) && !isPilot(value) && !names.has(value)) names.set(value, replacement(value));
  return value;
}
const answers = {}, documents = [];
for (const [key, answer] of recording) {
  const type = answer.headers['content-type'] || '', address = key.split(' ')[1];
  if (/\/(mc\.yandex|cdn-cgi)\//.test(address)) continue;
  if (/^image\//.test(type)) answers[key] = {status: answer.status, picture: true};
  else if (/json/.test(type) && answer.body.length) documents.push([key, address, answer.status, JSON.parse(answer.body.toString('utf8'))]);
  else answers[key] = {status: answer.status, type, text: answer.body.toString('utf8')};
}
for (const [, address, , document] of documents) walk(document, collect, '', {}, address);
const known = [...names.keys()].filter(name => name.length > 5).sort((a, b) => b.length - a.length);
const clean = (value, key, owner, address) => {
  if (['code', 'person_code'].includes(key)) return value;
  if (names.has(value)) return names.get(value);
  if (/donations-api/.test(address) && ['message', 'title'].includes(key)) return 'Спасибо за сервер!';
  if (!texts.has(key)) return value;
  return known.filter(name => name.includes(' ')).reduce((text, name) => text.includes(name) ? text.replaceAll(name, names.get(name)) : text, value);
};
for (const [key, address, status, document] of documents) answers[key] = {status, json: walk(document, clean, '', {}, address)};
const text = JSON.stringify({time: time.toISOString(), answers});
// A one-word nickname may also be an ordinary word ("Racing"), so only first and last names are searched inside texts.
const left = known.filter(name => text.includes(name.includes(' ') ? JSON.stringify(name).slice(1, -1) : JSON.stringify(name)));
if (/7656119\d{10}/.test(text) || left.length) throw Error(`Personal data is left in the recording: ${left.join(' | ')}`);
writeFileSync(resolve(import.meta.dirname, 'recording.json.gz'), gzipSync(text, {level: 9}));
console.log(`Answers ${Object.keys(answers).length}, names replaced ${names.size}, ${text.length} bytes of text`);
