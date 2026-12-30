const imageWidth = 1500;
const imageHeight = 107;
const colors = { ivory: "#fff0c7", amber: "#ffbf75", red: "#ff806b", green: "#daf5b6" };

// Bulb bounds and notes in the original garland artwork.
const lamps = [
  [29, 33, 80, 84, "ivory", 79], [108, 48, 170, 104, "amber", 83],
  [210, 48, 275, 107, "red", 86], [309, 38, 370, 90, "ivory", 88],
  [391, 23, 452, 79, "green", 86], [479, 47, 543, 99, "amber", 83],
  [579, 53, 638, 107, "ivory", 81], [667, 42, 729, 94, "red", 79],
  [758, 31, 821, 84, "amber", 81], [846, 48, 908, 103, "ivory", 83],
  [942, 53, 1004, 107, "green", 86], [1031, 37, 1091, 92, "amber", 88],
  [1128, 38, 1191, 91, "ivory", 91], [1214, 48, 1278, 107, "red", 88],
  [1320, 47, 1385, 107, "green", 86], [1410, 33, 1481, 92, "ivory", 79]
].map(([left, top, right, bottom, color, note]) => ({ left, top, right, bottom, color, note }));

// This many red bulbs in a row, no other colour touched, open the start lights.
const redsToStart = 5;
const trailLifetime = 12_000;
const missDuration = 720;

const bellPartials = [
  [1, .022, .014, .63],
  [2.01, .011, .008, .42],
  [2.74, .007, .004, .23],
  [4.08, .004, .003, .11]
];

function createChime(signal) {
  let audio;
  let suspendTimer;
  let suspending;
  let requested = 0;
  let nextNote = 0;
  signal.addEventListener("abort", () => {
    window.clearTimeout(suspendTimer);
    void audio?.close().catch(() => {});
  }, { once: true });

  return async (note, loudness = 1, miss = false) => {
    const ticket = ++requested;
    if (note === undefined || typeof AudioContext !== "function" ||
        navigator.userActivation?.hasBeenActive === false) return;
    try {
      audio ??= new AudioContext();
      if (suspending) await suspending;
      if (ticket !== requested || signal.aborted) return;
      if (audio.state !== "running") await audio.resume();
    } catch {
      return;
    }
    if (signal.aborted || audio.state !== "running") return;
    window.clearTimeout(suspendTimer);
    // Release the audio output once the longest partial has finished.
    suspendTimer = window.setTimeout(() => {
      suspending = audio.suspend().catch(() => {}).finally(() => { suspending = undefined; });
    }, 800);
    if (ticket !== requested || document.hidden) return;
    const start = audio.currentTime + .002;
    if (!miss && start < nextNote) return;
    nextNote = start + .032;
    const frequency = 440 * 2 ** ((note - 69) / 12);
    // A short falling tone replaces the usual bell on a broken streak.
    const partials = miss ? [[1, .045, .008, .19]] : bellPartials;
    for (const [ratio, volume, attack, duration] of partials) {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.frequency.setValueAtTime(frequency * ratio, start);
      if (miss) oscillator.frequency.exponentialRampToValueAtTime(frequency / 2, start + duration);
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(volume * loudness, start + attack);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
      oscillator.connect(envelope).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + .01);
    }
  };
}

