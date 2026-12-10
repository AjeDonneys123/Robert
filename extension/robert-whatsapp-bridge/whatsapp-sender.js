(() => {
  if (window.__ROBERT_WA_SENDER_READY__) return;
  window.__ROBERT_WA_SENDER_READY__ = true;

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function isVisible(el) {
    if (!el || !el.isConnected) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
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

  function isQrVisible() {
    return Boolean(
      document.querySelector('canvas[aria-label*="Scan" i], canvas[aria-label*="Escanea" i], canvas[aria-label*="QR" i], [data-ref]')
    );
  }

  function isLoggedIn() {
    if (isQrVisible()) return false;
    return Boolean(
      document.querySelector("#pane-side, #side, [data-testid='chat-list'], footer div[contenteditable='true']")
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
    if (btn) btn.click();
  }

  function findMediaPreviewSendButton() {
    const candidates = document.querySelectorAll(
      '[data-icon="wds-ic-send-filled"], [data-icon="send"], span[data-icon="send"], [aria-label="Enviar"], [aria-label="Send"], [aria-label="Envoyer"], [data-testid="send"]'
    );
    for (const node of candidates) {
      if (node.closest("footer") || node.closest("#side")) continue;
      const clickable = node.closest('[role="button"], button') || node;
      if (isVisible(clickable)) return clickable;
    }
    return null;
  }

  function findMediaCaptionBox() {
    const editables = document.querySelectorAll('div[contenteditable="true"]');
    const visibleOutside = [];
    for (const el of editables) {
      if (!isVisible(el)) continue;
      if (el.closest("footer") || el.closest("#side")) continue;
      visibleOutside.push(el);
    }
    if (visibleOutside.length === 0) return null;
    // Prefer the caption box (usually bottom-most editable in the preview overlay)
    visibleOutside.sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top);
    return visibleOutside[0];
  }

  function findFooterSendButton() {
    const candidates = document.querySelectorAll(
      'footer [data-icon="wds-ic-send-filled"], footer [data-icon="send"], footer span[data-icon="send"], footer [aria-label="Enviar"], footer [aria-label="Send"], footer [aria-label="Envoyer"], footer [data-testid="send"]'
    );
    for (const node of candidates) {
      const clickable = node.closest('[role="button"], button') || node;
      if (isVisible(clickable)) return clickable;
    }
    return null;
  }

  async function typeMultilineIntoLexical(el, text) {
    if (!el || !text) return;
    el.focus();
    await sleep(120);

    // Select all and clear any leftover draft
    try {
      document.execCommand("selectAll", false, null);
      document.execCommand("delete", false, null);
    } catch (_) {}

    const lines = String(text).replace(/\r\n/g, "\n").split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.length > 0) {
        const inserted = document.execCommand("insertText", false, line);
        if (!inserted) {
          el.dispatchEvent(
            new InputEvent("beforeinput", {
              bubbles: true,
              cancelable: true,
              inputType: "insertText",
              data: line
            })
          );
          el.textContent += line;
          el.dispatchEvent(new InputEvent("input", { bubbles: true, data: line, inputType: "insertText" }));
        }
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
      await sleep(25);
    }
  }

  function dispatchNaturalClick(el) {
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
        await sleep(550);
        const lateInvalid = findInvalidNumberDialog();
        if (lateInvalid) {
          dismissDialog(lateInvalid);
          return { ok: false, code: "INVALID_PHONE", error: "Número no registrado en WhatsApp." };
        }
        return { ok: true, composer };
      }

      await sleep(350);
    }
    return { ok: false, code: "TIMEOUT", error: "Tiempo agotado esperando que cargue el chat en WhatsApp Web." };
  }

  async function waitForMediaPreview(timeoutMs = 5000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const sendBtn = findMediaPreviewSendButton();
      if (sendBtn) {
        return { ok: true, sendBtn, captionBox: findMediaCaptionBox() };
      }
      await sleep(250);
    }
    return { ok: false };
  }

  async function attachImageFile(composer, file) {
    // Strategy 1: Paste file directly into the chat composer
    try {
      composer.focus();
      await sleep(120);
      const dt = new DataTransfer();
      dt.items.add(file);
      const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt
      });
      composer.dispatchEvent(pasteEvent);

      const pasted = await waitForMediaPreview(3000);
      if (pasted.ok) return pasted;
    } catch (_) {}

    // Strategy 2: Open Attach menu and inject file into WhatsApp's image input[type="file"]
    const attachTriggers = [
      'footer [data-icon="plus-rounded"]',
      'footer [data-icon="plus"]',
      'footer [data-icon="clip"]',
      'footer [data-icon="attach-menu-plus"]',
      'footer button[aria-label*="Adjuntar" i]',
      'footer button[aria-label*="Attach" i]',
      'footer button[aria-label*="Joindre" i]',
      'footer [title*="Adjuntar" i]',
      'footer [title*="Attach" i]'
    ];

    for (const sel of attachTriggers) {
      const node = document.querySelector(sel);
      if (node) {
        const clickable = node.closest('button, [role="button"]') || node;
        if (isVisible(clickable)) {
          dispatchNaturalClick(clickable);
          await sleep(500);
          break;
        }
      }
    }

    const fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
    const imageInput =
      fileInputs.find((inp) => String(inp.accept || "").includes("image")) ||
      fileInputs.find((inp) => !String(inp.accept || "").includes("*")) ||
      fileInputs[0];

    if (imageInput) {
      const dt2 = new DataTransfer();
      dt2.items.add(file);
      imageInput.files = dt2.files;
      imageInput.dispatchEvent(new Event("change", { bubbles: true }));
      const attached = await waitForMediaPreview(6500);
      if (attached.ok) return attached;
    }

    return { ok: false, error: "No se pudo adjuntar la imagen en WhatsApp Web." };
  }

  async function sendWithImage(composer, caption, imageDataUrl, filename) {
    const file = dataUrlToFile(imageDataUrl, filename);
    const preview = await attachImageFile(composer, file);
    if (!preview.ok) {
      return { ok: false, code: "ATTACH_FAILED", error: preview.error || "Fallo al adjuntar imagen." };
    }

    await sleep(350);
    const captionBox = preview.captionBox || findMediaCaptionBox();
    if (captionBox && caption) {
      await typeMultilineIntoLexical(captionBox, caption);
      await sleep(450);
    }

    const sendBtn = findMediaPreviewSendButton() || preview.sendBtn;
    if (!sendBtn) {
      return { ok: false, code: "SEND_BUTTON_NOT_FOUND", error: "No se encontró el botón Enviar de la imagen." };
    }

    dispatchNaturalClick(sendBtn);

    // Wait for media preview overlay to close (confirming handoff to WhatsApp queue)
    const closeStart = Date.now();
    let closed = false;
    while (Date.now() - closeStart < 7000) {
      if (!findMediaPreviewSendButton()) {
        closed = true;
        break;
      }
      if (Date.now() - closeStart > 1600 && captionBox) {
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
      await sleep(350);
    }

    if (!closed) {
      return { ok: false, code: "PREVIEW_NOT_CLOSED", error: "La vista previa de la imagen no se cerró tras hacer clic en Enviar." };
    }

    await sleep(700);
    return { ok: true };
  }

  async function sendTextOnly(composer, caption) {
    await typeMultilineIntoLexical(composer, caption);
    await sleep(350);
    const sendBtn = findFooterSendButton();
    if (sendBtn) {
      dispatchNaturalClick(sendBtn);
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
    await sleep(700);
    return { ok: true };
  }

  function normalizeSearchText(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  }

  function findSidebarSearchInput() {
    const selectors = [
      '#side div[contenteditable="true"][role="textbox"]',
      '#side [data-testid="chat-list-search"]',
      '#side div[contenteditable="true"][data-tab="3"]',
      '#side div[contenteditable="true"]',
      '#side input[type="text"]',
      'div[contenteditable="true"][aria-label*="Buscar" i]',
      'div[contenteditable="true"][aria-label*="Search" i]',
      'div[contenteditable="true"][aria-label*="Rechercher" i]'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (isVisible(el)) return el;
    }
    return null;
  }

  async function openChatByContactName(contactName) {
    if (isQrVisible()) {
      return { ok: false, code: "NOT_LOGGED_IN", error: "WhatsApp Web pide escanear el código QR." };
    }

    const query = String(contactName || "").trim();
    if (!query) {
      return { ok: false, code: "INVALID_CONTACT", error: "Escribe un nombre de contacto válido." };
    }

    // Clear existing search if clear button is visible
    const clearBtn = document.querySelector(
      '#side button[aria-label*="Cancelar" i], #side button[aria-label*="Cancel" i], #side button[aria-label*="Borrar" i], #side [data-icon="x-alt"]'
    );
    if (clearBtn && isVisible(clearBtn)) {
      dispatchNaturalClick(clearBtn.closest("button, [role='button']") || clearBtn);
      await sleep(350);
    }

    const searchBox = findSidebarSearchInput();
    if (!searchBox) {
      return { ok: false, code: "SEARCH_NOT_FOUND", error: "No se encontró el buscador de contactos en WhatsApp Web." };
    }

    dispatchNaturalClick(searchBox);
    searchBox.focus();
    await sleep(180);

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

    const normQuery = normalizeSearchText(query);
    let matchedRow = null;
    const start = Date.now();

    while (Date.now() - start < 7000) {
      await sleep(450);
      const pane = document.querySelector("#pane-side") || document.querySelector("#side");
      if (!pane) continue;

      const titleNodes = Array.from(pane.querySelectorAll("span[title]")).filter((n) => isVisible(n));
      if (titleNodes.length === 0) continue;

      // 1. Exact match
      let winner = titleNodes.find((n) => normalizeSearchText(n.getAttribute("title")) === normQuery);
      // 2. StartsWith match
      if (!winner) {
        winner = titleNodes.find((n) => normalizeSearchText(n.getAttribute("title")).startsWith(normQuery));
      }
      // 3. Contains match
      if (!winner) {
        winner = titleNodes.find((n) => normalizeSearchText(n.getAttribute("title")).includes(normQuery));
      }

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

    dispatchNaturalClick(matchedRow);
    await sleep(750);

    // Clear search box after opening chat so sidebar stays clean
    const clearAfter = document.querySelector(
      '#side button[aria-label*="Cancelar" i], #side button[aria-label*="Cancel" i], #side [data-icon="x-alt"]'
    );
    if (clearAfter && isVisible(clearAfter)) {
      dispatchNaturalClick(clearAfter.closest("button, [role='button']") || clearAfter);
      await sleep(250);
    }

    return waitForChatReady(12000);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message !== "object") return false;

    if (message.type === "WA_PING") {
      sendResponse({
        ok: true,
        loggedIn: isLoggedIn(),
        qrVisible: isQrVisible()
      });
      return false;
    }

    if (message.type === "WA_EXECUTE_SEND") {
      (async () => {
        try {
          const ready = message.contactName
            ? await openChatByContactName(message.contactName)
            : await waitForChatReady(28000);
          if (!ready.ok) {
            sendResponse(ready);
            return;
          }

          if (message.includeImage && message.imageDataUrl) {
            const res = await sendWithImage(ready.composer, message.caption, message.imageDataUrl, message.filename);
            sendResponse(res);
          } else {
            const res = await sendTextOnly(ready.composer, message.caption);
            sendResponse(res);
          }
        } catch (err) {
          sendResponse({
            ok: false,
            code: "UNEXPECTED",
            error: err?.message || "Error al ejecutar el envío en WhatsApp Web."
          });
        }
      })();
      return true;
    }

    return false;
  });
})();
