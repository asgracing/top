// Makes every page of the site from one template, v2-source/page.html. The middle column is filled here
// (home page, help, documents) or by v2/pages/ in the browser when the page needs data.
// {{русский|English}} becomes the text of the page language, {{icon:flag}} a picture from src/ui/icons.js,
// <!-- name --> a part that depends on the page. Addresses in the template are Russian, English ones get /en/.
import {pageRegistry} from '../v2/page-registry.js';
import {pageHasSidebarWidgets} from '../v2/page-layout.js';
import {ownScreens} from '../v2/pages/screens.js';
import {siteHref, screenPath} from '../v2/site-routing.js';
import {icon} from '../src/ui/icons.js';
import {faqDock, faqLink, faqPage, faqPromo, faqServerHint, faqWelcome} from './faq-page.mjs';
import {informationPages} from './information-pages.mjs';
import {createPageHead} from './page-head.mjs';
import {edit, escape, nodes, setAttribute} from './seo/html-source.mjs';
import {introduction} from './seo/pages.mjs';
import {emitSportTemplate, sportPage} from './seo/sport.mjs';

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

/** Puts the parts into the places <!-- name --> of a template. */
function fill(template, parts, name) {
  const html = template.replace(/<!-- ([\w-]+) -->/g, (place, key) => parts[key] ?? place);
  const missed = html.match(/\{\{.{0,60}|<!-- [\w-]+ -->/);
  if (missed) throw Error(`Unfilled place in ${name}: ${missed[0]}`);
  return html;
}
const afterFirst = (html, end, addition) => html.replace(end, () => end + addition);

export async function buildPages({read, emit, scripts, files, information, news}) {
  const [shell, home, homeLoader, stats] = await Promise.all(['page', 'home', 'home-loader', 'stats'].map(name => read(`v2-source/${name}.html`)));
  const faq = JSON.parse(await read('v2-source/faq.json'));
  const readyPages = new Set([...Object.keys(informationPages('ru', information)), 'faq/']);
  const pageHead = await createPageHead({read, scripts, files, readyPages, faq});

  for (const language of ['ru', 'en']) {
    const text = (ru, en) => language === 'ru' ? ru : en;
    const [aboutLead, ...aboutMore] = (await read(`v2-source/about-server.${language}.html`)).trim().split('\n');
    const homeContent = fill(translate(home, language),
      {stats: translate(stats, language), faq: faqPromo(language), 'about-lead': aboutLead, 'about-more': aboutMore.join('\n')}, 'home.html');
    const ready = {...informationPages(language, information), 'faq/': faqPage(language, faq)};
    for (const [route, context] of [['about/', faqPromo(language)], ['instructions/', faqServerHint(language)]]) {
      const introduction = ready[route].match(/<section class="panel site-intro[\s\S]*?<\/section>/)[0];
      ready[route] = afterFirst(ready[route], introduction, `<div data-faq-context>${context}</div>`);
    }
    const waiting = `<section class="panel page-panel"><p role="status">${text('Загрузка…', 'Loading…')}</p></section>`;

    /** keeps the height of the screen until the content comes, so the footer does not jump. */
    function content(page) {
      const {screen, route} = page;
      if (screen === 'home') return homeContent;
      if (readyPages.has(route)) return `<div id="page-view" data-ready-page>${ready[route]}</div>`;
      const intro = introduction(page, language, news);
      if (screen === 'servers') return `<div data-faq-context>${faqServerHint(language)}</div><div id="page-view">${intro}</div>`;
      if (['polls', 'poll'].includes(screen)) {
        // mountPollStats starts with the panel hidden until the choice of column arrives.
        const panel = translate(stats, language).replace('<section ', '<section hidden ');
        return `<div id="page-view">${panel}<div data-polls-content>${intro}</div></div>`;
      }
      return `<div id="page-view">${intro || (ownScreens[screen] ? '' : waiting)}</div>`;
    }

    const sport = pageRegistry.filter(page => ['race', 'club', 'team'].includes(page.screen)).map(sportPage);
    for (const page of [...pageRegistry, ...news, ...sport]) {
      const shellPage = page.sportType ? pageRegistry.find(item => item.route === page.route) : page;
      const {screen} = page, isHome = screen === 'home', wide = !pageHasSidebarWidgets(screen);
      const title = isHome ? text('Главная: прокручиваемый контент', 'Main content, scrollable') : shellPage.title[language];
      let body = fill(translate(shell, language), {
        loader: isHome ? translate(homeLoader, language) : '',
        language: languageSwitch(shellPage, language),
        'faq-nav': faqLink(screen),
        'faq-dock': wide ? '' : faqDock(language),
        welcome: isHome ? faqWelcome(language) : '',
        content: `<div class="center-column" tabindex="0" aria-label="${escape(title)}">${content(page)}</div>`,
      }, page.target[language]);
      if (wide) body = hideColumns(body);
      const marks = isHome ? '' : ` data-v2-page="${screen}" data-v2-sidebars="${wide ? 'hidden' : 'visible'}"`
        + (page.page === 'track-week' ? ' data-asg-track-week-view="1"' : '');
      const html = localLinks(`<!doctype html>
<html lang="${language}" data-page="home" data-page-language="${language}" data-v2="home"${marks} data-site-layout="root" data-site-version="v2">
<head>
${await pageHead(page, language)}
</head>
<body data-v2="${isHome ? 'home' : 'page'}">
${body}</body>
</html>
`, language);
      if (page.sportType) await emitSportTemplate(emit, html, page, language);
      else if (page.slug) await emit(`_search${page.target[language].split('?')[0]}${page.slug}.html`, html);
      else await emit(page.target[language].slice(1) + 'index.html', html);
    }
  }
}
