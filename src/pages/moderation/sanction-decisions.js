import { dayCount } from "../../shared/ban-term.js";

// Недавние решения формы модерации. Судья отменяет своё в течение суток, главный судья — любое.
// Права, срок и сама отмена проверяются на Main; страница только показывает список и отправляет запрос.
export function createSanctionDecisions({ api: request, language: locale, getAuth, signIn, createKey }) {
  const form = document.getElementById("moderation-form");
  if (!form) return { update() {}, reload() {} };
  const say = (ru, en) => locale() === "en" ? en : ru;
  const make = (tag, name, text) => {
    const node = document.createElement(tag);
    if (name) node.className = name;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, extra = "") => {
    const node = make("button", `moderation-submit${extra}`, text);
    node.type = "button";
    return node;
  };
  const ERRORS = {
    sanction_not_active: ["Санкция уже не действует: истекла или снята раньше.", "The sanction is no longer active."],
    author_or_chief_required: ["Прошло больше суток или решение вынес другой судья. Отменить может только главный судья.", "Only the chief judge can cancel this decision now."],
    already_revoked: ["Это решение уже отменяется.", "This decision is already being cancelled."],
    invalid_comment: ["Опишите причину: от 20 до 1000 символов.", "Give a reason of 20–1000 characters."]
  };
  const section = make("section", "moderation-decisions");
  section.style.cssText = "margin-top:24px;padding-top:18px;border-top:1px solid #ffffff22";
  const note = make("p", "", "");
  const list = make("div");
  const message = make("p", "moderation-message");
  message.setAttribute("role", "status");
  section.append(make("h3", "", say("Последние решения", "Recent decisions")), note, message, list);
  form.after(section);

  let busy = false;
  let loaded = false;
  const allowed = () => Boolean(getAuth()?.authenticated && getAuth()?.permissions?.moderationIssue && getAuth()?.csrfToken);
  const status = (text, kind = "") => {
    message.textContent = text;
    message.dataset.kind = kind;
  };
  const failure = error => {
    if (error.message === "recent_auth_required") signIn();
    else status(ERRORS[error.message]?.[locale() === "en" ? 1 : 0] || say("Не получилось. Обновите страницу и проверьте список.", "Failed. Reload the page and check the list."), "error");
  };
  const banTitle = days => days ? say(`Бан на ${dayCount(days, "ru")}`, `Ban for ${dayCount(days, "en")}`) : say("Бессрочный бан", "Ban with no end date");
  const title = item => item.action === "ban.issue" ? banTitle(item.ban_days) : item.strikes === 2 ? say("Два страйка", "Two strikes") : say("Страйк", "Strike");

  function row(item) {
    const node = make("div", "moderation-number-request");
    node.dataset.decision = item.command_id;
    const detail = make("div", "moderation-number-detail");
    const when = new Date(item.applied_at * 1000).toLocaleString(locale() === "en" ? "en-GB" : "ru-RU");
    detail.append(make("strong", "", `${title(item)} · ${item.target_name || item.target_public_id}`),
      make("small", "", `${when} · ${say("судья", "judge")}: ${item.actor_name || item.actor_public_id}`), make("p", "", item.comment));
    const actions = make("div", "moderation-number-actions");
    const open = button(say("Отменить", "Cancel sanction"), " moderation-number-reject");
    actions.append(open);
    const panel = make("div", "moderation-number-rejection");
    panel.hidden = true;
    const field = make("label", "moderation-field");
    const comment = make("textarea");
    comment.maxLength = 1000;
    comment.style.minHeight = "70px";
    field.append(make("span", "", say("Почему решение отменяется (не менее 20 символов)", "Why the decision is cancelled (at least 20 characters)")), comment);
    const confirm = button(say("Подтвердить отмену", "Confirm"), " moderation-number-reject");
    const back = button(say("Назад", "Back"), " moderation-number-cancel");
    const buttons = make("div", "moderation-number-actions");
    buttons.append(confirm, back);
    panel.append(field, buttons);
    open.addEventListener("click", () => {
      panel.hidden = false;
      open.hidden = true;
      comment.focus();
    });
    back.addEventListener("click", () => {
      panel.hidden = true;
      open.hidden = false;
    });
    // Повтор после сбоя сети уходит с тем же ключом и не создаёт вторую отмену.
    const key = createKey();
    confirm.addEventListener("click", () => void revoke(item, comment.value.trim(), key));
    node.append(detail, actions, panel);
    return node;
  }

  function render(payload) {
    note.textContent = payload.chief
      ? say("Главный судья может отменить любое решение за последние две недели.", "The chief judge can cancel any decision of the last two weeks.")
      : say("Своё решение можно отменить в течение 24 часов. Позже — через главного судью.", "You can cancel your own decision within 24 hours. Later only the chief judge can.");
    list.replaceChildren(...payload.items.map(row));
    if (!payload.items.length) list.append(make("p", "", say("Решений, которые можно отменить, нет.", "There are no decisions to cancel.")));
  }

  async function load() {
    if (busy || !allowed()) return;
    busy = true;
    try {
      render(await request("/v1/moderation/decisions"));
      loaded = true;
    } catch {
      status(say("Не удалось загрузить решения.", "Could not load the decisions."), "error");
    } finally { busy = false; }
  }

  async function finished(commandId) {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 2000));
      const command = (await request(`/v1/moderation/commands/${encodeURIComponent(commandId)}`))?.command;
      if (command?.status === "applied") return "";
      if (["rejected", "expired", "dead_letter"].includes(command?.status)) return command.receipt?.code || command.status;
    }
    return "pending";
  }

  async function revoke(item, comment, key) {
    if (busy || !allowed()) return;
    if (comment.length < 20) { status(ERRORS.invalid_comment[locale() === "en" ? 1 : 0], "error"); return; }
    busy = true;
    section.querySelectorAll("button").forEach(node => { node.disabled = true; });
    status(say("Отмена отправлена. Ждём подтверждение основного сервера…", "Cancellation sent. Waiting for the main server…"));
    let done = false;
    try {
      const payload = await request(`/v1/moderation/commands/${encodeURIComponent(item.command_id)}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": getAuth().csrfToken },
        body: JSON.stringify({ payload: { comment }, idempotency_key: key })
      });
      const code = await finished(payload.command.command_id);
      if (code === "pending") status(say("Отмена в очереди и будет выполнена автоматически.", "The cancellation is queued and will be applied automatically."));
      else if (code) throw new Error(code);
      else status(say("Решение отменено, пилот уведомлён.", "The decision is cancelled and the driver is notified."), "success");
      done = true;
    } catch (error) {
      failure(error);
      done = error.message === "sanction_not_active";
    } finally {
      busy = false;
      section.querySelectorAll("button").forEach(node => { node.disabled = false; });
    }
    if (done) await load();
  }

  return {
    update() {
      if (!allowed()) { list.replaceChildren(); loaded = false; } else if (!loaded) void load();
    },
    reload: load
  };
}
