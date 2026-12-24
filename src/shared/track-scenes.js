// Track pictures by track, time of day and weather. Chosen here, drawn by the pages.
import {weatherScene} from '../features/weather/forecast.js';
import {resolveTrackBackgroundFile} from '../features/server-status/track-background.js';

export function createTrackScenes(resolveFile, forecast, browser) {
  const times = ['morning', 'afternoon', 'evening', 'night']
  const skies = ['dry', 'overcast', 'light-rain', 'heavy-rain']
  const root = '/assets/track-scenes/v1'
  const limited = () => browser.navigator?.connection?.saveData ||
    /^(slow-)?2g$/.test(browser.navigator?.connection?.effectiveType)
  const small = () => limited() || browser.innerWidth <= 700

  function trackCode(value) {
    const file = resolveFile(String(value || '').replace(/\.(jpg|webp)$/i, ''))
    if (typeof file !== 'string') return null
    return file === 'monzaTG.jpg' ? 'monza' : file.replace(/\.jpg$/i, '')
  }

  // Never substitute wall-clock start or finish time for ACC game time.
  function daylight(row) {
    const preset = row.game_time?.code || row.game_time?.profile_id || row.game_time_code
    if (times.includes(preset)) return preset
    if (preset === 'day') return 'afternoon'
    const hour = row.game_time?.hour_of_day ?? row.hour_of_day
    if (!Number.isFinite(hour) || hour < 0 || hour >= 24) return 'afternoon'
    if (hour < 6 || hour >= 21) return 'night'
    if (hour < 12) return 'morning'
    return hour < 17 ? 'afternoon' : 'evening'
  }

  function sky(row) {
    // The archive and protocol should agree even when only the latter includes a finish sample.
    if (row.wet === 1 || row.wet === true) return 'light-rain'
    if (row.wet === 0 || row.wet === false) return 'dry'
    if (Number.isFinite(row.race_conditions?.rain)) {
      return row.race_conditions.rain > 0 ? 'light-rain' : 'dry'
    }
    const band = row.weather && forecast(row)
    if (skies.includes(band)) return band
    return row.weather?.cloud_level >= 0.65 ? 'overcast' : 'dry'
  }

  function key(row, fallback) {
    const track = trackCode(row?.track_code || row?.track || fallback)
    return track ? [track, daylight(row || {}), sky(row || {})].join('-') : null
  }

  function url(name, size) {
    return root + '/' + size + '/' + name + '.webp'
  }

  function cover(row, fallback, large = false) {
    const name = key(row, fallback)
    if (!name) return ''
    const width = large && !small() ? 1080 : 640
    return url(name, width)
  }

  function thumb(row, fallback, width = 80) {
    const name = key(row, fallback)
    if (!name) return 'hidden'
    const src = url(name, 96)
    const set = limited() ? '' : ' srcset="' + src + ' 96w, ' + url(name, 192) + ' 192w" sizes="' + width + 'px"'
    return 'src="' + src + '"' + set + ' width="96" height="64" loading="lazy" fetchpriority="low" decoding="async"'
  }

  // A monthly calendar can contain 30 buttons below the fold. Start a request
  // only when a button approaches the viewport, including in scrollable dialogs.
  const tag = 'asg-calendar-art'
  const deferred = browser.customElements && browser.IntersectionObserver
  if (deferred && !browser.customElements.get(tag)) {
    const observer = new browser.IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting || !target.isConnected) continue
        observer.unobserve(target)
        const img = new browser.Image()
        img.alt = ''
        img.decoding = 'async'
        img.fetchPriority = 'low'
        img.src = url(target.dataset.scene, !limited() && browser.devicePixelRatio > 1.5 ? 192 : 96)
        target.replaceChildren(img)
      }
    }, {rootMargin:'80px'})
    browser.customElements.define(tag, class extends browser.HTMLElement {
      connectedCallback() {
        if (!this.firstChild) observer.observe(this)
      }
      disconnectedCallback() {
        observer.unobserve(this)
      }
    })
  }

  function calendar(row) {
    const scene = key(row)
    if (!scene) return ''
    if (!deferred) return '<img class="asg-calendar-art" alt="" ' + thumb(row, null, 64) + '>'
    return '<asg-calendar-art class="asg-calendar-art" aria-hidden="true" data-scene="' + scene + '"></asg-calendar-art>'
  }

  const abbreviations = {
    barcelona:'BAR', brands_hatch:'BRH', cota:'COTA', donington:'DON', hungaroring:'HUN',
    imola:'IMO', indianapolis:'IND', kyalami:'KYA', laguna_seca:'LAG', misano:'MIS',
    monza:'MON', mount_panorama:'BAT', nurburgring:'NÜR', nurburgring_24h:'N24',
    oulton_park:'OUL', paul_ricard:'RIC', red_bull_ring:'RBR', silverstone:'SIL',
    snetterton:'SNE', spa:'SPA', suzuka:'SUZ', valencia:'VAL', watkins_glen:'WAT',
    zandvoort:'ZAN', zolder:'ZOL'
  }
  function label(row, escapedName) {
    const code = abbreviations[trackCode(row.track_code || row.track)]
    if (!code) return '<span>' + escapedName + '</span>'
    return '<span class="asg-name">' + escapedName + '</span><span class="asg-short" aria-hidden="true">' + code + '</span>'
  }

  // Draw one background on demand. Four URLs per page bound traffic on long visits.
  const rotation = []
  function background(file, index, random = Math.random) {
    const slot = index % 4
    if (rotation[slot]) return rotation[slot]
    const track = trackCode(file)
    if (!track) return null
    const time = times[Math.floor(random() * times.length)]
    const weather = skies[Math.floor(random() * skies.length)]
    const width = small() ? 640 : browser.innerWidth > 1500 ? 1536 : 1080
    const src = url([track, time, weather].join('-'), width)
    rotation[slot] = src
    return src
  }
  // Profile headers have their own stable choice, separate from the scrolling backdrop.
  const headers = new Map()
  function header(file, width = 1080) {
    const track = trackCode(file)
    if (!track) return ''
    if (!headers.has(track)) {
      const time = times[Math.floor(Math.random() * times.length)]
      const weather = skies[Math.floor(Math.random() * skies.length)]
      headers.set(track, [track, time, weather].join('-'))
    }
    return url(headers.get(track), small() ? Math.min(640, width) : width)
  }
  return { key, cover, thumb, calendar, label, background, header, limited }
}

