(function () {
  try {
    const ADMIN_EMAIL = "ravichandrasr091@gmail.com".toLowerCase();
    const LOG_KEY = "kala_dev_users_local_v1";

    function getCurrentUser() {
  const admin = "ravichandrasr091@gmail.com".toLowerCase();
  for (const st of [window.localStorage, window.sessionStorage]) {
    if (!st) continue;
    for (let i = 0; i < st.length; i++) {
      const k = st.key(i);
      const raw = st.getItem(k) || "";
      if (raw.toLowerCase().includes(admin)) {
        try {
          const parsed = JSON.parse(raw);
          const email = (parsed?.email || parsed?.user?.email || admin).toLowerCase();
          const name = parsed?.name || parsed?.user?.name || parsed?.displayName || "Ravichandra S R";
          if (email === admin) return { email, name };
        } catch (_) {
          return { email: admin, name: "Ravichandra S R" };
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

      const sidebar = document.querySelector("aside, nav, [class*='sidebar'], [class*='rail']");
      if (!sidebar) return;

      const link = document.createElement("a");
      link.id = "kalaDevDashTab";
      link.href = "dashboard.html";
      link.textContent = "Dev Dashboard";
      link.style.cssText = "display:flex;align-items:center;gap:8px;width:calc(100% - 16px);margin:6px 8px;padding:9px 12px;border-radius:10px;border:1px solid rgba(96,165,250,0.28);background:rgba(59,130,246,0.12);color:#93c5fd;font-size:13px;font-weight:500;text-decoration:none;box-sizing:border-box;";

      const footer = sidebar.querySelector("footer, [class*='footer'], [class*='account']");
      if (footer && footer.parentElement) footer.parentElement.insertBefore(link, footer);
      else sidebar.appendChild(link);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", syncTab);
    else syncTab();
    setInterval(syncTab, 1800);
  } catch (e) { console.error(e); }
})();