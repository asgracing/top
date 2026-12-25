import { buildAuthReturnPath } from "../../features/auth/auth-model.js";
import { createRaceNumberReview } from "./race-number-review.js";
import { createMottoReview } from "./motto-review.js";
import { createSanctionDecisions } from "./sanction-decisions.js";
import { banTermChoices, dayCount, readBanDays } from "../../shared/ban-term.js";
import {
  createIdempotencyKey,
  normalizeModerationSearch,
  validateModerationDraft
} from "./moderation-model.js";

const AUTH_BASE_URL = "https://auth.asgracing.ru";
const COPY = {
  en: {
    eyebrow: "ADMIN TOOLS", title: "Bans, Strikes & Race Numbers",
    intro: "Issue a ban or strike. You can cancel your own decision within 24 hours; later only the chief judge can.",
    banTab: "Bans", strikeTab: "Strikes", pilot: "Pilot", searchPlaceholder: "Name or public profile ID",
    reason: "Reason", selectReason: "Select a reason", reasonDangerous: "Dangerous driving",
    reasonContact: "Intentional contact", reasonUnsporting: "Unsporting conduct", reasonAbusive: "Abusive behavior",
    reasonCheating: "Cheating", reasonRules: "Rule violation", reasonOther: "Other",
    comment: "Comment (at least 20 characters)", evidence: "Evidence URL (HTTPS, optional)",
    event: "Event reference (optional)", warning: "Verify the pilot and reason before submitting. A mistaken decision can be cancelled below within 24 hours.",
    twoStrikes: "Two strikes for one decision", twoStrikesHint: "Explain in the comment why two are needed. They expire one after another: the first after 60 days, the second 60 days later.",
    twoStrikesClosed: "The pilot already has two active strikes: only one more can be issued.", confirmTwo: "Confirm TWO strikes for {name}?",
    banTerm: "Term of the ban", banDays: "Days, 1–365",
    ban_term_required: "Choose the term of the ban: from 1 to 365 days or no end date.",
    already_banned: "The pilot is already banned for the same time or longer.",
    strike_limit_reached: "The pilot already has too many active strikes for this decision.",
    issueBan: "Issue ban", issueStrike: "Issue strike", checking: "Checking administrator access…",
    signIn: "Sign in with Steam to use moderation.", denied: "This Steam account does not have moderation permission.",
    unavailable: "Moderation is temporarily unavailable.", searching: "Searching…", noResults: "No pilots found.",
    searchHint: "Enter at least 2 characters.", selected: "Selected", protected: "Protected administrator",
    banned: "Banned", strikes: "Strikes", rank: "Rank", confirmBan: "Confirm a ban with NO end date for {name}?",
    confirmBanTerm: "Confirm a ban for {days} for {name}? It ends by itself after the term.",
    confirmStrike: "Confirm strike for {name}?", confirmThird: "The pilot will have three active strikes, which will globally ban the pilot. Confirm once more.",
    queued: "Command queued. Waiting for the primary backend…",
    applied: "Action applied and entrylist updated.", rejected: "Action rejected: {code}",
    pending: "Command remains queued and will be retried safely.", target_required: "Select a pilot.",
    reason_required: "Select a reason.", comment_length: "Comment must contain 20–1000 characters.",
    evidence_url: "Evidence must be an absolute HTTPS URL without credentials or a fragment.",
    event_length: "Event reference is too long.", invalid_action: "Select an action.",
    submitFailed: "Could not queue the command. You may retry; the same operation key will be reused."
  },
  ru: {
    eyebrow: "ИНСТРУМЕНТЫ АДМИНИСТРАТОРА", title: "Баны, страйки и гоночные номера",
    intro: "Здесь можно выдать бан или страйк. Своё решение можно отменить в течение 24 часов, позже — только главный судья.",
    banTab: "Баны", strikeTab: "Страйки", pilot: "Пилот", searchPlaceholder: "Имя или публичный ID профиля",
    reason: "Причина", selectReason: "Выберите причину", reasonDangerous: "Опасное вождение",
    reasonContact: "Намеренный контакт", reasonUnsporting: "Неспортивное поведение", reasonAbusive: "Оскорбительное поведение",
    reasonCheating: "Читерство", reasonRules: "Нарушение правил", reasonOther: "Другое",
    comment: "Комментарий (не менее 20 символов)", evidence: "Ссылка на доказательство (HTTPS, необязательно)",
    event: "Ссылка на событие (необязательно)", warning: "Перед отправкой проверьте пилота и причину. Ошибочное решение можно отменить ниже в течение 24 часов.",
    twoStrikes: "Два страйка за одно решение", twoStrikesHint: "Объясните в комментарии, почему нужны два. Сгорают по очереди: первый через 60 дней, второй ещё через 60.",
    twoStrikesClosed: "У пилота уже два активных страйка: выдать можно только один.", confirmTwo: "Подтвердить ДВА страйка для {name}?",
    banTerm: "Срок бана", banDays: "Дней, от 1 до 365",
    ban_term_required: "Выберите срок бана: от 1 до 365 дней или бессрочно.",
    already_banned: "Пилот уже забанен на такой же срок или дольше.",
    strike_limit_reached: "У пилота уже слишком много активных страйков для этого решения.",
    issueBan: "Выдать бан", issueStrike: "Выдать страйк", checking: "Проверяем права администратора…",
    signIn: "Войдите через Steam, чтобы использовать модерацию.", denied: "У этого Steam-аккаунта нет прав модератора.",
    unavailable: "Модерация временно недоступна.", searching: "Ищем…", noResults: "Пилоты не найдены.",
    searchHint: "Введите минимум 2 символа.", selected: "Выбран", protected: "Защищённый администратор",
    banned: "Забанен", strikes: "Страйки", rank: "Место", confirmBan: "Подтвердить БЕССРОЧНЫЙ бан для {name}?",
    confirmBanTerm: "Подтвердить бан на {days} для {name}? После срока он снимется сам.",
    confirmStrike: "Подтвердить страйк для {name}?", confirmThird: "У пилота станет три активных страйка: он будет забанен. Подтвердите действие ещё раз.",
    queued: "Команда поставлена в очередь. Ожидаем основной бэкенд…",
    applied: "Действие применено, entrylist обновлён.", rejected: "Действие отклонено: {code}",
    pending: "Команда остаётся в очереди и будет безопасно повторена.", target_required: "Выберите пилота.",
    reason_required: "Выберите причину.", comment_length: "Комментарий должен содержать 20–1000 символов.",
    evidence_url: "Нужна абсолютная HTTPS-ссылка без логина, пароля и фрагмента.",
    event_length: "Слишком длинная ссылка на событие.", invalid_action: "Выберите действие.",
    submitFailed: "Не удалось поставить команду в очередь. Повтор использует тот же ключ операции."
  }
};

