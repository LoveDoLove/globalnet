// Deterministic end-to-end check against the live site in real Chrome (headless, CDP over WebSocket).
// Usage: node scripts/check.mjs [baseUrl]
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const BASE = process.argv[2] || "https://globalnet.loc.cc";
const PORT = 9333;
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
}))()`);
check("home: 346 map dots", home.dots === 346, `dots=${home.dots}`);
check("home: 346 table rows", home.rows === 346, `rows=${home.rows}`);
check("home: whereami resolved", /You appear to be in [A-Z]{3}/.test(home.whereami), home.whereami.trim());
check("home: visitor colo highlighted on map", home.me, `me=${home.me}`);
check("home: beacon injected", home.beacon, `beacon=${home.beacon}`);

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
check("filter: 'Hong' narrows rows", filtered.n >= 1 && filtered.n <= 5, `n=${filtered.n} :: ${filtered.text}`);
check("filter: region=Asia narrows rows", filtered.region > 0 && filtered.region < 346, `n=${filtered.region}`);

// --- 3. click map dot navigates ---
await evalJs(`document.querySelector('.map a[data-code="HKG"]').dispatchEvent(new MouseEvent("click", {bubbles:true}))`);
await sleep(1200);
const hkg = await evalJs(`({ url: location.pathname, h1: document.querySelector("h1")?.textContent, near: document.querySelectorAll("ul.near li").length, hasNearest: document.body.textContent.includes("Nearest colos") })`);
check("map click: navigates to /c/HKG/", hkg.url === "/c/HKG/", `url=${hkg.url}`);
check("colo page: heading + nearest list", /Hong Kong/.test(hkg.h1 || "") && hkg.near >= 5, `h1="${hkg.h1}" nearItems=${hkg.near}`);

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
const api = await (await fetch(BASE + "/api/colos.json")).json();
check("api: colos.json 346 entries", Array.isArray(api) && api.length === 346, `len=${api.length}`);
const r404 = await fetch(BASE + "/definitely-not-here");
const t404 = await r404.text();
check("404: custom page served", r404.status === 404 && t404.includes("Back to all colos"), `status=${r404.status}`);
const wa = await (await fetch(BASE + "/api/whereami")).json();
check("whereami: returns colo", !!wa.colo && !!wa.country, JSON.stringify({ colo: wa.colo, country: wa.country }));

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
