# Architecture

globalnet has three parts: a build script, a static site, and a small Worker that serves the API routes and records pageviews.

## Components

| Component | File | Runs on | Role |
| --- | --- | --- | --- |
| Build script | `scripts/build.mjs` | Your machine or CI | Fetches colo data and writes `dist/` |
| Worker | `src/index.js` | Cloudflare edge | Serves `/api/*` and hands unmatched requests to static assets |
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

Cloudflare serves a static file directly when the request path matches a file in `dist/` and does not call the Worker. Requests for `/api/*` and for paths with no matching file reach the Worker. The Worker answers the three API routes; anything else goes to `env.ASSETS.fetch(req)`.

	Browser ──► /api/whereami  → JSON from request metadata
	Browser ──► /api/hit       → INSERT into D1 hits
	Browser ──► /api/stats     → SELECT from D1 hits
	Browser ──► static file    → served from dist/ without Worker code
	Browser ──► unknown path   → Worker → ASSETS.fetch → dist/404.html (404)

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

The site fits these limits because page views are served as static assets and cost no Worker requests. The only Worker work is the API routes: one small query each, and one write for `/api/hit`.
