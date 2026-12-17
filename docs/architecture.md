# Architecture

globalnet has three parts: a build script, a static site, and a small Worker that serves the site and records pageviews.

## Components

| Component | File | Runs on | Role |
| --- | --- | --- | --- |
| Build script | `scripts/build.mjs` | Your machine or CI | Fetches colo data and writes `dist/` |
| Worker | `src/index.js` | Cloudflare edge | Serves `/api/*` and hands every other request to static assets |
| Static assets | `dist/` | Cloudflare edge | HTML pages, `colos.json`, sitemap, robots file, 404 page |
| Database | D1 `globalnet-analytics` | Cloudflare | One `hits` row per recorded pageview |
| Browser check | `scripts/check.mjs` | Your machine | Drives headless Chrome through the live site |

Configuration lives in `wrangler.jsonc`:

- `main` points to `src/index.js`.
- `assets.directory` is `./dist`, bound as `ASSETS`.
- `assets.not_found_handling` is `404-page`, so unknown paths return `dist/404.html` with status 404.
- `routes` binds `globalnet.loc.cc` as a custom domain.
- `observability.enabled` turns on Workers Logs.
- `d1_databases` binds the database as `DB`.

## Request flow

A request for `/`, `/c/HKG/`, `/stats/`, or `/api/colos.json` goes through the Worker first. The Worker checks the path against its three API routes. When no route matches, it calls `env.ASSETS.fetch(req)`, and Cloudflare serves the file from `dist/` with its own cache headers.

	Browser ──► Worker (src/index.js)
	              ├─ /api/whereami  → JSON from request metadata
	              ├─ /api/hit       → INSERT into D1 hits
	              ├─ /api/stats     → SELECT from D1 hits
	              └─ anything else  → ASSETS.fetch → dist/ file

Pages are static HTML with inline CSS and inline JavaScript. A page load sends one `POST /api/hit` beacon from the browser. The home page also sends one `GET /api/whereami` request. The stats page sends one `GET /api/stats` request.

## File layout

	globalnet/
	├── README.md, README.zh-CN.md   Project overview (English, Chinese)
	├── AGENTS.md, CLAUDE.md         Agent guide and its pointer
	├── docs/                        Topic docs and the whitepaper
	├── migrations/0001_init.sql     D1 schema
	├── package.json                 npm scripts and Node version
	├── scripts/build.mjs            Static site generator
	├── scripts/check.mjs            Headless Chrome end-to-end check
	├── src/index.js                 Worker entry
	├── wrangler.jsonc               Worker, assets, route, and D1 config
	└── dist/                        Build output, ignored by git

## What is generated and what is tracked

`dist/` is build output and is not committed. `scripts/build.mjs` deletes and rewrites it on every run, so never edit files in `dist/` by hand. The source of every page is a template string in `scripts/build.mjs`.

The Worker is one file with no dependencies. It uses `Response.json`, `URL`, and the bindings `env.ASSETS` and `env.DB`. There is no framework, bundler, or client library.

## Limits the design works within

- Workers free plan: 100,000 requests per day and 10 ms CPU per request.
- D1 free plan: 5 million rows read per day, 100,000 rows written per day.
- Static asset requests are free and not counted against the Worker request limit.
- D1 writes are not batched. Each beacon is one `INSERT`.

The site fits these limits because page views cost no Worker requests beyond the static asset fetch, and the API routes do one small query each. The `/api/hit` beacon is the only write.
