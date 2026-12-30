// SR appeals: the cases of a pilot and the queue of a judge. Lives on the moderation page (?tab=sr);
// on the account page it only adds the link to itself.
import {notLoaded} from '../../shared/not-loaded.js';
import {isEnglish, tr} from '../../ui/format.js';
import {addRecordingButton, secondsBefore} from '../race-tools/recordings.js';
import {appealRequest, appealsPage, AUTH, readMe} from './appeal-api.js';

const en = isEnglish();
const querySR = new URLSearchParams(location.search);
const requested = /^[a-f0-9]{32}$/.test(querySR.get('srCase') || '') ? querySR.get('srCase') : '';
const inline = /^\/(en\/)?moderation\/?$/.test(location.pathname) && querySR.get('tab') === 'sr';
const route = appealsPage();
const states = {
  preview: tr('Готовим прогноз SR', 'Preparing SR preview'),
  ready: tr('У судьи', 'With a judge'),
  recipient: tr('Нужно выбрать пилота', 'Select a driver'),
  waiting: tr('На рассмотрении', 'Under review'),
  pending: tr('Решение принято', 'Decision saved'),
  publishing: tr('Обновляем рейтинг', 'Updating ratings'),
  published: tr('Апелляция удовлетворена', 'Appeal granted'),
  rejected: tr('Апелляция отклонена', 'Appeal denied'),
  held: tr('Нужна проверка', 'Needs review'),
};
let user,
  judge = false,
  mode = 'mine',
  page = 0,
  opening = false;
const element = (parent, tag, label = '') => {
  const node = document.createElement(tag);
  node.textContent = label;
  parent.append(node);
  return node;
};
const fmt = n => new Date(n * 1000).toLocaleString(en ? 'en-GB' : 'ru-RU');
const amount = n => Number(n).toFixed(2);
const post = data => appealRequest(data, user.csrf_token);
function button(host, label, action, kind = '') {
  const b = element(host, 'button', label);
  b.type = 'button';
  b.className = kind;
  b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true;
    const prev = host.querySelector('[role=alert]');
    if (prev) prev.remove();
    try {
      await action();
    } catch (err) {
      element(host, 'p', err.message).setAttribute('role', 'alert');
    } finally {
      b.disabled = false;
    }
  };
  return b;
}
function field(host, label, type = 'textarea') {
  const l = element(host, 'label', label);
  const v = element(l, type);
  v.maxLength = type === 'textarea' ? 500 : 2048;
  return v;
}
function link(host, label, url) {
  if (!url?.startsWith('https://')) return;
  const a = element(host, 'a', label);
  a.href = url;
  a.rel = 'noopener noreferrer';
  a.target = '_blank';
}
const dialog = document.createElement(inline ? 'section' : 'dialog');
dialog.className = inline ? 'o50 sr-workspace' : 'o50';
const leave = () => (inline ? location.assign(location.pathname) : dialog.close());
const filters = ['all', 'decision', 'waiting', 'review', 'closed'];
const labels = [
  tr('Все', 'All'),
  tr('К решению', 'To decide'),
  tr('Срок ответа', 'Reply window'),
  tr('В работе', 'In progress'),
  tr('Завершены', 'Closed'),
];
const kind = (c, now) => {
  if (['published', 'rejected'].includes(c.state)) return 'closed';
  if (c.live || ['pending', 'publishing', 'held', 'recipient'].includes(c.state)) return 'review';
  if (now < c.due) return 'waiting';
  return mode === 'list' && c.canJudge && c.state === 'ready' ? 'decision' : 'review';
};
const moscow = n =>
  new Date(n * 1000).toLocaleString(en ? 'en-GB' : 'ru-RU', {
    timeZone: 'Europe/Moscow',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }) + tr(' МСК', ' MSK');
let filter = 'all',
  search = '';
