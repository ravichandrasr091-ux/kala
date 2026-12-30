(function() {
  var WORKER_URL = "https://kala-api.ravichandrasr091.workers.dev";
  var THEME_KEY = "kala_theme_v1";
  var TEMP_KEY = "kala_temp_chat_v1";

  function applyTheme() {
    var pref = localStorage.getItem(THEME_KEY) || "dark";
    var mode = pref === "system"
      ? (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
      : pref;
    document.body.setAttribute("data-kala-theme", mode);
  }
  window.kalaSetTheme = function(pref) { localStorage.setItem(THEME_KEY, pref); applyTheme(); };

  window.kalaIsTempChat = function() { return localStorage.getItem(TEMP_KEY) === "1"; };
  window.kalaToggleTempChat = function() {
    var next = window.kalaIsTempChat() ? "0" : "1";
    localStorage.setItem(TEMP_KEY, next);
    renderTempBadge();
  };

  function renderTempBadge() {
    var el = document.getElementById("kalaTempPill");
    if (!el) return;
    var on = window.kalaIsTempChat();
    el.textContent = on ? "Temp chat: ON" : "Temp chat";
    el.style.borderColor = on ? "#f59e0b" : "";
  }

  // Inline Send <-> Stop swap
  var controllers = new Set();
  var savedBtn = null;
  function findSendBtn() {
    var ta = document.querySelector("textarea");
    var box = ta ? (ta.closest("form") || (ta.parentElement && ta.parentElement.parentElement)) : null;
    var list = box ? Array.from(box.querySelectorAll("button")) : [];
    return list.length ? list[list.length - 1] : null;
  }
  function setStop(on) {
    var btn = findSendBtn();
    if (!btn) return;
    if (on) {
      if (!savedBtn) savedBtn = { el: btn, html: btn.innerHTML, label: btn.getAttribute("aria-label") };
      btn.dataset.kalaStop = "1";
      btn.setAttribute("aria-label", "Stop generating");
      btn.innerHTML = '<span style="display:inline-block;width:11px;height:11px;border-radius:2px;background:currentColor;"></span>';
    } else if (savedBtn && savedBtn.el) {
      savedBtn.el.innerHTML = savedBtn.html;
      if (savedBtn.label) savedBtn.el.setAttribute("aria-label", savedBtn.label);
      delete savedBtn.el.dataset.kalaStop;
      savedBtn = null;
    }
  }
  document.addEventListener("click", function(e) {
    var stopBtn = e.target.closest('button[data-kala-stop="1"]');
    if (!stopBtn) return;
    e.preventDefault(); e.stopImmediatePropagation();
    controllers.forEach(function(c){ try{ c.abort(); }catch(_){} });
    controllers.clear();
    setStop(false);
  }, true);

  var origFetch = window.fetch;
  window.fetch = function(input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    if (!/\/v1\/(chat\/completions|research|responses)/.test(url)) return origFetch.apply(this, arguments);
    var ac = new AbortController();
    var opts = Object.assign({}, init || {}, { signal: ac.signal });
    controllers.add(ac); setStop(true);
    return origFetch.call(this, input, opts).finally(function() {
      controllers.delete(ac);
      setStop(controllers.size > 0);
    });
  };

  function mountShell() {
    applyTheme();
    var header = document.querySelector("header");
    if (header && !document.getElementById("kalaTempPill")) {
      var pill = document.createElement("button");
      pill.type = "button"; pill.id = "kalaTempPill"; pill.className = "kala-btn";
      pill.style.padding = "5px 10px"; pill.style.fontSize = "11px";
      pill.onclick = window.kalaToggleTempChat;
      header.appendChild(pill);
      renderTempBadge();
    }

    var aside = document.querySelector("aside");
    if (!aside || aside.dataset.kalaShellMounted) return;
    aside.dataset.kalaShellMounted = "1";

    var rail = document.createElement("div");
    rail.className = "kala-shell-rail";
    [
      ["Chat", "index.html"],
      ["Library", "workspace.html?tab=library"],
      ["Images", "workspace.html?tab=images"],
      ["Scheduled", "workspace.html?tab=scheduled"],
      ["Notebooks", "workspace.html?tab=notebooks"],
      ["Settings", "settings.html"]
    ].forEach(function(item) {
      var a = document.createElement("a");
      a.href = item[1]; a.className = "kala-shell-link"; a.textContent = item[0];
      if (location.pathname.endsWith(item[1].split("?")[0])) a.classList.add("active");
      rail.appendChild(a);
    });
    aside.appendChild(rail);

    var pop = document.createElement("div");
    pop.className = "kala-account-pop"; pop.id = "kalaAccountPop";
    pop.innerHTML =
      '<div style="font-weight:600;font-size:13px;">Ravichandra S R</div>' +
      '<div style="font-size:11px;opacity:.7;margin-bottom:10px;">Muted Technology • Kala Workspace</div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;">' +
        '<a class="kala-shell-link" href="settings.html#usage">Usage limits</a>' +
        '<a class="kala-shell-link" href="settings.html#personal">Personal intelligence</a>' +
        '<a class="kala-shell-link" href="settings.html#tasks">Task settings</a>' +
        '<button type="button" class="kala-shell-link" onclick="window.print()">Convert chat to PDF</button>' +
      '</div>';

    var footer = document.createElement("div");
    footer.className = "kala-shell-footer";
    footer.innerHTML =
      '<button type="button" id="kalaAcctBtn" class="kala-shell-link" style="padding:4px 8px;">R • Ravichandra</button>' +
      '<a class="kala-shell-link" href="settings.html" title="Settings">⚙</a>';
    aside.appendChild(pop);
    aside.appendChild(footer);

    document.getElementById("kalaAcctBtn").addEventListener("click", function() {
      pop.classList.toggle("open");
    });
  }

  new MutationObserver(mountShell).observe(document.body, { childList:true, subtree:true });
  if (document.readyState !== "loading") mountShell();
  else document.addEventListener("DOMContentLoaded", mountShell);
  window.KALA_WORKER_URL = WORKER_URL;
})();
