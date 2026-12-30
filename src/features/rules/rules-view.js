import {COMMUNITY_SECTIONS,RACING_SECTIONS,PENALTY_SECTIONS,PENALTY_NOTES,COPYRIGHT,RULE_LINKS} from './rules-content.js';
import {isRulesHash,siteHref} from '../../../v2/site-routing.js';

/** Replay numbers are permanent, independent of the order of the allowed and prohibited moves. */
export function rulesTarget(hash) {
  const match = /^#rules(?:-(racing|penalties|community|reports|examples))?(?:\/([1-6])(\/lesmo)?)?$/.exec(hash);
  if (!match || (match[2] && match[1] !== 'examples')) return null;
  if (!match[2]) return {tab: match[1] || 'racing'};
  return {tab: 'examples', mode: Number(match[2]) - 1, turn: match[3] ? 1 : 0};
}

const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const mounted = new WeakMap();
const COPY = {
  ru:{title:'Правила сообщества и гонок',intro:'Уважение к участникам. Предсказуемость на трассе. Чистая борьба.',
    racing:'На трассе',penalties:'Штрафы',community:'Сообщество',reports:'Репорт',examples:'Примеры',
    copy:'Скопировать ссылку',shortCopy:'Копировать',toRules:'На правила',toTab:'На вкладку',toExample:'На пример',copied:'Готово ✓',
    racingLead:'Регламент закрытых гонок · 03.10.2026',communityLead:'Общение и участие в сообществе ASG Racing',
    penaltiesLead:'Нарушение, последствия и соответствующее наказание — в одном месте.',
    code:'Пункт',violation:'Нарушение',sanction:'Наказание',reference:'Подробнее в Discord',notes:'Дополнения к штрафной сетке',
    penaltiesKey:'Обозначения',dt:'Проезд через питлейн',sg:'Остановка в боксах на 30 секунд',dsq:'Дисквалификация',strike:'Страйк',ban:'Блокировка',
    overlapTitle:'Где начинается база соперника',
    ahead:'Впереди идущий',attacking:'Атакующий',axle:'Ось заднего колеса',zone:'База соперника',
    copyright:'© 2026 ASG Racing. Все права защищены.',original:'Официальный текст — на русском языке.',
  },
  en:{title:'Community and racing rules',intro:'Respect for participants. Predictable driving. Clean racing.',
    racing:'On track',penalties:'Penalties',community:'Community',reports:'Report',examples:'Examples',
    copy:'Copy link',shortCopy:'Copy',toRules:'All rules',toTab:'This tab',toExample:'This example',copied:'Copied ✓',
    racingLead:'Closed-race regulations · 03 Oct 2026',communityLead:'Communication and participation in the ASG Racing community',
    penaltiesLead:'Violations, consequences and the applicable penalties in one place.',
    code:'Rule',violation:'Violation',sanction:'Penalty',reference:'Read more on Discord',notes:'Additional penalty provisions',
    penaltiesKey:'Abbreviations',dt:'Drive through the pit lane',sg:'30-second stop-and-go',dsq:'Disqualification',strike:'Strike',ban:'Ban',
    overlapTitle:'Where overlap begins',
    ahead:'Car ahead',attacking:'Attacker',axle:'Rear axle',zone:'Overlap zone',
    copyright:'© 2026 ASG Racing. All rights reserved.',original:'The Russian text is the official version. English is a translation.',
  },
};
function external(url, text) { return `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(text)} <span aria-hidden="true">↗</span></a>`; }
function sectionHtml(section,lang,copy,table=false) {
  const targets={'2.1':'penalties-contact','2.2':'penalties-rejoin','2.4':'penalties-contact'};
  const rows = section.items.map(row => table
    ? `<tr><td class="asg-rule-code">${escape(row.code)}</td><td>${escape(row.text[lang])}</td><td>${targets[row.code]?`<a data-rules-jump="${targets[row.code]}" href="#asg-rules-${targets[row.code]}">${escape(row.penalty[lang])} ↓</a>`:`<span class="asg-rule-penalty">${escape(row.penalty[lang])}</span>`}</td></tr>`
    : `<li><span class="asg-rule-code">${escape(row.code)}</span><div>${escape(row.text[lang])}${row.reference?`<small>${external(RULE_LINKS[row.reference],copy.reference)}</small>`:''}</div></li>`).join('');
  return `<section class="asg-rule-section" id="asg-rules-${escape(section.id)}"><header><h3>${escape(section.title[lang])}</h3>${section.reference?external(RULE_LINKS[section.reference],copy.reference):''}</header>${table
    ? `<table><caption class="asg-rules-sr">${escape(section.title[lang])}</caption><thead><tr><th scope="col">${copy.code}</th><th scope="col">${copy.violation}</th><th scope="col">${copy.sanction}</th></tr></thead><tbody>${rows}</tbody></table>`
    : `<ol class="asg-rule-list">${rows}</ol>`}</section>`;
}
// The threshold passes through the centres of the blue car's rear wheels.
// Switch only the attacking car's position to isolate the decisive crossing.
function overlapFigure(c) {
  const ru = c === COPY.ru;
  const bumper = ru ? 'Край бампера' : 'Bumper edge';
  const axle = ru ? 'Задняя ось соперника' : 'Opponent’s rear axle';
  const text = ru
    ? 'Вход в базу засчитывается в момент, когда край переднего бампера атакующего пересекает линию задней оси соперника. Если это произошло до начала поворота, оба пилота обязаны оставить друг другу место.'
    : 'Overlap begins the moment the leading edge of the attacker’s front bumper crosses the line through the other car’s rear axle. If this happens before turn-in, both drivers must leave each other room.';
  const car = (x,y,color) => `<g transform="translate(${x} ${y})" fill="${color}" stroke="${color}" stroke-width="2" stroke-linejoin="round">
    <path d="M4 4H185Q215 4 236 16L240 25V54L236 63Q215 75 185 75H4Q0 65 0 40T4 4Z" fill-opacity=".25"/>
    <path d="M16 1V78M53 4L85 14H146L177 4M53 75L85 65H146L177 75" fill="none"/>
    <path d="M60 20L93 13V66L60 59ZM145 13L175 19Q184 39 175 60L145 66Z" fill="#0d1926"/>
    <path d="M37 4H71M37 75H71M167 4H201M167 75H201" stroke="#050d16" stroke-width="7"/>
    <path d="M223 13L231 23M223 66L231 56" stroke="white" stroke-width="4"/></g>`;
  const panel = crossed => {
    const key = crossed ? 'after' : 'before';
    const title = crossed ? (ru ? 'Вход в базу есть' : 'Overlap established') : (ru ? 'Входа в базу ещё нет' : 'No overlap yet');
    const detail = crossed ? (ru ? 'Передний бампер пересёк линию' : 'Front bumper has crossed the line') : (ru ? 'Передний бампер не дошёл до линии' : 'Front bumper is short of the line');
    const accent = crossed ? '#68e8c3' : '#ffcb71';
    const axis = 264;
    const edge = axis + (crossed ? 9 : -13);
    return `<div class="overlap-state">
      <strong style="color:${accent}">${title}</strong>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 276" role="img" aria-labelledby="overlap-${key}-title" font-family="Manrope,Arial,sans-serif">
        <title id="overlap-${key}-title">${title}. ${detail}.</title>
        <rect width="480" height="276" rx="6" fill="#0a1724"/>
        <path d="M0 36H480M0 141H480M0 248H480" stroke="#284055" stroke-width="1.4"/>
        <rect x="264" y="36" width="130" height="212" fill="#43d8b0" fill-opacity=".12"/>
        <path d="M34 87H125M114 77L125 87L114 97" stroke="#86a4be" stroke-width="3" fill="none"/>
        <g id="overlap-${key}-leader">${car(axis-54,49,'#66c3ff')}</g>
        <g id="overlap-${key}-attacker">${car(edge-240,155,'#ff708d')}</g>
        <g id="overlap-${key}-threshold" stroke="#78ebd2">
          <path d="M264 35V248" stroke-width="2" stroke-dasharray="5 4"/>
          <path d="M264 53V124" stroke-width="3"/>
          <circle cx="264" cy="53" r="4" fill="#78ebd2"/>
          <circle cx="264" cy="124" r="4" fill="#78ebd2"/>
        </g>
        <g id="overlap-${key}-bumper" stroke="${accent}">
          <path d="M${edge} 179V210" stroke-width="4" stroke-linecap="round"/>
          <path d="M${edge} 195H306" stroke-width="1.5"/>
          <circle cx="${edge}" cy="195" r="3.5" fill="${accent}"/>
        </g>
        <g font-size="17" font-weight="700">
          <text x="264" y="25" text-anchor="middle" fill="#8debd5">${axle}</text>
          <text x="314" y="201" fill="${accent}">${bumper}</text>
          <text x="329" y="268" fill="#8debd5" text-anchor="middle" font-size="15">${c.zone}</text>
        </g>
      </svg>
      <span>${detail}</span>
    </div>`;
  };
  return `<figure class="asg-rules-diagram" id="asg-rules-overlap">
    <h3>${c.overlapTitle}</h3>
    <div class="overlap-pair">${panel(false)}${panel(true)}</div>
    <figcaption>${text}</figcaption>
  </figure>`;
}

