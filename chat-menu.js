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
    /* Hide orphan green dot above sidebar footer */
    .kala-dot-hidden { display: none !important; width: 0 !important; height: 0 !important; margin: 0 !important; padding: 0 !important; }

    /* Polish top Kala header & thinking indicator to match Gemini */
    #mainHeader, header {
      background: #0b0c10 !important;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06) !important;
    }
    #mainHeader [class*="dot"],
    #mainHeader span[class*="rounded-full"],
    header [class*="dot"],
    header span[class*="rounded-full"],
    .kala-thinking-row [class*="dot"],
    .kala-thinking-row span[class*="rounded-full"] {
      display: none !important;
    }

    #composerBar, form:has(textarea) { background: transparent !important; border: 0 !important; box-shadow: none !important; }
    .kala-sync-hidden { display: none !important; visibility: hidden !important; height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; }
    #rail { display: flex !important; flex-direction: column !important; font-size: 13px !important; }
    .kala-top-nav-block { padding: 4px 8px !important; border-bottom: 1px solid rgba(255,255,255,0.08) !important; margin-bottom: 4px !important; }
    .kala-recent-label { padding: 8px 14px 4px !important; font-size: 11px !important; font-weight: 500 !important; color: #9ca3af !important; }
    #kalaPinnedSection { display: block; flex: 0 0 auto; max-height: 26vh; overflow-y: auto; margin: 2px 8px 6px; }
    #kalaPinnedList { max-height: 22vh; overflow-y: auto; }
    .kala-section-heading { padding: 6px 8px 4px; font-size: 11px; font-weight: 500; color: #9ca3af; }
    #rail { min-height: 0 !important; }
    #historyList { flex: 1 1 auto !important; min-height: 48px !important; overflow-y: auto !important; overscroll-behavior: contain; padding: 0 8px 8px !important; }
    #historyList > div, #kalaPinnedList > div, .kala-chat-row {
      min-height: 48px !important; height: auto !important; padding: 2px 6px 2px 10px !important;
      margin-bottom: 1px !important; border-radius: 9px !important; font-size: 13px !important;
      position: relative; display: flex !important; align-items: center !important; justify-content: space-between !important; gap: 6px;
    }
    .kala-chat-title { min-width: 0; flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .kala-chat-select { min-width: 0; min-height: 44px; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
    .kala-list-empty { min-height: 40px; padding: 8px 10px; color: #737985; font-size: 12px; }
    .kala-inline-del { display: none !important; }
    .kala-chat-row.is-unread .kala-chat-title::before {
      content: ""; display: inline-block; width: 6px; height: 6px; border-radius: 999px;
      background: #60a5fa; margin-right: 6px; vertical-align: middle;
    }
    .kala-chat-menu-btn {
      flex: 0 0 44px; width: 44px; min-width: 44px; height: 44px; min-height: 44px; border-radius: 9px; border: 0;
      background: transparent; color: #9ca3af; cursor: pointer; display: grid; place-items: center;
      position: relative; z-index: 20; font-size: 15px;
    }
    .kala-chat-menu-btn:hover, .kala-chat-menu-btn[aria-expanded="true"] { background: rgba(255,255,255,0.12); color: #fff; }
    .kala-chat-popover {
      position: fixed; z-index: 99999; min-width: 206px; padding: 6px; border-radius: 14px;
      background: #1e1f22; border: 1px solid rgba(255,255,255,0.12); box-shadow: 0 14px 36px rgba(0,0,0,0.65);
    }
    .kala-chat-popover button {
      width: 100%; min-height: 44px; display: flex; align-items: center; gap: 10px; padding: 8px 11px;
      border: 0; border-radius: 9px; background: transparent; color: #e5e7eb; font-size: 13px; text-align: left; cursor: pointer;
    }
    .kala-chat-popover button:hover { background: rgba(255,255,255,0.09); }
    .kala-chat-popover button.danger { color: #f87171; }
    .kala-modal-backdrop {
      position: fixed; inset: 0; z-index: 100000; display: grid; place-items: center;
      background: rgba(0,0,0,0.62); backdrop-filter: blur(4px); padding: 16px;
    }
    .kala-modal-card {
      width: 100%; max-width: 390px; border-radius: 18px; padding: 20px;
      background: #1e1f22; border: 1px solid rgba(255,255,255,0.14); color: #f3f4f6;
    }
    .kala-modal-title { font-size: 15px; font-weight: 600; margin: 0 0 6px; }
    .kala-modal-desc { font-size: 13px; color: #9ca3af; margin: 0 0 14px; }
    .kala-modal-input {
      width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 12px;
      border: 1px solid rgba(255,255,255,0.16); background: #131417; color: #fff; font-size: 14px;
    }
    .kala-modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; }
    .kala-modal-btn { min-height: 44px; padding: 8px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14); background: transparent; color: #e5e7eb; font-size: 13px; cursor: pointer; }
    .kala-modal-btn.primary { background: #e5e7eb; color: #111317; border-color: transparent; font-weight: 600; }
    .kala-modal-btn.danger { background: rgba(248,113,113,0.16); color: #fca5a5; border-color: rgba(248,113,113,0.35); font-weight: 600; }
    .kala-toast {
      position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 100001;
      background: #1f242d; color: #f3f4f6; border: 1px solid rgba(255,255,255,0.16); padding: 8px 14px; border-radius: 999px; font-size: 12px;
    }
  `;
  document.head.appendChild(style);

  function loadMeta() { try { return JSON.parse(localStorage.getItem(META_KEY) || "{}"); } catch (_) { return {}; } }
  function saveMeta(m) { try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (_) {} }
  function toast(msg) {
    const t = document.createElement("div");
    t.className = "kala-toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2000);
  }
  function closePopover() {
    document.querySelectorAll(".kala-chat-menu-btn[aria-expanded='true']").forEach((b) => b.setAttribute("aria-expanded", "false"));
    if (popover) { popover.remove(); popover = null; openForId = null; }
  }
  function closeModal() { if (activeModal) { activeModal.remove(); activeModal = null; } }

  function hideSyncRow() {
    const rail = document.getElementById("rail") || document.querySelector("aside");
    if (!rail) return;
    const historyList = document.getElementById("historyList");
    Array.from(rail.querySelectorAll("div, section, footer, button, a")).forEach((el) => {
      if (el === rail || el.id === "historyList" || el.id === "kalaPinnedSection" || el.id === "kalaPinnedList") return;
      if (historyList && el.contains(historyList)) return;
      const rect = el.getBoundingClientRect();
      if (rect.height === 0 || rect.height > 72) return;
      const txt = (el.textContent || "").replace(/[\s•·]+/g, " ").trim().toLowerCase();
      if (txt === "sync") {
        el.classList.add("kala-sync-hidden");
        el.style.setProperty("display", "none", "important");
      }
    });
  }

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

  function getOrCreatePinnedSection(historyList) {
    const parent = historyList.parentNode;
    let sec = document.getElementById("kalaPinnedSection");
    const recentLabel = Array.from(parent.children).find(
      (el) => el !== sec && el !== historyList && /^Recent$/i.test((el.textContent || "").trim())
    );
    if (!sec) {
      sec = document.createElement("div");
      sec.id = "kalaPinnedSection";
      sec.innerHTML = '<div class="kala-section-heading">Pinned</div><div id="kalaPinnedList"></div>';
    }
    const targetBefore = recentLabel || historyList;
    if (sec.parentNode !== parent || sec.nextElementSibling !== targetBefore) {
      parent.insertBefore(sec, targetBefore);
    }
    return { sec, pinnedList: document.getElementById("kalaPinnedList") };
  }

  function hideOrphanDots() {
    const rail = document.getElementById("rail") || document.querySelector("aside");
    const historyList = document.getElementById("historyList");
    const pinnedSec = document.getElementById("kalaPinnedSection");

    if (rail) {
      const footerCandidate = rail.lastElementChild;
      const beforeFooter = footerCandidate && footerCandidate.previousElementSibling;
      [beforeFooter, ...Array.from(rail.querySelectorAll("div, span, button, a"))].forEach((el) => {
        if (!el || el === rail || el === historyList || el === pinnedSec) return;
        if (historyList && (el.contains(historyList) || historyList.contains(el))) return;
        if (pinnedSec && (el.contains(pinnedSec) || pinnedSec.contains(el))) return;
        const rect = el.getBoundingClientRect();
        const txt = (el.textContent || "").replace(/[\s•·]+/g, "").toLowerCase();
        const isTinyDot = rect.width > 0 && rect.width <= 24 && rect.height > 0 && rect.height <= 24;
        const bg = getComputedStyle(el).backgroundColor || "";
        const isGreenish = /rgb\(?\s*(0|16|22|34|52|74)\s*,\s*(16[0-9]|18[0-9]|19[0-9]|20[0-9]|21[0-9]|22[0-9]|158)\s*,/.test(bg);
        if ((txt === "" && isTinyDot && (isGreenish || el.parentElement === beforeFooter)) || txt === "sync") {
          const target = (el.parentElement && el.parentElement !== rail && el.parentElement.getBoundingClientRect().height <= 56 && (el.parentElement.textContent || "").trim() === "")
            ? el.parentElement
            : el;
          target.classList.add("kala-dot-hidden");
          target.style.setProperty("display", "none", "important");
        }
      });
    }

    document.querySelectorAll("header, #mainHeader, main").forEach((scope) => {
      scope.querySelectorAll("span, div").forEach((el) => {
        if (el.closest("#historyList, #kalaPinnedSection, #kalaPinnedList")) return;
        const rect = el.getBoundingClientRect();
        if (rect.width >= 5 && rect.width <= 14 && rect.height >= 5 && rect.height <= 14 && el.children.length === 0 && !(el.textContent || "").trim()) {
          const radius = getComputedStyle(el).borderRadius || "";
          if (radius.includes("50%") || radius.includes("9999") || el.className.includes("rounded-full")) {
            el.classList.add("kala-dot-hidden");
            el.style.setProperty("display", "none", "important");
          }
        }
      });
    });
  }
  function decorateRows() {
    hideSyncRow();
    hideOrphanDots();
    moveNavAboveRecentOnce();
    const historyList = document.getElementById("historyList");
    if (!historyList) return;
    const { pinnedList } = getOrCreatePinnedSection(historyList);
    if (!pinnedList) return;

    const meta = loadMeta();
    const allRows = [...Array.from(pinnedList.children), ...Array.from(historyList.children)]
      .filter((el) => el.nodeType === 1 && !el.classList.contains("kala-section-heading") && !el.classList.contains("kala-list-empty"));

    const seen = new Set();
    const unique = [];
    allRows.forEach((row, idx) => {
      let id = row.dataset.chatId;
      if (!id) {
        const m = (row.getAttribute("onclick") || "").match(/activeId='([^']+)'/);
        id = m ? m[1] : ("chat_" + idx);
        row.dataset.chatId = id;
      }
      if (seen.has(id)) { row.remove(); return; }
      seen.add(id);
      unique.push(row);
    });

    unique.forEach((row) => {
      const id = row.dataset.chatId;
      const info = meta[id] || {};
      row.classList.add("kala-chat-row");
      const titleSpan = row.querySelector("span.truncate") || row.querySelector("span");
      if (titleSpan) {
        titleSpan.classList.add("kala-chat-title");
        if (info.title && titleSpan.textContent !== info.title) titleSpan.textContent = info.title;
      }
      row.classList.toggle("is-unread", !!info.unread);
      row.querySelectorAll("button").forEach((b) => {
        if (!b.classList.contains("kala-chat-menu-btn") && !b.classList.contains("kala-chat-select")) {
          b.classList.add("kala-inline-del");
        }
      });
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
      if (info.pinned) {
        if (row.parentNode !== pinnedList) pinnedList.appendChild(row);
      } else if (row.parentNode !== historyList) {
        historyList.appendChild(row);
      }
    });
    const showEmptyState = (list, label) => {
      const empty = Array.from(list.children).find((child) => child.classList.contains("kala-list-empty"));
      const hasRows = Array.from(list.children).some((child) => child.classList.contains("kala-chat-row"));
      if (!hasRows && !empty) {
        const message = document.createElement("div");
        message.className = "kala-list-empty";
        message.textContent = label;
        list.appendChild(message);
      } else if (hasRows && empty) {
        empty.remove();
      }
    };
    showEmptyState(pinnedList, "No pinned chats");
    showEmptyState(historyList, "No recent chats");
  }

  function openInputModal({ title, value, confirmText, onSubmit }) {
    closeModal();
    const bd = document.createElement("div");
    bd.className = "kala-modal-backdrop";
    bd.innerHTML = '<div class="kala-modal-card"><div class="kala-modal-title"></div><input class="kala-modal-input" type="text" /><div class="kala-modal-actions"><button type="button" class="kala-modal-btn" data-c>Cancel</button><button type="button" class="kala-modal-btn primary" data-o></button></div></div>';
    bd.querySelector(".kala-modal-title").textContent = title;
    const inp = bd.querySelector(".kala-modal-input");
    inp.value = value || "";
    bd.querySelector("[data-o]").textContent = confirmText || "Save";
    const done = () => { const v = inp.value.trim(); closeModal(); if (v) onSubmit(v); };
    bd.querySelector("[data-c]").onclick = closeModal;
    bd.querySelector("[data-o]").onclick = done;
    inp.onkeydown = (e) => { if (e.key === "Enter") done(); if (e.key === "Escape") closeModal(); };
    bd.onclick = (e) => { if (e.target === bd) closeModal(); };
    document.body.appendChild(bd);
    activeModal = bd;
    setTimeout(() => { inp.focus(); inp.select(); }, 20);
  }

  function openConfirmModal({ title, confirmText, onConfirm }) {
    closeModal();
    const bd = document.createElement("div");
    bd.className = "kala-modal-backdrop";
    bd.innerHTML = '<div class="kala-modal-card"><div class="kala-modal-title"></div><div class="kala-modal-actions"><button type="button" class="kala-modal-btn" data-c>Cancel</button><button type="button" class="kala-modal-btn danger" data-o></button></div></div>';
    bd.querySelector(".kala-modal-title").textContent = title;
    bd.querySelector("[data-o]").textContent = confirmText || "Delete";
    bd.querySelector("[data-c]").onclick = closeModal;
    bd.querySelector("[data-o]").onclick = () => { closeModal(); onConfirm(); };
    bd.onclick = (e) => { if (e.target === bd) closeModal(); };
    document.body.appendChild(bd);
    activeModal = bd;
  }

  function openPopover(anchor, row, chatId, titleSpan) {
    closePopover();
    const rect = anchor.getBoundingClientRect();
    const info = loadMeta()[chatId] || {};
    anchor.setAttribute("aria-expanded", "true");
    const pop = document.createElement("div");
    pop.className = "kala-chat-popover";

    const add = (label, cls, fn) => {
      const b = document.createElement("button");
      b.type = "button";
      if (cls) b.className = cls;
      b.textContent = label;
      b.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); closePopover(); fn(); };
      pop.appendChild(b);
    };

    add("Share / Copy", "", () => {
      const transcript = window.__kala && window.__kala.copyChatText
        ? window.__kala.copyChatText(chatId)
        : "";
      if (!transcript || !navigator.clipboard || !navigator.clipboard.writeText) {
        toast("Conversation copy is unavailable");
        return;
      }
      navigator.clipboard.writeText(transcript)
        .then(() => toast("Conversation copied"))
        .catch(() => toast("Could not copy conversation"));
    });
    add(info.pinned ? "Unpin" : "Pin", "", () => {
      const m = loadMeta(); m[chatId] = { ...m[chatId], pinned: !info.pinned }; saveMeta(m); decorateRows();
    });
    add("Rename", "", () => {
      openInputModal({
        title: "Rename conversation",
        value: (titleSpan && titleSpan.textContent ? titleSpan.textContent : "Chat").trim(),
        onSubmit: (next) => {
          const m = loadMeta(); m[chatId] = { ...m[chatId], title: next }; saveMeta(m);
          if (window.__kala && window.__kala.renameChat) window.__kala.renameChat(chatId, next);
          decorateRows();
        },
      });
    });
    add(info.unread ? "Mark as read" : "Mark as unread", "", () => {
      const m = loadMeta(); m[chatId] = { ...m[chatId], unread: !info.unread }; saveMeta(m); decorateRows();
    });
    add("Add to notebook", "", () => {
      openInputModal({
        title: "Add to notebook",
        value: info.notebook || "General",
        confirmText: "Add",
        onSubmit: (nb) => {
          const m = loadMeta(); m[chatId] = { ...m[chatId], notebook: nb }; saveMeta(m);
          try {
            const list = JSON.parse(localStorage.getItem(NOTEBOOKS_KEY) || "[]");
            if (!list.includes(nb)) { list.push(nb); localStorage.setItem(NOTEBOOKS_KEY, JSON.stringify(list)); }
          } catch (_) {}
          toast('Added to "' + nb + '"');
        },
      });
    });
    add("Delete", "danger", () => {
      openConfirmModal({
        title: "Delete conversation?",
        onConfirm: () => {
          const m = loadMeta(); delete m[chatId]; saveMeta(m);
          if (window.__kala && window.__kala.deleteChat) window.__kala.deleteChat(chatId);
          row.remove();
          decorateRows();
          toast("Deleted");
        },
      });
    });

    document.body.appendChild(pop);
    const popRect = pop.getBoundingClientRect();
    const left = rect.right + popRect.width <= window.innerWidth - 8
      ? rect.right + 8
      : Math.max(8, rect.left - popRect.width - 8);
    const top = rect.top + popRect.height <= window.innerHeight - 8
      ? rect.top
      : Math.max(8, window.innerHeight - popRect.height - 8);
    pop.style.left = left + "px";
    pop.style.top = top + "px";
    popover = pop;
    openForId = chatId;
  }

  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest(".kala-chat-menu-btn")) e.stopPropagation();
  }, true);

  document.addEventListener("click", (e) => {
    const menuBtn = e.target.closest && e.target.closest(".kala-chat-menu-btn");
    if (menuBtn) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      const row = menuBtn.closest(".kala-chat-row");
      if (!row) return;
      const chatId = row.dataset.chatId;
      if (popover && openForId === chatId) { closePopover(); return; }
      openPopover(menuBtn, row, chatId, row.querySelector(".kala-chat-title") || row.querySelector("span"));
      return;
    }
    if (popover && !popover.contains(e.target)) closePopover();

    const row = e.target.closest && e.target.closest("#historyList .kala-chat-row, #kalaPinnedList .kala-chat-row");
    if (row && row.dataset.chatId && window.__kala && window.__kala.selectChat) {
      window.__kala.selectChat(row.dataset.chatId);
      setTimeout(decorateRows, 25);
    }
  }, true);

  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closePopover(); closeModal(); } });

  function run() {
    decorateRows();
    const rail = document.getElementById("rail") || document.body;
    new MutationObserver(() => {
      if (popover || activeModal) return;
      clearTimeout(run._t);
      run._t = setTimeout(decorateRows, 60);
    }).observe(rail, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
  setTimeout(decorateRows, 300);
  setTimeout(decorateRows, 1000);
})();