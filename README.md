# asgracing.ru

The site of the ASG Racing community: ratings, races, servers, clubs, accounts, moderation.
Pages are made here in advance and served as plain files; data comes from the ASG services when a page is open.

This repository is the only source of the site. It is public: no keys, addresses of servers or personal data here.

## Work on the site

```powershell
npm ci                  # once
npm run ci              # unit tests, build, check of the build, release folder
npm run check:actions   # 27 main actions of a guest and of an administrator, in Chrome, on recorded data
```

`npm run build` puts the finished site into `dist/` in a few seconds. `dist/` is not kept in Git.

| What | Where |
|---|---|
| List of pages, titles and descriptions | `v2/page-registry.js` |
| Common template of a page | `v2-source/page.html`, head — `scripts/page-head.mjs` |
| Texts: FAQ, guides, privacy, labels | `v2-source/` |
| Home page and what every page has | `v2/home.js`, `v2/header.js`, `v2/home.css` |
| Other pages | `v2/pages/controller.js` chooses the page, `v2/pages/views/` draws it |
| Account, moderation, portal management | `src/pages/` |
| Requests for data, sign-in | `src/data/` (`addresses.js` has all addresses) |
| Parts used by several pages | `src/features/`, `src/ui/`, `src/shared/` |
| Styles | `v2/styles/base.css`, `v2/styles/design.css`, then files next to a page |
| Old addresses | `scripts/root-redirects.mjs`, `scripts/old-addresses.json` |
| Consent and visit counter | `legal.js` |

A script or a style is added by an ordinary `import`; the build finds it, joins and shrinks it.
To see what a change did to every page: `npm run compare:build -- <folder of the earlier build> desktop`.
More about the checks in Chrome: `tests/live/README.md`.

## Release

The site is served by nginx on the ASG VPS from a release folder. A release is made from a commit and installed
by the tool in the V3 repository (`tools/production/vps/site/Release-Site.ps1`); it checks the new release before
switching and goes back by itself if something is wrong. `Release-Site.ps1 -Back` returns the previous release.

Plans and notes of earlier stages are in `docs/archive/`.
