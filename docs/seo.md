# Search and discovery

Globalnet exposes static HTML content so location discovery does not depend on JavaScript, API responses, a third-party crawler service or paid indexing tools.

## Search-visible URLs

- The root explorer and each validated, genuinely distinct `/c/<CODE>/` location page have one self-referencing canonical URL and unique, descriptive title and metadata.
- The XML sitemap contains exactly those preferred URLs. It is regenerated from the validated inventory; unverified dates and fabricated change frequencies are not included.
- Explore filters use URL parameters for sharing; those variants point to the canonical root explorer because they are different views of the same underlying directory. Filter URLs are not added to the sitemap.
- Traffic analytics and the custom 404 carry a `noindex, follow` HTML directive. Raw machine-readable APIs carry `X-Robots-Tag: noindex`. API-only Worker-first routing preserves existing dynamic APIs and attaches this header to the two static downloads without changing the asset responses, including for direct API deployments where static header metadata may not take effect. All unrelated static pages and assets remain asset-first. They remain accessible and are not blocked in robots.txt: crawlers need access to read the directives. Unknown paths retain an HTTP 404.
- robots.txt permits crawling and refers to the sitemap. Styles, scripts, and the favicon/social preview remain accessible.

## Metadata and previews

Each indexable page includes Open Graph and large-image social-card tags with absolute canonical and image URLs. The shared 1200×630 PNG depicts Globalnet's independent network atlas; it uses the site's public-domain map geometry and makes no location-status claims. The 64×64 first-party favicon reflects the site identity.

The home page supplies `WebSite` JSON-LD for the site name. Location pages include visible breadcrumbs and matching `BreadcrumbList` JSON-LD. Approximate geographic records are not presented as verified Cloudflare facility addresses or real-time operational facts. There are no fabricated ratings, reviews, organizations or availability claims.

## Verification

After generating the site, `npm run check` checks every location's canonical, unique titles/descriptions, structured data and sitemap membership. It also checks page indexing directives and static image dimensions. Validate real deployment statuses, canonical URLs, HTML and API indexing directives, favicon and image content types, and check mobile rendering before release.

The app remains static-first with first-party hashed CSS/JS, no external map tiles, user-triggered filtering and no extra runtime requests from SEO metadata. Real-world Core Web Vitals require field measurements; a local browser run does not prove search ranking or field performance.

## Optional owner follow-up

For each search engine's existing verified webmaster property, review its coverage report and submit `/sitemap.xml` if necessary. Use URL inspection for the root explorer and a representative mapped and unmapped detail page. No Search Console/Bing connection or submission is required for deployment and no ranking or indexing guarantee is implied.

References: [Google canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [Google indexing directives](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag), [site names](https://developers.google.com/search/docs/appearance/site-names), [breadcrumbs](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb), [Bing Webmaster Guidelines](https://www2.bing.com/webmasters/help/Webmaster-Guidelines-30fba23a), [web.dev Core Web Vitals](https://web.dev/articles/vitals), and [Cloudflare Workers static asset headers](https://developers.cloudflare.com/workers/static-assets/headers/).
