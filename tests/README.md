# Checks

- `unit/` — functions without a browser, `npm test`.
- `build/pages.mjs` — the finished site: heads of pages, local addresses, old addresses, weight, `npm run check:build`.
- `live/` — pages of a build in Chrome on recorded data, see `live/README.md`.
- `deployment/` — tools that install redirect rules on the VPS (`python -m unittest`).

Both release checks use [page-limits.mjs](page-limits.mjs). The build counts initial scripts and styles, including static imports. Chrome measures all requests, code and data before scrolling, layout shift and page-wide observers. Sizes are rounded to whole KiB after gzip. Only values above the limit fail. Use `WEIGHTS=1` with `npm run check:build` to see each page's initial size and file count.
