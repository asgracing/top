// Makes every page of the site from one template, v2-source/page.html.
// {{русский|English}} becomes the text of the page language, {{icon:flag}} a picture from src/ui/icons.js,
// <!-- name --> a part that depends on the page. Addresses in the template are Russian, English ones get /en/.
import {pageRegistry} from '../v2/page-registry.js';
import {pageHasSidebarWidgets} from '../v2/page-layout.js';
import {siteHref, screenPath} from '../v2/site-routing.js';
import {icon} from '../src/ui/icons.js';
import {addFaqToShell} from './faq-page.mjs';
import {createPageHead} from './page-head.mjs';
import {nodes, edit, setAttribute} from './seo/html-source.mjs';

const ownRoutes = new Set(pageRegistry.map(page => page.route));

export const translate = (html, language) => html
  .replace(/\{\{icon:([\w-]+)\}\}/g, (slot, name) => icon(name))
  .replace(/\{\{([^{}|]*)\|([^{}|]*)\}\}/g, (slot, ru, en) => language === 'ru' ? ru : en);

/** /races/ on an English page is /en/races/. Files, services and other sites keep their address. */
export function localLinks(html, language) {
  if (language === 'ru') return html;
  return html.replace(/(<a\b[^>]*\shref=")(\/[^"]*)"/g, (tag, start, address) => {
    const [, path, rest] = address.match(/^([^?#]*)(.*)$/);
    if (/^\/en\//.test(path) || !ownRoutes.has(screenPath(path))) return tag;
    return start + siteHref(path, language) + rest + '"';
  });
}

const languageSwitch = (page, language) => `<div id="v2-language" class="v2-language" aria-label="${language === 'ru' ? 'Язык' : 'Language'}">`
  + ['ru', 'en'].map(code => `<a href="${page.target[code]}" data-language="${code}"${code === language ? ' aria-current="page" class="active"' : ''}>${code.toUpperCase()}</a>`).join('')
  + '</div>';

/** Wide pages have no side columns: they stay closed and their pictures are not loaded. */
function hideColumns(html) {
  const all = nodes(html), changes = [];
  for (const node of all) {
    const classes = (node.attrs.class || '').split(/\s+/);
    let tag = html.slice(node.start, node.openEnd);
    if (classes.includes('dashboard')) {
      tag = setAttribute(tag, 'class', node.attrs.class + ' page-wide');
    } else if (node.name === 'aside' && classes.some(name => name === 'left-column' || name === 'right-column')) {
      tag = tag.replace('>', ' hidden inert aria-hidden="true">');
      for (const image of all.filter(item => item.name === 'img' && item.start > node.start && item.end < node.end)) {
        changes.push({start: image.start, end: image.openEnd, value: html.slice(image.start, image.openEnd).replace(/\bsrc=/, 'data-sidebar-src=')});
      }
    } else continue;
    changes.push({start: node.start, end: node.openEnd, value: tag});
  }
  return edit(html, changes);
}

export async function buildPages({read, emit, scripts, files}) {
  const template = await read('v2-source/page.html');
  const faq = JSON.parse(await read('v2-source/faq.json'));
  const about = {ru: await read('v2-source/about-server.ru.html'), en: await read('v2-source/about-server.en.html')};
  const pageHead = await createPageHead({read, scripts, files});

  for (const page of pageRegistry) for (const language of ['ru', 'en']) {
    const home = page.screen === 'home', wide = !pageHasSidebarWidgets(page.screen);
    const loading = language === 'ru'
      ? home ? 'Загружаем главную страницу…' : 'Готовимся к старту'
      : home ? 'Loading homepage…' : 'Getting ready to start';
    const [aboutLead, ...aboutMore] = about[language].trim().split('\n');
    let body = translate(template, language)
      .replace('<!-- loading -->', loading)
      .replace('<!-- language -->', languageSwitch(page, language))
      .replace('<!-- about-lead -->', aboutLead)
      .replace('<!-- about-more -->', aboutMore.join('\n'));
    body = addFaqToShell(body, language, page.screen, faq);
    if (wide) body = hideColumns(body);
    const missed = body.match(/\{\{.{0,60}|<!-- (?!faq-)[\w-]+ -->/);
    if (missed) throw Error(`Unfilled place in ${page.target[language]}: ${missed[0]}`);

    const marks = home ? '' : ` data-v2-page="${page.screen}" data-v2-sidebars="${wide ? 'hidden' : 'visible'}"`
      + (page.page === 'track-week' ? ' data-asg-track-week-view="1"' : '');
    await emit(page.target[language].slice(1) + 'index.html', localLinks(`<!doctype html>
<html lang="${language}" data-page="home" data-page-language="${language}" data-v2="home"${marks} data-site-layout="root" data-site-version="v2">
<head>
${await pageHead(page, language)}
</head>
<body data-v2="${home ? 'home' : 'page'}">
${body.replace(/<!-- faq-[\w-]+ -->/g, '')}</body>
</html>
`, language));
  }
}
