(function () {
  try {
    const ADMIN_EMAIL = "ravichandrasr091@gmail.com".toLowerCase();
    const LOG_KEY = "kala_dev_users_local_v1";

    function getCurrentUser() {
      for (const st of [window.localStorage, window.sessionStorage]) {
        if (!st) continue;
        for (let i = 0; i < st.length; i++) {
          const k = st.key(i);
          const raw = st.getItem(k) || "";
          if (raw.toLowerCase().includes(ADMIN_EMAIL)) {
            try {
              const p = JSON.parse(raw);
              const email = (p?.email || p?.user?.email || ADMIN_EMAIL).toLowerCase();
              if (email === ADMIN_EMAIL) return { email, name: p?.name || p?.user?.name || "Ravichandra S R" };
            } catch (_) {
              return { email: ADMIN_EMAIL, name: "Ravichandra S R" };
            }
          }
        }
      }
      return null;
    }

    function recordLocalUser(user) {
      if (!user || !user.email) return;
      const list = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
      const now = new Date().toISOString();
      const idx = list.findIndex((r) => r.email === user.email);
      if (idx >= 0) { list[idx].lastLogin = now; if (user.name) list[idx].name = user.name; }
      else list.unshift({ name: user.name || "-", email: user.email, provider: "google/email", firstSeen: now, lastLogin: now });
      localStorage.setItem(LOG_KEY, JSON.stringify(list));
    }

    function syncTab() {
      const user = getCurrentUser();
      if (user) recordLocalUser(user);
      const isAdmin = !!(user && user.email === ADMIN_EMAIL);
      const existing = document.getElementById("kalaDevDashTab");
      if (!isAdmin) { if (existing) existing.remove(); return; }
      if (existing) return;

      const link = document.createElement("a");
      link.id = "kalaDevDashTab";
      link.href = "dashboard.html";
      link.textContent = "Dev Dashboard";

      const sidebar = document.querySelector("#rail, aside, nav, [class*='sidebar'], [class*='rail']");
      if (sidebar) {
        link.style.cssText = "display:flex;align-items:center;gap:8px;width:calc(100% - 16px);margin:6px 8px;padding:9px 12px;border-radius:10px;border:1px solid rgba(96,165,250,0.28);background:rgba(59,130,246,0.12);color:#93c5fd;font-size:13px;font-weight:500;text-decoration:none;box-sizing:border-box;";
        const footer = sidebar.querySelector("footer, [class*='footer'], [class*='account']");
        if (footer && footer.parentElement) footer.parentElement.insertBefore(link, footer);
        else sidebar.appendChild(link);
      } else {
        link.style.cssText = "position:fixed;left:12px;bottom:56px;z-index:99999;padding:8px 12px;border-radius:10px;border:1px solid rgba(96,165,250,0.35);background:rgba(17,21,29,0.92);color:#93c5fd;font-size:12px;font-weight:500;text-decoration:none;";
        document.body.appendChild(link);
      }
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", syncTab);
    else syncTab();
    setInterval(syncTab, 1500);
  } catch (e) { console.error(e); }
})();