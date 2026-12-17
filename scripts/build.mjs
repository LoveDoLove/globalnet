// Fetch colo data, render static pages: index (map + filter), one page per colo, JSON API.
import { writeFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

const SRC = "https://raw.githubusercontent.com/Netrvin/cloudflare-colo-list/main/DC-Colos.json";
const OUT = new URL("../dist", import.meta.url).pathname;
const SITE = "https://globalnet.loc.cc";

const colos = await (await fetch(SRC)).json();
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
// Reverse lookup: country display name -> cca2 (e.g. Kosovo -> XK).
const cca2ByName = new Map();
for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
  const cc = String.fromCharCode(a, b);
  let n = "";
  try { n = regionNames.of(cc); } catch {}
  if (n && !cca2ByName.has(n.toLowerCase())) cca2ByName.set(n.toLowerCase(), cc);
}
// Upstream leaves city, country, cca2, or coordinates empty for some records. Fill what can be derived.
const norm = ([code, v]) => {
  const name = String(v.name || "").trim();
  const city = String(v.city || "").trim() || name.split(",")[0].trim();
  const country = String(v.country || "").trim() || (v.cca2 ? regionNames.of(v.cca2) : "");
  const cca2 = String(v.cca2 || "").trim() || cca2ByName.get(country.toLowerCase()) || "";
  const hasCoords = Number.isFinite(v.lat) && Number.isFinite(v.lon);
  return { code, name, city, country, cca2, region: String(v.region || "").trim(), ...(hasCoords ? { lat: v.lat, lon: v.lon } : {}) };
};
const list = Object.entries(colos).map(norm).sort((a, b) => a.code.localeCompare(b.code));
const mapped = list.filter((c) => c.lat !== undefined);
const builtAt = new Date().toISOString();

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// --- map projection (equirectangular, clipped to lat 84..-56) ---
const MW = 1000, MH = 400, LAT0 = 84, LAT1 = -56;
const px = (c) => ({ x: ((c.lon + 180) / 360) * MW, y: ((LAT0 - c.lat) / (LAT0 - LAT1)) * MH });

const mapSvg = () => {
  const dots = mapped.map((c) => {
    const { x, y } = px(c);
    return `<a href="/c/${c.code}/" class="p" data-code="${c.code}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2"><title>${esc(c.city)} (${c.code})</title></circle></a>`;
  }).join("");
  return `<svg class="map" viewBox="0 0 ${MW} ${MH}" role="img" aria-label="Cloudflare colo locations">
<g class="grid">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<line x1="${(i * MW) / 6}" y1="0" x2="${(i * MW) / 6}" y2="${MH}"/>`).join("")}${[0, 1, 2, 3].map((i) => `<line x1="0" y1="${(i * MH) / 4}" x2="${MW}" y2="${(i * MH) / 4}"/>`).join("")}</g>
${dots}</svg>`;
};

// --- geo helpers ---
const rad = (d) => (d * Math.PI) / 180;
const distKm = (a, b) => {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
};
const nearest = (c, n) => c.lat === undefined ? [] : mapped.filter((x) => x.code !== c.code).map((x) => ({ x, km: distKm(c, x) })).sort((a, b) => a.km - b.km).slice(0, n);
const sameCountry = (c) => list.filter((x) => x.code !== c.code && x.cca2 === c.cca2);

const css = `
:root{--bg:#0d1117;--fg:#e6edf3;--dim:#8b949e;--line:#30363d;--acc:#58a6ff;--hi:#f0883e;--card:#161b22}
@media(prefers-color-scheme:light){:root{--bg:#fff;--fg:#1f2328;--dim:#656d76;--line:#d0d7de;--acc:#0969da;--hi:#bc4c00;--card:#f6f8fa}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:900px;margin:0 auto;padding:28px 16px 64px}
h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:28px 0 10px}
p.sub{color:var(--dim);margin:0 0 18px}
a{color:var(--acc);text-decoration:none}
input,select{padding:9px 11px;border:1px solid var(--line);border-radius:8px;background:transparent;color:var(--fg);font:inherit}
input{flex:1;min-width:180px}
.bar{display:flex;gap:10px;margin:0 0 14px;flex-wrap:wrap}
.map{width:100%;height:auto;display:block;margin:0 0 16px;background:var(--card);border:1px solid var(--line);border-radius:10px}
.map .grid line{stroke:var(--line);stroke-width:.6;opacity:.5}
.map circle{fill:var(--acc);opacity:.85;transition:r .1s}
.map a:hover circle{fill:var(--hi);r:6}
.map a.me circle{fill:var(--hi);stroke:var(--fg);stroke-width:1.5;r:5.5}
.whereami{font-size:13px;color:var(--dim);margin:0 0 10px}.whereami b{color:var(--fg)}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:7px 6px;border-bottom:1px solid var(--line)}
th{color:var(--dim);font-weight:500;font-size:13px}td a{font-weight:600}
code{font-family:ui-monospace,monospace;font-size:13px}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px}dt{color:var(--dim)}dd{margin:0}
ul.near{list-style:none;padding:0;margin:0}ul.near li{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)}
footer{margin-top:36px;font-size:13px;color:var(--dim);border-top:1px solid var(--line);padding-top:14px}
`;

const beacon = `<script>
try{navigator.sendBeacon("/api/hit",new Blob([JSON.stringify({path:location.pathname,ref:document.referrer})],{type:"application/json"}))}catch(e){}
</script>`;

const page = (title, body, canonical, desc) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${canonical}"><style>${css}</style></head><body><main>${body}</main>${beacon}</body></html>`;

