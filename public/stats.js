(() => {
  const period=document.getElementById("d"),app=document.getElementById("app");
  if(!period)return;
  const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e;};
  const num=x=>Number.isFinite(Number(x))?Math.max(0,Math.trunc(Number(x))):0;
  const fmt=x=>num(x).toLocaleString();
  const card=(v,label,note)=>{let e=node("div",undefined,"panel metric");e.append(node("p",fmt(v),"metric-value"),node("p",label,"metric-label"),node("small",note));return e};
  const table=(title,rows,key,label)=>{const panel=node("section",undefined,"panel detail-panel");panel.append(node("h2",title));if(!Array.isArray(rows)||!rows.length){panel.append(node("p","No observations in this period.","sub small"));return panel;}const t=node("table",undefined,"stat-table");let head=node("thead"),hr=node("tr");hr.append(node("th",label),node("th","Pageviews"));head.append(hr);t.append(head);let body=node("tbody");for(const x of rows.slice(0,25)){let tr=node("tr");tr.append(node("td",x[key]||"Unknown"),node("td",fmt(x.pv)));body.append(tr)}t.append(body);panel.append(t);return panel};
  let generation=0;
  async function load(){
    let id=++generation;app.textContent="Loading traffic overview…";period.disabled=true;
    try{
      const res=await fetch("/api/stats?days="+period.value,{cache:"no-store",signal:AbortSignal.timeout(10000)});
      if(!res.ok)throw Error();
      const s=await res.json();if(s.error||!s.totals||!Array.isArray(s.byDay))throw Error();if(id!==generation)return;
      const metrics=node("div",undefined,"metrics");
      metrics.append(card(s.totals.pv,"Non-bot pageviews","Accepted pageview beacons"),card(s.totals.paths,"Distinct paths","Pages in selected period"),card(s.botHits,"Bot hits","Known bot UA classifications"),card(s.days,"Days","UTC reporting window"));
      const panels=node("div",undefined,"stats-panels");const chart=node("section",undefined,"panel detail-panel chart");chart.append(node("h2","Pageviews by day (UTC)"));
      const max=Math.max(1,...s.byDay.map(x=>num(x.pv)));for(const row of s.byDay){const bar=node("div",undefined,"bar-row");const fill=node("div",undefined,"fill");const value=node("span");value.style.width=(num(row.pv)/max*100).toFixed(2)+"%";fill.append(value);bar.append(node("span",row.day),fill,node("strong",fmt(row.pv)));chart.append(bar)}
      if(!s.byDay.length)chart.append(node("p","No observations in this period.","sub small"));
      panels.append(chart,table("Top paths",s.topPaths,"path","Path"),table("Serving edges",s.topColos,"colo","Colo"),table("Visitor country codes",s.topCountries,"country","Country"),table("Referring domains",s.topRefs,"ref_host","Host"),table("User agent classes (all hits)",s.uaSplit,"ua_class","Class"));
      app.replaceChildren(metrics,panels);
    }catch{if(id===generation)app.replaceChildren(node("div","Traffic statistics are temporarily unavailable. Try a different period or reload.","panel detail-panel"));}finally{if(id===generation)period.disabled=false;}
  }
  period.addEventListener("change",load);load();
})();
