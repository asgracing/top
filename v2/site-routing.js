// Addresses of the site: Russian pages live at the root, English ones under /en/.
import {pageRoutes as routes} from './page-routes.js';

const SITE = 'https://asgracing.ru';
/** Sections of earlier versions that now live inside another page. */
export const movedRoutes = {'events/': 'hourly/championship/', 'hourly/privacy/': 'privacy/', 'hourly/cookies/': 'cookies/', 'documents/read/': 'documents/'};
/** Separate pages with one address for both languages. */
export const isSeparatePage = path => /^(asg-lab|account\/asg-lab|portal-ops\/asg-lab|hourly\/team)\//.test(path);

export const isRulesHash = hash => /^#rules(?:-|$)/.test(hash);

/** '/en/driver/?id=1', '/v2/ru/driver/' and '/old/driver/index.html' are all 'driver/'; the home page is ''. */
export const screenPath = (address = '') => String(address).split(/[?#]/)[0].replace(/^\/+/, '')
  .replace(/^(v2\/(ru|en)|old\/en|old|ru|en)(\/|$)/, '')
  .replace(/index(\.ru)?\.html$/, '')
  .replace(/([^/])$/, '$1/');

/** The address of a page: siteHref('driver/', 'en') is '/en/driver/'. */
export function siteHref(path = '', language = 'ru') {
  const route = screenPath(path);
  return (language === 'en' && routes.has(route) ? '/en/' : '/') + route;
}

/** The same page in another language; what is open on it is kept. */
export function languageHref(language, page = location) {
  const url = new URL(page.href);
  url.searchParams.delete('lang');
  return siteHref(url.pathname, language) + url.search + url.hash;
}

/** A link from a text or from an old page, turned into a link to the current page in this language. */
export function localHref(href, language, page = location) {
  if (!href || /^(#|mailto:|tel:|javascript:|data:|blob:)/i.test(href)) return href;
  const url = new URL(href, page.href), path = screenPath(url.pathname);
  if (![page.origin, SITE].includes(url.origin)) return href;
  if (isSeparatePage(path)) url.searchParams.set('lang', language);
  else if (routes.has(path) || movedRoutes[path]) url.searchParams.delete('lang');
  else return href;
  return siteHref(movedRoutes[path] || path, language) + url.search + url.hash;
}

// Addresses that earlier named one item in the query: /news/?slug=…, /races/?race_id=…, /documents/?id=privacy.
const itemKeys = {'news/': ['slug', 'news/article/'], 'races/': ['race_id', 'race/'], 'documents/': ['id']};
/** The page of that item; null when the address is right. */
export function entityHref(page = location, language = 'ru') {
  const url = new URL(page.href), [key, route] = itemKeys[screenPath(url.pathname)] || [];
  const id = key && url.searchParams.get(key);
  if (!id) return null;
  for (const name of [key, 'lang']) url.searchParams.delete(name);
  if (route) url.searchParams.set('id', id);
  else if (!routes.has(id + '/')) return null;
  return siteHref(route || id + '/', language) + url.search + url.hash;
}
