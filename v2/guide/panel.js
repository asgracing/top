import guideStyle from './guide.css';
import {createMask} from './mask.js';
import {admission} from './route.js';

const glyphs={
  race:'M5 21V4m0 1c5-5 9 4 15-1v10c-6 5-10-4-15 1',
  servers:'M3 4h18v6H3zM3 14h18v6H3zM7 7h1M7 17h1',
  chart:'M4 20V10h5v10m0 0V4h6v16m0 0v-7h5v7M2 20h20',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21v-2a6 6 0 0 1 6-5h4a6 6 0 0 1 6 5v2',
  compass:'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',
  x:'M6 6l12 12M6 18 18 6', down:'m6 9 6 6 6-6', next:'M4 12h16m-7-7 7 7-7 7',
  prev:'M20 12H4m7 7-7-7 7-7',check:'m4 12 5 5L20 6',replay:'M3 4v6h6M3 10a9 9 0 1 1 1 8'
};
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+glyphs[name]+'"/></svg>';
const icons=['race','servers','chart','person'];

const button = (action, content, cls, label = '') =>
  '<button type="button" data-action="'+action+'" class="'+cls+'" '+(label?'aria-label="'+label+'" title="'+label+'"':'')+'>'+content+'</button>';

// Only fixed guide copy is inserted as markup. All text from the site uses textContent.
export function createPanel(t, steps, signal, dispatch) {
  const host=document.createElement('div');
  host.className='ym-hide-content';
  host.id='asg-pilot-guide';
  host.setAttribute('popover','manual');
  host.style.cssText='all:initial;position:fixed;inset:0;width:100%;height:100%;background:none;pointer-events:none;overflow:visible;z-index:2147483645;display:block;';
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML='<style>'+guideStyle+'</style><div id="mark"></div><div id="aim" hidden></div>'+
   '<section id="tip" role="dialog" aria-labelledby="headline" aria-describedby="explain">'+
   '<header><button id="chapters" aria-label="'+t('Выбрать раздел путеводителя','Choose guide section')+'"></button><span id="count"></span><button id="exit" aria-label="'+t('Закрыть путеводитель','Close guide')+'" title="'+t('Закрыть','Close')+' (Esc)">'+icon('x')+'</button></header>'+
   '<div class="rail" aria-hidden="true"></div><h2 id="headline" tabindex="-1"></h2><div id="inputs" hidden><label>'+t('SA в ACC','SA in ACC')+'<input autocomplete="off" type="text" maxlength="3" inputmode="numeric" id="sa" placeholder="0–99"></label><label>'+t('SR в ASG','SR on ASG')+'<input autocomplete="off" type="text" maxlength="5" inputmode="decimal" id="sr" placeholder="0–9,99"></label></div><p id="explain" aria-live="polite"></p><div id="navList"></div><footer></footer></section>';
  const get = selector => shadow.querySelector(selector);
  const place = createMask(get, signal);
  const chapters = steps.filter(s => s.chapter);
  const heading = get('h2');
  const desc = get('#explain');
  let required;
  let current;
  function check() {
    const missing = admission(get('#sa').value, get('#sr').value, required);
    delete desc.dataset.status;
    if (!missing) desc.textContent = current.hint;
    else if (missing === 'invalid') desc.textContent = t('SA — целое от 0 до 99. SR — от 0 до 9,99.', 'SA is 0–99. SR is 0–9.99.');
    else {
      desc.dataset.status = missing.length ? 'low' : 'ok';
      desc.textContent = missing.length
        ? t('Минимум для этой гонки — ', 'Minimum for this race is ') + missing.join(t(' и ', ' and ')) + '.'
        : t('Оба рейтинга подходят для этой гонки.', 'Both ratings meet the requirements.');
    }
  }
  shadow.addEventListener('input', check);
  shadow.addEventListener('click', event => {
    const control = event.target.closest('button');
    if (control) dispatch(control.dataset.action || control.id);
  });
  signal.addEventListener('abort', () => host.remove());
  function attach() {
    // The native dialog makes elements outside it inert. The guide must move with it.
    const parent = document.querySelector('#v2-modal[open]') || document.body;
    if (host.parentNode !== parent) parent.append(host);
    if (host.matches(':popover-open')) host.hidePopover();
    host.showPopover();
  }
  function show(step, ui, {target, action, phase, menu, back, notice, waiting, error, ratings}) {
    current = step;
    required = ratings;
    const index = steps.findIndex(item => item.id === (step.parent || step.id));
    const section = chapters.findLastIndex(item => steps.indexOf(item) <= index);
    const first = steps.indexOf(chapters[section]);
    const more = (matchMedia('(max-width:600px)').matches && section < 3 ? 1 : 0) + (section === 2 ? 1 : 0);
    const total = (chapters[section + 1] ? steps.indexOf(chapters[section + 1]) : steps.length) - first + more;
    const num = index - first + 1 + (ui.burger ? 0 : step.nav && phase !== 2 && section === 2 ? more - 1 : more);
    const intro = section < 0;
    const label = menu ? t('Все разделы', 'All sections') : intro ? t('Путеводитель', 'Guide') : chapters[section].chapter;
    get('#chapters').innerHTML = icon(menu || intro ? 'compass' : icons[section]) + label + icon('down');
    get('#chapters').setAttribute('aria-expanded', String(menu));
    get('#count').textContent = menu || intro ? '' : num + ' / ' + total;
    get('.rail').hidden = intro || menu;
    get('.rail').innerHTML = Array.from({length:total}, (_,j) => '<i class="'+(j < num ? 'on' : '')+'"></i>').join('');
    heading.textContent = menu ? t('Что показать?', 'What would you like to see?') : ui.title;
    desc.textContent = notice || ui.hint;
    desc.hidden = menu;
    delete desc.dataset.status;
    get('#inputs').hidden = menu || !target || step.id !== 'check';
    if (!get('#inputs').hidden) check();
    get('#navList').hidden = !menu;
    get('#navList').innerHTML = menu ? chapters.map((c,i) =>
      '<button data-action="go-'+c.id+'" '+(section === i ? 'aria-current="step"' : '')+'>'+icon(icons[i])+c.chapter+icon('next')+'</button>').join('') : '';
    const prev = back ? button('back', icon('prev'), 'back', t('Назад','Back')) : '';
    const extra = ui.extra && target ? button('go-'+ui.extra[0], ui.extra[1], 'link') : '';
    const next = error ? t('Повторить', 'Retry') : ui.next;
    get('footer').innerHTML = menu
      ? button('reset',t('С начала','Restart'),'link')+button('return',t('Вернуться','Return'),'next')
      : prev + (intro ? button('menu',t('Все разделы','All sections'),'link') : extra)
        + (waiting || error ? button('skip',t('Пропустить','Skip'),'link') : '')
        + (waiting ? '' : button(error ? 'retry' : 'next',next+icon(step.id === 'finish'?'check':'next'),'next'));
    attach();
    heading.focus({preventScroll:true});
    const tip = get('#tip');
    tip.classList.remove('new');
    void tip.offsetWidth;
    tip.classList.add('new');
    place(step, menu ? null : target, action, phase);
    host.dataset.step = step.id;
  }
  return {
    host, show, place,
    clear() {
      get('#sa').value = '';
      get('#sr').value = '';
    },
    message(hint, title) {
      if (title) heading.textContent = title;
      desc.textContent = hint;
    },
    controls: () => [...shadow.querySelectorAll('button,input')].filter(node => node.offsetHeight)
  };
}
