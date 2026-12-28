import {esc, screen, text} from './page-tools.js';
import bannerStyles from './news-banner.css';

// A welcome banner belongs to the visitor, not to the language. Dismissing it
// leaves the news in the bell unread until the visitor opens the article.
export function showNewsBanner({news, signIn, viewer}, newsHref) {
  if (signIn === 'loading' || window.top !== window || location.hash.startsWith('#tour')) return;
  const item = news.find(entry => entry.bannerUntil > Date.now());
  if (!item || !item.thumbnail.startsWith('/news-content/images/')) return;
  const key = 'asg.newsBanner.' + item.id + '.' + (viewer || 'guest');
  const params = new URLSearchParams(location.search);
  const reading = screen === 'article' && [params.get('slug'), params.get('id')].includes(item.slug);
  // Do not interrupt every navigation if storage is unavailable.
  try {
    if (localStorage.getItem(key)) return;
    if (reading) localStorage.setItem(key, '1');
  } catch { return; }
  if (reading || document.querySelector('dialog[open]') || !HTMLElement.prototype.showPopover) return;
  if (document.querySelector(':popover-open')) return;

  const banner = document.createElement('aside');
  banner.className = 'news-banner';
  banner.popover = 'auto';
  banner.setAttribute('aria-label', item.title);
  banner.innerHTML = `<style>${bannerStyles}</style><a href="${esc(newsHref(item))}">
    <img src="${esc(item.thumbnail)}" alt="" width="640" height="360" data-hide-broken>
    <strong>${esc(item.bannerTitle || item.title)}</strong>
    <small>${esc(item.bannerText || item.summary)}</small>
    <span>${text('Читать поздравление', 'Read the birthday message')} <b aria-hidden="true">→</b></span>
  </a>
  <button type="button" aria-label="${text('Закрыть', 'Close')}" autofocus>×</button>`;
  banner.querySelector('button').onclick = () => banner.hidePopover();
  // The back/forward cache can restore the entire page including an open popover.
  function remove() {
    clearTimeout(timer);
    removeEventListener('pagehide', remove);
    banner.remove();
  }
  addEventListener('pagehide', remove, {once: true});
  document.body.append(banner);
  banner.showPopover();
  const timer = setTimeout(() => banner.hidePopover(), item.bannerUntil - Date.now());
  banner.ontoggle = event => {
    if (event.newState === 'closed') remove();
  };
  try { localStorage.setItem(key, '1'); } catch { banner.hidePopover(); }
}
