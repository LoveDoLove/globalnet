# Endpoints

All endpoints are served by `src/index.js`. Requests for any other path fall through to the static files in `dist/`.

## GET /api/whereami

Returns the visitor's IP address and the Cloudflare colo that handled the request.

	{
	  "ip": "2001:d08:...",
	  "colo": "SIN",
	  "country": "MY"
	}

The response has `cache-control: no-store`. The Worker also writes a `whereami` event to Workers Logs.

## POST /api/hit

Records one pageview in the `hits` table and returns `204` with no body and `cache-control: no-store`.

	{ "path": "/c/HKG/", "ref": "https://news.ycombinator.com/" }

The Worker stores these fields:

| Field | Source |
| --- | --- |
| `ts` | Current Unix time in seconds |
| `path` | `path` from the request body, cut to 200 characters |
| `colo` | `cf.colo` from the request |
| `country` | `cf.country` from the request |
| `ref_host` | Host name of `ref` from the request body |
| `ua_class` | One of `chrome`, `edge`, `opera`, `firefox`, `safari`, `other`, `bot`, or `none` |
| `is_bot` | `1` when `ua_class` is `bot`, otherwise `0` |

The Worker sets `is_bot` from the `User-Agent` header. A missing body is recorded as path `/`.

## GET /api/stats

Returns pageview counts for the last `days` days. `days` defaults to 7 and is clamped to 1 through 90.

	{
	  "days": 7,
	  "totals": { "pv": 12, "paths": 5 },
	  "byDay": [{ "day": "2026-12-17", "pv": 12, "paths": 5 }],
	  "topPaths": [{ "path": "/", "pv": 8 }],
	  "topColos": [{ "colo": "SIN", "pv": 12 }],
	  "topCountries": [{ "country": "MY", "pv": 12 }],
	  "topRefs": [{ "ref_host": "news.ycombinator.com", "pv": 2 }],
	  "uaSplit": [{ "ua_class": "chrome", "pv": 12 }],
	  "botHits": 3
	}

Every field except `days`, `totals`, `uaSplit`, and `botHits` excludes rows with `is_bot = 1`. `botHits` counts rows with `is_bot = 1`. `uaSplit` counts rows of both kinds. Each top list returns at most 25 rows.

## GET /api/colos.json

Returns the full colo list as a JSON array. Each entry has `code`, `name`, `city`, `country`, `cca2`, and `region`. Entries with coordinates also have `lat` and `lon`; the 36 without coordinates omit both.

## Static pages

| Path | Content |
| --- | --- |
| `/` | Map, filter, and table of all colos |
| `/c/<CODE>/` | One colo, with the 5 nearest colos and other colos in the same country |
| `/stats/` | Stats dashboard that reads `/api/stats` |
| `/sitemap.xml` | Home page and all 346 colo pages |
| `/robots.txt` | Allows all crawlers and points to the sitemap |

Unknown paths return `dist/404.html` with status 404.
