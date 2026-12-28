(function () {
  const META_KEY = "kala_chat_meta_v1";
  const NOTEBOOKS_KEY = "kala_notebooks_v1";
  let popover = null;

  const style = document.createElement("style");
  style.id = "kala-chat-menu-style";
  style.textContent = `
    .kala-chat-row { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 6px; border-radius: 10px; }
    .kala-chat-row.is-unread .kala-chat-title::before {
      content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 999px;
      background: #60a5fa; margin-right: 6px; vertical-align: middle;
    }
    .kala-chat-menu-btn {
      flex: 0 0 auto; width: 26px; height: 26px; border-radius: 8px; border: 0;
      background: transparent; color: #9ca3af; cursor: pointer; display: grid; place-items: center;
    }
    .kala-chat-menu-btn:hover { background: rgba(255,255,255,0.08); color: #fff; }
    .kala-chat-popover {
      position: fixed; z-index: 9999; min-width: 192px; padding: 6px; border-radius: 12px;
      background: #1b1d21; border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 12px 32px rgba(0,0,0,0.55);
    }
    .kala-chat-popover button {
      width: 100%; display: flex; align-items: center; gap: 8px; padding: 8px 10px;
      border: 0; border-radius: 8px; background: transparent; color: #e5e7eb;
      font-size: 13px; text-align: left; cursor: pointer;
    }
    .kala-chat-popover button:hover { background: rgba(255,255,255,0.08); }
    .kala-chat-popover button.danger { color: #f87171; }
    .kala-section-label { font-size: 11px; color: #9ca3af; padding: 8px 8px 4px; letter-spacing: 0.02em; }
    .kala-toast {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 10000;
      background: #1f242d; color: #f3f4f6; border: 1px solid rgba(255,255,255,0.14);
      padding: 8px 14px; border-radius: 999px; font-size: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.45);
    }
  `;
  document.head.appendChild(style);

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

  function findChatList() {
    const candidates = document.querySelectorAll("aside nav, aside ul, aside [class*='history'], aside [class*='recent'], [data-chat-list]");
    for (const el of candidates) {
      const items = Array.from(el.children).filter((c) =>
        c.tagName === "BUTTON" || c.tagName === "A" || c.tagName === "LI" || c.querySelector("button, a")
      );
      if (items.length >= 1) return el;
    }
    return null;
  }

  function enhanceRows() {
    const container = findChatList();
    if (!container) return;
    const meta = loadMeta();
    const rows = Array.from(container.children).filter(
      (el) => !el.classList.contains("kala-section-label") && el.tagName !== "STYLE" && el.tagName !== "SCRIPT"
    );

    rows.forEach((row, idx) => {
      row.classList.add("kala-chat-row");
      const chatId = row.dataset.chatId || row.getAttribute("data-id") || ("chat_" + idx);
      row.dataset.chatId = chatId;
      const info = meta[chatId] || {};

      const titleEl = row.querySelector(".kala-chat-title") || row.querySelector("span, a, button");
      if (titleEl) {
        titleEl.classList.add("kala-chat-title");
        if (info.title) titleEl.textContent = info.title;
      }
      row.classList.toggle("is-unread", !!info.unread);

      row.querySelectorAll("button").forEach((b) => {
        if (!b.classList.contains("kala-chat-menu-btn") && (b.textContent || "").trim() === "×") {
          b.style.display = "none";
        }
      });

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
          openPopover(btn, row, chatId, titleEl);
        });
        row.appendChild(btn);
      }
    });

    const latestMeta = loadMeta();
    const pinned = rows.filter((r) => !!(latestMeta[r.dataset.chatId] || {}).pinned);
    const unpinned = rows.filter((r) => !(latestMeta[r.dataset.chatId] || {}).pinned);

    container.querySelectorAll(".kala-section-label").forEach((l) => l.remove());
    if (pinned.length) {
      const pLbl = document.createElement("div");
      pLbl.className = "kala-section-label";
      pLbl.textContent = "Pinned";
      container.prepend(pLbl);
      pinned.slice().reverse().forEach((r) => pLbl.after(r));
    }
    unpinned.forEach((r) => container.appendChild(r));
  }

  function openPopover(anchor, row, chatId, titleEl) {
    closePopover();
    const rect = anchor.getBoundingClientRect();
    const meta = loadMeta();
    const info = meta[chatId] || {};

    const pop = document.createElement("div");
    pop.className = "kala-chat-popover";
    pop.style.top = Math.min(window.innerHeight - 250, rect.bottom + 4) + "px";
    pop.style.left = Math.min(window.innerWidth - 210, Math.max(8, rect.left)) + "px";

    const add = (label, cls, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      if (cls) b.className = cls;
      b.textContent = label;
      b.addEventListener("click", () => { closePopover(); fn(); });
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
      enhanceRows();
      toast(info.pinned ? "Unpinned chat" : "Pinned chat");
    });

    add("Rename", "", () => {
      const current = (titleEl && titleEl.textContent ? titleEl.textContent : "Chat").trim();
      const next = prompt("Rename conversation:", current);
      if (!next || !next.trim()) return;
      const m = loadMeta();
      m[chatId] = { ...m[chatId], title: next.trim() };
      saveMeta(m);
      enhanceRows();
      toast("Renamed");
    });

    add(info.unread ? "Mark as read" : "Mark as unread", "", () => {
      const m = loadMeta();
      m[chatId] = { ...m[chatId], unread: !info.unread };
      saveMeta(m);
      enhanceRows();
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
      row.remove();
      toast("Conversation deleted");
    });

    document.body.appendChild(pop);
    popover = pop;
  }

  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(enhanceRows, 80);
  };

  const obs = new MutationObserver(schedule);
  document.addEventListener("DOMContentLoaded", () => {
    enhanceRows();
    obs.observe(document.body, { childList: true, subtree: true });
  });
  setTimeout(enhanceRows, 300);
})();