import { createProgress } from "./garland-progress.js";
import { startBoard } from "./garland-board.js";
// The hidden game of the garland: five start lights go on one by one, go out at a random moment,
// and the visitor presses a mouse button or Space as fast as possible.
const lightInterval = 800;
const firstLightDelay = 900;
const shortestWait = 1000;
const longestWait = 3000;
const stalledAfter = 5000;
// Match the leaderboard threshold in milliseconds.
const minimumReaction = 50;
const poleTime = 200;
const goodTime = 300;
// A second press right after the reaction must not press the buttons of the result.
const resultGuard = 500;
const recordKey = "asg-garland-start-record";

const texts = {
  ru: {
    title: "Стартовый светофор",
    hint: "Жди, пока огни погаснут, и сразу жми кнопку мыши или пробел",
    again: "Ещё раз", close: "Закрыть", seconds: "с",
    record: "Твой рекорд", newRecord: "Новый рекорд",
    jump: ["Фальстарт!", "Проезд через пит-лейн"],
    slow: ["Тебя обогнал сейфти-кар", "До хорошего старта: быстрее 0,300 с"],
    good: ["Хороший старт", "До поула: быстрее 0,200 с"],
    pole: ["Поул твой!", "Гирлянда играет в твою честь"],
    stalled: ["Заглох на старте", "Огни погасли, а ты ещё стоишь"]
  },
  en: {
    title: "Start lights",
    hint: "Wait for the lights to go out, then hit a mouse button or Space",
    again: "Try again", close: "Close", seconds: "s",
    record: "Your best", newRecord: "New best",
    jump: ["Jump start!", "Drive-through penalty"],
    slow: ["The safety car overtook you", "Good start: under 0.300 s"],
    good: ["Good start", "Pole: under 0.200 s"],
    pole: ["Pole is yours!", "The garland plays for you"],
    stalled: ["Stalled on the grid", "The lights went out, you are still here"]
  }
};

// The first phrase of "Jingle Bells": the note and its length in beats. The bulbs have all of these notes.
const melodyBeat = 210;
const melody = [[83, 1], [83, 1], [83, 2], [83, 1], [83, 1], [83, 2], [83, 1], [86, 1], [79, 1.5], [81, .5], [83, 3]];

function loadStyles(signal) {
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = "/src/features/site-appearance/garland-start.css";
  signal.addEventListener("abort", () => stylesheet.remove(), { once: true });
  return new Promise((resolve, reject) => {
    stylesheet.onload = resolve;
    stylesheet.onerror = () => {
      stylesheet.remove();
      reject(new Error("Start lights stylesheet unavailable"));
    };
    document.head.append(stylesheet);
  });
}

function readRecord() {
  try {
    const value = Number(localStorage.getItem(recordKey));
    return value >= minimumReaction ? value : undefined;
  } catch {
    return undefined;
  }
}

function saveRecord(value) {
  try {
    localStorage.setItem(recordKey, String(value));
  } catch {
    // Private mode: the record lives until the result is closed.
  }
}

