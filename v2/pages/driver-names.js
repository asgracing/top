import {refreshSession} from '../../src/data/session.js';
import {siteHref} from '../site-routing.js';

const mine = 'me/driver-name';
const queue = 'moderation/driver-name-requests';
const assigned = 'moderation/driver-names';
const format = name => [name.first,name.last].filter(Boolean).join(' ');

export function mountDriverNames(body, auth, {text:t,esc,confirmAction,language,review=false,onQueue}) {
  const root = document.createElement('div');
  root.className='driver-names';
  root.innerHTML=`<div class="name-bar"><span id="driver-name-status" role="status"></span>
    <button class="button" data-name="refresh">${t('Обновить','Refresh')}</button></div><div class="name-content"></div>`;
  body.replaceChildren(root);
  const status=root.querySelector('[role=status]'), content=root.querySelector('.name-content');
  const active=()=>root.isConnected;
  const button=(id,label,primary=false)=>`<button type="button" class="button${primary?' primary':''}" data-name="${id}">${label}</button>`;
  const profile=id=>siteHref('driver/',language)+'?id='+encodeURIComponent(id);
  const badge=name=>`<strong>${esc(format(name))}</strong> <b class="name-code">${esc(name.code)}</b>`;
  // The moderator switches between the waiting requests and the names in force.
  let offset=0, busy=false, timer, inForce=false, search='';
  const notice=(message,kind='')=>{ status.textContent=message; status.dataset.kind=kind; };
  const lock=value=>{
    busy=value;
    root.setAttribute('aria-busy',String(value));
    root.querySelectorAll('button,input').forEach(el=>el.disabled=value);
  };
  async function api(path, payload) {
    const response=await fetch('https://auth.asgracing.ru/v1/'+path,{
      credentials:'include',cache:'no-store',signal:AbortSignal.timeout(9000),
      ...(payload?{method:'POST',headers:{'Content-Type':'application/json',
        'X-CSRF-Token':auth.csrfToken,'X-Name-Operation':crypto.randomUUID()},body:JSON.stringify(payload)}:{})
    });
    if(!response.ok)throw new Error(String(response.status));
    return response.json();
  }
  function failed(error) {
    const messages={
      401:t('Войдите снова.','Sign in again.'),
      403:t('Для этой операции нет доступа.','You cannot perform this action.'),
      409:t('Заявка изменилась или ожидает доставки. Обновите данные.','Request changed or awaiting delivery. Refresh the data.'),
      422:t('Проверьте имя, код и причину решения.','Check the name, code and decision reason.')
    };
    notice(messages[error.message]||t('Нет подтверждения от сервера. Обновите данные.','No confirmation from the server. Refresh the data.'),'error');
  }
  async function send(path,state,fields={},question) {
    if(busy) return;
    if(question && !await confirmAction(question))return;
    if(!active()||busy)return;
    clearTimeout(timer);
    lock(true);
    notice(t('Ожидаем подтверждения Access…','Waiting for Access…'));
    try {
      let op=await api(path,{expected_state_version:state.version,...fields});
      for(let i=0;i<24 && op.status==='queued' && active();i++){
        await new Promise(resolve=>setTimeout(resolve,500));
        op=await api('driver-name-operations/'+encodeURIComponent(op.operationId));
      }
      if(!active())return;
      if(op.status==='forbidden'||op.status==='conflict')throw new Error(op.status==='forbidden'?'403':'409');
      await load(op.status==='applied'?t('Изменения подтверждены.','Changes confirmed.'):t('Операция в очереди.','Delivery pending.'));
    } catch(error){failed(error);}
    finally {lock(false);}
  }
  function pilot(s) {
    const label=s.assigned?t('Закреплено','Assigned'):s.game?t('Последнее имя из игры','Last in-game name'):t('Имя из профиля V3','V3 profile name');
    const lastRace=s.lastRaceUtc?new Date(s.lastRaceUtc).toLocaleString(document.documentElement.lang,{dateStyle:'medium',timeStyle:'short'}):'';
    const name=s.assigned?badge(s.assigned):`<strong>${esc(s.gameName)}</strong>`;
    const waiting=s.pending?`<div class="name-request"><small>${t('На проверке','Under review')}</small>
      <div>${badge(s.pending)}</div>${button('cancel',t('Отозвать заявку','Withdraw request'))}</div>`:'';
    const refusal={reject:t('Заявка отклонена.','Request declined.'),revoke:t('Модератор снял имя.','A moderator removed the name.')}[s.decision];
    const declined=refusal?`<p class="name-declined">${refusal} ${esc(s.reason||'')}</p>`:'';
    content.innerHTML=`<div class="name-bar"><div><small>${label}</small><div data-confirmed>${name}</div></div>
      ${s.assigned&&!s.operationId?button('release',t('Снять имя','Release name')):''}</div>
      ${s.game?`<small data-game-source>${t('Последняя зачётная гонка','Last classified race')} · ${esc(lastRace)} · ${esc(s.gameName)} ${esc(s.game.code)}</small>`:
        s.assigned?`<small>${t('Имя в профиле V3','V3 profile name')} · ${esc(s.gameName)}</small>`:''}
      ${declined}${waiting}
      <p>${t('После одобрения имя обновится на сайте. В игре оно появится при следующем входе после синхронизации сервера.','After approval the site updates first. Reconnect after server sync to see your new name in the game.')}</p>`;
    if(s.operationId || s.pending){
      if(s.operationId)content.querySelector('[data-name=cancel]')?.remove();
      timer=setTimeout(()=>{if(active()&&!busy)load();},4500);
    }else{
      const form=document.createElement('form');
      form.innerHTML=`<div class="name-fields">
        <label>${t('Имя','First name')}<input name="first" maxlength="35" autocomplete="given-name"></label>
        <label>${t('Фамилия','Last name')}<input name="last" maxlength="35" autocomplete="family-name"></label>
        <label>${t('Код ACC','ACC code')}<input name="code" required maxlength="3" pattern="[A-Za-z]{3}" placeholder="ABC" autocomplete="off"></label>
        </div><p>${t('До 35 знаков вместе с пробелами. Код из трёх латинских букв.','Up to 35 characters including spaces. Use three Latin letters for the code.')}</p>
        <output class="name-preview" aria-live="polite"></output>
        <div class="control-actions"><button class="button primary" data-name="submit">${s.assigned?t('Предложить замену','Request a change'):t('Отправить на проверку','Submit for review')}</button>
        ${!s.assigned&&s.gameName&&s.gameName.length<=35?button('use-current',t('Вставить текущее имя','Use current name')):''}</div>`;
      content.append(form);
      if(s.assigned)for(const key of ['first','last','code']) form.elements[key].value=s.assigned[key];
      const clean=key=>form.elements[key].value.trim().replace(/\s+/g,' ');
      const preview=()=>{
        const name=[clean('first'),clean('last')].filter(Boolean).join(' ');
        form.querySelector('output').textContent=`${name||'—'} · ${clean('code').toUpperCase()||'—'} · ${name.length}/35`;
      };
      form.oninput=preview;
      preview();
      const useCurrent=form.querySelector('[data-name=use-current]');
      if(useCurrent)useCurrent.onclick=()=>{
        form.elements.first.value=s.game?[s.game.first,s.game.middle].filter(Boolean).join(' '):s.gameName;
        form.elements.last.value=s.game?.last||'';
        if(/^[A-Z]{3}$/.test(s.game?.code||''))form.elements.code.value=s.game.code;
        form.elements.code.focus();
        preview();
      };
      form.onsubmit=event=>{
        event.preventDefault();
        const next={first:clean('first'),last:clean('last'),code:clean('code').toUpperCase()};
        // The same rule as in Auth and Access: any visible character, but no emoji outside the base plane.
        if(format(next).length>35||!/[\p{L}\p{N}]/u.test(format(next)))
          return notice(t('Введите имя или фамилию до 35 знаков, хотя бы с одной буквой или цифрой.','Enter a first or last name of up to 35 characters with at least one letter or digit.'),'error');
        if(/[\p{C}\u{10000}-\u{10FFFF}]/u.test(format(next)))
          return notice(t('Уберите из имени эмодзи и невидимые знаки.','Remove emoji and invisible characters from the name.'),'error');
        if(s.assigned&&['first','last','code'].every(k=>next[k]===s.assigned[k]))
          return notice(t('Это имя уже закреплено.','This name is already assigned.'));
        send(mine+'/requests',s,{first_name:next.first,last_name:next.last,short_name:next.code});
      };
    }
    const release=content.querySelector('[data-name=release]'),cancel=content.querySelector('[data-name=cancel]');
    if(release)release.onclick=()=>send(mine+'/release',s,{},t('Вернуться к имени из игры и отозвать открытую заявку?','Restore the in-game name and withdraw any pending request?'));
    if(cancel)cancel.onclick=()=>send(mine+'/requests/'+s.requestId+'/cancel',s,{},t('Отозвать заявку?','Withdraw this request?'));
  }
  const person=row=>`<a href="${profile(row.publicId)}" target="_blank" rel="noopener">${esc(row.name)}</a>${row.waiting?` <small>${t('на проверке','under review')}</small>`:''}`;
  // Equal names are allowed, so this only warns. The moderator decides.
  function warning(s) {
    if(!s.similarCount)return '';
    const rest=s.similarCount-s.similar.length;
    return `<p class="name-similar" role="note"><b>${t('Похожие имена у других пилотов:','Other pilots with a similar name:')}</b>
      ${s.similar.map(person).join(', ')}${rest>0?` ${t('и ещё','and')} ${rest}${t('',' more')}`:''}</p>`;
  }
  function reasonOf(item) {
    const input=item.querySelector('[name=reason]'),reason=input.value.trim();
    if(!reason){input.value='';input.reportValidity();}
    return reason;
  }
  function names({rows,more}) {
    const form=document.createElement('form');
    form.className='name-search';
    form.innerHTML=`<label>${t('Имя, код или ID пилота','Name, code or pilot ID')}<input type="search" name="q" maxlength="80"></label>
      <button class="button">${t('Найти','Search')}</button>`;
    form.elements.q.value=search;
    form.onsubmit=event=>{event.preventDefault();search=form.elements.q.value.trim();offset=0;load();};
    content.replaceChildren(form);
    if(!rows.length)content.insertAdjacentHTML('beforeend',`<p>${t('Закреплённых имён не найдено.','No assigned names found.')}</p>`);
    for(const s of rows){
      const item=document.createElement('article');
      item.className='name-request';
      item.innerHTML=`<small><a href="${profile(s.publicId)}" target="_blank" rel="noopener">${esc(s.publicId)}</a></small><div>${badge(s.assigned)}</div>
        ${s.pending?`<p>${t('Вместе с именем закроется заявка:','The waiting request will be closed too:')} ${badge(s.pending)}</p>`:''}`;
      content.append(item);
      if(!s.canReview){
        item.append(t('Своё имя снимается в настройках профиля.','Remove your own name in the profile settings.'));
        continue;
      }
      item.insertAdjacentHTML('beforeend',`<label>${t('Причина снятия для пилота','Reason for removal sent to pilot')}<input required maxlength="160" name="reason"></label>
        <div class="control-actions">${button('revoke',t('Снять имя','Remove name'))}</div>`);
      item.querySelector('[data-name=revoke]').onclick=()=>{
        const reason=reasonOf(item);
        if(reason)send(assigned+'/'+s.publicId+'/revoke',s,{reason},
          t('Снять имя','Remove the name')+' «'+format(s.assigned)+' · '+s.assigned.code+'»?');
      };
    }
    pages(more);
  }
  function moderation({rows,more}) {
    content.replaceChildren();
    if(!rows.length)content.textContent=t('Нет заявок на рассмотрении.','No requests pending.');
    for(const s of rows){
      const item=document.createElement('article');
      item.className='name-request';
      item.innerHTML=`<small>${esc(s.current||'—')} · <a href="${profile(s.publicId)}" target="_blank" rel="noopener">${esc(s.publicId)}</a></small><div>${badge(s.pending)}</div>${warning(s)}`;
      content.append(item);
      if(!s.canReview){
        item.append(t('Решение принимает другой модератор.','Another moderator must decide.'));
        continue;
      }
      item.insertAdjacentHTML('beforeend',`<label>${t('Причина отказа для пилота','Reason for rejection sent to pilot')}<input required maxlength="160" name="reason"></label>
        <div class="control-actions">${button('approve',t('Одобрить','Approve'),true)}${button('reject',t('Отклонить','Reject'))}</div>`);
      for(const action of ['approve','reject']){
        const btn=item.querySelector('[data-name='+action+']');
        btn.onclick=()=>{
          const reason=action==='reject'?reasonOf(item):'';
          if(action==='reject'&&!reason)return;
          send(queue+'/'+s.requestId+'/'+action,s,action==='reject'?{reason}:{},
            btn.textContent+' «'+format(s.pending)+' · '+s.pending.code+'»?');
        };
      }
    }
    pages(more);
  }
  function pages(more) {
    for(const [id,label,step] of [['prev',t('Назад','Back'),-50],['next',t('Далее','Next'),50]]){
      if(step<0?!offset:!more)continue;
      content.insertAdjacentHTML('beforeend',button(id,label));
      content.lastElementChild.onclick=()=>{offset+=step;load();};
    }
  }
  async function load(message=''){
    clearTimeout(timer);
    lock(true);
    try{
      const state=await api(!review?mine:inForce?assigned+'?offset='+offset+'&q='+encodeURIComponent(search):queue+'?offset='+offset);
      if(!active())return;
      if(review){
        (inForce?names:moderation)(state);
        // Only the first page tells how many wait. After any other list the count is read again.
        onQueue?.(!inForce&&!offset?state:null);
      }
      else if(state.publicId===auth.driver.publicId){
        pilot(state);
        if(state.displayName!==auth.driver.displayName)void refreshSession();
      }
      else {content.replaceChildren();throw new Error('401');}
      notice(state.operationId?t('Ожидаем подтверждения Access…','Waiting for Access…'):message,
        message?'success':'');
    }catch(error){failed(error);}
    finally{lock(false);}
  }
  root.querySelector('[data-name=refresh]').onclick=()=>load();
  if(review){
    const tabs=document.createElement('div');
    tabs.className='control-tabs';
    tabs.innerHTML=button('requests',t('Заявки','Requests'))+button('names',t('Закреплённые имена','Assigned names'));
    root.prepend(tabs);
    const choose=value=>{
      inForce=value;
      offset=0;
      tabs.querySelector('[data-name=requests]').setAttribute('aria-pressed',String(!value));
      tabs.querySelector('[data-name=names]').setAttribute('aria-pressed',String(value));
    };
    choose(false);
    tabs.querySelector('[data-name=requests]').onclick=()=>{choose(false);load();};
    tabs.querySelector('[data-name=names]').onclick=()=>{choose(true);load();};
  }
  load();
}
