// Everything inside <head>: early requests, search data, styles and scripts of the page.
// Styles and scripts get the addresses with a content hash from static-files.mjs and build-scripts.mjs.
import {transform} from 'esbuild';
import {pageHasSidebarWidgets} from '../v2/page-layout.js';
import {ownScreens, screenParts} from '../v2/pages/screens.js';
import {escape} from './seo/html-source.mjs';
import {origin, structuredData} from './seo/pages.mjs';

const preload = addresses => addresses.map(address => `<link rel="modulepreload" href="${address}">`);
const module = address => `<script type="module" src="${address}"></script>`;

// Styles in the order of their priority: every next one may override the previous.
const common = ['/v2/styles/base.css', '/v2/styles/design.css', '/v2/home.css'];
const styles = {
  screen: '/v2/pages/views/pages.css',
  content: '/v2/pages/views/site-pages.css',
  compact: '/v2/pages/views/r24-pages.css',
  forms: ['/v2/pages/views/control-pages.css', '/v2/pages/account.css', '/v2/pages/control.css'],
  faq: '/src/pages/faq/faq.css',
};
const contentScreens = new Set(['archive', 'race', 'championships', 'championship', 'catalog', 'club', 'team', 'cars', 'fun',
  'bans', 'seasons', 'news', 'article', 'community', 'about', 'instructions', 'guide', 'documents', 'document', 'notfound']);
// These lie over all other styles of their page, so they come last.
const supportStyles = ['/styles/components/project-support.css', '/v2/membership/support.css', '/v2/membership/native-pass.css', '/v2/membership/badges.css'];
const withJudges = new Set(['moderation', 'reports', 'polls-admin']);
const formScreens = new Set(['account', 'settings', 'moderation', 'ops']);
const extraStyles = {
  account: ['/styles/components/project-support.css'],
  driver: ['/styles/components/project-support.css', '/v2/pages/profile-appearance.css', '/v2/pages/profile-badges-podium.css', '/v2/pages/profile-parts.css'],
  'site-admin': ['/v2/pages/site-appearance-admin.css'],
  'one-shot': ['/v2/pages/one-shot.css'], 'one-shot-event': ['/v2/pages/one-shot.css'],
  polls: ['/v2/pages/polls.css'], poll: ['/v2/pages/polls.css'], 'polls-admin': ['/v2/pages/polls.css'],
};

const inlineRules = {
  home: 'body[data-v2="home"] .faq-promo{background-image:none}',
  moderation: 'body:has(#moderation-workspace:not([hidden])) .control-navigation:has(+.sr-workspace){display:flex!important}'
    + 'body .control-navigation:has(+.sr-workspace) a[href*="/portal-ops/"]{display:none!important}',
  support: '@media(max-width:600px){#support-content .race-showcase article,#support-content .closing::before'
    + '{background-image:url("/v2/membership/mustang-panorama-mobile.webp")!important}}',
};

function searchData(page, language, faq) {
  const address = origin + page.target[language], other = language === 'ru' ? 'en' : 'ru';
  const title = escape(page.fullTitle?.[language] || page.title[language] + ' · ASG Racing');
  const description = escape(page.description[language]);
  const locale = {ru: 'ru_RU', en: 'en_GB'};
  return `<title>${title}</title>
<meta name="description" content="${description}">
<meta name="robots" content="${page.indexable ? 'index,follow' : 'noindex,follow'}">
<link rel="canonical" href="${address}">
<link rel="alternate" hreflang="ru-RU" href="${origin + page.target.ru}">
<link rel="alternate" hreflang="en" href="${origin + page.target.en}">
<link rel="alternate" hreflang="x-default" href="${origin + page.target.ru}">
<meta property="og:type" content="${page.published ? 'article' : 'website'}">
<meta property="og:site_name" content="ASG Racing">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${address}">
<meta property="og:locale" content="${locale[language]}">
<meta property="og:locale:alternate" content="${locale[other]}">
<meta property="og:image" content="${origin}/social/og.jpg">
<meta property="og:image:alt" content="ASG Racing">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${origin}/social/og.jpg">
<meta name="twitter:image:alt" content="ASG Racing">
<script type="application/ld+json">${structuredData(page, language, faq)}</script>`;
}

