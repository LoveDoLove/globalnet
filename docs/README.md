# Documentation

Start with the [README](../README.md) for an overview.

| Document | Purpose | Language |
| --- | --- | --- |
| [whitepaper.md](whitepaper.md) | Vision, design principles, architecture, technical design, and roadmap | English |
| [whitepaper.zh-CN.md](whitepaper.zh-CN.md) | Same whitepaper | 简体中文 |
| [architecture.md](architecture.md) | Components, request flow, and file layout | English |
| [data-pipeline.md](data-pipeline.md) | Data source, record fields, and the pages the build generates | English |
| [analytics.md](analytics.md) | Pageview storage, bot filter, stats queries, and privacy | English |
| [endpoints.md](endpoints.md) | HTTP API reference | English |
| [development.md](development.md) | Setup, build, deploy, local dev, and the browser check | English |

## How to update a page

- `README.md` and `README.zh-CN.md` describe the site to visitors and to GitHub search. Keep the feature list and the quick start in sync with the code.
- The whitepaper explains why the project is built this way. Update it when a design decision changes, not for every code change.
- `architecture.md`, `data-pipeline.md`, `analytics.md`, and `endpoints.md` are reference pages. Update them in the same commit as the code they describe.
- `development.md` is a how-to. Every command in it must run as written.

Counts in the docs come from `dist/api/colos.json` and the build. If you change the data source or the build, run `npm run build`, then `node scripts/check.mjs`; the check fails when the docs' numbers and the site disagree.
