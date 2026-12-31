(function () {
  try {
    if (document.getElementById("kalaApkTab")) return;
    function inject() {
      if (document.getElementById("kalaApkTab")) return;
      const link = document.createElement("a");
      link.id = "kalaApkTab";
      link.href = "apks.html";
      link.textContent = "APK Releases";
      const sidebar = document.querySelector("#rail, aside, nav, [class*='sidebar'], [class*='rail']");
      if (sidebar) {
        link.style.cssText = "display:flex;align-items:center;gap:8px;width:calc(100% - 16px);margin:6px 8px;padding:9px 12px;border-radius:10px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.04);color:#e5e7eb;font-size:13px;font-weight:500;text-decoration:none;box-sizing:border-box;";
        const footer = sidebar.querySelector("footer, [class*='footer'], [class*='account']");
        if (footer && footer.parentElement) footer.parentElement.insertBefore(link, footer);
        else sidebar.appendChild(link);
      }
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inject);
    else inject();
    setInterval(inject, 1500);
  } catch (_) {}
})();