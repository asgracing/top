// The indicator only exists once the game and its stylesheet have loaded.
export function createProgress(host, lights, redsToStart) {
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

  let faded = [];
  let timer;

  function hideLights() {
    progress.remove();
    progress.classList.remove("is-missed");
    for (const glow of faded) glow.remove();
    faded = [];
  }

  function clear() {
    window.clearTimeout(timer);
    window.clearTimeout(hintTimer);
    hideLights();
    hint.remove();
  }

  function show(count) {
    for (const [index, lamp] of [...progress.children].entries()) {
      lamp.classList.toggle("is-lit", index < count);
    }
    if (count === redsToStart) misses = 0;
    if (progress.isConnected && !progress.classList.contains("is-missed")) return;
    clear();
    const anchor = host === document.body ? lights : host;
    const top = anchor.getBoundingClientRect().bottom + 6;
    progress.style.top = top + "px";
    hint.style.top = top + 42 + "px";
    document.body.append(progress);
  }

  // Keep the old glows just long enough for two flashes. The next streak can start immediately.
  function miss(glows) {
    faded = glows;
    progress.classList.add("is-missed");
    for (const glow of faded) glow.classList.replace("asg-new-year-bulb-held", "asg-trail-miss");
    timer = window.setTimeout(hideLights, 720);
    if (++misses === 3) {
      misses = 0;
      document.body.append(hint);
      hintTimer = window.setTimeout(() => hint.remove(), 2800);
    }
  }

  return { show, miss, clear };
}
