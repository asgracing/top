// The same public labels, URLs and publication rules serve the first HTML response and the interactive page.
import {pageRegistry} from '../../v2/page-registry.js';
import {prepareNews} from '../../v2/pages/editorial-model.js';
import {normalizeNewsPayload} from '../../src/shared/data-schema.js';
import {escape} from './html-source.mjs';

export const origin = 'https://asgracing.ru';
const pages = new Map(pageRegistry.map(page => [page.page || page.screen, page]));
const related = {
  polls: ['community', 'news'], support: ['about', 'faq'], 'one-shot': ['hourly', 'guide'],
  hourly: ['guide', 'archive', 'championships'], servers: ['instructions', 'track-week', 'faq'],
  'track-week': ['servers', 'polls'], archive: ['hourly', 'cars', 'fun'],
  championships: ['championship', 'seasons'], championship: ['championships', 'seasons'],
  catalog: ['championships', 'archive'], cars: ['archive', 'fun'], fun: ['cars', 'archive'],
  seasons: ['championships', 'archive'], news: ['community', 'hourly'], community: ['news', 'polls', 'catalog'],
  article: ['news'], race: ['archive'], club: ['catalog'], team: ['catalog'],
};

// These are part of the page while the data loads. The screen replaces the panel in #page-view.
export function introduction(page, language, news) {
  const key = page.page || page.screen;
  if (!page.indexable || !related[key]) return '';
  const link = item => `<a href="${escape(item.target[language])}">${escape(item.title[language])}</a>`;
  const links = related[key].map(name => link(pages.get(name)));
  const heading = page.fullTitle?.[language]?.split(' · ')[0] || page.title[language];
  const headlines = key === 'news' ? `<ul>${news.map(item => `<li>${link(item)}</li>`).join('')}</ul>` : '';
  return `<section class="panel page-seo" data-introduction>
    <h1>${escape(heading)}</h1><p>${escape(page.description[language])}</p>
    <nav class="page-help" aria-label="${language === 'ru' ? 'По теме' : 'Related pages'}">${links.join(' · ')}</nav>${headlines}
  </section>`;
}

// Avoid building an address for a scheduled, expired or untranslated publication.
export function articles(payload, now = Date.now()) {
  const news = normalizeNewsPayload(payload);
  const english = new Map(prepareNews(news, 'en', now).map(item => [item.slug, item]));
  const source = pages.get('article');
  return prepareNews(news, 'ru', now).map(ru => {
    const en = english.get(ru.slug);
    if (!en || !/^[a-z0-9][a-z0-9-]{0,127}$/.test(ru.slug)) throw Error('Invalid news slug or missing translation');
    const suffix = '?slug=' + ru.slug;
    return {...source, indexable: true, slug: ru.slug, published: ru.published_at,
      title: {ru: ru.title, en: en.title}, description: {ru: ru.summary, en: en.summary},
      target: {ru: source.target.ru + suffix, en: source.target.en + suffix}};
  });
}

const parents = {article: 'news', club: 'catalog', team: 'catalog', race: 'archive',
  'track-week': 'servers', seasons: 'championships', championship: 'championships', document: 'documents'};

export function structuredData(page, language, faq) {
  const url = origin + page.target[language];
  const organization = origin + '/#organization';
  const graph = [
    {'@type': 'WebSite', '@id': origin + '/#website', name: 'ASG Racing', url: origin + '/', inLanguage: ['en', 'ru']},
    {'@type': 'Organization', '@id': organization, name: 'ASG Racing', url: origin + '/'},
  ];
  if (page.indexable && page.screen !== 'home') {
    const parent = pages.get(parents[page.page || page.screen]);
    const home = {name: language === 'ru' ? 'Главная' : 'Home', item: origin + pages.get('home').target[language]};
    const trail = [home, ...[parent, page].filter(Boolean).map(item => ({
      name: item.title[language], item: origin + item.target[language],
    }))];
    graph.push({'@type': 'BreadcrumbList', itemListElement: trail.map((crumb, i) => ({
      '@type': 'ListItem', position: i + 1, ...crumb,
    }))});
  }
  if (page.screen === 'faq') {
    graph.push({'@type': 'FAQPage', url, inLanguage: language, mainEntity: faq.questions.map(item => ({
      '@type': 'Question', name: item[language].question,
      acceptedAnswer: {'@type': 'Answer', text: item[language].answer},
    }))});
  }
  if (page.published) {
    graph.push({'@type': 'NewsArticle', url, mainEntityOfPage: url, inLanguage: language,
      headline: page.title[language], description: page.description[language], datePublished: page.published,
      publisher: {'@id': organization}, author: {'@id': organization}, image: origin + '/social/og.jpg'});
  }
  if (page.sportType) {
    graph.push({'@type': page.sportType, url, name: page.title[language], description: page.description[language],
      sport: 'Sim racing', ...page.screen === 'race' && {endDate: '@@FINISH@@',
        eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode', organizer: {'@id': organization}}});
  }
  // Page data is untrusted even inside a JSON script element.
  return JSON.stringify({'@context': 'https://schema.org', '@graph': graph}).replaceAll('<', '\\u003c');
}
