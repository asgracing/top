import {eloAttributes} from './elo-rank.js';
import {tr} from './format.js';

// Use the same pre-race ratings as the V3 field average. An unassigned driver has no split.
export function splitAverages(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!Number.isInteger(row.split) || row.split < 1) continue;
    const group = groups.get(row.split) || {split: row.split, sum: 0, count: 0};
    const value = row.elo_rating_before;
    if (Number.isFinite(value)) {
      group.sum += value;
      group.count++;
    }
    groups.set(row.split, group);
  }
  return [...groups.values()].sort((a, b) => a.split - b.split)
    .map(({split, sum, count}) => ({split, elo: count ? Math.round(sum / count) : null}));
}

export function averageBadge(elo) {
  return Number.isFinite(elo) ? `<span${eloAttributes(elo)}>${elo}</span>` : '—';
}

// The archive shows all splits. A driver's history only shows the split they raced in.
export function splitBadges(splits, selected) {
  const list = (splits || []).filter(item => selected === undefined || item.split === selected);
  if (!list.length) return '—';
  return `<span class="split-badges">${list.map(({split, elo}) =>
    `<span class="split-pair" title="${tr('Сплит', 'Split')} ${Number(split)}"><span class="split-number"><span class="split-word">${tr('Сплит', 'Split')} </span>${Number(split)}</span> ${averageBadge(elo)}</span>`
  ).join('')}</span>`;
}
