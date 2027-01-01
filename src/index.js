// Dynamic endpoints: visitor colo trace, pageview beacon, stats, and static assets for everything else.
const BOT_RE = /bot|crawler|spider|crawling|slurp|bingpreview|facebookexternalhit|headless|curl|wget|python-requests|go-http-client|okhttp/i;

function uaClass(ua) {
  if (!ua) return "none";
  if (BOT_RE.test(ua)) return "bot";
  if (/Edg\//.test(ua)) return "edge";
  if (/OPR\/|Opera/.test(ua)) return "opera";
  if (/Firefox\//.test(ua)) return "firefox";
  if (/Chrome\//.test(ua)) return "chrome";
  if (/Safari\//.test(ua)) return "safari";
  return "other";
}

function refHost(ref) {
  if (!ref) return "";
  try {
    return new URL(ref).hostname.slice(0, 100);
  } catch {
    return "";
  }
}

const json = (body, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });

// Best-effort per-isolate budget: protects D1 from accidental loops and floods
// without adding a service or persistent visitor identifier. Not a global limiter.
let windowStart = 0;
let writes = 0;
const clients = new Map();
function allowBeacon(req) {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== windowStart) { windowStart = minute; writes = 0; clients.clear(); }
  if (writes >= 120) return false;
  // Only a short-lived, non-logged hash is used; no IP is stored in D1.
  let hash = 2166136261;
  for (const c of (req.headers.get("cf-connecting-ip") || "unknown")) { hash ^= c.charCodeAt(0); hash = Math.imul(hash, 16777619); }
  const count = clients.get(hash) || 0;
  if (count >= 12) return false;
  writes++;
  clients.set(hash, count + 1);
  return true;
}

async function readBeacon(req) {
  if (!req.body) return {};
  const advertised = Number(req.headers.get("content-length") || 0);
  if (advertised > 2048) return null;
  const reader = req.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 2048) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const value = JSON.parse(new TextDecoder().decode(bytes));
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch { return null; } finally { reader.releaseLock(); }
}

const noContent = () => new Response(null, { status: 204, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    // API requests are routed through the Worker first; all unrelated pages and assets stay asset-first.
    // Preserve cache metadata, status and streaming body; add noindex for crawlers.
    if (["/api/colos.json", "/api/colos.csv"].includes(path)) {
      const response = await env.ASSETS.fetch(req);
      const headers = new Headers(response.headers);
      headers.set("x-robots-tag", "noindex");
      return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
    }

    if (path === "/api/whereami") {
      // Preserve the existing API fields. The interface displays only edge and
      // request metadata, never the address or an inferred physical location.
      const cf = req.cf || {};
      const ip = req.headers.get("cf-connecting-ip") || "";
      const colo = typeof cf.colo === "string" && /^[A-Z]{3}$/.test(cf.colo) ? cf.colo : "";
      const country = typeof cf.country === "string" && /^[A-Z]{2}$/.test(cf.country) ? cf.country : "";
      const protocol = typeof cf.httpProtocol === "string" ? cf.httpProtocol.slice(0, 24) : "";
      const tls = typeof cf.tlsVersion === "string" ? cf.tlsVersion.slice(0, 24) : "";
      const rttMs = Number.isFinite(cf.clientTcpRtt) && cf.clientTcpRtt >= 0 ? Math.round(cf.clientTcpRtt) : null;
      return json({ ip, colo, country, protocol, tls, rttMs });
    }

    if (path === "/api/hit" && req.method === "POST") {
      // Reject cross-origin or oversized payloads before D1. Existing valid
      // beacon clients retain the same 204 response, including sampled hits.
      const origin = req.headers.get("origin");
      if ((origin && origin !== url.origin) || req.headers.get("sec-fetch-site") === "cross-site") return noContent();
      const body = await readBeacon(req);
      if (!body) return noContent();
      const p = typeof body.path === "string" ? body.path : "/";
      if (!/^\/(?:stats\/?|c\/[A-Z]{3}\/?)?$/.test(p) || !allowBeacon(req)) return noContent();
      const ua = (req.headers.get("user-agent") || "").slice(0, 512);
      const cls = uaClass(ua);
      const isBot = cls === "bot" ? 1 : 0;
      try {
        await env.DB.prepare(
          "INSERT INTO hits (ts, path, colo, country, ref_host, ua_class, is_bot) VALUES (?, ?, ?, ?, ?, ?, ?)"
        )
          .bind(
            Math.floor(Date.now() / 1000),
            p,
            String(req.cf?.colo || "").slice(0, 8),
            String(req.cf?.country || "").slice(0, 8),
            refHost(typeof body.ref === "string" ? body.ref : ""),
            cls,
            isBot
          )
          .run();
      } catch {
        console.log(JSON.stringify({ event: "hit_error" }));
      }
      return noContent();
    }

    if (path === "/api/stats") {
      const days = Math.min(Math.max(parseInt(url.searchParams.get("days") || "7", 10) || 7, 1), 90);
      const since = Math.floor(Date.now() / 1000) - days * 86400;
      try {
        const [totals, byDay, topPaths, topColos, topCountries, topRefs, uaSplit, bots] = await Promise.all([
          env.DB.prepare(
            "SELECT COUNT(*) AS pv, COUNT(DISTINCT path) AS paths FROM hits WHERE ts >= ? AND is_bot = 0"
          ).bind(since).first(),
          env.DB.prepare(
            "SELECT date(ts, 'unixepoch') AS day, COUNT(*) AS pv, COUNT(DISTINCT path) AS paths FROM hits WHERE ts >= ? AND is_bot = 0 GROUP BY day ORDER BY day DESC"
          ).bind(since).all(),
          env.DB.prepare(
            "SELECT path, COUNT(*) AS pv FROM hits WHERE ts >= ? AND is_bot = 0 GROUP BY path ORDER BY pv DESC LIMIT 25"
          ).bind(since).all(),
          env.DB.prepare(
            "SELECT colo, COUNT(*) AS pv FROM hits WHERE ts >= ? AND is_bot = 0 GROUP BY colo ORDER BY pv DESC LIMIT 25"
          ).bind(since).all(),
          env.DB.prepare(
            "SELECT country, COUNT(*) AS pv FROM hits WHERE ts >= ? AND is_bot = 0 GROUP BY country ORDER BY pv DESC LIMIT 25"
          ).bind(since).all(),
          env.DB.prepare(
            "SELECT ref_host, COUNT(*) AS pv FROM hits WHERE ts >= ? AND is_bot = 0 AND ref_host != '' GROUP BY ref_host ORDER BY pv DESC LIMIT 25"
          ).bind(since).all(),
          env.DB.prepare(
            "SELECT ua_class, COUNT(*) AS pv FROM hits WHERE ts >= ? GROUP BY ua_class ORDER BY pv DESC"
          ).bind(since).all(),
          env.DB.prepare("SELECT COUNT(*) AS n FROM hits WHERE ts >= ? AND is_bot = 1").bind(since).first(),
        ]);
        const dayRows = (byDay.results || []).slice().reverse();
        return json({
          days,
          totals: totals || { pv: 0, paths: 0 },
          byDay: dayRows,
          topPaths: topPaths.results || [],
          topColos: topColos.results || [],
          topCountries: topCountries.results || [],
          topRefs: topRefs.results || [],
          uaSplit: uaSplit.results || [],
          botHits: bots?.n || 0,
        });
      } catch {
        console.log(JSON.stringify({ event: "stats_error" }));
        return json({ error: "Traffic statistics are temporarily unavailable." }, 500);
      }
    }

    return env.ASSETS.fetch(req);
  },
};
