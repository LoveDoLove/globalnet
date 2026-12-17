# AGENTS.md

Guide for AI coding agents working in this repository. Read this file first, then open the linked topic doc for the part you are changing.

## What this project is

globalnet is a static directory of Cloudflare edge data centers (colos) served from a Worker at `https://globalnet.loc.cc`. A build script fetches a community JSON file and writes HTML pages into `dist/`. A small Worker serves three API routes and hands all other requests to `dist/`. Pageviews are stored in Cloudflare D1.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Fetch colo data and regenerate `dist/` |
| `npm run deploy` | Upload the Worker and `dist/` to Cloudflare |
| `npm run dev` | Serve Worker and `dist/` at `http://localhost:8787` |
| `node scripts/check.mjs [baseUrl]` | Run 17 end-to-end checks in headless Chrome |

There is no `npm install` step. The project has no dependencies. Wrangler 4 or later must be on `PATH`, and the browser check needs Google Chrome at `/usr/bin/google-chrome`.

For a fresh environment, create the D1 database, copy its `database_id` into `wrangler.jsonc`, and apply the schema. See [docs/development.md](docs/development.md).

## File map

| Path | Role | Read |
| --- | --- | --- |
| `scripts/build.mjs` | Fetches data, writes every static file | [docs/data-pipeline.md](docs/data-pipeline.md) |
| `src/index.js` | Worker: `/api/whereami`, `/api/hit`, `/api/stats`, then static assets | [docs/endpoints.md](docs/endpoints.md), [docs/analytics.md](docs/analytics.md) |
| `migrations/0001_init.sql` | D1 schema: one `hits` table and two indexes | [docs/analytics.md](docs/analytics.md) |
| `wrangler.jsonc` | Worker entry, assets binding, route, D1 binding, observability | [docs/architecture.md](docs/architecture.md) |
| `scripts/check.mjs` | Headless Chrome check against a live origin | [docs/development.md](docs/development.md) |
| `docs/` | Topic documentation and the bilingual whitepaper | [docs/README.md](docs/README.md) |
| `README.md`, `README.zh-CN.md` | Project overview for visitors | |

`dist/` is generated and ignored by git. Never edit it by hand. Change the templates in `scripts/build.mjs` and run the build.

## Rules that matter

- Keep the Worker free of imports and dependencies.
- Keep pages free of third-party requests and cookies.
- Keep `scripts/build.mjs` as the only source of HTML. Pages are template strings there.
- Colo data comes only from the upstream URL in `scripts/build.mjs`. Do not add a local copy.
- API responses set `cache-control: no-store`.
- Counts in the docs (346 colos, 136 countries, 17 checks) must match the build and the check script. Verify with `node -e 'const a=require("./dist/api/colos.json");console.log(a.length, new Set(a.map(x=>x.cca2)).size)'` after a build.
- When you add or change an API route, update `docs/endpoints.md` and `scripts/check.mjs` in the same change.
- When you change behavior, update the matching doc in `docs/` in the same change. The doc index explains which page covers what.

## Verify before you finish

1. `npm run build` prints `built 346 colo pages + index + map + api`.
2. For Worker changes, run `npm run dev` and request the changed route on `http://localhost:8787`. For local stats, apply the schema first with `wrangler d1 migrations apply globalnet-analytics --local`.
3. After a deploy, run `node scripts/check.mjs`. It exits 0 when all checks pass. It writes real pageviews to the live database.

The browser check overrides headless Chrome's User-Agent because the site classes `HeadlessChrome` as a bot. Do not remove that override.

## Writing docs

Follow the conventions in the `technical-writing` skill: one mode per page, sentence-case headings, commands in code blocks, no filler. Keep English and Chinese READMEs and whitepapers in sync. Put detailed content in a topic page under `docs/` and link it from `docs/README.md`, not into this file.
