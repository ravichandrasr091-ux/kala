(function () {
  const META_KEY = "kala_chat_meta_v1";
  const NOTEBOOKS_KEY = "kala_notebooks_v1";
  let popover = null;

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
      flex: 0 0 auto; width: 26px; height: 26px; border-radius: 8px; border: 0;
      background: transparent; color: #9ca3af; cursor: pointer; display: grid; place-items: center;
      opacity: 0.85;
    }
    .kala-chat-menu-btn:hover { background: rgba(255,255,255,0.10); color: #fff; opacity: 1; }
    .kala-chat-popover {
      position: fixed; z-index: 9999; min-width: 196px; padding: 6px; border-radius: 12px;
      background: #1b1d21; border: 1px solid rgba(255,255,255,0.14); box-shadow: 0 12px 32px rgba(0,0,0,0.6);
    }
    .kala-chat-popover button {
      width: 100%; display: flex; align-items: center; gap: 8px; padding: 8px 10px;
      border: 0; border-radius: 8px; background: transparent; color: #e5e7eb;
      font-size: 13px; text-align: left; cursor: pointer;
    }
    .kala-chat-popover button:hover { background: rgba(255,255,255,0.09); }
    .kala-chat-popover button.danger { color: #f87171; }
    .kala-section-label { font-size: 11px; color: #9ca3af; padding: 8px 10px 4px; letter-spacing: 0.02em; }
    .kala-toast {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 10000;
      background: #1f242d; color: #f3f4f6; border: 1px solid rgba(255,255,255,0.16);
      padding: 8px 14px; border-radius: 999px; font-size: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.5);
    }
  `;
  if (!document.getElementById("kala-chat-menu-style")) document.head.appendChild(style);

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
    if (popover) { popover.remove(); popover = null; }
  }
  document.addEventListener("click", (e) => {
    if (popover && !popover.contains(e.target) && !e.target.closest(".kala-chat-menu-btn")) {
      closePopover();
    }
  });

  function enhanceHistoryList() {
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

      const inlineDel = row.querySelector("button");
      if (inlineDel && !inlineDel.classList.contains("kala-chat-menu-btn")) {
        inlineDel.classList.add("kala-inline-del");
      }

      if (!row.querySelector(".kala-chat-menu-btn")) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "kala-chat-menu-btn";
        btn.title = "Chat options";
        btn.setAttribute("aria-label", "Chat options");
        btn.innerHTML = "&#8942;";
        btn.addEventListener("click", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          openPopover(btn, row, chatId, titleSpan, inlineDel);
        });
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

    const pop = document.createElement("div");
    pop.className = "kala-chat-popover";
    pop.style.top = Math.min(window.innerHeight - 255, rect.bottom + 4) + "px";
    pop.style.left = Math.min(window.innerWidth - 215, Math.max(8, rect.left - 150)) + "px";

    const add = (label, cls, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      if (cls) b.className = cls;
      b.textContent = label;
      b.addEventListener("click", (ev) => { ev.stopPropagation(); closePopover(); fn(); });
      pop.appendChild(b);
    };

    add("Share conversation", "", () => {
      const url = location.origin + location.pathname + "?chat=" + encodeURIComponent(chatId);
      if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
      toast("Share link copied");
    });

    add(info.pinned ? "Unpin" : "Pin", "", () => {
      const m = loadMeta();
      m[chatId] = { ...m[chatId], pinned: !info.pinned };
      saveMeta(m);
      enhanceHistoryList();
      toast(info.pinned ? "Unpinned chat" : "Pinned chat");
    });

    add("Rename", "", () => {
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

    add(info.unread ? "Mark as read" : "Mark as unread", "", () => {
      const m = loadMeta();
      m[chatId] = { ...m[chatId], unread: !info.unread };
      saveMeta(m);
      enhanceHistoryList();
    });

    add("Add to notebook", "", () => {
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

    add("Delete", "danger", () => {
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
  }

  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(enhanceHistoryList, 40);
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
  setInterval(enhanceHistoryList, 1000);
})();