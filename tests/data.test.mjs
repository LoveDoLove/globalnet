import test from "node:test";
import assert from "node:assert/strict";
import { normalize, esc, counts, mapped, project, distKm, csv } from "../scripts/data.mjs";
import worker from "../src/index.js";

test("inventory fields normalized; out-of-range or incomplete coordinates not guessed",()=>{
 const data=normalize({ABC:{name:"Example, US",cca2:"US",region:"North America",lat:91,lon:10},XYZ:{city:"São Paulo",country:"Brazil",cca2:"BR",region:"South America",lat:-23.55,lon:-46.63}});
 assert.equal(data[0].city,"Example");
 assert.equal(mapped(data[0]),false);
 assert.equal(data[1].city,"São Paulo");
 assert.deepEqual(counts(data),{locations:2,countries:2,regions:2,mapped:1});
 assert.throws(()=>normalize({"../":{}}));assert.throws(()=>normalize([]));assert.throws(()=>normalize({}));
 assert.deepEqual(project(0,0),[500,250]);assert.equal(distKm(data[1],data[1]),0);
 assert.equal(esc('<"\'&>'),"&lt;&quot;&#39;&amp;&gt;");
 assert.match(csv([{code:"ABC",name:"=danger",lat:-12,lon:23}]),/'=danger/);
});
const req=(path,init,cf={})=>Object.assign(new Request("https://globalnet.loc.cc"+path,init),{cf});
test("whereami keeps existing fields and optional request diagnostics", async()=>{
 const res=await worker.fetch(req("/api/whereami",{headers:{"cf-connecting-ip":"192.0.2.1"}},{colo:"LAX",country:"MY",httpProtocol:"HTTP/3",tlsVersion:"TLSv1.3",clientTcpRtt:34}),{});
 assert.equal(res.headers.get("cache-control"),"no-store");
 assert.equal(res.headers.get("x-robots-tag"),"noindex");
 assert.deepEqual(await res.json(),{ip:"192.0.2.1",colo:"LAX",country:"MY",protocol:"HTTP/3",tls:"TLSv1.3",rttMs:34});
});
test("beacon accepts same-origin canonical path and rejects cross origin, oversized and arbitrary records",async()=>{
 let rows=[];const DB={prepare:()=>({bind:(...args)=>({run:async()=>rows.push(args)})})};
 const send=(body,headers={})=>worker.fetch(req("/api/hit",{method:"POST",headers:{"content-type":"application/json","cf-connecting-ip":"192.0.2.2",...headers},body},{colo:"SIN",country:"MY"}),{DB});
 const accepted=await send('{"path":"/c/KUL/","ref":"https://example.com/private?q=1"}');assert.equal(accepted.status,204);assert.equal(accepted.headers.get("x-robots-tag"),"noindex");
 assert.equal(rows.length,1);assert.equal(rows[0][1],"/c/KUL/");assert.equal(rows[0][4],"example.com");
 await send('{"path":"/c/KUL/"}',{origin:"https://unrelated.example"});await send('{"path":"/bad?private=x"}');await send('{"path":"/","ref":"'+ "a".repeat(3000)+'"}');assert.equal(rows.length,1);
 for(let i=0;i<20;i++)await send('{"path":"/"}');assert.equal(rows.length,12,"ephemeral per-client budget");
});
test("stats errors contain no private database exception",async()=>{
 const res=await worker.fetch(req("/api/stats?days=999"),{DB:{prepare:()=>{throw Error("private-db-detail")}}});
 assert.equal(res.status,500);assert.equal(res.headers.get("x-robots-tag"),"noindex");assert.equal((await res.text()).includes("private-db-detail"),false);
});

test("raw static inventory responses preserve status, streaming payload, MIME and ETag while noindex is added", async()=>{
 for(const [path,body,type] of [["/api/colos.json","[]","application/json"],["/api/colos.csv","code,name\r\n","text/csv"]]){
  const ASSETS={fetch:async request=>{assert.equal(new URL(request.url).pathname,path);return new Response(body,{headers:{"content-type":type,etag:'"test-tag"',"cache-control":"public, max-age=0"}})}};
  const res=await worker.fetch(req(path),{ASSETS});assert.equal(res.status,200);assert.equal(res.headers.get("content-type"),type);assert.equal(res.headers.get("etag"),'"test-tag"');assert.equal(res.headers.get("cache-control"),"public, max-age=0");assert.equal(res.headers.get("x-robots-tag"),"noindex");assert.equal(await res.text(),body);
  const head=await worker.fetch(req(path,{method:"HEAD"}),{ASSETS:{fetch:async()=>new Response(null,{status:304,headers:{etag:'"test-tag"'}})}});assert.equal(head.status,304);assert.equal(head.headers.get("x-robots-tag"),"noindex");assert.equal(await head.text(),"");
 }
});
