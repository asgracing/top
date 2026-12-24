// Enhance the authenticated workspace without replacing its sanction or review handlers.
import {notLoaded} from '../../../src/shared/not-loaded.js';
const en = document.documentElement.lang === "en";
const t = (ru, english) => (en ? english : ru);
const base = en ? "/en" : "";
const style = document.createElement("style");
style.textContent = `
body:has(#moderation-workspace:not([hidden])) :is(.control-heading,.control-navigation,.page-breadcrumb){display:none!important}
#moderation-workspace [hidden]{display:none!important}
#moderation-workspace .control-tabs{display:flex;align-items:center;gap:7px;flex-wrap:wrap;padding:8px;border:1px solid #ffffff22;background:#0c1723eb;border-radius:5px;margin:0 0 10px}
#moderation-workspace .control-tabs strong{padding:0 15px;font-size:16px}
#moderation-workspace .control-tabs .button{background:transparent;color:#dbe6ef;border:1px solid transparent;min-height:36px;padding:8px 12px}
#moderation-workspace .control-tabs .button:hover{background:#26384b}
#moderation-workspace .control-tabs [aria-pressed=true].button{background:#98233b4a;color:white;border-color:#d4435c}
#moderation-workspace .control-columns>div>.panel{border-top:3px solid #78b9eb}
#moderation-workspace .control-columns.numberMode{grid-template-columns:1fr}
#moderation-workspace .numberMode aside{display:none}
#moderation-workspace .numberMode .moderation-number-review{display:grid;grid-template-columns:minmax(240px,28%) 1fr;align-items:start;gap:12px}
.numberMode .moderation-number-review>*{grid-column:1/-1}
#moderation-workspace .numberMode .numberPicker{grid-column:1;display:grid;gap:8px;max-height:50vh;overflow:auto}
#moderation-workspace .numberMode #race-number-review-list{grid-column:2;min-width:0}
#moderation-workspace .moderation-number-request{display:grid;gap:24px;padding:18px;background:#101e2d}
#moderation-workspace .moderation-number-detail strong{font-size:19px}
#moderation-workspace .numberPicker button{text-align:left;justify-content:flex-start;white-space:normal}
#moderation-workspace #race-number-review-refresh{width:max-content;justify-self:end;background:#24384b;border-color:#49637c}
#moderation-workspace .moderation-number-actions button:first-child{background:#145449;border-color:#54cabb}
#moderation-workspace .moderation-number-actions button:last-child{background:#361b28;border-color:#c0536e}
#moderation-workspace .moderation-tabs{max-width:400px;margin-bottom:12px}
#moderation-workspace .moderation-tabs button{flex:1}
#moderation-workspace #moderation-form label:has(#moderation-comment){grid-column:1/-1}
#moderation-workspace #moderation-form label:has(#moderation-reason){grid-column:1/-1}
#moderation-workspace .control-panel-body{padding-top:10px}
#moderation-workspace #moderation-comment{min-height:70px}
#moderation-workspace #moderation-submit{padding:10px 18px}
.numberPicker input{background:#0d1824;color:white;padding:10px;border:1px solid #40576e;min-width:0}
#moderation-workspace .numberPicker button[aria-pressed=true]{background:#26445e;border-color:#76bae8}
#boardJournal{padding:18px;white-space:pre-wrap;line-height:2;background:#101d2cf5;overflow-wrap:anywhere}
.report-intro.modCompact,.poll-heading.modCompact{display:flex!important;flex-wrap:wrap;gap:10px;align-items:center;justify-content:flex-start!important;margin:0 0 12px!important;padding:4px!important}
.modCompact h1{font-size:21px!important;margin:0!important}
.modCompact :is(.poll-eyebrow,p){display:none!important}
.modCompact .report-entry-actions{margin:0!important;flex-wrap:wrap}
.modCompact .button:last-child{margin-left:auto}
@media(max-width:800px){#moderation-workspace .control-tabs strong{display:none}#moderation-workspace .control-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px}#moderation-workspace .control-tabs .button{font-size:12px;padding:7px 3px;white-space:normal}#moderation-workspace .numberMode .moderation-number-review{display:block}#moderation-workspace .numberMode .numberPicker{max-height:150px;margin-bottom:12px}}
`;
document.head.append(style);
const section = location.pathname.includes("/polls/")
  ? ".poll-heading"
  : location.pathname.includes("/reports/")
    ? ".report-intro"
    : "#moderation-workspace .control-columns";
