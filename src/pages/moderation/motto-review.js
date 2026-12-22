export function createMottoReview({api:request,language:locale,getAuth,authBaseUrl,confirmAction}){
  // Список девизов стоит рядом с заявками на номера и использует их стили.
  const anchor=document.getElementById("race-number-review-list")?.closest("section");
  if(!anchor)return{update(){}};
  const say=(ru,en)=>locale()==="en"?en:ru;
  const CODES={profanity:["мат","profanity"],insult:["оскорбление","insult"],hate:["вражда, нацизм","hate"],extremism:["экстремизм","extremism"],drugs:["наркотики","drugs"],adult:["18+","18+"],gambling:["азартные игры","gambling"],violence:["насилие","violence"],impersonation:["выдаёт себя за администрацию","impersonation"],politics:["политика","politics"],too_long:["слишком длинно","too long"],link_in_text:["ссылка в тексте","link"],contact_in_text:["контакты","contacts"],hidden_characters:["невидимые символы","hidden characters"],masked_word:["слово под маской","masked word"],unusual_letters:["необычные буквы","unusual letters"],mixed_alphabets:["смешаны алфавиты","mixed alphabets"],split_word:["разорванное слово","split word"],check_failed:["сбой проверки","check failed"]};
  const make=(tag,name,text)=>{const node=document.createElement(tag);if(name)node.className=name;if(text!==undefined)node.textContent=text;return node};
  const section=make("section","moderation-number-review");
  const refresh=make("button","moderation-submit",say("Обновить девизы","Refresh mottos"));
  refresh.type="button";
  refresh.style.cssText="display:block;width:auto;margin:0 0 12px auto";
  const message=make("p","moderation-message");
  message.setAttribute("role","status");
  const waiting=make("div");
  const shown=make("details");
  const summary=make("summary");
  const shownList=make("div");
  shown.append(summary,shownList);
  section.append(make("h3","",say("Девизы на карточках PRO","PRO card mottos")),make("p","",say("Чистые девизы публикуются сами. Здесь те, где проверка сомневается. До решения на сайте остаётся прежний девиз.","Clean mottos are published automatically. Doubtful ones wait here; the previous motto stays on the site.")),refresh,message,waiting,shown);
  anchor.after(section);
  let busy=false,loaded=false;
  const allowed=()=>Boolean(getAuth()?.authenticated&&getAuth()?.permissions?.moderationIssue&&getAuth()?.csrfToken);
  const status=(text,kind="")=>{message.textContent=text;message.dataset.kind=kind};
  const why=reasons=>(reasons||[]).map(item=>(CODES[item.code]?.[locale()==="en"?1:0]||item.code)+(item.match?` «${item.match}»`:"")).join("; ");
  function row(entry,note,actions){
    const node=make("div","moderation-number-request");
    const detail=make("div","moderation-number-detail");
    detail.append(make("strong","",`«${entry.motto}»`),make("small","",`${entry.display_name}${note?` · ${note}`:""}`));
    const buttons=make("div","moderation-number-actions");
    for(const [decision,label,extra] of actions){
      const button=make("button",`moderation-submit${extra}`,label);
      button.type="button";
      button.addEventListener("click",()=>void decide(entry,decision,label));
      buttons.append(button);
    }
    node.append(detail,buttons);
    return node;
  }
  function render(payload){
    waiting.replaceChildren(...payload.pending.map(entry=>row(entry,[why(entry.reasons),entry.current?say(`сейчас: «${entry.current}»`,`now: “${entry.current}”`):""].filter(Boolean).join(" · "),[["approve",say("Одобрить","Approve"),""],["reject",say("Отклонить","Reject")," moderation-number-reject"]])));
    if(!payload.pending.length)waiting.append(make("p","",say("Девизов на проверке нет.","No mottos to review.")));
    summary.textContent=say(`Опубликованные: ${payload.published.length}`,`Published: ${payload.published.length}`);
    shownList.replaceChildren(...payload.published.map(entry=>row(entry,"",[["hide",say("Скрыть","Hide")," moderation-number-reject"]])));
  }
  async function load(){
    if(busy||!allowed())return;
    busy=true;refresh.disabled=true;
    try{render(await request("/v1/moderation/mottos"));loaded=true}
    catch{status(say("Не удалось загрузить девизы.","Could not load mottos."),"error")}
    finally{busy=false;refresh.disabled=false}
  }
  async function decide(entry,decision,label){
    if(busy||!allowed()||!await confirmAction(`${label}: «${entry.motto}» — ${entry.display_name}?`))return;
    if(busy||!allowed())return;
    busy=true;
    section.querySelectorAll("button").forEach(button=>{button.disabled=true});
    try{
      await request(`/v1/moderation/mottos/${encodeURIComponent(entry.public_id)}/${decision}`,{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":getAuth().csrfToken},body:JSON.stringify({motto:entry.motto})});
      status(say("Готово.","Done."),"success");
    }catch(error){
      const recent=error.message==="recent_authentication_required";
      status(recent?say("Войдите через Steam ещё раз. ","Sign in with Steam again. "):error.message==="motto_changed"?say("Девиз уже изменился, список обновлён.","The motto has changed, the list is refreshed."):say("Не получилось. Обновите список.","Failed. Refresh the list."),"error");
      if(recent){const link=make("a","","Steam");link.href=`${authBaseUrl}/v1/auth/steam/start?return_path=%2Fmoderation%2F`;message.append(link)}
    }finally{busy=false;section.querySelectorAll("button").forEach(button=>{button.disabled=false})}
    await load();
  }
  refresh.addEventListener("click",()=>{status("");void load()});
  return{update(){if(!allowed()){waiting.replaceChildren();shownList.replaceChildren();loaded=false}else if(!loaded)void load()}};
}
