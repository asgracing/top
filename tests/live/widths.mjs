// Opens the Russian pages once and narrows the window step by step: nothing may stick out to the side.
// With an earlier build it also names the widths at which the place or size of something has changed.
// Usage: node tests/live/widths.mjs <build> [earlier build] [/page/,/page/]
import {launch, openPage, describe, freeze} from './site-browser.mjs';
import {loadRecording, visitor} from './answers.mjs';
import {allPages, inParallel} from './pages.mjs';

const [release, second = '', third] = process.argv.slice(2);
const earlier = second.startsWith('/') ? '' : second, only = second.startsWith('/') ? second : third;
const pages = only ? only.split(',') : allPages.filter(path => !path.startsWith('/en/'));
const widths = [1920, 1680, 1600, 1536, 1440, 1366, 1280, 1200, 1100, 1024, 900, 820, 768, 700, 640, 500, 430, 412, 390, 375, 360];
const {recording, time} = loadRecording();
const browser = await launch();
const changed = new Map(), wide = [];

// What sticks out of the window, together with the elements that cause it.
const sticking = page => page.evaluate(() => {
  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth <= width + 1) return null;
  const guilty = [...document.body.querySelectorAll('*')].filter(element => element.getBoundingClientRect().right > width + 1).slice(-2);
  return `${document.documentElement.scrollWidth - width}px ` + guilty.map(element => element.tagName.toLowerCase() + '.' + element.className).join(' ').slice(0, 120);
});

async function visit(path, build) {
  const state = await openPage(browser, path, {recording, release: build, time, fake: visitor(time)});
  await freeze(state, time);
  const result = [];
  for (const width of widths) {
    await state.page.setViewportSize({width, height: 1000});
    await new Promise(done => setTimeout(done, 150));
    const places = (await describe(state.page)).map(row => row[3]).join('|');
    result.push({width, places, out: await sticking(state.page)});
  }
  await state.context.close();
  return result;
}

await inParallel(pages, 8, async path => {
  const [now, old] = await Promise.all([visit(path, release), earlier && visit(path, earlier)]);
  now.forEach((step, index) => {
    if (step.out && !old?.[index].out) wide.push(`${path} at ${step.width}: ${step.out}`);
    if (old && step.places !== old[index].places) changed.set(step.width, [...changed.get(step.width) || [], path]);
  });
});
await browser.close();
for (const width of widths) if (changed.has(width)) console.log(`${width}: ${changed.get(width).length} pages changed — ${changed.get(width).join(' ')}`.slice(0, 400));
wide.sort().forEach(line => console.log('sticks out:', line));
console.log(`widths: ${pages.length} pages at ${widths.length} widths, ${wide.length} stick out`);
process.exitCode = wide.length ? 1 : 0;
