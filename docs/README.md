# Documentation

Start with the [README](../README.md) for an overview.

| Document | Purpose | Language |
| --- | --- | --- |
| [usage.md](usage.md) | Search, map controls, diagnostics, sharing and traffic | English |
| [contributing.md](contributing.md) | Feedback, contribution and discoverability | English |
| [whitepaper.md](whitepaper.md) | Vision, design principles, architecture, technical design, and roadmap | English |
| [whitepaper.zh-CN.md](whitepaper.zh-CN.md) | Same whitepaper | 简体中文 |
| [architecture.md](architecture.md) | Components, request flow, and file layout | English |
| [data-pipeline.md](data-pipeline.md) | Data source, record fields, and the pages the build generates | English |
| [analytics.md](analytics.md) | Pageview storage, bot filter, stats queries, and privacy | English |
| [endpoints.md](endpoints.md) | HTTP API reference | English |
| [seo.md](seo.md) | Canonical URLs, crawl policy, metadata and indexing verification | English |
| [development.md](development.md) | Setup, build, deploy, local dev, and the browser check | English |

## How to update a page

- `README.md` and `README.zh-CN.md` describe the site to visitors and to GitHub search. Keep the feature list and the quick start in sync with the code.
- The whitepaper explains why the project is built this way. Update it when a design decision changes, not for every code change.
- `architecture.md`, `data-pipeline.md`, `analytics.md`, and `endpoints.md` are reference pages. Update them in the same commit as the code they describe.
- `development.md` is a how-to. Every command in it must run as written.

Inventory counts are derived from the current build, not hard-coded in documentation. Run `npm run build` and `npm run check`, then the browser check.
