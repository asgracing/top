// The news feed in the language of the page, and which news and invitations the visitor has read.
import {loadNewsReadState, markNewsRead, saveNewsReadState} from '../../news-read-state.js';
import {createHttpClient} from '../shared/http-client.js';
import {normalizeNewsPayload} from '../shared/data-schema.js';
import {countUnreadNews, sortPublishedNews} from '../shared/news-feed-model.js';
import {parseAsgTimestamp} from '../shared/time.js';
import {isEnglish} from '../ui/format.js';
import {change, siteState} from './site-state.js';

const FEED = '/news-content/news.json';
let feed = [];

const time = value => parseAsgTimestamp(value)?.getTime() ?? NaN;
const rules = {
  isPublished: item => !(time(item?.published_at) > Date.now()),
  isExpired: item => time(item?.expires_at) < Date.now(),
};
const languageKey = () => isEnglish() ? 'en' : 'ru';

// Old news keep both languages in one line: «Русский / English».
function oldText(value) {
  const line = String(value || '').trim(), parts = line.split(/\s+\/\s+/);
  if (parts.length < 2) return line;
  return isEnglish() ? parts.slice(1).join(' / ').trim() : parts[0].trim();
}

function textOf(item, field) {
  const own = item?.[`${field}_${languageKey()}`];
  if (typeof own === 'string' && own.trim()) return own.trim();
  const value = item?.[field];
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const chosen = value[languageKey()] ?? value.en ?? value.ru;
    return typeof chosen === 'string' ? chosen.trim() : '';
  }
  return oldText(value);
}

// A news item without a summary shows the first line of its text.
function firstLine(item) {
  const raw = item.body, languages = raw && typeof raw === 'object' && !Array.isArray(raw);
  const source = item['body_' + languageKey()] ?? (languages ? raw[languageKey()] ?? raw.en ?? raw.ru : raw);
  const lines = Array.isArray(source) ? source : [source];
  // Old texts keep both languages one after another.
  const russian = lines.indexOf('РУССКИЙ'), english = lines.indexOf('ENGLISH');
  const chosen = !(russian >= 0 && english > russian) ? lines
    : isEnglish() ? lines.slice(english + 1) : lines.slice(russian + 1, english);
  return chosen.find(line => typeof line === 'string' && line.trim() && !/^─+$/.test(line.trim()))?.trim() || '';
}

function newsItem(raw) {
  const slug = String(raw?.slug || raw?.id || '').trim(), title = textOf(raw, 'title');
  if (!slug || !title) return null;
  return {
    id: String(raw.id || slug).trim(), slug, title,
    summary: textOf(raw, 'summary') || firstLine(raw),
    bannerUntil: time(raw.banner_until),
    bannerTitle: textOf(raw, 'banner_title'),
    bannerText: textOf(raw, 'banner_text'),
    thumbnail: textOf(raw, 'thumbnail_url'),
    published_at: String(raw.published_at || raw.date || '').trim(),
    expires_at: String(raw.expires_at || '').trim(),
    priority: Number(raw.priority) || 0, is_pinned: Boolean(raw.is_pinned),
  };
}

const newsKey = item => String(item?.id || item?.slug || '').trim();
export const isNewsRead = item => Boolean(newsKey(item) && loadNewsReadState(localStorage)[newsKey(item)]);
export const unreadNews = () => countUnreadNews(feed, {...rules, isRead: isNewsRead});

/** Counts again: another tab or a click could change what is read. */
export const showNews = () => change({news: sortPublishedNews(feed, rules).slice(0, 6), unreadNews: unreadNews()});

export async function loadNews() {
  try {
    const answer = await createHttpClient({defaultTimeoutMs: 12000}).requestJson(FEED, {cache: 'no-store', retries: 1});
    feed = normalizeNewsPayload(answer).items.map(newsItem).filter(Boolean);
  } catch { feed = []; }
  showNews();
}

export function readNews(item) {
  markNewsRead(localStorage, item);
  showNews();
}

const invitationKey = action => {
  const parts = [action?.targetType, action?.targetPublicId, action?.subjectPublicId, action?.createdAt]
    .map(value => String(value || '').trim());
  return parts.every(Boolean) ? 'membership:' + parts.join(':') : '';
};

function markRead(keys) {
  const read = loadNewsReadState(localStorage), now = Date.now();
  for (const key of keys) if (key && !read[key]) read[key] = now;
  saveNewsReadState(localStorage, read);
  showNews();
}

export const readInvitation = action => markRead([invitationKey(action)]);
/** Everything in the feed, not only the six items of the window. */
export const readAllNews = () =>
  markRead([...sortPublishedNews(feed, rules).map(newsKey), ...siteState().invitations.map(invitationKey)]);
