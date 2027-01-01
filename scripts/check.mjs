// Native CDP browser regression with no dependencies. CHROME_PATH override supported.
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE=process.argv[2]||"https://globalnet.loc.cc", PORT=Number(process.env.CDP_PORT||9333);
const api=await (await fetch(BASE+"/api/colos.json")).json();
const mapped=api.filter(c=>Number.isFinite(c.lat)&&Number.isFinite(c.lon));
const profile=mkdtempSync(join(tmpdir(),"globalnet-check-"));
const chrome=spawn(process.env.CHROME_PATH||"/usr/bin/google-chrome",["--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage",...(process.env.CHROME_PATH?.includes("/tmp/chromium")?["--single-process","--no-zygote"]:[]),`--remote-debugging-port=${PORT}`,`--user-data-dir=${profile}`,"about:blank"],{stdio:"ignore"});
const cleanup=()=>{try{chrome.kill("SIGKILL")}catch{}try{rmSync(profile,{force:true,recursive:true})}catch{}};
process.on("exit",cleanup);
async function getWsUrl(){for(let i=0;i<80;i++){try{const list=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const p=list.find(t=>t.type==="page");if(p)return p.webSocketDebuggerUrl}catch{}await sleep(100)}throw Error("Chrome CDP unreachable")}
const ws=new WebSocket(await getWsUrl());await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
let id=0;const pending=new Map(),events=[];
ws.onmessage=m=>{let x=JSON.parse(m.data);if(x.id&&pending.has(x.id)){pending.get(x.id)(x);pending.delete(x.id)}else events.push(x)};
const send=(method,params={})=>new Promise((res,rej)=>{const n=++id;pending.set(n,m=>m.error?rej(Error(method+": "+m.error.message)):res(m.result));ws.send(JSON.stringify({id:n,method,params}))});
const js=async expression=>{const r=await send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value};
async function waitFor(expr){for(let i=0;i<100;i++){if(await js(expr))return;await sleep(100)}throw Error("Timed out: "+expr)}
async function goto(path){events.length=0;await send("Page.navigate",{url:BASE+path});await waitFor("document.readyState==='complete' && location.href.startsWith("+JSON.stringify(BASE+path)+")")}
await send("Page.enable");await send("Runtime.enable");await send("Network.enable");await send("Emulation.setDeviceMetricsOverride",{width:1360,height:900,deviceScaleFactor:1,mobile:false});
await send("Emulation.setUserAgentOverride",{userAgent:"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",acceptLanguage:"en-US,en;q=0.9"});
let failures=0;
const check=(name,pass,detail="")=>{console.log(`${pass?"PASS":"FAIL"}  ${name}${detail?" — "+detail:""}`);if(!pass)failures++};
try{
await goto("/");await waitFor("document.getElementById('edge-recheck') && !document.getElementById('edge-recheck').disabled");
const home=await js(`(()=>({rows:document.querySelectorAll("#t tr").length,dots:document.querySelectorAll(".map a.p").length,visibleRows:[...document.querySelectorAll("#t tr")].filter(x=>!x.hidden).length,land:!!document.querySelector(".map-land"),font:getComputedStyle(document.body).fontFamily,edge:document.getElementById("wa").textContent,cookie:document.cookie,external:performance.getEntriesByType("resource").filter(e=>new URL(e.name).origin!==location.origin&&!e.name.startsWith("https://static.cloudflareinsights.com/")).length}))()`);
check("inventory and geographic map",home.rows===api.length&&home.dots===mapped.length&&home.land);
check("paginated directory",home.visibleRows===Math.min(18,api.length));
check("map markers do not flood sequential keyboard navigation",await js("[...document.querySelectorAll('svg a.p')].every(x=>x.getAttribute('tabindex')==='-1') && document.getElementById('zoom-in').tabIndex===0"));
check("coordinate coverage is labeled explicitly",await js("document.body.textContent.includes('Coordinate coverage')"));
check("RTT zero is not displayed as a measurement",await js("document.getElementById('edge-rtt').textContent!=='TCP RTT 0 ms'"));
check("diagnostic avoids physical-location assertion",home.edge.includes("serving edge")&&!home.edge.includes("You appear"));
check("no cookies or external resources",home.cookie===""&&home.external===0);
const country=api.filter(x=>x.cca2==="MY");if(country.length){
 let result=await js(`(()=>{let d=document.getElementById("country");d.value="MY";d.dispatchEvent(new Event("change"));return {rows:[...document.querySelectorAll("#t tr")].filter(x=>!x.hidden).map(x=>x.dataset.code),dots:[...document.querySelectorAll(".map a.p")].filter(x=>!x.hasAttribute("hidden")).map(x=>x.dataset.code),summary:document.getElementById("filter-summary").textContent}})()`);
 check("country filters table and map together",result.rows.length===Math.min(18,country.length)&&result.dots.length===country.filter(x=>Number.isFinite(x.lat)).length&&result.rows.every(c=>country.some(x=>x.code===c)),result.summary);
 const code=country.find(x=>Number.isFinite(x.lat))?.code;
 if(code){
  await js(`document.querySelector('[data-select="${code}"]').click()`);
  const box=await js(`({code:document.getElementById("selected-code").textContent,href:document.getElementById("selected-details").getAttribute("href"),view:document.getElementById("map").getAttribute("viewBox")})`);
  check("locate selects and zooms",box.code===code&&box.href==="/c/"+code+"/"&&box.view!=="0 0 1000 500");
  check("locate focuses selected location panel",await js("document.activeElement.id==='selection-title'"));
  await js("document.getElementById('reset').click()");
  check("reset world map",(await js("document.getElementById('map').getAttribute('viewBox')")).startsWith("0.00 0.00 1000.00"));
 }
}
// Reproduce a geographically distant region filter after a zoomed locate.
await js("document.getElementById('clear').click();document.getElementById('q').value='LAX';document.getElementById('q').dispatchEvent(new Event('input'));document.querySelector('[data-select=LAX]').click();document.getElementById('q').value='';document.getElementById('r').value='Asia Pacific';document.getElementById('r').dispatchEvent(new Event('change'))");
const fitRegion=await js(`(()=>{const [x,y,w,h]=document.getElementById('map').getAttribute('viewBox').split(' ').map(Number),dots=[...document.querySelectorAll('.map .p:not([hidden])')];return {n:dots.length,all:dots.every(d=>Number(d.dataset.x)>=x-.01&&Number(d.dataset.x)<=x+w+.01&&Number(d.dataset.y)>=y-.01&&Number(d.dataset.y)<=y+h+.01)}})()`);
check("region change fits all mapped matches after distant Locate",fitRegion.n===api.filter(c=>c.region==="Asia Pacific"&&Number.isFinite(c.lat)).length&&fitRegion.n>0&&fitRegion.all);
await goto("/?region=Asia");
const asia=api.filter(c=>c.region==="Asia"),mappedAsia=asia.filter(c=>Number.isFinite(c.lat));
if(asia.length&&!mappedAsia.length)check("unmapped region explains why map is empty",await js("!document.getElementById('map-filter-note').hidden && document.getElementById('map-filter-note').textContent.includes('no coordinates') && [...document.querySelectorAll('.map .p')].every(x=>x.hasAttribute('hidden'))"));
await js("document.getElementById('clear').click()");
check("all country and region filters fit every mapped match or explain absence",await js(`(()=>{const ctr=document.getElementById('country'),reg=document.getElementById('r'),check=()=>{const [x,y,w,h]=document.getElementById('map').getAttribute('viewBox').split(' ').map(Number),dots=[...document.querySelectorAll('.map .p:not([hidden])')];return dots.length?dots.every(d=>Number(d.dataset.x)>=x-.01&&Number(d.dataset.x)<=x+w+.01&&Number(d.dataset.y)>=y-.01&&Number(d.dataset.y)<=y+h+.01):!document.getElementById('map-filter-note').hidden};for(const el of [ctr,reg]){for(const opt of el.options){el.value=opt.value;el.dispatchEvent(new Event('change'));if(!check())return false}el.value="";el.dispatchEvent(new Event('change'))}return true})()`));
await js("document.getElementById('clear').click();document.getElementById('q').value='zzzz-no-match';document.getElementById('q').dispatchEvent(new Event('input'))");
check("empty search state",await js("!document.getElementById('no-results').hidden && [...document.querySelectorAll('.map .p')].every(x=>x.hasAttribute('hidden'))"));
await js("document.getElementById('share').click()");
await waitFor("document.getElementById('share-message').textContent.length>0");
check("sharing an empty view shows feedback",await js("document.getElementById('share-message').getBoundingClientRect().height>0"));
await js("document.getElementById('clear').click();document.getElementById('next').click()");
check("changed filters clear stale share feedback",await js("document.getElementById('share-message').textContent===''"));
check("pagination advances",await js("document.getElementById('page-count').textContent.startsWith('Page 2')"));
for(const width of [390,320]){
 await send("Emulation.setDeviceMetricsOverride",{width,height:820,deviceScaleFactor:1,mobile:true});
 check("mobile "+width+" no horizontal page overflow",await js("document.documentElement.scrollWidth<=innerWidth"));
}
await send("Emulation.setDeviceMetricsOverride",{width:1360,height:900,deviceScaleFactor:1,mobile:false});
const candidate=api.find(x=>x.code==="HKG")||mapped[0];await goto("/c/"+candidate.code+"/");
check("detail navigation and geographic distance disclaimer",await js("document.body.textContent.includes('geographic distance') && !/undefined|NaN/.test(document.body.textContent)"));
const no=api.find(x=>x.lat===undefined);if(no){await goto("/c/"+no.code+"/");check("missing coordinates honest",await js("document.body.textContent.includes('Not available upstream')"))}
await goto("/stats/");await waitFor("!document.getElementById('d').disabled");
check("stats UI renders",await js("document.getElementById('app').textContent.includes('pageviews')||document.getElementById('app').textContent.includes('temporarily unavailable')"));
const wa=await fetch(BASE+"/api/whereami"),w=await wa.json(),stat=await fetch(BASE+"/api/stats?days=7");
check("dynamic API fields maintained",["ip","colo","country","protocol","tls","rttMs"].every(k=>k in w)&&wa.headers.get("cache-control")==="no-store"&&stat.headers.get("cache-control")==="no-store");
check("CSV API", (await(await fetch(BASE+"/api/colos.csv")).text()).startsWith("code,name,city,country,cca2,region,lat,lon"));
const missing=await fetch(BASE+"/definitely-not-here");check("custom 404",missing.status===404&&(await missing.text()).includes("Back to all colos"));
await goto("/");await waitFor("!document.getElementById('edge-recheck').disabled");
check("browser no exceptions",!events.some(e=>e.method==="Runtime.exceptionThrown"));
}finally{ws.close();cleanup()}
console.log(failures===0?"Browser checks passed.":failures+" browser checks failed.");process.exit(failures?1:0);
