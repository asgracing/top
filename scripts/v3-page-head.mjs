// The part of <head> that belongs to the V3 data layer: early requests, sport.js, preloads, "Track of the week", judging.
// build-root-layout.mjs calls it for every page of the published site.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {transform} from 'esbuild';

const root = resolve(import.meta.dirname, '..');
const small = async path => (await transform(await readFile(resolve(root, path), 'utf8'), {minify: true, charset: 'utf8'})).code.trim();
const earlyScripts = {
  driver: '<script>' + await small('src/v3/first-profile.js') + '</script>',
  hourly: '<script>' + await small('src/v3/dock-wait.js') + '</script>'
    + '<style>html[data-dock-wait] :is(.left-column,.right-column){visibility:hidden!important}</style>',
};
const {loaderPath, pageFeatureFiles} = await featureFiles();

const preload = paths => paths.map(path => `<link rel="modulepreload" href="${path}">`).join('');
const sport = attributes => `<script ${attributes}src="/v3/sport.js"></script><link rel="stylesheet" href="/v3/sport.css">`;
const trackWeek = '<link rel="stylesheet" href="/v3/track-week.css"><script type="module" src="/v2/boot/track-week.js"></script>';
const judging = '<script type="module" src="/v3/judging.js"></script>';
const moderationMenu = '<style>body:has(#moderation-workspace:not([hidden])) .control-navigation:has(+.sr-workspace){display:flex!important}'
  + 'body .control-navigation:has(+.sr-workspace) a[href*="/portal-ops/"]{display:none!important}</style>';
const lightFaqPromo = '<style>body[data-v2="home"] .faq-promo{background-image:none}</style>';
const phoneSupportPhoto = '<style>@media(max-width:540px){#support-content .race-showcase article,#support-content .closing::before'
  + '{background-image:url("/v2/membership/mustang-panorama-mobile.webp")!important}}</style>';

// Preloads name the files a page asks for in any case, so the browser starts them at once and not one after another.
function firstTags(screen, chunks) {
  const boot = ['/v2/bridge.js', loaderPath];
  const controllers = [chunks.runtime, chunks.controller];
  switch (screen) {
    case 'home':
      return preload([...boot, '/v2/boot/home.js', chunks.homeVersion, chunks.data]) + sport('defer ') + preload([chunks.runtime]);
    case 'driver':
      return preload([...boot, ...pageFeatureFiles('home'), '/v2/boot/home.js', ...controllers]) + sport('defer ');
    case 'archive':
      return preload([...boot, ...pageFeatureFiles('home'), '/v2/boot/home.js', ...controllers]) + sport('data-start-front defer ');
    case 'support':
      return preload([...boot, ...pageFeatureFiles('home'), '/v2/boot/home.js', ...controllers, chunks.support]) + sport('defer ');
    case 'hourly':
      return sport('defer ') + preload(controllers);
    case 'polls-admin':
    case 'track-week':
      return sport('defer ');
    default:
      return sport('');
  }
}
const lastTags = {
  home: trackWeek + lightFaqPromo,
  servers: trackWeek,
  'track-week': trackWeek + '<meta name="asg-track-week-subpage" content="1">',
  moderation: moderationMenu + judging,
  reports: judging,
  support: phoneSupportPhoto,
};

export function addV3Head(html, screen, chunks) {
  const charset = '<meta charset="UTF-8" />';
  if (html.split(charset).length !== 2) throw Error('Expected one charset tag');
  // The encoding must be named in the first 1024 bytes, so it goes before everything else.
  const plain = html.replace(charset, '').replace(/<link rel="modulepreload"[^>]*>/g, '');
  return plain.replace('<head>', '<head>' + charset + (earlyScripts[screen] || '') + firstTags(screen, chunks))
    .replace('</head>', (lastTags[screen] || '') + '</head>');
}

async function featureFiles() {
  const loader = '/src/runtime/page-feature-loader.js';
  const {getPageFeaturePaths} = await import('..' + loader);
  return {loaderPath: loader, pageFeatureFiles: page => getPageFeaturePaths(page).map(path => new URL(path, 'https://asgracing.ru' + loader).pathname)};
}
