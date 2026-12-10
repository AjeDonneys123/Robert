(() => {
  if (window.__ROBERT_WA_SITE_BRIDGE__) return;
  window.__ROBERT_WA_SITE_BRIDGE__ = true;

  try {
    document.documentElement.setAttribute("data-robert-wa-extension", "ready");
    document.documentElement.setAttribute("data-robert-wa-version", "1.0.0");
  } catch (_) {}

  window.postMessage(
    {
      source: "robert-wa-extension",
      type: "ROBERT_WA_EXTENSION_READY",
      version: "1.0.0"
    },
    "*"
  );

  const ALLOWED_TYPES = new Set([
    "ROBERT_WA_GET_STATUS",
    "ROBERT_WA_OPEN_WHATSAPP",
    "ROBERT_WA_SEND_ONE",
    "ROBERT_WA_STOP"
  ]);

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== "robert-wa-page") return;
    if (!ALLOWED_TYPES.has(data.type)) return;

    const requestId = data.requestId || "";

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
  });
})();
