const WA_URL_PATTERN = "https://web.whatsapp.com/*";
const DEFAULT_HOMENAJE_URL = "https://ajedonneys123.github.io/Robert/homenaje.html#envios-whatsapp";

let activeSending = false;
let abortRequested = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10 && digits.startsWith("09")) {
    return "593" + digits.slice(1);
  }
  return digits;
}

async function findWhatsAppTab() {
  const tabs = await chrome.tabs.query({ url: WA_URL_PATTERN });
  if (!tabs || tabs.length === 0) return null;
  const active = tabs.find((t) => t.active);
  return active || tabs[0];
}

function sendTabMessage(tabId, payload) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tabId, payload, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message, noReceiver: true });
        return;
      }
      resolve(response || { ok: false, error: "Sin respuesta de WhatsApp Web." });
    });
  });
}

async function ensureWhatsAppScript(tabId) {
  let ping = await sendTabMessage(tabId, { type: "WA_PING" });
  if (!ping.noReceiver) return ping;

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["whatsapp-sender.js"]
    });
    await sleep(300);
    ping = await sendTabMessage(tabId, { type: "WA_PING" });
    return ping;
  } catch (err) {
    return { ok: false, error: err?.message || "No se pudo inyectar el script en WhatsApp Web." };
  }
}

function waitForTabComplete(tabId, timeoutMs = 20000) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      chrome.tabs.onUpdated.removeListener(onUpdated);
      clearTimeout(timer);
      resolve(ok);
    };

    const onUpdated = (updatedTabId, info) => {
      if (updatedTabId === tabId && info.status === "complete") {
        finish(true);
      }
    };

    const timer = setTimeout(() => finish(false), timeoutMs);
    chrome.tabs.onUpdated.addListener(onUpdated);

    chrome.tabs.get(tabId, (tab) => {
      if (!chrome.runtime.lastError && tab?.status === "complete") {
        // Wait briefly to avoid catching pre-navigation complete state
      }
    });
  });
}

async function fetchUrlAsDataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`No se pudo descargar la imagen (${res.status}).`);
  }
  const blob = await res.blob();
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  const base64 = btoa(binary);
  return `data:${blob.type || "image/jpeg"};base64,${base64}`;
}

async function getStatus() {
  const waTab = await findWhatsAppTab();
  if (!waTab) {
    return {
      ok: true,
      extensionReady: true,
      whatsappOpen: false,
      whatsappLoggedIn: false,
      busy: activeSending
    };
  }

  const ping = await ensureWhatsAppScript(waTab.id);
  return {
    ok: true,
    extensionReady: true,
    whatsappOpen: true,
    whatsappTabId: waTab.id,
    whatsappLoggedIn: Boolean(ping?.loggedIn),
    whatsappQrVisible: Boolean(ping?.qrVisible),
    busy: activeSending
  };
}

function looksLikePhone(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return false;
  if (/[a-zA-ZÀ-ÿ]/.test(trimmed)) return false;
  return trimmed.replace(/\D/g, "").length >= 8;
}

async function executeDirectSend(payload) {
  if (activeSending) {
    return { ok: false, code: "BUSY", error: "Ya hay un envío en curso." };
  }

  const rawTarget = String(payload.target ?? payload.phone ?? payload.contactName ?? "").trim();
  const isPhoneTarget = payload.phone ? looksLikePhone(payload.phone) : looksLikePhone(rawTarget);
  const cleanPhone = isPhoneTarget ? normalizePhone(payload.phone || rawTarget) : "";
  const contactName = !isPhoneTarget ? String(payload.contactName || rawTarget).trim() : "";

  if (!cleanPhone && !contactName) {
    return { ok: false, code: "INVALID_TARGET", error: "Ingresa un número de teléfono o un nombre de contacto." };
  }

  const waTab = await findWhatsAppTab();
  if (!waTab) {
    return {
      ok: false,
      code: "WHATSAPP_NOT_OPEN",
      error: "WhatsApp Web no está abierto. Abre web.whatsapp.com en una pestaña primero."
    };
  }

  activeSending = true;
  abortRequested = false;

  try {
    let imageDataUrl = payload.imageDataUrl || "";
    if (!imageDataUrl && payload.imageUrl && payload.includeImage !== false) {
      imageDataUrl = await fetchUrlAsDataUrl(payload.imageUrl);
    }

    if (cleanPhone) {
      const targetUrl = `https://web.whatsapp.com/send?phone=${encodeURIComponent(cleanPhone)}`;
      const loadPromise = waitForTabComplete(waTab.id, 22000);
      await chrome.tabs.update(waTab.id, { url: targetUrl });
      await loadPromise;

      if (abortRequested) {
        return { ok: false, code: "ABORTED", error: "Envío detenido por el usuario." };
      }

      await sleep(900);
    }

    let ping = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      if (abortRequested) {
        return { ok: false, code: "ABORTED", error: "Envío detenido por el usuario." };
      }
      ping = await ensureWhatsAppScript(waTab.id);
      if (ping?.ok) break;
      await sleep(700);
    }

    if (!ping?.ok) {
      return {
        ok: false,
        code: "SCRIPT_UNREACHABLE",
        error: "No se pudo comunicar con la pestaña de WhatsApp Web."
      };
    }

    const result = await sendTabMessage(waTab.id, {
      type: "WA_EXECUTE_SEND",
      phone: cleanPhone,
      contactName,
      caption: String(payload.caption || ""),
      includeImage: payload.includeImage !== false && Boolean(imageDataUrl),
      imageDataUrl,
      filename: String(payload.filename || `invitacion-robert-${cleanPhone || "prueba"}.jpg`)
    });

    return result;
  } catch (err) {
    return {
      ok: false,
      code: "SEND_ERROR",
      error: err?.message || "Error inesperado al enviar en WhatsApp Web."
    };
  } finally {
    activeSending = false;
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== "object") return false;

  if (message.type === "ROBERT_WA_GET_STATUS") {
    getStatus().then(sendResponse);
    return true;
  }

  if (message.type === "ROBERT_WA_OPEN_WHATSAPP") {
    (async () => {
      const existing = await findWhatsAppTab();
      if (existing) {
        await chrome.tabs.update(existing.id, { active: true });
        if (existing.windowId) {
          await chrome.windows.update(existing.windowId, { focused: true }).catch(() => {});
        }
        sendResponse({ ok: true, tabId: existing.id, reused: true });
        return;
      }
      const created = await chrome.tabs.create({ url: "https://web.whatsapp.com/" });
      sendResponse({ ok: true, tabId: created.id, reused: false });
    })();
    return true;
  }

  if (message.type === "ROBERT_WA_OPEN_HOMENAJE") {
    (async () => {
      const target = message.url || DEFAULT_HOMENAJE_URL;
      const tabs = await chrome.tabs.query({});
      const existing = tabs.find((t) => String(t.url || "").includes("homenaje.html"));
      if (existing) {
        await chrome.tabs.update(existing.id, { active: true });
        sendResponse({ ok: true, tabId: existing.id, reused: true });
        return;
      }
      const created = await chrome.tabs.create({ url: target });
      sendResponse({ ok: true, tabId: created.id, reused: false });
    })();
    return true;
  }

  if (message.type === "ROBERT_WA_STOP") {
    abortRequested = true;
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === "ROBERT_WA_SEND_ONE") {
    executeDirectSend(message.payload || {}).then(sendResponse);
    return true;
  }

  return false;
});