function navigation() {
  const tabs = document.querySelector('#moderation-workspace:not([hidden]) .control-tabs');
  const nav = tabs?.querySelector('a[href*="/reports/"]')
    ? tabs
    : document.querySelector('.control-navigation');
  if (!nav) return;
  const report = Array.from(nav.querySelectorAll('a')).find(a => /\/reports\/?$/.test(a.pathname));
  if (nav.querySelector('[data-sr-nav]')) return;
  document.querySelectorAll('[data-sr-nav]').forEach(a => a.remove());
  const a = document.createElement('a');
  a.className = inline ? 'button active' : 'button';
  a.dataset.srNav = 'yes';
  a.href = route;
  a.textContent = tr('Апелляции SR', 'SR appeals') + (alerts.length ? ' · ' + alerts.length : '');
  if (report) report.after(a);
  else nav.append(a);
  if (!inline) return;
  a.setAttribute('aria-current', 'page');
  dialog.setAttribute('aria-label', tr('Апелляции SR', 'SR appeals'));
  nav.after(dialog);
  if (nav === tabs) {
    nav.parentElement.classList.add('sr-selected');
    const keys = ['board', 'sanctions', 'numbers', 'journal'];
    const controls = Array.from(nav.children).filter(b => b.tagName === 'BUTTON');
    controls.forEach((b, i) => {
      b.setAttribute('aria-pressed', 'false');
      const key = b.dataset.modView || keys[i];
      if (keys.includes(key))
        b.addEventListener(
          'click',
          e => {
            e.stopImmediatePropagation();
            if (e.isTrusted) location.assign(location.pathname + '#' + key);
          },
          true,
        );
    });
    history.replaceState(history.state, '', location.pathname + location.search);
  } else {
    for (const el of nav.querySelectorAll('[aria-current]'))
      if (el !== a) {
        el.removeAttribute('aria-current');
        el.classList.remove('active');
      }
  }
}

