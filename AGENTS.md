# AGENTS.md

Guide for AI coding agents. Open the linked topic doc for the part you are changing.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Fetch colo data and regenerate `dist/` |
| `npm run deploy` | Upload the Worker and `dist/` to Cloudflare |
| `npm run dev` | Serve Worker and `dist/` at `http://localhost:8787` |
| `npm run check` | Repo checks: no deps, docs match build, links, routes |
| `node scripts/check.mjs [baseUrl]` | Run end-to-end checks in headless Chrome |

No `npm install` step and no dependencies. Wrangler 4+ on `PATH`; the browser check needs Google Chrome at `/usr/bin/google-chrome`. Fresh environment setup (create D1, copy `database_id`, apply schema): [docs/development.md](docs/development.md).

## File map

| Path | Role | Read |
| --- | --- | --- |
| `scripts/build.mjs` | Fetches data, writes every static file | [docs/data-pipeline.md](docs/data-pipeline.md) |
| `src/index.js` | Worker: three `/api/*` routes, then static assets | [docs/endpoints.md](docs/endpoints.md), [docs/analytics.md](docs/analytics.md) |
| `migrations/0001_init.sql` | D1 schema | [docs/analytics.md](docs/analytics.md) |
| `wrangler.jsonc` | Worker entry, assets, route, D1 binding, observability | [docs/architecture.md](docs/architecture.md) |
| `scripts/check.mjs` | Headless Chrome check against a live origin | [docs/development.md](docs/development.md) |
| `scripts/repo-check.mjs` | Offline repo checks run by `npm run check` | [docs/development.md](docs/development.md) |
| `docs/` | Topic docs and bilingual whitepaper | [docs/README.md](docs/README.md) |

`dist/` is generated and ignored by git. Never edit it by hand.

## Rules checks cannot enforce

- When you add or change an API route, update `docs/endpoints.md` and `scripts/check.mjs` in the same change.
- When you change behavior, update the matching doc in `docs/` in the same change.
- Follow the `technical-writing` skill for doc edits. Keep English and Chinese READMEs and whitepapers in sync. Put detail in a topic page linked from `docs/README.md`, not here.

## Enforced by `scripts/check.mjs`

`npm run check` (offline, after `npm run build`) and `node scripts/check.mjs` (after deploy, or against `http://localhost:8787`) fail on:

- Worker has no imports or dependencies; generated pages reference no external assets and set no cookies (the check allows only Cloudflare's zone-injected `static.cloudflareinsights.com`).
- API responses set `cache-control: no-store`.
- Colo data comes from the upstream URL only; `dist/` has no local colo copy.
- Build output counts (346 colos, 136 countries, 310 mapped with coordinates, 9 regions) match `/api/colos.json` and the rendered pages.
- `scripts/check.mjs` overrides the headless Chrome User-Agent so visits are classed as `chrome`, not `bot`.
- No page contains `undefined` or `NaN`, including colos that lack coordinates upstream.

Do not duplicate these as prose; if you add a rule that can be checked, add the check here and delete the prose.
