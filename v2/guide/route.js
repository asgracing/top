// All copy is local. Race limits and pilot statistics come from the current screen.
export function itinerary(t) {
  const race = {screen: 'hourly', modal: 'event'};
  const card = {screen: 'home', modal: 'driver'};
  const profile = {screen: 'driver'};
  const steps = [
    {id: 'start', screen: 'home', focus: '#v2-welcome-widget summary', tap: true,
      title: t('Первый заезд в ASG', 'Your first ASG race'),
      hint: t('Нажимай на подсвеченные элементы. Можно начать с любого раздела.', 'Tap the highlighted controls. Start with any section.'),
      next: t('Начать', 'Start')},
    {id: 'races', chapter: t('Гонки дня', 'Daily races'), screen: 'home', nav: 'hourly/',
      title: t('Где смотреть расписание', 'Find the schedule'),
      hint: t('Открой «Гонки дня». Сверху увидишь ближайший старт.', 'Open Daily races. The next event is at the top.'),
      next: t('Гонки дня', 'Daily races')},
    {id: 'grid', screen: 'hourly', focus: '.hero-event .page-event-content', end: '.hero-event .page-event-actions', action: '.hero-event [data-page-event]',
      title: t('Как узнать условия', 'Check race details'),
      hint: t('Открой «Подробнее». Кнопка «Я хочу поехать!» не бронирует место.', 'Open Details. Expressing interest does not reserve a spot.'),
      next: t('Подробнее', 'Details')},
    {...race, id: 'entry', focus: '.race-summary',
      title: t('Проходишь по рейтингу?', 'Do you qualify?'),
      hint: t('SA и SR — оценки безопасности. SA смотри в игре, SR — в профиле ASG.', 'Check your SA in ACC and your SR in your ASG profile.'),
      next: t('Этапы гонки', 'Sessions'), extra: ['check', t('Проверить', 'Check')]},
    {...race, id: 'session', focus: '.session-sequence',
      title: t('Когда заходить на сервер', 'When to join'),
      hint: t('В расписании — начало квалификации. Зайди раньше, чтобы пройти практику.', 'The schedule shows qualifying time. Join early for practice.'),
      next: t('К серверам', 'Find servers')},
    {id: 'servers', chapter: t('Серверы', 'Servers'), screen: 'hourly', nav: 'servers/',
      title: t('Найди сервер для тренировки', 'Find a practice server'),
      hint: t('В разделе «Серверы» видны трассы, свободные места и допуск.', 'Open Servers to see tracks, available slots and requirements.'),
      next: t('Серверы', 'Servers')},
    {id: 'practice', screen: 'servers', focus: '.server-directory-card.is-online', tap: true,
      title: t('Выбор сервера', 'Choose a server'),
      hint: t('Сверь SA и SR внизу карточки. Нажми на сервер, чтобы узнать больше.', 'Check SA and SR at the bottom of the card. Select the server for details.'),
      next: t('Открыть сервер', 'View server')},
    {id: 'connect', screen: 'servers', modal: 'server', focus: '.server-signin-card, .server-parameter-row',
      title: t('Как выйти на трассу', 'Join the track'),
      hint: t('В мультиплеере ACC ищи ASG Racing. Вход через Steam откроет карту на сайте.', 'Search for ASG Racing in ACC multiplayer. Sign in with Steam to see the map.'),
      next: t('К рейтингу', 'Rankings')},
    {id: 'ranking', chapter: t('Рейтинг', 'Rankings'), screen: 'servers', nav: 'stats',
      title: t('Где найти пилота', 'Find a driver'),
      hint: t('Открой «Статистика» и выбери «Рейтинг».', 'Open Statistics and select Rankings.'),
      next: t('Статистика', 'Statistics')},
    {id: 'find', screen: 'home', focus: '#v2-ranking .table-tools', end: '#v2-rating-table tbody tr', action: '#v2-rating-table tr[data-row]:not([data-row=""])',
      title: t('Найди пилота по нику', 'Search by name'),
      hint: t('Введи ник или нажми на первую строку, чтобы открыть карточку пилота.', 'Enter a name or tap the first row to open a driver card.'),
      next: t('Открыть карточку', 'Driver card')},
    {...card, id: 'scores', focus: '.driver-status-row',
      title: t('Два рейтинга пилота', 'Two driver ratings'),
      hint: t('ELO — мастерство в гонках. SR — безопасность на трассе. Нажми на любой рейтинг.', 'ELO measures race performance. SR measures safety. Tap either rating.'),
      next: t('Где профиль?', 'Find profile')},
    {...card, id: 'open', chapter: t('Профиль пилота', 'Driver profile'), focus: '#v2-modal-body a.button.primary', tap: true,
      title: t('Открой полный профиль', 'Open the full profile'),
      hint: t('Внутри — история гонок, лучшие круги и достижения.', 'See race history, best laps and achievements.'),
      next: t('Профиль пилота', 'Driver profile')},
    {...profile, id: 'results', focus: '.profile-identity', end: '.cup-shelf',
      title: t('Последние финиши', 'Recent finishes'),
      hint: t('Цифры у имени — места в последних гонках. Рядом — позиция в рейтинге и кубки.', 'The numbers by the name show recent finishes. Look here for rank and trophies.'),
      next: t('К лучшему кругу', 'Best lap'), extra: ['stats', t('Статистика', 'Statistics')]},
    {...profile, id: 'laps', focus: '.page-lap-card.is-lap',
      title: t('Лучший круг на трассе', 'Best lap by track'),
      hint: t('Смени трассу в списке. Время круга и машина обновятся.', 'Choose another track to see the lap time and car.'),
      next: t('История гонок', 'Race history')},
    {...profile, id: 'history', focus: '.profile-analysis-head', end: '#profile-history-content tbody tr', action: '#profile-tab-sr',
      title: t('Результаты по гонкам', 'Race results'),
      hint: t('Сравни старт и финиш. Затем открой «Обзор и SR».', 'Compare start and finish. Then open Overview & SR.'),
      next: t('Обзор и SR', 'Overview & SR')},
    {...profile, id: 'safety', focus: '.driver-sr-score',
      title: t('Изменение SR', 'Your SR change'),
      hint: t('Верхнее число — текущий SR. Под шкалой — изменение за последнюю гонку.', 'Your current SR is at the top. The last change is below the scale.'),
      next: t('Мой профиль', 'My profile'), extra: ['awards', t('Достижения', 'Awards')]},
    {...profile, id: 'finish', focus: '#v2-profile-trigger',
      title: t('Где твой профиль', 'Your own profile'),
      hint: t('Войди на сайте через Steam. Здесь появится твой профиль.', 'Sign in with Steam. Your profile will appear here.'),
      next: t('Завершить', 'Finish')}
  ];
  const branches = [
    {...race, id: 'check', parent: 'entry', focus: '.race-summary > div:nth-child(3)',
      title: t('Проверь допуск', 'Check your ratings'),
      hint: t('Укажи оба рейтинга. Проверка выполняется в браузере.', 'Enter both ratings. This check runs in your browser.'),
      next: t('Этапы гонки', 'Sessions')},
    {...profile, id: 'stats', parent: 'results', focus: '.profile-stat-grid',
      title: t('Статистика пилота', 'Driver statistics'),
      hint: t('Здесь собраны гонки, победы, подиумы и очки пилота.', 'See races, wins, podiums and points here.'),
      next: t('К лучшему кругу', 'Best lap')},
    {...profile, id: 'awards', parent: 'safety', focus: '.achievement-summary', end: '.achievement-totals',
      title: t('Награды и титулы', 'Titles and awards'),
      hint: t('Здесь видны титул, открытые награды и прогресс коллекции.', 'See titles, earned awards and collection progress.'),
      next: t('Мой профиль', 'My profile')}
  ];
  return {steps, branches};
}

// Do not treat a missing limit as zero or silently fall back to sample data.
export function limits(value) {
  const match = /\bSA\s*(\d+)\s*[·/]\s*SR\s*(\d+(?:[.,]\d+)?)(?![\d.,])/i.exec(value || '');
  return match && {sa: Number(match[1]), sr: Number(match[2].replace(',', '.'))};
}

export function admission(a, r, required) {
  const sa = a.trim();
  const sr = r.trim().replace(',', '.');
  if (!required || !sa || !sr) return null;
  if (!/^\d{1,2}$/.test(sa) || !/^\d(?:\.\d{1,2})?$/.test(sr)) return 'invalid';
  return [Number(sa) < required.sa && 'SA ' + required.sa, Number(sr) < required.sr && 'SR ' + required.sr].filter(Boolean);
}
