// The parts of <head> that differ from page to page: early requests, sport.js, preloads, "Track of the week", judging.
// The addresses come from build-scripts.mjs and static-files.mjs.
import {transform} from 'esbuild';

const charset = '<meta charset="UTF-8" />';
const preload = addresses => addresses.map(address => `<link rel="modulepreload" href="${address}">`).join('');
const module = address => `<script type="module" src="${address}"></script>`;
const moderationMenu = '<style>body:has(#moderation-workspace:not([hidden])) .control-navigation:has(+.sr-workspace){display:flex!important}'
  + 'body .control-navigation:has(+.sr-workspace) a[href*="/portal-ops/"]{display:none!important}</style>';
const lightFaqPromo = '<style>body[data-v2="home"] .faq-promo{background-image:none}</style>';
const phoneSupportPhoto = '<style>@media(max-width:540px){#support-content .race-showcase article,#support-content .closing::before'
  + '{background-image:url("/v2/membership/mustang-panorama-mobile.webp")!important}}</style>';

export async function createPageHead({read, scripts, files}) {
  const inline = async path => '<script>' + (await transform(await read(path), {minify: true, charset: 'utf8'})).code.trim() + '</script>';
  const early = {
    driver: await inline('src/v3/first-profile.js'),
    hourly: await inline('src/v3/dock-wait.js')
      + '<style>html[data-dock-wait] :is(.left-column,.right-column){visibility:hidden!important}</style>',
  };
  const sportStyle = `<link rel="stylesheet" href="${await files.style('/src/v3/styles/sport.css')}">`;
  const sport = attributes => `<script ${attributes}src="${scripts.sport}"></script>${sportStyle}`;
  const trackWeek = `<link rel="stylesheet" href="${await files.style('/src/track-week/track-week.css')}">` + module(scripts['track-week']);

  // Preloads name the files a page asks for in any case, so the browser starts them at once and not one after another.
  const screens = [scripts.runtime, scripts.controller];
  const direct = [scripts.bridge, scripts.driverCard, scripts.home, ...screens];
  const first = {
    'home': preload([scripts.bridge, scripts.home, scripts.homeVersion, scripts.pageData]) + sport('defer ') + preload([scripts.runtime]),
    'driver': preload(direct) + sport('defer '),
    'archive': preload(direct) + sport('data-start-front defer '),
    'support': preload([...direct, scripts.support]) + sport('defer '),
    'hourly': sport('defer ') + preload(screens),
    'polls-admin': sport('defer '),
    'track-week': sport('defer '),
  };
  const last = {
    'home': trackWeek + lightFaqPromo,
    'servers': trackWeek,
    'track-week': trackWeek + '<meta name="asg-track-week-subpage" content="1">',
    'moderation': moderationMenu + module(scripts.judging),
    'reports': module(scripts.judging),
    'support': phoneSupportPhoto,
  };

  return function addPageHead(html, page) {
    if (html.split(charset).length !== 2) throw Error('Expected one charset tag: ' + page);
    // The encoding must be named in the first 1024 bytes, so it goes before everything else.
    return html.replace(charset, '')
      .replace('<head>', '<head>' + charset + (early[page] || '') + (first[page] || sport('')))
      .replace('</head>', (last[page] || '') + '</head>');
  };
}
