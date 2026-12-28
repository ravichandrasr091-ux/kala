(function () {
  const META_KEY = "kala_chat_meta_v1";
  const NOTEBOOKS_KEY = "kala_notebooks_v1";
  let popover = null;
  let openForId = null;
  let activeModal = null;
  let isEnhancing = false;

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
    .kala-section-label { font-size: 11px; color: #9ca3af; padding: 8px 10px 4px; letter-spacing: 0.02em; font-weight: 500; }
    .kala-toast {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 100001;
      background: #1f242d; color: #f3f4f6; border: 1px solid rgba(255,255,255,0.16);
      padding: 8px 14px; border-radius: 999px; font-size: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.5);
    }
    .kala-modal-backdrop {
      position: fixed; inset: 0; z-index: 100000; display: grid; place-items: center;
      background: rgba(0,0,0,0.62); backdrop-filter: blur(4px); padding: 16px;
    }
    .kala-modal-card {
      width: 100%; max-width: 400px; border-radius: 18px; padding: 20px;
      background: #1e1f22; border: 1px solid rgba(255,255,255,0.14);
      box-shadow: 0 20px 50px rgba(0,0,0,0.7); color: #f3f4f6; font-family: inherit;
    }
    .kala-modal-title { font-size: 15px; font-weight: 600; margin: 0 0 6px; }
    .kala-modal-desc { font-size: 13px; color: #9ca3af; margin: 0 0 14px; line-height: 1.45; }
    .kala-modal-input {
      width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 12px;
      border: 1px solid rgba(255,255,255,0.16); background: #131417; color: #fff;
      font-size: 14px; outline: none;
    }
    .kala-modal-input:focus { border-color: #60a5fa; }
    .kala-modal-actions {
      display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px;
    }
    .kala-modal-btn {
      padding: 8px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14);
      background: transparent; color: #e5e7eb; font-size: 13px; cursor: pointer;
    }
    .kala-modal-btn:hover { background: rgba(255,255,255,0.08); }
    .kala-modal-btn.primary {
      background: #e5e7eb; color: #111317; border-color: transparent; font-weight: 600;
    }
    .kala-modal-btn.primary:hover { background: #ffffff; }
    .kala-modal-btn.danger {
      background: rgba(248,113,113,0.16); color: #fca5a5; border-color: rgba(248,113,113,0.35); font-weight: 600;
    }
    .kala-modal-btn.danger:hover { background: rgba(248,113,113,0.26); }

    /* Sidebar reorder: Library/Images/Scheduled/Notebooks on top, Recent chats on bottom */
    #rail.kala-reordered { display: flex !important; flex-direction: column !important; }
    #rail .kala-order-top    { order: 1; }
    #rail .kala-order-nav    { order: 2; }
    #rail .kala-order-sync   { order: 3; }
    #rail .kala-order-recent-label { order: 4; }
    #rail .kala-order-history { order: 5; flex: 1 1 auto !important; min-height: 0 !important; overflow-y: auto !important; }
    #rail .kala-order-footer { order: 99; }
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

  function reorderSidebar() {
    const rail = document.getElementById("rail") || document.querySelector("aside");
    const list = document.getElementById("historyList");
    if (!rail || !list) return;
    rail.classList.add("kala-reordered");

    const children = Array.from(rail.children);
    children.forEach((el) => {
      const text = (el.textContent || "").trim();
      if (el === list || el.contains(list)) {
        el.classList.add("kala-order-history");
      } else if (/^Recent$/i.test(text)) {
        el.classList.add("kala-order-recent-label");
      } else if (/\bLibrary\b/i.test(text) && /\bImages\b/i.test(text)) {
        el.classList.add("kala-order-nav");
      } else if (/\bSync\b/i.test(text) && el.children.length <= 4 && !/\bNew chat\b/i.test(text)) {
        el.classList.add("kala-order-sync");
      } else if (/\bRavichandra\b/i.test(text) || el.querySelector('a[href*="settings"]')) {
        el.classList.add("kala-order-footer");
      } else {
        el.classList.add("kala-order-top");
      }
    });
  }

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
  function closeModal() {
    if (activeModal) { activeModal.remove(); activeModal = null; }
  }

  function openInputModal({ title, description, value, placeholder, confirmText, onSubmit }) {
    closeModal();
    const backdrop = document.createElement("div");
    backdrop.className = "kala-modal-backdrop";

    const card = document.createElement("div");
    card.className = "kala-modal-card";
    card.innerHTML =
      '<div class="kala-modal-title"></div>' +
      '<div class="kala-modal-desc"></div>' +
      '<input class="kala-modal-input" type="text" />' +
      '<div class="kala-modal-actions">' +
        '<button type="button" class="kala-modal-btn" data-cancel>Cancel</button>' +
        '<button type="button" class="kala-modal-btn primary" data-ok></button>' +
      '</div>';

    card.querySelector(".kala-modal-title").textContent = title;
    card.querySelector(".kala-modal-desc").textContent = description || "";
    const input = card.querySelector(".kala-modal-input");
    input.value = value || "";
    input.placeholder = placeholder || "";
    const okBtn = card.querySelector("[data-ok]");
    okBtn.textContent = confirmText || "Save";

    const submit = () => {
      const next = input.value.trim();
      closeModal();
      if (next) onSubmit(next);
    };

    card.querySelector("[data-cancel]").addEventListener("click", closeModal);
    okBtn.addEventListener("click", submit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); submit(); }
      if (e.key === "Escape") { e.preventDefault(); closeModal(); }
    });
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
    activeModal = backdrop;
    setTimeout(() => { input.focus(); input.select(); }, 20);
  }

  function openConfirmModal({ title, description, confirmText, onConfirm }) {
    closeModal();
    const backdrop = document.createElement("div");
    backdrop.className = "kala-modal-backdrop";

    const card = document.createElement("div");
    card.className = "kala-modal-card";
    card.innerHTML =
      '<div class="kala-modal-title"></div>' +
      '<div class="kala-modal-desc"></div>' +
      '<div class="kala-modal-actions">' +
        '<button type="button" class="kala-modal-btn" data-cancel>Cancel</button>' +
        '<button type="button" class="kala-modal-btn danger" data-ok></button>' +
      '</div>';

    card.querySelector(".kala-modal-title").textContent = title;
    card.querySelector(".kala-modal-desc").textContent = description || "";
    card.querySelector("[data-ok]").textContent = confirmText || "Delete";

    card.querySelector("[data-cancel]").addEventListener("click", closeModal);
    card.querySelector("[data-ok]").addEventListener("click", () => { closeModal(); onConfirm(); });
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);
    activeModal = backdrop;
  }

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
    if (e.key === "Escape") {
      closePopover();
      closeModal();
    }
  });

  function enhanceHistoryList() {
    if (isEnhancing || popover || activeModal) return;
    const list = document.getElementById("historyList");
    if (!list) return;
    isEnhancing = true;
    try {
      const meta = loadMeta();
      list.querySelectorAll(".kala-section-label").forEach((l) => l.remove());
      const rows = Array.from(list.children).filter((el) => el.nodeType === 1 && !el.classList.contains("kala-section-label"));

      rows.forEach((row, idx) => {
        row.classList.add("kala-chat-row");
        const titleSpan = row.querySelector(".kala-chat-title") || row.querySelector("span.truncate") || row.querySelector("span");
        let chatId = row.dataset.chatId;
        if (!chatId) {
          const onclickAttr = row.getAttribute("onclick") || "";
          const m = onclickAttr.match(/activeId='([^']+)'/);
          chatId = m ? m[1] : (titleSpan ? ("title_" + titleSpan.textContent.trim()) : ("chat_" + idx));
          row.dataset.chatId = chatId;
        }
        const info = meta[chatId] || {};

        if (titleSpan) {
          titleSpan.classList.add("kala-chat-title");
          if (info.title && titleSpan.textContent !== info.title) {
            titleSpan.textContent = info.title;
          }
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

      if (pinned.length) {
        const pLbl = document.createElement("div");
        pLbl.className = "kala-section-label";
        pLbl.textContent = "Pinned";
        list.appendChild(pLbl);
        pinned.forEach((r) => list.appendChild(r));
      }
      unpinned.forEach((r) => list.appendChild(r));
    } finally {
      isEnhancing = false;
    }
  }

  function openPopover(anchor, row, chatId, titleSpan, inlineDel) {
    closePopover();
    const rect = anchor.getBoundingClientRect();
    const meta = loadMeta();
    const info = meta[chatId] || {};
    anchor.setAttribute("aria-expanded", "true");

    const pop = document.createElement("div");
    pop.className = "kala-chat-popover";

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
      openInputModal({
        title: "Rename conversation",
        description: "Choose a new title for this chat in your sidebar.",
        value: current,
        placeholder: "Conversation title",
        confirmText: "Save",
        onSubmit: (next) => {
          const m = loadMeta();
          m[chatId] = { ...m[chatId], title: next };
          saveMeta(m);
          if (window.state && Array.isArray(window.state.chats)) {
            const hit = window.state.chats.find((c) => c.id === chatId);
            if (hit) hit.title = next;
          }
          enhanceHistoryList();
          toast("Renamed");
        },
      });
    });

    add(ICONS.unread, info.unread ? "Mark as read" : "Mark as unread", "", () => {
      const m = loadMeta();
      m[chatId] = { ...m[chatId], unread: !info.unread };
      saveMeta(m);
      enhanceHistoryList();
      toast(!info.unread ? "Marked as unread" : "Marked as read");
    });

    add(ICONS.notebook, "Add to notebook", "", () => {
      openInputModal({
        title: "Add to notebook",
        description: "Organize this conversation under a notebook.",
        value: info.notebook || "General",
        placeholder: "Notebook name",
        confirmText: "Add",
        onSubmit: (clean) => {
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
        },
      });
    });

    add(ICONS.del, "Delete", "danger", () => {
      openConfirmModal({
        title: "Delete conversation?",
        description: "This removes the chat from your sidebar history.",
        confirmText: "Delete",
        onConfirm: () => {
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
        },
      });
    });

    document.body.appendChild(pop);
    popover = pop;
    openForId = chatId;
  }

  let timer = null;
  const schedule = () => {
    if (isEnhancing) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      reorderSidebar();
      enhanceHistoryList();
    }, 80);
  };

  function start() {
    reorderSidebar();
    enhanceHistoryList();
    const list = document.getElementById("historyList") || document.body;
    new MutationObserver(schedule).observe(list, { childList: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();