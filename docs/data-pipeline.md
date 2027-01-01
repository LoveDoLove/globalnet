# Data pipeline

Every build fetches the community [DC-Colos.json](https://github.com/Netrvin/cloudflare-colo-list) source over HTTPS. It validates the response, limits its size, rejects invalid or duplicate location codes, normalizes known strings, and accepts only finite paired coordinates in valid latitude/longitude ranges. Missing coordinates are omitted instead of fabricated. Country and region counts use the known fields and are not hard-coded.

## Output

- `dist/index.html`: explorer with a complete static directory, synchronized map/filter controls and pagination when JavaScript runs.
- `dist/c/<CODE>/index.html`: one location page per validated code.
- `dist/api/colos.json`: the original API array shape; all records included.
- `dist/api/colos.csv`: complete CSV export with spreadsheet-formula protection for text fields.
- `dist/stats/index.html`: first-party traffic dashboard.
- `dist/assets/`: content-hashed CSS and JavaScript, shared location map SVG.
- `dist/sitemap.xml` and `dist/robots.txt`: generated canonical inventory URLs and crawler policy.
- `dist/favicon.png` and `dist/social-card.png`: first-party brand assets; `dist/_headers`: static API indexing directive for Wrangler asset deployments, with selective Worker-first routing guaranteeing the directive on raw downloads. See [SEO](seo.md).

The build date, counts, coordinate coverage and unknown coordinates are visible in the explorer. Map markers are pointer targets; the directory supplies equivalent keyboard-accessible detail links and Locate buttons, which focus the selected-location panel. Copy view link feedback remains visible even for an empty result and resets when a filter or selection changes. Region options show how many listed locations have coordinates. Selecting a filter fits its mapped results; when none are mapped, the map explains why the directory still contains records. Upstream inventory may not be complete/current and is not an operational status feed.

## Map projection and attribution

The land outline in [data/natural-earth-land.path](../data/natural-earth-land.path) is derived from the [Natural Earth 1:110m land GeoJSON](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson) ([public-domain terms](https://www.naturalearthdata.com/about/terms-of-use/)). Longitude -180…180 maps to x=0…1000 and latitude 90…-90 maps to y=0…500. The path is rounded to a tenth of a projection unit. The same projection positions markers; no external tile service is loaded. Distances use the haversine great-circle formula; they are not network RTT or routing distances.
