(function () {
  const META_KEY = "kala_chat_meta_v1";
  const NOTEBOOKS_KEY = "kala_notebooks_v1";
  let popover = null;
  let openForId = null;

  const style = document.createElement("style");
  style.id = "kala-chat-menu-style";
  style.textContent = `
    #historyList .kala-chat-row { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    #historyList .kala-chat-row.is-unread .kala-chat-title::before {
      content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 999px;
      background: #60a5fa; margin-right: 6px; vertical-align: middle;
    }
    #historyList .kala-inline-del { display: none !important; }
    .kala-chat-menu-btn {
      flex: 0 0 auto; width: 28px; height: 28px; border-radius: 8px; border: 0;
      background: transparent; color: #9ca3af; cursor: pointer; display: grid; place-items: center;
      position: relative; z-index: 5;
    }
    .kala-chat-menu-btn:hover, .kala-chat-menu-btn[aria-expanded="true"] {
      background: rgba(255,255,255,0.12); color: #fff;
    }
    .kala-chat-popover {
      position: fixed; z-index: 99999; min-width: 210px; padding: 6px; border-radius: 14px;
      background: #1e1f22; border: 1px solid rgba(255,255,255,0.12);
      box-shadow: 0 14px 36px rgba(0,0,0,0.65); font-family: inherit;
    }
    .kala-chat-popover button {
      width: 100%; display: flex; align-items: center; gap: 10px; padding: 9px 12px;
      border: 0; border-radius: 10px; background: transparent; color: #e5e7eb;
      font-size: 13px; text-align: left; cursor: pointer; line-height: 1.2;
    }
    .kala-chat-popover button:hover { background: rgba(255,255,255,0.09); }
    .kala-chat-popover button svg { width: 16px; height: 16px; flex: 0 0 16px; opacity: 0.9; }
    .kala-chat-popover button.danger { color: #f87171; }
    .kala-section-label { font-size: 11px; color: #9ca3af; padding: 8px 10px 4px; letter-spacing: 0.02em; }
    .kala-toast {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 100000;
      background: #1f242d; color: #f3f4f6; border: 1px solid rgba(255,255,255,0.16);
      padding: 8px 14px; border-radius: 999px; font-size: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.5);
    }
  `;
  const oldStyle = document.getElementById("kala-chat-menu-style");
  if (oldStyle) oldStyle.remove();
  document.head.appendChild(style);

  const ICONS = {
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 1 1 0 0 0 1-1V4H7v1a1 1 0 0 0 1 1 1 1 0 0 1 1 1z"/></svg>',
    rename: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    unread: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    notebook: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  };

  function loadMeta() {
    try { return JSON.parse(localStorage.getItem(META_KEY) || "{}"); } catch (_) { return {}; }
  }
  function saveMeta(m) {
    try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (_) {}
  }
  function toast(msg) {
    const t = document.createElement("div");
    t.className = "kala-toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }
  function closePopover() {
    document.querySelectorAll(".kala-chat-menu-btn[aria-expanded='true']").forEach((b) => b.setAttribute("aria-expanded", "false"));
    if (popover) { popover.remove(); popover = null; openForId = null; }
  }

  // Capture-phase click handler so parent row onclick never swallows the ⋮ button
  document.addEventListener("click", (e) => {
    const menuBtn = e.target.closest && e.target.closest(".kala-chat-menu-btn");
    if (menuBtn) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const row = menuBtn.closest(".kala-chat-row");
      if (!row) return;
      const chatId = row.dataset.chatId;
      if (popover && openForId === chatId) {
        closePopover();
        return;
      }
      const titleSpan = row.querySelector(".kala-chat-title") || row.querySelector("span.truncate") || row.querySelector("span");
      const inlineDel = Array.from(row.querySelectorAll("button")).find((b) => !b.classList.contains("kala-chat-menu-btn"));
      openPopover(menuBtn, row, chatId, titleSpan, inlineDel);
      return;
    }

    if (popover && !popover.contains(e.target)) {
      closePopover();
    }
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePopover();
  });

  function enhanceHistoryList() {
    if (popover) return; // Don't reorder DOM while the menu is open
    const list = document.getElementById("historyList");
    if (!list) return;
    const meta = loadMeta();
    const rows = Array.from(list.children).filter((el) => !el.classList.contains("kala-section-label"));

    rows.forEach((row, idx) => {
      row.classList.add("kala-chat-row");
      const titleSpan = row.querySelector("span.truncate") || row.querySelector("span");
      const chatId = row.dataset.chatId || (titleSpan ? ("title_" + titleSpan.textContent.trim()) : ("chat_" + idx));
      row.dataset.chatId = chatId;
      const info = meta[chatId] || {};

      if (titleSpan) {
        titleSpan.classList.add("kala-chat-title");
        if (info.title) titleSpan.textContent = info.title;
      }
      row.classList.toggle("is-unread", !!info.unread);

      const inlineDel = Array.from(row.querySelectorAll("button")).find((b) => !b.classList.contains("kala-chat-menu-btn"));
      if (inlineDel) inlineDel.classList.add("kala-inline-del");

      if (!row.querySelector(".kala-chat-menu-btn")) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "kala-chat-menu-btn";
        btn.title = "Chat options";
        btn.setAttribute("aria-label", "Chat options");
        btn.setAttribute("aria-expanded", "false");
        btn.innerHTML = "&#8942;";
        row.appendChild(btn);
      }
    });

    const latest = loadMeta();
    const pinned = rows.filter((r) => !!(latest[r.dataset.chatId] || {}).pinned);
    const unpinned = rows.filter((r) => !(latest[r.dataset.chatId] || {}).pinned);

    list.querySelectorAll(".kala-section-label").forEach((l) => l.remove());
    if (pinned.length) {
      const pLbl = document.createElement("div");
      pLbl.className = "kala-section-label";
      pLbl.textContent = "Pinned";
      list.prepend(pLbl);
      pinned.slice().reverse().forEach((r) => pLbl.after(r));
    }
    unpinned.forEach((r) => list.appendChild(r));
  }

  function openPopover(anchor, row, chatId, titleSpan, inlineDel) {
    closePopover();
    const rect = anchor.getBoundingClientRect();
    const meta = loadMeta();
    const info = meta[chatId] || {};
    anchor.setAttribute("aria-expanded", "true");

    const pop = document.createElement("div");
    pop.className = "kala-chat-popover";

    // Place to the right of the ⋮ button (like Gemini) if space allows
    const preferredLeft = rect.right + 8;
    const left = preferredLeft + 220 < window.innerWidth
      ? preferredLeft
      : Math.max(8, rect.left - 218);
    const top = Math.min(window.innerHeight - 280, Math.max(8, rect.top));
    pop.style.left = left + "px";
    pop.style.top = top + "px";

    const add = (icon, label, cls, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      if (cls) b.className = cls;
      b.innerHTML = icon + "<span>" + label + "</span>";
      b.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        closePopover();
        fn();
      });
      pop.appendChild(b);
    };

    add(ICONS.share, "Share conversation", "", () => {
      const url = location.origin + location.pathname + "?chat=" + encodeURIComponent(chatId);
      if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
      toast("Share link copied");
    });

    add(ICONS.pin, info.pinned ? "Unpin" : "Pin", "", () => {
      const m = loadMeta();
      m[chatId] = { ...m[chatId], pinned: !info.pinned };
      saveMeta(m);
      enhanceHistoryList();
      toast(info.pinned ? "Unpinned chat" : "Pinned chat");
    });

    add(ICONS.rename, "Rename", "", () => {
      const current = (titleSpan && titleSpan.textContent ? titleSpan.textContent : "Chat").trim();
      const next = prompt("Rename conversation:", current);
      if (!next || !next.trim()) return;
      const m = loadMeta();
      m[chatId] = { ...m[chatId], title: next.trim() };
      saveMeta(m);
      if (window.state && Array.isArray(window.state.chats)) {
        const hit = window.state.chats.find((c) => c.id === chatId);
        if (hit) hit.title = next.trim();
      }
      enhanceHistoryList();
      toast("Renamed");
    });

    add(ICONS.unread, info.unread ? "Mark as read" : "Mark as unread", "", () => {
      const m = loadMeta();
      m[chatId] = { ...m[chatId], unread: !info.unread };
      saveMeta(m);
      enhanceHistoryList();
    });

    add(ICONS.notebook, "Add to notebook", "", () => {
      const nb = prompt("Notebook name:", info.notebook || "General");
      if (!nb || !nb.trim()) return;
      const clean = nb.trim();
      const m = loadMeta();
      m[chatId] = { ...m[chatId], notebook: clean };
      saveMeta(m);
      try {
        const list = JSON.parse(localStorage.getItem(NOTEBOOKS_KEY) || "[]");
        if (!list.includes(clean)) {
          list.push(clean);
          localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(list));
        }
      } catch (_) {}
      toast('Added to "' + clean + '"');
    });

    add(ICONS.del, "Delete", "danger", () => {
      if (!confirm("Delete this conversation?")) return;
      const m = loadMeta();
      delete m[chatId];
      saveMeta(m);
      if (typeof window.deleteChat === "function" && chatId && !chatId.startsWith("title_")) {
        window.deleteChat(chatId, new Event("click"));
      } else if (inlineDel) {
        inlineDel.click();
      } else {
        row.remove();
      }
      enhanceHistoryList();
      toast("Conversation deleted");
    });

    document.body.appendChild(pop);
    popover = pop;
    openForId = chatId;
  }

  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(enhanceHistoryList, 60);
  };

  function start() {
    enhanceHistoryList();
    const list = document.getElementById("historyList") || document.body;
    new MutationObserver(schedule).observe(list, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
  setInterval(enhanceHistoryList, 1200);
})();