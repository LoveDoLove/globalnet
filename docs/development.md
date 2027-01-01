# Development

Node.js 22 or later is required. Wrangler 4 or later is needed for local Worker and authorized deployment. No `npm install` is required.

```sh
npm run build
npm run check
wrangler d1 migrations apply DB --local
npm run dev
```

`npm run build` fetches and validates the upstream inventory before recreating `dist/`. Its output reports the current derived location, country, region and mapped counts. `npm run check` operates offline on the generated output and verifies API shape, directory/map counts, generated pages, assets, links and Worker tests.

The checked-in database binding and custom domain identify the original deployment. Local D1 storage is separate; do not pass `--remote` or use production D1 when developing. See [Cloudflare's local D1 guide](https://developers.cloudflare.com/d1/best-practices/local-development/).

With the dev server running in one terminal, run the browser regression in another. For browser evaluation, set `CHROME_PATH` to the Chrome executable if it is not at the default path:

```sh
CHROME_PATH=/usr/bin/google-chrome node scripts/check.mjs http://localhost:8787
```

The dependency-free Chrome DevTools check confirms map and directory counts, synchronized country/region filters, automatic fit, selection and zoom/reset, empty state and share feedback, pagination, mobile widths, detail pages, API shape and custom 404. A local Worker should have mock/test D1, never production D1 for test writes. Real live browser navigation may record the normal existing pageview beacons.

## Deployment

`npm run deploy` publishes the already-generated assets and Worker via Wrangler. For an existing site, retain Worker name, custom domain, bindings and D1 history. Do not run new database provisioning or migrations for UI-only updates. Verify production asset MIME types, actual map interactions, the existing API contracts and Worker configuration after deployment.

### First deployment in your own Cloudflare account

The following commands create a separate D1 resource in **your** account; they are not required for local work or existing deployments.

1. Authenticate with your own Cloudflare account (`wrangler login`) and create a database with `wrangler d1 create globalnet-analytics`.
2. Replace the database name and ID in `wrangler.jsonc` with your newly created resource, keeping binding name `DB`. Choose your own Worker name and remove or replace the custom-domain route with a domain you control. The static-asset binding must remain `ASSETS`. Set the `SITE` constant in `scripts/build.mjs` to your public origin so canonical URLs, social metadata, sitemap and robots.txt reference your site. Adapt the branded image if publishing under a different site identity.
3. Apply the existing migration to that newly provisioned database only: `wrangler d1 migrations apply DB --remote`. Confirm the selected account and database before executing this remote command.
4. Review the config and regenerate assets with `npm run build`, run `npm run check`, then use `npm run deploy`.
5. Verify the public explorer, API responses, assets' content types, and expected bindings. Use the original project's known-good version/rollback process for an existing authorized deployment.

No extra services, scheduled jobs or application secrets are required by this project. Wrangler credentials belong in your own authenticated CLI/session, never in the repository.
