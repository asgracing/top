import {mountSupportBudget} from "./support-budget.js?v=20261123supportrefresh";
import {canManageSupportGrants} from "./support-grants.js?v=20261120grantpermission1";
import { mountClubsManagement } from './portal-clubs-workspace.js?v=20261111readers1';
import { createAuthHeaderController, buildAuthReturnPath } from "../../features/auth/header-auth.js?v=20261120grantpermission1";
import { createIdempotencyKey, hourlyDraftEquals, normalizeHourlyState, snapshotHourlyDraft, validateHourlyDraft } from "./portal-ops-model.js?v=20261004teams1";
import { applyLocalizedNavigation, resolvePageLocale, setPageLocale } from "../../shared/localized-page.js?v=20261007root1";

const AUTH = "https://auth.asgracing.ru";
let confirmPortalAction = message => globalThis.confirm(message);
const COPY = {
  ru:{eyebrow:"ASG CONTROL",title:"Управление порталом",intro:"Клубы, команды и будущие события часовой гонки — в одном защищённом разделе.",clubsTab:"Клубы и команды",hourlyTab:"Часовые события",clubsTitle:"Клубы и команды",clubsIntro:"Актуальные сущности и ожидающие изменения основного backend.",hourlyTitle:"Будущие часовые события",hourlyIntro:"Время указано по Москве (UTC+3). Изменения проходят обязательный серверный preview.",refresh:"Обновить",checking:"Проверяем доступ…",signIn:"Войдите через Steam.",denied:"У этого аккаунта нет права управления порталом.",unavailable:"Данные временно недоступны.",raceStart:"Старт гонки, МСК",serverOpen:"Открытие сервера, МСК",track:"Трасса",gameHour:"Игровой час",window:"Окно сервера, мин",temperature:"Температура, °C",randomness:"Погода randomness",cloud:"Облачность 0–1",rain:"Дождь 0–1",override:"Изменено",restore:"Вернуть recurring defaults",preview:"Предпросмотр",previewTitle:"Проверенный preview",apply:"Применить изменение",stale:"Снимок устарел — дождитесь синхронизации.",queued:"Команда отправлена. Ожидаем основной backend…",applied:"Изменение применено.",invalid_event:"Выберите событие.",invalid_time:"Проверьте дату и время.",invalid_open_time:"Сервер должен открываться за 1–360 минут до гонки.",invalid_track:"Выберите трассу.",invalid_range:"Проверьте диапазоны полей.",window_too_short:"Окно сервера короче необходимого минимума: {min} мин.",confirmApply:"Применить проверенное изменение?",confirmRestore:"Вернуть событие к recurring defaults?"},
  en:{eyebrow:"ASG CONTROL",title:"Portal operations",intro:"Clubs, teams and future Hourly events in one protected workspace.",clubsTab:"Clubs & teams",hourlyTab:"Hourly events",clubsTitle:"Clubs & teams",clubsIntro:"Current entities and pending changes from the primary backend.",hourlyTitle:"Future Hourly events",hourlyIntro:"Times use Moscow UTC+3. Every change requires a server preview.",refresh:"Refresh",checking:"Checking access…",signIn:"Sign in with Steam.",denied:"This account cannot manage the portal.",unavailable:"Data is temporarily unavailable.",raceStart:"Race start, MSK",serverOpen:"Server open, MSK",track:"Track",gameHour:"Game hour",window:"Server window, min",temperature:"Temperature, °C",randomness:"Weather randomness",cloud:"Cloud 0–1",rain:"Rain 0–1",override:"Override",restore:"Restore recurring defaults",preview:"Preview",previewTitle:"Verified preview",apply:"Apply change",stale:"Snapshot is stale — wait for synchronization.",queued:"Command queued. Waiting for the primary backend…",applied:"Change applied.",invalid_event:"Select an event.",invalid_time:"Check date and time.",invalid_open_time:"Server must open 1–360 minutes before the race.",invalid_track:"Select a track.",invalid_range:"Check field ranges.",window_too_short:"Server window is shorter than the required minimum: {min} min.",confirmApply:"Apply the verified change?",confirmRestore:"Restore recurring defaults?"}
};
Object.assign(COPY.ru,{eventType:"Тип события",hourlyFormat:"Часовая гонка",pointsMultiplier:"Множитель очков",championshipLocked:"Гонка чемпионата — только просмотр",championshipReadOnly:"Гонки чемпионата нельзя изменять через портал.",invalid_event_type:"Выберите часовую гонку или Endurance."});
Object.assign(COPY.en,{eventType:"Event type",hourlyFormat:"Hourly",pointsMultiplier:"Points multiplier",championshipLocked:"Championship race — read only",championshipReadOnly:"Championship races cannot be changed from the portal.",invalid_event_type:"Select Hourly or Endurance."});
Object.assign(COPY.ru,{participationMode:"Участие",individualRace:"Личная гонка",teamRace:"Командная гонка",teamMaxDrivers:"Максимум пилотов в экипаже (соло разрешено)",invalid_participation_mode:"Выберите режим участия.",event_has_team_registrations:"У события есть командные заявки. Сначала снимите их, чтобы изменить событие."});
Object.assign(COPY.en,{participationMode:"Participation",individualRace:"Individual race",teamRace:"Team race",teamMaxDrivers:"Maximum crew size (solo allowed)",invalid_participation_mode:"Select the participation mode.",event_has_team_registrations:"This event has team entries. Withdraw them before changing the event."});
Object.assign(COPY.ru,{supportTab:"Поддержка"});
Object.assign(COPY.en,{supportTab:"Support"});
const localText=(ru,en)=>lang()==="ru"?ru:en;
let authState=null,hourlyState=null,selected=null,previewResult=null,previewDraft=null,hourlyLoadGeneration=0,authGateIdentity="";
const HOURLY_INPUTS={participation_mode:"hourly-participation-mode",team_max_drivers:"hourly-team-max-drivers",occurrence_id:"hourly-occurrence-id",race_format:"hourly-race-format",points_multiplier:"hourly-points-multiplier",race_start_local:"hourly-race-start",server_open_local:"hourly-server-open",track_code:"hourly-track",practice_minutes:"hourly-practice",qualifying_minutes:"hourly-qualifying",race_minutes:"hourly-race",pre_race_wait_seconds:"hourly-wait",session_overtime_seconds:"hourly-overtime",server_window_minutes:"hourly-window",hour_of_day:"hourly-game-hour",ambient_temp_c:"hourly-temp",cloud_level:"hourly-cloud",rain_level:"hourly-rain",weather_randomness:"hourly-randomness"};
Object.assign(COPY.ru,{recent_auth_required:"Для административного изменения требуется повторный вход через Steam.",reauthAction:"Повторно войти через Steam"});
Object.assign(COPY.en,{recent_auth_required:"Sign in with Steam again before making an administrative change.",reauthAction:"Sign in with Steam again"});
Object.assign(COPY.ru,{preview_changed:"Поля изменены. Повторите предпросмотр."});
Object.assign(COPY.en,{preview_changed:"Fields changed. Preview again."});
const lang=()=>resolvePageLocale({documentRef:document,windowRef:window}).language;
const t=key=>COPY[lang()][key]||COPY.ru[key]||key,$=id=>document.getElementById(id),$a=s=>document.querySelectorAll(s),$c=t=>document.createElement(t),$e=Object.entries,$u=encodeURIComponent;
async function api(path,options={}){if(options.method&&options.method!=="GET"&&(!authState?.authenticated||!authState.permissions?.portalManage||!authState.csrfToken))throw new Error("denied");const response=await fetch(`${AUTH}${path}`,{credentials:"include",cache:"no-store",...options,headers:{Accept:"application/json",...(options.headers||{})}});let payload=null;try{payload=await response.json()}catch{}if(!response.ok)throw new Error(String(payload?.detail||`http_${response.status}`));return payload}
function copy(){document.documentElement.lang=lang();document.title=lang()==="ru"?"Управление порталом | ASG Racing":"Portal Operations | ASG Racing";(document.documentElement.dataset.v2Page?$("v2-control-root"):document).querySelectorAll("[data-copy]").forEach(node=>node.textContent=t(node.dataset.copy));$a(".lang-btn").forEach(button=>{button.classList.toggle("active",button.dataset.lang===lang());button.onclick=()=>{setPageLocale(button.dataset.lang,{documentRef:document,windowRef:window});location.reload()}})}
function hideReauth(){$("portal-ops-reauth").hidden=true}
function message(value,kind=""){hideReauth();const node=$("portal-hourly-message");node.textContent=value;node.dataset.kind=kind}
function portalError(error,node=$("portal-hourly-message")){const code=String(error?.message||error);if(code==="recent_auth_required"){node.textContent=t(code);node.dataset.kind="error";const link=$("portal-ops-reauth");link.href=`${AUTH}/v1/auth/steam/start?return_path=${$u(buildAuthReturnPath(window.location))}`;link.hidden=false;return}node.textContent=t(code);node.dataset.kind="error"}
function canOpenSupportPanel(auth){
  return canManageSupportGrants(auth)||Boolean(auth?.authenticated&&auth.permissions?.portalManage&&auth.permissions.supportFinanceManage);
}
function setPanel(name,{link=false}={}){
  if(name==='support'&&!canOpenSupportPanel(authState))return;
  const enteringSupport=name==='support'&&$("portal-panel-support").hidden;
  $a("[data-panel]").forEach(button=>button.setAttribute("aria-selected",String(button.dataset.panel===name)));
  for(const key of ['clubs','hourly','support'])$("portal-panel-"+key).hidden=name!==key;
  if(link){
    const url=new URL(window.location.href);
    if(name==='support')url.searchParams.set('tab','support');
    else if(url.searchParams.get('tab')==='support')url.searchParams.delete('tab');
    if(url.href!==window.location.href)history.replaceState(null,'',url);
  }
  if(name==='support'){
    supportBudget.open();
    if(enteringSupport)pollSupportMembers();
  }
}
function pollSupportMembers(){
  const permissions=authState?.permissions;
  if(!document.hidden&&!$("portal-panel-support").hidden&&permissions?.portalManage&&
     (permissions.supportManage||permissions.supportFinanceManage)){
    supportBudget.poll();
  }
}
function invalidatePreview(){previewResult=null;previewDraft=null;$("hourly-preview-card").hidden=true}
function previewDisplay(value){return{operation:value?.operation,occurrence_id:value?.occurrence_id,before_revision:value?.before_revision,after_revision:value?.after_revision,expires_at:value?.expires_at,changes:value?.changes||[]}}
function draft(){return Object.fromEntries($e(HOURLY_INPUTS).map(([field,id])=>[field,$(id).value]))}
function validate(){const result=validateHourlyDraft(draft(),(hourlyState?.tracks||[]).map(track=>track.code));$("hourly-window-hint").textContent=result.ok?`${localText("Минимальное окно","Minimum window")}: ${result.minimumWindow} ${localText("мин","min")}`:result.minimumWindow?t("window_too_short").replace("{min}",result.minimumWindow):"";return result}
function selectEvent(event){selected=event;invalidatePreview();const locked=event.editable===false||event.competition_mode==="championship",form=$("portal-hourly-form");form.hidden=false;$("hourly-selected-title").textContent=`${event.race_start_local.replace("T"," ")} · ${event.track_name}`;$e(HOURLY_INPUTS).forEach(([field,id])=>$(id).value=event[field]);form.querySelectorAll("input:not([type=hidden]),select").forEach(control=>{control.disabled=locked});$("hourly-preview").disabled=locked;$("hourly-override-badge").hidden=!event.has_override;$("hourly-lock-badge").hidden=!locked;$("hourly-restore").hidden=locked||!event.has_override;$a(".portal-hourly-event").forEach(node=>node.classList.toggle("is-selected",node.dataset.id===event.occurrence_id));message(locked?t("championshipReadOnly"):"");if(!locked)validate()}
function renderEvents(){const root=$("portal-hourly-events");root.replaceChildren();(hourlyState?.events||[]).forEach(event=>{const championship=event.competition_mode==="championship",button=$c("button");button.type="button";button.className=`portal-hourly-event${championship?" is-championship":event.race_format==="endurance"?" is-endurance":""}${selected?.occurrence_id===event.occurrence_id?" is-selected":""}`;button.dataset.id=event.occurrence_id;const strong=$c("strong");strong.textContent=event.race_start_local.replace("T"," ");const span=$c("span"),kind=championship?localText("Чемпионат","Championship"):event.race_format==="endurance"?localText("Эндюранс","Endurance"):localText("Часовая гонка","Hourly race"),multiplier=Number(event.points_multiplier).toLocaleString(lang(),{maximumFractionDigits:2});span.textContent=`${event.track_name} · ${kind} · x${multiplier} · P${event.practice_minutes} Q${event.qualifying_minutes} R${event.race_minutes}`;button.append(strong,span);if(event.participation_mode==="team"){const badge=$c("b");badge.className="portal-ops-badge";badge.textContent=t("teamRace");button.append(badge)}if(event.has_override){const badge=$c("b");badge.className="portal-ops-badge";badge.textContent=t("override");button.append(badge)}button.onclick=()=>selectEvent(event);root.append(button)})}
async function loadHourly(){const generation=++hourlyLoadGeneration,stateNode=$("portal-hourly-state"),selectedId=selected?.occurrence_id||"",selectedTrack=$("hourly-track").value,previousRevision=hourlyState?.revision||null;try{const nextState=normalizeHourlyState(await api("/v1/portal-ops/hourly/events"));if(generation!==hourlyLoadGeneration)return;hourlyState=nextState;if(!hourlyState){stateNode.textContent=t("unavailable");return}if(previewResult&&previousRevision&&previousRevision!==hourlyState.revision)invalidatePreview();stateNode.textContent=`${hourlyState.events.length} events · ${hourlyState.revision?.slice(0,12)||"—"}${hourlyState.stale?` · ${t("stale")}`:""}`;const select=$("hourly-track");select.replaceChildren(...hourlyState.tracks.map(track=>new Option(track.name,track.code)));if(hourlyState.tracks.some(track=>track.code===selectedTrack))select.value=selectedTrack;if(selectedId)selected=hourlyState.events.find(event=>event.occurrence_id===selectedId)||selected;renderEvents()}catch(error){if(generation===hourlyLoadGeneration)stateNode.textContent=t(/authentication_required|http_401/.test(String(error?.message))?"signIn":/forbidden|permission|http_403/.test(String(error?.message))?"denied":"unavailable")}}
async function queue(commandType,payload,expectedRevision=hourlyState?.revision){message(t("queued"));const result=await api("/v1/portal-ops/hourly/commands",{method:"POST",headers:{"Content-Type":"application/json","X-CSRF-Token":authState.csrfToken},body:JSON.stringify({command_type:commandType,payload,expected_schedule_revision:expectedRevision,idempotency_key:createIdempotencyKey()})});for(let count=0;count<40;count+=1){await new Promise(resolve=>setTimeout(resolve,1500));const polled=await api(`/v1/portal-ops/hourly/commands/${$u(result.command.command_id)}`);const command=polled.command;if(command.status==="applied")return command.receipt?.result;if(["rejected","conflict","expired","dead_letter"].includes(command.status))throw new Error(command.receipt?.error?.code||command.status)}throw new Error("pending")}
async function previewChange(event){event.preventDefault();if(!hourlyState?.revision||hourlyState.stale){message(t("stale"),"error");return}const valid=validate();if(!valid.ok){message(t(valid.code).replace("{min}",valid.minimumWindow||""),"error");return}const approvedDraft=snapshotHourlyDraft(valid.value);try{const result=await queue("portal.hourly.preview_change",approvedDraft);previewResult=result;previewDraft=approvedDraft;$("hourly-preview-details").textContent=JSON.stringify(previewDisplay(result),null,2);$("hourly-preview-card").hidden=false;message("")}catch(error){invalidatePreview();portalError(error)}}
async function applyChange(){if(!previewResult||!previewDraft||!await confirmPortalAction(t("confirmApply")))return;const current=validate();if(!current.ok||!hourlyDraftEquals(previewDraft,current.value)){invalidatePreview();message(t("preview_changed"),"error");return}const applyButton=$("hourly-apply");applyButton.disabled=true;try{await queue("portal.hourly.apply_change",{change:previewDraft,confirm_token:previewResult.confirm_token,preview_sha256:previewResult.preview_sha256},previewResult.schedule_revision||hourlyState?.revision);message(t("applied"),"success");invalidatePreview();setTimeout(()=>void loadHourly(),2500)}catch(error){portalError(error)}finally{applyButton.disabled=false}}
async function restore(){if(!selected?.has_override)return;if(!hourlyState?.revision||hourlyState.stale){message(t("stale"),"error");return}if(!await confirmPortalAction(t("confirmRestore")))return;try{const preview=await queue("portal.hourly.preview_restore",{occurrence_id:selected.occurrence_id});await queue("portal.hourly.apply_restore",{confirm_token:preview.confirm_token,preview_sha256:preview.preview_sha256});message(t("applied"),"success");setTimeout(()=>void loadHourly(),2500)}catch(error){portalError(error)}}
function gate(auth){
  const prior=authState;
  authState=auth;
  const canOpenSupport=canOpenSupportPanel(auth);
  const tab=document.querySelector('[data-panel="support"]');
  const supportWasOpen=!$("portal-panel-support").hidden;
  tab.hidden=!canOpenSupport;
  if(!canOpenSupport||prior?.driver?.publicId!==auth?.driver?.publicId||
     prior?.permissions?.supportManage!==auth?.permissions?.supportManage||
     prior?.permissions?.supportFinanceManage!==auth?.permissions?.supportFinanceManage||
     prior?.permissions?.supportGrantsManage!==auth?.permissions?.supportGrantsManage){
    supportBudget.reset();
  }
  if(!canOpenSupport&&supportWasOpen)setPanel("hourly");
  if(canOpenSupport&&(supportWasOpen||new URLSearchParams(location.search).get('tab')==='support'))setPanel('support');
  const gateNode=$("portal-ops-gate"),workspace=$("portal-ops-workspace"),identity=`${auth?.authenticated===true}:${auth?.permissions?.portalManage===true}:${auth?.driver?.publicId||""}`;if(!auth?.authenticated){authGateIdentity=identity;workspace.hidden=true;clubsWorkspace?.reset();gateNode.hidden=false;gateNode.textContent=t("signIn");return}if(!auth.permissions?.portalManage){authGateIdentity=identity;workspace.hidden=true;clubsWorkspace?.reset();gateNode.hidden=false;gateNode.textContent=t("denied");return}gateNode.hidden=true;workspace.hidden=false;if(identity!==authGateIdentity){authGateIdentity=identity;void Promise.all([loadClubs(),loadHourly()])}}