const countries = new Set(list.map((c) => c.cca2)).size;
const regions = [...new Set(list.map((c) => c.region))].sort();
const footer = `<footer>Data: <a href="https://github.com/Netrvin/cloudflare-colo-list">Netrvin/cloudflare-colo-list</a> · built ${builtAt.slice(0, 10)} · <a href="/api/colos.json">JSON API</a> · <a href="/stats/">Stats</a></footer>`;

const indexBody = `
<h1>Cloudflare Colos</h1>
<p class="sub">${list.length} edge data centers in ${countries} countries. Click a dot or a row.</p>
<p class="whereami" id="wa">Locating you…</p>
${mapSvg()}
<div class="bar"><input id="q" placeholder="Filter by city, country or code…" autocomplete="off">
<select id="r"><option value="">All regions</option>${regions.map((r) => `<option>${esc(r)}</option>`).join("")}</select></div>
<table><thead><tr><th>Code</th><th>City</th><th>Country</th><th>Region</th></tr></thead>
<tbody id="t">${list.map((c) => `<tr data-r="${esc(c.region)}"><td><a href="/c/${c.code}/"><code>${esc(c.code)}</code></a></td><td>${esc(c.city)}</td><td>${esc(c.country)}</td><td>${esc(c.region)}</td></tr>`).join("")}</tbody></table>
${footer}
<script>
const q=document.getElementById("q"),r=document.getElementById("r"),rows=[...document.querySelectorAll("#t tr")];
const f=()=>{const v=q.value.toLowerCase(),reg=r.value;for(const x of rows)x.style.display=(!reg||x.dataset.r===reg)&&x.textContent.toLowerCase().includes(v)?"":"none"};
q.oninput=f;r.onchange=f;
fetch("/api/whereami").then(x=>x.json()).then(d=>{
  document.getElementById("wa").innerHTML="You appear to be in <b>"+(d.colo||"?")+"</b> (country "+d.country+") · <a href='/c/"+(d.colo||"")+"/'>view "+(d.colo||"")+"</a>";
  const a=document.querySelector('.map a[data-code="'+d.colo+'"]');if(a)a.classList.add("me");
}).catch(()=>{document.getElementById("wa").textContent="Could not determine your colo."});
</script>`;

await rm(OUT, { recursive: true, force: true });
await mkdir(join(OUT, "c"), { recursive: true });
await mkdir(join(OUT, "api"), { recursive: true });
await writeFile(join(OUT, "index.html"), page("Cloudflare Colos", indexBody, "/", `List of all ${list.length} Cloudflare edge data centers (colos) with location, region and coordinates.`));
await writeFile(join(OUT, "api", "colos.json"), JSON.stringify(list.map(({ code, name, city, country, cca2, region, lat, lon }) => ({ code, name, city, country, cca2, region, ...(lat === undefined ? {} : { lat, lon }) })), null, 2));

