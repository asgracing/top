# Checks of the built site

They open the build in Chrome as `https://asgracing.ru`. Pages, scripts and styles come from the release folder, data comes from `recording.json.gz`, the clock starts at the recorded moment. Nothing is sent to the real services.

| Command | What it does | Time |
|---|---|---|
| `npm run compare:build -- <earlier build>` | all pages twice: text, links, colours, places, pixels. Add `mobile` for the phone size | 2 min |
| `npm run compare:build -- live` | the same against the live site with the data of this minute, without pixels | 4 min |
| `npm run check:actions` | 27 main actions of a guest, a pilot and an administrator | 1 min |
| `npm run check:detection` | breaks the build on purpose; the checks must notice | 1 min |
| `npm run measure:build -- desktop out.json` | requests, weight, jumps, page-wide observers | 1 min |
| `npm run check:limits` | compare the phone and desktop measurements to [page limits](../page-limits.mjs). An excess stops the release | 0.5 min |
| `node tests/live/widths.mjs dist <earlier build>` | 21 widths of the window: nothing sticks out, at which widths the layout has changed | 1.5 min |
| `node tests/live/speed.mjs dist 3 / /hourly/` | when the main content appears on a slow phone; `FILES=1` lists the files of a visit | 10 s a page |
| `node tests/live/failures.mjs dist` | every source of data is switched off in turn: does the page say so | 1 min |
| `node tests/live/access.mjs dist mobile` | headings, names of controls, the Tab key | 0.5 min |
| `node tests/live/policy.mjs dist strict` | outside sources that the content policy would forbid | 0.5 min |
| `node tests/live/smoke.mjs mobile` | after a release and once a day on GitHub: every page of the live site, errors, missing files, old data | 1 min |
| `node tests/live/record.mjs dist` | records the answers again; names of pilots are replaced | 1.5 min |

A page that is meant to change will differ. Look at every difference, then release.
