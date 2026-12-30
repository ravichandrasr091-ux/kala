(function (global) {
  "use strict";

  const statuses = [
    "Envisioning your image…",
    "Refining composition & lighting…",
    "Rendering final details…",
  ];

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  }

  function safeIndex(value) {
    const index = Number(value);
    return Number.isInteger(index) && index >= 0 ? index : 0;
  }

  function loadingCard(prompt) {
    const safePrompt = escapeHtml(prompt);
    return `<figure class="kala-image-card kala-image-card--loading" data-kala-image-loading aria-busy="true">
      <div class="kala-image-status" role="status" aria-live="polite">
        <span class="kala-image-status-dot" aria-hidden="true"></span>
        <span class="kala-image-status-text">${statuses[0]}</span>
      </div>
      <div class="kala-image-stage" aria-hidden="true"></div>
      <figcaption class="kala-image-prompt">${safePrompt}</figcaption>
    </figure>`;
  }

  function startStatusCycle(card) {
    if (!card) return () => {};
    const label = card.querySelector(".kala-image-status-text");
    let statusIndex = 0;
    const timer = global.setInterval(() => {
      if (!card.isConnected) {
        global.clearInterval(timer);
        return;
      }
      if (!label) return;
      label.style.opacity = "0";
      global.setTimeout(() => {
        if (!card.isConnected || !label) return;
        statusIndex = (statusIndex + 1) % statuses.length;
        label.textContent = statuses[statusIndex];
        label.style.opacity = "1";
      }, 180);
    }, 2100);
    return () => global.clearInterval(timer);
  }

  function imageCard({ source, filename, prompt, index }) {
    const safeSource = escapeHtml(source);
    const safeFilename = escapeHtml(String(filename || "kala-generated-image.png").replace(/[\\/:*?"<>|]+/g, "-"));
    const safePrompt = escapeHtml(prompt);
    const safeMessageIndex = safeIndex(index);
    return `<figure class="kala-image-card kala-image-card--ready" data-kala-image-card data-image-index="${safeMessageIndex}" data-image-prompt="${safePrompt}" aria-busy="false">
      <div class="kala-image-stage">
        <img class="kala-image-result" src="${safeSource}" alt="Generated image" decoding="async" onerror="window.KalaImageUI.imageLoadFailed(this)" />
        <div class="kala-image-controls">
          <button type="button" class="kala-image-control" onclick="editGeneratedImage(${safeMessageIndex})" aria-label="Edit image">Edit</button>
          <div class="relative">
            <button type="button" class="kala-image-control kala-image-control--more" data-kala-image-more aria-label="More image actions" aria-haspopup="menu" aria-expanded="false">⋯</button>
            <div class="kala-image-menu" data-kala-image-menu role="menu" hidden>
              <button type="button" role="menuitem" onclick="regenerateMessage(${safeMessageIndex})">Regenerate</button>
              <a role="menuitem" href="${safeSource}" download="${safeFilename}">Download PNG</a>
              <button type="button" role="menuitem" onclick="copyImagePrompt(${safeMessageIndex})">Copy prompt</button>
            </div>
          </div>
        </div>
      </div>
      <figcaption class="kala-image-prompt">${safePrompt}</figcaption>
    </figure>`;
  }

  function errorCard({ prompt, reason, index, code, endpoint }) {
    const stopped = reason === "Stopped";
    const engineOffline = code === "image_engine_offline" || /local image engine/i.test(reason || "");
    return `<figure class="kala-image-card kala-image-card--error">
      <div class="kala-image-error">
        <h3>${stopped ? "Stopped" : engineOffline ? "Local image engine offline" : "Image couldn’t be generated"}</h3>
        <p class="kala-image-error-prompt">${escapeHtml(prompt || "Image request")}</p>
        <p class="kala-image-error-reason">${escapeHtml(stopped ? "Image generation was stopped." : reason || "The image service did not complete the request.")}</p>
        ${endpoint ? `<p class="kala-image-error-reason">Engine endpoint: ${escapeHtml(endpoint)}</p>` : ""}
        <button type="button" class="kala-image-retry" onclick="regenerateMessage(${safeIndex(index)})">${stopped ? "Generate again" : "Retry"}</button>
      </div>
    </figure>`;
  }

  function imageLoadFailed(image) {
    const card = image?.closest("[data-kala-image-card]");
    if (!card) return;
    const markup = errorCard({
      prompt: card.dataset.imagePrompt,
      reason: "The image file could not be displayed. Try generating it again.",
      index: card.dataset.imageIndex,
    });
    card.outerHTML = markup;
  }

  function closeMenus() {
    document.querySelectorAll("[data-kala-image-menu]:not([hidden])").forEach((menu) => {
      menu.hidden = true;
      menu.parentElement?.querySelector("[data-kala-image-more]")?.setAttribute("aria-expanded", "false");
    });
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const trigger = target.closest("[data-kala-image-more]");
    if (trigger) {
      const menu = trigger.parentElement?.querySelector("[data-kala-image-menu]");
      if (!menu) return;
      const shouldOpen = menu.hidden;
      closeMenus();
      menu.hidden = !shouldOpen;
      trigger.setAttribute("aria-expanded", String(shouldOpen));
      return;
    }
    if (target.closest("[data-kala-image-menu] [role='menuitem']") || !target.closest("[data-kala-image-menu]")) {
      closeMenus();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMenus();
  });

  global.KalaImageUI = Object.freeze({
    errorCard,
    imageCard,
    imageLoadFailed,
    loadingCard,
    startStatusCycle,
  });
})(window);
