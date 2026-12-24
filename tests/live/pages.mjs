// Everything a visitor can open: all pages of the registry and one card of every kind.
import {pageRegistry} from '../../v2/page-registry.js';

export const registryPages = pageRegistry.flatMap(page => [page.target.ru, page.target.en]);
export const cardPages = [
  '/driver/?id=drv_f46727fa9e5b', '/en/driver/?id=drv_f46727fa9e5b',
  '/race/?id=hist_24075d19d30b060d6ecb6a5e46e572226a0f649099b3eae00f6c6cd8e647e7e6',
  '/clubs/?slug=wall-enjoyers', '/teams/detail/?slug=who-is-that', '/teams/?tab=clubs',
  '/news/article/?slug=srv4-update-2026-11-26', '/hourly/championship/?slug=december-2026',
  '/documents/read/?id=privacy', '/cars/?car=McLaren+720S+GT3+Evo', '/404/?path=%2Frating%2F',
];
export const allPages = [...registryPages, ...cardPages];

// Runs the work for every item, several at a time.
export async function inParallel(items, count, work) {
  const queue = [...items];
  await Promise.all(Array.from({length: count}, async () => { while (queue.length) await work(queue.shift()); }));
}
