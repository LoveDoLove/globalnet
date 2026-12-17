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

// 3. Docs numbers match the built data.
const api = JSON.parse(read("dist/api/colos.json"));
const N = api.length;
const countries = new Set(api.map((c) => c.cca2)).size;
const regions = new Set(api.map((c) => c.region)).size;
const mapped = api.filter((c) => typeof c.lat === "number").length;
const distFiles = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p); else distFiles.push(p);
  }
};
walk(join(ROOT, "dist"));
const distBytes = distFiles.reduce((s, p) => s + statSync(p).size, 0);
const docs = Object.fromEntries(["README.md", "README.zh-CN.md", "docs/data-pipeline.md", "docs/endpoints.md", "docs/development.md", "docs/README.md", "docs/whitepaper.md", "docs/whitepaper.zh-CN.md"]
  .map((p) => [p, read(p)]));

const claims = [
  ["README.md", new RegExp(`all ${N} locations`), "total"],
  ["README.md", new RegExp(`the ${mapped} that have coordinates`), "mapped"],
  ["README.zh-CN.md", new RegExp(`全部 ${N} 个位置`), "total"],
  ["README.zh-CN.md", new RegExp(`有坐标的 ${mapped} 个`), "mapped"],
  ["docs/data-pipeline.md", new RegExp(`Current counts: ${N} colos, ${countries} countries, ${regions} region labels, ${mapped} colos with coordinates`), "counts line"],
  ["docs/data-pipeline.md", new RegExp(`built ${N} colo pages \\+ index \\+ map \\+ api`), "build line"],
  ["docs/data-pipeline.md", new RegExp(`One page per colo: ${N} files`), "colo files"],
  ["docs/data-pipeline.md", new RegExp(`All ${N} records`), "api records"],
  ["docs/data-pipeline.md", new RegExp(`all ${N} colo pages \\(${N + 1} URLs\\)`), "sitemap urls"],
  ["docs/endpoints.md", new RegExp(`all ${N} colo pages`), "endpoint sitemap"],
  ["docs/development.md", new RegExp(`built ${N} colo pages \\+ index \\+ map \\+ api`), "dev build line"],
  ["docs/development.md", new RegExp(`coordinates \\(${mapped}\\) and one table row per colo \\(${N}\\)`), "dev check counts"],
  ["docs/whitepaper.md", new RegExp(`holds ${N} colos in ${countries} countries under ${regions} region labels`), "whitepaper counts"],
  ["docs/whitepaper.zh-CN.md", new RegExp(`包含 ${N} 个节点，分布在 ${countries} 个国家、${regions} 个区域标签`), "中文白皮书计数"],
  ["docs/whitepaper.md", new RegExp(`about ${(distBytes / 1048576).toFixed(1)} MB across ${distFiles.length} files`), "whitepaper size"],
  ["docs/whitepaper.zh-CN.md", new RegExp(`约 ${(distBytes / 1048576).toFixed(1)} MB，共 ${distFiles.length} 个文件`), "中文白皮书大小"],
];
const badClaims = claims.filter(([file, re]) => !re.test(docs[file])).map(([file, , what]) => `${file}: ${what}`);
check("docs: counts match dist/api/colos.json and dist/", badClaims.length === 0, JSON.stringify(badClaims));

// 4. Every Worker API route is documented in docs/endpoints.md, and vice versa.
const routes = [...worker.matchAll(/path === "(\/api\/[^"]+)"/g)].map((m) => m[1]);
const endpointDoc = docs["docs/endpoints.md"];
const documented = [...endpointDoc.matchAll(/^## (?:GET|POST) (\/api\/[^\s]+)/gm)].map((m) => m[1]).filter((r) => routes.includes(r));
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
