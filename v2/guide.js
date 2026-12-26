import {siteState} from '../src/data/site-state.js';
import {pageHref, screen, text as t} from './page-tools.js';
import {createPanel} from './guide/panel.js';
import {itinerary} from './guide/route.js';
import {copyFor, phone, raceLimits, row, serverCard, targets} from './guide/targets.js';

const {steps, branches} = itinerary(t);
const route = new Map([...steps, ...branches].map(step => [step.id, step]));
const pages = {home: '', hourly: 'hourly/', servers: 'servers/', driver: 'driver/'};
const one = selector => document.querySelector(selector);
const visible = element => Boolean(element?.isConnected && element.getClientRects().length);
const mobileMenu = () => one('#v2-mobile-menu:popover-open');
const dialog = () => one('#v2-modal[open]');
const key = ({id, phase}) => id + (phase || '');
const read = token => {
  const [, id, stage] = /^([a-z]+)([12]?)$/.exec(token) || [];
  const step = route.get(id);
  if (!step || (stage && !step.nav) || (stage === '2' && id !== 'ranking')) return null;
  return {id, phase: Number(stage) || 0};
};
let stop;

// A cross-page move carries only allowlisted step names. No driver, search or rating is stored.
export function openGuide() {
  const hash = location.hash;
  const trail = hash.startsWith('#tour-') ? hash.slice(6).split('.').slice(-32).map(read).filter(Boolean) : [];
  const first = trail.pop() || {id: 'start', phase: 0};
  if (route.get(first.id).screen !== screen || location.pathname !== pageHref(pages[screen])) return;
  if (hash === '#tour' || hash.startsWith('#tour-')) history.replaceState(history.state, '', location.pathname + location.search);
  stop?.();
  const aborter = new AbortController();
  const {signal} = aborter;
  const ui = createPanel(t, steps, signal, dispatch);
  const launcher = one('[data-tour-start]');
  const modal = one('#v2-modal');
  const menuButton = one('#v2-menu-trigger');
  const stats = one('#v2-stats-navigation');
  let step, phase, target, action, menu = false, invoking = false, pending = false, failed = false;
  let timer, frame, clickSent, lastRow, searchReady = 0, lastWidth = innerWidth;
  const state = () => ({id: step.id, phase});
  const on = (node, event, fn, opts = {}) => node?.addEventListener(event, fn, {...opts, signal});
  const changes = new MutationObserver(schedule);
  function schedule() {
    if (frame || signal.aborted) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (menu || signal.aborted) return;
      // A slow profile can arrive after Retry is shown. Resume from the DOM
      // without replaying the click or opening a dialog the pilot has closed.
      if (failed) {
        if (step.modal && !dialog()) return;
        if (!visible(targets(step, phase, pageHref).target)) return;
        failed = false;
      }
      sync();
    });
  }
  function press(element) {
    invoking = true;
    try { element?.click(); }
    finally { invoking = false; }
  }
  function shutdown(restore = true) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    changes.disconnect();
    aborter.abort();
    stop = null;
    launcher?.setAttribute('aria-expanded', 'false');
    if (mobileMenu()) mobileMenu().hidePopover();
    if (stats) stats.open = false;
    if (dialog() && step?.modal) modal.close();
    if (restore) (visible(launcher) && step.id === 'start' ? launcher : one('#v2-profile-trigger'))?.focus({preventScroll:true});
  }
  stop = shutdown;
  function navigate(next) {
    const page = route.get(next.id).screen;
    const destination = new URL(pageHref(pages[page]), location.origin);
    if (page === 'driver') {
      const link = one('#v2-modal[open][data-kind="driver"] a.button.primary');
      if (!link || link.origin !== location.origin || link.pathname !== destination.pathname || !link.search) return unavailable();
      destination.search = link.search;
    }
    destination.hash = 'tour-' + [...trail, next].slice(-32).map(key).join('.');
    shutdown(false);
    location.assign(destination.href);
  }
  function draw(notice) {
    const copy = copyFor(step, phase, target, siteState().auth?.authenticated, t);
    ui.show(step, copy, {menu, target, action, phase, back: trail.length > 0, ratings: raceLimits(),
      notice: notice || (failed ? t('Данные пока недоступны. Повтори или пропусти этот шаг.', 'No data yet. Retry or skip this step.') :
        pending ? t('Загружаем данные…', 'Loading…') : ''), waiting: pending, error: failed});
  }
  function unavailable() {
    pending = false;
    failed = true;
    target = action = null;
    if (!menu) draw();
  }
  function loading() {
    if (pending) return;
    pending = true;
    target = action = null;
    draw();
    clearTimeout(timer);
    timer = setTimeout(unavailable, 8500);
  }
  // Only the real read-only controls are invoked: details, a server, a row or a profile tab.
  function sync(force = false) {
    if (signal.aborted || menu) return;
    if (step.modal && !dialog() && !clickSent) {
      const opener = step.modal === 'event' ? one('.hero-event [data-page-event]') :
        step.modal === 'server' ? serverCard() : (lastRow?.isConnected ? lastRow : one(row));
      if (!opener) return loading();
      clickSent = true;
      press(opener);
    }
    if (step.id === 'safety' && one('#profile-tab-sr[aria-selected="false"]')) press(one('#profile-tab-sr'));
    if (step.id === 'history' && one('#profile-tab-races[aria-selected="false"]')) press(one('#profile-tab-races'));
    const found = targets(step, phase, pageHref);
    if (!visible(found.target) || (step.modal && !dialog())) return loading();
    if (!force && !pending && target === found.target && action === found.action) return;
    const keep = !force && !pending && target?.isConnected;
    target = found.target;
    action = found.action;
    pending = false;
    clearTimeout(timer);
    if (keep || (step.id === 'laps' && ui.host.isConnected && ui.host.dataset.step === 'laps' && !force)) {
      ui.place(step, target, action, phase, step.id === 'find');
    } else draw();
  }
  function enter(next, save = true) {
    if (!next) return shutdown();
    if (save && step) trail.push(state());
    const change = route.get(next.id);
    if (change.screen !== screen) return navigate(next);
    clearTimeout(timer);
    if (step?.modal !== change.modal && dialog()) modal.close();
    menu = pending = failed = clickSent = false;
    target = action = null;
    step = change;
    phase = next.phase || 0;
    const wantMenu = step.nav && phone() && phase > 0;
    if (!wantMenu && mobileMenu()) mobileMenu().hidePopover();
    if (wantMenu && !mobileMenu()) {
      window.scrollTo({top:0, behavior:'instant'});
      press(menuButton);
    }
    if (stats) stats.open = phase === 2;
    if (['find','open','scores'].includes(step.id) && !dialog()) {
      if (one('#v2-rating-table').dataset.view !== 'leaderboard') press(one('#v2-tab-rating'));
      one('#v2-ranking').scrollIntoView({block:'center', behavior:'instant'});
    }
    sync(true);
  }
  function jump(id) {
    enter({id, phase: 0});
  }
  function advance() {
    if (step.nav && phone() && phase === 0) return enter({id:step.id, phase:1});
    if (step.id === 'ranking' && phase !== 2) return enter({id:step.id, phase:2});
    if (step.id === 'find') {
      if (!lastRow?.isConnected || !lastRow.matches(row)) lastRow = one(row);
      if (!lastRow || performance.now() < searchReady) {
        ui.message(t('Подожди загрузки или уточни ник пилота.', 'Wait for results or try a different name.'));
        return;
      }
    }
    const index = steps.findIndex(item => item.id === (step.parent || step.id));
    const next = steps[index + 1];
    if (!next) return shutdown();
    jump(next.id);
  }
  function back() {
    if (menu) {
      menu = false;
      if (!failed) sync(true);
      if (pending || failed) draw();
      return;
    }
    const prev = trail.pop();
    if (!prev) return shutdown();
    // A new home page has no selected driver. Let the visitor pick again instead of opening another profile.
    if ((screen === 'driver' && prev.id === 'open') || (screen !== 'driver' && route.get(prev.id).screen === 'driver')) {
      while (['find','scores','open'].includes(trail.at(-1)?.id)) trail.pop();
      return enter({id:'find'}, false);
    }
    enter(prev, false);
  }
  function dispatch(id) {
    if (id === 'exit') return menu ? back() : shutdown();
    if (id === 'back' || id === 'return') return back();
    if (id === 'menu' || id === 'chapters') {
      if (menu) return back();
      menu = true;
      return draw();
    }
    if (id === 'reset') {
      trail.length = 0;
      ui.clear();
      return enter({id:'start'}, false);
    }
    if (id === 'skip') {
      const skip = {grid:'servers', entry:'servers', check:'session', session:'servers', practice:'ranking', connect:'ranking',
        scores:'find', open:'find', results:'finish', stats:'laps', laps:'history', history:'finish', safety:'finish', awards:'finish'};
      if (!skip[step.id]) return shutdown();
      return jump(skip[step.id]);
    }
    if (id === 'retry') {
      if (dialog()) modal.close();
      if (step.id === 'find' || step.modal === 'driver') press(one('#v2-tab-rating'));
      return enter(state(), false);
    }
    if (id.startsWith('go-')) {
      // A chapter shortcut skips an intermediate page used only to point out a menu link.
      const name = id.slice(3);
      const chapter = route.get(name);
      if (name === 'open' && screen === 'driver') return jump('results');
      if (chapter.nav && chapter.screen !== screen) return jump(steps[steps.indexOf(chapter) + 1].id);
      return jump(name);
    }
    if (id === 'next' && !pending && !failed) advance();
  }

  function click(event) {
    const el = event.target;
    if (invoking || event.composedPath().includes(ui.host)) return;
    if (el.closest('.asg-legal-banner, .asg-legal-modal, [data-cookie-settings]')) return;
    if (!menu && !pending && !failed) {
      if (step.id === 'find' && el.closest('#v2-search, .search, [data-table-retry]')) return;
      if (step.id === 'laps' && el.closest('.is-lap select')) return;
      if ((step.id === 'connect' && el.closest('.server-signin-link')) || (step.id === 'finish' && el.closest('#v2-profile-trigger'))) {
        shutdown(false);
        return;
      }
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (menu || pending || failed) return;
    if (el.closest('.modal-close')) return back();
    if (step.id === 'find' && el.closest(row)) {
      lastRow = el.closest(row);
      return advance();
    }
    if (step.id === 'scores' && el.closest('.driver-status-row [data-rating]')) {
      const elo = el.closest('[data-rating]').dataset.rating === 'elo';
      ui.message(elo ? t('Результат против сильных соперников сильнее влияет на ELO.', 'Your result against stronger opponents affects ELO.') :
        t('Чистые гонки повышают SR. Сравни его с допуском на сервер.', 'Clean races raise SR. Compare it with the server requirement.'),
        elo ? t('ELO · мастерство', 'ELO · skill') : t('SR · безопасность', 'SR · safety'));
      return;
    }
    if ((step.tap || step.nav || step.action) && action?.contains(el)) return advance();
    if (el.closest('[data-page-join]')) ui.message(t('Голос не отправлен. Выйди из путеводителя, чтобы проголосовать.', 'No vote was sent. Exit the guide to vote.'));
  }
  function keydown(event) {
    const el = event.composedPath()[0];
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      return dispatch('exit');
    }
    if (event.key === 'Tab') {
      const controls = ui.controls();
      if (!menu && target) {
        const input = step.id === 'find' ? one('#v2-search') : step.id === 'laps' ? one('.is-lap select') : null;
        if (visible(input) && !input.disabled) controls.unshift(input);
        if (step.id === 'scores') controls.unshift(...target.querySelectorAll('[data-rating]'));
      }
      event.preventDefault();
      const i = controls.indexOf(el);
      controls[(i + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus({preventScroll:true});
      return;
    }
    if (event.key === 'Enter' && el.id === 'v2-search') {
      event.preventDefault();
      return dispatch('next');
    }
    if (menu || el.matches('input, select, textarea')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || (event.key === 'Enter' && el.tagName !== 'BUTTON')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return dispatch(event.key === 'ArrowLeft' ? 'back' : 'next');
    }
    if (['PageDown','PageUp','End','Home','ArrowUp','ArrowDown'].includes(event.key) || (event.key === ' ' && el.tagName !== 'BUTTON')) event.preventDefault();
  }
  on(window, 'click', click, {capture:true});
  on(window, 'keydown', keydown, {capture:true});
  on(window, 'input', e => {
    if (e.target.id !== 'v2-search') return;
    lastRow = null;
    searchReady = performance.now() + 275;
    ui.message(step.hint);
  });
  on(window, 'change', e => {
    if (step.id !== 'laps' || !e.target.matches('.is-lap select')) return;
    requestAnimationFrame(() => {
      if (signal.aborted || step.id !== 'laps') return;
      const lap = one('.is-lap .lap-time b')?.textContent;
      const track = one('.is-lap select')?.selectedOptions[0]?.text;
      if (lap && track) ui.message(track + ' · ' + lap);
    });
  });
  on(window, 'resize', () => {
    if (menu || lastWidth === innerWidth) return;
    lastWidth = innerWidth;
    enter(state(), false);
  });
  on(window, 'pagehide', () => shutdown(false));
  on(window, 'hashchange', () => shutdown(false));
  on(modal, 'close', () => {
    if (!modal.open && step.modal && !pending && !failed) shutdown();
  });
  for (const name of ['wheel','touchmove']) on(document, name, e => {
    if (!e.composedPath().includes(ui.host) && !e.target.closest('select')) e.preventDefault();
  }, {capture:true, passive:false});
  // The server grid, ranking rows, and lap selector are replaced by their own controllers.
  for (const node of [one('#v2-rating-table'), one('#page-view'), one('#v2-modal-body'), one('#v2-profile-trigger')]) {
    if (node) changes.observe(node, {childList:true, subtree:true});
  }
  launcher?.setAttribute('aria-expanded', 'true');
  enter(first, false);
}
