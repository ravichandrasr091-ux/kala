(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const API_URL = window.KALA_API_URL || "https://kala-ai.ravichandrasr091.workers.dev/v1/chat/completions";
  const VOICE_KEY = "kala_voice_uri_v1";

  let overlay = null;
  let active = false;
  let muted = false;
  let recognition = null;
  let state = "idle";
  let silenceTimer = null;
  let draftTranscript = "";
  let history = [];
  let voicesCache = [];

  const style = document.createElement("style");
  style.id = "kala-voice-agent-style";
  style.textContent = `
    .kala-voice-fab {
      width: 36px; height: 36px; border-radius: 999px; border: 0;
      background: rgba(255,255,255,0.08); color: #e5e7eb; cursor: pointer;
      display: grid; place-items: center; margin-right: 6px; flex: 0 0 auto;
    }
    .kala-voice-fab:hover { background: rgba(255,255,255,0.16); color: #fff; }
    .kala-va-overlay {
      position: fixed; inset: 0; z-index: 100050;
      background: radial-gradient(circle at center, #1b2234 0%, #0d0e11 70%);
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      padding: 40px 24px 48px; color: #f3f4f6; font-family: inherit;
    }
    .kala-va-header { width: 100%; max-width: 640px; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .kala-va-voice-wrap { display: flex; align-items: center; gap: 8px; }
    .kala-va-select {
      max-width: 240px; padding: 7px 12px; border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.16); background: rgba(20,24,33,0.92);
      color: #e5e7eb; font-size: 12px; outline: none; cursor: pointer;
    }
    .kala-va-select:focus { border-color: #60a5fa; }
    .kala-va-test {
      padding: 7px 11px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14);
      background: rgba(255,255,255,0.08); color: #e5e7eb; font-size: 12px; cursor: pointer;
    }
    .kala-va-test:hover { background: rgba(255,255,255,0.16); }
    .kala-va-badge { font-size: 13px; color: #9ca3af; letter-spacing: 0.03em; }
    .kala-va-orb-wrap { position: relative; width: 180px; height: 180px; display: grid; place-items: center; }
    .kala-va-orb {
      width: 120px; height: 120px; border-radius: 999px;
      background: linear-gradient(135deg, #60a5fa, #a78bfa, #38bdf8);
      box-shadow: 0 0 60px rgba(96,165,250,0.45);
      transition: transform 0.25s ease, box-shadow 0.25s ease;
    }
    .kala-va-overlay[data-state="listening"] .kala-va-orb { animation: kalaPulse 1.4s ease-in-out infinite; }
    .kala-va-overlay[data-state="thinking"] .kala-va-orb { background: linear-gradient(135deg, #a78bfa, #f472b6, #60a5fa); animation: kalaSpin 2s linear infinite; }
    .kala-va-overlay[data-state="speaking"] .kala-va-orb { box-shadow: 0 0 85px rgba(56,189,248,0.65); animation: kalaSpeak 0.65s ease-in-out infinite alternate; }
    @keyframes kalaPulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.12); } }
    @keyframes kalaSpeak { 0% { transform: scale(0.98); } 100% { transform: scale(1.16); } }
    @keyframes kalaSpin { 0% { transform: rotate(0deg) scale(1.02); } 100% { transform: rotate(360deg) scale(1.02); } }
    .kala-va-status { font-size: 16px; font-weight: 500; margin-top: 20px; color: #e5e7eb; }
    .kala-va-transcript { max-width: 520px; min-height: 54px; text-align: center; font-size: 15px; line-height: 1.5; color: #cbd5e1; margin-top: 12px; }
    .kala-va-controls { display: flex; gap: 16px; align-items: center; }
    .kala-va-btn {
      width: 58px; height: 58px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.14);
      background: rgba(255,255,255,0.08); color: #fff; font-size: 13px; cursor: pointer; display: grid; place-items: center;
    }
    .kala-va-btn:hover { background: rgba(255,255,255,0.16); }
    .kala-va-btn.end { background: #ef4444; border-color: transparent; }
    .kala-va-btn.end:hover { background: #dc2626; }
  `;
  if (!document.getElementById("kala-voice-agent-style")) document.head.appendChild(style);

  function loadVoices() {
    try { voicesCache = window.speechSynthesis.getVoices() || []; } catch (_) { voicesCache = []; }
    return voicesCache;
  }

  function pickVoice() {
    const voices = loadVoices();
    if (!voices.length) return null;
    const saved = localStorage.getItem(VOICE_KEY) || "";
    if (saved) {
      const match = voices.find((v) => v.voiceURI === saved || v.name === saved);
      if (match) return match;
    }
    return voices.find((v) => /en-IN/i.test(v.lang)) || voices.find((v) => /en-/i.test(v.lang)) || voices[0];
  }

  function populateVoiceSelect() {
    if (!overlay) return;
    const sel = overlay.querySelector("[data-voice]");
    if (!sel) return;
    const voices = loadVoices();
    const saved = localStorage.getItem(VOICE_KEY) || "";
    sel.innerHTML = "";
    if (!voices.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "Default system voice";
      sel.appendChild(opt);
      return;
    }
    voices.forEach((v) => {
      const opt = document.createElement("option");
      opt.value = v.voiceURI || v.name;
      opt.textContent = v.name + " (" + v.lang + ")";
      if (saved && (v.voiceURI === saved || v.name === saved)) opt.selected = true;
      sel.appendChild(opt);
    });
    if (!saved) {
      const chosen = pickVoice();
      if (chosen) sel.value = chosen.voiceURI || chosen.name;
    }
  }

  function setState(next, label, text) {
    state = next;
    if (!overlay) return;
    overlay.setAttribute("data-state", next);
    const st = overlay.querySelector(".kala-va-status");
    const tr = overlay.querySelector(".kala-va-transcript");
    if (st && label !== undefined) st.textContent = label;
    if (tr && text !== undefined) tr.textContent = text;
  }

  function stopSpeaking() {
    try { window.speechSynthesis.cancel(); } catch (_) {}
  }

  function speak(text, onDone) {
    stopSpeaking();
    const clean = String(text || "").replace(/[*_`#>-]/g, " ").replace(/\s+/g, " ").trim();
    if (!clean) { onDone && onDone(); return; }
    setState("speaking", "Speaking…", clean);
    const chosenVoice = pickVoice();
    const u = new SpeechSynthesisUtterance(clean);
    if (chosenVoice) { u.voice = chosenVoice; u.lang = chosenVoice.lang || "en-IN"; }
    else { u.lang = "en-IN"; }
    u.rate = 1.03;
    u.pitch = 1.0;
    u.onend = () => { if (active) onDone && onDone(); };
    u.onerror = () => { if (active) onDone && onDone(); };
    window.speechSynthesis.speak(u);
  }

  async function askKala(userText) {
    setState("thinking", "Thinking…", userText);
    history.push({ role: "user", content: userText });
    if (history.length > 12) history = history.slice(-12);

    const apiKey = localStorage.getItem("kala_api_key") || "";
    const headers = { "Content-Type": "application/json" };
    if (apiKey) headers["Authorization"] = "Bearer " + apiKey;

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: "kala:latest",
          messages: [
            { role: "system", content: "You are Kala in live voice conversation mode. Reply naturally in 1 to 3 short spoken sentences. Never use markdown, bullet lists, or code blocks." },
            ...history
          ],
          stream: false
        })
      });
      const data = await res.json();
      const reply = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content)
        || (data && data.error && data.error.message)
        || "Sorry, I couldn't hear a response from the server.";
      history.push({ role: "assistant", content: reply });
      speak(reply, () => { if (active && !muted) startListening(); });
    } catch (_) {
      speak("Connection error. Please try again.", () => { if (active && !muted) startListening(); });
    }
  }

  function startListening() {
    if (!active || muted) return;
    if (!SR) { setState("idle", "Voice not supported in this browser", "Try Chrome or Edge."); return; }
    stopSpeaking();
    draftTranscript = "";
    try { if (recognition) recognition.abort(); } catch (_) {}

    recognition = new SR();
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.continuous = true;

    recognition.onstart = () => setState("listening", "Listening…", "Speak naturally");
    recognition.onresult = (event) => {
      let text = "";
      for (let i = event.resultIndex; i < event.results.length; i++) text += event.results[i][0].transcript;
      draftTranscript = text.trim();
      setState("listening", "Listening…", draftTranscript || "Listening…");
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => {
        if (draftTranscript && active && state === "listening") {
          const finalTxt = draftTranscript;
          draftTranscript = "";
          try { recognition.stop(); } catch (_) {}
          askKala(finalTxt);
        }
      }, 1300);
    };
    recognition.onerror = () => {
      if (active && state === "listening" && !muted) setTimeout(() => { if (active && state === "listening") startListening(); }, 600);
    };
    recognition.onend = () => {
      if (active && state === "listening" && !muted && !draftTranscript) {
        try { recognition.start(); } catch (_) {}
      }
    };
    try { recognition.start(); } catch (_) {}
  }

  function openVoiceMode() {
    if (active) return;
    active = true;
    muted = false;
    history = [];

    overlay = document.createElement("div");
    overlay.className = "kala-va-overlay";
    overlay.setAttribute("data-state", "listening");
    overlay.innerHTML =
      '<div class="kala-va-header"><span class="kala-va-badge">Kala Live Voice</span><div class="kala-va-voice-wrap"><select class="kala-va-select" data-voice title="Choose voice"></select><button type="button" class="kala-va-test" data-test-voice>Test</button></div></div>' +
      '<div style="display:flex;flex-direction:column;align-items:center;">' +
        '<div class="kala-va-orb-wrap"><div class="kala-va-orb"></div></div>' +
        '<div class="kala-va-status">Listening…</div>' +
        '<div class="kala-va-transcript">Say something to start talking</div>' +
      '</div>' +
      '<div class="kala-va-controls">' +
        '<button type="button" class="kala-va-btn" data-mute title="Mute / Interrupt">Mute</button>' +
        '<button type="button" class="kala-va-btn end" data-end title="End voice chat">End</button>' +
      '</div>';

    const voiceSel = overlay.querySelector("[data-voice]");
    if (voiceSel) voiceSel.addEventListener("change", () => localStorage.setItem(VOICE_KEY, voiceSel.value));
    const testBtn = overlay.querySelector("[data-test-voice]");
    if (testBtn) {
      testBtn.addEventListener("click", () => {
        try { if (recognition) recognition.abort(); } catch (_) {}
        clearTimeout(silenceTimer);
        speak("Namaste, I am Kala. How can I help you?", () => { if (active && !muted) startListening(); });
      });
    }
    overlay.querySelector(".kala-va-orb").addEventListener("click", () => {
      if (state === "speaking") { stopSpeaking(); startListening(); }
    });
    overlay.querySelector("[data-mute]").addEventListener("click", (e) => {
      muted = !muted;
      e.currentTarget.textContent = muted ? "Unmute" : "Mute";
      if (muted) {
        stopSpeaking();
        clearTimeout(silenceTimer);
        try { if (recognition) recognition.abort(); } catch (_) {}
        setState("idle", "Muted", "Tap Unmute to continue");
      } else {
        startListening();
      }
    });
    overlay.querySelector("[data-end]").addEventListener("click", closeVoiceMode);

    document.body.appendChild(overlay);
    populateVoiceSelect();
    setTimeout(populateVoiceSelect, 250);
    if (window.speechSynthesis && "onvoiceschanged" in window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = populateVoiceSelect;
    }
    startListening();
  }

  function closeVoiceMode() {
    active = false;
    muted = false;
    clearTimeout(silenceTimer);
    stopSpeaking();
    try { if (recognition) recognition.abort(); } catch (_) {}
    if (overlay) { overlay.remove(); overlay = null; }
  }

  function injectButton() {
    if (document.getElementById("kalaVoiceModeBtn")) return;
    const composer = document.querySelector("#composerBar, form");
    if (!composer) return;
    const btn = document.createElement("button");
    btn.id = "kalaVoiceModeBtn";
    btn.type = "button";
    btn.className = "kala-voice-fab";
    btn.title = "Start live voice conversation";
    btn.setAttribute("aria-label", "Start live voice conversation");
    btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3v18M8 7v10M16 7v10M4 11v2M20 11v2"/></svg>';
    btn.addEventListener("click", openVoiceMode);
    composer.appendChild(btn);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", injectButton);
  else injectButton();
  setInterval(injectButton, 1500);
})();