let authState = null;
let selectedDriver = null;
let action = "ban.issue";
let retryIdempotencyKey = null;
let searchController = null;
let searchTimer = null;
let raceNumberReview = null;
let mottoReview = null;
let sanctionDecisions = null;
let twoStrikes = null;
let banTerm = null;
let confirmModerationAction = message => globalThis.confirm(message);

function language() {
  return document.documentElement.dataset.pageLanguage === "en" ? "en" : "ru";
}
function t(key) { return COPY[language()][key] || COPY.en[key] || key; }
function setMessage(value, kind = "") {
  const node = document.getElementById("moderation-message");
  if (!node) return;
  node.textContent = value;
  node.dataset.kind = kind;
}
function metric(value, digits = 0) { return value === null ? "—" : Number(value).toFixed(digits); }

async function api(path, options = {}) {
  const response = await fetch(`${AUTH_BASE_URL}${path}`, {
    credentials: "include",
    cache: "no-store",
    ...options,
    headers: { Accept: "application/json", ...(options.headers || {}) }
  });
  let payload = null;
  try { payload = await response.json(); } catch {}
  if (!response.ok) {
    const error = new Error(String(payload?.detail || `http_${response.status}`));
    error.status = response.status;
    throw error;
  }
  return payload;
}

function applyCopy() {
  document.documentElement.lang = language();
  document.title = `${t("title")} | ASG Racing`;
  const page = document.getElementById("v2-control-root");
  page.querySelectorAll("[data-copy]").forEach(node => { node.textContent = t(node.dataset.copy); });
  page.querySelectorAll("[data-copy-placeholder]").forEach(node => { node.placeholder = t(node.dataset.copyPlaceholder); });
}

function renderGate(auth) {
  const gate = document.getElementById("moderation-gate");
  const workspace = document.getElementById("moderation-workspace");
  authState = auth;
  raceNumberReview?.update(auth);
  mottoReview?.update(auth);
  sanctionDecisions?.update(auth);
  if (!auth?.authenticated) {
    gate.textContent = t("signIn"); gate.hidden = false; workspace.hidden = true; return;
  }
  if (!auth.permissions?.moderationIssue) {
    gate.textContent = t("denied"); gate.hidden = false; workspace.hidden = true; return;
  }
  gate.hidden = true;
  workspace.hidden = false;
}

function makeBadge(value, danger = false) {
  const badge = document.createElement("span");
  badge.className = `moderation-badge${danger ? " moderation-badge--danger" : ""}`;
  badge.textContent = value;
  return badge;
}

