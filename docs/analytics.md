# Analytics & privacy

Globalnet keeps the existing D1 schema and history. `public/core.js` submits a first-party pageview once per document load; it does not use cookies, persistent identity storage or timers.

The endpoint accepts same-origin requests with a bounded JSON body (2 KiB) and known route patterns. An ephemeral one-minute budget limits accepted writes to 120 per isolate and 12 per ephemeral client hash; malformed, cross-origin and excess traffic receives the existing 204 response without writing. This is best effort, not a globally distributed rate limiter. Stats are counts of accepted pageviews, not unique people or complete traffic measurements.

The D1 row stores timestamp, canonical path, Cloudflare colo, visitor country code, referring hostname, coarse browser class and bot flag. It does not store IP, full referrer URLs or persistent user identifiers. The existing `/api/whereami` contract returns the request address to its own caller; the UI does not expose it. No diagnostic logs include address or user location. Database error response bodies are generic.

The public `/stats/` view reads aggregates from `/api/stats` for 7, 30 or 90 days by user choice; no polling or new database table. Existing top lists are bounded to 25 entries. Bot classification remains user-agent based and imperfect. Cloudflare's zone-injected Web Analytics may independently be present; Globalnet itself loads no third-party runtime scripts. No retention deletion was added, and historical rows are preserved.