// The two entry points use the same intake form in v2/reports.
function reportGuide(lang) {
  const tx = (ru,en) => lang === 'en' ? en : ru;
  const prefix = tx('','/en');
  const entries = [
    [tx('Из архива гонок','From the race archive'),tx('Откройте «Архив» → «Архив гонок». Найдите гонку по дате и трассе и откройте результаты.', 'Go to Archive → Race archive. Find the race by date and circuit and open the results.')],
    [tx('Из профиля пилота','From a driver profile'),tx('В профиле пилота откройте «История гонок». Нажмите на строку нужного заезда, чтобы открыть результаты.', 'Open Race history in the driver’s profile. Select the race row to see the results.')],
  ];
  const steps = [
    [tx('Выберите пилота','Choose the driver'),tx('В результатах нажмите «Подать репорт» рядом с пилотом, на которого подаёте жалобу. Гонка и пилот уже будут выбраны. При необходимости добавьте других участников инцидента.', 'Click “Submit report” beside the driver you want to report. The race and driver are preselected. Add other drivers involved if needed.')],
    [tx('Опишите эпизод','Describe the incident'),tx('Укажите круг и поворот, действия пилотов и последствия. Выберите нарушение. Добавьте до 10 доступных HTTPS-ссылок на доказательства, каждую с новой строки. Для каждого видео укажите время от начала ролика, например 02:14.', 'Give the lap, corner, actions and consequences. Choose the infringement. Add up to 10 accessible HTTPS evidence links, one per line. Give the timestamp from the start of each video, for example 02:14.')],
    [tx('Проверьте и отправьте','Review and send'),tx('Нажмите «Проверить репорт». Сверьте гонку, пилотов и материалы. До нажатия «Отправить репорт» это черновик. Если прошло больше 24 часов, укажите причину задержки.', 'Click “Review report”. Check the race, drivers and evidence. Your report is a draft until you submit it. After 24 hours, explain the delay.')],
    [tx('Следите за решением','Follow the decision'),tx('После регистрации нажмите «Открыть репорт». В карточке дела можно читать ответы судьи и добавлять материалы. Вернуться к делу можно через раздел «Репорты».', 'Once registered, click “Open report”. Follow the judge’s replies and add evidence in the case. Return to the case through Reports.')],
  ];
  return `<div class="rule-report"><h3>${tx('Как подать репорт на сайте','How to report an incident')}</h3>
    <p>${tx('Войдите через Steam и откройте результаты гонки одним из двух способов.','Sign in through Steam and use either route to the race results.')}</p>
    <div class="rule-entries">${entries.map(([title,body])=>`<section><h4>${title}</h4><p>${body}</p></section>`).join('')}</div>
    <ol class="asg-rule-list">${steps.map(([title,body],i)=>`<li><span class="asg-rule-code">0${i+1}</span><div><strong>${title}</strong><p>${body}</p></div></li>`).join('')}</ol>
    <nav><a href="${prefix}/races/">${tx('Открыть архив гонок','Open race archive')} →</a><a href="${prefix}/reports/">${tx('Перейти к репортам','Go to reports')} →</a></nav></div>`;
}
export function renderRules(language='ru') {
  const lang = language === 'en' ? 'en' : 'ru', c = COPY[lang];
  const titles = ['racing','penalties','community','reports','examples'];
  const panel = (id,html) => `<section id="asg-rules-panel-${id}" role="tabpanel" aria-labelledby="asg-rules-tab-${id}" tabindex="0"${id==='racing'?'':' hidden'}>${html}</section>`;
  return `<article class="asg-rules" lang="${lang}"><header class="asg-rules-hero"><p class="asg-rules-eyebrow">ASG RACING / RULEBOOK</p><h2>${c.title}</h2><p>${c.intro}</p><div class="asg-rules-edition"><span>10.12.2026</span><span>${c.original}</span></div></header><nav class="asg-rules-tabs" role="tablist" aria-label="${c.title}">${titles.map((id,i)=>`<button type="button" id="asg-rules-tab-${id}" role="tab" data-rules-tab="${id}" aria-controls="asg-rules-panel-${id}" aria-selected="${i===0}" tabindex="${i===0?'0':'-1'}"><span aria-hidden="true">0${i+1}</span>${c[id]}</button>`).join('')}</nav>
  <div class="asg-rules-share" role="group" aria-label="${c.copy}">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>
    <span>${c.copy}</span><span class="short">${c.shortCopy}</span>
    <button type="button" data-rules-copy="rules" aria-live="polite">${c.toRules}</button>
    <button type="button" data-rules-copy="tab" aria-live="polite">${c.toTab}</button>
    <button type="button" data-rules-copy="example" aria-live="polite" hidden>${c.toExample}</button>
    <input readonly hidden aria-label="${c.copy}">
  </div>
  ${panel('racing',`<p class="asg-rules-lead">${c.racingLead}</p><nav class="asg-rules-index" aria-label="${c.racing}">${RACING_SECTIONS.map(s=>`<a href="#asg-rules-${s.id}" data-rules-jump="${s.id}">${escape(s.title[lang])} ↓</a>`).join('')}<a data-rules-jump="overlap" href="#asg-rules-overlap">${c.overlapTitle} ↓</a></nav>${RACING_SECTIONS.map(s=>sectionHtml(s,lang,c)).join('')}${overlapFigure(c)}`)}
  ${panel('penalties',`<p class="asg-rules-lead">${c.penaltiesLead}</p><dl class="asg-rules-key">${[['DT',c.dt],['SG30',c.sg],['DSQ',c.dsq],['STRIKE',c.strike],['BAN',c.ban]].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>${PENALTY_SECTIONS.map(s=>sectionHtml(s,lang,c,true)).join('')}<aside class="asg-rules-note"><h3>${c.notes}</h3><ul>${PENALTY_NOTES.map(note=>`<li>${escape(note[lang])}</li>`).join('')}</ul></aside>`)}
  ${panel('community',`<p class="asg-rules-lead">${c.communityLead}</p>${COMMUNITY_SECTIONS.map(s=>sectionHtml(s,lang,c)).join('')}`)}
  ${panel('reports',reportGuide(lang))}
  ${panel('examples','<div data-examples></div>')}
  <footer class="asg-rules-copyright"><strong>${c.copyright}</strong><p>${escape(COPYRIGHT[lang])}</p></footer></article>`;
}
// Keep the selected link available for manual copying when the browser blocks clipboard access.
function bindCopy(share,lang,options) {
  const field = share.querySelector('input');
  const home = new URL(siteHref('',lang),location.origin);
  let reset;
  function clear() {
    field.hidden = true;
    reset?.();
  }
  share.addEventListener('click', async event => {
    const button = event.target.closest('[data-rules-copy]');
    if (!button) return;
    clear();
    // Share a public address without profile IDs, filters or other current-page parameters.
    const url = home.href + button.dataset.hash;
    try {
      await navigator.clipboard.writeText(url);
      if (options.signal.aborted || url !== home.href + button.dataset.hash) return;
      clear();
      const label = button.textContent;
      button.textContent = COPY[lang].copied;
      const timer = setTimeout(clear,1600);
      reset = () => {
        clearTimeout(timer);
        button.textContent = label;
        reset = null;
      };
    } catch {
      if (options.signal.aborted || url !== home.href + button.dataset.hash) return;
      field.value = url;
      field.hidden = false;
      field.select();
    }
  },options);
  return clear;
}

export function mountRules(host, language='ru', hash) {
  mounted.get(host)?.();
  const initial = rulesTarget(hash);
  const lang = language === 'en' ? 'en' : 'ru', c = COPY[lang];
  if (!document.querySelector('link[data-asg-rules-style]')) {
    const style = document.createElement('link');
    style.rel='stylesheet'; style.href='/styles/components/racing-rules.css';
    style.dataset.asgRulesStyle='true'; document.head.append(style);
  }
  host.innerHTML = renderRules(lang);
  const controller = new AbortController(), options={signal:controller.signal};
  const tabs=[...host.querySelectorAll('[data-rules-tab]')];
  const target = host.querySelector('[data-examples]');
  const dialog = host.closest('dialog');
  const returnHash = isRulesHash(location.hash) ? '' : location.hash;
  dialog?.addEventListener('close',()=>{
    if (!dialog.open && isRulesHash(location.hash)) {
      history.replaceState(history.state,'',location.pathname + location.search + returnHash);
    }
    controller.abort();
  },options);
  const share = host.querySelector('.asg-rules-share');
  const clearCopy = bindCopy(share,lang,options);
  share.querySelector('[data-rules-copy="rules"]').dataset.hash = '#rules';
  const tabButton = share.querySelector('[data-rules-copy="tab"]');
  const exampleButton = share.querySelector('[data-rules-copy="example"]');
  const replay = {mode:initial?.mode ?? 5, turn:initial?.turn ?? 0};
  const exampleHash = (mode,turn) => '#rules-examples/' + (mode + 1) + (turn ? '/lesmo' : '');
  exampleButton.dataset.hash = exampleHash(replay.mode,replay.turn);
  let chosen = initial?.mode != null;

  // Replace only the fragment. Switching replays must not fill the browser's history.
  function setAddress(hash) {
    clearCopy();
    if (location.hash !== hash) history.replaceState(history.state,'',hash);
  }
  function selectExample(mode,turn) {
    chosen = true;
    exampleButton.dataset.hash = exampleHash(mode,turn);
    setAddress(exampleButton.dataset.hash);
  }
  let player;
  function select(tab,focus=false) {
    const examples = tab.dataset.rulesTab === 'examples';
    tabButton.dataset.hash = '#rules-' + tab.dataset.rulesTab;
    exampleButton.hidden = !examples;
    if (examples) {
      player ??= import('./examples.js').then(({mountExamples})=>{
        if (target.isConnected && !controller.signal.aborted) mountExamples(target,lang,controller.signal,replay,selectExample);
      }).catch(()=>{
        player = null;
        target.textContent = lang === 'en' ? 'Reopen the tab to try again.' : 'Не удалось загрузить примеры. Откройте вкладку ещё раз.';
      });
    } else target.dispatchEvent(new Event('pause'));
    for (const button of tabs) {
      const active=button===tab;
      button.setAttribute('aria-selected',String(active)); button.tabIndex=active?0:-1;
      host.querySelector('#'+button.getAttribute('aria-controls')).hidden=!active;
    }
    if(focus)tab.focus();
    if (tab.dataset.rulesTab === 'racing' && location.hash !== '#rules-racing') setAddress('#rules');
    else setAddress(examples && chosen ? exampleButton.dataset.hash : tabButton.dataset.hash);
  }
  for (const tab of tabs) {
    tab.addEventListener('click',()=>select(tab),options);
    tab.addEventListener('keydown',event=>{
      const index=tabs.indexOf(tab);
      const target={ArrowRight:(index+1)%tabs.length,ArrowLeft:(index+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
      if(target!==undefined){event.preventDefault();select(tabs[target],true);}
    },options);
  }
  host.addEventListener('click', event=>{
    const jump=event.target.closest('[data-rules-jump]');
    if(jump&&host.contains(jump)){
      event.preventDefault();
      host.querySelector('#asg-rules-'+jump.dataset.rulesJump)?.scrollIntoView({block:'start'});
      return;
    }
  },options);
  select(tabs.find(tab=>tab.dataset.rulesTab===initial?.tab) || tabs[0]);
  const cleanup=()=>controller.abort();
  mounted.set(host,cleanup);
  return cleanup;
}