function renderTarget() {
  const target = document.getElementById("moderation-target");
  if (!selectedDriver) { target.hidden = true; target.replaceChildren(); return; }
  target.hidden = false;
  const name = document.createElement("strong");
  name.textContent = `${t("selected")}: ${selectedDriver.displayName}`;
  const detail = document.createElement("div");
  detail.textContent = `${t("rank")} ${metric(selectedDriver.rank)} · ELO ${metric(selectedDriver.elo)} · SR ${metric(selectedDriver.sr, 2)} · ${t("strikes")} ${selectedDriver.activeStrikes}`;
  target.replaceChildren(name, detail);
  if (selectedDriver.protected) target.appendChild(makeBadge(t("protected"), true));
  if (selectedDriver.globalBanned || selectedDriver.manuallyBanned) target.appendChild(makeBadge(t("banned"), true));
}

// «Два страйка» есть только у страйка и закрыты, когда у пилота уже два активных.
function createTwoStrikes() {
  const label = document.createElement("label");
  label.className = "moderation-field moderation-two-strikes";
  label.style.cssText = "display:block;grid-column:1/-1";
  const box = document.createElement("input");
  box.type = "checkbox";
  box.id = "moderation-two-strikes";
  box.style.cssText = "width:auto;margin:0 8px 0 0";
  const hint = document.createElement("small");
  hint.style.cssText = "display:block;margin-top:4px;font-weight:400";
  label.append(box, t("twoStrikes"), hint);
  document.getElementById("moderation-comment").closest("label").after(label);
  box.addEventListener("change", () => { retryIdempotencyKey = null; });
  return {
    get checked() { return action === "strike.issue" && box.checked; },
    clear() { box.checked = false; },
    update() {
      const closed = (selectedDriver?.activeStrikes || 0) > 1;
      label.hidden = action !== "strike.issue";
      label.style.display = label.hidden ? "none" : "block";
      box.disabled = closed;
      if (closed) box.checked = false;
      hint.textContent = t(closed ? "twoStrikesClosed" : "twoStrikesHint");
    }
  };
}

// Срок есть только у бана. Готового значения нет: судья всегда выбирает сам.
function createBanTerm() {
  const choice = document.getElementById("moderation-ban-term");
  const days = document.getElementById("moderation-ban-days");
  choice.append(...banTermChoices(language()).map(([value, label]) => new Option(label, value)));
  function update() {
    choice.closest("label").hidden = action !== "ban.issue";
    days.closest("label").hidden = action !== "ban.issue" || choice.value !== "custom";
  }
  choice.addEventListener("change", () => { retryIdempotencyKey = null; update(); });
  days.addEventListener("input", () => { retryIdempotencyKey = null; });
  return {
    get days() { return readBanDays(choice.value, days.value); },
    clear() { choice.value = ""; days.value = ""; update(); },
    update
  };
}

function selectDriver(driver) {
  selectedDriver = driver;
  retryIdempotencyKey = null;
  document.getElementById("moderation-search").value = driver.displayName;
  document.getElementById("moderation-results").replaceChildren();
  renderTarget();
  twoStrikes.update();
  setMessage(driver.protected ? t("protected") : "", driver.protected ? "error" : "");
}

function renderResults(drivers) {
  const root = document.getElementById("moderation-results");
  root.replaceChildren();
  if (!drivers.length) { root.textContent = t("noResults"); return; }
  drivers.forEach(driver => {
    const button = document.createElement("button");
    button.type = "button"; button.className = "moderation-result"; button.setAttribute("role", "option");
    const copy = document.createElement("span");
    const name = document.createElement("strong"); name.textContent = driver.displayName;
    const details = document.createElement("small");
    details.textContent = `${t("rank")} ${metric(driver.rank)} · ELO ${metric(driver.elo)} · SR ${metric(driver.sr, 2)} · ${driver.publicId}`;
    copy.append(name, details);
    const badges = document.createElement("span"); badges.className = "moderation-badges";
    badges.appendChild(makeBadge(`${t("strikes")}: ${driver.activeStrikes}`));
    if (driver.globalBanned || driver.manuallyBanned) badges.appendChild(makeBadge(t("banned"), true));
    if (driver.protected) badges.appendChild(makeBadge(t("protected"), true));
    button.append(copy, badges); button.addEventListener("click", () => selectDriver(driver));
    root.appendChild(button);
  });
}

async function searchPilots() {
  const query = document.getElementById("moderation-search").value.trim();
  const root = document.getElementById("moderation-results");
  searchController?.abort();
  if (query.length < 2) { root.textContent = t("searchHint"); return; }
  searchController = new AbortController();
  root.textContent = t("searching");
  try {
    const payload = await api(`/v1/moderation/drivers?q=${encodeURIComponent(query)}`, { signal: searchController.signal });
    renderResults(normalizeModerationSearch(payload));
  } catch (error) {
    if (error.name !== "AbortError") root.textContent = t("unavailable");
  }
}