const browser = typeof window === 'undefined' ? {} : window;
export const trackScenes = createTrackScenes(resolveTrackBackgroundFile,
  weatherScene, browser);

// The rules must stay after the page styles, so they are added last, as on the live site.
const sceneCss = `/* Keep the small calendar labels above a decorative, lazy-loaded thumbnail. */
body[data-v2] .calendar-entry:has(.asg-calendar-art) {
  position:relative;
  isolation:isolate;
  overflow:hidden;
  background-color:#0d1926;
  text-shadow:0 1px 3px #000;
  min-height:34px;
  justify-content:center;
}
body[data-v2] .calendar-entry .asg-calendar-art {
  position:absolute;
  inset:0;
  z-index:-1;
  width:100%;
  height:100%;
  object-fit:cover;
  opacity:.55;
  pointer-events:none;
  mask-image:linear-gradient(90deg,#0006,#000);
}
body[data-v2] .calendar-entry span,
body[data-v2] .calendar-entry b {
  max-width:100%;
  overflow:hidden;
  text-overflow:ellipsis;
}

body[data-v2] #v2-modal:is([data-kind="event"],[data-kind="page-race"],[data-kind="home-race"]) {
  background-image:linear-gradient(110deg,#0c1723df,#0c1723aa 52%,#0c1723df),var(--modal-track,none);
  background-position:center;
  background-size:cover;
}
body[data-v2] .calendar-entry .asg-calendar-art img {
  display:block;
  width:100%;
  height:100%;
  object-fit:cover;
}
body[data-v2] .calendar-entry {
  container-type:inline-size;
  padding-inline:2px;
}
body[data-v2] .calendar-entry .asg-short {display:none}
@container (max-width: 83px) {
  body[data-v2] .calendar-entry .asg-name {
    position:absolute;
    clip-path:inset(50%);
    width:1px;
    height:1px;
  }
  body[data-v2] .calendar-entry .asg-short {
    display:block;
    font-size:clamp(9px,29cqi,12px);
    font-weight:700;
    letter-spacing:.02em;
  }
  body[data-v2] .calendar-entry b {font-size:clamp(9px,29cqi,12px)}
}

/* Decorative panels reuse the first decoded backdrop, including on slow connections. */
body[data-v2] {--page-track-background:none}
body[data-v2] .faq-promo {
  background-image:linear-gradient(100deg,#152f39 10%,#10222cee 60%,#17252a90),var(--asg-backdrop,none);
}
body[data-v2] .stream-preview {
  background-image:linear-gradient(135deg,#101a25a0,#32204eaa),var(--asg-backdrop,none);
}
`;

if (typeof document !== 'undefined') {
  const links = document.querySelector('footer .footer-links');
  if (links && !links.querySelector('a[href="/assets/track-credits.html"]')) {
    const credit = document.createElement('a');
    credit.href = '/assets/track-credits.html';
    credit.textContent = document.documentElement.lang.startsWith('en') ? 'Track photos' : 'Фото трасс';
    links.append(credit);
  }
  const sceneStyle = document.createElement('style');
  sceneStyle.textContent = sceneCss;
  document.head.append(sceneStyle);
}
