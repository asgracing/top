# Checks

- `unit/` — functions without a browser, `npm test`.
- `build/pages.mjs` — the finished site: heads of pages, local addresses, old addresses, weight, `npm run check:build`.
- `live/` — pages of a build in Chrome on recorded data, see `live/README.md`.
- `deployment/` — tools that install redirect rules on the VPS (`python -m unittest`).
