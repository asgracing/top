// Bans and strikes of a pilot over all time: the mark next to "Form & discipline", its hint and the window with the timeline.
// A sanction cancelled as a mistake never gets here: Main does not publish it.
import {formatMoscowDateTime} from '../../shared/time.js';
import {banTermText, splitBanTerm} from '../../shared/ban-term.js';
import {REASON} from '../../../v2/reports/model.js';

const utcPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const outcomes = [null, 'expired', 'lifted'];
const DAY = 86400000;
const BAN_STRIKES = 3;

const optionalDate = value => value === null || typeof value === 'string' && utcPattern.test(value) && Number.isFinite(Date.parse(value));
const validRow = row => (row?.kind === 'ban' || row?.kind === 'strike') && optionalDate(row.issued_at) && optionalDate(row.ended_at)
  && outcomes.includes(row.outcome) && (row.outcome === null) === (row.ended_at === null);

/** Sanctions from the newest to the oldest, or null when the answer has no usable history: then nothing is claimed. */
export function parseSanctions(value) {
  if (!Array.isArray(value) || !value.every(validRow)) return null;
  return [...value].sort((a, b) => (Date.parse(b.issued_at) || 0) - (Date.parse(a.issued_at) || 0));
}

const latestEnd = rows => rows.reduce((last, row) => row.ended_at && (!last || row.ended_at > last.ended_at) ? row : last, null);

export function summarizeSanctions(rows) {
  const bans = rows.filter(row => row.kind === 'ban'), strikes = rows.filter(row => row.kind === 'strike');
  const active = list => list.filter(row => !row.outcome).length;
  const activeBans = active(bans), activeStrikes = active(strikes);
  return {
    total: rows.length,
    bans: {total: bans.length, active: activeBans, last: latestEnd(bans)},
    strikes: {total: strikes.length, active: activeStrikes, last: latestEnd(strikes)},
    // Three active strikes are a ban even without a record of its own.
    state: activeBans || activeStrikes >= BAN_STRIKES ? 'ban' : activeStrikes ? 'strike' : 'past',
  };
}

const icons = {
  shield: '<path d="M12 3 5 5.8v5.4c0 4.4 2.9 8 7 9.8 4.1-1.8 7-5.4 7-9.8V5.8z"/><path d="M12 8v5M12 16.2v.1"/>',
  ban: '<circle cx="12" cy="12" r="8.5"/><path d="m6 6 12 12"/>',
  strike: '<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v5M12 17.5v.1"/>',
};
const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;

function wording(language) {
  const ru = language === 'ru', plural = new Intl.PluralRules(ru ? 'ru' : 'en');
  const text = (russian, english) => ru ? russian : english;
  return {
    text,
    count: (number, forms) => `${number} ${forms[plural.select(number)] || forms.other}`,
    date: value => formatMoscowDateTime(value, ru ? 'ru-RU' : 'en-GB', {hour: undefined, minute: undefined}),
    days: ru ? {one: 'день', few: 'дня', many: 'дней', other: 'дня'} : {one: 'day', other: 'days'},
    ended: row => row.outcome !== 'expired' ? text('Снят', 'Lifted') : row.kind === 'ban' ? text('Истёк', 'Expired') : text('Сгорел', 'Expired'),
  };
}

export const markLabel = (state, language) => {
  const {text} = wording(language);
  return {ban: text('Действует бан', 'Active ban'), strike: text('Есть страйки', 'Active strikes'), past: text('Были санкции', 'Past sanctions')}[state];
};

// The number next to the label counts what the label names: active strikes, or everything there was. A ban needs none.
export const markCount = summary => ({ban: null, strike: summary.strikes.active, past: summary.total})[summary.state];

