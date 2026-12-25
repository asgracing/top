import { mountGarland } from "./new-year-garland.js";

function decoration(className) {
  const element = document.createElement("div");
  element.className = className;
  element.setAttribute("aria-hidden", "true");
  return element;
}

export function mountNewYear(stylesheetUrl) {
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = stylesheetUrl;
  const root = document.documentElement;
  let removeSnow;
  // The start game stops the snow and makes a snowfall; until the snow is loaded there is nothing to control.
  const snow = {
    freeze: value => removeSnow?.freeze(value),
    storm: duration => removeSnow?.storm(duration)
  };
  let frost;
  let removeGarland;
  let disposed = false;

  const ready = new Promise((resolve, reject) => {
    stylesheet.onload = () => {
      if (!disposed) {
        const header = document.querySelector("#v2-site-shell > header, header:not([hidden]), .top-nav");
        const footer = document.querySelector("#v2-site-shell > footer, footer:not([hidden])");
        removeGarland = mountGarland(header || document.body, snow);
        frost = decoration("asg-new-year-frost");
        (footer || document.body).append(frost);
        root.setAttribute("data-asg-new-year", "");
        import("./new-year-snow.js").then(({ mountSnow }) => {
          if (!disposed) removeSnow = mountSnow(stylesheet.href);
        }).catch(() => {});
      }
      resolve();
    };
    stylesheet.onerror = () => {
      stylesheet.remove();
      reject(new Error("New Year stylesheet unavailable"));
    };
  });
  document.head.append(stylesheet);

  return {
    ready,
    destroy() {
      disposed = true;
      removeSnow?.();
      frost?.remove();
      removeGarland?.();
      root.removeAttribute("data-asg-new-year");
      stylesheet.remove();
    }
  };
}
