# Globalnet — Cloudflare Edge Network Explorer

**English** · [简体中文](README.zh-CN.md)

**Explore Cloudflare edge locations, understand the edge serving your request, and discover the geography of the internet.**

Independent, static-first network atlas for developers, network enthusiasts and researchers. Browse a community-maintained Cloudflare location inventory on an interactive world map, inspect geographic details and export the data.

[**Live demo**](https://globalnet.loc.cc/) · [Explore Asia Pacific](https://globalnet.loc.cc/?region=Asia+Pacific&selected=KUL) · [Traffic](https://globalnet.loc.cc/stats/) · [JSON API](https://globalnet.loc.cc/api/colos.json) · [Documentation](docs/README.md)

[![Globalnet map showing Asia Pacific and Kuala Lumpur selected](docs/media/explorer.webp)](https://globalnet.loc.cc/?region=Asia+Pacific&selected=KUL)

## Why Globalnet?

| Feature | What you can do |
| --- | --- |
| **Interactive world map** | Search, filter by country or region, zoom, pan, fit results and select locations. Missing coordinates are identified rather than guessed. |
| **Location directory** | Find city names, countries, location codes and regions; inspect location pages and nearby listed places. |
| **Connection diagnostics** | See the Cloudflare edge serving your request, visitor country code, HTTP protocol, TLS and positive TCP RTT when available. |
| **Share and export** | Copy a filtered view, download its CSV or use the full JSON and CSV datasets. |
| **Traffic overview** | Explore aggregate accepted pageviews, geographic metadata and bot classifications. |

- **Fast, lightweight:** static-generated HTML, native CSS and JavaScript, zero npm package dependencies and self-hosted map geometry.
- **Privacy-aware:** no application cookies, persistent visitor identifiers, third-party runtime map service or periodic probes.
- **Honest data:** counts come from the current validated inventory; geographic coordinates do not indicate physical facility addresses, routing proximity or live health.

Globalnet is **not affiliated with Cloudflare** and is not an uptime monitor. For official network information and incidents, use [Cloudflare Network](https://www.cloudflare.com/network/) and [Cloudflare Status](https://www.cloudflarestatus.com/).

## Quick start

Requires Git, Node.js 22+ and internet access to fetch the inventory. No npm dependency installation is required.

```sh
git clone https://github.com/LoveDoLove/globalnet.git
cd globalnet
npm run build
npm run check
```

For local Worker development, install Wrangler 4+ on your PATH. Initialize the **local** D1 database, then start the dev server:

```sh
wrangler d1 migrations apply DB --local
npm run dev
```

Open [http://localhost:8787](http://localhost:8787). See [development & deployment](docs/development.md) for browser regression checks and safe deployment to your own or an existing authorized Cloudflare environment.

## Documentation

| Guide | Description |
| --- | --- |
| [Usage guide](docs/usage.md) | Filters, map controls, diagnostics, shares and downloads |
| [API reference](docs/endpoints.md) | Public JSON/CSV and diagnostic/traffic endpoints |
| [Architecture](docs/architecture.md) | Static-first build, Workers Assets and D1 |
| [Data pipeline](docs/data-pipeline.md) | Validation, coordinate handling and attribution |
| [Analytics & privacy](docs/analytics.md) | Metrics, limits and what the app stores |
| [Development & deployment](docs/development.md) | Local setup, checks and deployment safety |
| [Whitepaper](docs/whitepaper.md) | Design decisions and boundaries |
| [Contributing & discovery](docs/contributing.md) | Issue reports, contributions and project visibility |

## Data sources

- Inventory: [Netrvin/cloudflare-colo-list](https://github.com/Netrvin/cloudflare-colo-list), fetched and validated at build time.
- Map geometry: [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), public-domain 1:110m land data.
- Runtime request metadata: [Cloudflare Workers Request API](https://developers.cloudflare.com/workers/runtime-apis/request/).

If you find Globalnet useful, star the repository or share the live explorer with someone who works on networks.
