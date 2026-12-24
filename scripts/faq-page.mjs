// Questions and answers: the page /faq/ and the links to it on other pages.
import {escape} from './seo/html-source.mjs';

const communities = {
  telegram: 'https://t.me/+JUymrENgddcyMTdi',
  discord: 'https://discord.gg/cEPFHXXtTC',
};

const labels = {
  ru: {
    title: 'Частые вопросы', intro: 'Как подключиться к серверу, разобраться с допуском и найти помощь в ASG Racing.',
    ask: 'Спросить помощника', askTitle: 'Остались вопросы?', askIntro: 'Задайте вопрос помощнику ASG или напишите в сообщество.',
    telegram: 'Вступить в Telegram', discord: 'Перейти в Discord', telegramHint: 'Анонсы, напоминания и голосования',
    discordHint: 'Общение, помощь и предложения', bannerTitle: 'Есть вопросы о серверах ASG?',
    bannerText: 'Подключение, Alpine GT4, SR и SA — короткие ответы в одном месте.', open: 'Открыть FAQ',
    serverHint: 'Не пускает на сервер? Проверьте допуск в FAQ',
    launchError: 'Не удалось открыть чат. Попробуйте ещё раз или напишите в сообщество.',
    hide: 'Скрыть иконку помощника', restore: 'Показать иконку помощника',
  },
  en: {
    title: 'Frequently asked questions', intro: 'Find out how to join a server, check entry requirements and get help from ASG Racing.',
    ask: 'Ask the assistant', askTitle: 'Still have a question?', askIntro: 'Ask the ASG assistant or reach out to the community.',
    telegram: 'Join Telegram', discord: 'Join Discord', telegramHint: 'Announcements, reminders and voting',
    discordHint: 'Chat, get help and suggest ideas', bannerTitle: 'Questions about ASG servers?',
    bannerText: 'Quick answers on joining, Alpine GT4, SR and SA.', open: 'Open the FAQ',
    serverHint: 'Can’t join a server? Check entry requirements in the FAQ',
    launchError: 'Could not open the chat. Please try again or ask the community.',
    hide: 'Hide assistant icon', restore: 'Show assistant icon',
  },
};

function communityLinks(copy) {
  return Object.entries(communities).map(([id, href]) => `<a class="faq-community-link" href="${href}" target="_blank" rel="noopener">
    <img src="/v2/assets/${id}.svg" width="21" height="21" alt=""><span><strong>${copy[id]}</strong><small>${copy[id+'Hint']}</small></span>
    <span aria-hidden="true">↗</span>
  </a>`).join('');
}

export function faqPromo(language) {
  const copy = labels[language];
  return `<a class="faq-promo" href="/faq/">
    <span class="faq-promo-mark" aria-hidden="true">FAQ</span>
    <span class="faq-promo-copy"><strong>${copy.bannerTitle}</strong><span>${copy.bannerText}</span></span>
    <span class="faq-promo-action">${copy.open} <span aria-hidden="true">↗</span></span>
  </a>`;
}

/** content: v2-source/faq.json. */
export function faqPage(language, {groups, questions}) {
  const copy = labels[language];
  return `<article class="faq-page" data-faq-page>
    <header class="panel faq-hero">
      <span class="faq-kicker">ASG Racing / FAQ</span>
      <h1>${copy.title}</h1><p>${copy.intro}</p>
      <button class="faq-primary" type="button" data-faq-open hidden>${copy.ask} <span aria-hidden="true">↗</span></button>
      <p data-faq-launch-error role="status" hidden>${copy.launchError}</p>
      <div class="faq-community-links">${communityLinks(copy)}</div>
    </header>
    <nav class="faq-topics" aria-label="${copy.title}">
      ${groups.map(group => `<a href="#${group.id}">${escape(group.title[language])}</a>`).join('')}
    </nav>
    ${groups.map(group => `<section class="faq-group" id="${group.id}" aria-labelledby="${group.id}-title">
      <h2 id="${group.id}-title">${escape(group.title[language])}</h2>
      ${questions.filter(item => item.group === group.id).map(item => {
        const answer = item[language];
        const href = communities[item.link] || (item.link ? '/' + item.link : '');
        return `<details class="faq-question" id="${item.id}">
          <summary>${escape(answer.question)}</summary><div class="faq-answer"><p>${escape(answer.answer)}</p>
          ${href ? `<a href="${escape(href)}"${communities[item.link] ? ' target="_blank" rel="noopener"' : ''}>${escape(answer.action)} <span aria-hidden="true">↗</span></a>` : ''}</div>
        </details>`;
      }).join('')}
    </section>`).join('')}
    <section class="panel faq-next">
      <h2>${copy.askTitle}</h2><p>${copy.askIntro}</p>
      <button class="faq-primary" type="button" data-faq-open hidden>${copy.ask} <span aria-hidden="true">↗</span></button>
      <div class="faq-community-links">${communityLinks(copy)}</div>
    </section>
  </article>`;
}

export const faqLink = screen => `<a href="/faq/" data-faq-nav${screen === 'faq' ? ' aria-current="page"' : ''}>FAQ</a>`;
export const faqWelcome = language => `<a class="faq-welcome-link" href="/faq/">${labels[language].title} <span aria-hidden="true">↗</span></a>`;
export const faqServerHint = language => `<a class="faq-context-link" href="/faq/#connection">${labels[language].serverHint} <span aria-hidden="true">↗</span></a>`;

/** The button of the assistant in the corner of the page. */
export function faqDock(language) {
  const copy = labels[language];
  return `<div class="faq-dock" data-faq-dock hidden>
    <button class="faq-dock-open" type="button" data-faq-open title="${copy.ask}" aria-label="${copy.ask}" hidden>
      <svg class="faq-dock-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-5l-4 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M8 10h8"/></svg>
    </button>
    <button class="faq-dock-toggle" type="button" data-faq-hide title="${copy.hide}" aria-label="${copy.hide}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m5 5 6 6m0-6-6 6"/></svg></button>
    <button class="faq-dock-toggle" type="button" data-faq-restore title="${copy.restore}" aria-label="${copy.restore}" hidden><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 4-4 4 4 4"/></svg></button>
    <p class="faq-dock-error" data-faq-launch-error role="status" hidden>${copy.launchError}</p>
  </div>`;
}