const names = new Map();
const loadRace = async race => {
  if (names.has(race)) return names.get(race);
  const r = await fetch('/v3/api/race/' + race, { credentials: 'omit' });
  if (!r.ok) throw Error(tr('Протокол недоступен', 'Race unavailable'));
  const roster = new Map((await r.json()).map(x => [x.pilot, '#' + x.number + ' ' + x.driver]));
  names.set(race, roster);
  return roster;
};
async function card(parent, c, now) {
  const box = element(parent, 'details');
  box.className = 'sr-case';
  box.dataset.kind = kind(c, now);
  box.open = focus === c.ticket;
  const title = element(box, 'summary');
  const node = element(box, 'article');
  const roster = await loadRace(c.race).catch(notLoaded('drivers of the race', new Map()));
  const show = id => roster.get(id) || id;
  element(title, 'b', '№' + c.ticket.slice(0, 8) + ' · ' + show(c.pilot));
  const group = box.dataset.kind;
  const me = user.driver.public_id;
  // A decision a judge has given in the race is carried out by itself. Staff are needed only when it got stuck.
  const staff = mode === 'list' && judge && c.canJudge && (!c.live || c.state === 'held');
  const waiting = now < c.due;
  const mine = c.pilot === me;
  const replyBy = c.notices[me] ? c.notices[me] + 86400 : 0;
  const replyOpen =
    !c.live && replyBy > now && !c.answers[me] && group !== 'closed' && !['pending', 'publishing'].includes(c.state);
  const single = Object.keys(c.charges).length === 1;
  const ready = c.state === 'ready';
  const choose = staff && single && ready && !c.quote?.possible;
  let status = states[c.state] || states.waiting;
  if (group === 'waiting') status = tr('Приём ответов', 'Awaiting replies');
  if (group === 'decision') status = labels[1];
  if (choose) status = tr('Выберите пилота', 'Choose a driver');
  if (!staff && group !== 'closed' && !['pending', 'publishing'].includes(c.state)) {
    status = replyOpen
      ? tr('Можно ответить', 'You can reply')
      : waiting
        ? tr('Приём ответов', 'Awaiting replies')
        : states.ready;
  }
  if (c.live) status = c.state === 'published' ? tr('Решение судьи', 'Judge decision') : tr('Обновляем рейтинг', 'Updating ratings');
  if (staff && c.state === 'held') status = tr('Обновите прогноз', 'Refresh preview');
  element(title, 'span', status);
  const role = c.live
    ? tr('Решение по эпизоду гонки', 'Decision on a race incident')
    : mode === 'mine'
      ? mine
        ? tr('Ваша заявка', 'Your appeal')
        : tr('Вы участник', 'Participant')
      : tr('Круг ', 'Lap ') + (c.episode?.cars[0]?.lapNumber ?? '—');
  element(
    title,
    'small',
    role +
      ' · ' +
      (replyOpen
        ? tr('Ответ до ', 'Reply by ') + moscow(replyBy)
        : group === 'waiting'
          ? tr('До ', 'Until ') + moscow(c.due)
          : moscow(c.filed)),
  );
  box.dataset.ticket = c.ticket;
  box.dataset.find = [
    c.ticket,
    show(c.pilot),
    c.race,
    c.item,
    ...(c.episode?.cars || []).flatMap(car => car.driverIds.map(show)),
  ]
    .join(' ')
    .toLowerCase();
  const tip = element(node, 'div');
  tip.className = 'sr-next';
  const line = (label, body) => {
    element(tip, 'strong', label);
    element(tip, 'p', body);
  };
  if (c.live && c.recipient === me && group === 'closed')
    element(
      tip,
      'small',
      tr(
        'Не согласны — подайте апелляцию в разборе SR этой гонки.',
        'If you disagree, file an appeal in the SR details of this race.',
      ),
    );
  if (group === 'closed')
    line(
      status,
      c.state === 'published'
        ? tr(
            'Рейтинг обновлён. Итог по каждому пилоту указан ниже.',
            'Ratings updated. See each driver’s result below.',
          )
        : tr('Исходные списания остаются в силе.', 'The original deductions stand.'),
    );
  else if (['pending', 'publishing'].includes(c.state) || (c.live && !staff))
    line(
      status,
      tr(
        'Система сама обновит дело после подтверждения. Повторно отправлять решение не нужно.',
        'This case updates after confirmation. No need to submit the decision again.',
      ),
    );
  else if (staff) {
    if (c.state === 'held')
      line(
        status,
        tr(
          'Данные не удалось подтвердить. Сверьте материалы и запросите новый прогноз ниже.',
          'The data could not be confirmed. Check the evidence and refresh the preview below.',
        ),
      );
    else if (!ready)
      line(
        status,
        tr(
          'Прогноз появится автоматически. Нажмите «Обновить», чтобы проверить готовность.',
          'The preview is automatic. Use Refresh to check progress.',
        ),
      );
    else if (choose)
      line(
        status,
        tr(
          'Списание есть только у заявителя. Для переноса выберите другого пилота ниже. Для отказа перенос не нужен.',
          'Only the applicant was charged. Select another driver below to transfer the deduction. You may deny without a transfer.',
        ),
      );
    else if (waiting)
      line(
        tr('Изучите материалы', 'Review the evidence'),
        tr(
          'Участники ещё могут ответить. Пока можно проверить прогноз SR.',
          'Participants can still reply. You can review the SR preview now.',
        ),
      );
    else
      line(
        tr('Можно вынести решение', 'Ready for a decision'),
        tr(
          'Сверьте видео, ответы и прогноз SR. Укажите причину и подтвердите решение.',
          'Check the video, replies and SR preview. Explain and confirm your decision.',
        ),
      );
    if (waiting)
      element(
        tip,
        'small',
        tr('Решение доступно с ', 'Decision available from ') +
          moscow(c.due) +
          tr('. После этого нажмите «Обновить».', '. Then select Refresh.'),
      );
  } else if (replyOpen)
    line(
      tr('Ваш ответ до ', 'Reply by ') + moscow(replyBy),
      tr(
        'Посмотрите видео и выберите, согласны ли вы с пересмотром. Можно добавить своё видео.',
        'Watch the video and choose whether you agree. You can add your own video.',
      ),
    );
  else if (waiting)
    line(
      mine
        ? tr('Заявка принята', 'Appeal received')
        : c.answers[me]
          ? tr('Ответ сохранён', 'Reply saved')
          : tr('Ваш срок ответа истёк', 'Your reply window has closed'),
      tr('Судья сможет принять решение с ', 'A judge can decide from ') +
        moscow(c.due) +
        tr('. Сейчас от вас ничего не требуется.', '. No action needed.'),
    );
  else
    line(
      states.ready,
      tr(
        'Судья проверит материалы. Решение и изменения SR появятся здесь.',
        'A judge will review the evidence. The decision and SR changes will appear here.',
      ),
    );
  if (judge && mode === 'list' && !c.canJudge && group !== 'closed')
    element(
      node,
      'p',
      tr(
        'Вы участвуете в деле. Решение принимает другой судья.',
        'You are involved. Another judge must rule.',
      ),
    ).className = 'sr-note';
  const ms = c.episode?.raceElapsedMs;
  element(
    node,
    'h3',
    tr('Эпизод', 'Incident') +
      (ms == null
        ? ''
        : ' · ' + Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0')),
  );
  if (judge)
    addRecordingButton(element(node, 'p'), c.race, { driver: c.pilot, t: secondsBefore(ms) });
  for (const car of c.episode?.cars || [])
    for (const id of car.driverIds) {
      const cost = c.charges[id];
      element(
        node,
        'p',
        show(id) +
          ' · ' +
          tr('Круг ', 'Lap ') +
          (car.lapNumber ?? '—') +
          (cost != null ? ' · −' + amount(cost) + ' SR' : ''),
      );
    }
  const tech = element(node, 'details');
  element(tech, 'summary', tr('Номера гонки и эпизода', 'Race and incident IDs'));
  element(
    tech,
    'small',
    moscow(c.filed) +
      ' · ' +
      tr('Гонка ', 'Race ') +
      c.race.slice(0, 12) +
      ' · ' +
      tr('Эпизод ', 'Incident ') +
      c.item.slice(0, 12),
  );
  if (!c.live) element(node, 'h3', tr('Материалы заявителя', 'Applicant evidence'));
  for (const [desc, url] of c.live ? [] : c.materials) {
    element(node, 'p', desc);
    if (url) link(node, tr('Открыть видео', 'Watch video'), url);
  }
  if (Object.keys(c.answers).length) element(node, 'h3', tr('Ответы участников', 'Participant replies'));
  for (const [id, a] of Object.entries(c.answers)) {
    element(
      node,
      'p',
      show(id) + ' · ' + (a.agree ? tr('Согласен', 'Agrees') : tr('Возражает', 'Objects')) + ' ' + a.comment,
    );
    link(node, tr('Материал ответа', 'Reply evidence'), a.video);
  }
  const send = async (action, payload) => {
    await post({ action, ticket: c.ticket, version: c.version, key: crypto.randomUUID(), ...payload });
    focus = c.ticket;
    filter = 'all';
    search = '';
    page = 0;
    try {
      await render();
    } catch {
      dialog.textContent = tr(
        'Сохранено. Обновите страницу, чтобы увидеть результат.',
        'Saved. Reload to see the result.',
      );
    }
  };
  if (c.state === 'published' || c.state === 'rejected') {
    element(node, 'h3', tr('Решение судьи', 'Judge decision'));
    element(node, 'p', c.reason).className = 'ruling';
    if (c.actual)
      for (const id of Object.keys(c.quote.changes)) {
        element(
          node,
          'p',
          show(id) +
            ' · ' +
            tr('Изменение SR ', 'SR change ') +
            (c.actual[id] > 0 ? '+' : '') +
            amount(c.actual[id] ?? 0),
        );
      }
    return;
  }
  if (c.live) {
    element(node, 'h3', tr('Решение судьи', 'Judge decision'));
    element(node, 'p', c.reason).className = 'ruling';
  }
  if (c.state === 'pending' || c.state === 'publishing' || (c.live && !staff)) return;
  if (replyOpen) {
    element(node, 'h3', tr('Ваш ответ', 'Your reply'));
    const comment = field(node, tr('Комментарий обязателен для возражения', 'Explain an objection'));
    const video = field(node, tr('Видео HTTPS, по желанию', 'Optional HTTPS video'), 'input');
    const reply = agree => send('reply', { agree, comment: comment.value, video: video.value });
    button(node, tr('Согласен с пересмотром', 'Agree to review'), () => reply(true), 'positive');
    button(node, tr('Возражаю', 'Object'), () => reply(false), 'negative');
  }
  if (c.pilot === me && !c.live) {
    const more = element(node, 'details');
    element(more, 'summary', tr('Дополнить материалы', 'Add evidence'));
    const desc = field(more, tr('Комментарий', 'Comment'));
    const url = field(more, tr('Видео HTTPS (необязательно)', 'HTTPS video (optional)'), 'input');
    button(more, tr('Добавить', 'Add'), () =>
      send('file', {
        race: c.race,
        item: c.item,
        pilot: me,
        kind: 'contacts',
        description: desc.value,
        videoUrl: url.value,
      }),
    );
  }
  if (!staff) return;
  if (c.state === 'preview') return;
  if (!ready) {
    button(node, tr('Обновить прогноз SR', 'Refresh SR preview'), () =>
      send('preview', { recipient: (!c.live && c.recipient) || null }),
    );
    return;
  }
  const q = c.quote;
  let select, grant, deny, refresh;
  if (single) {
    const transfer = element(node, 'details');
    transfer.open = !q.possible;
    element(
      transfer,
      'summary',
      q.possible
        ? tr('Изменить пилота для переноса', 'Change the driver')
        : tr('Кому перенести списание?', 'Who should receive the deduction?'),
    );
    element(
      transfer,
      'p',
      tr(
        'Выберите пилота только для переноса списания. После подтверждения новый участник получит 24 часа на ответ. Рейтинг пока не изменится.',
        'Choose a driver only for a transfer. Once confirmed, a new participant gets 24 hours to reply. Ratings stay unchanged for now.',
      ),
    );
    select = element(transfer, 'select');
    select.setAttribute('aria-label', tr('Пилот для переноса списания', 'Driver to charge'));
    element(select, 'option', tr('Выберите пилота гонки', 'Select a driver')).value = '';
    for (const [id, name] of roster)
      if (id !== me && id !== c.pilot) element(select, 'option', name).value = id;
    if (c.recipient && !roster.has(c.recipient))
      element(select, 'option', show(c.recipient)).value = c.recipient;
    select.value = c.recipient || '';
    if (!roster.size)
      element(
        transfer,
        'p',
        tr('Не удалось загрузить пилотов. Обновите страницу.', 'Could not load drivers. Reload the page.'),
      );
    refresh = button(
      transfer,
      tr('Подтвердить выбор и обновить прогноз', 'Confirm driver and update preview'),
      async () => {
        const id = select.value;
        if (!id || id === c.recipient) return;
        const msg =
          tr('Пересчитать прогноз для ', 'Update the preview for ') +
          show(id) +
          '?' +
          (!c.notices[id]
            ? tr(
                ' Пилот получит уведомление и 24 часа на ответ.',
                ' The driver will be notified and have 24 hours to reply.',
              )
            : '');
        if (confirm(msg)) await send('preview', { recipient: id });
      },
    );
    refresh.disabled = true;
    select.onchange = () => {
      const changed = select.value !== (c.recipient || '');
      refresh.disabled = !select.value || !changed;
      if (grant) grant.disabled = changed;
      if (deny) deny.disabled = changed;
      hint.hidden = !changed;
    };
  }
  const hint = element(
    node,
    'p',
    tr(
      'Выбор изменён. Подтвердите его выше или верните прежнее значение.',
      'Selection changed. Confirm it above or restore the previous selection.',
    ),
  );
  hint.className = 'sr-note';
  hint.hidden = true;
  if (q.possible) {
    element(node, 'h3', tr('Если удовлетворить апелляцию', 'If you grant the appeal'));
    element(
      node,
      'small',
      tr(
        'Прогноз SR после этой гонки. Рейтинг ещё не изменился.',
        'Projected SR after this race. Ratings have not changed yet.',
      ),
    );
    for (const [id, x] of Object.entries(q.changes)) {
      const row = element(node, 'div');
      row.className = 'sr-forecast';
      element(row, 'span', show(id));
      const diff = Number(x.after) - Number(x.before);
      const score = element(row, 'b', amount(x.before) + ' → ' + amount(x.after) + ' SR');
      score.dataset.sign = diff > 0 ? 'up' : diff < 0 ? 'down' : 'same';
    }
  } else if (!single)
    element(
      node,
      'p',
      tr(
        'Перенести списание невозможно. Если данные изменились, обновите список.',
        'Transfer unavailable. Refresh the list if the evidence has changed.',
      ),
    );
  element(
    node,
    'p',
    tr('При отказе все исходные списания сохранятся.', 'Denying the appeal keeps the original deductions.'),
  );
  if (waiting) return;
  const reason = field(
    node,
    tr('Причина решения · увидят участники', 'Reason for decision · visible to participants'),
  );
  reason.placeholder = tr(
    'Что видно на видео и почему вы приняли это решение?',
    'What did the evidence show and why did you reach this decision?',
  );
  const decide = async accept => {
    if (!reason.value.trim()) {
      reason.focus();
      throw Error(tr('Укажите причину решения.', 'Explain your decision.'));
    }
    if (select && select.value !== (c.recipient || ''))
      throw Error(tr('Подтвердите выбор пилота.', 'Confirm the selected driver.'));
    const question = accept
      ? tr('Удовлетворить апелляцию и отправить SR на пересчёт?', 'Grant the appeal and recalculate SR?')
      : tr(
          'Отклонить апелляцию и сохранить исходные списания?',
          'Deny the appeal and keep the original deductions?',
        );
    if (
      confirm(question + '\n№' + c.ticket.slice(0, 8) + ' · ' + show(c.pilot) + '\n' + reason.value.trim())
    ) {
      if (grant) grant.disabled = true;
      if (deny) deny.disabled = true;
      try {
        await send('decide', { accept, reason: reason.value.trim(), quote: q.hash });
      } finally {
        if (grant) grant.disabled = false;
        if (deny) deny.disabled = false;
      }
    }
  };
  if (q.possible) grant = button(node, tr('Удовлетворить', 'Accept'), () => decide(true), 'positive');
  deny = button(node, tr('Отклонить', 'Reject'), () => decide(false), 'negative');
}

let focus = requested || '',
  alerts = [];
async function render() {
  const data = await post({ action: mode, page, focus });
  const content = document.createDocumentFragment();
  const head = element(content, 'header');
  element(head, 'h2', tr('Апелляции SR', 'SR appeals'));
  if (judge) button(head, tr('К модерации', 'Moderation'), leave);
  else button(head, tr('В кабинет', 'My account'), () => location.assign((en ? '/en' : '') + '/account/'));
  const nav = element(content, 'nav');
  const tab = async target => {
    mode = target;
    page = 0;
    filter = 'all';
    search = '';
    await render();
  };
  button(nav, tr('Мои дела', 'My cases'), () => {
    focus = '';
    return tab('mine');
  });
  if (judge)
    button(nav, tr('Очередь судьи', 'Judge queue'), () => {
      focus = '';
      return tab('list');
    });
  for (const [i, b] of Array.from(nav.children).entries())
    b.setAttribute('aria-pressed', String(mode === (i ? 'list' : 'mine')));
  if (mode === 'mine') {
    const help = element(
      content,
      'p',
      tr(
        'Чтобы подать апелляцию, откройте гонку и нажмите «Разбор SR» в своей строке. ',
        'Open your race and choose SR details in your row to appeal. ',
      ),
    );
    element(help, 'a', tr('Архив гонок', 'Race archive')).href = (en ? '/en' : '') + '/races/';
  }
  if (!data.items.length && !focus)
    element(content, 'p', tr('Дел на этой странице нет.', 'No cases on this page.'));
  button(nav, tr('Обновить', 'Refresh'), () => {
    const open = dialog.querySelector('.sr-case[open]:not([hidden])');
    focus = open?.dataset.ticket || '';
    return render();
  });
  if (focus && page === 0 && !data.items.some(c => c.ticket === focus))
    element(
      content,
      'p',
      tr('Дело не найдено или недоступно этому аккаунту.', 'Case unavailable for this account.'),
    ).className = 'sr-note';
  if (mode === 'list')
    element(
      content,
      'small',
      tr(
        '«К решению» показывает дела, где срок ответа уже истёк. Прогноз SR готовится автоматически.',
        'To decide shows cases past the reply deadline. SR previews are automatic.',
      ),
    );
  const bar = element(content, 'div');
  bar.className = 'sr-tools';
  const input = element(bar, 'input');
  input.type = 'search';
  input.placeholder = tr('Номер дела, пилот или гонка', 'Case, driver or race');
  input.setAttribute('aria-label', input.placeholder);
  input.value = search;
  const tools = element(bar, 'div');
  const count = element(bar, 'small');
  count.setAttribute('aria-live', 'polite');

  const events = {
    filed: tr('Новая апелляция', 'Appeal filed'),
    affected: tr('Вас указали участником', 'You were named as a participant'),
    reply: tr('Ответ участника', 'Participant reply'),
    evidence: tr('Новые материалы', 'New evidence'),
    decided: tr('Решение судьи', 'Judge decision'),
    published: tr('Изменения опубликованы', 'Changes published'),
    rejected: tr('Отказ', 'Rejected'),
  };
  const notifications = element(content, 'details');
  notifications.hidden = !alerts.length;
  element(notifications, 'summary', tr('Мои уведомления', 'My notifications') + ' · ' + alerts.length);
  for (const n of alerts)
    button(
      notifications,
      fmt(n.created) + ' · ' + (events[n.event] || n.event) + ' №' + n.ticket.slice(0, 8),
      async () => {
        focus = n.ticket;
        alerts = [];
        await tab('mine');
      },
    );
  if (!data.items.length) element(content, 'p', tr('Обращений пока нет', 'No cases yet'));
  const groups = new Map();
  for (const c of data.items) {
    const key = c.race + c.item;
    if (!groups.has(key)) groups.set(key, element(content, 'section'));
    await card(groups.get(key), c, data.now);
  }
  const boxes = [...content.querySelectorAll('.sr-case')];
  const apply = () => {
    const found = boxes.filter(box =>
      box.dataset.find.includes(search.trim().replace(/^№/, '').toLowerCase()),
    );
    for (const box of boxes)
      box.hidden = !found.includes(box) || (filter !== 'all' && box.dataset.kind !== filter);
    for (const btn of tools.children) {
      const k = btn.dataset.group;
      btn.setAttribute('aria-pressed', String(filter === k));
      btn.textContent =
        labels[filters.indexOf(k)] + ' · ' + found.filter(b => k === 'all' || b.dataset.kind === k).length;
    }
    count.textContent =
      tr('Показано на странице ', 'Shown on page ') +
      boxes.filter(b => !b.hidden).length +
      ' / ' +
      boxes.length;
  };
  for (const k of filters) {
    if (k === 'decision' && mode !== 'list') continue;
    const btn = button(tools, '', () => {
      filter = k;
      apply();
    });
    btn.dataset.group = k;
  }
  input.oninput = () => {
    search = input.value;
    apply();
  };
  apply();
  if (page > 0)
    button(nav, tr('Назад', 'Back'), async () => {
      page--;
      await render();
    });
  if (data.more)
    button(nav, tr('Далее', 'Next'), async () => {
      page++;
      await render();
    });
  if (!focus && mode === 'mine' && boxes.length === 1) boxes[0].open = true;
  dialog.replaceChildren(content);
  dialog.scrollTop = 0;
}
async function start() {
  if (opening) return;
  opening = true;
  try {
    user = await readMe();
    if (!user?.authenticated || !user.linked || !user.csrf_token) {
      if (requested || inline) {
        const note = element(
          document.body,
          'p',
          tr(
            'Для просмотра апелляции войдите и привяжите профиль.',
            'Sign in and link your profile to see the appeal.',
          ),
        );
        note.className = 'sr-login';
      }
      return;
    }
    alerts = (await post({ action: 'inbox' }).catch(notLoaded('answers to appeals', { items: [] }))).items || [];
    dialog.textContent = tr('Загрузка…', 'Loading…');
    navigation();
    // The menu of this page is drawn again when a tab is changed.
    new MutationObserver(navigation).observe(document.getElementById('page-view') || document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });
    if (!inline) return;
    try {
      const rights = await fetch(AUTH + '/v1/reports/me', { credentials: 'include', cache: 'no-store' });
      if (!rights.ok && rights.status !== 403)
        throw Error(
          tr('Не удалось проверить доступ. Обновите страницу.', 'Cannot verify access. Reload the page.'),
        );
      judge = rights.ok && (await rights.json()).judge === true;
      mode = judge && querySR.get('view') !== 'mine' ? 'list' : 'mine';
      await render();
      if (alerts.length && dialog.isConnected)
        await post({ action: 'seen', through: alerts[0].id }).catch(notLoaded('mark of a read answer'));
    } catch (e) {
      dialog.textContent = e.message;
      button(dialog, tr('Повторить', 'Retry'), () => location.reload());
    }
  } finally {
    opening = false;
  }
}

export const startAppeals = () => start().catch(notLoaded('appeals'));
