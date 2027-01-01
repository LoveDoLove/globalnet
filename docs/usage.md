# Using Globalnet

[Open the explorer](https://globalnet.loc.cc/) with no account or setup required.

## Explore locations

1. Search by city, country, country code, edge code or region. Combine the search with country and region selectors.
2. The map automatically fits mapped matching locations; **Mapped only** excludes records without coordinates. Each region option shows mapped/total counts for the current snapshot.
3. Click a map marker to select it. Alternatively, use a keyboard-accessible directory code link for details or **Locate** to focus the selected location and zoom.
4. Use **+**, **−**, arrow controls (where displayed), mouse drag, **Fit**, and **Reset** to navigate. Reset changes only the viewport; **Clear** removes filters and starts over.
5. Paginate results with Previous/Next.

### Why can a location be listed but not mapped?

The upstream inventory contains some locations without coordinate pairs. They remain in the directory and cannot be positioned accurately. The explorer explains when filters produce zero mapped records; for example the inventory may classify mainland China as Asia separately from Asia Pacific. Those are source labels, not an exhaustive geographic classification. We never invent a location.

## Understand your connection

The connection panel reports Cloudflare's metadata for the current diagnostic request: serving edge, visitor country code, protocol, TLS and positive TCP RTT (when available). **Refresh** makes another request. If the serving edge exists in the inventory, **Locate serving edge** clears filters and selects it.

The serving edge is not proof of your physical location or the nearest node geographically. TCP RTT is not a download-speed benchmark. Coordinates describe approximate geography, not confirmed facility addresses. [Official service status](https://www.cloudflarestatus.com/) is separate.

## Share or download

- **Copy view link** preserves search, region, country, mapped-only and selection in the URL, even with an empty result.
- **Copy link** on a selection or detail page copies that location's permalink.
- **CSV** downloads the filtered records, not only the current page.
- **JSON (all)** links to the complete dataset. See the [API reference](endpoints.md) for full CSV and dynamic endpoints.

## Traffic

[Traffic](https://globalnet.loc.cc/stats/) supports 7-, 30- and 90-day windows. It shows aggregate accepted pageviews, not unique visitors or measured network traffic. [Read the analytics and privacy details](analytics.md).

There is no periodic health probing, external map service, or monitoring schedule in Globalnet.