/** Lines of the hint: what there was and when the last one ended. */
export function hintLines(summary, language) {
  const {text, date, ended} = wording(language);
  const line = (name, group) => {
    if (!group.total) return null;
    const parts = [];
    if (group.active) parts.push(group.active === group.total && group.total === 1 ? text('действует', 'active') : `${text('действует', 'active')} ${group.active}`);
    if (group.last) parts.push(`${group.total - group.active > 1 ? text('последний ', 'last one ') : ''}${ended(group.last).toLowerCase()} ${date(group.last.ended_at)}`);
    return {name, total: group.total, note: parts.join(', ')};
  };
  return [line(text('Баны', 'Bans'), summary.bans), line(text('Страйки', 'Strikes'), summary.strikes)].filter(Boolean);
}

// When an active sanction ends. Strikes expire one after another, so only the oldest one has a date of its own.
function activeNote(row, rows, status, {text, date}, banTerm) {
  if (row.kind === 'ban') return banTerm ? banTermText(banTerm, text('ru', 'en')) : text('Бессрочно, до решения судей', 'Indefinite, until the stewards decide');
  if (status.state === 'paused') return text('Отсчёт остановлен: три страйка дают бан', 'The timer is paused: three strikes are a ban');
  if (status.state !== 'scheduled') return text('Срок сгорания временно недоступен', 'The expiry time is temporarily unavailable');
  const queue = rows.filter(item => item.kind === 'strike' && !item.outcome);
  return row === queue.at(-1) ? `${text('Сгорит', 'Expires')} ${date(status.deadline)}`
    : text('Сгорит после предыдущего, через 60 дней', 'Expires 60 days after the previous one');
}

function entry(row, rows, status, language, esc, activeBan) {
  const words = wording(language), {text, date, count, days, ended} = words, active = !row.outcome;
  // The comment on a ban in force is public already; of an ended sanction only the kind of the offence is shown.
  const {term: banTerm, comment} = splitBanTerm(active && row.kind === 'ban' ? activeBan?.reason : '');
  const reason = REASON[row.reason_code]?.[language === 'ru' ? 0 : 1] || comment;
  const lasted = row.issued_at && row.ended_at ? Math.round((Date.parse(row.ended_at) - Date.parse(row.issued_at)) / DAY) : null;
  const lastedText = lasted === null ? '' : lasted < 1 ? text('меньше суток', 'less than a day') : count(lasted, days);
  const time = value => `<time datetime="${esc(value)}">${esc(date(value))}</time>`;
  return `<li class="sanction-entry" data-sanction="${row.kind}"${active ? ' data-active' : ''}>
    <span class="sanction-node">${icon(row.kind)}</span>
    <div class="sanction-card">
      <div class="sanction-card-head"><h3>${row.kind === 'ban' ? text('Бан', 'Ban') : text('Страйк', 'Strike')}</h3><span class="sanction-status">${active ? text('Действует', 'Active') : ended(row)}</span></div>
      ${reason ? `<p class="sanction-reason">${esc(reason)}</p>` : ''}
      <dl class="sanction-dates">
        <div><dt>${text('Выдан', 'Issued')}</dt><dd>${row.issued_at ? time(row.issued_at) : text('дата не сохранилась', 'date not recorded')}</dd></div>
        ${active ? `<div><dt>${text('Срок', 'Term')}</dt><dd>${esc(activeNote(row, rows, status, words, banTerm))}</dd></div>`
          : `<div><dt>${ended(row)}</dt><dd>${time(row.ended_at)}</dd></div>${lastedText ? `<div><dt>${text('Действовал', 'Lasted')}</dt><dd>${lastedText}</dd></div>` : ''}`}
      </dl>
    </div></li>`;
}

export function historyHtml(rows, status, {language, esc, activeBan}) {
  const {text} = wording(language), summary = summarizeSanctions(rows);
  const cell = (name, value, state = '') => `<div${state}><dt>${name}</dt><dd>${value}</dd></div>`;
  const active = summary.bans.active + summary.strikes.active;
  return `<div class="sanction-history">
    <dl class="sanction-totals">${cell(text('Баны', 'Bans'), summary.bans.total)}${cell(text('Страйки', 'Strikes'), summary.strikes.total)}${cell(text('Действуют', 'Active'), active, active ? ` data-state="${summary.state}"` : ' data-state="clear"')}</dl>
    <ol class="sanction-timeline">${rows.map(row => entry(row, rows, status, language, esc, activeBan)).join('')}</ol>
    <p class="sanction-note">${text('Страйки сгорают по очереди, каждый через 60 дней. Три активных страйка дают бан. Даты по Москве. Отменённые решения здесь не показываются.',
      'Strikes expire one after another, 60 days each. Three active strikes are a ban. Moscow dates. Cancelled decisions are not shown.')}</p></div>`;
}