function signIn() {
  location.assign(`${AUTH_BASE_URL}/v1/auth/steam/start?return_path=${encodeURIComponent(buildAuthReturnPath(window.location))}`);
}

async function pollCommand(commandId) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 2000));
    const payload = await api(`/v1/moderation/commands/${encodeURIComponent(commandId)}`);
    const command = payload?.command;
    if (command?.status === "applied") { setMessage(t("applied"), "success"); twoStrikes.clear(); banTerm.clear(); void sanctionDecisions.reload(); return; }
    if (["rejected", "expired", "dead_letter"].includes(command?.status)) {
      const code = command?.receipt?.code || command.status;
      setMessage(COPY.en[code] ? t(code) : t("rejected").replace("{code}", code), "error"); return;
    }
  }
  setMessage(t("pending"));
}

async function submit(event) {
  event.preventDefault();
  const validation = validateModerationDraft({
    action, targetPublicId: selectedDriver?.publicId,
    reasonCode: document.getElementById("moderation-reason").value,
    comment: document.getElementById("moderation-comment").value,
    evidenceUrl: document.getElementById("moderation-evidence").value,
    eventReference: document.getElementById("moderation-event").value,
    twoStrikes: twoStrikes.checked, banDays: banTerm.days
  });
  if (!validation.ok) { setMessage(t(validation.code), "error"); return; }
  if (selectedDriver.protected) { setMessage(t("protected"), "error"); return; }
  const { ban_days: days, strikes } = validation.value;
  const question = action === "ban.issue" ? (days ? "confirmBanTerm" : "confirmBan") : strikes ? "confirmTwo" : "confirmStrike";
  const confirmation = t(question).replace("{days}", dayCount(days, language())).replace("{name}", selectedDriver.displayName);
  if (!await confirmModerationAction(confirmation)) return;
  if (action === "strike.issue" && selectedDriver.activeStrikes + (validation.value.strikes || 1) === 3 && !await confirmModerationAction(t("confirmThird"))) return;
  if (!authState?.authenticated || !authState.permissions?.moderationIssue || !authState.csrfToken) return;
  const button = document.getElementById("moderation-submit");
  button.disabled = true;
  retryIdempotencyKey ||= createIdempotencyKey();
  setMessage(t("queued"));
  try {
    const payload = await api("/v1/moderation/commands", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRF-Token": authState.csrfToken },
      body: JSON.stringify({ ...validation.value, idempotency_key: retryIdempotencyKey })
    });
    retryIdempotencyKey = null;
    await pollCommand(payload.command.command_id);
  } catch (error) {
    if (error.message === "recent_auth_required") {
      signIn();
      return;
    }
    setMessage(error.message && !error.message.startsWith("http_") ? `${COPY.en[error.message] ? t(error.message) : t("rejected").replace("{code}", error.message)}` : t("submitFailed"), "error");
  } finally { button.disabled = false; }
}

export function mountModerationWorkspace({ confirmAction } = {}) {
if (confirmAction) confirmModerationAction = confirmAction;
applyCopy();
document.getElementById("moderation-gate").textContent = t("checking");
document.querySelectorAll("[data-action]").forEach(tab => tab.addEventListener("click", () => {
  action = tab.dataset.action;
  retryIdempotencyKey = null;
  document.querySelectorAll("[data-action]").forEach(item => item.setAttribute("aria-selected", String(item === tab)));
  const submitButton = document.getElementById("moderation-submit");
  submitButton.dataset.copy = action === "ban.issue" ? "issueBan" : "issueStrike";
  submitButton.textContent = t(submitButton.dataset.copy);
  twoStrikes.update();
  banTerm.update();
}));
twoStrikes = createTwoStrikes();
twoStrikes.update();
banTerm = createBanTerm();
banTerm.update();
document.getElementById("moderation-search").addEventListener("input", () => {
  selectedDriver = null; retryIdempotencyKey = null; renderTarget(); twoStrikes.update();
  clearTimeout(searchTimer); searchTimer = setTimeout(() => void searchPilots(), 250);
});
document.getElementById("moderation-form").addEventListener("submit", event => void submit(event));
raceNumberReview = createRaceNumberReview({ api, language, getAuth: () => authState, authBaseUrl: AUTH_BASE_URL, confirmAction: confirmModerationAction });
mottoReview = createMottoReview({ api, language, getAuth: () => authState, authBaseUrl: AUTH_BASE_URL, confirmAction: message => confirmModerationAction(message) });
sanctionDecisions = createSanctionDecisions({ api, language, getAuth: () => authState, signIn, createKey: createIdempotencyKey });
return { update: renderGate };
}

