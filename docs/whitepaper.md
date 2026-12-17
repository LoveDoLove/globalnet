# globalnet whitepaper

Version 1.0 · December 2026

[简体中文](whitepaper.zh-CN.md)

## 1. Vision

Cloudflare runs a network of edge data centers. Each one has a three-letter code, such as `SIN` for Singapore or `HKG` for Hong Kong. Cloudflare uses these codes in dashboards, logs, and response headers. A developer who sees a code often wants one answer: where is this data center, and what is near it?

globalnet answers that question on one page. It is a directory of every Cloudflare colo, with a map, a searchable table, and a page for each location. It aims to be the page a developer opens when a colo code shows up in a log.

## 2. Problem

The list of colo codes exists, but it is not easy to use.

- The source data is a JSON file in a community repository. It is accurate and complete, but it is not meant for reading.
- Cloudflare's own network page describes the network without a full table of codes.
- A developer with a code in hand has to open the JSON, search for the key, and read coordinates to guess the city.

The gap is small, but it repeats. A directory fills it.

## 3. Design principles

### 3.1 Static first

Every page is written at build time. The Worker exists only for three API routes. A request for a page reaches a file on the edge without running application code. Static pages are fast, cheap to serve, and hard to break.

### 3.2 One source of truth

The build fetches the upstream JSON on every run. There is no copy of the list in the repository and no field edited by hand. When upstream adds a colo, the next build adds its page, its map dot, and its JSON entry.

### 3.3 No third parties

The generated pages reference no external scripts, fonts, or styles. Inline JavaScript sends the pageview beacon, filters the home table, and renders the stats page. The site sets no cookies. Cloudflare can inject its own zone-level Web Analytics script at the edge; that is a dashboard setting, not part of this repository. This keeps the page fast and keeps visitor data inside the site's own Cloudflare account.

### 3.4 Small enough to read in one sitting

The whole project is one build script, one Worker file, one check script, and one migration. A reader can understand all of it without a framework or a build tool chain.

### 3.5 Check the live result

A browser check drives the deployed site in real Chrome. It clicks a map dot, filters the table, and confirms that a pageview reached the database. A deploy is done when the check passes.

## 4. Architecture

The project has a build step, a static site, and a Worker.

	Upstream JSON ──► scripts/build.mjs ──► dist/ (static files) ──► Cloudflare edge
	                                                                       ▲
	Browser ──► Worker (src/index.js) ──► /api/whereami, /api/hit, /api/stats
	                     │                         │
	                     └─ other paths ──► ASSETS.fetch ──► dist/
	                     │
	                     └─ D1 database globalnet-analytics (table hits)

- **Build script.** Fetches the data, computes the map positions and nearest-neighbor distances, and writes every HTML page, the JSON API, the sitemap, the robots file, and the 404 page.
- **Worker.** Routes three API paths. Every other request goes to static assets.
- **D1.** One table, `hits`, with one row per pageview.
- **Browser check.** Drives headless Chrome against a live origin and verifies the pages, the API routes, and the beacon path. `scripts/repo-check.mjs` verifies the repository side: no dependencies, docs numbers match the build, links resolve.

See [architecture.md](architecture.md) for the request flow and configuration.

## 5. Core concepts

### 5.1 Colo

A Cloudflare edge data center, identified by a three-letter IATA-style code. Each colo has a city, country, region, and coordinates.

### 5.2 Colo page

The page at `/c/<CODE>/`. It is the unit the site is built around. It shows the colo's details, its 5 nearest colos, and the other colos in the same country.

### 5.3 Visitor colo

The colo that handled the visitor's current request, read from `req.cf.colo`. The home page shows it and highlights it on the map. This is a property of one request, not a stored profile.

### 5.4 Beacon

A small `POST /api/hit` request sent from the page with `navigator.sendBeacon`. It carries the path and referrer. The Worker adds the colo, country, and a User-Agent class.

### 5.5 Bot class

The result of matching the User-Agent against a fixed pattern and browser list. A pageview from a bot is stored with `is_bot = 1` and excluded from counts, except the bot total.

## 6. Technical design

### 6.1 Data

The build reads `DC-Colos.json` from `Netrvin/cloudflare-colo-list`. At the time of writing it holds 346 colos in 136 countries under 9 region labels. The build normalizes missing upstream fields, sorts by code, and writes the records to `/api/colos.json` with six fields, plus `lat` and `lon` for the 310 records that have coordinates.

The map is an inline SVG using an equirectangular projection. Each dot is a link to its colo page, so the map works without JavaScript.

Nearest colos use the Haversine formula with an Earth radius of 6371 km. The 5 closest are shown with distances rounded to whole kilometers.

See [data-pipeline.md](data-pipeline.md) for the field table and the generated files.

### 6.2 Worker routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/api/whereami` | GET | Return the caller's IP address and the colo and country that served the request |
| `/api/hit` | POST | Insert one pageview row and return 204 |
| `/api/stats` | GET | Return pageview counts for the last 1 to 90 days |

The Worker sends every other request to `env.ASSETS.fetch(req)`. Unknown paths get `dist/404.html` with status 404. See [endpoints.md](endpoints.md) for the full reference.

### 6.3 Analytics

The beacon sends the path and referrer. The Worker adds `cf.colo`, `cf.country`, the User-Agent class, and the time. Each field is cut to a fixed length before the insert. The stats endpoint runs eight queries in parallel and returns totals, a daily series, four top-25 lists, a User-Agent split, and a bot count.

The Worker stores no IP address and no visitor identifier. The data cannot be joined across days to one person. See [analytics.md](analytics.md) for query details and retention.

### 6.4 Performance and cost

The site fits the Workers free plan. Page views are static asset requests, which are free and unlimited. API routes run one small query each. The whole output is about 1.8 MB across 352 files.

### 6.5 Failure behavior

- A failed upstream fetch stops the build and leaves `dist/` unchanged.
- A failed D1 insert logs a `hit_error` event and still returns 204. The page is not affected.
- A failed whereami call shows a short message on the home page. The rest of the page still works.
- A failed stats query returns status 500 with an error message.

## 7. Privacy

The site collects the minimum needed to count pageviews. It sets no cookies, its HTML loads no third-party scripts (apart from Cloudflare's optional zone-level Web Analytics injection), and it stores no IP address. Referrers are reduced to a host name. The stats page is public.

## 8. Roadmap

The roadmap lists directions, not commitments. Each item builds on the current design.

- **More data per colo.** Add local time, time zone, and a reverse geocode from coordinates so a colo page shows where it sits on a country map.
- **Colo lookup from an IP address.** Accept an IP address and return the colo that serves it, using a public prefix list.
- **Latency probes.** Let a visitor measure round-trip time to the edge from a few regions, using small static responses.
- **History and uptime.** Record scheduled reachability checks for each colo and show a status history.
- **Open data export.** Publish a versioned CSV and JSON export with a schema note.
- **Localization.** Generate pages in more than one language from the same templates.

## 9. How to contribute

Run `npm run build`, then `wrangler deploy`, then `node scripts/check.mjs`. See [development.md](development.md) for setup. Changes to a page template belong in `scripts/build.mjs`. Changes to an API route belong in `src/index.js`, with a matching update in [endpoints.md](endpoints.md) and a check in `scripts/check.mjs`.
