// Track pictures by track, time of day and weather. Chosen here, drawn by the pages.
import {weatherScene} from '../features/weather/forecast.js';
import {createSceneFiles, dayTimes, skies} from './scene-files.js';
import {resolveTrackBackgroundFile} from '../features/server-status/track-background.js';

export function createTrackScenes(resolveFile, forecast, browser) {
  const {limited, small, url, trackCode, background} = createSceneFiles(resolveFile, browser)

  // Never substitute wall-clock start or finish time for ACC game time.
  function daylight(row) {
    const preset = row.game_time?.code || row.game_time?.profile_id || row.game_time_code
    if (dayTimes.includes(preset)) return preset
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

  // Profile headers have their own stable choice, separate from the scrolling backdrop.
  const headers = new Map()
  function header(file, width = 1080) {
    const track = trackCode(file)
    if (!track) return ''
    if (!headers.has(track)) {
      const time = dayTimes[Math.floor(Math.random() * dayTimes.length)]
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

