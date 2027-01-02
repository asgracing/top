// The main actions of a guest and of a signed-in administrator on a built release.
// All data is recorded or invented; whatever would change something is only counted.
// Usage: node tests/live/actions.mjs <release folder> [part of a name]
import assert from 'node:assert/strict';
import {launch, openPage, settle} from './site-browser.mjs';
import {loadRecording, visitor, signedIn, cases} from './answers.mjs';
import {inParallel} from './pages.mjs';

const [release = 'dist', only = ''] = process.argv.slice(2);
const {time, recording} = loadRecording();
const race = '/race/?id=hist_24075d19d30b060d6ecb6a5e46e572226a0f649099b3eae00f6c6cd8e647e7e6';
const driver = '/driver/?id=drv_f46727fa9e5b';
const text = locator => locator.evaluate(node => node.innerText);

const confirm = page => page.locator('dialog[open] button, [role=dialog] button').filter({visible: true, hasText: /^Подтвердить/}).first().click();

const actions = {
  async 'rules: share the open tab and the exact Monza replay'({open}) {
    const {page} = await open('/hourly/#rules-examples/3/lesmo', {mobile:true});
    const modal = page.locator('#v2-modal[open]');
    await modal.locator('[data-rules-tab="examples"][aria-selected="true"]').waitFor();
    assert.equal(await text(modal.locator('[data-case][aria-pressed="true"]')), 'Два перекрытия');
    assert.equal(await text(modal.locator('[data-turn][aria-pressed="true"]')), 'Лесмо 1 → Лесмо 2');
    // Keep the user's clipboard untouched, including when running locally.
    await page.evaluate(() => {
      navigator.clipboard.writeText = async link => { window.copiedLink = link; };
    });
    async function checkCopy(kind, hash) {
      await modal.locator('[data-rules-copy="' + kind + '"]').click();
      assert.equal(await page.evaluate(() => window.copiedLink), 'https://asgracing.ru/' + hash);
    }
    await checkCopy('rules', '#rules');
    await checkCopy('tab', '#rules-examples');
    await checkCopy('example', '#rules-examples/3/lesmo');
    await modal.getByText('Аскари → Параболика', {exact:true}).click();
    await modal.getByText('Защита и возврат', {exact:true}).click();
    await checkCopy('example', '#rules-examples/2');
    await modal.locator('[data-rules-tab="reports"]').click();
    await checkCopy('tab', '#rules-reports');
    await page.keyboard.press('Escape');
    await page.waitForURL('https://asgracing.ru/hourly/');
    await page.reload();
    assert.equal(await modal.count(), 0);
  },
  async 'rules: direct addresses work on the home page and between tabs'({open}) {
    const {page} = await open('/en/#rules');
    for (const tab of ['racing','penalties','community','reports','examples']) {
      if (tab !== 'racing') await page.goto('https://asgracing.ru/en/#rules-' + tab);
      await page.locator('#v2-modal[open] [data-rules-tab="' + tab + '"][aria-selected="true"]').waitFor();
    }
    await page.locator('[data-examples] canvas').waitFor();
    await page.goto('https://asgracing.ru/en/#rules-examples/1');
    await page.locator('[data-case="0"][aria-pressed="true"]').waitFor();
    assert.equal(await text(page.locator('[data-turn][aria-pressed="true"]')), 'Ascari → Parabolica');
  },
  async 'activity: same scope in widget, overview and archive'({open}) {
    const {page} = await open('/', {mobile:true});
    const date = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Moscow'}).format(time);
    await page.route('**/activity/v1/*.json', route => {
      const file = new URL(route.request().url()).pathname.split('/').at(-1).replace('.json','');
      const [mode, ...name] = file.split('-');
      const server = name.join('-');
      const days = mode === 'online'
        ? [{date, hours:[[9, 2, 30, 19, 32], [10, 1, 0, 0, 12]]}]
        : [{date, unique_players:42, races:3, hours:[{hour:'08',unique_players:21,races:1},{hour:'09',unique_players:21,races:2}]}];
      const json = file === 'servers' ? {version:1, servers:['main'], required:['main']} : {version:1,mode,server,days};
      return route.fulfill({json,headers:{'access-control-allow-origin':'*'}});
    });
    const widget = page.locator('#v2-activity-widget');
    const order = root => root.locator('[data-activity-server] option').evaluateAll(items => items.map(item => item.value));
    const list = await order(widget);
    assert.deepEqual(list.slice(0, 3), ['all','hourly','main']);
    assert.equal(list.at(-1), 'copy-0123456789');
    await widget.locator('[data-activity-mode=online]').click();
    await widget.locator('[data-activity-server]').selectOption('main');
    await widget.locator('[data-widget-date]:enabled').first().click();
    const modal = page.locator('#v2-modal[open]');
    assert.equal(await modal.locator('[data-activity-server]').inputValue(), 'main');
    assert.deepEqual(await order(modal), list);
    assert.equal(await modal.locator('.pilot-activity-facts b').first().textContent(), '10');
    await modal.getByText('09:32 МСК', {exact:true}).waitFor();
    await modal.locator('[data-activity-tab=history]').click();
    await modal.locator('[data-activity-scale=months]').click();
    assert.equal(await modal.locator('.pilot-activity-facts b').first().textContent(), '10');
    await modal.locator('[data-activity-drill]').click();
    await modal.locator('[data-activity-mode=unique]').click();
    await modal.getByText('08:00, 09:00 МСК', {exact:true}).waitFor();
    assert.equal(await modal.locator('.pilot-activity-facts b').first().textContent(), '42');
    await page.keyboard.press('Escape');
    await page.locator('#v2-site-shell:not([inert])').waitFor({state:'attached'});
    assert.equal(await widget.locator('[data-activity-mode=unique]').getAttribute('aria-pressed'), 'true');
    assert.equal(await widget.locator('[data-activity-server]').inputValue(), 'main');
  },
  async 'guide: launch and close without voting'({open}) {
    const {page, writes} = await open('/');
    const tour = page.locator('#asg-pilot-guide');
    assert.equal(await tour.count(), 0);
    await page.locator('[data-tour-start]').click();
    await tour.locator('#chapters').click();
    await tour.locator('#navList button').first().click();
    await page.locator('.navigation a[href="/hourly/"]').click();
    await tour.locator('.next').waitFor();
    await page.locator('.hero-event [data-page-event]').click();
    await page.locator('#asg-pilot-guide[data-step=entry] .next').waitFor();
    await tour.locator('.link').click();
    await tour.locator('#sa').fill('99');
    await tour.locator('#sr').fill('9,99');
    assert.equal(await tour.locator('#explain').getAttribute('data-status'), 'ok');
    await tour.locator('.next').click();
    await page.locator('#asg-pilot-guide[data-step=session]').waitFor({state:'attached'});
    await page.keyboard.press('Escape');
    assert.equal(await tour.count(), 0, 'Escape removes the guide');
    // The native dialog dispatches close on the next frame. That event restores the shell.
    await page.locator('#v2-site-shell:not([inert])').waitFor({state: 'attached'});
    assert.equal(await page.locator('dialog[open]').count(), 0, 'Escape closes the race');
    assert.equal(writes.filter(w => /\/(un)?vote$/.test(w.path)).length, 0, 'tour sends no votes');
  },
  async 'guide: mobile menu and signed-in server'({open}) {
    const {page} = await open('/servers/#tour-practice', {admin:true, mobile:true});
    const tour = page.locator('#asg-pilot-guide');
    await tour.locator('.next').click();
    await page.locator('#v2-modal[open] .server-parameter-row').waitFor();
    await tour.locator('.next').click();
    await page.locator('#v2-menu-trigger').click();
    await page.locator('#v2-stats-navigation summary').click();
    await page.locator('[data-ranking-nav=leaderboard]').click();
    await page.locator('#asg-pilot-guide[data-step=find] .next').waitFor();
    await page.locator('#v2-ranking tr[data-row]').first().waitFor();
    await tour.locator('#exit').click();
    assert.equal(await tour.count(), 0);
    await page.locator('#v2-menu-trigger').click();
    await page.locator('#v2-mobile-menu:popover-open').waitFor();
  },
  async 'guide: a delayed driver card resumes without opening it twice'({open}) {
    const {page} = await open('/#tour-find');
    let release, requests = 0;
    const hold = new Promise(resolve => { release = resolve; });
    await page.route('**/v3/api/profile/*/brief', async route => {
      requests++;
      const id = new URL(route.request().url()).pathname.split('/').at(-2);
      await hold;
      await route.fulfill({json: {public_id: id, driver: 'Pilot', records: [], elo: 1800, sr: 4}});
    });
    const tour = page.locator('#asg-pilot-guide[data-step=scores]');
    await page.locator('#v2-rating-table tr[data-row] .col-driver a').first().click();
    await page.locator('#v2-modal[open] [role=status]').first().waitFor();
    await page.clock.fastForward(9000);
    await tour.locator('[data-action=retry]').waitFor();
    release();
    await tour.locator('[data-action=next]').waitFor();
    assert.equal(requests, 1);
    await tour.locator('.next').click();
    await page.locator('#asg-pilot-guide[data-step=open] .next').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog[open]').count(), 0);
  },
  async 'guest: rating, search and next page'({open}) {
    const {page} = await open('/');
    await page.locator('[data-ranking-nav=leaderboard]').first().evaluate(node => node.click());
    const names = () => page.locator('#v2-rating-table tbody tr').evaluateAll(rows => rows.map(row => row.innerText));
    const first = (await names())[0];
    await page.locator('button[data-page="2"]').filter({visible: true}).first().click();
    await page.waitForFunction(old => { const row = document.querySelector('#v2-rating-table tbody tr'); return row && row.innerText !== old && /Pilot \d{4}/.test(row.innerText); }, first);
    const pilot = (await names()).join().match(/Pilot \d{4}/)[0];
    await page.locator('#v2-search').fill(pilot);
    await page.waitForFunction(name => { const rows = [...document.querySelectorAll('#v2-rating-table tbody tr')]; return rows.length > 0 && rows.every(row => row.innerText.includes(name)); }, pilot);
  },
  async 'guest: race archive search'({open}) {
    const {page} = await open('/races/');
    await page.locator('#site-archive-track').selectOption('monza');
    await page.waitForFunction(() => { const rows = [...document.querySelectorAll('tr[data-page-race]')]; return rows.length > 3 && rows.every(row => /Monza/.test(row.innerText)); });
  },
  async 'guest: race result, tabs'({open}) {
    const {page} = await open(race);
    assert.ok(await page.locator('table tbody tr').filter({visible: true}).count() > 3, 'the protocol has rows');
    const tabs = page.locator('main [role=tab]').filter({visible: true});
    for (let i = 0; i < await tabs.count(); i++) await tabs.nth(i).click();
  },
  async 'guest: driver profile, tabs and track'({open}) {
    const {page} = await open(driver);
    await page.locator('#profile-tab-sr').click();
    assert.equal(await page.locator('#profile-tab-sr').getAttribute('aria-selected'), 'true');
    await page.locator('#profile-tab-races').click();
    const lap = page.locator('.page-lap-card.is-lap'), before = await text(lap);
    await page.locator('select[data-profile-track]').first().selectOption({index: 1});
    assert.notEqual(await text(lap), before, 'the best lap of another track');
    assert.ok(await lap.locator('.lap-facts>span').count() > 0, 'the facts of the lap');
    assert.ok(await page.locator('svg').filter({visible: true}).count() > 0, 'the charts are drawn');
  },
  async 'guest: SR appeal from a contact in the driver profile'({open}) {
    const {page} = await open(driver);
    await page.route('**/v3/live/sr/**', route => route.fulfill({json: {
      leader: 5, pilot: {validLaps: 4, invalidLaps: 1, cleanDrivingSr: 0.1, contactAllowanceSr: 0, accPenaltySr: 0,
        contacts: [{incidentId: 1, kind: 'OneSide', sr: -0.2}], accPenalties: [], delta: -0.1},
      incidents: [{incidentId: 1, kind: 2, raceElapsedMs: 33548, cars: [
        {carId: 1, raceNumber: 777, lapNumber: 1, driverIds: ['drv_f46727fa9e5b']},
        {carId: 2, raceNumber: 765, driverIds: ['drv_0123456789ab']},
      ]}],
    }}));
    await page.route('**/v1/asg-replay/has/*', route => route.fulfill({status: 204}));
    await page.route('**/v3/api/race/*', route => route.fulfill({json: [{pilot: 'drv_0123456789ab', car: 2, driver: 'Pilot 0765'}]}));
    await page.locator('#profile-tab-sr').click();
    const incident = page.locator('#profile-sr-breakdown .stage-charge').first();
    await incident.locator('.race-replay-open').waitFor();
    await incident.getByText('Pilot 0765').waitFor();
    await incident.locator('[data-dispute]').click();
    const dialog = page.locator('dialog.stage-form');
    await dialog.waitFor();
    for (const width of [1400, 320]) {
      await page.setViewportSize({width, height: 640});
      const description = await dialog.locator('textarea').boundingBox();
      const video = await dialog.locator('input[type=url]').boundingBox();
      assert.ok(video.y >= description.y + description.height, 'video field below description');
      assert.ok(Math.min(video.width, description.width) >= (await dialog.boundingBox()).width * 0.8, 'fields use the width of the dialog');
      assert.ok(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth), 'no horizontal scrolling');
    }
    assert.match(await text(dialog), /#777.*#765 Pilot 0765/);
    assert.doesNotMatch(await text(dialog), /Открыть запись гонки/);
    await page.keyboard.press('Tab');
    assert.ok(await dialog.locator('input[type=url]').evaluate(node => node === document.activeElement));
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'detached'});
    assert.ok(await incident.locator('[data-dispute]').evaluate(node => node === document.activeElement));
  },
  async 'guest: trophies of a pilot'({open}) {
    const {page} = await open(driver);
    assert.equal(await page.locator('.cup-levels .is-earned').count(), 4, 'earned levels');
    const cup = page.locator('.cup-shelf .is-day');
    await cup.focus();
    await page.keyboard.press('Enter');
    const dialog = page.locator('#v2-modal[data-kind=trophies]');
    await dialog.waitFor();
    assert.equal(await dialog.locator('.cup-days li').count(), 16, 'all days');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
    assert.ok(await cup.evaluate(node => node === document.activeElement), 'the focus returns to the cup');
  },
  async 'case: achievements of a pilot without the pass card'({open}) {
    const {page} = await open(driver, {data: 'plainPilot'});
    assert.equal(await page.locator('.studio-pass-panel').count(), 0, 'no pass card');
    const hidden = await page.locator('.achievement-collection').evaluate(list => list.scrollHeight - list.clientHeight);
    assert.ok(hidden <= 1, `the whole list is visible, hidden ${hidden} px`);
  },
  async 'guest: full team after a transfer on desktop and mobile'({open}) {
    for (const mobile of [false, true]) {
      const {page} = await open((mobile ? '/en' : '') + '/teams/detail/?slug=who-is-that', {mobile, data:'transfer'});
      const table = page.locator('#site-roster-content .page-table-scroll');
      assert.equal(await table.locator('tbody tr').count(), 4);
      assert.match(await text(page.locator('.site-summary')), /4\/4/);
      assert.match(await text(page.locator('.site-join-bar')), mobile ? /Team full/ : /Состав заполнен/);
      assert.equal(await page.locator('a[href*="membership_target="]').count(), 0);
      assert.equal(await page.locator('.site-join-bar a[href*="affiliation_target="]').count(), 1);
      assert.ok(await table.evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'roster fits the panel');
      const first = table.locator('tbody tr').first();
      assert.match(await text(first), /1182/);
      assert.match(await text(first), /6\.00/);
      await page.locator('#site-roster-search').fill('  ' + (await text(first.locator('td').first())).trim().split(/\s+/).at(-1) + '  ');
      assert.ok(await table.locator('tbody tr').count() > 0);
    }
  },
  async 'guest: team capacity and join links across rankings'({open}) {
    const {page, settle} = await open('/teams/?tab=teams');
    for (const context of ['general','hourly','championship']) {
      if (context !== 'general') await page.locator('#site-catalog-context').selectOption(context);
      await settle();
      const cards = page.locator('.site-entity-card');
      const full = cards.filter({has:page.locator('a[href*="slug=who-is-that"]')});
      assert.match(await text(full), /4\/4/);
      assert.equal(await full.locator('a[href*="membership_target="]').count(), 0);
      assert.ok(await cards.locator('a[href*="membership_target="]').count() > 0);
    }
  },
  async 'guest: club roster search'({open}) {
    const {page} = await open('/clubs/?slug=wall-enjoyers');
    const rating = page.locator('main [data-rating-driver]').filter({visible: true}), before = await rating.count();
    await page.locator('#site-roster-search').fill(' no such pilot ');
    await page.waitForFunction(count => [...document.querySelectorAll('main [data-rating-driver]')].filter(node => node.getClientRects().length).length < count, before);
  },
  async 'server: mobile live timing keeps the table under the finger'({open}) {
    const {page} = await open('/servers/', {admin:true, mobile:true});
    // Supply real stream events to the dialog without relying on a race being in progress.
    await page.evaluate(() => {
      window.EventSource = class extends EventTarget {
        constructor() { super(); window.testStream = this; }
        close() {}
      };
    });
    await page.locator('.server-directory-card[data-server="main"]').click();
    const body = page.locator('#v2-modal[open] .modal-body');
    await body.locator('.server-roster-scroll').waitFor();
    const update = async (lap, complete = true) => {
      await page.evaluate(({lap, complete}) => {
        const drivers = {};
        for (let i = 1; complete && i <= 24; i++) {
          drivers[i] = {position:i, car_id:i, race_number:i, name:'Driver ' + i,
            lap_count:i === 1 ? lap : 0, pit_state:i === 2 && lap === 2 ? 'pit' : '', connected:true};
        }
        const updated_at = new Date().toISOString();
        const patch = {id:'main', status:'online', source:'acc-local-telemetry', track_code:'monza',
          drivers, classification:{}, spectators:{}, players_online:24, drivers_connected:24,
          telemetry_state:'live', roster_complete:complete, updated_at, observed_at:updated_at};
        const data = JSON.stringify({sequence:lap, base:0, hub_epoch:'test', server_time_ms:Date.now(),
          delivery:'direct', buffer_ms:500, history:[], patch});
        window.testStream.dispatchEvent(new MessageEvent('telemetry', {data}));
      }, {lap, complete});
      await page.clock.fastForward(1100);
      if (complete) assert.match(await text(body.locator('.pilot-meta').first()), new RegExp('^' + lap + ' '));
    };
    await update(1);
    const table = await body.locator('.server-roster-scroll').elementHandle();
    const position = () => body.evaluate((panel, table) => {
      const row = panel.querySelector('tbody tr');
      return {top:panel.scrollTop, left:table.scrollLeft, y:row.getBoundingClientRect().top,
        connected:table.isConnected, focused:document.activeElement === table};
    }, table);
    await table.evaluate(node => {
      node.focus({preventScroll:true});
      const panel = node.closest('.modal-body');
      panel.scrollTop = node.getBoundingClientRect().top - panel.getBoundingClientRect().top + 40;
      node.scrollLeft = 145;
    });
    const before = await position();
    assert.ok(before.top > 0 && before.left > 0 && before.focused);
    await update(2);
    assert.equal(await text(body.locator('.pilot-pit').first()), 'PIT');
    assert.deepEqual(await position(), before);
    await update(3, false);
    assert.equal(await body.locator('tbody tr').count(), 24);
    assert.deepEqual(await position(), before);
    await update(4);
    assert.equal(await body.locator('.pilot-pit').count(), 0);
    assert.deepEqual(await position(), before);
  },
  async 'server: LIVE button for a viewer of the broadcast'({open}) {
    const link = '#v2-modal[open] .server-live-link';
    for (const [path, card] of [['/servers/', '.server-directory-card.is-online'], ['/', '.server-widget-card[data-state=online]']]) {
      const {page} = await open(path, {admin: true});
      const servers = page.locator(card).filter({visible: true});
      for (const index of [0, 1]) {
        const key = await servers.nth(index).getAttribute('data-server');
        await servers.nth(index).click();
        await page.locator(link).waitFor();
        assert.equal(await page.locator(link).getAttribute('href'), 'https://auth.asgracing.ru/v1/asg-live/?server=' + key);
        assert.equal(await page.locator(link).count(), 1);
        await page.keyboard.press('Escape');
      }
      await servers.first().click();
      for (const width of [1400, 390, 320]) {
        await page.setViewportSize({width, height: 700});
        const button = await page.locator(link).boundingBox(), close = await page.locator('#v2-modal .modal-close').boundingBox();
        const title = await page.locator('#v2-modal-title').boundingBox();
        assert.ok(button.x >= title.x + title.width && close.x >= button.x + button.width, 'title, LIVE and close stand in a row at ' + width);
        assert.ok(close.x + close.width <= width, 'the heading fits ' + width);
      }
    }
  },
  async 'server: no LIVE button without the right to watch'({open}) {
    const {page} = await open('/servers/', {admin: true});
    let asked = 0;
    await page.route('**/v1/asg-live/access', route => {
      asked++;
      return route.fulfill({status: 403, headers: {'access-control-allow-origin': 'https://asgracing.ru', 'access-control-allow-credentials': 'true'}});
    });
    const answer = page.waitForResponse('**/v1/asg-live/access');
    await page.locator('.server-directory-card.is-online').first().click();
    await (await answer).finished();
    await page.clock.fastForward(5000);
    assert.equal(await page.locator('.server-live-link').count(), 0);
    assert.equal(asked, 1);
    const guest = await open('/servers/');
    await guest.page.locator('.server-directory-card.is-online').first().click();
    await guest.page.locator('.server-signin-card').waitFor();
    assert.equal(await guest.page.locator('.server-live-link').count(), 0);
  },
  async 'guest: server window'({open}) {
    const {page} = await open('/servers/');
    await page.locator('.server-directory-card.is-online').first().click();
    const dialog = page.locator('dialog[open], [role=dialog]').filter({visible: true}).first();
    await dialog.waitFor();
    assert.ok((await text(dialog)).length > 60, 'the window has text');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'hidden'});
  },
  async 'guest: other language keeps the page'({open}) {
    const {page} = await open('/servers/track-week/');
    await page.locator('header a[data-language=en]').click();
    await page.waitForURL('**/en/servers/track-week/');
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
  },
  async 'guest: phone ranking and footer links'({open}) {
    const {page} = await open('/', {mobile: true});
    const consent = page.getByRole('button', {name: 'Только необходимые', exact: true});
    if (await consent.isVisible()) await consent.click();
    const table = page.locator('#v2-rating-panel');
    await table.scrollIntoViewIfNeeded();
    await table.locator('tr[data-row] .col-elo').first().waitFor();
    for (const width of [320, 375, 430]) {
      await page.setViewportSize({width, height: 690});
      const fits = await table.evaluate(panel => {
        panel.scrollLeft = 0;
        const limit = panel.getBoundingClientRect().right;
        return [...panel.querySelectorAll('tbody tr[data-row]')].every(row =>
          ['.col-elo', '.col-safety_rating'].every(selector =>
            row.querySelector(selector)?.getBoundingClientRect().right <= limit + 1));
      });
      assert.ok(fits, `ELO and SR must fit without scrolling at ${width}px`);
      const photos = page.locator('footer .footer-links a:last-child');
      await page.evaluate(() => window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'instant'}));
      const reachable = await photos.evaluate(link => {
        const box = link.getBoundingClientRect();
        return link.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      });
      assert.ok(reachable, `The assistant covers the last footer link at ${width}px`);
    }
  },
  async 'guest: phone menu'({open}) {
    const {page} = await open('/', {mobile: true});
    const button = page.locator('header button[aria-expanded]').filter({visible: true}).first();
    await button.click();
    assert.equal(await button.getAttribute('aria-expanded'), 'true');
    assert.ok(await page.locator('header a, nav a').filter({visible: true}).count() > 5, 'the menu shows links');
  },
  async 'guest: start lights hidden in the garland'({open}) {
    const {page} = await open('/');
    // Red bulbs of one wire, in parts of its width; between them the mouse goes below the bulbs.
    const wires = await page.locator('.asg-new-year-wire').evaluateAll(list => list.map(wire => wire.getBoundingClientRect().toJSON()).filter(box => box.width));
    const reds = wires.flatMap(box => [.1617, .4653, .8307].map(part => ({x: box.x + part * box.width, y: box.y + .7 * box.height, below: box.bottom + 6})));
    const dialog = page.locator('dialog.asg-start-lights');
    const lit = page.locator('.asg-new-year-bulb-held');
    const hover = async bulbs => {
      for (const {x, y, below} of bulbs) {
        await page.mouse.move(x, below);
        await page.mouse.move(x, y);
        await page.mouse.move(x, below);
      }
    };
    await hover(reds.slice(0, 2));
    assert.equal(await lit.count(), 2, 'two red bulbs in a row stay lit');
    await page.mouse.move(wires[0].x + .0927 * wires[0].width, reds[0].y);
    assert.equal(await lit.count(), 0, 'another colour puts them out');
    await hover(reds.slice(0, 5));
    await dialog.waitFor();
    await dialog.locator('.is-lit').first().waitFor();
    await page.keyboard.press('Space');
    assert.match(await text(dialog), /Фальстарт/, 'Space before the lights go out');
    await page.keyboard.press('Escape');
    await dialog.waitFor({state: 'detached'});
    assert.equal(await lit.count(), 0, 'nothing is left in the garland');
  },
  async 'guest: outside links are not blocked'({open}) {
    const {page} = await open('/clubs/?slug=wall-enjoyers');
    const blocked = await page.evaluate(() => [...document.querySelectorAll('a[href^="http"]')].filter(link => new URL(link.href).origin !== location.origin).filter(link => {
      let stopped = false;
      addEventListener('click', event => { stopped = event.defaultPrevented; event.preventDefault(); }, {once: true});
      link.click();
      return stopped;
    }).map(link => link.href));
    assert.deepEqual(blocked, []);
  },
  async 'guest: vote for the time of a race'({open}) {
    const {page, writes} = await open('/hourly/');
    await page.locator('[data-page-join]').filter({visible: true}).first().click();
    await page.waitForTimeout(500);
    assert.ok(writes.some(write => /\/vote$/.test(write.path)), 'the vote is sent');
  },
  async 'guest: closing the birthday banner keeps the news unread and changing language does not show it again'({open}) {
    const {page} = await open('/news/', {mobile: true, at: new Date('2026-12-31T20:00:00Z')});
    const banner = page.locator('.news-banner:popover-open');
    const article = '/news/article/?slug=asg-racing-4';
    await banner.locator('button').click();
    const read = () => page.evaluate(() => Boolean(JSON.parse(localStorage.getItem('asgReadNewsIds.v2'))?.['asg-racing-4']));
    assert.equal(await read(), false);
    await page.goto('https://asgracing.ru/en/news/');
    await page.locator(`main a[href="/en${article}"]`).first().waitFor();
    await page.locator(`#v2-notification-popover a[href="/en${article}"]`).waitFor({state: 'attached'});
    assert.equal(await banner.count(), 0);
    await page.locator('#v2-notification-trigger').click();
    await page.locator(`#v2-notification-popover a[href="/en${article}"]`).click();
    await page.locator('.site-article-cover').waitFor();
    assert.equal(await read(), true);
    assert.equal(await banner.count(), 0);
  },
  async 'guest: news and article'({open}) {
    const {page} = await open('/news/');
    await page.locator('#site-news-kind').selectOption({index: 1});
    await page.locator('main a[href*="/news/article/"]').filter({visible: true}).first().click();
    await page.waitForURL('**/news/article/**');
  },
  async 'account: number request'({open}) {
    const {page, writes} = await open('/account/settings/', {admin: true});
    await page.locator('#race-number-input').fill('432');
    await page.locator('#race-number-submit').click();
    await page.waitForTimeout(500);
    assert.ok(writes.some(write => write.path === '/v1/me/race-number' && /432/.test(write.body)), 'the request is sent');
  },
  async 'account: report form'({open}) {
    const {page} = await open('/reports/', {admin: true});
    await page.locator('[data-new-report]').first().click();
    await page.locator('dialog[open], [role=dialog]').filter({visible: true}).first().waitFor();
  },
  async 'account: vote for a track'({open}) {
    const {page, writes} = await open('/servers/track-week/', {admin: true});
    await page.locator('.tw-go-vote').first().click();
    await page.locator('main [aria-label*="голос" i], main button[class*=plus], main button[class*=add]').filter({visible: true}).first().click();
    await page.locator('button.tw-vote-save').click();
    await page.waitForTimeout(500);
    assert.ok(writes.some(write => write.path === '/v1/track-week/votes'), 'the vote is sent');
  },
  async 'account: notifications and sign out'({open}) {
    const {page, writes} = await open('/', {admin: true});
    await page.locator('#v2-notification-trigger').click();
    await page.keyboard.press('Escape');
    await page.locator('#v2-profile-trigger').click();
    await page.locator('button, a').filter({visible: true, hasText: /^Выйти/}).first().click();
    await page.waitForTimeout(500);
    assert.ok(writes.some(write => write.path === '/v1/auth/logout'), 'the visitor is signed out');
  },
  async 'admin: strike'({open}) {
    const {page, writes} = await open('/moderation/', {admin: true});
    await page.locator('[data-action]').filter({visible: true, hasText: 'Страйки'}).click();
    await page.locator('#moderation-search').fill('Pilot');
    await page.locator('.moderation-result').first().click();
    await page.locator('#moderation-reason').selectOption({index: 1});
    await page.locator('#moderation-comment').fill('Проверка сборки сайта на подставных данных');
    await page.locator('#moderation-submit').click();
    await confirm(page);
    await page.waitForTimeout(500);
    assert.ok(writes.some(write => write.path === '/v1/moderation/commands'), 'the decision is sent');
  },
  async 'judging: the questions about the rules keep the answers'({open}) {
    const {page} = await open('/moderation/', {admin: true});
    const sent = [], marks = {}, headers = {'access-control-allow-origin': 'https://asgracing.ru', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type,x-csrf-token'};
    const question = number => ({id: 'p0' + number, title: 'Вопрос ' + number, now: 'Было', offer: 'Стало', why: 'Причина'});
    const answer = (by, id, answer, comment = '') => {
      marks[id] ??= {last: 0, history: []};
      marks[id].last++;
      marks[id].history.push({by, answer, comment});
    };
    let conflict = true;
    answer('drv_other', 'p01', 'unknown', 'Чужое мнение');
    await page.route('**/v1/moderation/judging**', route => {
      const request = route.request(), rules = request.url().endsWith('batch=a-rules-091');
      if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers});
      if (request.method() === 'POST') {
        const mark = request.postDataJSON();
        sent.push(mark);
        // Another judge has just answered the first question.
        if (conflict) {
          conflict = false;
          return route.fulfill({status: 409, json: {detail: 'marks_changed'}, headers});
        }
        answer('drv_f46727fa9e5b', mark.episode, mark.answer, mark.comment);
      }
      const batches = ['a-rules-091', 'b01'], common = {batches, hidden: [], people: {drv_other: 'Judge 2'}, rules: {names: {}, penalties: {}}, script: {}, claude: {}};
      return route.fulfill({headers, json: rules || request.method() === 'POST' ? {...common, batch: 'a-rules-091', marks, episodes: [question(1), question(2), {id: 'own'}]} : {...common, batch: 'b01', marks: {}, episodes: []}});
    });
    await page.goto('about:blank');
    await page.goto('https://asgracing.ru/moderation/#judging-rules');
    const title = page.locator('#judging h1'), shown = value => title.filter({hasText: value}).waitFor();
    await shown('1. Вопрос 1');
    assert.equal(await page.locator('#judging').getByText('Чужое мнение').count(), 0, 'the opinion of others is hidden before the own answer');
    await page.locator('#judging [data-a=agree]').click();
    await shown('2. Вопрос 2');
    assert.deepEqual(sent.map(mark => [mark.batch, mark.episode, mark.answer, mark.source]), Array(2).fill(['a-rules-091', 'p01', 'confirm', 'claude']), 'the answer is sent again after a conflict');
    await page.locator('#judging [data-a=other]').click();
    await page.locator('#judging textarea').fill('Моё предложение');
    await page.clock.fastForward(31000);
    assert.equal(await page.locator('#judging textarea').inputValue(), 'Моё предложение', 'an update does not clear the text');
    await page.locator('#judging form .yes').click();
    await shown('Итоги');
    const total = await text(page.locator('#judging .totals'));
    assert.ok(total.includes('Чужое мнение') && total.includes('Моё предложение'), total);
    await page.locator('#judging [data-back]').click();
    await page.locator('#judging .torules').waitFor();
    assert.equal(new URL(page.url()).hash, '#judging');
  },
  async 'judging: a card and its question about the rules open each other'({open}) {
    const {page} = await open('/moderation/', {admin: true});
    const headers = {'access-control-allow-origin': 'https://asgracing.ru', 'access-control-allow-credentials': 'true'};
    const side = {speed: 100}, episode = id => ({id, race: 'a'.repeat(64), t: 60, lap: 1, server: 'hourly', track: 'monza', front: 11, back: 22, force: 1, facts: {cost_front: side, cost_back: side}});
    const cards = [{batch: 'b01', id: 'e02', card: 'b01e02', race: 'a'.repeat(64), t: 60, text: 'Пример из карточки', judge: 'Штраф', offer: 'Без штрафа'}];
    const questions = [{id: 'p01', title: 'Первый вопрос', now: 'Было', offer: 'Стало', why: 'Причина'}, {id: 'p02', title: 'Вопрос с примером', now: 'Было', offer: 'Стало', why: 'Причина', cards}, {id: 'own'}];
    const decision = {answer: 'incident', by: 'drv_other', at: 1}, common = {batches: ['a-rules-091', 'b01', 'b02'], hidden: [], people: {}, rules: {version: '1', names: {}, penalties: {asg: {}}}, script: {}, claude: {}};
    // The second card has no decision in the first run and has one in the second.
    let marks = {};
    await page.route('**/v1/moderation/judging**', route => {
      const url = new URL(route.request().url()), batch = url.searchParams.get('batch') || 'b02';
      if (/fragments|maps/.test(url.pathname)) return route.fulfill({status: 404, json: {}, headers});
      return route.fulfill({headers, json: batch === 'a-rules-091' ? {...common, batch, marks: {}, episodes: questions} : {...common, batch, marks: batch === 'b01' ? marks : {}, episodes: ['e01', 'e02'].map(episode)}});
    });
    await page.goto('about:blank');
    await page.goto('https://asgracing.ru/moderation/#judging');
    const judging = page.locator('#judging'), shown = value => judging.locator('h1').filter({hasText: value}).waitFor();
    await judging.locator('.torules').filter({hasText: 'Правила контактов · 2'}).click();
    await shown('1. Первый вопрос');
    await judging.locator('.list [data-q=p02]').click();
    await judging.locator('[data-a=other]').click();
    await judging.locator('.edit textarea').fill('Недописанное');
    await judging.locator('[data-card]').click();
    await shown('Эпизод 2');
    assert.equal(await judging.locator('.batches select').inputValue(), 'b01', 'the batch of the example is open');
    assert.equal(await judging.locator('[data-ask]').count(), 0, 'the question would tell the decision of another judge');
    marks = {e02: {last: 1, decision, history: [decision]}};
    await page.clock.fastForward(31000);
    await judging.locator('[data-ask]').filter({hasText: 'Вопрос с примером'}).click();
    await shown('2. Вопрос с примером');
    assert.equal(await judging.locator('.edit textarea').inputValue(), 'Недописанное', 'the text waits for the judge');
  },
  async 'judging: every proposal has a tick and any decision takes a comment'({open}) {
    const {page} = await open('/moderation/', {admin: true});
    const sent = [], marks = {}, headers = {'access-control-allow-origin': 'https://asgracing.ru', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': 'content-type,x-csrf-token'};
    const side = {speed: 100}, episode = id => ({id, race: 'a'.repeat(64), t: 60, lap: 1, server: 'hourly', track: 'monza', front: 11, back: 22, force: 1, facts: {cost_front: side, cost_back: side}});
    const blame = {fault: 22, rule: '2.2', penalty: '5s', why: ['Причина'], confidence: 0.9}, nobody = {fault: null, penalty: null, why: ['Причина'], confidence: 0.6};
    await page.route('**/v1/moderation/judging**', route => {
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers});
      if (/fragments|maps/.test(request.url())) return route.fulfill({status: 404, json: {}, headers});
      if (request.method() === 'POST') {
        const mark = request.postDataJSON();
        sent.push(mark);
        const decision = {...mark, by: 'drv_f46727fa9e5b', at: 1};
        marks[mark.episode] = {last: sent.length, decision, history: [decision]};
      }
      const both = {e01: blame, e02: blame, e03: blame};
      return route.fulfill({headers, json: {batch: 'b01', batches: ['b01'], hidden: [], people: {}, marks, rules: {version: '1', names: {2.2: 'Правило'}, penalties: {asg: {}}},
        script: both, claude: both, codex: {e01: nobody, e02: nobody, e03: nobody}, episodes: ['e01', 'e02', 'e03'].map(episode)}});
    });
    await page.goto('about:blank');
    await page.goto('https://asgracing.ru/moderation/#judging');
    const judging = page.locator('#judging'), note = judging.locator('.note textarea'), shown = number => judging.locator('h1').filter({hasText: 'Эпизод ' + number}).waitFor();
    await shown(1);
    assert.deepEqual(await judging.locator('.tick').evaluateAll(all => all.map(button => button.getAttribute('aria-label'))), ['Верно у скрипта', 'Верно у Claude', 'Верно у Codex']);
    await judging.locator('.tick[data-a=script]').click();
    await shown(2);
    await note.fill('Почему никто не виноват');
    await judging.locator('[data-a=incident]').click();
    await shown(3);
    assert.equal(await note.inputValue(), '', 'the comment stays with its episode');
    await note.fill('Начал писать');
    await judging.locator('[data-a=change]').click();
    assert.equal(await judging.locator('form textarea').inputValue(), 'Начал писать', 'the text moves to the form');
    await judging.locator('.tick[data-a=codex]').click();
    await page.waitForFunction(() => document.querySelector('#judging .tick[data-a=codex]').getAttribute('aria-pressed') === 'true');
    assert.deepEqual(sent.map(mark => [mark.episode, mark.answer, mark.source, mark.comment]), [['e01', 'confirm', 'both', ''], ['e02', 'incident', undefined, 'Почему никто не виноват'], ['e03', 'confirm', 'codex', 'Начал писать']]);
    await judging.locator('.filters [data-f=all]').click();
    await judging.locator('.list [data-e=e01]').click();
    await shown(1);
    assert.deepEqual(await judging.locator('.tick').evaluateAll(all => all.map(button => button.getAttribute('aria-pressed'))), ['true', 'true', 'false'], 'equal proposals are ticked together');
  },
  async 'admin: ban with a term'({open}) {
    const {page, writes} = await open('/moderation/', {admin: true});
    await page.locator('#moderation-search').fill('Pilot');
    await page.locator('.moderation-result').first().click();
    await page.locator('#moderation-reason').selectOption({index: 1});
    await page.locator('#moderation-comment').fill('Проверка сборки сайта на подставных данных');
    await page.locator('#moderation-submit').click();
    assert.match(await page.locator('#moderation-message').innerText(), /Выберите срок бана/);
    assert.equal(await page.locator('#moderation-ban-days').isVisible(), false, 'the days are asked only when they are needed');
    await page.locator('#moderation-ban-term').selectOption('custom');
    await page.locator('#moderation-ban-days').fill('21');
    await page.locator('#moderation-submit').click();
    assert.match(await page.locator('dialog[open], [role=dialog]').filter({visible: true}).first().innerText(), /бан на 21 день/);
    await confirm(page);
    await page.waitForTimeout(500);
    const sent = writes.find(write => write.path === '/v1/moderation/commands');
    assert.equal(JSON.parse(sent.body).ban_days, 21, 'the term is sent');
  },
  async 'admin: number request'({open}) {
    const {page, writes} = await open('/moderation/', {admin: true});
    await page.locator('[data-mod-view]').filter({hasText: 'номера'}).click();
    await page.locator('.moderation-submit').filter({visible: true, hasText: 'Подтвердить'}).click();
    await confirm(page);
    await page.waitForTimeout(500);
    assert.ok(writes.some(write => /race-number-requests\/.+\/approve/.test(write.path)), 'the approval is sent');
  },
  async 'admin: the names tab shows how many requests wait'({open}) {
    const {page, writes, settle} = await open('/moderation/', {admin: true});
    const tab = page.locator('[data-mod-view=names]');
    assert.equal(await text(tab), 'Игровые имена · 2', 'the number is there before the tab is opened');
    let left = 1, more = false;
    await page.route('**/v1/moderation/driver-name-requests?offset=0', async route => {
      const rows = Array.from({length: left}, (_, index) => ({requestId: 'left_' + index, publicId: 'drv_00000000000a', current: 'Pilot', pending: {first: 'New', last: 'Name', code: 'NEW'},
        version: 1, canReview: true, similarCount: 0, similar: []}));
      await route.fulfill({json: {rows, more}, headers: {'access-control-allow-origin': 'https://asgracing.ru', 'access-control-allow-credentials': 'true'}});
    });
    const names = page.locator('.driver-names'), shown = label => page.waitForFunction(label => document.querySelector('[data-mod-view=names]').textContent === label, label);
    await tab.click();
    await shown('Игровые имена · 1');
    left = 0;
    await names.locator('[data-name=approve]').first().click();
    await confirm(page);
    await shown('Игровые имена');
    assert.ok(writes.some(write => /driver-name-requests\/.+\/approve/.test(write.path)), 'the approval is sent');
    left = 50;
    more = true;
    await names.locator('[data-name=refresh]').click();
    await shown('Игровые имена · 50+');
    await settle();
  },
  async 'admin: operations open on clubs, without the form of Hourly'({open}) {
    const {page, state} = await open('/portal-ops/', {admin: true});
    await page.locator('#portal-panel-clubs').waitFor();
    assert.equal(await page.locator('[data-panel=clubs]').getAttribute('aria-selected'), 'true');
    assert.equal(await page.locator('[data-panel=hourly], #portal-panel-hourly').filter({visible: true}).count(), 0);
    await page.locator('.control-ops-toolbar button').filter({visible: true, hasText: 'Журнал операций'}).click();
    await page.locator('.control-ops-toolbar [data-panel=clubs]').click();
    await page.locator('#portal-panel-clubs').waitFor();
    assert.ok(state.requests.some(request => JSON.stringify(request).includes('/v1/portal-ops/clubs-teams')));
    assert.ok(!state.requests.some(request => JSON.stringify(request).includes('/v1/portal-ops/hourly/')), 'the schedule for editing is not requested');
  },
  async 'guest: the page of crews leads to the calendar'({open}) {
    const {page} = await open('/hourly/team/?event=old&lang=ru');
    await page.waitForURL(url => url.pathname === '/hourly/');
    assert.equal(await page.locator('form').filter({hasText: /экипаж/i}).count(), 0);
  },
  async 'guest: laps and sectors in the window of a race'({open}) {
    const {page} = await open(race);
    await page.locator('[data-page-race]').first().click();
    const lap = page.locator('#v2-modal[open] .stand-lap').first(), laps = page.locator('#v2-modal .stand-splits');
    await lap.click();
    assert.match(await text(laps.first()), /\d\d\.\d{3}/);
    await lap.click();
    assert.equal(await laps.count(), 0);
  },
  async 'admin and guest: recording of a race in its window'({open}) {
    const {page} = await open(race, {admin: true});
    await page.locator('[data-page-race]').first().click();
    const button = page.locator('#v2-modal[open] .race-share + .race-replay-open');
    await button.waitFor();
    assert.equal(await text(button), 'Запись повтора гонки');
    assert.match(await button.getAttribute('href'), /^https:\/\/auth\.asgracing\.ru\/v1\/asg-replay\/\?race=[a-f0-9]{64}$/);
    const guest = await open(race);
    await guest.page.locator('[data-page-race]').first().click();
    await guest.page.locator('#v2-modal[open] .race-copy-link').waitFor();
    await guest.settle();
    assert.equal(await guest.page.locator('.race-replay-open').count(), 0);
  },
  async 'guest: best laps have a filter by session'({open}) {
    const {page} = await open('/');
    await page.locator('[data-ranking-nav=bestlaps]').first().evaluate(node => node.click());
    await page.locator('#v2-lap-session').waitFor();
    assert.equal(await page.locator('#v2-lap-session option').count(), 4);
  },
  async 'guest: breakdown of the Safety Rating in a race and in a profile'({open}) {
    const {page} = await open(race);
    await page.locator('[data-page-race]').first().click();
    const protocol = page.locator('#v2-modal[open]');
    await protocol.waitFor();
    await protocol.locator('button.sr-episode-open').first().click();
    assert.match(await text(page.locator('dialog.sr-breakdown[open]')), /SR/);
    const profile = (await open(driver)).page;
    await profile.locator('#profile-tab-sr').click();
    assert.ok((await text(profile.locator('#profile-sr-breakdown'))).length > 60, 'the breakdown has lines');
  },
  async 'guest: weather forecast of a race'({open}) {
    const {page} = await open('/hourly/');
    await page.locator('[data-page-weather]').filter({visible: true}).first().click();
    await page.locator('details.weather-forecast summary').filter({visible: true}).first().click();
    await page.locator('.weather-forecast .wx-tabs button').filter({visible: true}).first().waitFor();
  },
  async 'guest: explanations of ELO and SR'({open}) {
    const {page} = await open('/');
    for (const [kind, words] of [['elo', /Бронза/], ['safety', /круг/]]) {
      await page.locator(`#v2-intro-note a[data-modal=${kind}]`).first().evaluate(node => node.click());
      // The dialog opens before its explanation has finished loading.
      const dialog = page.locator('dialog[open]').first();
      await dialog.filter({hasText: words}).waitFor({state: 'visible'});
      assert.match(await text(dialog), words);
      await page.keyboard.press('Escape');
    }
  },
  async 'admin: appeals of the Safety Rating'({open}) {
    const {page} = await open('/moderation/', {admin: true});
    await page.locator('[data-sr-nav]').filter({visible: true}).first().click();
    await page.waitForURL('**/moderation/?tab=sr');
  },
  async 'admin: every section of moderation fills the screen, without the list of reports'({open}) {
    for (const section of ['board', 'sanctions', 'numbers', 'journal']) {
      const {page} = await open('/moderation/#' + section, {admin: true});
      const state = await page.evaluate(() => ({
        reports: !!document.querySelector('#report-section'),
        gap: document.querySelector('.center-column').getBoundingClientRect().bottom - document.querySelector('#moderation-workspace').getBoundingClientRect().bottom,
      }));
      assert.equal(state.reports, false, section + ': the list of reports has its own page');
      assert.ok(state.gap < 10, `${section}: ${state.gap} pixels below are empty`);
    }
  },
  async 'case: empty calendar'({open}) { await open('/hourly/', {data: 'emptyCalendar'}); await open('/', {data: 'emptyCalendar'}); },
  async 'case: servers do not answer'({open}) {
    const {page} = await open('/servers/', {data: 'serversOff'});
    assert.ok((await text(page.locator('main'))).length > 100, 'the page is not empty');
  },
  async 'case: sport data does not answer'({open}) { for (const path of ['/', race, driver]) await open(path, {data: 'sportOff'}); },
};

const browser = await launch();
let failed = 0;
await inParallel(Object.entries(actions).filter(([name]) => name.includes(only)), 6, async ([name, action]) => {
  const opened = [];
  const open = async (path, {admin = false, mobile = false, data, at = time} = {}) => {
    const writes = [];
    const state = await openPage(browser, path, {release, time: at, mobile, recording: data ? cases[data](recording) : recording, fake: (admin ? signedIn : visitor)(at, writes, recording)});
    state.page.setDefaultTimeout(6000);
    opened.push(state);
    return {page: state.page, writes, state, settle: () => settle(state)};
  };
  try {
    await action({open});
    const errors = opened.flatMap(state => state.errors.filter(error => !error.startsWith('console:')));
    assert.deepEqual(errors, [], 'errors of scripts');
    console.log('ok  ', name);
  } catch (error) {
    failed++;
    console.log('FAIL', name, '—', error.message.replace(/\u001b\[\d+m/g, '').split('\n').slice(0, 5).join(' ').slice(0, 330));
  }
  await Promise.all(opened.map(state => state.context.close()));
});
await browser.close();
console.log(`Actions ${Object.keys(actions).length}, failed ${failed}`);
process.exitCode = failed ? 1 : 0;
