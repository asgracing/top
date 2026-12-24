// The club or the team of a pilot as a link, or a dash.
import {memberOf} from '../data/clubs.js';
import {escapeHtml, isEnglish} from './format.js';

export function clubLink(pilot, kind) {
  const entity = memberOf(pilot, kind);
  if (!entity) return '—';
  const page = (isEnglish() ? '/en/' : '/') + (kind === 'club' ? 'clubs/' : 'teams/detail/');
  return `<a class="driver-link driver-link-subtle" href="${page}?slug=${encodeURIComponent(entity.slug)}">${escapeHtml(entity.name)}</a>`;
}
