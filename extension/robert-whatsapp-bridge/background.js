const WA_URL_PATTERN = "https://web.whatsapp.com/*";
const DEFAULT_HOMENAJE_URL = "https://ajedonneys123.github.io/Robert/homenaje.html#envios-whatsapp";

let activeSending = false;
let abortRequested = false;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function looksLikePhone(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return false;
  if (/[a-zA-ZÀ-ÿ]/.test(trimmed)) return false;
  return trimmed.replace(/\D/g, "").length >= 8;
}

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10 && digits.startsWith("09")) {
    return "593" + digits.slice(1);
  }
  if (digits.length === 9 && digits.startsWith("9")) {
    return "593" + digits;
  }
  return digits;
}

async function findWhatsAppTab() {
  let tabs = await chrome.tabs.query({ url: WA_URL_PATTERN });
  if (!tabs || tabs.length === 0) {
    const allTabs = await chrome.tabs.query({});
    tabs = allTabs.filter((t) => String(t.url || "").startsWith("https://web.whatsapp.com"));
  }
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

function waitForTabComplete(tabId, timeoutMs = 22000) {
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

  const ping = await Promise.race([
    ensureWhatsAppScript(waTab.id),
    sleep(1800).then(() => ({ ok: false, timedOut: true }))
  ]);

  return {
    ok: true,
    extensionReady: true,
    whatsappOpen: true,
    whatsappTabId: waTab.id,
    whatsappLoggedIn: ping?.timedOut ? true : Boolean(ping?.loggedIn),
    whatsappQrVisible: Boolean(ping?.qrVisible),
    busy: activeSending
  };
}

/* =========================================================================
   MAIN-WORLD WHATSAPP SENDER (runs inside web.whatsapp.com's React MAIN world
   so ClipboardEvent, DragEvent, and input[type="file"] DataTransfer work 100%)
   ========================================================================= */
async function runWhatsAppSendInMainWorld(params) {
  const sleepLocal = (ms) => new Promise((r) => setTimeout(r, ms));

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function normalizeText(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function dataUrlToFile(dataUrl, filename) {
    const parts = String(dataUrl || "").split(",");
    const header = parts[0] || "";
    const base64 = parts[1] || "";
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new File([bytes], filename || "invitacion-robert.jpg", { type: mime });
  }

  function dispatchClick(el) {
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const opts = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2
    };
    el.dispatchEvent(new PointerEvent("pointerdown", opts));
    el.dispatchEvent(new MouseEvent("mousedown", opts));
    el.dispatchEvent(new PointerEvent("pointerup", opts));
    el.dispatchEvent(new MouseEvent("mouseup", opts));
    el.click();
  }

  function isQrVisible() {
    return Boolean(
      document.querySelector('canvas[aria-label*="Scan" i], canvas[aria-label*="Escanea" i], canvas[aria-label*="QR" i], [data-ref]')
    );
  }

  function findChatComposer() {
    const selectors = [
      'footer div[contenteditable="true"][role="textbox"]',
      'footer [data-testid="conversation-compose-box-input"]',
      'footer div[contenteditable="true"][data-tab]',
      'footer div[contenteditable="true"]'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (isVisible(el)) return el;
    }
    return null;
  }

  function findInvalidNumberDialog() {
    const dialogs = document.querySelectorAll('[data-animate-modal-popup="true"], [role="dialog"]');
    for (const dlg of dialogs) {
      if (!isVisible(dlg)) continue;
      const text = (dlg.textContent || "").toLowerCase();
      if (
        text.includes("inválido") ||
        text.includes("invalido") ||
        text.includes("invalid") ||
        text.includes("no está en whatsapp") ||
        text.includes("not on whatsapp") ||
        text.includes("n'est pas sur whatsapp") ||
        text.includes("url es inválido") ||
        text.includes("shared via url is invalid")
      ) {
        return dlg;
      }
    }
    return null;
  }

  function dismissDialog(dlg) {
    if (!dlg) return;
    const btn = dlg.querySelector('button, [role="button"]');
    if (btn) dispatchClick(btn);
  }

  function findMediaPreviewSendButton() {
    const selectors = [
      '[data-icon*="send" i]',
      '[data-testid="send"]',
      '[aria-label="Enviar"]',
      '[aria-label="Send"]',
      '[aria-label="Envoyer"]',
      'div[role="button"][aria-label*="Enviar" i]',
      'button[aria-label*="Enviar" i]',
      'div[role="button"][aria-label*="Send" i]',
      'button[aria-label*="Send" i]'
    ];
    for (const sel of selectors) {
      const nodes = document.querySelectorAll(sel);
      for (const node of nodes) {
        if (node.closest("footer") || node.closest("#side")) continue;
        const clickable = node.closest('[role="button"], button') || node;
        if (isVisible(clickable)) return clickable;
      }
    }

    // Fallback: SVG with <title> matching send outside footer & #side
    const titles = document.querySelectorAll("svg title");
    for (const t of titles) {
      if (!/send|enviar/i.test(t.textContent || "")) continue;
      if (t.closest("footer") || t.closest("#side")) continue;
      const clickable = t.closest('[role="button"], button') || t.closest("svg")?.parentElement;
      if (isVisible(clickable)) return clickable;
    }
    return null;
  }

  function findMediaPreviewBlobImage() {
    const imgs = document.querySelectorAll('img[src^="blob:"]');
    for (const img of imgs) {
      if (!isVisible(img)) continue;
      if (
        img.closest("#side") ||
        img.closest("[data-id]") ||
        img.closest('[role="row"]') ||
        img.closest(".message-out") ||
        img.closest(".message-in")
      ) {
        continue;
      }
      const r = img.getBoundingClientRect();
      if (r.width >= 100 && r.height >= 100) return img;
    }
    return null;
  }

  function findMediaCaptionBox(chatComposer) {
    const editables = document.querySelectorAll(
      'div[contenteditable="true"], [data-lexical-editor="true"], [role="textbox"][contenteditable="true"]'
    );
    const candidates = [];
    for (const el of editables) {
      if (!isVisible(el)) continue;
      if (el.closest("#side")) continue;
      if (chatComposer && (el === chatComposer || el.contains(chatComposer) || chatComposer.contains(el))) {
        continue;
      }
      candidates.push(el);
    }
    if (candidates.length === 0) return null;

    // Prefer an editable explicitly labeled as caption / comment / message
    const captionHint = candidates.find((el) => {
      const meta = `${el.getAttribute("aria-label") || ""} ${el.getAttribute("aria-placeholder") || ""} ${el.getAttribute("title") || ""}`.toLowerCase();
      return /comentario|caption|l[eé]gende|leyenda|a[ñn]ad|add a|escrib|mensaje|message/.test(meta);
    });
    if (captionHint) return captionHint;

    candidates.sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top);
    return candidates[0];
  }

  function findFooterSendButton() {
    const candidates = document.querySelectorAll(
      'footer [data-icon*="send" i], footer [aria-label="Enviar"], footer [aria-label="Send"], footer [aria-label="Envoyer"], footer [data-testid="send"]'
    );
    for (const node of candidates) {
      const clickable = node.closest('[role="button"], button') || node;
      if (isVisible(clickable)) return clickable;
    }
    return null;
  }

  function findAttachButton(composer) {
    const selectors = [
      'footer [data-icon="plus-rounded"]',
      'footer [data-icon="plus"]',
      'footer [data-icon="ic-add"]',
      'footer [data-icon="wds-ic-plus"]',
      'footer [data-icon="attach-menu-plus"]',
      'footer [data-icon*="plus" i]',
      'footer [data-icon*="clip" i]',
      'footer [data-icon*="attach" i]',
      'footer button[aria-label*="Adjuntar" i]',
      'footer [role="button"][aria-label*="Adjuntar" i]',
      'footer button[aria-label*="Attach" i]',
      'footer [role="button"][aria-label*="Attach" i]',
      'footer button[aria-label*="Joindre" i]',
      'footer button[title*="Adjuntar" i]',
      'footer button[title*="Attach" i]'
    ];
    for (const sel of selectors) {
      const node = document.querySelector(sel);
      if (node) {
        const clickable = node.closest('button, [role="button"]') || node;
        if (isVisible(clickable)) return clickable;
      }
    }

    // Check SVG <title> inside footer
    const footerTitles = document.querySelectorAll("footer svg title");
    for (const t of footerTitles) {
      if (/plus|clip|attach|adjuntar/i.test(t.textContent || "")) {
        const clickable = t.closest('button, [role="button"]');
        if (isVisible(clickable)) return clickable;
      }
    }

    // Spatial fallback: button inside footer immediately left of the composer (ignoring emoji if possible)
    if (composer) {
      const compLeft = composer.getBoundingClientRect().left;
      const btns = Array.from(document.querySelectorAll('footer button, footer [role="button"]')).filter((b) => {
        if (!isVisible(b)) return false;
        const r = b.getBoundingClientRect();
        return r.right <= compLeft + 12 && r.width >= 20 && r.width <= 64;
      });
      const nonEmoji = btns.filter((b) => !/emoji|sticker|gif/i.test(`${b.getAttribute("aria-label") || ""} ${b.getAttribute("title") || ""}`));
      if (nonEmoji.length > 0) return nonEmoji[0];
    }

    return null;
  }

  function hasExpectedCaption(el, expectedText) {
    if (!el || !expectedText) return false;
    const current = (el.innerText || el.textContent || "").trim();
    if (!current) return false;
    const urlMatch = String(expectedText).match(/https?:\/\/\S+/i);
    if (urlMatch) {
      return current.includes(urlMatch[0]) || current.includes("http");
    }
    return current.length >= Math.min(10, String(expectedText).trim().length);
  }

  function placeCaretAtEnd(el) {
    try {
      const sel = window.getSelection();
      if (!sel) return;
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (_) {}
  }

  async function fillLexicalText(el, text) {
    if (!el || !text) return false;
    const cleanText = String(text).replace(/\r\n/g, "\n").trim();
    if (!cleanText) return true;

    // Already populated (e.g. carried over natively by WhatsApp Web from ?text=...)
    if (hasExpectedCaption(el, cleanText)) {
      return true;
    }

    dispatchClick(el);
    el.focus();
    placeCaretAtEnd(el);
    await sleepLocal(150);

    // Clear any partial/stale text
    try {
      document.execCommand("selectAll", false, null);
      document.execCommand("delete", false, null);
    } catch (_) {}
    await sleepLocal(80);

    // Method 1: Native Lexical ClipboardEvent("paste") with text/plain in MAIN world
    try {
      const dt = new DataTransfer();
      dt.setData("text/plain", cleanText);
      el.focus();
      placeCaretAtEnd(el);
      el.dispatchEvent(
        new ClipboardEvent("paste", {
          bubbles: true,
          cancelable: true,
          clipboardData: dt
        })
      );
      await sleepLocal(280);
      if (hasExpectedCaption(el, cleanText)) {
        return true;
      }
    } catch (_) {}

    // Method 2: Line-by-line execCommand("insertText") with Shift+Enter for newlines
    try {
      dispatchClick(el);
      el.focus();
      placeCaretAtEnd(el);
      await sleepLocal(100);
      const lines = cleanText.split("\n");
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (line.length > 0) {
          document.execCommand("insertText", false, line);
        }
        if (i < lines.length - 1) {
          el.dispatchEvent(
            new KeyboardEvent("keydown", {
              key: "Enter",
              code: "Enter",
              keyCode: 13,
              which: 13,
              shiftKey: true,
              bubbles: true,
              cancelable: true
            })
          );
          el.dispatchEvent(
            new KeyboardEvent("keyup", {
              key: "Enter",
              code: "Enter",
              keyCode: 13,
              which: 13,
              shiftKey: true,
              bubbles: true
            })
          );
        }
        await sleepLocal(25);
      }
      await sleepLocal(260);
      if (hasExpectedCaption(el, cleanText)) {
        return true;
      }
    } catch (_) {}

    // Method 3: InputEvent("beforeinput", { inputType: "insertFromPaste", dataTransfer })
    try {
      const dt2 = new DataTransfer();
      dt2.setData("text/plain", cleanText);
      el.focus();
      placeCaretAtEnd(el);
      el.dispatchEvent(
        new InputEvent("beforeinput", {
          bubbles: true,
          cancelable: true,
          inputType: "insertFromPaste",
          dataTransfer: dt2,
          data: cleanText
        })
      );
      await sleepLocal(260);
      if (hasExpectedCaption(el, cleanText)) {
        return true;
      }
    } catch (_) {}

    return hasExpectedCaption(el, cleanText);
  }

  async function waitForChatReady(timeoutMs = 28000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (isQrVisible()) {
        return { ok: false, code: "NOT_LOGGED_IN", error: "WhatsApp Web pide escanear el código QR." };
      }

      const invalidDlg = findInvalidNumberDialog();
      if (invalidDlg) {
        dismissDialog(invalidDlg);
        return { ok: false, code: "INVALID_PHONE", error: "Número no registrado en WhatsApp." };
      }

      const composer = findChatComposer();
      if (composer) {
        await sleepLocal(600);
        const lateInvalid = findInvalidNumberDialog();
        if (lateInvalid) {
          dismissDialog(lateInvalid);
          return { ok: false, code: "INVALID_PHONE", error: "Número no registrado en WhatsApp." };
        }
        return { ok: true, composer };
      }
      await sleepLocal(350);
    }
    return { ok: false, code: "TIMEOUT", error: "Tiempo agotado esperando que cargue el chat en WhatsApp Web." };
  }

  async function openChatByContactName(contactName) {
    if (isQrVisible()) {
      return { ok: false, code: "NOT_LOGGED_IN", error: "WhatsApp Web pide escanear el código QR." };
    }

    const query = String(contactName || "").trim();
    if (!query) {
      return { ok: false, code: "INVALID_CONTACT", error: "Escribe un nombre de contacto válido." };
    }

    const clearBtn = document.querySelector(
      '#side button[aria-label*="Cancelar" i], #side button[aria-label*="Cancel" i], #side button[aria-label*="Borrar" i], #side [data-icon="x-alt"]'
    );
    if (clearBtn && isVisible(clearBtn)) {
      dispatchClick(clearBtn.closest("button, [role='button']") || clearBtn);
      await sleepLocal(350);
    }

    const searchSelectors = [
      '#side div[contenteditable="true"][role="textbox"]',
      '#side [data-testid="chat-list-search"]',
      '#side div[contenteditable="true"][data-tab="3"]',
      '#side div[contenteditable="true"]',
      '#side input[type="text"]',
      'div[contenteditable="true"][aria-label*="Buscar" i]',
      'div[contenteditable="true"][aria-label*="Search" i]',
      'div[contenteditable="true"][aria-label*="Rechercher" i]'
    ];
    let searchBox = null;
    for (const sel of searchSelectors) {
      const el = document.querySelector(sel);
      if (isVisible(el)) {
        searchBox = el;
        break;
      }
    }
    if (!searchBox) {
      return { ok: false, code: "SEARCH_NOT_FOUND", error: "No se encontró el buscador de contactos en WhatsApp Web." };
    }

    dispatchClick(searchBox);
    searchBox.focus();
    await sleepLocal(180);

    if (searchBox.tagName === "INPUT" || searchBox.tagName === "TEXTAREA") {
      searchBox.value = "";
      searchBox.dispatchEvent(new Event("input", { bubbles: true }));
      searchBox.value = query;
      searchBox.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      try {
        document.execCommand("selectAll", false, null);
        document.execCommand("delete", false, null);
      } catch (_) {}
      const inserted = document.execCommand("insertText", false, query);
      if (!inserted) {
        searchBox.textContent = query;
        searchBox.dispatchEvent(new InputEvent("input", { bubbles: true, data: query, inputType: "insertText" }));
      }
    }

    const normQuery = normalizeText(query);
    let matchedRow = null;
    const start = Date.now();
    while (Date.now() - start < 7000) {
      await sleepLocal(450);
      const pane = document.querySelector("#pane-side") || document.querySelector("#side");
      if (!pane) continue;
      const titleNodes = Array.from(pane.querySelectorAll("span[title]")).filter((n) => isVisible(n));
      if (titleNodes.length === 0) continue;

      let winner = titleNodes.find((n) => normalizeText(n.getAttribute("title")) === normQuery);
      if (!winner) winner = titleNodes.find((n) => normalizeText(n.getAttribute("title")).startsWith(normQuery));
      if (!winner) winner = titleNodes.find((n) => normalizeText(n.getAttribute("title")).includes(normQuery));

      if (winner) {
        matchedRow =
          winner.closest('[role="listitem"]') ||
          winner.closest('[data-testid="cell-frame-container"]') ||
          winner.closest('[role="row"]') ||
          winner;
        break;
      }
    }

    if (!matchedRow) {
      return {
        ok: false,
        code: "CONTACT_NOT_FOUND",
        error: `No se encontró ningún contacto llamado "${query}" en WhatsApp Web.`
      };
    }

    dispatchClick(matchedRow);
    await sleepLocal(750);

    const clearAfter = document.querySelector(
      '#side button[aria-label*="Cancelar" i], #side button[aria-label*="Cancel" i], #side [data-icon="x-alt"]'
    );
    if (clearAfter && isVisible(clearAfter)) {
      dispatchClick(clearAfter.closest("button, [role='button']") || clearAfter);
      await sleepLocal(250);
    }

    return waitForChatReady(12000);
  }

  async function waitForMediaPreview(chatComposer, timeoutMs = 4000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const sendBtn = findMediaPreviewSendButton();
      const blobImg = findMediaPreviewBlobImage();
      if (sendBtn || blobImg) {
        await sleepLocal(300);
        return {
          ok: true,
          sendBtn: findMediaPreviewSendButton(),
          captionBox: findMediaCaptionBox(chatComposer)
        };
      }
      await sleepLocal(220);
    }
    return { ok: false };
  }

  async function attachImageInMainWorld(composer, file) {
    const diag = [];

    // Strategy 1: Native ClipboardEvent('paste') inside MAIN world on focused composer
    try {
      composer.focus();
      await sleepLocal(150);
      const dt = new DataTransfer();
      dt.items.add(file);
      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt
      });
      composer.dispatchEvent(pasteEvent);
      const pasted = await waitForMediaPreview(composer, 2800);
      if (pasted.ok) return pasted;
      diag.push("paste:no");
    } catch (e) {
      diag.push(`paste:err(${e?.message || "x"})`);
    }

    // Strategy 2: Native Drag & Drop onto #main inside MAIN world
    try {
      const dropTarget = document.querySelector("#main") || composer.closest("section") || composer;
      const dtDrop = new DataTransfer();
      dtDrop.items.add(file);
      ["dragenter", "dragover", "drop"].forEach((evtName) => {
        const evt = new DragEvent(evtName, {
          bubbles: true,
          cancelable: true,
          dataTransfer: dtDrop
        });
        dropTarget.dispatchEvent(evt);
      });
      const dropped = await waitForMediaPreview(composer, 3000);
      if (dropped.ok) return dropped;
      diag.push("drop:no");
    } catch (e) {
      diag.push(`drop:err(${e?.message || "x"})`);
    }

    // Strategy 3: Click Attach (+) button and feed input[type="file"][accept*="image"]
    try {
      const attachBtn = findAttachButton(composer);
      diag.push(`attachBtn:${Boolean(attachBtn)}`);
      if (attachBtn) {
        dispatchClick(attachBtn);
        let imageInput = null;
        const pollStart = Date.now();
        while (Date.now() - pollStart < 2200) {
          const inputs = Array.from(document.querySelectorAll('input[type="file"]'));
          imageInput =
            inputs.find((inp) => String(inp.accept || "").toLowerCase().includes("image")) ||
            inputs.find((inp) => !String(inp.accept || "").includes("*")) ||
            inputs[0] ||
            null;
          if (imageInput) break;
          await sleepLocal(180);
        }
        diag.push(`fileInput:${Boolean(imageInput)}`);
        if (imageInput) {
          const dtFile = new DataTransfer();
          dtFile.items.add(file);
          const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files")?.set;
          if (nativeSetter) {
            nativeSetter.call(imageInput, dtFile.files);
          } else {
            imageInput.files = dtFile.files;
          }
          imageInput.dispatchEvent(new Event("input", { bubbles: true }));
          imageInput.dispatchEvent(new Event("change", { bubbles: true }));

          const attached = await waitForMediaPreview(composer, 5000);
          if (attached.ok) return attached;
          diag.push("inputChange:noPreview");
        }
      }
    } catch (e) {
      diag.push(`input:err(${e?.message || "x"})`);
    }

    return {
      ok: false,
      error: `No se pudo adjuntar la imagen en WhatsApp Web (${diag.join(", ")}).`
    };
  }

  async function sendComposerText(caption) {
    const composer = findChatComposer();
    if (!composer) return false;
    const filled = await fillLexicalText(composer, caption);
    if (!filled) return false;
    await sleepLocal(350);
    const sendBtn = findFooterSendButton();
    if (sendBtn) {
      dispatchClick(sendBtn);
    } else {
      composer.focus();
      composer.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          code: "Enter",
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true
        })
      );
    }
    await sleepLocal(650);
    return true;
  }

  try {
    const ready = params.contactName
      ? await openChatByContactName(params.contactName)
      : await waitForChatReady(28000);

    if (!ready.ok) return ready;

    if (params.includeImage && params.imageDataUrl) {
      const file = dataUrlToFile(params.imageDataUrl, params.filename);
      const preview = await attachImageInMainWorld(ready.composer, file);
      if (!preview.ok) {
        return { ok: false, code: "ATTACH_FAILED", error: preview.error };
      }

      // Wait up to 3.5s for the media preview caption box to mount
      let captionBox = preview.captionBox || findMediaCaptionBox(ready.composer);
      if (!captionBox && params.caption) {
        const capStart = Date.now();
        while (Date.now() - capStart < 3500) {
          captionBox = findMediaCaptionBox(ready.composer);
          if (captionBox) break;
          await sleepLocal(200);
        }
      }

      let captionVerified = !params.caption;
      if (captionBox && params.caption) {
        captionVerified = await fillLexicalText(captionBox, params.caption);
        await sleepLocal(450);
      }

      const sendBtn = findMediaPreviewSendButton() || preview.sendBtn;
      if (sendBtn) {
        dispatchClick(sendBtn);
      } else if (captionBox) {
        captionBox.focus();
        captionBox.dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            code: "Enter",
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
          })
        );
      } else {
        return { ok: false, code: "SEND_BUTTON_NOT_FOUND", error: "Imagen adjuntada, pero no se encontró el botón Enviar." };
      }

      const closeStart = Date.now();
      let closed = false;
      let retryClicks = 0;
      while (Date.now() - closeStart < 9000) {
        const currentSendBtn = findMediaPreviewSendButton();
        const captionStillVisible = Boolean(captionBox && isVisible(captionBox));
        if (!currentSendBtn && !captionStillVisible) {
          closed = true;
          break;
        }
        const elapsed = Date.now() - closeStart;
        if (elapsed > 1500 && retryClicks < 2) {
          retryClicks++;
          if (currentSendBtn) {
            dispatchClick(currentSendBtn);
          } else if (captionBox && isVisible(captionBox)) {
            captionBox.focus();
            captionBox.dispatchEvent(
              new KeyboardEvent("keydown", {
                key: "Enter",
                code: "Enter",
                keyCode: 13,
                which: 13,
                bubbles: true,
                cancelable: true
              })
            );
          }
          await sleepLocal(1200);
          continue;
        }
        await sleepLocal(300);
      }

      if (!closed) {
        return { ok: false, code: "PREVIEW_NOT_CLOSED", error: "La vista previa de la imagen no se cerró tras hacer clic en Enviar." };
      }

      await sleepLocal(750);

      // Guaranteed delivery: if caption could not be verified inside the media preview,
      // immediately send the text + personalized link as the next message so both always arrive!
      if (!captionVerified && params.caption) {
        const sentFollowUp = await sendComposerText(params.caption);
        if (!sentFollowUp) {
          return {
            ok: false,
            code: "CAPTION_NOT_SENT",
            error: "Se envió la imagen, pero no se pudo enviar el texto con el enlace."
          };
        }
        return { ok: true, mode: "image_plus_message" };
      }

      return { ok: true, mode: "image_with_caption" };
    }

    // Text-only mode
    const sentText = await sendComposerText(params.caption);
    if (!sentText) {
      return { ok: false, code: "TEXT_NOT_SENT", error: "No se pudo escribir el mensaje en WhatsApp Web." };
    }
    return { ok: true, mode: "text_only" };
  } catch (err) {
    return {
      ok: false,
      code: "UNEXPECTED",
      error: err?.message || "Error inesperado en WhatsApp Web."
    };
  }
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

    // Activate WhatsApp Web tab so Chrome does not throttle focus, React events, or file attach
    await chrome.tabs.update(waTab.id, { active: true }).catch(() => {});
    if (waTab.windowId) {
      await chrome.windows.update(waTab.windowId, { focused: true }).catch(() => {});
    }

    if (cleanPhone) {
      const captionStr = String(payload.caption || "").trim();
      const targetUrl = captionStr
        ? `https://web.whatsapp.com/send?phone=${encodeURIComponent(cleanPhone)}&text=${encodeURIComponent(captionStr)}`
        : `https://web.whatsapp.com/send?phone=${encodeURIComponent(cleanPhone)}`;
      const loadPromise = waitForTabComplete(waTab.id, 22000);
      await chrome.tabs.update(waTab.id, { url: targetUrl, active: true });
      await loadPromise;

      if (abortRequested) {
        return { ok: false, code: "ABORTED", error: "Envío detenido por el usuario." };
      }

      await sleep(1100);
    }

    const execResults = await chrome.scripting.executeScript({
      target: { tabId: waTab.id },
      world: "MAIN",
      func: runWhatsAppSendInMainWorld,
      args: [
        {
          phone: cleanPhone,
          contactName,
          caption: String(payload.caption || ""),
          includeImage: payload.includeImage !== false && Boolean(imageDataUrl),
          imageDataUrl,
          filename: String(payload.filename || `invitacion-robert-${cleanPhone || "prueba"}.jpg`)
        }
      ]
    });

    const result = execResults?.[0]?.result;
    return result || { ok: false, code: "NO_RESULT", error: "Sin respuesta del script de WhatsApp Web." };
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

async function reinjectSiteBridges() {
  const patterns = [
    "https://ajedonneys123.github.io/*",
    "http://localhost/*",
    "http://127.0.0.1/*"
  ];
  for (const url of patterns) {
    try {
      const tabs = await chrome.tabs.query({ url });
      for (const tab of tabs) {
        if (!tab.id) continue;
        await chrome.scripting
          .executeScript({ target: { tabId: tab.id }, files: ["site-bridge.js"] })
          .catch(() => {});
      }
    } catch (_) {}
  }
}

chrome.runtime.onInstalled.addListener(() => {
  reinjectSiteBridges();
});

chrome.runtime.onStartup.addListener(() => {
  reinjectSiteBridges();
});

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
        if (existing.windowId) {
          await chrome.windows.update(existing.windowId, { focused: true }).catch(() => {});
        }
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
