(function () {
  "use strict";

  var CLIENT_ID = "285521459099-86m9rj857r03km6qha57kbi3mv73bseg.apps.googleusercontent.com";
  var WORKER_BASE = "https://kala-ai.ravichandrasr091.workers.dev";
  var NONCE_KEY = "kala_google_oauth_nonce";
  var STATE_KEY = "kala_google_oauth_state";
  var SESSION_ONLY_KEY = "kala_google_session_only";
  var FLOW_KEY = "kala_google_auth_flow";
  var NONCE_TIME_KEY = "kala_google_nonce_time";
  var pendingNonceRequest = null;
  var AUTH_KEY = "kala_google_auth_v1";

  function randomToken() {
    var bytes = new Uint8Array(32);
    window.crypto.getRandomValues(bytes);
    return Array.prototype.map.call(bytes, function (byte) {
      return byte.toString(16).padStart(2, "0");
    }).join("");
  }

  function ensureNonce() {
    var currentNonce = sessionStorage.getItem(NONCE_KEY);
    var issuedAt = Number(sessionStorage.getItem(NONCE_TIME_KEY));
    if (currentNonce && issuedAt && Date.now() - issuedAt < 8 * 60 * 1000) {
      return Promise.resolve(currentNonce);
    }
    if (pendingNonceRequest) return pendingNonceRequest;
    pendingNonceRequest = fetch(WORKER_BASE + "/v1/auth/nonce", { cache: "no-store" })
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
    sessionStorage.removeItem(STATE_KEY);
    sessionStorage.removeItem(SESSION_ONLY_KEY);
    sessionStorage.removeItem(FLOW_KEY);
  }

  async function handleRedirect() {
    if (!window.location.hash) return;
    var params = new URLSearchParams(window.location.hash.slice(1));
    var token = params.get("id_token");
    var error = params.get("auth_error") || params.get("error");
    if (!token && !error) return;

    cleanRedirectHash();
    if (error) {
      sessionStorage.removeItem(FLOW_KEY);
      sessionStorage.removeItem(NONCE_KEY);
      sessionStorage.removeItem(NONCE_TIME_KEY);
      sessionStorage.removeItem(STATE_KEY);
      showMessage("Google sign-in did not complete. Please try again.");
      return;
    }

    var state = params.get("state");
    var expectedState = sessionStorage.getItem(STATE_KEY);
    var flow = sessionStorage.getItem(FLOW_KEY);
    if ((flow === "oauth" && (!expectedState || state !== expectedState)) ||
        (flow !== "oauth" && state)) {
      sessionStorage.removeItem(FLOW_KEY);
      showMessage("Google sign-in could not be verified. Please try again.");
      return;
    }
    if (!validNonce(token)) {
      sessionStorage.removeItem(FLOW_KEY);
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

  window.kalaGoogleRedirectOptions = function () {
    return {
      ux_mode: "redirect",
      login_uri: WORKER_BASE + "/v1/auth/google-redirect",
      nonce: sessionStorage.getItem(NONCE_KEY) || ""
    };
  };

  window.kalaPrepareGoogleRedirect = ensureNonce;

  window.kalaVerifyGoogleToken = async function (token) {
    if (!validNonce(token)) throw new Error("Google sign-in could not be verified.");
    return verifyToken(token);
  };

  window.kalaStartGoogleSignIn = async function () {
    var state = randomToken();
    sessionStorage.setItem(STATE_KEY, state);
    sessionStorage.setItem(FLOW_KEY, "oauth");
    var remember = document.getElementById("kalaSessionOnlyCheckbox");
    sessionStorage.setItem(SESSION_ONLY_KEY, String(Boolean(remember && remember.checked)));

    try {
      var nonce = await ensureNonce();
      var redirectUri = window.location.origin + window.location.pathname;
      var query = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: redirectUri,
        response_type: "id_token",
        scope: "openid email profile",
        nonce: nonce,
        state: state,
        prompt: "select_account"
      });
      window.location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + query.toString());
    } catch (error) {
      sessionStorage.removeItem(FLOW_KEY);
      showMessage(error instanceof Error ? error.message : "Could not start Google sign-in.");
    }
  };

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
    document.addEventListener("DOMContentLoaded", handleRedirect, { once: true });
  } else {
    handleRedirect();
  }
})();
