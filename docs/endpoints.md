# Endpoints

Dynamic responses retain `cache-control: no-store`. Raw API responses intentionally carry `X-Robots-Tag: noindex` (the two static inventory downloads additionally use selective Worker-first routing to attach the header to unchanged asset responses); they remain accessible to clients and crawlers.

## GET /api/whereami

Returns the existing `ip`, `colo`, and `country` fields with additive diagnostics:

```json
{"ip":"192.0.2.1","colo":"LAX","country":"MY","protocol":"HTTP/3","tls":"TLSv1.3","rttMs":null}
```

All diagnostic metadata comes from the current request, not client-side inference. Unavailable strings are empty and unavailable RTT is null. The interface treats zero or nonpositive RTT as unavailable; only positive measurements appear as milliseconds. The interface does not display IP, physical-location predictions or claimed network availability. The serving edge and visitor country may differ.

## POST /api/hit

Records an accepted first-party pageview with body `{"path":"/c/KUL/","ref":"https://example.com/"}`. The API returns 204 whether accepted, rejected or sampled; this preserves legacy clients. Cross-origin, oversized (>2 KiB), invalid path or excessive per-isolate traffic is not written. The database schema and previous records are unchanged. See [analytics](analytics.md).

## GET /api/stats

Aggregates the selected rolling period (days 1–90, default 7). Response keys remain `days`, `totals`, `byDay`, `topPaths`, `topColos`, `topCountries`, `topRefs`, `uaSplit`, `botHits`. Most totals exclude bot-classified beacons; `uaSplit` includes all accepted hits. Query errors return a generic temporary-unavailability error, not database details.

## GET /api/colos.json

Static complete validated array of `code`, `name`, `city`, `country`, `cca2`, `region`, and paired `lat`/ `lon` when valid. Existing shape is unchanged.

## GET /api/colos.csv

Static complete inventory as CSV. Text fields are quoted and spreadsheet formula prefixes escaped. The browser can also export its filtered result.

## Static pages

| Path | Content |
| --- | --- |
| `/` | Geographic explorer, filters, visitor diagnostics and directory |
| `/c/<CODE>/` | Geographic detail and nearby listed locations |
| `/stats/` | Aggregate accepted pageview dashboard |
| `/sitemap.xml` | Home and all generated colo pages |
| `/robots.txt` | Crawler policy and sitemap |

Unknown pages return custom 404.
