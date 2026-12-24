// The parts of <head> that differ from page to page: early requests, preloads, the sport styles, "Track of the week", judging.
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
  const front = await inline('src/early/front.js');
  const early = {
    home: front,
    archive: front,
    driver: await inline('src/early/profile.js'),
    hourly: await inline('src/early/dock-wait.js')
      + '<style>html[data-dock-wait] :is(.left-column,.right-column){visibility:hidden!important}</style>',
  };
  const sportStyle = `<link rel="stylesheet" href="${await files.style('/src/styles/sport.css')}">`;
  const trackWeek = `<link rel="stylesheet" href="${await files.style('/src/track-week/track-week.css')}">` + module(scripts['track-week']);

  // Preloads name the files a page asks for in any case, so the browser starts them at once and not one after another.
  const screens = [scripts.runtime, scripts.controller];
  const direct = [scripts.bridge, scripts.driverCard, scripts.home, ...screens];
  const first = {
    'home': preload([scripts.bridge, scripts.home, scripts.homeVersion, scripts.pageData, scripts.runtime]),
    'driver': preload(direct),
    'archive': preload(direct),
    'support': preload([...direct, scripts.support]),
    'hourly': preload(screens),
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
      .replace('<head>', '<head>' + charset + (early[page] || '') + (first[page] || ''))
      .replace('</head>', sportStyle + (last[page] || '') + '</head>');
  };
}
