# Globalnet: an independent network explorer

Globalnet makes community-sourced edge geography easier to explore while maintaining a clear separation between three kinds of evidence.

1. **Inventory** — build-time facts from a validated community-maintained dataset, including known country, region and coordinate fields. Derived counts are complete for that snapshot only.
2. **Request diagnostics** — request-specific Cloudflare metadata such as serving edge, visitor country code, HTTP protocol, TLS and optional TCP RTT. The serving edge is not a visitor's physical location; geographic distance is not latency.
3. **Operational status** — official Cloudflare network and status pages. Our inventory never asserts current availability or monitors the network.

The explorer uses a public-domain, self-hosted land outline and equirectangular marker projection. Search and filters control both the map and a paginated directory. Missing coordinates remain visible in the directory and are never synthesized. Detail pages compare geographically nearby listed locations using great-circle distances. Export and sharing use the same normalized data.

The implementation is static-first, vanilla browser code with no package dependencies, external tile renderer or polling service. A minimal Cloudflare Worker preserves the request diagnostic and aggregate-traffic API, and existing D1 history is maintained. Input limits and a best-effort per-isolate budget constrain new analytics writes without adding another dependency. No claims are made about global availability, unique visitors, bandwidth or network routing beyond verified data.

See [architecture](architecture.md), [data pipeline](data-pipeline.md), [analytics](analytics.md), and [API reference](endpoints.md).
