// A page loads only its own group of modules. The build turns every group into one file.
const PAGE_FEATURES = Object.freeze({
  home: () => import('./page-features/home.js'),
  bans: () => import('./page-features/bans.js'),
  cars: () => import('./page-features/cars.js'),
  community: () => import('./page-features/community.js'),
  driver: () => import('./page-features/driver.js'),
  'fun-stats': () => import('./page-features/fun-stats.js'),
  news: () => import('./page-features/news.js'),
  races: () => import('./page-features/races.js'),
});

export async function loadPageFeatures(page, groups = PAGE_FEATURES) {
  const load = Object.hasOwn(groups, page) ? groups[page] : null;
  return Object.freeze(load ? {...await load()} : {});
}
