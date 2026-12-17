// Deterministic end-to-end check against the live site in real Chrome (headless, CDP over WebSocket).
// Usage: node scripts/check.mjs [baseUrl]
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const BASE = process.argv[2] || "https://globalnet.loc.cc";
const PORT = 9333;
const api = await (await fetch(BASE + "/api/colos.json")).json();
const N = api.length;
const mapped = api.filter((c) => typeof c.lat === "number" && typeof c.lon === "number").length;
const hasText = (c, q) => [c.code, c.city, c.country, c.region].join(" ").toLowerCase().includes(q);
const chrome = spawn("/usr/bin/google-chrome", [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
  `--remote-debugging-port=${PORT}`, "--user-data-dir=/tmp/gn-check-profile", "about:blank",
], { stdio: "ignore" });

const cleanup = () => { try { chrome.kill("SIGKILL"); } catch {} };
process.on("exit", cleanup);

async function getWsUrl() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(200);
  }
  throw new Error("chrome CDP not reachable");
}

const ws = new WebSocket(await getWsUrl());
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0;
const pending = new Map();
const events = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
  else events.push(msg);
};
const send = (method, params = {}) => new Promise((res, rej) => {
  const n = ++id;
  pending.set(n, (m) => (m.error ? rej(new Error(method + ": " + m.error.message)) : res(m.result)));
  ws.send(JSON.stringify({ id: n, method, params }));
});

const evalJs = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error("JS error: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
  return r.result.value;
};

async function goto(url) {
  events.length = 0;
  await send("Page.navigate", { url });
  for (let i = 0; i < 100; i++) {
    await sleep(150);
    const rs = await evalJs("document.readyState");
    if (rs === "complete") return;
  }
  throw new Error("timeout loading " + url);
}

