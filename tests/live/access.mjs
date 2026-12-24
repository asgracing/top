// Can a page be used without a mouse and with a screen reader: headings, names of controls, order and visibility of the focus.
// Usage: node tests/live/access.mjs <release> [desktop|mobile]
import {loadRecording, visitor} from './answers.mjs';
import {allPages, inParallel} from './pages.mjs';
import {launch, openPage} from './site-browser.mjs';

const [release = 'dist', mode = 'desktop'] = process.argv.slice(2), {time, recording} = loadRecording(), browser = await launch(), found = new Map();
const pages = allPages.filter(path => !path.startsWith('/en/'));
await inParallel(pages, 8, async path => {
  const state = await openPage(browser, path, {release, recording, time, mobile: mode === 'mobile', fake: visitor(time), scroll: false});
  const problems = await state.page.evaluate(() => {
    const list = [], name = node => node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + (typeof node.className === 'string' && node.className ? '.' + node.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
    const seen = node => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0 && getComputedStyle(node).visibility !== 'hidden' && !node.closest('[aria-hidden=true],[inert]'); };
    const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(seen), first = headings.filter(node => node.tagName === 'H1');
    if (first.length !== 1) list.push('h1: ' + first.length);
    for (let i = 1, level = 1; i < headings.length; i++) { const now = +headings[i].tagName[1]; level = +headings[i - 1].tagName[1]; if (now > level + 1) list.push(`heading h${level} -> h${now} ` + name(headings[i].parentElement)); }
    if (document.querySelectorAll('main').length !== 1) list.push('main: ' + document.querySelectorAll('main').length);
    const label = node => (node.getAttribute('aria-label') || node.getAttribute('title') || (node.getAttribute('aria-labelledby') || '').split(' ').map(id => document.getElementById(id)?.textContent || '').join('')
      || [...node.labels || []].map(item => item.textContent).join('') || node.textContent || [...node.querySelectorAll('img[alt]')].map(item => item.alt).join('') || node.querySelector('svg title')?.textContent || '').trim();
    for (const node of document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[tabindex="0"]')) if (seen(node) && !label(node)) list.push('no name ' + name(node));
    for (const node of document.querySelectorAll('img:not([alt])')) list.push('no alt ' + name(node));
    // A hand under the pointer promises a click; such a place must be reachable with the keyboard.
    const reach = 'a[href],button,input,select,textarea,summary,label,[tabindex],[role=button]';
    for (const node of document.querySelectorAll('body *')) if (getComputedStyle(node).cursor === 'pointer' && seen(node) && !node.closest(reach) && !node.querySelector(reach) && getComputedStyle(node.parentElement).cursor !== 'pointer') list.push('mouse only ' + name(node));
    const ids = [...document.querySelectorAll('[id]')].map(node => node.id); for (const id of new Set(ids.filter((id, i) => ids.indexOf(id) !== i))) list.push('double id ' + id);
    return list;
  });
  // The first 40 steps of the Tab key: every stop must be visible and look different from its usual state.
  for (let step = 0; step < 40; step++) {
    await state.page.keyboard.press('Tab');
    const note = await state.page.evaluate(() => {
      let node = document.activeElement; while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
      if (!node || node === document.body || node.tagName === 'IFRAME') return '';
      const style = getComputedStyle(node), box = node.getBoundingClientRect(), name = node.tagName.toLowerCase() + (node.id ? '#' + node.id : '') + '.' + String(node.className).split(' ').slice(0, 2).join('.');
      if (!box.width || !box.height) return 'focus on a hidden ' + name;
      const line = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
      if (line) return '';
      // The frame of a search field belongs to its label.
      const look = () => [node, node.closest('label') || node].map(item => { const s = getComputedStyle(item); return [s.boxShadow, s.borderColor, s.backgroundColor, s.color, s.outline].join(); }).join(), now = look();
      node.blur(); const usual = look(); node.focus({focusVisible: true, preventScroll: true});
      return now === usual ? 'focus not visible ' + name : '';
    });
    if (note) problems.push(note);
  }
  for (const problem of new Set(problems)) found.set(problem, [...found.get(problem) || [], path]);
  await state.context.close();
});
await browser.close();
for (const [problem, list] of [...found].sort((a, b) => b[1].length - a[1].length)) console.log(`${String(list.length).padStart(3)}  ${problem}   ${list.slice(0, 3).join(' ')}`);
console.log(`${mode}: ${pages.length} pages, ${found.size} different problems`);
