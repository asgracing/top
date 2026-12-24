// Pages with a ready text: about the project, instructions, documents and "page not found".
// The build writes them into the page, so they are read at once and need no script.
import {siteHref} from '../v2/site-routing.js';
import {trackScenes} from '../src/shared/track-scenes.js';
import {missingPage} from '../v2/pages/views/problems.js';
import {escape} from './seo/html-source.mjs';

const contacts = [
  ['admin', 'Управление проектом и персональные данные', 'Project administration and personal data'],
  ['support', 'Поддержка пилотов', 'Driver support'],
  ['partners', 'Реклама и спонсоры', 'Advertising and sponsorship'],
  ['billing', 'Оплата подписок, отмена и возвраты', 'Subscription payments, cancellation and refunds'],
];

/** information: guides and documents from build-texts.mjs. Returns {route: html} for one language. */
export function informationPages(language, {guides, documents}) {
  const text = (ru, en) => language === 'ru' ? ru : en, href = route => siteHref(route, language);
  const names = {
    about: text('О сообществе', 'About the community'), instructions: text('Инструкции', 'Instructions'),
    join: text('Как участвовать', 'How to participate'), documents: text('Документы', 'Documents'), document: text('Документ', 'Document'),
    privacy: text('Политика персональных данных', 'Personal data policy'), cookies: text('Cookies и аналитика', 'Cookies and analytics'),
  };

  const path = (name, extra = '') => `<div class="page-breadcrumb"><a href="${href('')}">${text('Главная', 'Home')}</a><span>/</span><b>${names[name]}</b>${extra}</div>`;
  const back = (route, name) => `<a href="${href(route)}">← ${name}</a>`;
  const button = (route, name, look = 'button') => `<a class="${look}" href="${href(route)}">${name} ↗</a>`;
  const reference = (key, name) => `<button class="button" type="button" data-modal="${key}">${name} ↗</button>`;
  function intro(title, description, actions = '', track = null) {
    const picture = large => `url('${trackScenes.cover(null, track, large)}')`;
    const cover = track ? ` style="--site-cover:${picture(true)};--site-cover-small:${picture(false)}"` : '';
    return `<section class="panel site-intro${track ? ' has-image' : ''}"${cover}><div><span class="eyebrow">ASG RACING</span>`
      + `<h1>${escape(title)}</h1><p>${description}</p></div><div class="site-intro-actions">${actions}</div></section>`;
  }
  const panel = (title, html) => `<section class="panel page-panel"><div class="panel-head"><h2>${title}</h2></div>${html}</section>`;
  const summary = (name, description) => `<section class="panel page-seo"><h2>${names[name]} · ASG Racing ACC</h2><p>${description}</p></section>`;
  const sections = (list, id) => list.map((section, index) => `<section id="${id}-${index}"><h2>${escape(section.title)}</h2>${section.html}</section>`).join('');
  const chooseRace = text('Выбрать гонку', 'Choose a race');

  function about() {
    const guide = guides.about[language], description = escape(guide.intro);
    const next = [['hourly/', chooseRace], ['championships/', text('Чемпионаты', 'Championships')], ['teams/', text('Клубы и команды', 'Clubs & teams')],
      ['community/', text('Сообщество', 'Community')], ['documents/', names.documents]];
    return path('about')
      + intro(text('О сообществе ASG Racing', 'About the ASG Racing community'), description,
        button('instructions/', text('Как начать гонять', 'How to start racing'), 'button primary'), 'monza')
      + `<div class="r24-about-layout"><article class="panel site-reader">${sections(guide.sections, 'about')}</article>`
      + `<aside class="panel r24-reader-links"><h2>${text('Следующий шаг', 'Your next steps')}</h2>${next.map(([route, name]) => button(route, name)).join('')}</aside></div>`
      + `<section class="panel site-reader" id="contacts"><h2>${text('Контакты ASG Racing', 'Contact ASG Racing')}</h2>`
      + `<p>${text('Выберите адрес по теме обращения.', 'Choose the address that matches your question.')}</p><dl class="asg-contact-list">`
      + contacts.map(([box, ru, en]) => `<div><dt>${text(ru, en)}</dt><dd><a href="mailto:${box}@asgracing.ru">${box}@asgracing.ru</a></dd></div>`).join('')
      + `</dl><p>${text('Для вопроса об оплате укажите ссылку на профиль, дату и сумму платежа. Не отправляйте пароли, коды входа и полные реквизиты карты.',
        'For payment questions, include your profile link, payment date and amount. Do not send passwords, sign-in codes or full card details.')}</p></section>`
      + summary('about', description);
  }

  function instructions() {
    const guide = guides.join[language];
    const card = (open, name, description, close) => `<${open}><b>${name} ↗</b><span>${description}</span></${close}>`;
    const windowCard = (key, name, description) => card(`button class="site-reference-card" type="button" data-modal="${key}"`, name, description, 'button');
    const pageCard = (route, name, description) => card(`a class="site-reference-card" href="${href(route)}"`, name, description, 'a');
    return path('instructions')
      + intro(names.instructions, escape(guide.intro), button('hourly/', chooseRace, 'button primary'))
      + panel(text('Первый старт', 'Your first start'), '<div class="site-instruction-steps">' + guide.sections.map((section, index) =>
        `<article><b class="site-step-number">0${index + 1}</b><div><h3>${escape(section.title)}</h3>${section.html}</div></article>`).join('') + '</div>')
      + panel(text('Справочник пилота', 'Driver reference'), '<div class="site-catalog-grid">'
        + windowCard('rules', text('Гоночные правила', 'Racing rules'), text('Поведение на трассе и порядок участия.', 'Track conduct and participation.'))
        + windowCard('elo', 'ELO', text('Мастерство и сила соперников.', 'Skill and strength of rivals.'))
        + windowCard('safety', 'Safety Rating', text('Безопасность и требования допуска.', 'Safety and eligibility.'))
        + pageCard('about/', text('О проекте', 'About the project'), text('Гонки, команды и общение.', 'Races, teams and conversation.'))
        + pageCard('documents/', names.documents, text('Персональные данные и cookies.', 'Personal data and cookies.')) + '</div>')
      + summary('instructions', text('Как начать гонять на ASG Racing в ACC, найти сервер, проверить допуск и подготовиться к гонке.',
        'How to race with ASG Racing in ACC, find a server, check eligibility and prepare for a race.'));
  }

  function join() {
    const guide = guides.join[language], description = escape(guide.intro);
    return path('join', back('instructions/', names.instructions)) + intro(guide.title, description)
      + panel(text('Информация', 'Information'), `<div class="site-reader">${sections(guide.sections, 'guide')}`
        + `${button('hourly/', chooseRace)}${reference('rules', text('Правила', 'Rules'))}</div>`)
      + summary('join', description);
  }

  function documentList() {
    const hint = text('Официальный текст, навигация по разделам и связанные документы.', 'Official text, section navigation and related documents.');
    const cards = Object.entries(documents).map(([id, document]) => `<a class="panel site-document-card" href="${href(id + '/')}"><span aria-hidden="true">▤</span>`
      + `<div><h2>${names[id]}</h2><p>${hint}</p><small>${document.sections.length} ${text('разделов', 'sections')} · ASG Racing ↗</small></div></a>`);
    return path('documents')
      + intro(names.documents, text('Официальные тексты политики персональных данных и использования cookies.', 'Official personal data and cookie policy documents.'))
      + `<div class="site-document-grid">${cards.join('')}</div>`
      + panel(text('Оферта', 'Offer'), `<p><a href="/assets/legal/asg-racing-offer-2026-11-27.pdf">`
        + `${text('Оферта ASG Racing (PDF, редакция от 27.11.2026)', 'ASG Racing offer (PDF, edition dated 27 Nov 2026, in Russian)')}</a></p>`
        + `<p>${text('Условия подписки на дополнительные цифровые возможности и включённые в выбранный уровень материалы.',
          'Subscription terms for additional digital features and materials included in your selected tier.')}</p>`)
      + panel(text('Правила и рейтинги', 'Rules and ratings'), '<div class="site-document-actions">'
        + reference('rules', text('Гоночные правила', 'Racing rules')) + reference('elo', 'ELO') + reference('safety', 'Safety Rating')
        + button('instructions/', names.instructions) + '</div>')
      + summary('documents', text('Документы ASG Racing: обработка персональных данных, cookies, аналитика и правила участия.',
        'ASG Racing documents: personal data processing, cookies, analytics and participation rules.'));
  }

  function documentPage(id) {
    const {intro_html: start, sections: parts} = documents[id];
    const title = section => escape(section.title === 'Введение' ? text('Введение', 'Introduction') : section.title);
    const note = language === 'en' ? '<p class="site-document-note">The official document is published in Russian. '
      + 'Its original text and the source’s English note are preserved below.</p>' : '';
    return path('document', back('documents/', names.documents))
      + intro(names[id], text('Оригинальный текст документа ASG Racing.', 'Original ASG Racing document text.'))
      + `<div class="site-document-layout"><aside class="panel site-document-toc"><h2>${text('Содержание', 'Contents')}</h2>`
      + parts.map(section => `<a href="#document-${section.id}">${title(section)}</a>`).join('') + '</aside>'
      + `<article class="panel site-reader site-document-reader" data-document="${id}">${note}${start}`
      + parts.map(section => `<section id="document-${section.id}"><h2>${title(section)}</h2>${section.html}</section>`).join('') + '</article></div>'
      + summary('document', names[id] + ' · ASG Racing');
  }

  return {
    'about/': about(), 'instructions/': instructions(), 'join/': join(), 'documents/': documentList(),
    'privacy/': documentPage('privacy'), 'cookies/': documentPage('cookies'), '404/': missingPage({text, href}),
  };
}