const observer = new MutationObserver(start);
observer.observe(document.body, { childList: true, subtree: true });
start();
function start() {
  const node = document.querySelector(section);
  if (!node) return;
  observer.disconnect();
  if (section.startsWith(".")) {
    if (
      section === ".report-intro" &&
      !document.querySelector(".auth-header-moderation")
    ) {
      fetch("https://auth.asgracing.ru/v1/me", {
        credentials: "include",
        cache: "no-store",
      })
        .then((r) => r.json())
        .then((me) => {
          if (me.permissions?.moderation_issue) compact(node);
        })
        .catch(notLoaded('rights of the judge'));
    } else compact(node);
  } else workspace(node);
}
function compact(node) {
  const back = document.createElement("a");
  back.className = "button";
  back.textContent = t("← Модерация", "← Moderation");
  const previous = (() => {
    try {
      return sessionStorage.getItem("asgModReturn");
    } catch {
      return null;
    }
  })();
  back.href =
    base +
    "/moderation/#" +
    (["numbers", "board", "journal", "sanctions"].includes(previous)
      ? previous
      : "sanctions");
  node.classList.add("modCompact");
  node.prepend(back);
  if (section === ".poll-heading")
    document.querySelector(".poll-breadcrumb")?.remove();
}
function workspace(columns) {
  const area = columns.parentElement,
    tabs = area.querySelector(".control-tabs");
  const board = document.createElement("section"),
    journal = document.createElement("section");
  journal.id = "boardJournal";
  area.append(board, journal);
  board.hidden = journal.hidden = true;
  const title = document.createElement("strong");
  title.textContent = t("Модерация", "Moderation");
  const native = [...tabs.children];
  tabs.replaceChildren(title);
  let current = "sanctions",
    instance,
    loading = false;
  const buttons = {};
  for (const [key, label, path] of [
    ["board", t("Доска задач", "Task board")],
    ["reports", t("Репорты", "Reports"), "/reports/"],
    ["sanctions"],
    ["numbers"],
    ["polls", t("Опросы", "Polls"), "/moderation/polls/"],
    ["journal", t("Журнал", "Activity")],
  ]) {
    const b =
      native.find((n) => n.dataset.modView === key) ||
      document.createElement(path ? "a" : "button");
    b.className = "button";
    if (label) b.textContent = label;
    if (path) {
      b.href = base + path;
      b.addEventListener("click", () =>
        sessionStorage.setItem("asgModReturn", current),
      );
    } else {
      buttons[key] = b;
      b.addEventListener("click", () => select(key));
    }
    tabs.append(b);
  }
  async function select(key) {
    current = key;
    history.replaceState(null, "", "#" + key);
    for (const [id, b] of Object.entries(buttons))
      b.setAttribute("aria-pressed", String(key === id));
    if (key === "numbers" && !area.querySelector("#moderation-target").hidden) {
      area.querySelector("#moderation-target").hidden = true;
      area.dataset.restorePilot = "1";
    }
    if (key === "sanctions" && area.dataset.restorePilot) {
      area.querySelector("#moderation-target").hidden = false;
      delete area.dataset.restorePilot;
    }
    columns.hidden = ["board", "journal"].includes(key);
    columns.classList.toggle("numberMode", key === "numbers");
    board.hidden = key !== "board";
    journal.hidden = key !== "journal";
    if (key === "journal") {
      journal.textContent = [
        t("Модерация · текущий сеанс", "Moderation · current session"),
        ...Array.from(
          area.querySelectorAll("#v2-moderation-log article"),
          (n) => n.textContent,
        ),
        t("История задач", "Task history"),
        ...(instance?.history() || [t("Загрузка…", "Loading…")]),
      ].join("\n");
    }
    if (!columns.hidden || area.hidden || loading) return;
    if (instance) {
      instance.load();
      return;
    }
    loading = true;
    try {
      const mod = await import("./board-live.js");
      if (area.hidden) return;
      instance = mod.mount(board);
      board.addEventListener("boardchange", () => {
        if (current === "journal")
          journal.textContent =
            journal.textContent.split(t("История задач", "Task history"))[0] +
            t("История задач", "Task history") +
            "\n" +
            instance.history().join("\n");
      });
    } catch (err) {
      console.error(err);
      board.textContent = journal.textContent = t(
        "Обновите страницу для загрузки доски",
        "Reload to open the board",
      );
    } finally {
      loading = false;
    }
  }
  const comment = area.querySelector("#moderation-comment");
  const count = document.createElement("small");
  comment.after(count);
  comment.addEventListener("input", () => {
    const left = 20 - comment.value.trim().length;
    count.textContent =
      left > 0
        ? t("Ещё символов: ", "Remaining: ") + left
        : t("Символов: ", "Characters: ") + comment.value.trim().length;
  });
  const link = area.querySelector("#moderation-event").closest("label");
  comment.closest("label").after(link);
  const submit = area.querySelector("#moderation-submit");
  function buttonText() {
    const ban =
      area
        .querySelector('[data-action="ban.issue"]')
        .getAttribute("aria-selected") === "true";
    submit.textContent = ban
      ? t("Проверить бан", "Review ban")
      : t("Проверить страйк", "Review strike");
  }
  area
    .querySelector(".moderation-tabs")
    .addEventListener("click", () => queueMicrotask(buttonText));
  buttonText();
  const list = document.getElementById("race-number-review-list");
  const picker = document.createElement("div");
  picker.className = "numberPicker";
  list.before(picker);
  function numbers() {
    const items = [...list.querySelectorAll(".moderation-number-request")];
    buttons.numbers.textContent =
      t("Гоночные номера", "Race numbers") + " · " + items.length;
    picker.hidden = !items.length;
    picker.replaceChildren();
    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = t("Номер или имя пилота", "Number or driver");
    picker.append(search);
    const choices = items.map((row) => {
      const b = document.createElement("button");
      b.className = "button";
      b.type = "button";
      b.textContent = row.querySelector("strong").textContent;
      picker.append(b);
      b.onclick = () =>
        items.forEach((item, i) => {
          item.hidden = item !== row;
          choices[i].setAttribute("aria-pressed", String(item === row));
        });
      return b;
    });
    search.oninput = () => {
      choices.forEach(
        (b) =>
          (b.hidden = !b.textContent
            .toLowerCase()
            .includes(search.value.trim().toLowerCase())),
      );
      const first = choices.find((b) => !b.hidden);
      if (first) first.click();
      else items.forEach((item) => (item.hidden = true));
    };
    choices[0]?.click();
  }
  new MutationObserver(numbers).observe(list, { childList: true });
  numbers();
  function gate() {
    if (area.hidden) {
      instance?.dispose();
      if (instance) {
        location.reload();
        return;
      }
      journal.textContent = "";
      return;
    }
    (Object.hasOwn(buttons, location.hash.slice(1))
      ? buttons[location.hash.slice(1)]
      : buttons.sanctions
    ).click();
  }
  new MutationObserver(gate).observe(area, {
    attributes: true,
    attributeFilter: ["hidden"],
  });
  gate();
}
