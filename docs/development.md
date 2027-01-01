# Development

Node.js 22 or later is required. Wrangler 4 or later is needed for local Worker and authorized deployment. No `npm install` is required.

```sh
npm run build
npm run check
npm run dev
```

`npm run build` fetches and validates the upstream inventory before recreating `dist/`. Its output reports the current derived location, country, region and mapped counts. `npm run check` operates offline on the generated output and verifies API shape, directory/map counts, generated pages, assets, links and Worker tests.

For browser evaluation, set `CHROME_PATH` to the Chrome executable if it is not at the default path:

```sh
CHROME_PATH=/usr/bin/google-chrome node scripts/check.mjs http://localhost:8787
```

The dependency-free Chrome DevTools check confirms map and directory counts, synchronized country filters, selection and zoom/reset, empty state, pagination, mobile widths, detail pages, API shape and custom 404. A local Worker should have mock/test D1, never production D1 for test writes. Real live browser navigation may record the normal existing pageview beacons.

## Deployment

`npm run deploy` publishes the already-generated assets and Worker via Wrangler. For an existing site, retain Worker name, custom domain, bindings and D1 history. Do not run new database provisioning or migrations for UI-only updates. Verify production asset MIME types, actual map interactions, the existing API contracts and Worker configuration after deployment.

First-time deployment of a separate environment can create its own D1 and apply the existing migrations using Wrangler, then supply that environment's database identifier in the config. Keep local test storage separate from the live instance.