export async function createStartGame({ host, lights, visibleBulbs, lightBulb, chime, snow, signal, redsToStart }) {
  await loadStyles(signal);
  const text = texts[document.documentElement.lang.startsWith("en") ? "en" : "ru"];
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  const dialog = document.createElement("dialog");
  dialog.className = "asg-start-lights";
  dialog.setAttribute("aria-label", text.title);
  dialog.tabIndex = -1;
  dialog.innerHTML = `
    <div class="asg-start-gantry">
      <div class="asg-start-row" aria-hidden="true">${"<i></i>".repeat(5)}</div>
      <p class="asg-start-hint"></p>
      <div class="asg-start-result" aria-live="polite" hidden>
        <strong class="asg-start-time"></strong>
        <b class="asg-start-verdict"></b>
        <span class="asg-start-note"></span>
        <span class="asg-start-record"></span>
        <div class="asg-start-buttons">
          <button type="button" class="asg-start-again"></button>
          <button type="button" class="asg-start-close"></button>
        </div>
      </div>
    </div>`;
  const find = name => dialog.querySelector(`.asg-start-${name}`);
  const lamps = [...find("row").children];
  find("hint").textContent = text.hint;
  find("again").textContent = text.again;
  find("close").textContent = text.close;

  let state = "closed";
  let timers = [];
  let bulbs = [];
  let glows = [];
  let goTime = 0;
  let resultTime = 0;

  const later = (action, delay) => timers.push(window.setTimeout(action, delay));
  const formatTime = value => `${(value / 1000).toFixed(3).replace(".", text === texts.ru ? "," : ".")} ${text.seconds}`;

  const board = startBoard(dialog, formatTime, text === texts.ru, calm);

  function reset() {
    for (const timer of timers) window.clearTimeout(timer);
    for (const glow of glows) glow.remove();
    timers = [];
    glows = [];
    for (const lamp of lamps) lamp.classList.remove("is-lit");
    delete dialog.dataset.ending;
    snow.storm(0);
  }

  /** A short flash of garland bulbs. */
  function flash(chosen, color, duration) {
    if (calm.matches) return;
    for (const { bulb } of chosen) {
      const glow = lightBulb(bulb, color);
      glows.push(glow);
      glow.animate({ opacity: [0, 1, 0], offset: [0, .2, 1] }, { duration, fill: "forwards" })
        .finished.then(() => glow.remove(), () => {});
    }
  }

  const celebrations = {
    jump() {
      for (let turn = 0; turn < 4; turn++) {
        later(() => {
          flash(visibleBulbs(), "amber", 380);
          if (turn < 2) void chime(turn ? 62 : 67, 2);
        }, turn * 420);
      }
    },
    slow() {
      // Two amber bulbs crawl along the garland like the lights of a safety car.
      const all = visibleBulbs();
      all.forEach((item, index) => later(() => flash([item], "amber", 420), index * 70));
      void chime(74, 1.6);
      later(() => void chime(71, 1.6), 260);
    },
    good() {
      visibleBulbs().forEach((item, index) => later(() => flash([item], "green", 620), index * 22));
      [79, 81, 83, 86, 88, 91].forEach((note, index) => later(() => void chime(note, 1.6), index * 110));
    },
    pole() {
      snow.storm(9000);
      let time = 250;
      for (const [note, beats] of melody) {
        const length = beats * melodyBeat;
        later(() => {
          void chime(note, 2);
          const same = visibleBulbs().filter(item => item.note === note);
          for (const color of ["red", "green", "amber", "ivory"]) {
            flash(same.filter(item => item.color === color), color, Math.max(320, length));
          }
        }, time);
        time += length;
      }
      later(() => visibleBulbs().forEach((item, index) => later(() => flash([item], item.color, 900), index * 14)), time);
    },
    stalled() {
      void chime(62, 2);
    }
  };

  function finish(ending, reaction) {
    reset();
    state = "result";
    board.finish(reaction);
    resultTime = performance.now();
    snow.freeze(false);
    host.classList.remove("asg-start-dark");
    dialog.dataset.ending = ending;

    const best = readRecord();
    const isRecord = reaction !== undefined && (best === undefined || reaction < best);
    if (isRecord) saveRecord(reaction);
    const [verdict, note] = text[ending];
    find("time").textContent = reaction === undefined ? "" : formatTime(reaction);
    find("time").hidden = reaction === undefined;
    find("verdict").textContent = verdict;
    find("note").textContent = note;
    find("record").textContent = isRecord ? text.newRecord : best === undefined ? "" : `${text.record}: ${formatTime(best)}`;
    find("record").hidden = !find("record").textContent;
    find("record").classList.toggle("is-new", isRecord);
    find("hint").hidden = true;
    find("result").hidden = false;
    later(() => find("again").focus({ focusVisible: false }), resultGuard);
    celebrations[ending]();
  }

  function lightsOut() {
    window.requestAnimationFrame(() => {
      if (state !== "waiting") return;
      state = "go";
      goTime = performance.now();
      for (const lamp of lamps) lamp.classList.remove("is-lit");
      for (const glow of glows) glow.remove();
      // The dark lights are on the screen from the next frame on.
      window.requestAnimationFrame(time => { goTime = time; });
      later(() => finish("stalled"), stalledAfter);
    });
  }

  async function run() {
    reset();
    state = "ready";
    find("hint").hidden = false;
    find("result").hidden = true;
    // The button that had the focus is hidden now, but Space must still reach the game.
    dialog.focus();
    snow.freeze(true);
    host.classList.add("asg-start-dark");
    const delay = await board.begin();
    if (state !== "ready" || !dialog.open) return;
    lamps.forEach((lamp, index) => later(() => {
      state = "waiting";
      lamp.classList.add("is-lit");
      glows.push(lightBulb(bulbs[index], "red"));
      void chime(67, 2);
    }, firstLightDelay + index * lightInterval));
    const wait = shortestWait + Math.random() * (longestWait - shortestWait);
    later(lightsOut, delay ?? firstLightDelay + (lamps.length - 1) * lightInterval + wait);
  }

  function press(time) {
    if (state === "waiting") {
      finish("jump");
    } else if (state === "go") {
      const reaction = Math.round(time - goTime);
      if (reaction < minimumReaction) finish("jump");
      else finish(reaction < poleTime ? "pole" : reaction < goodTime ? "good" : "slow", reaction);
    }
  }

  const guarded = () => performance.now() - resultTime < resultGuard;

  dialog.addEventListener("pointerdown", event => {
    if (state !== "result" && event.isPrimary) press(event.timeStamp);
  });
  dialog.addEventListener("click", event => {
    if (state !== "result" || guarded()) return;
    if (event.target === find("again")) run();
    else if (event.target === find("close") || event.target === dialog) dialog.close();
  });
  dialog.addEventListener("keydown", event => {
    if (event.key === "Escape") return;
    if (state === "result" && !guarded() && !event.repeat) return;
    event.preventDefault();
    if (event.code === "Space" && !event.repeat && state !== "result") press(event.timeStamp);
  });
  // The page under the game stays where it was.
  dialog.addEventListener("wheel", event => {
    if (!event.target.closest(".asg-grid-times")) event.preventDefault();
  }, { passive: false });
  dialog.addEventListener("contextmenu", event => event.preventDefault());
  dialog.addEventListener("close", () => {
    reset();
    state = "closed";
    board.close();
    snow.freeze(false);
    host.classList.remove("asg-start-dark");
    dialog.remove();
  });
  const stop = () => {
    if (dialog.open) dialog.close();
  };
  window.addEventListener("resize", stop, { signal });
  document.addEventListener("visibilitychange", stop, { signal });
  signal.addEventListener("abort", stop, { once: true });

  return {
    progress: createProgress(host, lights, redsToStart),
    /** chosen: the five red bulbs the visitor found. */
    open(chosen) {
      if (state !== "closed") return;
      bulbs = chosen;
      dialog.style.setProperty("--start-top", `${Math.max(0, host.getBoundingClientRect().bottom)}px`);
      document.body.append(dialog);
      dialog.showModal();
      run();
    }
  };
}
