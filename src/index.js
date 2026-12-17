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
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (path === "/api/whereami") {
      const ip = req.headers.get("cf-connecting-ip") || "";
      const colo = req.cf?.colo || "";
      const loc = req.cf?.country || "";
      console.log(JSON.stringify({ event: "whereami", colo, country: loc }));
      return json({ ip, colo, country: loc });
    }

    if (path === "/api/hit" && req.method === "POST") {
      // Pageview beacon: one insert per call. Counts are raw rows and are not deduplicated.
      let body = {};
      try {
        body = await req.json();
      } catch {}
      const ua = req.headers.get("user-agent") || "";
      const p = String(body.path || "/").slice(0, 200);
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
            refHost(String(body.ref || "")),
            cls,
            isBot
          )
          .run();
      } catch (e) {
        console.log(JSON.stringify({ event: "hit_error", message: String(e).slice(0, 200) }));
      }
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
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
      } catch (e) {
        return json({ error: String(e).slice(0, 300) }, 500);
      }
    }

    return env.ASSETS.fetch(req);
  },
};
