(function () {
  "use strict";

  var CLIENT_ID = "285521459099-86m9rj857r03km6qha57kbi3mv73bseg.apps.googleusercontent.com";
  var WORKER_BASE = "https://kala-api.ravichandrasr091.workers.dev";
  var NONCE_KEY = "kala_google_oauth_nonce";
  var SESSION_ONLY_KEY = "kala_google_session_only";
  var NONCE_TIME_KEY = "kala_google_nonce_time";
  var pendingNonceRequest = null;
  var googleLoadPromise = null;
  var googleIdentity = null;
  var AUTH_KEY = "kala_google_auth_v1";
  var appAuthTokensInFlight = new Set();
  var appAuthTokensHandled = new Set();
  var appUrlListenerAttached = false;

  function isNativeCapacitor() {
    var cap = window.Capacitor;
    return Boolean(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform());
  }

  function isAppAuthContext() {
    return isNativeCapacitor() || new URLSearchParams(window.location.search).get("kala_native_auth") === "1";
  }

  function getCapacitorPlugin(name) {
    var plugins = window.KalaCapacitorPlugins;
    if (plugins && plugins[name]) return plugins[name];
    var cap = window.Capacitor;
    return cap && cap.Plugins ? cap.Plugins[name] : null;
  }

  function ensureNonce() {
    var currentNonce = sessionStorage.getItem(NONCE_KEY);
    var issuedAt = Number(sessionStorage.getItem(NONCE_TIME_KEY));
    if (currentNonce && issuedAt && Date.now() - issuedAt < 8 * 60 * 1000) {
      return Promise.resolve(currentNonce);
    }
    if (pendingNonceRequest) return pendingNonceRequest;
    var nonceUrl = WORKER_BASE + "/v1/auth/nonce" + (isAppAuthContext() ? "?app=1" : "");
    pendingNonceRequest = fetch(nonceUrl, { cache: "no-store" })
      .then(async function(response) {
        var result;
        try {
          result = await response.json();
        } catch (_) {
          throw new Error("The sign-in service returned an invalid response.");
        }
        if (!response.ok || typeof result.nonce !== "string" || !result.nonce) {
          throw new Error(result.error || "Could not start Google sign-in (HTTP " + response.status + ").");
        }
        sessionStorage.setItem(NONCE_KEY, result.nonce);
        sessionStorage.setItem(NONCE_TIME_KEY, String(Date.now()));
        return result.nonce;
      })
      .finally(function() { pendingNonceRequest = null; });
    return pendingNonceRequest;
  }

  function waitForGoogleId() {
    if (googleIdentity) return Promise.resolve(googleIdentity);
    if (googleLoadPromise) return googleLoadPromise;
    googleLoadPromise = new Promise(function (resolve, reject) {
      var timeout = window.setTimeout(function () {
        window.clearInterval(timer);
        reject(new Error("Google sign-in could not load. Check your connection and try again."));
      }, 15000);
      var timer = window.setInterval(function () {
        var id = window.google && window.google.accounts && window.google.accounts.id;
        if (!id) return;
        window.clearTimeout(timeout);
        window.clearInterval(timer);
        resolve(id);
      }, 100);
    }).then(function (id) {
      googleIdentity = id;
      return id;
    }).catch(function (error) {
      googleLoadPromise = null;
      throw error;
    });
    return googleLoadPromise;
  }

  function decodePayload(token) {
    try {
      var part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(atob(part + "=".repeat((4 - part.length % 4) % 4)));
    } catch (_) {
      return null;
    }
  }

  function showMessage(message) {
    var targets = [
      document.getElementById("kalaGateHint"),
      document.getElementById("ksAuthStatus")
    ];
    targets.forEach(function (target) {
      if (!target) return;
      target.textContent = message;
      target.classList.remove("hidden");
    });
  }

  function cleanRedirectHash() {
    window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
  }

  async function verifyToken(token) {
    var response = await fetch(WORKER_BASE + "/v1/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_token: token })
    });
    var result;
    try {
      result = await response.json();
    } catch (_) {
      throw new Error("The sign-in service returned an invalid response.");
    }
    if (!response.ok || !result.ok || !result.user || !result.user.email) {
      throw new Error(result.error || "Google sign-in was not accepted (HTTP " + response.status + ").");
    }
    return result.user;
  }

  function validNonce(token) {
    var expected = sessionStorage.getItem(NONCE_KEY);
    var payload = decodePayload(token);
    return Boolean(expected && payload && payload.nonce === expected);
  }

  function completeSignIn(token, user) {
    var sessionOnly = sessionStorage.getItem(SESSION_ONLY_KEY) === "true";
    var auth = {
      provider: "google",
      token: token,
      email: user.email,
      name: user.name || "",
      sessionOnly: sessionOnly
    };
    if (typeof window.kalaCompleteGoogleSignIn === "function") {
      window.kalaCompleteGoogleSignIn(auth, sessionOnly);
    } else {
      localStorage.setItem(AUTH_KEY, JSON.stringify(auth));
      window.dispatchEvent(new CustomEvent("kala-google-authenticated", { detail: auth }));
    }
    sessionStorage.removeItem(NONCE_KEY);
    sessionStorage.removeItem(NONCE_TIME_KEY);
    sessionStorage.removeItem(SESSION_ONLY_KEY);
  }

  function handleCredential(response) {
    if (!response || !response.credential) {
      showMessage("Google did not return a sign-in credential. Please try again.");
      return;
    }
    var verifiedUser = response.kalaUser
      ? Promise.resolve(response.kalaUser)
      : window.kalaVerifyGoogleToken(response.credential);
    verifiedUser.then(function (user) {
      completeSignIn(response.credential, user);
    }).catch(function (error) {
      showMessage(error instanceof Error ? error.message : "Google sign-in failed.");
    });
  }

  function initializeGoogleId() {
    return waitForGoogleId().then(function (id) {
      return ensureNonce().then(function (nonce) {
        if (id.__kalaNonce !== nonce) {
          id.initialize(Object.assign({
            client_id: CLIENT_ID
          }, window.kalaGoogleRedirectOptions()));
          id.__kalaNonce = nonce;
        }
        return id;
      });
    });
  }

  window.kalaRenderGoogleButton = function (container, options) {
    if (!container || container.dataset.kalaGsiPending === "true" ||
        container.dataset.kalaGsiReady === "true") return;
    if (isNativeCapacitor()) {
      container.innerHTML = "";
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = "Continue with Google";
      button.className = "min-h-[44px] rounded-full border border-white/15 bg-white/10 px-5 text-sm text-white hover:bg-white/15";
      button.addEventListener("click", window.kalaStartGoogleSignIn);
      container.appendChild(button);
      container.dataset.kalaGsiReady = "true";
      return;
    }
    container.dataset.kalaGsiPending = "true";
    initializeGoogleId().then(function (id) {
      if (!container.isConnected) return;
      container.innerHTML = "";
      id.renderButton(container, Object.assign({
        theme: "filled_black",
        size: "large",
        shape: "pill"
      }, options || {}));
      container.dataset.kalaGsiReady = "true";
      delete container.dataset.kalaGsiPending;
    }).catch(function (error) {
      delete container.dataset.kalaGsiPending;
      showMessage(error instanceof Error ? error.message : "Google sign-in could not be initialized.");
    });
  };

  async function handleRedirect() {
    if (!window.location.hash) return;
    var params = new URLSearchParams(window.location.hash.slice(1));
    var token = params.get("id_token");
    var error = params.get("auth_error") || params.get("error");
    if (!token && !error) return;

    cleanRedirectHash();
    if (error) {
      sessionStorage.removeItem(NONCE_KEY);
      sessionStorage.removeItem(NONCE_TIME_KEY);
      sessionStorage.removeItem(SESSION_ONLY_KEY);
      showMessage("Google sign-in did not complete. Please try again.");
      return;
    }

    if (!validNonce(token)) {
      sessionStorage.removeItem(NONCE_KEY);
      sessionStorage.removeItem(NONCE_TIME_KEY);
      sessionStorage.removeItem(SESSION_ONLY_KEY);
      showMessage("Google sign-in could not be verified. Please try again.");
      return;
    }

    try {
      var user = await verifyToken(token);
      completeSignIn(token, user);
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Google sign-in failed.");
    }
  }

  async function handleAppUrl(rawUrl) {
    if (typeof rawUrl !== "string") return;
    var url;
    try {
      url = new URL(rawUrl);
    } catch (_) {
      return;
    }
    if (url.protocol !== "app.kala.ai:" || url.hostname !== "auth") return;
    var token = new URLSearchParams(url.hash.slice(1)).get("credential");
    if (!token || token.length > 8192 ||
        appAuthTokensHandled.has(token) || appAuthTokensInFlight.has(token)) return;

    appAuthTokensInFlight.add(token);
    try {
      localStorage.setItem("kala_google_id_token_pending", token);
      var user = await verifyToken(token);
      completeSignIn(token, user);
      localStorage.removeItem("kala_google_id_token_pending");
      appAuthTokensHandled.add(token);
      var browser = getCapacitorPlugin("Browser");
      if (browser && typeof browser.close === "function") {
        browser.close().catch(function () {});
      }
    } catch (error) {
      showMessage(error instanceof Error ? error.message : "Google sign-in failed.");
      localStorage.removeItem("kala_google_id_token_pending");
    } finally {
      appAuthTokensInFlight.delete(token);
    }
  }

  function attachAppUrlListener() {
    if (!isNativeCapacitor() || appUrlListenerAttached) return;
    var app = getCapacitorPlugin("App");
    if (!app || typeof app.addListener !== "function") {
      if (window.kalaCapacitorPluginError) {
        showMessage("The app sign-in handoff could not load. Rebuild the Android app and try again.");
      }
      return;
    }
    appUrlListenerAttached = true;
    app.addListener("appUrlOpen", function (event) {
      handleAppUrl(event && event.url);
    }).catch(function (error) {
      showMessage(error instanceof Error ? error.message : "Could not listen for the sign-in return link.");
    });
    if (typeof app.getLaunchUrl === "function") {
      app.getLaunchUrl().then(function (result) {
        if (result && result.url) handleAppUrl(result.url);
      }).catch(function (error) {
        showMessage(error instanceof Error ? error.message : "Could not read the app sign-in return link.");
      });
    }
  }

  window.kalaGoogleRedirectOptions = function () {
    return {
      ux_mode: "redirect",
      login_uri: WORKER_BASE + "/v1/auth/google-redirect",
      nonce: sessionStorage.getItem(NONCE_KEY) || ""
    };
  };

  window.kalaPrepareGoogleRedirect = initializeGoogleId;

  window.kalaVerifyGoogleToken = async function (token) {
    if (!validNonce(token)) throw new Error("Google sign-in could not be verified.");
    return verifyToken(token);
  };

  window.kalaStartGoogleSignIn = async function () {
    var remember = document.getElementById("kalaSessionOnlyCheckbox");
    sessionStorage.setItem(SESSION_ONLY_KEY, String(Boolean(remember && remember.checked)));

    if (isNativeCapacitor()) {
      try {
        if (window.kalaCapacitorPluginsReady) await window.kalaCapacitorPluginsReady;
        var browser = getCapacitorPlugin("Browser");
        if (!browser || typeof browser.open !== "function") {
          throw new Error("Secure browser sign-in is unavailable. Reinstall or update Kala and try again.");
        }
        var authUrl = new URL(window.location.href);
        authUrl.hash = "";
        authUrl.searchParams.set("kala_native_auth", "1");
        authUrl.searchParams.set("kala_session_only", remember && remember.checked ? "1" : "0");
        await browser.open({ url: authUrl.href });
      } catch (error) {
        showMessage(error instanceof Error ? error.message : "Could not open Chrome for Google sign-in.");
      }
      return;
    }

    var nonce = sessionStorage.getItem(NONCE_KEY);
    var issuedAt = Number(sessionStorage.getItem(NONCE_TIME_KEY));
    if (googleIdentity && googleIdentity.__kalaNonce === nonce &&
        issuedAt && Date.now() - issuedAt < 8 * 60 * 1000) {
      googleIdentity.prompt(function (notification) {
        if (notification.isNotDisplayed && notification.isNotDisplayed()) {
          var reason = notification.getNotDisplayedReason
            ? notification.getNotDisplayedReason()
            : "unknown";
          showMessage("Google sign-in was not displayed (" + reason + "). Check the authorized origin and Google test-user settings.");
        }
      });
      return;
    }

    initializeGoogleId().then(function () {
      showMessage("Google sign-in is ready. Tap Continue with Google again.");
    }).catch(function (error) {
      showMessage(error instanceof Error ? error.message : "Could not start Google sign-in.");
    });
  };

  function rememberSessionPreference() {
    var checkbox = document.getElementById("kalaSessionOnlyCheckbox");
    if (!checkbox) return;
    if (sessionStorage.getItem(SESSION_ONLY_KEY) === null) {
      var launchPreference = new URLSearchParams(window.location.search).get("kala_session_only");
      if (launchPreference === "1" || launchPreference === "0") {
        checkbox.checked = launchPreference === "1";
        sessionStorage.setItem(SESSION_ONLY_KEY, String(checkbox.checked));
      } else {
        sessionStorage.setItem(SESSION_ONLY_KEY, String(checkbox.checked));
      }
    }
    checkbox.addEventListener("change", function () {
      sessionStorage.setItem(SESSION_ONLY_KEY, String(checkbox.checked));
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", rememberSessionPreference, { once: true });
  } else {
    rememberSessionPreference();
  }

  function patchGoogleInitialize() {
    var id = window.google && window.google.accounts && window.google.accounts.id;
    if (!id || id.__kalaRedirectPatched || typeof id.initialize !== "function") return false;
    var initialize = id.initialize.bind(id);
    id.initialize = function (config) {
      var options = Object.assign({}, config, window.kalaGoogleRedirectOptions());
      if (config && typeof config.callback === "function") {
        options.callback = async function (response) {
          try {
            var user = await window.kalaVerifyGoogleToken(response.credential);
            config.callback(Object.assign({}, response, { kalaUser: user }));
          } catch (error) {
            showMessage(error instanceof Error ? error.message : "Google sign-in failed.");
          }
        };
      }
      return initialize(options);
    };
    id.__kalaRedirectPatched = true;
    return true;
  }

  if (!patchGoogleInitialize()) {
    var patchTimer = window.setInterval(function () {
      if (patchGoogleInitialize()) window.clearInterval(patchTimer);
    }, 100);
    window.setTimeout(function () { window.clearInterval(patchTimer); }, 10000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      handleRedirect();
      attachAppUrlListener();
    }, { once: true });
  } else {
    handleRedirect();
    attachAppUrlListener();
  }
  window.addEventListener("kala-capacitor-plugins-ready", attachAppUrlListener);
})();

