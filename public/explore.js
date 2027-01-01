(() => {
  const $=id=>document.getElementById(id), q=$("q"),r=$("r"),country=$("country"),mappedOnly=$("mapped-only"),map=$("map");
  if(!map)return;
  const rows=[...document.querySelectorAll("#t tr")], dots=[...document.querySelectorAll(".map .p")], byCode=new Map(rows.map(x=>[x.dataset.code,x])), dotByCode=new Map(dots.map(x=>[x.dataset.code,x]));
  const size=18, W=1000,H=500, norm=s=>String(s??"").normalize("NFD").replace(/\p{Diacritic}/gu,"").toLowerCase().trim();
  let filtered=rows, selected="", serving="", page=0, view={x:0,y:0,w:W,h:H};let drag=null;
  const coords=x=>x.dataset.lat!==""&&x.dataset.lon!==""&&Number.isFinite(Number(x.dataset.lat))&&Number.isFinite(Number(x.dataset.lon));
  const matching=x=>{const d=x.dataset;return (!r.value||d.r===r.value)&&(!country.value||(d.cc||d.country)===country.value)&&(!mappedOnly.checked||coords(x))&&(!q.value.trim()||norm([d.code,d.city,d.country,d.cc,d.r,d.name].join(" ")).includes(norm(q.value)));};
  const fmt=x=>x||"Unknown";
  function updateUrl(){
    const p=new URLSearchParams();if(q.value.trim())p.set("q",q.value.trim());if(r.value)p.set("region",r.value);if(country.value)p.set("country",country.value);if(mappedOnly.checked)p.set("mapped","1");if(selected)p.set("selected",selected);
    const query=p.toString(),next=location.pathname+(query?"?"+query:"")+location.hash;if(next!==location.pathname+location.search+location.hash){$("share-message").textContent="";history.replaceState(null,"",next);}
  }
  function renderRows(){
    const n=filtered.length, pages=Math.max(1,Math.ceil(n/size));page=Math.min(page,pages-1);
    const shown=new Set(filtered.slice(page*size,(page+1)*size));
    for(const row of rows)row.hidden=!shown.has(row);
    $("no-results").hidden=n!==0;
    $("result-range").textContent=n? `Showing ${page*size+1}–${Math.min(n,(page+1)*size)} of ${n} matching locations`:"0 matching locations";
    $("page-count").textContent=`Page ${page+1} of ${pages}`;$("prev").disabled=page===0;$("next").disabled=page+1>=pages;$("pagination").hidden=n===0;
  }
  function updateSelection(code,locate=false){
    const row=byCode.get(code);
    if(!row||!filtered.includes(row)){selected="";$("selected-code").textContent="—";$("selected-city").textContent="Select a map point";$("selected-note").textContent="Use map markers or a directory Locate button to inspect a place.";$("selected-facts").hidden=true;$("selected-details").hidden=true;$("selected-copy").hidden=true;}
    else{
      selected=code;let d=row.dataset;$("selected-code").textContent=code;$("selected-city").textContent=fmt(d.city);$("selected-note").textContent=coords(row)?"Listed location · geographic coordinates":"Listed location · not mapped";$("selected-country").textContent=fmt(d.country)+(d.cc?" ("+d.cc+")":"");$("selected-region").textContent=fmt(d.r);$("selected-coords").textContent=coords(row)?`${Number(d.lat).toFixed(2)}, ${Number(d.lon).toFixed(2)}`:"Not available";$("selected-facts").hidden=false;$("selected-details").href="/c/"+code+"/";$("selected-details").hidden=false;$("selected-copy").hidden=false;
      if(locate&&coords(row)){const dot=dotByCode.get(code);if(dot){const xx=Number(dot.dataset.x),yy=Number(dot.dataset.y);setView(xx-100,yy-50,200,100);}}
    }
    for(const row of rows)row.classList.toggle("selected",row.dataset.code===selected);
    for(const d of dots){d.classList.toggle("selected",d.dataset.code===selected);if(d.dataset.code===selected)d.setAttribute("aria-current","true");else d.removeAttribute("aria-current");}
    $("copy-message").textContent="";updateUrl();
  }
  function revealSelection(){const title=$("selection-title");title.focus({preventScroll:true});title.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});}
  function hasFilters(){return !!(q.value.trim()||r.value||country.value||mappedOnly.checked);}
  function apply(resetPage=true){
    filtered=rows.filter(matching);if(resetPage)page=0;
    const allowed=new Set(filtered.map(row=>row.dataset.code));for(const d of dots){const isHidden=!allowed.has(d.dataset.code);d.toggleAttribute("hidden",isHidden);d.setAttribute("aria-hidden",isHidden?"true":"false");d.setAttribute("tabindex","-1");}
    const visible=filtered.filter(coords).length;$("filter-summary").textContent=`${filtered.length} locations · ${visible} mapped`;
    if(selected&&!allowed.has(selected))updateSelection("");
    const note=$("map-filter-note");note.hidden=visible!==0;note.textContent=filtered.length?"These "+filtered.length+" locations have no coordinates in the community inventory. They are listed in the directory below."+(r.value==="Asia"&&rows.some(row=>row.dataset.r==="Asia Pacific"&&coords(row))?" Select Asia Pacific for other Asian locations with coordinates.":""):"No locations match these filters. Try clearing filters.";
    if(hasFilters())fit();else setView(0,0,W,H);
    renderRows();updateUrl();
  }
  function setView(x,y,w,h){
    w=Math.min(W,Math.max(125,w));h=w*H/W;x=Math.max(0,Math.min(W-w,x));y=Math.max(0,Math.min(H-h,y));view={x,y,w,h};map.setAttribute("viewBox",`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
    $("zoom-in").disabled=w<=125.1;$("zoom-out").disabled=w>=999.9;
    // Keep marker tap targets legible when zoomed.
    const radius=3.6*w/W+1.4*(1-w/W);
    for(const dot of dots)dot.querySelector("circle").setAttribute("r",radius.toFixed(2));
  }
  function zoom(factor){const w=Math.min(W,Math.max(125,view.w*factor)),h=w*H/W;setView(view.x+(view.w-w)/2,view.y+(view.h-h)/2,w,h)}
  function fit(){
    const pts=filtered.filter(coords).map(x=>dotByCode.get(x.dataset.code)).filter(Boolean);
    if(!pts.length){setView(0,0,W,H);return;}
    const xs=pts.map(d=>Number(d.dataset.x)),ys=pts.map(d=>Number(d.dataset.y));
    const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
    const width=Math.min(W,Math.max(125,(xmax-xmin)*1.25,(ymax-ymin)*2.5,180));setView((xmin+xmax-width)/2,(ymin+ymax-width/2)/2,width,width/2);
  }
  function resetFilters(){q.value="";r.value="";country.value="";mappedOnly.checked=false;apply();}
  const p=new URLSearchParams(location.search);q.value=(p.get("q")||"").slice(0,100);if([...r.options].some(x=>x.value===p.get("region")))r.value=p.get("region");if([...country.options].some(x=>x.value===p.get("country")))country.value=p.get("country");mappedOnly.checked=p.get("mapped")==="1";apply();if(byCode.has(p.get("selected")))updateSelection(p.get("selected"),!hasFilters());
  q.addEventListener("input",()=>apply());r.addEventListener("change",()=>apply());country.addEventListener("change",()=>apply());mappedOnly.addEventListener("change",()=>apply());
  $("clear").addEventListener("click",()=>{resetFilters();updateSelection("");setView(0,0,W,H);q.focus()});
  $("prev").addEventListener("click",()=>{page=Math.max(0,page-1);renderRows()});$("next").addEventListener("click",()=>{page++;renderRows()});
  $("zoom-in").addEventListener("click",()=>zoom(.65));$("zoom-out").addEventListener("click",()=>zoom(1/.65));$("fit").addEventListener("click",fit);$("reset").addEventListener("click",()=>setView(0,0,W,H));
  document.querySelectorAll("[data-pan]").forEach(b=>b.addEventListener("click",()=>{const d=b.dataset.pan;setView(view.x+(d==="left"?-view.w/5:d==="right"?view.w/5:0),view.y+(d==="up"?-view.h/5:d==="down"?view.h/5:0),view.w,view.h)}));
  map.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse"&&e.button===0&&!e.target.closest(".p")){drag={x:e.clientX,y:e.clientY,startX:view.x,startY:view.y};map.setPointerCapture(e.pointerId)}});
  map.addEventListener("pointermove",e=>{if(!drag)return;let b=map.getBoundingClientRect();const scale=Math.min(b.width/view.w,b.height/view.h);setView(drag.startX-(e.clientX-drag.x)/scale,drag.startY-(e.clientY-drag.y)/scale,view.w,view.h)});
  map.addEventListener("pointerup",()=>{drag=null});map.addEventListener("pointercancel",()=>{drag=null});
  dots.forEach(d=>d.addEventListener("click",e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();updateSelection(d.dataset.code)}));
  $("t").addEventListener("click",e=>{const b=e.target.closest("[data-select]");if(!b)return;updateSelection(b.dataset.select,true);revealSelection()});
  const copy=async(text,target)=>{const ok=await window.globalnetCopy(text);target.textContent=ok?"Link copied.":"Copy was blocked. Use your address bar."};
  $("share").addEventListener("click",async()=>{const url=location.href,ok=await window.globalnetCopy(url);if(location.href===url)$("share-message").textContent=ok?"Link copied.":"Copy was blocked. Use your address bar.";});$("selected-copy").addEventListener("click",()=>selected&&copy(new URL("/c/"+selected+"/",location.origin).href,$("copy-message")));
  $("export-csv").addEventListener("click",()=>{
    const cols=["code","city","country","cca2","region","lat","lon"];
    const cell=s=>'"'+String(s??"").replace(/^[=+@\-\t\r]/,m=>"'"+m).replaceAll('"','""')+'"';
    const content=[cols.join(","),...filtered.map(x=>{const d=x.dataset;return [d.code,d.city,d.country,d.cc,d.r,d.lat,d.lon].map((v,i)=>i>=5&&/^-?\d+(?:\.\d+)?$/.test(v)?'"'+v+'"':cell(v)).join(",")})].join("\r\n")+"\r\n";
    const url=URL.createObjectURL(new Blob([content],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="globalnet-filtered.csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
  });
  async function edge(){
    const button=$("edge-recheck");button.disabled=true;$("edge-locate").disabled=true;
    $("edge-code").textContent="—";$("edge-city").textContent="Detecting connection…";for(const id of ["edge-country","edge-protocol","edge-tls"])$(id).textContent="—";$("edge-rtt").textContent="";
    try{
      const res=await fetch("/api/whereami",{cache:"no-store",signal:AbortSignal.timeout(10000)});if(!res.ok)throw Error();
      const d=await res.json();serving=/^[A-Z]{3}$/.test(d.colo)?d.colo:"";const row=byCode.get(serving);
      $("edge-code").textContent=serving||"—";$("edge-city").textContent=row?fmt(row.dataset.city):serving?"Not in inventory":"Unavailable";
      $("edge-country").textContent=typeof d.country==="string"&&/^[A-Z]{2}$/.test(d.country)?d.country:"—";$("edge-protocol").textContent=typeof d.protocol==="string"&&d.protocol?d.protocol:"—";$("edge-tls").textContent=typeof d.tls==="string"&&d.tls?d.tls:"—";
      $("edge-rtt").textContent=Number.isFinite(d.rttMs)&&d.rttMs>0?"TCP RTT "+d.rttMs+" ms":"TCP RTT unavailable";
      $("wa").textContent="Reports this request's serving edge, not your physical location or nearest routing hop.";
      for(const dot of dots)dot.classList.toggle("serving",dot.dataset.code===serving);
      $("edge-locate").disabled=!row;
    }catch{$("edge-city").textContent="Unavailable";$("wa").textContent="Connection diagnostic unavailable. Try Refresh.";serving="";for(const dot of dots)dot.classList.remove("serving");}finally{button.disabled=false;}
  }
  $("edge-locate").addEventListener("click",()=>{if(!byCode.has(serving))return;resetFilters();updateSelection(serving,true);revealSelection()});
  $("edge-recheck").addEventListener("click",edge);edge();
})();
