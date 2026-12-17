# globalnet

**English** | [简体中文](README.zh-CN.md)

A fast, static directory of Cloudflare edge data centers (colos) at [globalnet.loc.cc](https://globalnet.loc.cc).

Cloudflare answers every request from an edge location with a three-letter IATA code, such as `SIN` or `HKG`. This site lists all 346 locations from the community [Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list) data set, maps the 310 that have coordinates, and gives every location its own page.

## What it does

- **World map.** Every colo with coordinates is a dot on an inline SVG map. Click a dot to open its page.
- **Find a location.** Filter the table by city, country, or code, and narrow it by region.
- **See your own colo.** The home page asks the Worker which colo served you, shows the answer, and highlights it on the map.
- **Colo pages.** Each `/c/<CODE>/` page lists coordinates, the 5 nearest colos with distance in kilometers, and the other colos in the same country. Colos without upstream coordinates say so and skip the distance list.
- **JSON API.** `/api/colos.json` returns all 346 locations with city, country, region, and, when known, coordinates.
- **First-party stats.** Pageviews are recorded in Cloudflare D1 and shown at `/stats/`. The pages set no cookies and load no external assets; Cloudflare's zone-level Web Analytics injection, if enabled in the dashboard, is the only external script the live site may load.

## Why it is different

- **Static first.** The build writes plain HTML files. Cloudflare serves them from the edge without running Worker code for page requests.
- **One source of truth.** The build fetches the upstream JSON on every run. No hand-edited list can drift from the source, and missing upstream fields are normalized at build time.
- **Small and private.** One build script and one small Worker generate and serve the whole site. The generated pages reference no external assets. Their inline JavaScript only sends the beacon, filters the table, and renders the stats page.
- **Free tier.** The site runs on the Cloudflare Workers free plan, with D1 for analytics.

## Quick start

Requires Node.js 22 or later and Wrangler 4 or later, logged in to the Cloudflare account that owns the domain.

	npm run build
	wrangler deploy
	npm run check
	node scripts/check.mjs

`npm run build` fetches the colo data and writes the site into `dist/`. `wrangler deploy` uploads the Worker and binds the custom domain. `npm run check` runs the repository checks against the build output. `node scripts/check.mjs` opens the live site in headless Chrome and runs the end-to-end checks listed in [docs/development.md](docs/development.md).

For the first deploy, create the D1 database and apply the schema:

	wrangler d1 create globalnet-analytics
	wrangler d1 migrations apply globalnet-analytics --remote

Copy the printed `database_id` into `wrangler.jsonc`. See [docs/development.md](docs/development.md) for the full setup and local workflow.

## Documentation

- [docs/README.md](docs/README.md): documentation index
- [docs/whitepaper.md](docs/whitepaper.md): vision, design, architecture, and roadmap (also in [简体中文](docs/whitepaper.zh-CN.md))
- [docs/architecture.md](docs/architecture.md): components and request flow
- [docs/data-pipeline.md](docs/data-pipeline.md): data source, fields, and generated pages
- [docs/analytics.md](docs/analytics.md): pageview storage, bot filter, and stats queries
- [docs/endpoints.md](docs/endpoints.md): HTTP API reference
- [docs/development.md](docs/development.md): setup, build, deploy, local dev, and checks
- [AGENTS.md](AGENTS.md): guide for AI coding agents

## Data source

Colo data comes from [Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list). The site is not affiliated with Cloudflare.
