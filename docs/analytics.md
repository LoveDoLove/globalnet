# Analytics

The site counts pageviews with its own Worker and a D1 table. Its own HTML loads no third-party scripts and sets no cookies. The zone's Cloudflare settings, not this repository, can still inject Cloudflare's automatic Web Analytics script (`static.cloudflareinsights.com/beacon.min.js`) at the edge; turn it off in the Cloudflare dashboard if the site should load nothing external. The browser check allows that one host and fails on any other external resource.

## Recording a pageview

Every generated page ends with this script:

	try{navigator.sendBeacon("/api/hit",new Blob([JSON.stringify({path:location.pathname,ref:document.referrer})],{type:"application/json"}))}catch(e){}

The browser sends one `POST /api/hit` per page load. The body holds the path and the referrer. The Worker reads the `User-Agent` header and `req.cf` from the request, then inserts one row into `hits`.

| Column | Type | Value |
| --- | --- | --- |
| `id` | INTEGER | Primary key, auto-increment |
| `ts` | INTEGER | Unix time in seconds from `Date.now()` |
| `path` | TEXT | `path` from the body, cut to 200 characters. Missing body means `/` |
| `colo` | TEXT | `req.cf.colo`, cut to 8 characters |
| `country` | TEXT | `req.cf.country`, cut to 8 characters |
| `ref_host` | TEXT | Host name of `ref`, cut to 100 characters. Empty when `ref` is empty or not a URL |
| `ua_class` | TEXT | Browser class from the `User-Agent` header |
| `is_bot` | INTEGER | `1` when `ua_class` is `bot`, otherwise `0` |

The Worker returns `204` with no body and `cache-control: no-store`, whether the insert succeeds or fails. When the insert throws, the Worker logs a `hit_error` event and the row is lost. A failed beacon never affects the page.

Rows are stored one per pageview. Nothing deduplicates them, so a reload counts again.

## User-Agent classes

`uaClass` in `src/index.js` checks the header in this order and returns the first match:

1. Missing or empty header: `none`.
2. Matches `BOT_RE`: `bot`. The pattern is `/bot|crawler|spider|crawling|slurp|bingpreview|facebookexternalhit|headless|curl|wget|python-requests|go-http-client|okhttp/i`.
3. `Edg/`: `edge`.
4. `OPR/` or `Opera`: `opera`.
5. `Firefox/`: `firefox`.
6. `Chrome/`: `chrome`.
7. `Safari/`: `safari`.
8. Anything else: `other`.

Headless Chrome is classed as `bot` because its default User-Agent contains `HeadlessChrome`. The browser check overrides the User-Agent so its visits are recorded as `chrome`. See [development.md](development.md).

## Stats query

`GET /api/stats?days=N` returns counts for the last `N` days. `days` defaults to 7 and is clamped to 1 through 90. The window starts at the current time minus `N * 86400` seconds. All eight queries run in parallel with `Promise.all`.

| Field | Rows included | Shape |
| --- | --- | --- |
| `days` | Not applicable | Number |
| `totals` | `is_bot = 0` | `{ pv, paths }` |
| `byDay` | `is_bot = 0` | `[{ day, pv, paths }]`, oldest day first, grouped by UTC date |
| `topPaths` | `is_bot = 0` | `[{ path, pv }]`, top 25 |
| `topColos` | `is_bot = 0` | `[{ colo, pv }]`, top 25 |
| `topCountries` | `is_bot = 0` | `[{ country, pv }]`, top 25 |
| `topRefs` | `is_bot = 0` and `ref_host != ''` | `[{ ref_host, pv }]`, top 25 |
| `uaSplit` | All rows | `[{ ua_class, pv }]` |
| `botHits` | `is_bot = 1` | Number |

`totals.paths` is the count of distinct `path` values. Ties in a top list have no defined order. When a query fails, the Worker returns status 500 with `{ "error": "..." }` cut to 300 characters.

## Stats page

`/stats/` is a static page that fetches `/api/stats` with `days` set to 7, 30, or 90. It shows the totals line, a bar per day, and a table for each non-empty list. The page has no chart library and no access control.

## Privacy

The Worker does not store IP addresses. `/api/whereami` returns the visitor's IP address to that visitor and writes a Workers Logs event with the colo and country only. The `hits` table holds no visitor identifier, so counts cannot be traced to a single person across days. A person can still be inferred from a rare combination of colo, country, referrer, and time.

The beacon records the current path on every page, including `/stats/`. The home page and colo pages are the paths that matter for the counts.

## Retention

No job deletes rows. The table grows by one row per pageview. To delete rows older than 90 days, run:

	wrangler d1 execute globalnet-analytics --remote --command "DELETE FROM hits WHERE ts < strftime('%s','now') - 90*86400"
