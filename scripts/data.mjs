const display = new Intl.DisplayNames(["en"], { type: "region" });
const countryCodes = new Map();
for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
  const cc = String.fromCharCode(a, b);
  try { const n = display.of(cc); if (n && n !== cc) countryCodes.set(n.toLowerCase(), cc); } catch {}
}
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const text = v => typeof v === "string" ? v.normalize("NFC").trim().slice(0, 200) : "";
export function normalize(input) {
  if (!input || Array.isArray(input) || typeof input !== "object" || !Object.keys(input).length) throw new Error("Upstream inventory is empty or invalid.");
  return Object.entries(input).map(([code, v]) => {
    if (!/^[A-Z]{3}$/.test(code) || !v || typeof v !== "object" || Array.isArray(v)) throw new Error("Invalid upstream colo record: " + code);
    const name = text(v.name);
    const city = text(v.city) || name.split(",")[0].trim();
    const supplied = /^[A-Z]{2}$/.test(text(v.cca2).toUpperCase()) ? text(v.cca2).toUpperCase() : "";
    const country = text(v.country) || (supplied ? text(display.of(supplied)) : "");
    const cca2 = supplied || countryCodes.get(country.toLowerCase()) || "";
    const region = text(v.region);
    const coords = Number.isFinite(v.lat) && Number.isFinite(v.lon) && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180;
    return {code, name, city, country, cca2, region, ...(coords ? {lat:v.lat,lon:v.lon} : {})};
  }).sort((a,b)=>a.code.localeCompare(b.code));
}
export const mapped = c => Number.isFinite(c.lat) && Number.isFinite(c.lon);
export const project = (lat, lon) => [((lon + 180) / 360) * 1000, ((90 - lat) / 180) * 500];
const rad = x => x*Math.PI/180;
export function distKm(a,b){
  const h = Math.sin(rad(b.lat-a.lat)/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(rad(b.lon-a.lon)/2)**2;
  return Math.round(2*6371*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h)))));
}
export function counts(list){
  return { locations:list.length, countries:new Set(list.map(x=>x.cca2||x.country).filter(Boolean)).size, regions:new Set(list.map(x=>x.region).filter(Boolean)).size, mapped:list.filter(mapped).length };
}
export function csvCell(value){
  const raw=String(value??"");
  const safe = typeof value==="number" || !/^[=+@\-\t\r]/.test(raw) ? raw : "'"+raw;
  return '"'+safe.replaceAll('"','""')+'"';
}
export const csvColumns = ["code","name","city","country","cca2","region","lat","lon"];
export function csv(list){return [csvColumns.join(","), ...list.map(c=>csvColumns.map(k=>csvCell(c[k])).join(","))].join("\r\n")+"\r\n"}
