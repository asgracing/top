// Two sections of the support page: what a subscription adds to the telemetry and to the "Track of the week".
// The rules themselves live on the server: asg-auth/track_week_votes.py and the telemetry service.
import {isEnglish, tr} from '../../ui/format.js';

const telemetryLevels = () => [
  ['Supporter', '#b5d6ee', tr('Сравни траектории', 'Compare racing lines'), tr(
    'Наложи две траектории на схему трассы. В личном архиве остаётся до 10 лучших кругов на каждую машину и трассу. Из своих повторов .rpy можно загрузить ещё 10. В гонках за 30 дней открыт любой твой круг, а не только лучший.',
    'Overlay two racing lines. Keep up to 10 best laps per car and track, plus 10 from your own .rpy replays. Open any of your race laps from the last 30 days, not only the best one.')],
  ['VIP', '#f6c76a', tr('Посмотри проезд', 'Replay the lap'), tr(
    'Следи за двумя машинами в движении и точками торможения. Открыты все записанные личные круги и доступные круги из любых гонок. Любой твой круг в гонках за 180 дней. Из повторов .rpy — до 30 кругов на машину и трассу.',
    'Watch two cars and their braking points. Browse all recorded personal laps and available laps from any race. Open any of your race laps from the last 180 days. Import up to 30 laps per car and track from .rpy replays.')],
  ['PRO', '#c4adff', tr('Разбери поворот', 'Review each corner'), tr(
    'Сравни торможение, скорость в апексе и выход с эталоном. Получи подсказки для поворота. Эталон зависит от трассы и машины. Любой круг любого пилота в гонках за 180 дней. Из повторов .rpy — до 100 кругов на машину и трассу.',
    'Compare braking, apex speed and exit with a reference lap. Get corner tips where a reference is available. Open any race lap of any driver from the last 180 days. Import up to 100 laps per car and track from .rpy replays.')],
];

function section(id, eyebrow, title, intro, body) {
  const node = document.createElement('section');
  node.id = id;
  node.className = 'section';
  node.innerHTML = `<div class="section-intro"><div><p class="eyebrow">${eyebrow}</p><h2>${title}</h2></div><p>${intro}</p></div>${body}`;
  return node;
}

function enlarge(picture) {
  const dialog = document.createElement('dialog');
  dialog.className = 'telemetry-zoom';
  dialog.setAttribute('aria-label', picture.alt);
  dialog.innerHTML = `<button type="button">${tr('Закрыть ×', 'Close ×')}</button>`;
  dialog.append(picture.cloneNode());
  dialog.onclick = event => { if (event.target === dialog || event.target.closest('button')) dialog.close(); };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}

export function telemetrySection() {
  const cards = telemetryLevels().map(([name, color, title, detail], index) => `<article style="--accent:${color}">
    <button type="button" aria-haspopup="dialog"><img loading="lazy" src="/telemetry/demo37/${index + 1}.jpg" alt="${title}"><span>↗</span></button>
    <div><b>${name}</b><h3>${title}</h3><p>${detail}</p></div></article>`).join('');
  const node = section('telemetry', tr('Телеметрия · Monza', 'Telemetry · Monza'),
    tr('Где ты теряешь<br><em>время на круге?</em>', 'Where do you<br><em>lose time?</em>'),
    tr('Бесплатно после входа через Steam и привязки пилота. Смотри скорость, газ, тормоз, руль и передачи по участкам. До 3 лучших кругов на каждой трассе остаются в архиве, ещё 3 можно загрузить из своих повторов ACC (.rpy). Сравнение в своих гонках доступно 30 дней.',
      'Link your Steam profile for free speed, throttle, brake, steering and gear charts. Keep up to 3 best laps per track, plus 3 from your own ACC replays (.rpy), and compare laps in your races for 30 days.'),
    `<div class="telemetry-cards">${cards}</div><a class="button primary" href="/telemetry/">${tr('Выбрать круг', 'Choose lap')} →</a>
    <small>${tr('На снимках показаны демонстрационные круги.', 'Screenshots use demo laps.')}</small>`);
  node.addEventListener('click', event => {
    const button = event.target.closest('.telemetry-cards button');
    if (button) enlarge(button.querySelector('img'));
  });
  return node;
}

// The level of a subscription gives as many votes a week as its number in the list.
const voteLevels = [['Supporter', 'cota', '#b5d6ee'], ['VIP', 'silverstone', '#f6c76a'], ['PRO', 'suzuka', '#c4adff']];
const voteWord = count => isEnglish() ? (count === 1 ? 'vote' : 'votes') : count === 1 ? 'голос' : 'голоса';

export function trackWeekSection() {
  const cards = voteLevels.map(([name, track, color], index) => `<article style="--accent:${color}">
    <img loading="lazy" alt="" src="/assets/v2-light/tracks/${track}-960.webp"><h3>${name}</h3>
    <p class="track-votes-count"><b>${index + 1}</b> ${voteWord(index + 1)}</p>
    <p>${tr(`Каждую неделю, до +${index + 1}% к шансу трассы`, `Every week, up to +${index + 1}% to the chance of a track`)}</p></article>`).join('');
  return section('track-week', tr('Трасса недели · Supporter и выше', 'Track of the week · Supporter and above'),
    tr('Голосуй за трассу.<br><em>Меняй шансы рулетки.</em>', 'Vote for a track.<br><em>Change the odds.</em>'),
    tr('Каждую неделю рулетка выбирает трассу для сервера «Трасса недели». Голос добавляет выбранной трассе 1% шанса. Отдай все голоса одной трассе или раздели между несколькими и меняй выбор до воскресенья, 18:50 МСК.',
      'Every week a draw picks the track for the Track of the week server. A vote adds 1% to the chance of a track. Give all votes to one track or split them, and change your choice until Sunday, 18:50 MSK.'),
    `<div class="track-votes">${cards}</div><div class="track-votes-foot"><p>${
      tr('Все голоса вместе дают не больше половины шанса, поэтому выпасть может любая трасса. Если голосов больше 50, каждый весит чуть меньше 1%.',
        'All votes together make up at most half of the chance, so any track can win. With more than 50 votes each one weighs slightly less than 1%.')
    }</p><a class="button primary" href="${isEnglish() ? '/en' : ''}/servers/track-week/">${tr('Проголосовать', 'Vote')} →</a></div>`);
}

/** The line about the votes in the list of a plan. */
export function votesOfPlan(tier) {
  const count = voteLevels.findIndex(([name]) => name.toLowerCase() === tier) + 1;
  return tr(`${count} ${voteWord(count)} за «Трассу недели»`, `${count} ${voteWord(count)} for the Track of the week`);
}

/** The profile example above grows while it loads, so the page keeps the section of the address in view until the visitor moves. */
export function holdAtSection(content) {
  const wanted = location.hash.slice(1), target = ['telemetry', 'track-week'].includes(wanted) && content.querySelector('#' + wanted);
  if (!target) return;
  const stopped = new AbortController(), jump = () => target.scrollIntoView({block: 'start', behavior: 'instant'});
  const observer = new ResizeObserver(jump);
  observer.observe(content);
  jump();
  const stop = () => { observer.disconnect(); stopped.abort(); };
  for (const type of ['wheel', 'touchmove', 'keydown', 'pointerdown', 'hashchange']) addEventListener(type, stop, {once: true, passive: true, signal: stopped.signal});
  setTimeout(stop, 6000);
}