export function mountGarland(host, snow) {
  const lights = document.createElement("div");
  lights.className = "asg-new-year-lights";
  lights.setAttribute("aria-hidden", "true");
  for (let index = 0; index < 4; index++) {
    const wire = document.createElement("span");
    wire.className = "asg-new-year-wire";
    lights.append(wire);
  }
  const glow = createGlow();
  glow.hidden = true;
  lights.append(glow);
  host.prepend(lights);

  const controller = new AbortController();
  const { signal } = controller;
  const chime = createChime(signal);
  let hovered = -1;
  let trail = [];
  let trailGlows = [];
  let trailTimer;
  let gameRequest;
  let misses = 0;
  let hintTimer;
  const progress = document.createElement("div");
  progress.className = "asg-trail";
  progress.setAttribute("aria-hidden", "true");
  for (let i = 0; i < redsToStart; i++) progress.append(document.createElement("i"));
  const hint = document.createElement("div");
  hint.className = "asg-trail-hint";
  hint.setAttribute("role", "status");
  hint.textContent = document.documentElement.lang.startsWith("en")
    ? "🎅 Red bulbs only! Avoid the other colours."
    : "🎅 Только красные! Остальные не трогай…";

  function createGlow() {
    const element = document.createElement("span");
    element.className = "asg-new-year-bulb-glow";
    element.style.position = "absolute";
    element.style.background = "radial-gradient(ellipse, var(--bulb-color) 10%, transparent 70%)";
    return element;
  }

  /** Puts a glow over a bulb; bulbs are counted from the left through all the wires. */
  function placeGlow(element, bulb, color) {
    const { left, top, right, bottom } = lamps[bulb % lamps.length];
    const wire = lights.firstElementChild.getBoundingClientRect();
    const scaleX = wire.width / imageWidth;
    const scaleY = wire.height / imageHeight;
    element.style.left = `${Math.floor(bulb / lamps.length) * wire.width + left * scaleX}px`;
    element.style.top = `${top * scaleY}px`;
    element.style.width = `${(right - left) * scaleX}px`;
    element.style.height = `${(bottom - top) * scaleY}px`;
    element.style.setProperty("--bulb-color", colors[color]);
  }

  /** The bulbs on the screen: narrow screens show fewer wires. */
  function visibleBulbs() {
    const wires = [...lights.querySelectorAll(".asg-new-year-wire")].filter(wire => wire.offsetWidth).length;
    return Array.from({ length: wires * lamps.length }, (_, bulb) => ({ bulb, ...lamps[bulb % lamps.length] }));
  }

  function lightBulb(bulb, color) {
    const element = createGlow();
    element.classList.add("asg-new-year-bulb-held");
    placeGlow(element, bulb, color);
    lights.append(element);
    return element;
  }

  function hideHint() {
    window.clearTimeout(hintTimer);
    hint.remove();
  }

  function clearTrail() {
    window.clearTimeout(trailTimer);
    progress.remove();
    progress.classList.remove("is-missed");
    for (const element of trailGlows) element.remove();
    trail = [];
    trailGlows = [];
  }

  function loadGame() {
    gameRequest ??= import("./garland-start.js").then(({ createStartGame }) =>
      createStartGame({ host, lights, visibleBulbs, lightBulb, chime, snow, signal }))
      .catch(error => {
        gameRequest = undefined;
        throw error;
      });
    return gameRequest;
  }

  async function openGame(bulbs) {
    try {
      const game = await loadGame();
      if (!signal.aborted) game.open(bulbs);
    } catch {
      // Without its files the garland simply stays a garland.
    }
  }

  function showProgress() {
    for (const [index, lamp] of [...progress.children].entries()) {
      lamp.classList.toggle("is-lit", index < trail.length);
    }
    if (progress.isConnected) return;
    hideHint();
    const anchor = host === document.body ? lights : host;
    const top = anchor.getBoundingClientRect().bottom + 6;
    progress.style.top = top + "px";
    hint.style.top = top + 42 + "px";
    document.body.append(progress);
  }

  // Only a visible streak counts as an attempt. Passing over the wire stays a secret.
  function miss() {
    window.clearTimeout(trailTimer);
    trail = [];
    progress.classList.add("is-missed");
    for (const glow of trailGlows) glow.classList.replace("asg-new-year-bulb-held", "asg-trail-miss");
    trailTimer = window.setTimeout(clearTrail, missDuration);
    if (++misses === 3) {
      misses = 0;
      document.body.append(hint);
      hintTimer = window.setTimeout(() => hint.remove(), 2800);
    }
  }

  /** Keep the first red secret. Only distinct bulbs advance the start lights. */
  function followRed(bulb) {
    if (trail.includes(bulb)) return;
    if (progress.classList.contains("is-missed")) clearTrail();
    trail.push(bulb);
    window.clearTimeout(trailTimer);
    trailTimer = window.setTimeout(clearTrail, trailLifetime);
    if (trail.length < 2) return;
    void loadGame().catch(() => {});
    for (const lit of trail.slice(trailGlows.length)) trailGlows.push(lightBulb(lit, "red"));
    showProgress();
    if (trail.length < redsToStart) return;
    misses = 0;
    leave();
    window.clearTimeout(trailTimer);
    // Let the fifth lamp register before handing over to the game.
    trailTimer = window.setTimeout(() => {
      const bulbs = trail;
      clearTrail();
      void openGame(bulbs);
    }, 240);
  }

  function leave() {
    if (hovered === -1) return;
    hovered = -1;
    glow.hidden = true;
    void chime();
  }

  function hover(event) {
    if (trail.length === redsToStart) return;
    if (event.pointerType !== "mouse" || event.buttons || document.hidden) {
      leave();
      return;
    }
    const bounds = lights.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    if (x < 0 || x >= bounds.width || y < 0 || y >= bounds.height) {
      leave();
      return;
    }
    const wireWidth = lights.firstElementChild.getBoundingClientRect().width;
    if (!wireWidth) return;
    const segment = Math.floor(x / wireWidth);
    const scaleX = wireWidth / imageWidth;
    const scaleY = bounds.height / imageHeight;
    const artX = (x - segment * wireWidth) / scaleX;
    const artY = y / scaleY;
    // Leave room around decorative bulbs without making the red targets harder to reach.
    const index = lamps.findIndex(({ left, top, right, bottom, color }) => {
      const inset = color === "red" ? 0 : 7;
      return artX >= left + inset && artX < right - inset && artY >= top + inset && artY < bottom - inset;
    });
    if (index === -1) {
      leave();
      return;
    }
    const bulb = segment * lamps.length + index;
    if (bulb === hovered) return;
    hovered = bulb;
    const { color, note } = lamps[index];
    placeGlow(glow, bulb, color);
    glow.hidden = false;
    if (color !== "red" && trail.length >= 2) {
      void chime(62, 1, true);
      miss();
      return;
    }
    void chime(note);
    if (color === "red") followRed(bulb);
    else if (trail.length) clearTrail();
  }

  host.addEventListener("pointermove", hover, { passive: true, signal });
  host.addEventListener("pointerleave", leave, { signal });
  function reset() {
    leave();
    clearTrail();
    hideHint();
  }
  window.addEventListener("resize", reset, { signal });
  document.addEventListener("visibilitychange", reset, { signal });
  return () => {
    reset();
    controller.abort();
    lights.remove();
  };
}
