// What a page shows when there is nothing at the address or the data has not arrived.
const things = {
  page: ['Страница не найдена', 'Page not found'], driver: ['Пилот не найден', 'Driver not found'], race: ['Гонка не найдена', 'Race not found'],
  championship: ['Чемпионат не найден', 'Championship not found'], club: ['Клуб не найден', 'Club not found'], team: ['Команда не найдена', 'Team not found'],
  article: ['Новость не найдена', 'Article not found'], car: ['Машина не найдена', 'Car not found'],
};

/** text: (ru, en) => text; href: route => address; id: a ready text of what was looked for. */
export function missingPage({text, href}, thing = 'page', id = '') {
  return `<section class="panel r24-error" aria-labelledby="missing-title"><span class="r24-error-code" aria-hidden="true">404</span><span class="eyebrow">ASG RACING</span>`
    + `<h1 id="missing-title">${text(...things[thing] || things.page)}</h1><p>${text('По этому адресу нет страницы или опубликованной записи. Возможно, ссылка устарела.',
      'There is no page or published record at this address. The link may be outdated.')}</p>${id ? `<code>${id}</code>` : ''}`
    + `<div class="control-actions"><a class="button primary" href="${href('')}">${text('На главную', 'Go home')}</a>`
    + `<a class="button" href="${href('races/')}">${text('Архив гонок', 'Race archive')}</a><a class="button" href="${href('championships/')}">${text('Чемпионаты', 'Championships')}</a></div></section>`;
}

export function unavailablePage({text, href}) {
  return `<section class="panel r24-error"><span class="eyebrow">ASG RACING</span><h1>${text('Данные временно недоступны', 'Data temporarily unavailable')}</h1>`
    + `<p role="status">${text('Не удалось загрузить данные. Попробуй ещё раз.', 'Could not load the data. Please try again.')}</p>`
    + `<div class="control-actions"><button class="button primary" type="button" data-page-retry>${text('Повторить', 'Retry')}</button>`
    + `<a class="button" href="${href('')}">${text('На главную', 'Go home')}</a></div></section>`;
}