/** readyPages: addresses of the pages with a ready text, they need no script of their own. */
export async function createPageHead({read, scripts, files, readyPages, faq}) {
  const inline = async path => '<script>' + (await transform(await read(path), {minify: true, charset: 'utf8'})).code.trim() + '</script>';
  const link = async address => `<link rel="stylesheet" href="${await files.style(address)}">`;
  const front = await inline('src/early/front.js');
  // Requests that a page needs in any case start before its scripts arrive.
  const early = {
    home: [front, await inline('src/early/next-race.js')],
    archive: [front],
    driver: [await inline('src/early/profile.js')],
    hourly: [await inline('src/early/dock-wait.js'),
      '<style>html[data-dock-wait] :is(.left-column,.right-column){visibility:hidden!important}</style>'],
  };
  // Hides the first screen of the home page until it is known which layout is switched on.
  const initial = new Set(scripts.start('v2/home.js'));
  const panel = scripts.start('v2/membership/home.js').filter(address => !initial.has(address));
  const homeStartup = [
    `<style data-home-startup>${await read('v2/home-startup.css')}</style>`,
    `<script data-home-startup data-panel="${panel.join(' ')}">${await files.replaceStyles(await read('v2/home-startup.js'), 'v2/home-startup.js')}</script>`,
  ];
  // The browser starts these files at once and not one after another.
  function preloads({screen, route}) {
    if (screen === 'home') return preload(scripts.start('v2/home.js'));
    if (screen === 'support') return preload(scripts.start('v2/page.js', 'v2/pages/project-support.js'));
    if (ownScreens[screen] || readyPages.has(route)) return preload(scripts.start('v2/page.js'));
    const part = screenParts[screen];
    return preload(scripts.start('v2/page.js', 'v2/pages/controller.js', ...part ? [`v2/pages/views/${part}.js`] : []));
  }
  const trackWeek = [await link('/src/track-week/track-week.css'), module(scripts.address('src/track-week/main.js'))];

  return async function pageHead(page, language) {
    const {screen} = page, name = page.page || screen, home = screen === 'home';
    const sidebars = pageHasSidebarWidgets(screen);
    const sheets = [...common];
    if (home || screen === 'polls' || screen === 'poll') {
      sheets[sheets.indexOf('/v2/home.css')] = '/v2/styles/activity-home.css';
    }
    if (!home) {
      sheets.push(styles.screen);
      if (contentScreens.has(screen)) sheets.push(styles.content);
      sheets.push(styles.compact);
      if (formScreens.has(screen)) sheets.push(...styles.forms);
      sheets.push(...extraStyles[screen] || []);
    }
    if (sidebars || screen === 'servers') sheets.push(styles.faq);
    sheets.push('/src/styles/sport.css');
    if (home) sheets.push('/v2/styles/home-mobile.css');
    if (withJudges.has(screen)) sheets.push('/v2/pages/moderation/moderation-live.css');
    if (screen === 'support') sheets.push(...supportStyles);

    return [
      '<meta charset="UTF-8">',
      ...home ? homeStartup : [],
      ...early[screen] || [],
      ...preloads(page),
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
      searchData(page, language, faq),
      '<meta name="author" content="ASG Racing">',
      '<meta name="theme-color" content="#0b0f14">',
      '<meta name="yandex-verification" content="c76adf2164af15e6">',
      '<meta name="yandex-verification" content="ed1a25ba6a5d0c7a">',
      '<meta name="google-site-verification" content="Q9-gOMKl6WbBLelP-Vl__xxrrF2Qyrm47kdie0mGxz8">',
      '<meta name="yandex-metrika-id" content="107697834">',
      `<meta name="legal-base-path" content="${language === 'ru' ? '/' : '/en/'}">`,
      ...screen === 'community' ? ['<meta name="community-likes-api" content="https://community-likes.asgracing.workers.dev">'] : [],
      ...name === 'track-week' ? ['<meta name="asg-track-week-subpage" content="1">'] : [],
      '<link rel="icon" href="/favicon.ico" sizes="any">',
      '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
      '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
      '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
      ...await Promise.all(sheets.map(link)),
      `<script src="${scripts.legal}" defer></script>`,
      module(scripts.address('src/features/site-appearance/site-appearance.js')),
      module(scripts.address(home ? 'v2/home.js' : 'v2/page.js')),
      ...sidebars ? [module(scripts.address('src/pages/faq/faq.js'))] : [],
      ...withJudges.has(screen) ? [module(scripts.address('v2/pages/moderation/moderation-live.js'))] : [],
      ...home || screen === 'servers' ? trackWeek : [],
      ...['moderation', 'reports'].includes(screen) ? [module(scripts.address('src/judging/judging.js'))] : [],
      ...inlineRules[name] ? [`<style>${inlineRules[name]}</style>`] : [],
    ].join('\n');
  };
}