for (const c of list) {
  const dir = join(OUT, "c", c.code);
  await mkdir(dir, { recursive: true });
  const near = nearest(c, 5);
  const same = sameCountry(c);
  const coords = c.lat === undefined
    ? `<dt>Coordinates</dt><dd>Not available upstream</dd>`
    : `<dt>Coordinates</dt><dd>${c.lat}, ${c.lon}</dd>
<dt>Map</dt><dd><a href="https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=10/${c.lat}/${c.lon}">OpenStreetMap</a></dd>`;
  const nearBlock = near.length
    ? `<h2>Nearest colos</h2>
<ul class="near">${near.map(({ x, km }) => `<li><a href="/c/${x.code}/"><code>${esc(x.code)}</code> ${esc(x.city)}, ${esc(x.country)}</a><span>${km.toLocaleString("en-US")} km</span></li>`).join("")}</ul>`
    : `<h2>Nearest colos</h2><p class="sub">Distances need coordinates, and upstream has none for this colo.</p>`;
  const body = `<nav style="font-size:13px;margin-bottom:16px"><a href="/">← All colos</a></nav>
<h1>${esc(c.city)} <code>${esc(c.code)}</code></h1>
<p class="sub">${esc(c.name)}</p>
<dl>
<dt>Code</dt><dd><code>${esc(c.code)}</code></dd>
<dt>City</dt><dd>${esc(c.city)}</dd>
<dt>Country</dt><dd>${esc(c.country)} (${esc(c.cca2)})</dd>
<dt>Region</dt><dd>${esc(c.region)}</dd>
${coords}
<dt>JSON</dt><dd><a href="/api/colos.json">/api/colos.json</a> → code <code>${esc(c.code)}</code></dd>
</dl>
${nearBlock}
${same.length ? `<h2>Other colos in ${esc(c.country)}</h2><ul class="near">${same.map((x) => `<li><a href="/c/${x.code}/"><code>${esc(x.code)}</code> ${esc(x.city)}</a><span>${x.region}</span></li>`).join("")}</ul>` : ""}
${footer}`;
  const desc = `${c.city}, ${c.country} — Cloudflare colo ${c.code}, ${c.region}.` + (c.lat === undefined ? "" : ` Coordinates ${c.lat}, ${c.lon}.`);
  await writeFile(join(dir, "index.html"), page(`${c.city} (${c.code}) — Cloudflare Colo`, body, `/c/${c.code}/`, desc));
}

await writeFile(join(OUT, "404.html"), page("Not found", `<h1>404</h1><p class="sub">No such colo. <a href="/">Back to all colos</a></p>`, "/404", "Not found"));

// Public stats dashboard (reads /api/stats; no cookies, no third-party scripts).
const statsScript = `
const d=document.getElementById("d"),app=document.getElementById("app");
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const table=(title,rows,k,v)=>rows.length?"<h2>"+title+"</h2><table><thead><tr><th>"+k+"</th><th>"+v+"</th></tr></thead><tbody>"+rows.map(r=>"<tr><td>"+esc(r[k])+"</td><td>"+r[v]+"</td></tr>").join("")+"</tbody></table>":"";
const load=async()=>{app.textContent="Loading…";try{const s=await (await fetch("/api/stats?days="+d.value)).json();
if(s.error){app.textContent=s.error;return}
const max=Math.max(1,...s.byDay.map(x=>x.pv));
app.innerHTML="<p><b>"+s.totals.pv+"</b> pageviews · <b>"+s.totals.paths+"</b> distinct paths · <b>"+s.botHits+"</b> bot hits · last "+s.days+" days</p>"
+"<h2>Pageviews by day</h2><table><thead><tr><th>Day (UTC)</th><th>Pageviews</th><th></th></tr></thead><tbody>"+s.byDay.map(x=>"<tr><td>"+x.day+"</td><td>"+x.pv+"</td><td style=\\"width:50%\\"><div style=\\"height:8px;background:var(--acc);width:"+(x.pv/max*100).toFixed(1)+"%\\"></div></td></tr>").join("")+"</tbody></table>"
+table("Top paths",s.topPaths,"path","pv")+table("Top colos (visitor edge)",s.topColos,"colo","pv")+table("Top countries",s.topCountries,"country","pv")+table("Top referrers",s.topRefs,"ref_host","pv")+table("User agents",s.uaSplit,"ua_class","pv")}catch(e){app.textContent="Failed to load stats: "+e}};
d.onchange=load;load();
`;
const statsBody = `<nav style="font-size:13px;margin-bottom:16px"><a href="/">← All colos</a></nav>
<h1>Traffic stats</h1>
<p class="sub">First-party, cookie-free pageview counts from this Worker. Bots excluded.</p>
<div class="bar"><select id="d"><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option></select></div>
<div id="app">Loading…</div>
<script>${statsScript}</script>`;
await mkdir(join(OUT, "stats"), { recursive: true });
await writeFile(join(OUT, "stats", "index.html"), page("Traffic stats — Cloudflare Colos", statsBody, "/stats/", "First-party traffic stats for globalnet.loc.cc"));

const urls = [SITE + "/", ...list.map((c) => `${SITE}/c/${c.code}/`)];
await writeFile(join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${u}</loc></url>`).join("")}</urlset>`);
await writeFile(join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`built ${list.length} colo pages + index + map + api`);
