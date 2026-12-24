import {pageRegistry} from '../../v2/page-registry.js';
import {pageRoutes} from '../../v2/page-routes.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {screenPath, siteHref, languageHref, localHref, entityHref} from '../../v2/site-routing.js';

const page = address => new URL('https://asgracing.ru' + address);

test('Russian pages live at the root, English ones under /en/', () => {
  assert.equal(siteHref('', 'ru'), '/');
  assert.equal(siteHref('', 'en'), '/en/');
  assert.equal(siteHref('servers/', 'ru'), '/servers/');
  assert.equal(siteHref('servers/', 'en'), '/en/servers/');
  assert.equal(siteHref('hourly/team/', 'en'), '/hourly/team/');
});
test('addresses of every earlier version give the same page', () => {
  for (const address of ['/old', '/old/en/', '/v2/ru', '/en/index.html', '/ru/', '/index.ru.html']) assert.equal(screenPath(address), '', address);
  for (const address of ['/old/en/hourly/index.html', '/v2/ru/hourly/', '/hourly?x=1#y']) assert.equal(screenPath(address), 'hourly/', address);
});
test('the language switch keeps what is open', () => {
  assert.equal(languageHref('en', page('/driver/?id=drv_test&lang=en&utm_source=asg#history')), '/en/driver/?id=drv_test&utm_source=asg#history');
  assert.equal(languageHref('ru', page('/en/driver/?id=x#races')), '/driver/?id=x#races');
});
test('only links to pages of the site are changed', () => {
  const here = page('/en/hourly/');
  assert.equal(localHref('/ru/driver/?id=x&lang=ru#stats', 'en', here), '/en/driver/?id=x#stats');
  assert.equal(localHref('/v2/ru/hourly/', 'en', here), '/en/hourly/');
  assert.equal(localHref('/events/', 'ru', here), '/hourly/championship/');
  assert.equal(localHref('/ru/hourly/team/?season=s', 'ru', here), '/hourly/team/?season=s&lang=ru');
  for (const href of ['https://data.asgracing.ru/top-data/v2/manifest.json', 'https://auth.asgracing.ru/v1/auth/steam/start', '/ads/desktop.jpg', '#rules', 'mailto:a@b.c'])
    assert.equal(localHref(href, 'en', here), href);
});
test('old links to one news item, race or document open that item', () => {
  assert.equal(entityHref(page('/news/?slug=update&utm_source=mail#read'), 'ru'), '/news/article/?utm_source=mail&id=update#read');
  assert.equal(entityHref(page('/en/races/?race_id=r1'), 'en'), '/en/race/?id=r1');
  assert.equal(entityHref(page('/en/documents/?id=privacy'), 'en'), '/en/privacy/');
  assert.equal(entityHref(page('/news/?page=2'), 'ru'), null);
  assert.equal(entityHref(page('/documents/?id=//other.site'), 'ru'), null);
});
test('the light list of pages for the browser is complete', () => {
  assert.deepEqual([...pageRoutes].sort(), pageRegistry.map(({route}) => route).sort());
});
