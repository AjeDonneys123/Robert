(() => {
  const prevCleanup = window.__ROBERT_WA_SITE_BRIDGE_CLEANUP__;
  if (typeof prevCleanup === "function") {
    try {
      prevCleanup();
    } catch (_) {}
  }

  try {
    document.documentElement.setAttribute("data-robert-wa-extension", "ready");
    document.documentElement.setAttribute("data-robert-wa-version", "1.3.0");
  } catch (_) {}

  window.postMessage(
    {
      source: "robert-wa-extension",
      type: "ROBERT_WA_EXTENSION_READY",
      version: "1.3.0"
    },
    "*"
  );

  const ALLOWED_TYPES = new Set([
    "ROBERT_WA_GET_STATUS",
    "ROBERT_WA_OPEN_WHATSAPP",
    "ROBERT_WA_SEND_ONE",
    "ROBERT_WA_STOP"
  ]);

  function onWindowMessage(event) {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== "robert-wa-page") return;
    if (!ALLOWED_TYPES.has(data.type)) return;

    const requestId = data.requestId || "";

    try {
      if (!chrome?.runtime?.id) {
        throw new Error("Extensión recargada. Actualiza esta página (F5 / Cmd+R).");
      }
      chrome.runtime.sendMessage(
        {
          type: data.type,
          payload: data.payload || null
        },
        (response) => {
          const runtimeError = chrome.runtime.lastError;
          window.postMessage(
            {
              source: "robert-wa-extension",
              type: "ROBERT_WA_RESPONSE",
              requestId,
              response: runtimeError
                ? { ok: false, error: `Extensión no disponible: ${runtimeError.message}` }
                : response || { ok: false, error: "Sin respuesta de la extensión." }
            },
            "*"
          );
        }
      );
    } catch (err) {
      window.postMessage(
        {
          source: "robert-wa-extension",
          type: "ROBERT_WA_RESPONSE",
          requestId,
          response: {
            ok: false,
            code: "EXTENSION_RELOADED",
            error: err?.message || "Extensión actualizada. Recarga esta pestaña (Cmd+R / F5)."
          }
        },
        "*"
      );
    }
  }

  window.addEventListener("message", onWindowMessage);
  window.__ROBERT_WA_SITE_BRIDGE_CLEANUP__ = () => {
    window.removeEventListener("message", onWindowMessage);
  };
})();
