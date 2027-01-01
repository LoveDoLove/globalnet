(() => {
  // One first-party pageview per navigation; no cookies, polling or identity storage.
  try { navigator.sendBeacon("/api/hit", new Blob([JSON.stringify({path:location.pathname,ref:document.referrer})],{type:"application/json"})); } catch {}
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; }
    catch {
      let field=document.createElement("textarea");field.value=text;field.setAttribute("readonly","");field.style.position="fixed";field.style.opacity="0";document.body.append(field);field.select();let ok=false;try{ok=document.execCommand("copy")}catch{}field.remove();return ok;
    }
  };
  window.globalnetCopy=copy;
  document.querySelectorAll("[data-copy-current]").forEach(button=>button.addEventListener("click",async()=>{
    const ok=await copy(location.href);
    const out=document.querySelector("[data-copy-status]");if(out)out.textContent=ok?"Link copied.":"Copy was blocked. Use your address bar.";
  }));
})();
