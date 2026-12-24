// Hourly page: the side columns stay invisible until both widgets are filled, at most 8.5 seconds, so they do not jump.
(() => {
  const page = document.documentElement;
  page.dataset.dockWait = "1";
  const started = performance.now();
  const timer = setInterval(() => {
    const ready = document.querySelector("#v2-servers-dock-content #v2-servers > *")
      && document.querySelector("#v2-support-dock-content #v2-donations > *");
    if (!ready && performance.now() - started <= 8500) return;
    clearInterval(timer);
    delete page.dataset.dockWait;
  }, 100);
})();