let clubsWorkspace=null,supportBudget=null;
function loadClubs(){return clubsWorkspace?.load()}
export function mountPortalOpsWorkspace({ confirmAction, standalone = false } = {}) {
if(confirmAction)confirmPortalAction=confirmAction;
supportBudget=mountSupportBudget({root:$("portal-panel-support"),api,auth:()=>authState,text:localText,confirmAction:message=>confirmPortalAction(message)});
setInterval(pollSupportMembers,300_000);
document.addEventListener('visibilitychange',pollSupportMembers);
clubsWorkspace=mountClubsManagement({root:$("portal-panel-clubs"),api,auth:()=>authState,confirmAction:message=>confirmPortalAction(message),onError:portalError,language:lang});
if(standalone)applyLocalizedNavigation(lang(),document,window);copy();$("portal-ops-gate").textContent=t("checking");$a("[data-panel]").forEach(button=>button.onclick=event=>setPanel(button.dataset.panel,{link:event.isTrusted}));$("portal-hourly-refresh").onclick=()=>void loadHourly();$("portal-hourly-form").onsubmit=event=>void previewChange(event);$("hourly-apply").onclick=()=>void applyChange();$("hourly-restore").onclick=()=>void restore();$a("#portal-hourly-form input,#portal-hourly-form select").forEach(node=>node.addEventListener("input",()=>{invalidatePreview();validate()}));if(standalone)createAuthHeaderController({onAuthChange:gate});


return { update: gate };
}
if(!document.documentElement.dataset.v2Page)mountPortalOpsWorkspace({ standalone: true });
