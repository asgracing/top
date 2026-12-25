import sheet from './board-live.css';

export function mount(host) {
  const controller = new AbortController();
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    `<style>${sheet}</style>` +
    '<div id="syncIssue" hidden></div><div id="kb"><div class="kt"><h2>Доска задач <span id="total"></span></h2><select id="mode" hidden><option value="live">VPS</option></select><div class="switch"><button id="grid" aria-pressed="true">▥　Доска</button><button id="table" aria-pressed="false">☰　Список</button><button id="archive">Архив</button></div><div class="space"></div><button id="backup">Резервная копия</button><button id="expand" title="На весь экран">⛶ Развернуть</button><button id="create" class="red">＋　Новая задача</button></div>\n<div class="filters"><input type="search" id="search" aria-label="Поиск" placeholder="Поиск по номеру или тексту"><select id="jump" aria-label="Перейти к колонке"></select><select id="area" aria-label="Раздел"></select><select id="priority" aria-label="Приоритет"></select><select id="who" aria-label="Исполнитель"></select><button id="toggleFilters" aria-expanded="false">Фильтры</button><select id="markFilter" aria-label="Метка"></select><select id="stage" aria-label="Статус"></select><button id="clear">Сбросить</button><div class="space"></div><button id="undo" disabled>↶ Отменить</button></div>\n<div id="lanes"></div><div id="listview" hidden></div><div class="foot"><span id="saveinfo"></span><span>Карточка — открыть　·　/ — поиск　·　N — создать</span></div></div>\n<dialog class="kd" id="confirmBox"></dialog><dialog id="modal" class="kd"><form id="edit"><div class="kt"><strong id="ticket"></strong><button type="button" class="close" aria-label="Закрыть">✕</button></div>\n<label>Название<input name="title" required maxlength="180"></label>\n<div class="pair"><label>Статус<select name="status"></select></label><label>Приоритет<select name="priority"></select></label><label>Категория<select name="area"></select></label><label>Тип<select name="type"></select></label></div>\n<div class="pair"><label>Метка бэклога<select name="mark"></select></label><label>Расположение<select name="archived"></select></label></div><label>Исполнитель<input name="owner" list="owners" placeholder="Не назначен" maxlength="64"></label><datalist id="owners"></datalist>\n<label>Описание<textarea name="description" rows="4"></textarea></label><label>Как проверить результат<textarea name="test" rows="3"></textarea></label>\n<details><summary>История изменений</summary><div id="log"></div></details><div class="kt"><button type="button" class="close">Отмена</button><button class="red">Сохранить</button></div></form></dialog>\n<dialog id="copies" class="kd"><div class="kt"><strong>Резервная копия</strong><button class="close">✕</button></div><p id="copyinfo"></p><button class="red" id="export">Скачать JSON</button><hr><p>Восстановить из файла</p><input type="file" id="restore" accept=".json"><p id="review"></p><button id="apply" disabled>Заменить текущую доску</button></dialog><div role="status" id="toast" hidden></div>';
  const $ = (id) => root.getElementById(id),
    modal = $("modal"),
    edit = $("edit"),
    field = (k) => edit.elements.namedItem(k);
  const groups = {
    "Портал и пилоты": {
      WEB: "Интерфейс и контент",
      ACC: "Профиль и вход",
      CLUB: "Клубы и команды",
      SUP: "Поддержка и подписка",
    },
    Гонки: {
      SRV: "Игровые серверы",
      HOUR: "Часовые гонки",
      CUP: "Чемпионаты и события",
      CAR: "Авто, трассы и ливреи",
    },
    "Данные и правила": {
      RACE: "Результаты и история",
      ELO: "Рейтинги и достижения",
      TEL: "Телеметрия",
      RULE: "Правила и судейство",
    },
    "Сервисы и управление": {
      COM: "Связь и уведомления",
      GUI: "Админка и инструменты",
      DATA: "Бэкенд и доставка",
      OPS: "Инфраструктура и VPS",
    },
  };
  const catalog = Object.assign({}, ...Object.values(groups)),
    codes = Object.keys(catalog),
    areas = Object.values(catalog);
  const tints = [
    "#8ecfff",
    "#a4baff",
    "#adcadc",
    "#8ee2ee",
    "#73ddb2",
    "#99dca2",
    "#a8d68a",
    "#e0c97f",
    "#e9b782",
    "#e5d885",
    "#f3c485",
    "#ffab9a",
    "#adbaff",
    "#9fdfef",
    "#c6adff",
    "#c7b9e5",
  ];
  const states = ["Бэклог", "В работе", "На проверке", "Готово"],
    marks = ["В плане", "Уточнить", "Воспроизвести ошибку", "Обсудить"],
    archiveReasons = ["Отложено", "Отклонено"];
  let archived = false,
    lanes = states,
    colors = ["#9aafff", "#55bbf2", "#f0b75b", "#56cd9c"],
    defaults = [0, 1, 2, 3],
    column = (s) => states.indexOf(s);
  function categories(el, filter) {
    el.replaceChildren();
    if (filter) el.add(new Option("Все категории", ""));
    for (const [label, map] of Object.entries(groups)) {
      let group = document.createElement("optgroup");
      group.label = label;
      for (let name of Object.values(map)) group.append(new Option(name, name));
      el.append(group);
    }
  }
  function showArchive(on) {
    archived = on;
    listMode = on || innerWidth < 720;
    clearFilters();
    draw();
  }
  function flag(r) {
    return r.archived || r.mark || "";
  }
  function changeStatus(r, status) {
    if (status !== r.status) {
      r.status = status;
      r.mark = "";
    }
  }
  function syncArchive() {
    $("archive").textContent =
      "Архив · " + rows.filter((r) => r.archived).length;
    $("archive").setAttribute("aria-pressed", archived);
    if (archived) {
      $("grid").setAttribute("aria-pressed", false);
      $("table").setAttribute("aria-pressed", false);
    }
    $("create").hidden = archived;
    $("stage").disabled = archived;
    $("markFilter").value = $("markFilter").value || "";
  }
  function setMarkOptions() {
    opts(
      $("markFilter"),
      archived ? archiveReasons : marks,
      archived ? "Все причины" : "Все метки",
    );
  }
  function switchMode(on, list) {
    if (archived !== on) {
      archived = on;
      clearFilters();
      setMarkOptions();
    }
    listMode = list;
    draw();
  }
  function setup() {
    categories(field("area"), false);
    categories($("area"), true);
    setMarkOptions();
    opts(field("mark"), marks, "Без метки");
    opts(field("archived"), archiveReasons, "На доске");
    $("markFilter").oninput = draw;
    $("archive").onclick = () => switchMode(true, true);
    $("grid").onclick = () => switchMode(false, false);
    $("table").onclick = () => switchMode(false, true);
    field("status").onchange = () => {
      if (field("status").value !== states[0]) field("mark").value = "";
      field("mark").disabled = field("status").value !== states[0];
    };
    $("area").onchange = () => {
      if (
        $("area").value &&
        !rows.some((x) => x.area === $("area").value && !x.archived) &&
        !archived
      )
        message("В категории пока нет задач. Нажмите «Новая задача».");
    };
  }

  const priorities = [
      "Без оценки",
      "Критический",
      "Высокий",
      "Средний",
      "Низкий",
      "На будущее",
    ],
    types = ["Предложение", "Техзадача", "Ошибка"];
  const mode = $("mode"),
    board = $("lanes"),
    people = ["Команда ASG"],
    esc = (x) =>
      String(x)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
  let rows = [],
    undo = [],
    active = null,
    drag = null,
    pending = null,
    timer;
  function message(s) {
    $("toast").textContent = s;
    $("toast").hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => ($("toast").hidden = true), 3000);
  }
  function opts(el, list, all) {
    el.replaceChildren();
    if (all) el.add(new Option(all, ""));
    list.forEach((x) => el.append(new Option(x, x)));
  }
  for (let [k, v] of Object.entries({
    status: states,
    area: areas,
    priority: priorities,
    type: types,
  }))
    opts(field(k), v);
  opts($("area"), areas, "Все разделы");
  opts($("priority"), priorities, "Все приоритеты");
  function valid(a) {
    return (
      Array.isArray(a) &&
      a.length <= 5000 &&
      new Set(a.map((r) => r.id)).size === a.length &&
      a.every(
        (r) =>
          /^[A-Z]{2,8}-\d{2,6}$/.test(r.id) &&
          r.workflow === 2 &&
          ["", ...marks].includes(r.mark) &&
          ["", ...archiveReasons].includes(r.archived) &&
          states.includes(r.status) &&
          areas.includes(r.area) &&
          types.includes(r.type) &&
          priorities.includes(r.priority) &&
          ["title", "test", "description", "owner", "id"].every(
            (k) => typeof r[k] === "string",
          ) &&
          r.title.trim() &&
          Array.isArray(r.history) &&
          r.history.every((h) => typeof h === "string"),
      )
    );
  }
  function commit(a, action = "edit") {
    if (!valid(a)) throw Error("Неверные поля");
    undo.push(rows);
    if (undo.length > 24) undo.shift();
    rows = a;
    persist(action);
  }
  function clearFilters() {
    for (let k of ["search", "area", "priority", "who", "stage", "markFilter"])
      $(k).value = "";
  }
  // Sort only the visible cards. The canonical array keeps the shared manual order.
  const orders = {
    manual: "Ручной порядок",
    priority: "По важности · сначала важные",
    title: "По названию · А–Я",
    reverse: "По названию · Я–А",
    area: "По категории",
    owner: "По исполнителю",
    free: "Сначала без исполнителя",
    id: "По номеру задачи",
  };
  const compare = new Intl.Collator("ru", {numeric: true, sensitivity: "base"}).compare;
  const orderKey = i => "asg.board.sort." + i;
  const sorting = lanes.map((_, i) => {
    try {
      const key = localStorage.getItem(orderKey(i));
      if (Object.hasOwn(orders, key)) return key;
    } catch {}
    return "manual";
  });
  function laneSort(i, group) {
    const key = sorting[i];
    const rank = r => priorities.indexOf(r.priority) || 99;
    if (key !== "manual") group.sort((a, b) => {
      if (key === "priority") return rank(a) - rank(b);
      if (key === "reverse") return compare(b.title, a.title);
      const assigned = Number(!!a.owner) - Number(!!b.owner);
      if (key === "free") return assigned;
      if (key === "owner" && assigned) return -assigned;
      return compare(a[key], b[key]);
    });
    const choices = Object.entries(orders).map(([value, label]) =>
      '<option value="' + value + '"' + (value === key ? " selected" : "") + '>' + label + '</option>'
    ).join("");
    return '<label class="laneSort" title="Сортировка · ' + orders[key] + '">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 5h11M3 11h8M3 17h5M18 5v14m-4-4 4 4 4-4"/></svg>' +
      '<select aria-label="Сортировка · ' + lanes[i] + '">' + choices + '</select></label>';
  }
  board.onchange = e => {
    if (!e.target.matches(".laneSort select")) return;
    const lane = e.target.closest(".lane");
    const i = Number(lane.dataset.lane);
    sorting[i] = e.target.value;
    try { localStorage.setItem(orderKey(i), sorting[i]); } catch {}
    lane.querySelector(".stack").scrollTop = 0;
    draw();
    board.children[i].querySelector("select").focus({preventScroll:true});
  };

  function draw() {
    board.style.setProperty("--count", lanes.length);
    opts($("jump"), lanes, "К колонке…");
    $("jump").hidden = lanes.length <= 5 && innerWidth >= 1250;
    let names = [
        ...new Set([...people, ...rows.map((r) => r.owner).filter(Boolean)]),
      ],
      who = $("who").value;
    opts($("who"), ["Не назначен", ...names], "Все исполнители");
    $("who").value = who;
    opts($("owners"), names);
    $("undo").disabled = !undo.length;
    let q = $("search").value.trim().toLowerCase(),
      a = rows.filter(
        (r) =>
          !!r.archived === archived &&
          (!$("markFilter").value || flag(r) === $("markFilter").value) &&
          (!$("stage").value || r.status === $("stage").value) &&
          [r.id, r.title, r.description, r.test, r.owner, r.area, flag(r)]
            .join(" ")
            .toLowerCase()
            .includes(q) &&
          ["area", "priority", "who"].every(
            (k) =>
              !$(k).value ||
              $(k).value === (k === "who" ? r.owner || "Не назначен" : r[k]),
          ),
      );
    $("total").textContent =
      a.length === rows.length ? rows.length : a.length + " / " + rows.length;
    showList(a);
    syncArchive();
    let scroll = [...board.querySelectorAll(".stack")].map((e) => e.scrollTop);
    board.innerHTML = lanes
      .map((name, i) => {
        let group = a.filter((r) => column(r.status) === i);
        return (
          '<div class="lane" data-lane="' +
          i +
          '" style="--tone:' +
          colors[i] +
          '"><div class="kh">' +
          name +
          " <span>" +
          group.length +
          '</span>' + laneSort(i, group) + '<button class="plus" aria-label="Добавить в ' +
          name +
          '">＋</button></div><div class="stack">' +
          (group.map(card).join("") ||
            '<div class="empty">' +
              (rows.some((r) => !r.archived && column(r.status) === i)
                ? "Нет совпадений"
                : "Перетащите задачу сюда") +
              "</div>") +
          "</div></div>"
        );
      })
      .join("");
    board
      .querySelectorAll(".stack")
      .forEach((e, i) => (e.scrollTop = scroll[i] || 0));
  }
  function card(r) {
    let extra = flag(r),
      p = priorities.indexOf(r.priority);
    return (
      '<div class="ticket" draggable="true" tabindex="0" role="button" data-id="' +
      r.id +
      '"><div class="meta"><b>' +
      r.id +
      " <em>" +
      esc(r.type) +
      '</em></b><span style="color:' +
      ["#98a9bd", "#ff727d", "#ffa582", "#f2cc7e", "#8bdcc3", "#adbcd1"][p] +
      '">' +
      ["", "↑↑ ", "↑ ", "= ", "↓ ", ""][p] +
      r.priority +
      "</span></div><h3>" +
      esc(r.title) +
      '</h3><div class="bottom"><span class="badge" style="--a:' +
      tints[areas.indexOf(r.area)] +
      '">' +
      r.area +
      '</span><span class="person"><i>' +
      (r.owner ? esc(r.owner[0]) : "–") +
      "</i>" +
      esc(r.owner || "Не назначен") +
      "</span></div>" +
      (extra ? '<small class="flag">' + esc(extra) + "</small>" : "") +
      "</div>"
    );
  }
  function log(r, msg) {
    r.history.unshift(new Date().toLocaleString("ru-RU") + "  ·  " + msg);
  }
  function reveal(el) {
    if ($("lanes").hidden) {
      if (el?.dataset.id)
        $("listview")
          .querySelector('[data-open="' + el.dataset.id + '"]')
          ?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (!el) return;
    const lane = el.closest(".lane");
    board.scrollLeft =
      lane.getBoundingClientRect().left -
      board.getBoundingClientRect().left +
      board.scrollLeft;
    const stack = el.closest(".stack");
    if (stack)
      stack.scrollTop +=
        el.getBoundingClientRect().top - stack.getBoundingClientRect().top;
    el.scrollIntoView({ block: "nearest" });
  }
  $("jump").onchange = () => {
    reveal(board.children[lanes.indexOf($("jump").value)]);
    $("jump").value = "";
  };
  const fieldNames = {
    title: "Название", status: "Статус", priority: "Приоритет",
    area: "Категория", type: "Тип", owner: "Исполнитель",
    mark: "Метка бэклога", archived: "Расположение", description: "Описание",
    test: "Как проверить результат", position: "Позиция в общем порядке",
  };
  const historyClock = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Moscow",
  });
  function showHistory(row) {
    function add(parent, tag, value = "") {
      const el = document.createElement(tag);
      el.textContent = value;
      parent.append(el);
      return el;
    }
    const log = $("log");
    log.textContent = row.history.length ? "" : "Пока нет изменений";
    row.history.forEach((entry, index) => {
      const detail = changes[row.id]?.[index];
      const item = add(log, "details");
      item.className = "change";
      add(item, "summary", detail
        ? historyClock.format(new Date(detail.at)) + " МСК" + entry.slice(entry.indexOf("  ·  "))
        : entry);
      const fields = Object.entries(detail?.fields || {});
      if (!fields.length)
        add(item, "p", detail ? "Поля карточки не изменились." : "Предыдущая версия недоступна.");
      for (const [key, pair] of fields) {
        add(item, "strong", fieldNames[key] || key);
        pair.forEach((value, i) => {
          const line = add(item, "div");
          add(line, "b", i ? "Стало" : "Было");
          add(line, "span", value || "—");
        });
      }
    });
  }
  function openTask(id, i = 0) {
    active = id;
    let r = rows.find((t) => t.id === id) || {
      title: "",
      description: "",
      test: "",
      status: states[defaults[i]],
      priority: $("priority").value || priorities[0],
      area: $("area").value || areas[0],
      type: types[0],
      owner: "",
      history: [],
    };
    $("ticket").textContent = id || "Новая задача";
    for (let k of [
      "title",
      "description",
      "test",
      "status",
      "priority",
      "area",
      "type",
      "owner",
    ])
      field(k).value = r[k];
    showHistory(r);
    field("mark").value = r.mark || "";
    field("archived").value = r.archived || "";
    field("status").onchange();
    edit.querySelector("details").open = false;
    $("toast").hidden = true;
    modal.showModal();
    field("title").focus();
    original = JSON.stringify(Object.fromEntries(new FormData(edit)));
  }
  edit.onsubmit = (e) => {
    e.preventDefault();
    let a = structuredClone(rows),
      r = a.find((t) => t.id === active),
      v = Object.fromEntries(new FormData(edit));
    v.mark = v.mark || "";
    v.title = v.title.trim();
    v.owner = v.owner.trim();
    if (!v.title) return field("title").focus();
    if (!r) {
      let prefix = codes[areas.indexOf(v.area)];
      r = {
        workflow: 2,
        id:
          prefix +
          "-" +
          String(
            1 +
              Math.max(
                0,
                ...a
                  .filter((t) => t.id.startsWith(prefix + "-"))
                  .map((t) => +t.id.split("-")[1]),
              ),
          ).padStart(2, "0"),
        history: [],
      };
      a.unshift(r);
    }
    log(
      r,
      active && v.archived !== r.archived
        ? v.archived || "Возвращено из архива"
        : !active
          ? "Создана задача"
          : r.status !== v.status
            ? r.status + " → " + v.status
            : "Обновлена карточка",
    );
    Object.assign(r, v);
    if (archived !== !!v.archived) {
      archived = !!v.archived;
      listMode = archived || innerWidth < 720;
      setMarkOptions();
      clearFilters();
    }
    if (!active) clearFilters();
    commit(a);
    modal.close();
    reveal(board.querySelector('[data-id="' + r.id + '"]'));
    message(r.id + " · Отправка…");
  };
  board.onclick = (e) => {
    let el = e.target.closest(".ticket");
    if (el) openTask(el.dataset.id);
    if (e.target.closest(".plus"))
      openTask(null, +e.target.closest(".lane").dataset.lane);
  };
  board.onkeydown = (e) => {
    if (e.target.matches(".ticket") && ["Enter", " "].includes(e.key)) {
      e.preventDefault();
      e.target.click();
    }
  };
  function unmark() {
    board
      .querySelectorAll(".over,.before,.drag")
      .forEach((e) => e.classList.remove("over", "before", "drag"));
  }
  board.ondragstart = (e) => {
    let el = e.target.closest(".ticket");
    if (!el) return;
    drag = el.dataset.id;
    e.dataTransfer.setData("text/plain", drag);
    e.dataTransfer.effectAllowed = "move";
    el.classList.add("drag");
  };
  function target(e) {
    let l = e.target.closest(".lane");
    if (!l || !drag) return;
    if (sorting[l.dataset.lane] !== "manual") return [l, null];
    let next = [...l.querySelectorAll(".ticket")].find((t) => {
      let b = t.getBoundingClientRect();
      return t.dataset.id !== drag && e.clientY < b.top + b.height / 2;
    });
    return [l, next];
  }
  board.ondragover = (e) => {
    if (!drag) return;
    e.preventDefault();
    board
      .querySelectorAll(".over,.before")
      .forEach((t) => t.classList.remove("over", "before"));
    let b = board.getBoundingClientRect();
    if (e.clientX < b.left + 44) board.scrollLeft -= 25;
    if (e.clientX > b.right - 44) board.scrollLeft += 25;
    let [l, n] = target(e) || [];
    if (!l) return;
    l.classList.add("over");
    n?.classList.add("before");
    let s = l.querySelector(".stack"),
      rect = s.getBoundingClientRect();
    if (e.clientY < rect.top + 25) s.scrollTop -= 15;
    if (e.clientY > rect.bottom - 28) s.scrollTop += 15;
    // Long columns scroll with the page, so a dragged task moves the page too.
    let page = host.closest(".center-column"),
      edge = page.getBoundingClientRect(),
      step = e.clientY < edge.top + 40 ? -15 : e.clientY > edge.bottom - 40 ? 15 : 0;
    if (step && !root.querySelector("#kb.full")) page.scrollBy({ top: step, behavior: "instant" });
  };
  board.ondragend = () => {
    drag = null;
    unmark();
  };
  board.ondrop = (e) => {
    e.preventDefault();
    let [l, n] = target(e) || [];
    if (!l) return;
    let a = structuredClone(rows),
      r = a.splice(
        a.findIndex((t) => t.id === drag),
        1,
      )[0],
      i = +l.dataset.lane,
      old = r.status;
    if (i === column(old) && sorting[i] !== "manual") {
      drag = null;
      unmark();
      message("Для перестановки выберите «Ручной порядок»");
      return;
    }
    if (i !== column(old)) changeStatus(r, states[defaults[i]]);
    log(r, old === r.status ? "Изменён порядок" : old + " → " + r.status);
    a.splice(n ? a.findIndex((t) => t.id === n.dataset.id) : a.length, 0, r);
    drag = null;
    commit(a);
    message(r.id + " → " + lanes[i]);
  };
  $("undo").onclick = () => {
    if (undo.length) {
      rows = undo.pop();
      persist("undo");
      message("Отмена…");
    }
  };
  $("create").onclick = () => openTask(null);
  $("clear").onclick = () => {
    clearFilters();
    draw();
  };
  for (let k of ["area", "priority", "who", "search", "stage"])
    $(k).oninput = draw;
  $("expand").onclick = () => {
    $("expand").textContent = $("kb").classList.toggle("full")
      ? "⛶ Свернуть"
      : "⛶ Развернуть";
  };
  root.onkeydown = (e) => {
    if (
      e.key === "Escape" &&
      !root.querySelector("dialog[open]") &&
      $("kb").classList.contains("full")
    )
      $("expand").click();
  };
  root
    .querySelectorAll(".close")
    .forEach((b) => (b.onclick = () => b.closest("dialog").close()));
  $("backup").onclick = () => {
    pending = null;
    $("apply").disabled = true;
    $("review").textContent = "";
    $("restore").value = "";
    $("copyinfo").textContent =
      rows.length +
      " задач · " +
      mode.selectedOptions[0].textContent +
      ". Автоматически хранятся последние 30 версий на VPS. Копия включает все колонки, порядок, поля и историю. Фильтры не влияют на выгрузку. Файл не зашифрован.";
    $("copies").showModal();
  };
  $("export").onclick = () => {
    let a = document.createElement("a"),
      now = new Date().toISOString();
    a.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { schema: "asg-board/2", mode: mode.value, created: now, rows, changes },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    a.download =
      "asg-board-" +
      mode.value +
      "-" +
      now.slice(0, 19).replaceAll(":", "-") +
      ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };
  $("restore").onchange = async (e) => {
    pending = null;
    $("apply").disabled = true;
    try {
      let f = e.target.files[0];
      if (f.size > 10000000) throw Error();
      let v = JSON.parse(await f.text());
      if (
        !["asg-board/2"].includes(v.schema) ||
        !valid(v.rows) ||
        !v.rows.length ||
        v.mode !== mode.value ||
        !Number.isFinite(Date.parse(v.created))
      )
        throw Error();
      pending = v.rows;
      $("review").textContent =
        "Копия от " +
        new Date(v.created).toLocaleString("ru-RU") +
        " · " +
        pending.length +
        " задач вместо " +
        rows.length +
        ". Можно отменить до перезагрузки.";
      $("apply").disabled = false;
    } catch {
      $("review").textContent =
        "Проверьте формат и режим доски. Нужна копия текущего режима до 10 МБ.";
    }
  };
  $("apply").onclick = () => {
    if (pending && confirm("Заменить задачи общей доски из файла?")) {
      clearFilters();
      commit(pending, "restore");
      $("copies").close();
      message("Восстановление…");
    }
  };

  function showList(a) {
    let count = ["stage", "who", "area", "priority", "markFilter"].filter(
      (k) => $(k).value,
    ).length;
    $("toggleFilters").textContent =
      ($("kb").classList.contains("moreFilters") ? "Скрыть" : "Фильтры") +
      (count ? " · " + count : "");
    board.hidden = listMode;
    $("listview").hidden = !listMode;
    $("grid").setAttribute("aria-pressed", !listMode);
    $("table").setAttribute("aria-pressed", listMode);
    $("clear").disabled = ![
      "search",
      "stage",
      "who",
      "area",
      "priority",
      "markFilter",
    ].some((k) => $(k).value);
    if (!listMode) return;
    let items = [...a];
    if (sort === "Приоритет")
      items.sort(
        (a, b) =>
          (priorities.indexOf(a.priority) || 9) -
          (priorities.indexOf(b.priority) || 9),
      );
    if (sort === "Статус")
      items.sort((a, b) => column(a.status) - column(b.status));
    $("listview").innerHTML =
      '<div class="listhead"><span>Задача</span><span>Категория</span><span>Исполнитель</span><button data-sort="Приоритет">Приоритет ' +
      (sort === "Приоритет" ? "↑" : "↕") +
      '</button><button data-sort="Статус">Статус ' +
      (sort === "Статус" ? "↑" : "↕") +
      "</button></div>" +
      items
        .map(
          (r) =>
            '<div class="listrow"><button data-open="' +
            r.id +
            '"><b>' +
            r.id +
            "</b>" +
            esc(r.title) +
            (flag(r) ? '<small class="flag">' + flag(r) + "</small>" : "") +
            '</button><span class="badge" style="--a:' +
            tints[areas.indexOf(r.area)] +
            '">' +
            r.area +
            "</span><span>" +
            esc(r.owner || "Не назначен") +
            "</span><span>" +
            r.priority +
            "</span><select " +
            (archived ? "disabled" : "") +
            ' data-quick="' +
            r.id +
            '" aria-label="Статус ' +
            r.id +
            '" style="border-left:3px solid ' +
            colors[column(r.status)] +
            '">' +
            states
              .map(
                (s) =>
                  "<option " +
                  (s === r.status ? "selected" : "") +
                  ">" +
                  s +
                  "</option>",
              )
              .join("") +
            "</select></div>",
        )
        .join("") +
      (!a.length
        ? "<p>Нет совпадений. Измените поиск или сбросьте фильтры.</p>"
        : "");
  }
  $("listview").onchange = (e) => {
    let a = structuredClone(rows),
      r = a.find((t) => t.id === e.target.dataset.quick);
    if (!r) return;
    log(r, r.status + " → " + e.target.value);
    changeStatus(r, e.target.value);
    commit(a);
    message(r.id + " → " + r.status);
  };
  $("listview").onclick = (e) => {
    let b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.open) openTask(b.dataset.open);
    if (b.dataset.sort) {
      sort = sort === b.dataset.sort ? "" : b.dataset.sort;
      draw();
    }
  };
  $("grid").onclick = () => {
    listMode = false;
    draw();
  };
  $("table").onclick = () => {
    listMode = true;
    draw();
  };
  opts($("stage"), states, "Все статусы");
  function closeEdit() {
    if (
      JSON.stringify(Object.fromEntries(new FormData(edit))) === original ||
      confirm("Закрыть без сохранения изменений?")
    )
      modal.close();
  }
  modal.oncancel = (e) => {
    e.preventDefault();
    closeEdit();
  };
  modal.querySelectorAll(".close").forEach((b) => (b.onclick = closeEdit));
  root.addEventListener("keydown", (e) => {
    if (
      saving ||
      stopped ||
      screen !== "board" ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      root.querySelector("dialog[open]") ||
      /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
    )
      return;
    if (e.key === "/") {
      e.preventDefault();
      $("search").focus();
    }
    if (e.code === "KeyN") {
      e.preventDefault();
      openTask(null);
    }
  });
  $("toggleFilters").onclick = () => {
    let on = $("kb").classList.toggle("moreFilters");
    $("toggleFilters").setAttribute("aria-expanded", on);
    draw();
  };
  window.addEventListener(
    "resize",
    () => {
      $("jump").hidden = lanes.length <= 5 && innerWidth >= 1250;
    },
    { signal: controller.signal },
  );
  const box = root.getElementById("confirmBox");

  const scopeMap = {
    WEB: "Главная, навигация, новости, правила на сайте, FAQ, переводы, cookies, темы и адаптивность.",
    ACC: "Вход через Steam, доступ к аккаунту, профиль и настройки пилота.",
    CLUB: "Членство, заявки, составы, гонки команд и клубные страницы.",
    SUP: "Обращения, донаты, подписка, привилегии и условия доступа к аналитике.",
    SRV: "Публичные серверы ACC, карусель, сессии, допуск и виджет Live Server.",
    HOUR: "Расписание, запись, экипажи, запуск и настройки часовых гонок.",
    CUP: "Серии, этапы, спецсобытия, заявки и зачёты чемпионатов.",
    CAR: "Каталог машин, карточки трасс, BoP, модели и генератор ливрей.",
    RACE: "Архив, календарь, протоколы, лучшие круги, поиск, оверлеи и фан-статистика.",
    ELO: "ELO, SR, RC, графики, ранги, достижения и рейтинговые таблицы.",
    TEL: "Сбор, хранение и разбор телеметрии, повторы и сравнение кругов.",
    RULE: "Регламент, репорты, санкции, апелляции, гоночные номера и автосудейство.",
    COM: "Discord, Telegram, чат, боты, уведомления, опросы и интеграции сообщества.",
    GUI: "Модераторские инструменты, доска задач, Portal Operations, Control Center и GUI.",
    DATA: "Импорт результатов, API, базы, кэш, зеркала и публикация данных.",
    OPS: "VPS, Main и Second, сеть, мониторинг, обновления, логи и резервирование.",
  };
  const guide = document.createElement("button");
  guide.id = "categoryHelp";
  guide.textContent = "Категории";
  guide.title = "Справочник категорий и количество задач";
  $("backup").before(guide);
  guide.onclick = () => {
    box.classList.add("catalog");
    box.innerHTML =
      '<div class="kt"><strong>Категории задач</strong><button id="back" aria-label="Закрыть">✕</button></div><p>Выбирайте по тому, что меняется для пилота или администратора. Числа показывают задачи на доске без архива. Нажмите категорию, чтобы отфильтровать задачи.</p><div class="families">' +
      Object.entries(groups)
        .map(
          ([label, set]) =>
            "<section><h3>" +
            label +
            "</h3>" +
            Object.entries(set)
              .map(
                ([code, name]) =>
                  '<button data-cat="' +
                  code +
                  '"><b>' +
                  name +
                  " · " +
                  rows.filter((r) => !r.archived && r.area === name).length +
                  "</b><small>" +
                  scopeMap[code] +
                  "</small></button>",
              )
              .join("") +
            "</section>",
        )
        .join("") +
      "</div>";
    box.showModal();
    $("back").onclick = () => box.close();
    box.querySelectorAll("[data-cat]").forEach(
      (el) =>
        (el.onclick = () => {
          box.close();
          archived = false;
          setMarkOptions();
          clearFilters();
          $("area").value = catalog[el.dataset.cat];
          draw();
          $("area").onchange();
          if (innerWidth < 760) {
            $("kb").classList.add("moreFilters");
            $("toggleFilters").setAttribute("aria-expanded", "true");
            draw();
          }
        }),
    );
  };
  box.addEventListener("close", () => box.classList.remove("catalog"));
  const screen = "board",
    api = "https://auth.asgracing.ru/v1/",
    issue = $("syncIssue");
  let original = "",
    listMode = innerWidth < 720,
    sort = "",
    changes = {},
    version = 0,
    saving = false,
    reading = false,
    csrf = "",
    stopped = false;
  const alive = () => host.isConnected && !controller.signal.aborted;
  function info() {
    host.dispatchEvent(new Event("boardchange"));
    $("saveinfo").textContent = "Сохранено на VPS · версия " + version;
  }
  async function request(path, init = {}) {
    const response = await fetch(api + path, {
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
      ...init,
    });
    if (!response.ok) throw Error(String(response.status));
    return response.json();
  }
  function problem(e, withDraft) {
    stopped = true;
    $("kb").inert = true;
    $("toast").hidden = true;
    const denied = ["401", "403"].includes(e.message);
    if (denied) {
      rows = [];
      undo = [];
      draw();
      root.querySelectorAll("dialog[open]").forEach((d) => d.close());
    }
    issue.hidden = false;
    issue.textContent = denied
      ? "Нет доступа. Проверьте вход и права модератора."
      : e.message === "409"
        ? "Доску уже изменил другой модератор. Ваша правка не записана."
        : "Связь с доской прервана. Проверьте последнюю версию перед повторной правкой.";
    if (withDraft && !denied) {
      const copy = document.createElement("button");
      copy.textContent = "Скачать черновик";
      copy.onclick = () => $("export").onclick();
      issue.append(copy);
    }
    const retry = document.createElement("button");
    retry.textContent = "Загрузить с сервера";
    retry.onclick = () => {
      if (
        withDraft &&
        !denied &&
        !confirm("Отбросить местные изменения и перечитать доску?")
      )
        return;
      stopped = false;
      load();
    };
    issue.append(retry);
  }
  function busy() {
    return saving || stopped || !!drag || !!root.querySelector("dialog[open]");
  }
  async function load() {
    if (reading || busy() || !alive()) return;
    reading = true;
    const before = version;
    try {
      const me = await request("me");
      if (!me.permissions?.moderation_issue || !me.csrf_token)
        throw Error("403");
      csrf = me.csrf_token;
      const data = await request("moderation/tasks");
      if (!alive() || busy() || before !== version) return;
      if (!valid(data.rows) || !Number.isInteger(data.version)) throw Error();
      if (version !== data.version || !issue.hidden) {
        changes = data.changes || {};
        rows = data.rows;
        version = data.version;
        undo = [];
        draw();
      }
      issue.hidden = true;
      $("kb").inert = false;
      info();
    } catch (e) {
      if (alive() && !saving && version === before) {
        if (!version || ["401", "403"].includes(e.message) || !issue.hidden)
          problem(e, version > 0);
        else
          $("saveinfo").textContent =
            "Нет связи · повторная проверка через 30 с";
      }
    } finally {
      reading = false;
    }
  }
  async function persist(action) {
    saving = true;
    draw();
    $("kb").inert = true;
    $("saveinfo").textContent = "Сохраняем…";
    try {
      const data = JSON.stringify({ version, rows, action });
      const body = window.CompressionStream
        ? await new Response(
            new Blob([data])
              .stream()
              .pipeThrough(new CompressionStream("gzip")),
          ).blob()
        : data;
      const result = await request("moderation/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-CSRF-Token": csrf,
        },
        body,
      });
      if (result.version !== version + 1) throw Error();
      // Keep the server's author attribution in the open board and exports.
      if (valid(result.rows)) rows = result.rows;
      changes = result.changes || {};
      version = result.version;
      $("kb").inert = false;
      info();
      message("Сохранено на VPS");
    } catch (e) {
      if (alive()) problem(e, true);
    } finally {
      saving = false;
    }
  }
  setup();
  $("kb").inert = true;
  $("saveinfo").textContent = "Загрузка с VPS…";
  load();
  const interval = setInterval(() => {
    if (!document.hidden && !host.hidden) load();
  }, 30000);
  window.addEventListener(
    "focus",
    () => {
      if (!host.hidden) load();
    },
    { signal: controller.signal },
  );
  window.addEventListener(
    "beforeunload",
    (e) => {
      if (saving || (stopped && version) || modal.open) {
        e.preventDefault();
        e.returnValue = "";
      }
    },
    { signal: controller.signal },
  );
  return {
    load,
    dispose() {
      clearInterval(interval);
      controller.abort();
      root.replaceChildren();
    },
    history() {
      return rows.flatMap((r) => r.history.map((h) => r.id + " · " + h));
    },
  };
}
