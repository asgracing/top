// Files with pictures of the tracks: every track by time of day and weather, in several sizes.
export const dayTimes = ['morning', 'afternoon', 'evening', 'night'];
export const skies = ['dry', 'overcast', 'light-rain', 'heavy-rain'];
const root = '/assets/track-scenes/v1';

/** resolveFile: a name of a track → its file. browser: window, or a part of it in tests. */
export function createSceneFiles(resolveFile, browser) {
  const connection = () => browser.navigator?.connection;
  /** The visitor saves traffic or the connection is slow. */
  const limited = () => connection()?.saveData || /^(slow-)?2g$/.test(connection()?.effectiveType);
  const small = () => limited() || browser.innerWidth <= 700;
  const url = (name, size) => `${root}/${size}/${name}.webp`;

  function trackCode(value) {
    const file = resolveFile(String(value || '').replace(/\.(jpg|webp)$/i, ''));
    if (typeof file !== 'string') return null;
    return file === 'monzaTG.jpg' ? 'monza' : file.replace(/\.jpg$/i, '');
  }

  // Four pictures per page at most, so a long visit does not go on loading new ones.
  const rotation = [];
  /** A picture behind the page: the track is given, time and weather are random. index: its number. */
  function background(file, index, random = Math.random) {
    const slot = index % 4;
    if (rotation[slot]) return rotation[slot];
    const track = trackCode(file);
    if (!track) return null;
    const time = dayTimes[Math.floor(random() * dayTimes.length)], weather = skies[Math.floor(random() * skies.length)];
    return rotation[slot] = url([track, time, weather].join('-'), small() ? 640 : browser.innerWidth > 1500 ? 1536 : 1080);
  }
  return {limited, small, url, trackCode, background};
}
