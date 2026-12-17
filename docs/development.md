# Development

This guide covers the local setup, the build, the deploy, and the browser check.

## Requirements

- Node.js 22 or later. The browser check uses the built-in `WebSocket` global.
- Wrangler 4 or later, logged in to the Cloudflare account that owns the zone.
- Permission to create a D1 database in that account.
- Google Chrome at `/usr/bin/google-chrome` for the browser check. The path is hardcoded in `scripts/check.mjs`.

The project has no dependencies and no `npm install` step. `wrangler` must be on your `PATH`.

## First-time setup

1. Create the D1 database.

		wrangler d1 create globalnet-analytics

2. Copy the `database_id` from the output into `d1_databases[0].database_id` in `wrangler.jsonc`.

3. Apply the schema to the remote database.

		wrangler d1 migrations apply globalnet-analytics --remote

The command lists `0001_init.sql` and reports that it applied one migration. Re-running it skips migrations that are already applied.

## Build

	npm run build

The build fetches `DC-Colos.json` from GitHub, deletes `dist/`, and writes every page and file listed in [data-pipeline.md](data-pipeline.md). It prints `built 346 colo pages + index + map + api`. The build needs network access. A failed fetch leaves the previous `dist/` untouched.

Run the build before every deploy. `wrangler deploy` uploads whatever is in `dist/` and does not build.

## Deploy

	wrangler deploy

The output ends with `globalnet.loc.cc (custom domain)` and a Version ID. Static files get `cache-control: public, max-age=0, must-revalidate` and are served through Cloudflare's cache. To confirm the deploy, run the browser check.

## Browser check

	node scripts/check.mjs

The script starts headless Chrome with remote debugging on port 9333, connects over the DevTools protocol, and runs 17 checks against `https://globalnet.loc.cc`. To check another origin, pass it as the first argument:

	node scripts/check.mjs http://localhost:8787

The checks cover:

- The home page renders 346 map dots and 346 table rows, and the whereami line names a colo.
- The visitor's colo is highlighted on the map, and the beacon script is present.
- Typing `Hong` narrows the table to between 1 and 5 rows. Selecting `Asia` narrows it to a smaller non-empty set.
- Clicking the `HKG` map dot opens `/c/HKG/` with a heading and a nearest list.
- A real browser visit writes a row to D1. The row shows up in `/api/stats` with a visitor colo, and the user agent is classed as `chrome`.
- `/stats/` renders at least two tables from the API.
- `/api/colos.json` has 346 entries. An unknown path returns 404 with the custom page. `/api/whereami` returns a colo and a country.
- The home page throws no JavaScript exception and logs no console error.

The script prints `PASS` or `FAIL` per check and exits 0 when all checks pass. It writes pageviews to the live database, so the stats totals include the check's own visits.

Headless Chrome sends `HeadlessChrome` in its User-Agent, which the site classes as a bot. The script overrides the User-Agent to a desktop Chrome string so the beacon path is tested as a normal visitor would trigger it.

## Local development

Apply the schema to the local D1 database, then start the dev server:

	wrangler d1 migrations apply globalnet-analytics --local
	wrangler dev

`wrangler dev` serves the Worker and `dist/` at `http://localhost:8787`. Local D1 data lives under `.wrangler/` and is ignored by git. Pages use relative API paths, so the site works on localhost, but the canonical links and sitemap still name `https://globalnet.loc.cc`.

To reset the local database, delete `.wrangler/state` and apply the migration again.

## Repository conventions

- `dist/` is generated. Edit the templates in `scripts/build.mjs`, not the output.
- The Worker is one file, `src/index.js`, with no imports. Keep it dependency-free.
- API responses use `cache-control: no-store`.
- The site makes no third-party requests and sets no cookies.
- New or changed API routes need a matching update in `docs/endpoints.md` and, when behavior changes, in `scripts/check.mjs`.
- Commit messages use the imperative mood and a short summary line.
