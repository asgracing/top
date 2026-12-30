// Enhance the authenticated workspace without replacing its sanction or review handlers.
import {notLoaded} from '../../../src/shared/not-loaded.js';
const en = document.documentElement.lang === "en";
const t = (ru, english) => (en ? english : ru);
const base = en ? "/en" : "";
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
    (["numbers", "names", "board", "journal", "sanctions"].includes(previous)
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
    ["names"],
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
    if (["numbers","names"].includes(key) && !area.querySelector("#moderation-target").hidden) {
      area.querySelector("#moderation-target").hidden = true;
      area.dataset.restorePilot = "1";
    }
    if (key === "sanctions" && area.dataset.restorePilot) {
      area.querySelector("#moderation-target").hidden = false;
      delete area.dataset.restorePilot;
    }
    columns.hidden = ["board", "journal"].includes(key);
    columns.classList.toggle("numberMode", ["numbers","names"].includes(key));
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
    (Object.hasOwn(buttons, location.hash.slice(1)) && !buttons[location.hash.slice(1)].hidden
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