await send("Page.enable");
await send("Runtime.enable");
await send("Network.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
// Headless Chrome's default UA contains "HeadlessChrome", which the site's bot filter rightly excludes.
// Present a normal desktop Chrome UA so the beacon path is exercised the way a real visitor would.
await send("Emulation.setUserAgentOverride", {
  userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  acceptLanguage: "en-US,en;q=0.9",
});

const results = [];
const check = (name, pass, detail) => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}  — ${detail}`);
};

// --- 1. home page renders ---
await goto(BASE + "/");
await sleep(800);
const home = await evalJs(`(() => ({
  title: document.title,
  dots: document.querySelectorAll(".map a.p").length,
  rows: document.querySelectorAll("#t tr").length,
  whereami: document.getElementById("wa").textContent,
  me: !!document.querySelector(".map a.me"),
  beacon: [...document.scripts].some(s => s.textContent.includes("sendBeacon")),
  cookie: document.cookie,
  external: [...document.scripts].filter(s => s.src).length + document.querySelectorAll("link").length
    + performance.getEntriesByType("resource").filter(e => new URL(e.name).origin !== location.origin).length,
  externalList: [...document.scripts].filter(s => s.src).map(s => s.src)
    .concat(performance.getEntriesByType("resource").map(e => e.name).filter(n => new URL(n).origin !== location.origin)),
}))()`);
check("home: one map dot per mapped colo", home.dots === mapped, `dots=${home.dots} mapped=${mapped}`);
check("home: one table row per colo", home.rows === N, `rows=${home.rows} colos=${N}`);
check("home: whereami resolved", /You appear to be in [A-Z]{3}/.test(home.whereami), home.whereami.trim());
check("home: visitor colo highlighted on map", home.me, `me=${home.me}`);
check("home: beacon injected", home.beacon, `beacon=${home.beacon}`);
// Cloudflare may inject its own Web Analytics script at the edge (static.cloudflareinsights.com)
// when the zone has it on. The site itself loads no external assets, so allow only that host here.
const allowedExternal = (u) => u.startsWith("https://static.cloudflareinsights.com/");
const siteExternal = home.externalList.filter((u) => !allowedExternal(u));
check("home: no cookies, no external requests", home.cookie === "" && siteExternal.length === 0,
  `cookie="${home.cookie}" external=${home.external} siteExternal=${JSON.stringify(siteExternal)}`);

// --- 2. filter interaction ---
const filtered = await evalJs(`(() => {
  const q = document.getElementById("q");
  q.value = "Hong"; q.dispatchEvent(new Event("input"));
  const vis = [...document.querySelectorAll("#t tr")].filter(r => r.style.display !== "none");
  const out = { n: vis.length, text: vis.map(r => r.textContent.trim()).join(" | ") };
  q.value = ""; q.dispatchEvent(new Event("input"));
  const r = document.getElementById("r"); r.value = "Asia"; r.dispatchEvent(new Event("change"));
  out.region = [...document.querySelectorAll("#t tr")].filter(x => x.style.display !== "none").length;
  r.value = ""; r.dispatchEvent(new Event("change"));
  return out;
})()`);
const expectHong = api.filter((c) => hasText(c, "hong")).length;
const expectAsia = api.filter((c) => c.region === "Asia").length;
check("filter: 'Hong' shows matching rows only", filtered.n === expectHong, `n=${filtered.n} expected=${expectHong} :: ${filtered.text}`);
check("filter: region=Asia shows matching rows only", filtered.region === expectAsia && expectAsia < N, `n=${filtered.region} expected=${expectAsia}`);

// --- 3. click map dot navigates ---
await evalJs(`document.querySelector('.map a[data-code="HKG"]').dispatchEvent(new MouseEvent("click", {bubbles:true}))`);
await sleep(1200);
const hkg = await evalJs(`({ url: location.pathname, h1: document.querySelector("h1")?.textContent, near: document.querySelectorAll("ul.near li").length, text: document.body.textContent })`);
check("map click: navigates to /c/HKG/", hkg.url === "/c/HKG/", `url=${hkg.url}`);
check("colo page: heading + nearest list", /Hong Kong/.test(hkg.h1 || "") && hkg.near >= 5, `h1="${hkg.h1}" nearItems=${hkg.near}`);
check("colo page: no undefined or NaN", !/undefined|NaN/.test(hkg.text), "HKG page text clean");

// --- 4. beacon actually lands in D1 (real browser navigation from above should have fired one) ---
await sleep(1500);
const stats1 = await (await fetch(BASE + "/api/stats?days=7")).json();
check("analytics: real browser beacon recorded", stats1.totals.pv >= 1 && stats1.topPaths.some((p) => p.path === "/c/HKG/"), `pv=${stats1.totals.pv} paths=${JSON.stringify(stats1.topPaths)}`);
check("analytics: visitor colo recorded", stats1.topColos.length > 0, JSON.stringify(stats1.topColos));
check("analytics: bots separated", stats1.botHits >= 0 && stats1.uaSplit.some((u) => u.ua_class === "chrome"), `botHits=${stats1.botHits} ua=${JSON.stringify(stats1.uaSplit)}`);

// --- 5. stats page renders live tables ---
await goto(BASE + "/stats/");
await sleep(1200);
const st = await evalJs(`({ tables: document.querySelectorAll("#app table").length, text: document.getElementById("app").textContent.slice(0, 200), h2: [...document.querySelectorAll("#app h2")].map(h=>h.textContent) })`);
check("stats page: renders tables from API", st.tables >= 2 && /pageviews/.test(st.text), `tables=${st.tables} h2=${JSON.stringify(st.h2)}`);

// --- 6. API + 404 ---
const incomplete = api.filter((c) => !c.code || !c.name || !c.city || !c.country || !c.cca2 || !c.region
  || (c.lat === undefined) !== (c.lon === undefined));
check("api: colos.json records complete", Array.isArray(api) && incomplete.length === 0, `len=${N} incomplete=${incomplete.length}`);
const r404 = await fetch(BASE + "/definitely-not-here");
const t404 = await r404.text();
check("404: custom page served", r404.status === 404 && t404.includes("Back to all colos"), `status=${r404.status}`);
const waRes = await fetch(BASE + "/api/whereami");
const wa = await waRes.json();
check("whereami: returns colo", !!wa.colo && !!wa.country, JSON.stringify({ colo: wa.colo, country: wa.country }));
const statsRes = await fetch(BASE + "/api/stats?days=7");
const hitRes = await fetch(BASE + "/api/hit", { method: "POST", headers: { "user-agent": "curl/8.0" }, body: "{}" });
const noStore = [waRes, statsRes, hitRes].map((r) => r.headers.get("cache-control"));
check("api: responses set cache-control no-store", hitRes.status === 204 && noStore.every((v) => v === "no-store"),
  `status=${hitRes.status} headers=${JSON.stringify(noStore)}`);

// --- 6b. colo without coordinates still renders cleanly ---
const noCoord = api.find((c) => c.lat === undefined);
if (noCoord) {
  await goto(BASE + "/c/" + noCoord.code + "/");
  await sleep(600);
  const nc = await evalJs(`({ text: document.body.textContent, h1: document.querySelector("h1")?.textContent })`);
  check("colo without coordinates: clean page", !/undefined|NaN/.test(nc.text) && /Not available upstream/.test(nc.text), `code=${noCoord.code} h1="${nc.h1}"`);
}

// --- 6c. static HTML stays self-contained ---
const htmlFiles = ["/", "/c/HKG/", "/c/ACX/", "/stats/", "/definitely-not-here"];
const pages = await Promise.all(htmlFiles.map(async (u) => ({ u, status: (await fetch(BASE + u)).status, t: await (await fetch(BASE + u)).text() })));
const badHtml = pages.filter(({ t }) => /undefined|NaN/.test(t)
  || /<script[^>]+src=|<link[^>]+rel=["']?stylesheet|https?:\/\/(?!globalnet\.loc\.cc|github\.com|www\.openstreetmap\.org|www\.sitemaps\.org)/.test(t));
check("static pages: no undefined, no external assets", badHtml.length === 0, `bad=${JSON.stringify(badHtml.map((p) => p.u))}`);

// --- 7. console errors on home ---
await goto(BASE + "/");
await sleep(800);
const errs = events.filter((e) => e.method === "Runtime.exceptionThrown").map((e) => e.params.exceptionDetails.text);
const consoleErrs = events.filter((e) => e.method === "Runtime.consoleAPICalled" && e.params.type === "error").map((e) => e.params.args.map((a) => a.value).join(" "));
check("home: no JS exceptions", errs.length === 0 && consoleErrs.length === 0, `exceptions=${JSON.stringify(errs)} console=${JSON.stringify(consoleErrs)}`);

ws.close();
cleanup();
const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
