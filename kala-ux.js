(function () {
  const STEPS = [
    "Analyzing request...",
    "Routing to Vexen 1 local engine...",
    "Preparing output...",
    "Finalizing response..."
  ];

  // Expose live processing indicator helper for index.html chat loop
  window.KalaUX = {
    createProcessingIndicator(label) {
      const wrap = document.createElement("div");
      wrap.className = "kala-proc-wrap";
      wrap.innerHTML = `<span class="kala-proc-dot"></span><span class="kala-proc-text">${label || STEPS[0]}</span>`;
      let i = 0;
      const timer = setInterval(() => {
        i = (i + 1) % STEPS.length;
        const txt = wrap.querySelector(".kala-proc-text");
        if (txt) txt.textContent = STEPS[i];
      }, 2200);
      wrap.stop = (finalLabel) => {
        clearInterval(timer);
        if (finalLabel) {
          wrap.innerHTML = `<details class="kala-proc-steps"><summary>${finalLabel}</summary><div>${STEPS.join(" → ")}</div></details>`;
        } else {
          wrap.remove();
        }
      };
      return wrap;
    },

    // Create Edit button for user messages
    createEditButton(onSave) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kala-action-btn";
      btn.textContent = "Edit";
      btn.addEventListener("click", (e) => {
        const msgEl = e.target.closest("[data-role='user'], .user-message, .msg.user, .message.user");
        if (!msgEl) return;
        const contentEl = msgEl.querySelector(".msg-text, .message-text, .bubble, p") || msgEl;
        const original = contentEl.textContent.trim();
        if (msgEl.querySelector(".kala-edit-box")) return;

        const area = document.createElement("textarea");
        area.className = "kala-edit-box";
        area.value = original;

        const bar = document.createElement("div");
        bar.className = "kala-msg-actions";

        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "kala-action-btn";
        saveBtn.textContent = "Save & Resend";

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "kala-action-btn";
        cancelBtn.textContent = "Cancel";

        bar.append(saveBtn, cancelBtn);
        contentEl.style.display = "none";
        contentEl.after(area, bar);

        cancelBtn.onclick = () => {
          area.remove();
          bar.remove();
          contentEl.style.display = "";
        };

        saveBtn.onclick = () => {
          const nextText = area.value.trim();
          area.remove();
          bar.remove();
          contentEl.style.display = "";
          if (!nextText) return;
          contentEl.textContent = nextText;
          if (typeof onSave === "function") {
            onSave(nextText);
          } else {
            // Fallback: populate main input and trigger send
            const input = document.querySelector("#user-input, #prompt-input, textarea");
            const send = document.querySelector("#send-btn, button[type='submit']");
            if (input) {
              input.value = nextText;
              input.dispatchEvent(new Event("input", { bubbles: true }));
            }
            if (send) send.click();
          }
        };
      });
      return btn;
    },

    // Create Regenerate button for assistant messages
    createRegenerateButton(onRegen) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "kala-action-btn";
      btn.textContent = "↻ Regenerate";
      btn.addEventListener("click", () => {
        if (typeof onRegen === "function") {
          onRegen();
          return;
        }
        // Fallback: grab last user message and resend
        const users = Array.from(document.querySelectorAll("[data-role='user'], .user-message, .msg.user, .message.user"));
        const lastUser = users[users.length - 1];
        const text = lastUser ? lastUser.textContent.replace(/Edit|Save & Resend|Cancel/g, "").trim() : "";
        const input = document.querySelector("#user-input, #prompt-input, textarea");
        const send = document.querySelector("#send-btn, button[type='submit']");
        if (text && input) {
          input.value = text;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          if (send) send.click();
        }
      });
      return btn;
    }
  };
})();