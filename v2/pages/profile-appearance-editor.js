import {createHttpClient} from '/src/shared/http-client.js';
import {
  APPEARANCE_URL, COVERS, LAYERS, PRESETS, PREVIEW_EVENT, SAVED_EVENT, normalizeEffect,
} from './profile-effects.js?v=20261121studiopolish';

// The profile under the panel is the preview: every choice is shown there at once
// and only the owner sees it until it is saved.
export function openAppearanceEditor({view,auth,text,signal,onClose,onSave}) {
  const root = view.ownerDocument.createElement('section');
  root.className = 'panel profile-appearance-editor';
  root.setAttribute('aria-labelledby','profile-appearance-title');
  view.before(root);
  const show = detail=>view.dispatchEvent(new CustomEvent(PREVIEW_EVENT,{detail}));
  signal.addEventListener('abort',()=>{
    show({effect:null});
    root.remove();
  },{once:true});
  const client = createHttpClient({defaultTimeoutMs:8000});
  mountAppearanceEditor(root,{auth,client,text,signal,onClose,onSave,show,view});
}

function mountAppearanceEditor(root,{auth,client,text,signal,onClose,onSave,show,view}) {
  const doc = root.ownerDocument;
  const language = text('ru','en');
  root.innerHTML = `<header><div><h2 id="profile-appearance-title" tabindex="-1">${text('Оформление профиля','Profile appearance')}</h2>
      <p class="page-help" role="status"></p></div>
    <button type="button" class="button" data-close>${text('Закрыть панель','Close editor')}</button></header><div data-content></div>`;
  const notice = root.querySelector('[role="status"]');
  const content = root.querySelector('[data-content]');
  root.querySelector('[data-close]').addEventListener('click',onClose,{once:true});
  root.querySelector('h2').focus({preventScroll:true});

  let ownRequest;
  let revision;
  let adopt = null;
  const headers = {Accept:'application/json'};
  const request = {credentials:'include',cache:'no-store',signal,headers};
  const layerNames = {
    avatar:text('Рамка аватара','Avatar frame'),banner:text('Эффект шапки','Header effect'),
    cards:text('Контуры плашек','Panel outlines'),entry:text('Появление','Entrance'),
  };
  const headerNames = {
    classic:[text('Старая шапка','Classic header'),text('Компактная, рейтинги и дисциплина в одной строке','Compact, with ratings and discipline in one row')],
    modern:[text('Новая шапка','New header'),text('Большое фото, итоги отдельной строкой','Large photo with totals in a separate row')],
  };
  const coverNames = {track:text('Трассы ASG','ASG tracks'),carbon:'Carbon Red',night:'Night Grid',gold:'Podium Gold'};

  signal.addEventListener('abort',()=>ownRequest?.abort(),{once:true});

  async function load(message) {
    ownRequest?.abort();
    content.replaceChildren();
    notice.textContent = message || text('Загружаем оформление…','Loading appearance…');
    try {
      const current = await client.requestJson(APPEARANCE_URL,request);
      if (signal.aborted) return;
      if (!Number.isInteger(current.revision) || current.revision < 0) throw Error('appearance_revision');
      revision = current.revision;
      render(current,message);
    } catch (error) {
      if (signal.aborted) return;
      notice.textContent = error.status === 401 ? text('Войдите через Steam снова','Sign in with Steam again')
        : text('Настройки оформления недоступны','Appearance settings unavailable');
      if (error.status === 401) return;
      const retry = doc.createElement('button');
      retry.type = 'button';
      retry.className = 'button';
      retry.textContent = text('Повторить','Retry');
      retry.addEventListener('click',()=>void load(),{once:true});
      content.append(retry);
    }
  }

  const tile = ({name,value,label,hint = '',art,checked,disabled = false})=>`<label class="appearance-tile">
    <input type="radio" name="${name}" value="${value}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''}>
    <span class="appearance-art" ${art} aria-hidden="true"></span><b>${label}</b>${hint ? `<small>${hint}</small>` : ''}</label>`;

  function render(current,message) {
    const editable = current.can_edit === true && ['vip','pro','admin'].includes(current.tier) && auth.csrfToken;
    if (!editable) {
      notice.textContent = message || (current.tier === 'supporter'
        ? text('Значок Supporter отображается в профиле. Эффекты и шапка доступны с VIP.','The Supporter badge appears on your profile. Effects and headers are available with VIP.')
        : text('Эффекты доступны с VIP, PRO или статусом ADMIN.','Effects are available with VIP, PRO or ADMIN.'));
      const link = doc.createElement('a');
      link.className = 'button primary';
      link.href = (language === 'en' ? '/en' : '') + '/support/#plans';
      link.textContent = text('Сравнить уровни','Compare tiers');
      content.replaceChildren(link);
      return;
    }

    const pro = ['pro','admin'].includes(current.tier);
    const editableHeader = current.paddock_version === 1;
    let saved = {
      ...normalizeEffect(current.effect),
      header:current.effect?.header === 'modern' ? 'modern' : 'classic',
      cover:COVERS.includes(current.effect?.cover) ? current.effect.cover : 'track',
    };
    const form = doc.createElement('form');
    form.className = 'profile-appearance-form';
    form.innerHTML = `
      <fieldset class="appearance-headers"${editableHeader ? '' : ' hidden disabled'}><legend>${text('Шапка профиля','Profile header')}</legend><div>${
        Object.entries(headerNames).map(([value,[label,hint]])=>tile({name:'header',value,label,hint,art:`data-header-art="${value}"`,checked:saved.header === value})).join('')}</div></fieldset>
      <fieldset class="appearance-covers"${editableHeader ? '' : ' hidden disabled'}><legend>${text('Фон','Background')} <span class="studio-pro-chip">PRO</span></legend><div>${
        COVERS.map(value=>tile({name:'cover',value,label:coverNames[value],art:`data-cover-art="${value}"`,checked:saved.cover === value,disabled:!pro})).join('')}</div>${
        pro ? '' : `<p class="page-help">${text('Фоны открываются с PRO.','Backgrounds are available with PRO.')}</p>`}</fieldset>
      <fieldset class="appearance-presets"><legend>${text('Эффект','Effect')}</legend><div>${
        Object.entries(PRESETS).map(([value,label])=>tile({name:'preset',value,label:label ?? text('Без эффекта','No effect'),art:`data-preset-art="${value}"`,checked:saved.preset === value})).join('')}</div></fieldset>
      <fieldset class="appearance-tuning"><legend>${text('Слои и движение','Layers and motion')}</legend><div>
        <label class="appearance-energy"><span>${text('Насыщенность','Intensity')} <output></output></span><input type="range" name="energy" min="80" max="140" value="${saved.energy}"></label>
        ${LAYERS.map(name=>`<label class="appearance-toggle"><input type="checkbox" name="layer-${name}"${saved.layers[name] ? ' checked' : ''}><span>${layerNames[name]}</span></label>`).join('')}
        <label class="appearance-toggle"><input type="checkbox" name="paused"${saved.paused ? ' checked' : ''}><span>${text('Статичный режим','Static appearance')}</span></label>
        <button type="button" class="button" data-replay>${text('Повторить появление','Replay entrance')}</button></div></fieldset>
      <div class="appearance-actions"><button type="submit" class="button primary" data-save>${text('Сохранить оформление','Save appearance')}</button>
        <button type="button" class="button" data-undo>${text('Вернуть сохранённое','Restore saved')}</button><span data-draft-state></span></div>`;
    const {energy,paused} = form.elements;
    const save = form.querySelector('[data-save]');
    const undo = form.querySelector('[data-undo]');
    const replay = form.querySelector('[data-replay]');
    const draftState = form.querySelector('[data-draft-state]');
    notice.textContent = message || text('Профиль ниже меняется сразу. Другие увидят это после сохранения.','The profile below changes at once. Others will see it after you save.');

    const read = ()=>({
      ...normalizeEffect({preset:form.elements.preset.value,energy:Number(energy.value),paused:paused.checked,
        layers:Object.fromEntries(LAYERS.map(name=>[name,form.elements['layer-'+name].checked]))}),
      header:form.elements.header.value,cover:form.elements.cover.value,
    });
    const same = (left,right)=>JSON.stringify(left) === JSON.stringify(right);

    function refresh() {
      const value = read(), changed = !same(value,saved);
      form.querySelector('output').value = value.energy + '%';
      form.classList.toggle('no-effect',value.preset === 'original');
      replay.disabled = value.preset === 'original' || value.paused || !value.layers.entry;
      undo.disabled = !changed;
      draftState.textContent = changed ? text('Есть несохранённые изменения','Unsaved changes') : '';
      show({effect:{...current.effect,...value}});
    }

    form.addEventListener('input',refresh);
    replay.addEventListener('click',()=>show({replay:true}));
    undo.addEventListener('click',()=>{
      for (const name of ['header','cover','preset']) form.elements[name].value = saved[name];
      energy.value = saved.energy;
      paused.checked = saved.paused;
      for (const name of LAYERS) form.elements['layer-'+name].checked = saved.layers[name];
      refresh();
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if (save.disabled) return;
      save.disabled = true;
      ownRequest = new AbortController();
      const writeSignal = AbortSignal.any([signal,ownRequest.signal]);
      const {header,cover,...effect} = read();
      try {
        // VIP may not send PRO fields at all, the service refuses the whole request.
        const response = await client.requestJson(APPEARANCE_URL,{
          ...request,signal:writeSignal,method:'POST',
          headers:{...headers,'Content-Type':'application/json','X-CSRF-Token':auth.csrfToken},
          body:JSON.stringify({expected_revision:revision,effect:{...effect,...(editableHeader ? {header,...(pro ? {cover} : {})} : {})}}),
        });
        if (writeSignal.aborted) return;
        if (!Number.isInteger(response.revision) || response.revision <= revision) throw Error('appearance_revision');
        revision = response.revision;
        saved = {...effect,header,cover};
        refresh();
        onSave?.();
        notice.textContent = text('Оформление сохранено.','Appearance saved.');
      } catch (error) {
        if (writeSignal.aborted) return;
        if (error.status === 403 || error.status === 409) {
          const message = error.status === 403
            ? text('Доступ изменился. Настройки обновлены.','Access changed. Settings were refreshed.')
            : text('Настройки изменились в другом окне. Загружена последняя версия.','Settings changed in another window. The latest version was loaded.');
          show({effect:null});
          await load(message);
          return;
        }
        notice.textContent = text('Не удалось сохранить оформление.','Could not save appearance.');
      } finally {
        save.disabled = false;
      }
    });
    adopt = value=>{
      saved = {...saved,cover:value};
      form.elements.cover.value = value;
      refresh();
    };
    content.replaceChildren(form);
    refresh();
  }

  // The paddock below can save the background while this form is open.
  // Without this the old draft would cover it and the next save would conflict.
  view.addEventListener(SAVED_EVENT,({detail})=>{
    if (detail.base === revision) revision = detail.revision;
    if (detail.changes.cover) adopt?.(detail.changes.cover);
  },{signal});

  void load();
}
