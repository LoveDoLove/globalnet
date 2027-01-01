# Architecture

Globalnet is a zero-dependency, static-first app.

- `scripts/build.mjs` fetches the community inventory, validates it and generates the site. `scripts/data.mjs` handles normalization, projection and exports.
- `data/natural-earth-land.path` is the self-hosted public-domain projected land outline.
- `public/style.css`, `public/explore.js`, `public/core.js`, and `public/stats.js` are content-hashed first-party assets. Browser-side filters act on the rendered directory and map without additional API calls.
- `src/index.js` handles the existing diagnostic and analytics endpoints. Only `/api/*` routes run the Worker first, preserving the dynamic endpoints and adding a search indexing header to the two raw inventory downloads without altering their asset responses. All non-API static HTML and assets remain asset-first.
- `migrations/0001_init.sql` is the existing D1 schema. No new binding, migration, cron, polling service or runtime map dependency is required.
- `wrangler.jsonc` retains the existing Worker, custom domain and D1 identifier.

The explorer and detail pages render useful content without JavaScript. When scripts run, the explorer can select and locate entries, zoom/pan/reset/fit, paginate, filter and export. The homepage makes one initial connection diagnostic request (refresh is explicit); every page submits its existing first-party beacon. The traffic page fetches aggregate statistics on demand by selected period. Official status is a separate outbound link; inventory markers never imply availability.
