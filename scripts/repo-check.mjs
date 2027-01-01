// Repository-level checks: no dependencies, docs match the build, links resolve.
// Usage: node scripts/repo-check.mjs
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

// 1. Worker has no imports and package has no dependencies.
const worker = read("src/index.js");
const pkg = JSON.parse(read("package.json"));
check("worker: no imports or requires",
  !/^\s*(import\s|const\s+\w+\s*=\s*require\(|export\s+\{[^}]*\}\s*from)/m.test(worker));
check("package: no dependencies",
  !pkg.dependencies && !pkg.devDependencies && !pkg.optionalDependencies);

// 2. Colo data comes only from the upstream URL; no local copy in the repo.
const build = read("scripts/build.mjs");
check("data: build fetches the upstream URL",
  /const SRC = "https:\/\/raw\.githubusercontent\.com\/Netrvin\/cloudflare-colo-list\/main\/DC-Colos\.json";/.test(build));
const tracked = ["migrations", "scripts", "src", "docs", "."].flatMap((d) =>
  readdirSync(join(ROOT, d), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(d, e.name)));
const localData = tracked.filter((p) => /\.(json|csv)$/.test(p) && !p.endsWith("package.json"));
check("data: no local colo data file in the repo", localData.length === 0, JSON.stringify(localData));

