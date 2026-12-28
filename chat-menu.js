(function () {
  const META_KEY = "kala_chat_meta_v1";
  const NOTEBOOKS_KEY = "kala_notebooks_v1";
  let popover = null;
  let openForId = null;
  let activeModal = null;
  let layoutMoved = false;

  const oldStyle = document.getElementById("kala-chat-menu-style");
  if (oldStyle) oldStyle.remove();

  const style = document.createElement("style");
  style.id = "kala-chat-menu-style";
  style.textContent = `
    /* Compact Gemini-style sidebar */
    #rail .kala-sync-hidden { display: none !important; }
    #rail {
      display: flex !important;
      flex-direction: column !important;
      font-size: 13px !important;
    }
    /* Make New chat button compact */
    #rail button, #rail a {
      font-size: 13px;
    }
    /* Compact Library / Images / Scheduled / Notebooks block */
    .kala-top-nav-block {
      padding: 4px 8px !important;
      border-top: 0 !important;
      border-bottom: 1px solid rgba(255,255,255,0.08) !important;
      margin-bottom: 4px !important;
    }
    .kala-top-nav-block a,
    .kala-top-nav-block button {
      min-height: 32px !important;
      height: 32px !important;
      padding: 0 10px !important;
      font-size: 13px !important;
      border-radius: 9px !important;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
    }
    /* Compact Recent label */
    .kala-recent-label {
      padding: 8px 14px 4px !important;
      font-size: 11px !important;
      font-weight: 500 !important;
      color: #9ca3af !important;
      letter-spacing: 0.02em;
    }
    /* Compact chat history rows */
    #historyList {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      overflow-y: auto !important;
      padding: 0 8px 8px !important;
    }
    #historyList > div,
    #historyList .kala-chat-row {
      min-height: 34px !important;
      height: 34px !important;
      padding: 0 8px 0 10px !important;
      margin-bottom: 1px !important;
      border-radius: 9px !important;
      font-size: 13px !important;
      line-height: 1.25 !important;
      position: relative;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 6px;
    }
    #historyList .kala-chat-row .kala-chat-title {
      font-size: 13px !important;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    /* Separate Pinned & Recent sections (ChatGPT style) */
    #kalaPinnedSection { display: none; margin: 2px 8px 6px; }
    #kalaPinnedSection.has-pins { display: block; }
    .kala-section-heading {
      padding: 6px 8px 4px;
      font-size: 11px;
      font-weight: 500;
      color: #9ca3af;
      letter-spacing: 0.02em;
    }
    #kalaPinnedList > div,
    #kalaPinnedList .kala-chat-row {
      min-height: 34px !important;
      height: 34px !important;
      padding: 0 8px 0 10px !important;
      margin-bottom: 1px !important;
      border-radius: 9px !important;
      font-size: 13px !important;
      line-height: 1.25 !important;
      position: relative;
      display: flex !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 6px;
    }
    #kalaPinnedList .kala-inline-del { display: none !important; }
    #kalaPinnedList .kala-chat-row.is-unread .kala-chat-title::before {
      content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 999px;
      background: #60a5fa; margin-right: 6px; vertical-align: middle;
    }
    #historyList .kala-inline-del { display: none !important; }
    #historyList .kala-chat-row.is-unread .kala-chat-title::before {
      content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 999px;
      background: #60a5fa; margin-right: 6px; vertical-align: middle;
    }
    .kala-chat-menu-btn {
      flex: 0 0 auto; width: 24px; height: 24px; border-radius: 6px; border: 0;
      background: transparent; color: #9ca3af; cursor: pointer; display: grid; place-items: center;
      position: relative; z-index: 20; font-size: 15px; line-height: 1;
    }
    .kala-chat-menu-btn:hover, .kala-chat-menu-btn[aria-expanded="true"] {
      background: rgba(255,255,255,0.12); color: #fff;
    }

    /* Mobile comfort & clean drawer sizing */
    @media (max-width: 768px) {
      #rail .kala-sync-hidden { display: none !important; }
    #rail {
        width: min(82vw, 300px) !important;
        max-width: 82vw !important;
      }
      .kala-top-nav-block a,
      .kala-top-nav-block button {
        min-height: 38px !important;
        height: 38px !important;
        font-size: 13.5px !important;
      }
      #historyList > div,
      #historyList .kala-chat-row {
        min-height: 40px !important;
        height: 40px !important;
        font-size: 13.5px !important;
      }
      .kala-chat-menu-btn {
        width: 30px;
        height: 30px;
      }
    }

    /* Popover menu (Gemini-style) */
    .kala-chat-popover {
      position: fixed; z-index: 99999; min-width: 206px; padding: 6px; border-radius: 14px;
      background: #1e1f22; border: 1px solid rgba(255,255,255,0.12);
      box-shadow: 0 14px 36px rgba(0,0,0,0.65); font-family: inherit;
    }
    .kala-chat-popover button {
      width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 11px;
      border: 0; border-radius: 9px; background: transparent; color: #e5e7eb;
      font-size: 13px; text-align: left; cursor: pointer; line-height: 1.2;
    }
    .kala-chat-popover button:hover { background: rgba(255,255,255,0.09); }
    .kala-chat-popover button svg { width: 15px; height: 15px; flex: 0 0 15px; opacity: 0.9; }
    .kala-chat-popover button.danger { color: #f87171; }

    /* Toast & in-app modals */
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
      width: 100%; max-width: 390px; border-radius: 18px; padding: 20px;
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
    .kala-modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
    .kala-modal-btn {
      padding: 8px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14);
      background: transparent; color: #e5e7eb; font-size: 13px; cursor: pointer;
    }
    .kala-modal-btn.primary { background: #e5e7eb; color: #111317; border-color: transparent; font-weight: 600; }
    .kala-modal-btn.danger { background: rgba(248,113,113,0.16); color: #fca5a5; border-color: rgba(248,113,113,0.35); font-weight: 600; }
  `;
  document.head.appendChild(style);

  const ICONS = {
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 1 1 0 0 0 1-1V4H7v1a1 1 0 0 0 1 1 1 1 0 0 1 1 1z"/></svg>',
    rename: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    unread: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    notebook: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    del: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  };

  function moveNavAboveRecentOnce() {
    if (layoutMoved) return;
    const rail = document.getElementById("rail") || document.querySelector("aside");
    const historyList = document.getElementById("historyList");
    if (!rail || !historyList) return;

    const children = Array.from(rail.children);
    const recentLabel = children.find((el) => /^Recent$/i.test((el.textContent || "").trim()));
    const navBlock = children.find((el) => {
      const txt = el.textContent || "";
      return el !== historyList && !el.contains(historyList) && /\bLibrary\b/i.test(txt) && /\bImages\b/i.test(txt);
    });

    if (recentLabel) recentLabel.classList.add("kala-recent-label");
    if (navBlock && recentLabel && navBlock !== recentLabel) {
      navBlock.classList.add("kala-top-nav-block");
      rail.insertBefore(navBlock, recentLabel);
      layoutMoved = true;
    }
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
    backdrop.innerHTML =
      '<div class="kala-modal-card">' +
        '<div class="kala-modal-title"></div>' +
        '<div class="kala-modal-desc"></div>' +
        '<input class="kala-modal-input" type="text" />' +
        '<div class="kala-modal-actions">' +
          '<button type="button" class="kala-modal-btn" data-cancel>Cancel</button>' +
          '<button type="button" class="kala-modal-btn primary" data-ok></button>' +
        '</div>' +
      '</div>';
    backdrop.querySelector(".kala-modal-title").textContent = title;
    backdrop.querySelector(".kala-modal-desc").textContent = description || "";
    const input = backdrop.querySelector(".kala-modal-input");
    input.value = value || "";
    input.placeholder = placeholder || "";
    const okBtn = backdrop.querySelector("[data-ok]");
    okBtn.textContent = confirmText || "Save";
    const submit = () => { const next = input.value.trim(); closeModal(); if (next) onSubmit(next); };
    backdrop.querySelector("[data-cancel]").addEventListener("click", closeModal);
    okBtn.addEventListener("click", submit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); submit(); }
      if (e.key === "Escape") { e.preventDefault(); closeModal(); }
    });
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
    document.body.appendChild(backdrop);
    activeModal = backdrop;
    setTimeout(() => { input.focus(); input.select(); }, 20);
  }

  function openConfirmModal({ title, description, confirmText, onConfirm }) {
    closeModal();
    const backdrop = document.createElement("div");
    backdrop.className = "kala-modal-backdrop";
    backdrop.innerHTML =
      '<div class="kala-modal-card">' +
        '<div class="kala-modal-title"></div>' +
        '<div class="kala-modal-desc"></div>' +
        '<div class="kala-modal-actions">' +
          '<button type="button" class="kala-modal-btn" data-cancel>Cancel</button>' +
          '<button type="button" class="kala-modal-btn danger" data-ok></button>' +
        '</div>' +
      '</div>';
    backdrop.querySelector(".kala-modal-title").textContent = title;
    backdrop.querySelector(".kala-modal-desc").textContent = description || "";
    backdrop.querySelector("[data-ok]").textContent = confirmText || "Delete";
    backdrop.querySelector("[data-cancel]").addEventListener("click", closeModal);
    backdrop.querySelector("[data-ok]").addEventListener("click", () => { closeModal(); onConfirm(); });
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
    document.body.appendChild(backdrop);
    activeModal = backdrop;
  }


  function getOrCreatePinnedSection(historyList) {
    const parent = historyList.parentNode;
    let sec = document.getElementById("kalaPinnedSection");
    let recentLabel = Array.from(parent.children).find(
      (el) => el !== sec && el !== historyList && /^Recent$/i.test((el.textContent || "").trim())
    );

    if (!sec) {
      sec = document.createElement("div");
      sec.id = "kalaPinnedSection";
      sec.innerHTML =
        '<div class="kala-section-heading">Pinned</div>' +
        '<div id="kalaPinnedList" class="space-y-0.5 text-[13px]"></div>';
    }

    // Place Pinned strictly BEFORE Recent label (or before historyList if no label)
    const targetBefore = recentLabel || historyList;
    if (sec.parentNode !== parent || sec.nextElementSibling !== targetBefore) {
      parent.insertBefore(sec, targetBefore);
    }

    if (recentLabel) {
      recentLabel.textContent = "Recent";
      recentLabel.classList.add("kala-recent-label");
    }

    return { sec, pinnedList: document.getElementById("kalaPinnedList") };
  }

  function decorateRows() {
    const historyList = document.getElementById("historyList");
    if (!historyList) return;
    const { sec, pinnedList } = getOrCreatePinnedSection(historyList);
    if (!pinnedList) return;

    const meta = loadMeta();

    // Collect all real rows from both containers (deduped by chatId, never cloned)
    const allRows = [
      ...Array.from(pinnedList.children),
      ...Array.from(historyList.children),
    ].filter((el) => el.nodeType === 1 && !el.classList.contains("kala-section-heading"));

    const seenIds = new Set();
    const uniqueRows = [];
    allRows.forEach((row, idx) => {
      let chatId = row.dataset.chatId;
      if (!chatId) {
        const onclickAttr = row.getAttribute("onclick") || "";
        const m = onclickAttr.match(/activeId='([^']+)'/);
        chatId = m ? m[1] : ("chat_" + idx);
        row.dataset.chatId = chatId;
      }
      if (seenIds.has(chatId)) {
        row.remove();
        return;
      }
      seenIds.add(chatId);
      uniqueRows.push(row);
    });

    let pinnedCount = 0;

    uniqueRows.forEach((row) => {
      const chatId = row.dataset.chatId;
      const info = meta[chatId] || {};
      const isPinned = !!info.pinned;

      row.classList.add("kala-chat-row");
      row.style.display = "";

      const titleSpan = row.querySelector("span.truncate") || row.querySelector("span");
      if (titleSpan) {
        titleSpan.classList.add("kala-chat-title");
        if (info.title && titleSpan.textContent !== info.title) {
          titleSpan.textContent = info.title;
        }
      }
      row.classList.toggle("is-unread", !!info.unread);

      const inlineDel = Array.from(row.querySelectorAll("button")).find(
        (b) => !b.classList.contains("kala-chat-menu-btn")
      );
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

      if (isPinned) {
        pinnedCount++;
        if (row.parentNode !== pinnedList) pinnedList.appendChild(row);
      } else {
        if (row.parentNode !== historyList) historyList.appendChild(row);
      }
    });

    sec.classList.toggle("has-pins", pinnedCount > 0);
  }

  function openPopover(anchor, row, chatId, titleSpan) {
    closePopover();
    const rect = anchor.getBoundingClientRect();
    const meta = loadMeta();
    const info = meta[chatId] || {};
    anchor.setAttribute("aria-expanded", "true");

    const pop = document.createElement("div");
    pop.className = "kala-chat-popover";
    const preferredLeft = rect.right + 8;
    const left = preferredLeft + 215 < window.innerWidth ? preferredLeft : Math.max(8, rect.left - 214);
    const top = Math.min(window.innerHeight - 280, Math.max(8, rect.top));
    pop.style.left = left + "px";
    pop.style.top = top + "px";

    const add = (icon, label, cls, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      if (cls) b.className = cls;
      b.innerHTML = icon + "<span>" + label + "</span>";
      b.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); closePopover(); fn(); });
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
      decorateRows();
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
          if (window.__kala && window.__kala.renameChat) window.__kala.renameChat(chatId, next);
          decorateRows();
          toast("Renamed");
        },
      });
    });
    add(ICONS.unread, info.unread ? "Mark as read" : "Mark as unread", "", () => {
      const m = loadMeta();
      m[chatId] = { ...m[chatId], unread: !info.unread };
      saveMeta(m);
      decorateRows();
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
            if (!list.includes(clean)) { list.push(clean); localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(list)); }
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
          if (window.__kala && window.__kala.deleteChat) window.__kala.deleteChat(chatId);
          else row.remove();
          toast("Conversation deleted");
        },
      });
    });

    document.body.appendChild(pop);
    popover = pop;
    openForId = chatId;
  }

  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest(".kala-chat-menu-btn")) e.stopPropagation();
  }, true);

  document.addEventListener("click", (e) => {
    const menuBtn = e.target.closest && e.target.closest(".kala-chat-menu-btn");
    if (menuBtn) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const row = menuBtn.closest(".kala-chat-row");
      if (!row) return;
      const chatId = row.dataset.chatId;
      if (popover && openForId === chatId) { closePopover(); return; }
      const titleSpan = row.querySelector(".kala-chat-title") || row.querySelector("span.truncate") || row.querySelector("span");
      openPopover(menuBtn, row, chatId, titleSpan);
      return;
    }

    if (popover && !popover.contains(e.target)) closePopover();

    const row = e.target.closest && e.target.closest("#historyList .kala-chat-row, #kalaPinnedList .kala-chat-row");
    if (row && row.dataset.chatId && window.__kala && window.__kala.selectChat) {
      const m = loadMeta();
      if (m[row.dataset.chatId] && m[row.dataset.chatId].unread) {
        m[row.dataset.chatId] = { ...m[row.dataset.chatId], unread: false };
        saveMeta(m);
      }
      window.__kala.selectChat(row.dataset.chatId);
      setTimeout(decorateRows, 20);
    }
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closePopover(); closeModal(); }
  });

  function hideUnusedSyncRow() {
      const rail = document.getElementById("rail") || document.querySelector("aside");
      if (!rail) return;
      const targets = rail.querySelectorAll("div, section, footer, button, a");
      targets.forEach((el) => {
        if (el === rail) return;
        if (el.id === "historyList" || el.id === "kalaPinnedSection" || el.id === "kalaPinnedList") return;
        if (el.contains(document.getElementById("historyList"))) return;
        const rect = el.getBoundingClientRect();
        if (rect.height === 0 || rect.height > 76) return;
        const norm = (el.textContent || "").replace(/[\s•·]+/g, " ").trim().toLowerCase();
        const hasDot = !!el.querySelector('[class*="dot"], [class*="status"], [style*="border-radius: 999"], [style*="border-radius:50%"]');
        if (norm === "sync" || (norm.endsWith(" sync") && hasDot)) {
          el.classList.add("kala-sync-hidden");
          el.style.setProperty("display", "none", "important");
        }
      });
    }
      });
    }
    function init() {
      hideUnusedSyncRow(); setTimeout(hideUnusedSyncRow, 250); setTimeout(hideUnusedSyncRow, 1200);
      hideUnusedSyncRow();
    moveNavAboveRecentOnce();
    decorateRows();
    const list = document.getElementById("historyList");
    if (list) {
      new MutationObserver(() => setTimeout(decorateRows, 20)).observe(list, { childList: true });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();