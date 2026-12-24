// Photos of the tracks behind the page: one at a time, the next one every 28 seconds.
import {resolveTrackBackgroundFile, selectRandomTrackBackgroundFile} from '../src/features/server-status/track-background.js';
import {createSceneFiles} from '../src/shared/scene-files.js';

const scenes = createSceneFiles(resolveTrackBackgroundFile, window);
const still = matchMedia('(prefers-reduced-motion: reduce)');
let shown = 0, last = '', started = false;

async function next() {
  const layers = [...document.querySelectorAll('.track-layer')];
  // On a slow connection, or when a visitor asked for less motion, the first photo stays.
  if (!layers.length || document.hidden || shown > 0 && (still.matches || scenes.limited())) return;
  const file = selectRandomTrackBackgroundFile(Math.random, last), address = scenes.background(file, shown);
  const picture = new Image();
  picture.fetchPriority = 'low';
  picture.src = address;
  try { await picture.decode(); } catch { return; }
  if (shown === 0) document.documentElement.style.setProperty('--asg-backdrop', `url("${address}")`);
  const layer = layers[shown % 2];
  layer.style.backgroundImage = `url('${address}')`;
  for (const other of layers) other.classList.toggle('is-active', other === layer);
  last = file;
  shown++;
}

export function startBackground() {
  if (started) return;
  started = true;
  const start = () => {
    void next();
    if (!scenes.limited()) setInterval(next, 28000);
  };
  if (window.requestIdleCallback) requestIdleCallback(start, {timeout: 2000});
  else setTimeout(start, 0);
}
