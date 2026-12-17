# globalnet

Static directory of Cloudflare edge locations (colos), served from a Worker at `globalnet.loc.cc`.
The Worker also records pageviews in D1 and serves the stats API.

## Requirements

- Node.js 18 or later.
- Wrangler 4 or later, logged in to the Cloudflare account that owns `loc.cc`.
- An existing D1 database, or permission to create one.
- Google Chrome at `/usr/bin/google-chrome` for the browser check.

## Set up

1. Create the D1 database.

		wrangler d1 create globalnet-analytics

2. Copy the `database_id` from the command output into `d1_databases[0].database_id` in `wrangler.jsonc`.

3. Apply the schema.

		wrangler d1 migrations apply globalnet-analytics --remote

The command prints `0001_init.sql` with a check mark when the `hits` table exists.

## Build and deploy

1. Build the static files into `dist/`.

		npm run build

The build fetches `DC-Colos.json` from `Netrvin/cloudflare-colo-list`, then writes 346 colo pages, the home page, the stats page, the JSON API, `sitemap.xml`, `robots.txt`, and `404.html`. It prints `built 346 colo pages + index + map + api`.

2. Deploy the Worker and the custom domain.

		wrangler deploy

The output ends with `globalnet.loc.cc (custom domain)` and a Version ID.

3. Run the browser check against the live site.

		node scripts/check.mjs

The check starts headless Chrome, opens the site, clicks a map dot, filters the table, and confirms that a pageview reached D1. It exits with status 0 when all 17 checks pass.

## Run locally

		wrangler d1 migrations apply globalnet-analytics --local
		wrangler dev

`wrangler dev` serves the Worker and `dist/` at `http://localhost:8787`. Run `npm run build` before `wrangler dev` so `dist/` is current.

## Endpoints

See [docs/endpoints.md](docs/endpoints.md).

## Data source

The colo list comes from [Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list).
The build reads the file over HTTPS on every run, so a rebuild picks up upstream changes.
