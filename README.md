# Globalnet

**English** | [简体中文](README.zh-CN.md)

[**Explore Globalnet →**](https://globalnet.loc.cc)

Globalnet is an independent, static-first explorer of Cloudflare edge locations. It turns a community-maintained location inventory into a searchable geographic directory, location detail pages, and a request-specific connection diagnostic. It is not an official Cloudflare service or a live availability monitor.

## Explore

- **Geographic map:** self-hosted Natural Earth land outlines, valid coordinate markers, synchronized region/country/search filters, selection, zoom, fit and reset. Unmapped records remain searchable.
- **Location directory:** search by city, country, ISO code, IATA-style edge code or region, with accessible controls and pagination. Copy a filtered view or export its CSV; the complete inventory is available as JSON and CSV.
- **Your connection:** actual serving edge, visitor country code, HTTP protocol and TLS version supplied by Cloudflare; client TCP RTT when available. Routing is not physical location or guaranteed geographic proximity.
- **Location pages:** region, country, coordinates when known and up to five geographically nearby locations with great-circle distances, not latency measurements.
- **Traffic:** first-party aggregate accepted pageviews, distinct paths and bot classifications at [/stats/](https://globalnet.loc.cc/stats/). No cookies, background probes, recurring network polling or third-party runtime map service.

Inventory counts and the snapshot date are computed from the validated upstream data at build time, not hard-coded. See [Cloudflare network](https://www.cloudflare.com/network/) for official information and [Cloudflare Status](https://www.cloudflarestatus.com/) for live service health.

## Architecture

- Node.js 22+, vanilla HTML/CSS/JS, zero package dependencies.
- Generated pages and self-hosted assets served through Cloudflare Workers Assets.
- Minimal Worker supplies the existing diagnostic and analytics APIs.
- Existing D1 stores accepted pageview records; no schema change is required.

## Quick start

Requires Node.js 22+ and Wrangler 4+ for the local Worker and deployment.

```sh
npm run build
npm run check
npm run dev
CHROME_PATH=/usr/bin/google-chrome node scripts/check.mjs http://localhost:8787
```

For an existing authorized Cloudflare Worker, deploy after building with `npm run deploy`. Do not create or replace the existing D1 database for a UI release. First-time deployment and local test details are in [docs/development.md](docs/development.md).

## Data & documentation

- Community inventory: [Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list).
- Made with [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), public-domain 1:110m land geometry.
- [HTTP API reference](docs/endpoints.md), [data pipeline](docs/data-pipeline.md), [architecture](docs/architecture.md), [analytics & privacy](docs/analytics.md), [development](docs/development.md), [whitepaper](docs/whitepaper.md).
