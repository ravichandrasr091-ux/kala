(function () {
  const ADMIN_EMAIL = "ravichandrasr091@gmail.com".toLowerCase();
  const API_BASE = (window.KALA_API_BASE || "https://kala-ai.ravichandrasr091.workers.dev").replace(/\/$/, "");
  const LOG_KEY = "kala_dev_users_local_v1";

  function getCurrentUser() {
    const readers = [
      () => JSON.parse(localStorage.getItem("kala_user") || "null"),
      () => JSON.parse(localStorage.getItem("user") || "null"),
      () => window.__kalaUser || null,
      () => {
        const email = localStorage.getItem("kala_email") || localStorage.getItem("user_email") || "";
        const name = localStorage.getItem("kala_name") || localStorage.getItem("user_name") || "";
        return email ? { email, name } : null;
      }
    ];
    for (const read of readers) {
      try {
        const u = read();
        if (u && (u.email || u.user_email)) {
          return {
            email: String(u.email || u.user_email).trim().toLowerCase(),
            name: String(u.name || u.full_name || u.displayName || "").trim()
          };
        }
      } catch (_) {}
    }
    return null;
  }

  function isAdmin(user) {
    return !!(user && user.email && user.email.toLowerCase() === ADMIN_EMAIL);
  }

  function recordLocalUser(user) {
    if (!user || !user.email) return;
    try {
      const list = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
      const now = new Date().toISOString();
      const idx = list.findIndex((r) => r.email === user.email);
      if (idx >= 0) {
        list[idx].lastLogin = now;
        if (user.name) list[idx].name = user.name;
      } else {
        list.unshift({
          name: user.name || "-",
          email: user.email,
          provider: "google/email",
          firstSeen: now,
          lastLogin: now
        });
      }
      localStorage.setItem(LOG_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  async function fetchUsers() {
    const token = localStorage.getItem("kala_auth_token") || localStorage.getItem("kala_token") || "";
    const headers = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = "Bearer " + token;

    try {
      const res = await fetch(API_BASE + "/v1/admin/users?email=" + encodeURIComponent(ADMIN_EMAIL), {
        method: "GET",
        headers
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (Array.isArray(data.users)) return { source: "worker", users: data.users };
    } catch (_) {}

    const local = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
    return { source: "local", users: local };
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function exportCsv(rows) {
    const header = ["Name", "Email", "Provider", "Last Login"];
    const lines = [header.join(",")].concat(
      rows.map((r) => [
        '"' + String(r.name || "").replace(/"/g, '""') + '"',
        '"' + String(r.email || "").replace(/"/g, '""') + '"',
        '"' + String(r.provider || "email").replace(/"/g, '""') + '"',
        '"' + String(r.lastLogin || r.last_login || "").replace(/"/g, '""') + '"'
      ].join(","))
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "kala-users.csv";
    a.click();
  }

  async function openDashboard() {
    if (document.getElementById("kalaDevDashOverlay")) return;
    if (!isAdmin(getCurrentUser())) return;

    const overlay = document.createElement("div");
    overlay.id = "kalaDevDashOverlay";
    overlay.style.cssText = "position:fixed;inset:0;z-index:100090;background:rgba(0,0,0,0.72);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit;color:#f3f4f6;";
    overlay.innerHTML =
      '<div style="width:100%;max-width:860px;max-height:85vh;background:#111318;border:1px solid rgba(255,255,255,0.12);border-radius:16px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.55);">' +
        '<div style="padding:18px 22px;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">' +
          '<div>' +
            '<div style="font-size:16px;font-weight:600;">Developer Dashboard (Admin Only)</div>' +
            '<div style="font-size:12px;color:#9ca3af;" id="kalaDashMeta">Loading users...</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;">' +
            '<input id="kalaDashSearch" type="text" placeholder="Search name or email..." style="padding:7px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.14);background:#0b0d11;color:#fff;font-size:13px;outline:none;width:210px;" />' +
            '<button id="kalaDashExport" type="button" style="padding:7px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.06);color:#e5e7eb;font-size:12px;cursor:pointer;">Export CSV</button>' +
            '<button id="kalaDashClose" type="button" style="padding:7px 12px;border-radius:8px;border:0;background:#ef4444;color:#fff;font-size:12px;cursor:pointer;">Close</button>' +
          '</div>' +
        '</div>' +
        '<div style="overflow:auto;padding:12px 22px 20px;">' +
          '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
            '<thead>' +
              '<tr style="text-align:left;color:#9ca3af;border-bottom:1px solid rgba(255,255,255,0.1);">' +
                '<th style="padding:10px 8px;">Name</th>' +
                '<th style="padding:10px 8px;">Email</th>' +
                '<th style="padding:10px 8px;">Provider</th>' +
                '<th style="padding:10px 8px;">Last Login</th>' +
              '</tr>' +
            '</thead>' +
            '<tbody id="kalaDashRows"></tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);
    overlay.querySelector("#kalaDashClose").onclick = () => overlay.remove();
    overlay.addEventListener("click", (e) => { if (e.target === overlay) overlay.remove(); });

    const { source, users } = await fetchUsers();
    const meta = overlay.querySelector("#kalaDashMeta");
    const tbody = overlay.querySelector("#kalaDashRows");
    const search = overlay.querySelector("#kalaDashSearch");
    meta.textContent = users.length + " user(s) • source: " + (source === "worker" ? "Cloudflare KV" : "local preview");

    function renderRows(q) {
      const needle = (q || "").trim().toLowerCase();
      const filtered = users.filter((u) => ((u.name || "") + " " + (u.email || "")).toLowerCase().includes(needle));
      if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="4" style="padding:18px 8px;color:#9ca3af;text-align:center;">No matching users yet.</td></tr>';
        return;
      }
      tbody.innerHTML = filtered.map((u) => {
        const dt = u.lastLogin || u.last_login || "";
        const fmt = dt ? new Date(dt).toLocaleString() : "-";
        return '<tr style="border-bottom:1px solid rgba(255,255,255,0.06);">' +
          '<td style="padding:10px 8px;color:#f3f4f6;">' + escapeHtml(u.name || "-") + '</td>' +
          '<td style="padding:10px 8px;color:#93c5fd;">' + escapeHtml(u.email || "-") + '</td>' +
          '<td style="padding:10px 8px;color:#9ca3af;">' + escapeHtml(u.provider || "email") + '</td>' +
          '<td style="padding:10px 8px;color:#9ca3af;">' + escapeHtml(fmt) + '</td>' +
        '</tr>';
      }).join("");
    }

    renderRows("");
    search.addEventListener("input", () => renderRows(search.value));
    overlay.querySelector("#kalaDashExport").onclick = () => exportCsv(users);
  }

  function injectAdminTab() {
    const user = getCurrentUser();
    if (user) recordLocalUser(user);

    const existing = document.getElementById("kalaDevDashTab");
    if (!isAdmin(user)) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;

    const sidebar = document.querySelector("aside, nav, [class*='sidebar'], [class*='rail']");
    if (!sidebar) return;

    const btn = document.createElement("button");
    btn.id = "kalaDevDashTab";
    btn.type = "button";
    btn.textContent = "Dev Dashboard";
    btn.style.cssText = "display:flex;align-items:center;gap:8px;width:calc(100% - 16px);margin:6px 8px;padding:9px 12px;border-radius:10px;border:1px solid rgba(96,165,250,0.28);background:rgba(59,130,246,0.12);color:#93c5fd;font-size:13px;font-weight:500;cursor:pointer;text-align:left;";
    btn.addEventListener("click", openDashboard);

    const footer = sidebar.querySelector("footer, [class*='footer'], [class*='account']");
    if (footer && footer.parentElement) footer.parentElement.insertBefore(btn, footer);
    else sidebar.appendChild(btn);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", injectAdminTab);
  else injectAdminTab();
  setInterval(injectAdminTab, 1800);
})();