/** The mark is drawn again with every answer; "root" is delegated because the profile is redrawn as a whole. */
export function mountSanctionHistory({root, modal, showDialog, language, text, esc, activeBan, signal}) {
  let rows = null, status = null;
  const hint = () => root.querySelector('[data-sanction-hint]');
  const hide = () => { const panel = hint(); if (panel?.matches(':popover-open')) panel.hidePopover(); };

  function show(mark) {
    const panel = hint();
    if (!panel || !rows?.length || modal.open || panel.matches(':popover-open')) return;
    panel.showPopover();
    const from = mark.getBoundingClientRect(), size = panel.getBoundingClientRect();
    const below = from.bottom + size.height + 8 < innerHeight;
    panel.style.left = `${Math.max(12, Math.min(innerWidth - size.width - 12, from.right - size.width))}px`;
    panel.style.top = `${below ? from.bottom : from.top - size.height}px`;
  }

  function update(next) {
    status = next;
    rows = next.sanctions ?? null;
    const place = root.querySelector('[data-profile-sanctions]');
    if (!place) return;
    if (!rows?.length) {
      hide();
      // A window opened from the mark returns the focus to it.
      if (!modal.open) place.replaceChildren();
      return;
    }
    const summary = summarizeSanctions(rows), label = markLabel(summary.state, language), number = markCount(summary);
    const html = `<button type="button" class="sanction-mark" data-state="${summary.state}" data-sanction-open aria-haspopup="dialog" aria-describedby="sanction-hint">${icon('shield')}<span>${label}</span>${number ? `<b>${number}</b>` : ''}</button>`
      + `<div class="sanction-hint" id="sanction-hint" role="tooltip" popover="manual" data-sanction-hint><strong>${text('История банов и страйков', 'Bans and strikes')}</strong>`
      + hintLines(summary, language).map(line => `<span><b>${line.name}: ${line.total}</b> ${esc(line.note)}</span>`).join('')
      + `<small>${text('Нажми, чтобы открыть историю', 'Press to open the history')}</small></div>`;
    if (place.dataset.drawn === html && place.childElementCount) return;
    place.dataset.drawn = html;
    place.innerHTML = html;
  }

  const inside = event => event.target?.closest?.('[data-profile-sanctions]');
  const listen = (target, type, action, options) => target.addEventListener(type, action, {signal, ...options});
  // Touch goes straight to the window: there is no hover to show the hint with.
  listen(root, 'pointerover', event => { if (event.pointerType === 'mouse' && inside(event)) show(inside(event).firstElementChild); });
  listen(root, 'pointerout', event => { const place = inside(event); if (place && !place.contains(event.relatedTarget)) hide(); });
  listen(root, 'focusin', event => { if (event.target.matches?.('[data-sanction-open]:focus-visible')) show(event.target); });
  listen(root, 'focusout', event => { if (inside(event)) hide(); });
  listen(document, 'keydown', event => { if (event.key === 'Escape') hide(); });
  listen(document, 'scroll', hide, {capture: true, passive: true});
  listen(root, 'click', event => {
    const mark = event.target?.closest?.('[data-sanction-open]');
    if (!mark || !rows?.length) return;
    hide();
    showDialog(text('История санкций', 'Sanction history'), historyHtml(rows, status, {language, esc, activeBan: activeBan?.()}), mark);
    modal.dataset.kind = 'sanctions';
    modal.querySelector('#v2-modal-eyebrow').textContent = `ASG RACING / ${text('ДИСЦИПЛИНА', 'DISCIPLINE')}`;
  });
  return {update};
}
