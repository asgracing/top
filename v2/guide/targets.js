import {limits} from './route.js';

const one = selector => document.querySelector(selector);
export const row = '#v2-rating-table tr[data-row]:not([data-row=""])';
export const phone = () => matchMedia('(max-width:600px)').matches;

export function serverCard() {
  const list = [...document.querySelectorAll('.server-directory-card.is-online:not(.is-sr-blocked)')];
  const open = list.filter(card => requirements(card)?.sr === 0);
  return open.find(item => /sr gainer/i.test(item.querySelector('.server-directory-name')?.textContent)) || open[0] || list[0];
}

function requirements(server) {
  return limits(server?.querySelector('.server-directory-access')?.textContent);
}

export const raceLimits = () => limits(one('#v2-modal[open] .race-summary > div:nth-child(3) b')?.textContent);

export function targets(step, phase, pageHref) {
  let focus = step.focus;
  if (step.nav) {
    if (phone() && !phase) focus = '#v2-menu-trigger';
    else if (phase === 2) focus = '[data-ranking-nav="leaderboard"]';
    else if (step.nav === 'stats') focus = '#v2-stats-navigation summary';
    else focus = '.navigation a[href="' + pageHref(step.nav) + '"]';
  }
  const target = step.id === 'practice' ? serverCard() : one(focus);
  return {target, action: step.action ? one(step.action) : target};
}

export function copyFor(step, phase, target, signedIn, t) {
  const ui = {...step};
  if (step.nav && phone() && !phase) {
    ui.burger = true;
    ui.title = t('Открой меню', 'Open the menu');
    ui.hint = t('Нажми на три полоски вверху.', 'Tap the three lines at the top.');
    ui.next = t('Меню', 'Menu');
  } else if (phase === 2) {
    ui.title = t('Выбери «Рейтинг»', 'Choose Rankings');
    ui.hint = t('Здесь можно найти пилота по нику.', 'Look up a driver by name here.');
    ui.next = t('Рейтинг', 'Rankings');
  }
  if (step.id === 'practice' && requirements(target)?.sr === 0) {
    ui.title = t('Сервер для новичка', 'Practice server');
    ui.hint = t('SR 0 — можно без рейтинга ASG. Проверь требование SA и нажми на карточку.', 'SR 0 means no ASG rating is needed. Check the SA requirement and tap the card.');
  }
  if (step.id === 'entry' && !raceLimits()) ui.extra = null;
  if (step.id === 'safety' && !one('.achievement-summary')) ui.extra = null;
  if (step.id === 'connect' && signedIn) ui.hint = t('В мультиплеере ACC ищи ASG Racing. В этой карточке видны параметры сессии.', 'Find ASG Racing in ACC multiplayer. This card shows session details.');
  if (step.id === 'finish' && signedIn) ui.hint = t('Открой меню с твоим именем и выбери «Профиль пилота».', 'Open the menu with your name and choose Driver profile.');
  if (step.id === 'laps' && target?.querySelector('select')?.options.length < 2) {
    ui.hint = t('По мере участия в гонках здесь появятся лучшие круги по трассам.', 'Your best lap times will appear here as you race.');
  }
  if (step.id === 'results' && !target?.querySelector('.cup-shelf button')) {
    ui.hint = t('Вверху профиля — имя пилота и его результаты.', 'Find the driver’s name and results at the top of the profile.');
  }
  return ui;
}