// 3. Generated output matches the current inventory, never hard-coded counts.
const api = JSON.parse(read("dist/api/colos.json"));
const N = api.length;
const plotted = api.filter(c=>Number.isFinite(c.lat)&&Number.isFinite(c.lon));
const index = read("dist/index.html");
const pages = readdirSync(join(ROOT,"dist/c"), { withFileTypes:true }).filter(e=>e.isDirectory());
const invalid=api.filter(c=>!(/^[A-Z]{3}$/.test(c.code))||(c.lat===undefined)!==(c.lon===undefined)||(c.lat!==undefined&&(!Number.isFinite(c.lat)||!Number.isFinite(c.lon)||Math.abs(c.lat)>90||Math.abs(c.lon)>180)));
check("data: valid unique code and coordinate pairs", invalid.length===0 && new Set(api.map(c=>c.code)).size===N);
check("build: map matches mapped inventory", (index.match(/class="p" data-code=/g)||[]).length===plotted.length && index.includes('class="map-land"'));
check("build: directory and detail pages match inventory", (index.match(/<tr data-code=/g)||[]).length===N && pages.length===N && pages.every(e=>existsSync(join(ROOT,"dist/c",e.name,"index.html"))));
check("build: sitemap matches inventory", (read("dist/sitemap.xml").match(/<loc>/g)||[]).length===N+1);
check("build: CSV available", read("dist/api/colos.csv").startsWith("code,name,city,country,cca2,region,lat,lon"));
const docs = Object.fromEntries(["README.md","README.zh-CN.md","docs/data-pipeline.md","docs/endpoints.md","docs/development.md","docs/README.md","docs/whitepaper.md","docs/whitepaper.zh-CN.md"].map(p=>[p,read(p)]));
const htmlFiles=["dist/index.html","dist/stats/index.html","dist/404.html",...pages.map(p=>"dist/c/"+p.name+"/index.html")];
const brokenAssets=[];
for(const f of htmlFiles){
 const html=read(f);
 for(const m of html.matchAll(/(?:src|href)="(\/assets\/[^"#]+)(?:#[^"]*)?"/g))if(!existsSync(join(ROOT,"dist",m[1])))brokenAssets.push(f+": "+m[1]);
 if(/<script[^>]+src="https?:|<link[^>]+rel="stylesheet"[^>]+href="https?:/i.test(html))brokenAssets.push(f+": external asset");
}
check("build: first-party assets exist",brokenAssets.length===0,JSON.stringify(brokenAssets.slice(0,5)));

// Search-visible pages have unique canonical metadata and truthful structured data.
const rootOrigin=index.match(/rel="canonical" href="([^"]+)"/)?.[1];
const titleSet=new Set(),descSet=new Set(),canonSet=new Set();
let seoOK=!!rootOrigin, breadcrumbOK=true;
for(const f of ["dist/index.html",...pages.map(p=>"dist/c/"+p.name+"/index.html")]){
 const html=read(f), title=html.match(/<title>([^<]+)<\/title>/)?.[1],desc=html.match(/name="description" content="([^"]+)"/)?.[1],canonical=html.match(/rel="canonical" href="([^"]+)"/)?.[1];
 const pagePath=f==="dist/index.html"?"/":"/c/"+f.split("/")[2]+"/";
 const expected=new URL(pagePath,rootOrigin).href;
 seoOK=seoOK&&!!title&&!!desc&&canonical===expected&&!titleSet.has(title)&&!descSet.has(desc)&&!canonSet.has(canonical)
   &&html.includes(`property="og:url" content="${canonical}"`)&&html.includes('name="twitter:card" content="summary_large_image"')&&html.includes('property="og:image"')&&html.includes('href="/favicon.png"')&&!html.includes('content="noindex, follow"');
 titleSet.add(title);descSet.add(desc);canonSet.add(canonical);
 try{
   const data=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1]);
   breadcrumbOK=breadcrumbOK&&(pagePath==="/"?data["@type"]==="WebSite"&&data.name==="Globalnet"&&data.url===canonical:data["@type"]==="BreadcrumbList"&&data.itemListElement.length===2&&data.itemListElement[0].item===rootOrigin&&data.itemListElement[1].item===canonical&&data.itemListElement[1].name===f.split("/")[2]);
 }catch{breadcrumbOK=false;}
}
check("seo: unique title, description, canonical and sharing metadata",seoOK&&canonSet.size===N+1);
check("seo: WebSite and detail breadcrumb JSON-LD matches visible routes",breadcrumbOK);
const sitemapUrls=[...read("dist/sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
check("seo: sitemap includes exactly indexable canonical pages",sitemapUrls.length===canonSet.size&&sitemapUrls.every(x=>canonSet.has(x))&&new Set(sitemapUrls).size===sitemapUrls.length);
check("seo: traffic and not-found pages noindex, API header configured, crawler can access assets",["dist/stats/index.html","dist/404.html"].every(f=>read(f).includes('name="robots" content="noindex, follow"'))&&!read("dist/404.html").includes('rel="canonical"')&&/\/api\/\*\s+X-Robots-Tag: noindex/.test(read("dist/_headers"))&&read("dist/robots.txt").includes("Allow: /")&&!read("dist/robots.txt").includes("Disallow:"));
const routeRules=JSON.parse(read("wrangler.jsonc")).assets.run_worker_first;
check("seo: only raw download routes run Worker first",Array.isArray(routeRules)&&[...routeRules].sort().join(",")==="/api/colos.csv,/api/colos.json");
const pngDims=f=>{const b=readFileSync(join(ROOT,f));return [b.readUInt32BE(16),b.readUInt32BE(20)].join("x")};
check("seo: actual share image and favicon sizes",pngDims("dist/social-card.png")==="1200x630"&&pngDims("dist/favicon.png")==="64x64");

// 4. Every Worker API route is documented in docs/endpoints.md, and vice versa.
const routes = [...worker.matchAll(/path === "(\/api\/[^"]+)"/g)].map((m) => m[1]);
const endpointDoc = docs["docs/endpoints.md"];
const documented = [...endpointDoc.matchAll(/^## (?:GET|POST) (\/api\/[^\s]+)/gm)].map((m) => m[1]).filter((r) => !["/api/colos.json","/api/colos.csv"].includes(r));
const missingDoc = routes.filter((r) => !documented.includes(r));
const extraDoc = documented.filter((r) => !routes.includes(r));
check("api: routes and docs/endpoints.md match", routes.length > 0 && missingDoc.length === 0 && extraDoc.length === 0,
  `routes=${JSON.stringify(routes)} missing=${JSON.stringify(missingDoc)} extra=${JSON.stringify(extraDoc)}`);

// 5. The browser check keeps its User-Agent override and no check-count claim in docs.
check("check.mjs: keeps User-Agent override", /^\s*await send\("Emulation\.setUserAgentOverride"/m.test(read("scripts/check.mjs")));
const countClaims = Object.entries(docs).filter(([, t]) => /\b\d+ (?:end-to-end )?checks\b|\b\d+ 项检查/.test(t)).map(([f]) => f);
check("docs: no hardcoded check count", countClaims.length === 0, JSON.stringify(countClaims));

// 6. Relative markdown links resolve.
const mdFiles = ["README.md", "README.zh-CN.md", "AGENTS.md", "CLAUDE.md", ...readdirSync(join(ROOT, "docs")).filter((f) => f.endsWith(".md")).map((f) => "docs/" + f)];
const broken = [];
for (const f of mdFiles) {
  for (const m of read(f).matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
    const target = m[1];
    if (/^(https?:|mailto:)/.test(target)) continue;
    if (!existsSync(join(ROOT, dirname(f), target))) broken.push(`${f} -> ${target}`);
  }
}
check("docs: relative links resolve", broken.length === 0, JSON.stringify(broken));

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} repo checks passed`);
process.exit(failed.length ? 1 : 0);
