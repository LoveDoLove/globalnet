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