window.kalaOpenExternalAuthUrl = function (url) {
  var cap = window.Capacitor;
  var browser = cap && cap.Plugins && cap.Plugins.Browser;
  if (browser && typeof browser.open === "function") {
    return browser.open({ url: url }).catch(function () {
      window.open(url, "_blank", "noopener,noreferrer");
    });
  }
  window.open(url, "_blank", "noopener,noreferrer");
  return Promise.resolve();
};

// --- Standalone Android native Google Sign-In (Credential Manager / Capacitor plugin) ---
(function () {
  var CLIENT_ID = "285521459099-86m9rj857r03km6qha57kbi3mv73bseg.apps.googleusercontent.com";
  var WORKER_BASE = "https://kala-api.ravichandrasr091.workers.dev";

  function isNativeApp() {
    var cap = window.Capacitor;
    return Boolean(cap && typeof cap.isNativePlatform === "function" && cap.isNativePlatform());
  }

  function completeNativeToken(idToken) {
    if (!idToken) throw new Error("Google did not return an ID token.");
    try { localStorage.setItem("kala_google_id_token", idToken); } catch (_) {}
    if (typeof window.kalaVerifyGoogleToken === "function") {
      return Promise.resolve(window.kalaVerifyGoogleToken(idToken));
    }
    return fetch(WORKER_BASE + "/v1/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id_token: idToken })
    }).then(function (r) { return r.json(); });
  }

  var origStart = window.kalaStartGoogleSignIn;
  window.kalaStartGoogleSignIn = async function () {
    if (!isNativeApp()) {
      if (typeof origStart === "function") return origStart.apply(this, arguments);
      return;
    }
    var plugins = (window.Capacitor && window.Capacitor.Plugins) || {};
    var nativeAuth = plugins.GoogleSignIn || plugins.SocialLogin;
    if (!nativeAuth) {
      throw new Error("Native Google Sign-In plugin is missing in this APK build.");
    }
    if (typeof nativeAuth.initialize === "function") {
      await nativeAuth.initialize({
        clientId: CLIENT_ID,
        serverClientId: CLIENT_ID
      });
    }
    var result = typeof nativeAuth.signIn === "function"
      ? await nativeAuth.signIn()
      : await nativeAuth.login({ provider: "google", options: {} });
    var token = (result && (result.idToken || result.credential || (result.data && result.data.idToken))) || "";
    return completeNativeToken(token);
  };
})();
