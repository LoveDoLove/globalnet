# Data pipeline

`scripts/build.mjs` turns one upstream JSON file into every static file on the site. There is no database of colos and no hand-maintained list.

## Source

The build fetches this file on every run:

	https://raw.githubusercontent.com/Netrvin/cloudflare-colo-list/main/DC-Colos.json

The file is an object keyed by colo code. Most values have these fields:

| Field | Example | Meaning |
| --- | --- | --- |
| `name` | `Annaba, Algeria` | City and country, as written upstream |
| `city` | `Annabah` | City name |
| `country` | `Algeria` | Country name |
| `cca2` | `DZ` | ISO 3166-1 alpha-2 country code |
| `region` | `Africa` | Region label from upstream |
| `lat` | `36.822201` | Latitude in degrees |
| `lon` | `7.80917` | Longitude in degrees |

Upstream fields are sometimes missing. The build normalizes each record:

- `city` falls back to the first comma-separated part of `name` (4 records).
- `country` falls back to the English region name for `cca2` via `Intl.DisplayNames` (5 records).
- `cca2` falls back to a reverse lookup of that same display-name table, so `Kosovo` resolves to `XK` (1 record).
- `lat` and `lon` are kept only when both are present. 36 records have no coordinates; those records omit both fields from `/api/colos.json` and are left off the map and out of nearest lists.

The build adds the key as `code`. The upstream file is the only network call the build makes. If the fetch fails, the build stops and `dist/` is left as it was.

Current counts: 346 colos, 136 countries, 9 region labels, 310 colos with coordinates. The region labels are free text from upstream and do not match a fixed list. For example, `India` appears under `Asia Pacific` and `Turkey` under `Europe`.

## What the build writes

The build deletes `dist/` and writes these files:

| File | Content |
| --- | --- |
| `dist/index.html` | Map, search box, region select, and a table with one row per colo |
| `dist/c/<CODE>/index.html` | One page per colo: 346 files |
| `dist/api/colos.json` | All 346 records, indented with 2 spaces |
| `dist/stats/index.html` | Stats dashboard that calls `/api/stats` |
| `dist/404.html` | Not-found page |
| `dist/sitemap.xml` | The home page and all 346 colo pages (347 URLs) |
| `dist/robots.txt` | `Allow: /` and the sitemap URL |

The build prints `built 346 colo pages + index + map + api` when it finishes.

Every HTML page shares the same head and style block. The head sets the title, a meta description, and a canonical URL that starts with `https://globalnet.loc.cc`. The style block sets CSS variables for a dark theme, and a `prefers-color-scheme: light` block overrides them for light mode. Each page ends with the same footer and one inline script that sends the pageview beacon. See [analytics.md](analytics.md).

## Map

The map is an inline SVG with a `viewBox` of `0 0 1000 400`. It uses an equirectangular projection clipped to latitude 84 in the north and latitude -56 in the south:

	x = (lon + 180) / 360 * 1000
	y = (84 - lat) / (84 - (-56)) * 400

Each colo with coordinates becomes an `<a href="/c/<CODE>/" class="p">` that wraps a circle of radius 3.2. The `<title>` inside the circle shows the city and code. Hovering a dot enlarges it and changes its fill. The grid is 7 vertical lines and 4 horizontal lines.

## Colo pages

Each colo page shows the code, city, country with its `cca2`, region, and coordinates with an OpenStreetMap link and a link to `/api/colos.json`. A colo without coordinates shows `Not available upstream` instead. Below that are two lists:

- **Nearest colos.** The 5 closest colos with coordinates, sorted by distance. Distance uses the Haversine formula with an Earth radius of 6371 km, rounded to whole kilometers. The colo itself is excluded. A colo without coordinates gets a one-line note instead of this list.
- **Other colos in the same country.** All other colos with the same `cca2`. The heading is omitted when the country has only one colo.

The nearest list has one row for each of the 5 colos. The same-country list can be empty, which makes the `ul.near` item count 5 for single-colo countries and more than 5 otherwise.

## Home page script

The home page table has one `<tr>` per colo with a `data-r` attribute holding the region. Two controls filter the rows:

- The text input `#q` hides rows whose text does not contain the lowercased input. The match covers code, city, country, and region.
- The select `#r` hides rows whose `data-r` differs from the selected region.

Both filters apply together. A second inline script calls `/api/whereami`, writes `You appear to be in <COLO> (country <CC>)` into `#wa`, and adds the class `me` to that colo's map link. When the call fails, the page shows `Could not determine your colo.`
