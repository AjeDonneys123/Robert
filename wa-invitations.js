(() => {
  const root = document.querySelector("#wa-center");
  if (!root) return;

  const STORAGE_KEY = "don_robert_wa_center_v1";
  const LATEST_EXTENSION_VERSION = "1.3.4";
  const CARD_IMAGE_VERSION = "20261210c";
  const DEFAULT_PUBLIC_BASE_URL = "https://ajedonneys123.github.io/Robert/";
  const appsScriptUrl = (window.DON_ROBERT_CONFIG && window.DON_ROBERT_CONFIG.appsScriptUrl) || "";
  const DEFAULT_TEMPLATE = [
    "🥂✨ ¡Hola! Te invitamos con mucho cariño a celebrar los *65 años de Robert*.",
    "",
    "🎟️ *{nombre}*",
    "{pases_texto}",
    "",
    "📅 8 de enero de 2027 · 18H00",
    "📍 Hotel Oro Verde Portoviejo",
    "",
    "Abre tu sobre e invitación aquí 👇",
    "{link}"
  ].join("\n");

  const catalogApi = window.DON_ROBERT_GUESTS_DATA || {
    guests: [],
    normalizePhone: (v) => String(v || "").replace(/\D/g, ""),
    slugify: (v) => String(v || "").toLowerCase().replace(/[^a-z0-9]+/g, "-")
  };

  function detectDefaultBaseUrl() {
    if (window.location.protocol.startsWith("http") && !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
      return new URL("./", window.location.href).href;
    }
    return DEFAULT_PUBLIC_BASE_URL;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  const saved = loadState();

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          baseUrl: state.baseUrl,
          template: state.template,
          includeImage: state.includeImage,
          delaySeconds: state.delaySeconds,
          overrides: state.overrides,
          customGuests: state.customGuests,
          deletedIds: Array.from(state.deletedIds),
          sendLog: state.sendLog
        })
      );
    } catch (_) {}
  }

  const state = {
    baseUrl: saved.baseUrl || detectDefaultBaseUrl(),
    template: saved.template || DEFAULT_TEMPLATE,
    includeImage: saved.includeImage !== false,
    delaySeconds: Number(saved.delaySeconds) >= 2 ? Number(saved.delaySeconds) : 6,
    overrides: saved.overrides || {},
    customGuests: Array.isArray(saved.customGuests) ? saved.customGuests : [],
    deletedIds: new Set(Array.isArray(saved.deletedIds) ? saved.deletedIds : []),
    sendLog: saved.sendLog || {},
    selectedIds: new Set(),
    filter: "all",
    search: "",
    extensionReady: document.documentElement.getAttribute("data-robert-wa-extension") === "ready",
    extensionVersion: document.documentElement.getAttribute("data-robert-wa-version") || "",
    whatsappOpen: false,
    whatsappLoggedIn: false,
    whatsappQrVisible: false,
    dbSyncStatus: "loading", // "synced" | "local_only" | "loading"
    sending: false,
    stopRequested: false
  };

  let activeBaseCardImagePromise = null;
  const generatedCanvasCache = new Map();

  function getBaseCardImage() {
    if (!activeBaseCardImagePromise) {
      activeBaseCardImagePromise = new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("No se pudo cargar invitacion-robert.jpg"));
        img.src = "assets/design/invitacion-robert.jpg";
      });
    }
    return activeBaseCardImagePromise;
  }

  function getAllGuests() {
    const merged = catalogApi.guests
      .filter((base) => !state.deletedIds.has(base.id))
      .map((base) => {
        const ov = state.overrides[base.id];
        if (!ov) return { ...base, isModified: false, isCustom: false };
        const nextName = ov.name !== undefined ? ov.name : base.name;
        const nextPasses = ov.passes !== undefined ? ov.passes : base.passes;
        const nextPhone = ov.phone !== undefined ? catalogApi.normalizePhone(ov.phone) : base.phone;
        const customMessage = ov.customMessage !== undefined ? ov.customMessage : "";
        const isModified = nextName !== base.name || String(nextPasses ?? "") !== String(base.passes ?? "");
        return {
          ...base,
          name: nextName,
          passes: nextPasses,
          phone: nextPhone,
          customMessage,
          isModified,
          isCustom: false
        };
      });

    const customs = state.customGuests
      .filter((item) => !state.deletedIds.has(item.id))
      .map((item) => ({
        ...item,
        phone: catalogApi.normalizePhone(item.phone),
        isModified: true,
        isCustom: true
      }));

    return [...customs, ...merged];
  }

  function formatPassesText(passes) {
    if (passes === null || passes === undefined || passes === "") return "";
    const n = Number(passes);
    if (!Number.isFinite(n) || n <= 0) return "";
    return n === 1 ? "✨ Pase reservado: 1" : `✨ Pases reservados: ${n}`;
  }

  function buildGuestPageUrl(guest, { localPreview = false } = {}) {
    const base = localPreview
      ? new URL("./index.html", window.location.href).href
      : (state.baseUrl || DEFAULT_PUBLIC_BASE_URL).trim();

    let url;
    try {
      url = new URL(base);
    } catch {
      url = new URL(DEFAULT_PUBLIC_BASE_URL);
    }

    if (!guest.isCustom && !guest.isModified) {
      url.searchParams.set("g", guest.id);
    } else {
      url.searchParams.set("invitado", guest.name);
      if (guest.passes !== null && guest.passes !== undefined && Number(guest.passes) > 0) {
        url.searchParams.set("pases", String(Number(guest.passes)));
      }
    }
    return url.toString();
  }

  function buildGuestMessage(guest) {
    const link = buildGuestPageUrl(guest);
    if (guest.customMessage && guest.customMessage.trim()) {
      return guest.customMessage
        .replace(/\{nombre\}/gi, guest.name)
        .replace(/\{pases\}/gi, guest.passes ? String(guest.passes) : "")
        .replace(/\{pases_texto\}/gi, formatPassesText(guest.passes))
        .replace(/\{link\}/gi, link);
    }

    const passesLine = formatPassesText(guest.passes);
    const rendered = String(state.template || DEFAULT_TEMPLATE)
      .replace(/\{nombre\}/gi, guest.name)
      .replace(/\{pases\}/gi, guest.passes ? String(guest.passes) : "")
      .replace(/\{pases_texto\}/gi, passesLine)
      .replace(/\{link\}/gi, link);

    return rendered.replace(/\n{3,}/g, "\n\n").trim();
  }

  function getGreetingForGuest(name) {
    const upper = String(name || "").toUpperCase().trim();
    const isPlural = /\b(Y|E|FAMILIA|HERMANAS|HERMANOS)\b/.test(upper);
    if (upper.startsWith("HERMANAS") || (upper.startsWith("SRA.") && /\bY\s+NANY\b/.test(upper))) {
      return { salutation: "Queridas", inviteLine: "las invita a celebrar la vida de" };
    }
    if (isPlural) {
      return { salutation: "Queridos", inviteLine: "los invita a celebrar la vida de" };
    }
    if (upper.startsWith("SRA.") || upper.startsWith("SRTA.")) {
      return { salutation: "Querida", inviteLine: "te invita a celebrar la vida de" };
    }
    return { salutation: "Querido", inviteLine: "te invita a celebrar la vida de" };
  }

  function wrapCanvasLines(name) {
    const clean = String(name || "").trim().replace(/\s+/g, " ");
    if (clean.length <= 21) {
      return { lines: [clean], fontSize: clean.length <= 16 ? 48 : 42 };
    }
    const words = clean.split(" ");
    let bestSplit = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const left = words.slice(0, i).join(" ");
      const right = words.slice(i).join(" ");
      const diff = Math.abs(left.length - right.length);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSplit = i;
      }
    }
    const line1 = words.slice(0, bestSplit).join(" ");
    const line2 = words.slice(bestSplit).join(" ");
    const maxLen = Math.max(line1.length, line2.length);
    const fontSize = maxLen <= 17 ? 44 : maxLen <= 21 ? 39 : maxLen <= 26 ? 34 : 30;
    return { lines: [line1, line2], fontSize };
  }

  async function renderGuestCardDataUrl(guest) {
    const cacheKey = `${CARD_IMAGE_VERSION}|${guest.id}|${guest.name}|${guest.passes ?? ""}|${guest.isModified ? "m" : "s"}`;
    if (generatedCanvasCache.has(cacheKey)) {
      return generatedCanvasCache.get(cacheKey);
    }

    // If pre-generated static image exists and guest is unmodified, fetch it directly (cache-busted)
    if (!guest.isCustom && !guest.isModified && guest.imageFile) {
      try {
        const res = await fetch(`${guest.imageFile}?v=${CARD_IMAGE_VERSION}`, { cache: "no-cache" });
        if (res.ok) {
          const blob = await res.blob();
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Error leyendo la imagen"));
            reader.readAsDataURL(blob);
          });
          generatedCanvasCache.set(cacheKey, dataUrl);
          return dataUrl;
        }
      } catch (_) {
        // Fall through to client-side canvas generation (works even on file://)
      }
    }

    // Dynamic Art Deco 4:5 (900x1125) canvas matching pre-generated cards
    const baseImg = await getBaseCardImage();
    const W = 900;
    const H = 1125;
    const cx = W / 2;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#05070c";
    ctx.fillRect(0, 0, W, H);

    // Draw cropped bottom artwork (skyline + 65 AÑOS + champagne & chips)
    const artW = 770;
    const artH = Math.round((536 / 633) * artW);
    const artL = Math.round((W - artW) / 2);
    const artT = H - artH - 22;
    ctx.drawImage(baseImg, 22, 444, 633, 536, artL, artT, artW, artH);

    // Gentle vignette blending top/sides of artwork into obsidian
    const topFade = ctx.createLinearGradient(0, artT - 2, 0, artT + 34);
    topFade.addColorStop(0, "rgba(5,7,12,1)");
    topFade.addColorStop(0.6, "rgba(5,7,12,0.88)");
    topFade.addColorStop(1, "rgba(5,7,12,0)");
    ctx.fillStyle = topFade;
    ctx.fillRect(0, artT - 2, W, 36);

    const leftFade = ctx.createLinearGradient(0, 0, artL + 105, 0);
    leftFade.addColorStop(0, "rgba(5,7,12,1)");
    leftFade.addColorStop(1, "rgba(5,7,12,0)");
    ctx.fillStyle = leftFade;
    ctx.fillRect(0, artT, artL + 105, artH + 30);

    const rightFade = ctx.createLinearGradient(artL + artW - 105, 0, W, 0);
    rightFade.addColorStop(0, "rgba(5,7,12,0)");
    rightFade.addColorStop(1, "rgba(5,7,12,1)");
    ctx.fillStyle = rightFade;
    ctx.fillRect(artL + artW - 105, artT, W - (artL + artW - 105), artH + 30);

    const goldBorder = ctx.createLinearGradient(0, 0, W, H);
    goldBorder.addColorStop(0, "#fff2c2");
    goldBorder.addColorStop(0.35, "#d8a744");
    goldBorder.addColorStop(0.7, "#fae49e");
    goldBorder.addColorStop(1, "#b9862a");

    ctx.strokeStyle = goldBorder;
    ctx.lineWidth = 2.6;
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.72;
    ctx.strokeRect(28, 28, W - 56, H - 56);
    ctx.globalAlpha = 1;

    // 4 Art Deco corners
    ctx.strokeStyle = goldBorder;
    ctx.lineWidth = 1.6;
    [
      [18, 86, 86, 86, 86, 18],
      [W - 18, 86, W - 86, 86, W - 86, 18],
      [18, H - 86, 86, H - 86, 86, H - 18],
      [W - 18, H - 86, W - 86, H - 86, W - 86, H - 18]
    ].forEach(([x1, y1, x2, y2, x3, y3]) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    });

    const { salutation, inviteLine } = getGreetingForGuest(guest.name);
    const hasPasses = guest.passes !== null && guest.passes !== undefined && Number(guest.passes) > 0;
    const passesLabel = hasPasses ? (Number(guest.passes) === 1 ? "Pase: 1" : `Pases: ${Number(guest.passes)}`) : "";
    const { lines, fontSize } = wrapCanvasLines(guest.name);
    const lineHeight = Math.round(fontSize * 1.2);

    const salutationY = lines.length === 1 ? (hasPasses ? 142 : 162) : (hasPasses ? 120 : 144);
    const nameStartY = lines.length === 1 ? (hasPasses ? 204 : 226) : (hasPasses ? 174 : 200);
    const passesY = lines.length === 1 ? 256 : nameStartY + lineHeight + 44;
    const ruleY = hasPasses ? passesY + 30 : (lines.length === 1 ? 276 : nameStartY + lineHeight + 34);
    const familyY = ruleY + 38;
    const inviteY = familyY + 32;
    const robertY = Math.min(454, inviteY + 58);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f5d98f";
    ctx.font = 'italic 500 40px "Great Vibes", Georgia, serif';
    ctx.fillText(salutation, cx, salutationY);

    const goldText = ctx.createLinearGradient(0, nameStartY - 40, 0, nameStartY + lineHeight);
    goldText.addColorStop(0, "#fff9df");
    goldText.addColorStop(0.48, "#f4d282");
    goldText.addColorStop(1, "#c69132");
    ctx.fillStyle = goldText;
    ctx.font = `700 ${fontSize}px "Cinzel", Didot, Georgia, serif`;
    lines.forEach((line, idx) => {
      ctx.fillText(line, cx, nameStartY + idx * lineHeight);
    });

    if (hasPasses) {
      ctx.fillStyle = "#fae5aa";
      ctx.font = 'italic 600 30px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(passesLabel, cx, passesY);
      ctx.fillStyle = "#e6be67";
      [cx - 100, cx + 100].forEach((dx) => {
        ctx.beginPath();
        ctx.moveTo(dx, passesY - 16);
        ctx.lineTo(dx + 8, passesY - 9);
        ctx.lineTo(dx, passesY - 2);
        ctx.lineTo(dx - 8, passesY - 9);
        ctx.closePath();
        ctx.fill();
      });
    }

    ctx.strokeStyle = goldBorder;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(150, ruleY);
    ctx.lineTo(cx - 24, ruleY);
    ctx.moveTo(cx + 24, ruleY);
    ctx.lineTo(W - 150, ruleY);
    ctx.stroke();

    ctx.fillStyle = goldText;
    ctx.beginPath();
    ctx.moveTo(cx, ruleY - 8);
    ctx.lineTo(cx + 8, ruleY);
    ctx.lineTo(cx, ruleY + 8);
    ctx.lineTo(cx - 8, ruleY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#e8c776";
    ctx.font = '600 21px "Cinzel", Georgia, serif';
    ctx.fillText("LA FAMILIA CHÁVEZ CEDEÑO", cx, familyY);

    ctx.fillStyle = "#f4e0ab";
    ctx.font = 'italic 500 23px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(inviteLine, cx, inviteY);

    ctx.fillStyle = goldText;
    ctx.font = '700 60px "Cinzel", Didot, Georgia, serif';
    ctx.fillText("ROBERT", cx, robertY);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
    generatedCanvasCache.set(cacheKey, dataUrl);
    return dataUrl;
  }

  /* ============================================================
     BRIDGE COMMUNICATION WITH CHROME EXTENSION
     ============================================================ */
  const pendingRequests = new Map();
  let reqCounter = 0;

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== "robert-wa-extension") return;

    if (data.type === "ROBERT_WA_EXTENSION_READY") {
      state.extensionReady = true;
      state.extensionVersion = String(data.version || document.documentElement.getAttribute("data-robert-wa-version") || "");
      refreshExtensionStatus();
      return;
    }

    if (data.type === "ROBERT_WA_RESPONSE" && data.requestId) {
      const resolver = pendingRequests.get(data.requestId);
      if (resolver) {
        pendingRequests.delete(data.requestId);
        resolver(data.response || { ok: false, error: "Sin respuesta." });
      }
    }
  });

  function callExtension(type, payload = null, timeoutMs = 45000) {
    return new Promise((resolve) => {
      if (!state.extensionReady && document.documentElement.getAttribute("data-robert-wa-extension") === "ready") {
        state.extensionReady = true;
      }
      if (!state.extensionReady) {
        resolve({
          ok: false,
          code: "NO_EXTENSION",
          error: "La extensión de Chrome no está instalada o activa en esta pestaña."
        });
        return;
      }

      const requestId = `req-${Date.now()}-${++reqCounter}`;
      const timer = setTimeout(() => {
        if (pendingRequests.has(requestId)) {
          pendingRequests.delete(requestId);
          resolve({ ok: false, code: "TIMEOUT", error: "Tiempo de espera agotado con la extensión." });
        }
      }, timeoutMs);

      pendingRequests.set(requestId, (response) => {
        clearTimeout(timer);
        resolve(response);
      });

      window.postMessage(
        {
          source: "robert-wa-page",
          type,
          requestId,
          payload
        },
        "*"
      );
    });
  }

  async function refreshExtensionStatus() {
    if (document.documentElement.getAttribute("data-robert-wa-extension") === "ready") {
      state.extensionReady = true;
      state.extensionVersion =
        document.documentElement.getAttribute("data-robert-wa-version") || state.extensionVersion || "";
    }
    if (!state.extensionReady) {
      state.whatsappOpen = false;
      state.whatsappLoggedIn = false;
      renderStatusPills();
      return;
    }

    const res = await callExtension("ROBERT_WA_GET_STATUS", null, 5000);
    if (res?.ok) {
      state.whatsappOpen = Boolean(res.whatsappOpen);
      state.whatsappLoggedIn = Boolean(res.whatsappLoggedIn);
      state.whatsappQrVisible = Boolean(res.whatsappQrVisible);
    } else {
      if (res?.code === "EXTENSION_RELOADED" || res?.code === "TIMEOUT" || res?.code === "NO_EXTENSION") {
        state.extensionReady = false;
      }
      state.whatsappOpen = false;
      state.whatsappLoggedIn = false;
    }
    renderStatusPills();
  }

  /* ============================================================
     DOM REFERENCES & RENDERING
     ============================================================ */
  const extPill = root.querySelector("#wa-ext-pill");
  const waPill = root.querySelector("#wa-tab-pill");
  const dbPill = root.querySelector("#wa-db-pill");
  const openWaBtn = root.querySelector("#wa-open-tab-btn");
  const refreshBtn = root.querySelector("#wa-refresh-status-btn");
  const baseUrlInput = root.querySelector("#wa-base-url");
  const templateInput = root.querySelector("#wa-template");
  const includeImageCheckbox = root.querySelector("#wa-include-image");
  const delayInput = root.querySelector("#wa-delay-seconds");
  const searchInput = root.querySelector("#wa-search");
  const filterButtons = Array.from(root.querySelectorAll("[data-wa-filter]"));
  const selectVisibleBtn = root.querySelector("#wa-select-visible");
  const clearSelectionBtn = root.querySelector("#wa-clear-selection");
  const sendSelectedBtn = root.querySelector("#wa-send-selected");
  const stopSendingBtn = root.querySelector("#wa-stop-sending");
  const resetLogBtn = root.querySelector("#wa-reset-log");
  const deleteSelectedBtn = root.querySelector("#wa-delete-selected");
  const toggleAddPersonBtn = root.querySelector("#wa-toggle-add-person");
  const addPersonPanel = root.querySelector("#wa-add-person-panel");
  const addNameInput = root.querySelector("#wa-add-name");
  const addPhoneInput = root.querySelector("#wa-add-phone");
  const addPassesInput = root.querySelector("#wa-add-passes");
  const addListSelect = root.querySelector("#wa-add-list");
  const addCancelBtn = root.querySelector("#wa-add-cancel");
  const toggleImportBtn = root.querySelector("#wa-toggle-import");
  const importPanel = root.querySelector("#wa-import-panel");
  const importTextarea = root.querySelector("#wa-import-text");
  const importApplyBtn = root.querySelector("#wa-import-apply");
  const progressBox = root.querySelector("#wa-progress-box");
  const progressText = root.querySelector("#wa-progress-text");
  const progressBar = root.querySelector("#wa-progress-bar");
  const tableBody = root.querySelector("#wa-guest-tbody");
  const statsSummary = root.querySelector("#wa-stats-summary");

  // Preview Modal
  const modal = document.querySelector("#wa-preview-modal");
  const modalImg = document.querySelector("#wa-modal-img");
  const modalTitle = document.querySelector("#wa-modal-title");
  const modalMeta = document.querySelector("#wa-modal-meta");
  const modalCaption = document.querySelector("#wa-modal-caption");
  const modalLink = document.querySelector("#wa-modal-link");
  const modalDownloadBtn = document.querySelector("#wa-modal-download");
  const modalSendBtn = document.querySelector("#wa-modal-send");
  const modalCloseBtn = document.querySelector("#wa-modal-close");

  let currentModalGuest = null;

  function renderStatusPills() {
    if (extPill) {
      if (state.extensionReady) {
        const installed = state.extensionVersion ? ` v${state.extensionVersion}` : "";
        extPill.textContent = `Extensión${installed} conectada ✓`;
        extPill.className = "wa-pill is-ok";
      } else {
        extPill.textContent = "Extensión no conectada";
        extPill.className = "wa-pill is-warn";
      }
    }

    if (waPill) {
      if (!state.extensionReady) {
        waPill.textContent = "WhatsApp Web: requiere extensión";
        waPill.className = "wa-pill is-muted";
      } else if (!state.whatsappOpen) {
        waPill.textContent = "WhatsApp Web no abierto";
        waPill.className = "wa-pill is-err";
      } else if (state.whatsappQrVisible) {
        waPill.textContent = "WhatsApp Web: escanea el QR";
        waPill.className = "wa-pill is-warn";
      } else if (state.whatsappLoggedIn) {
        waPill.textContent = "WhatsApp Web conectado ✓";
        waPill.className = "wa-pill is-ok";
      } else {
        waPill.textContent = "WhatsApp Web cargando…";
        waPill.className = "wa-pill is-warn";
      }
    }

    if (dbPill) {
      if (state.dbSyncStatus === "synced") {
        dbPill.textContent = "BDD compartida ✓";
        dbPill.className = "wa-pill is-ok";
        dbPill.title = "Los cambios (agregar, eliminar, enviados) se guardan en Google Drive para todos.";
      } else if (state.dbSyncStatus === "local_only") {
        dbPill.textContent = "BDD sin conexión (reintentar)";
        dbPill.className = "wa-pill is-warn";
        dbPill.title = "No se pudo conectar con Google Drive. Haz clic en Actualizar para reintentar.";
      } else {
        dbPill.textContent = "Sincronizando BDD…";
        dbPill.className = "wa-pill is-muted";
      }
    }
  }

  const WA_SYNC_MARKER = "__WA_SYNC__";
  const WA_SYNC_PREFIX = "[WA_SYNC]";
  let hasSyncedRemoteOnce = false;
  let lastLocalWriteAt = 0;

  async function postSingleSyncEvent(ev) {
    if (!appsScriptUrl) return;
    lastLocalWriteAt = Date.now();
    const message = WA_SYNC_PREFIX + JSON.stringify(ev);
    try {
      await fetch(appsScriptUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          type: "mensaje",
          name: WA_SYNC_MARKER,
          message,
          musicUrl: "",
          fileData: ""
        })
      });
    } catch (_) {}
  }

  function compactGuestForSync(g) {
    return {
      id: String(g.id || ""),
      list: g.list === "internacional" ? "internacional" : "ecuador",
      name: String(g.name || "").slice(0, 80),
      passes: g.passes === null || g.passes === undefined || g.passes === "" ? null : Number(g.passes),
      country: String(g.country || "ECUADOR").slice(0, 24),
      phone: catalogApi.normalizePhone(g.phone || g.rawPhone || ""),
      customMessage: String(g.customMessage || "").slice(0, 280)
    };
  }

  function expandGuestFromSync(raw) {
    const id = String(raw.id || `custom-${Date.now().toString(36)}`);
    const name = String(raw.name || "").trim();
    const phone = catalogApi.normalizePhone(raw.phone || "");
    return {
      id,
      list: raw.list === "internacional" ? "internacional" : "ecuador",
      no: 0,
      name,
      passes: raw.passes === null || raw.passes === undefined || raw.passes === "" ? null : Number(raw.passes),
      country: raw.country || (raw.list === "internacional" ? "INTERNACIONAL" : "ECUADOR"),
      excelSent: false,
      confirmed: null,
      rawPhone: phone,
      phone,
      customMessage: String(raw.customMessage || ""),
      note: "Agregado",
      imageFile: "",
      imageFilename: `${id}-${catalogApi.slugify(name)}.jpg`
    };
  }

  async function pushRemoteDbAction(action, extra = {}) {
    if (!appsScriptUrl) return;
    const ts = Date.now();

    if (action === "delete") {
      const ids = Array.isArray(extra.ids) ? extra.ids.map(String).filter(Boolean) : [];
      // Chunk IDs so each message stays well under Apps Script's 1000-char limit
      for (let i = 0; i < ids.length; i += 25) {
        await postSingleSyncEvent({ op: "delete", ids: ids.slice(i, i + 25), ts });
      }
      return;
    }

    if (action === "add") {
      const list = Array.isArray(extra.guests) ? extra.guests : [];
      for (const g of list) {
        if (!g || !g.id || !g.name) continue;
        await postSingleSyncEvent({ op: "add", guest: compactGuestForSync(g), ts });
      }
      return;
    }

    if (action === "update") {
      await postSingleSyncEvent({
        op: "update",
        id: String(extra.id || ""),
        field: String(extra.field || ""),
        value: extra.value,
        ts
      });
      return;
    }

    if (action === "mark_sent") {
      await postSingleSyncEvent({
        op: "mark_sent",
        id: String(extra.id || ""),
        entry: {
          status: extra.entry?.status || "sent",
          error: String(extra.entry?.error || "").slice(0, 120),
          at: extra.entry?.at || ts
        },
        ts
      });
      return;
    }

    if (action === "reset_log") {
      await postSingleSyncEvent({ op: "reset_log", ts });
    }
  }

  function replayRemoteSyncEvents(tributes) {
    const remote = {
      deletedIds: new Set(),
      customGuests: [],
      overrides: {},
      sendLog: {}
    };

    const syncRows = (Array.isArray(tributes) ? tributes : [])
      .filter((item) => {
        if (!item) return false;
        const name = String(item.name || "").trim();
        const msg = String(item.message || "");
        return name === WA_SYNC_MARKER || msg.startsWith(WA_SYNC_PREFIX);
      })
      .reverse(); // Apps Script returns newest-first -> reverse to replay chronologically

    for (const row of syncRows) {
      const rawMsg = String(row.message || "");
      const jsonPart = rawMsg.startsWith(WA_SYNC_PREFIX) ? rawMsg.slice(WA_SYNC_PREFIX.length) : rawMsg;
      let ev;
      try {
        ev = JSON.parse(jsonPart);
      } catch {
        continue;
      }
      if (!ev || typeof ev !== "object") continue;

      if (ev.op === "add" && ev.guest && ev.guest.id && ev.guest.name) {
        const gid = String(ev.guest.id);
        remote.deletedIds.delete(gid);
        const existingIdx = remote.customGuests.findIndex((g) => String(g.id) === gid);
        const expanded = expandGuestFromSync(ev.guest);
        if (existingIdx >= 0) {
          remote.customGuests[existingIdx] = expanded;
        } else {
          remote.customGuests.unshift(expanded);
        }
      } else if (ev.op === "delete" && Array.isArray(ev.ids)) {
        const idSet = new Set(ev.ids.map(String));
        remote.customGuests = remote.customGuests.filter((g) => !idSet.has(String(g.id)));
        idSet.forEach((id) => {
          if (!id.startsWith("custom-")) remote.deletedIds.add(id);
          delete remote.overrides[id];
          delete remote.sendLog[id];
        });
      } else if (ev.op === "update" && ev.id && ev.field) {
        const id = String(ev.id);
        const field = String(ev.field);
        const customTarget = remote.customGuests.find((g) => String(g.id) === id);
        if (customTarget) {
          customTarget[field] = field === "phone" ? catalogApi.normalizePhone(ev.value) : ev.value;
        } else {
          remote.overrides[id] = { ...(remote.overrides[id] || {}), [field]: ev.value };
        }
      } else if (ev.op === "mark_sent" && ev.id && ev.entry) {
        remote.sendLog[String(ev.id)] = ev.entry;
      } else if (ev.op === "reset_log") {
        remote.sendLog = {};
      }
    }

    return remote;
  }

  async function syncFromRemoteDb({ silent = false } = {}) {
    if (!appsScriptUrl) {
      state.dbSyncStatus = "local_only";
      renderStatusPills();
      return;
    }

    // Avoid overwriting optimistic UI while a local write was just sent (< 6s ago)
    if (silent && Date.now() - lastLocalWriteAt < 6000) return;
    // Avoid disrupting the user while actively typing inside a table input
    if (silent && document.activeElement && root.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) {
      return;
    }

    try {
      const res = await fetch(appsScriptUrl, { method: "GET", cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      if (!data || !data.ok) throw new Error("Invalid DB response");

      const remote = replayRemoteSyncEvents(data.tributes || []);

      // On first sync of this browser session, preserve & backfill any local edits made before sync existed
      // (guarantees zero lost work for anyone who was editing locally!)
      if (!hasSyncedRemoteOnce) {
        hasSyncedRemoteOnce = true;

        const missingDeletes = Array.from(state.deletedIds).filter((id) => !remote.deletedIds.has(id));
        if (missingDeletes.length > 0) {
          missingDeletes.forEach((id) => remote.deletedIds.add(id));
          pushRemoteDbAction("delete", { ids: missingDeletes });
        }

        const remoteCustomIds = new Set(remote.customGuests.map((g) => String(g.id)));
        const missingCustoms = state.customGuests.filter(
          (g) => g && g.id && !remoteCustomIds.has(String(g.id)) && !remote.deletedIds.has(String(g.id))
        );
        if (missingCustoms.length > 0) {
          missingCustoms.forEach((g) => remote.customGuests.unshift(g));
          pushRemoteDbAction("add", { guests: missingCustoms });
        }

        for (const [id, ov] of Object.entries(state.overrides || {})) {
          if (remote.deletedIds.has(id) || !ov || typeof ov !== "object") continue;
          const remoteOv = remote.overrides[id] || {};
          for (const [field, value] of Object.entries(ov)) {
            if (remoteOv[field] === undefined && value !== undefined) {
              remote.overrides[id] = { ...(remote.overrides[id] || {}), [field]: value };
              pushRemoteDbAction("update", { id, field, value });
            }
          }
        }

        for (const [id, entry] of Object.entries(state.sendLog || {})) {
          if (remote.deletedIds.has(id) || !entry || entry.status !== "sent") continue;
          if (!remote.sendLog[id] || remote.sendLog[id].status !== "sent") {
            remote.sendLog[id] = entry;
            pushRemoteDbAction("mark_sent", { id, entry });
          }
        }
      }

      state.deletedIds = remote.deletedIds;
      state.customGuests = remote.customGuests;
      state.overrides = remote.overrides;
      state.sendLog = remote.sendLog;
      state.dbSyncStatus = "synced";

      saveState();
      renderStatusPills();
      renderTable();
    } catch (_) {
      state.dbSyncStatus = "local_only";
      renderStatusPills();
    }
  }

  function getFilteredGuests() {
    const all = getAllGuests();
    const q = state.search.trim().toLowerCase();

    return all.filter((guest) => {
      if (state.filter === "ecuador" && guest.list !== "ecuador") return false;
      if (state.filter === "internacional" && guest.list !== "internacional") return false;
      if (state.filter === "pending_excel" && guest.excelSent) return false;
      if (state.filter === "unsent_here" && state.sendLog[guest.id]?.status === "sent") return false;
      if (state.filter === "with_phone" && !guest.phone) return false;

      if (q) {
        const hay = `${guest.id} ${guest.name} ${guest.phone} ${guest.rawPhone} ${guest.country} ${guest.note || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function updateToolbarCounts() {
    const all = getAllGuests();
    const totalSelected = Array.from(state.selectedIds).filter((id) => all.some((x) => x.id === id));
    const validSelected = totalSelected.filter((id) => {
      const g = all.find((x) => x.id === id);
      return g && g.phone;
    });
    const sentCount = Object.values(state.sendLog).filter((entry) => entry?.status === "sent").length;
    const withPhoneCount = all.filter((g) => Boolean(g.phone)).length;

    if (statsSummary) {
      statsSummary.textContent = `${all.length} invitados · ${withPhoneCount} con teléfono · ${sentCount} enviados desde aquí`;
    }

    if (deleteSelectedBtn) {
      deleteSelectedBtn.textContent = `Eliminar seleccionados (${totalSelected.length})`;
      deleteSelectedBtn.disabled = state.sending || totalSelected.length === 0;
    }

    if (sendSelectedBtn) {
      sendSelectedBtn.textContent = state.sending
        ? "Enviando…"
        : `Enviar seleccionados directo (${validSelected.length})`;
      sendSelectedBtn.disabled = state.sending || validSelected.length === 0;
    }

    if (stopSendingBtn) {
      stopSendingBtn.classList.toggle("hidden", !state.sending);
    }
  }

  function renderTable() {
    const visible = getFilteredGuests();
    updateToolbarCounts();

    if (!tableBody) return;
    tableBody.innerHTML = "";

    if (visible.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 7;
      td.className = "wa-empty-row";
      td.textContent = "No hay invitados que coincidan con este filtro.";
      tr.appendChild(td);
      tableBody.appendChild(tr);
      return;
    }

    const fragment = document.createDocumentFragment();

    visible.forEach((guest) => {
      const tr = document.createElement("tr");
      tr.dataset.guestId = guest.id;
      const log = state.sendLog[guest.id];
      if (log?.status === "sent") tr.classList.add("is-sent");
      if (log?.status === "error") tr.classList.add("is-error");
      if (log?.status === "sending") tr.classList.add("is-sending");

      // 1. Checkbox (enabled for all guests so anyone can be selected for deletion or sending)
      const tdCheck = document.createElement("td");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "wa-checkbox";
      cb.checked = state.selectedIds.has(guest.id);
      cb.disabled = state.sending;
      cb.addEventListener("change", () => {
        if (cb.checked) state.selectedIds.add(guest.id);
        else state.selectedIds.delete(guest.id);
        updateToolbarCounts();
      });
      tdCheck.appendChild(cb);

      // 2. Thumbnail
      const tdThumb = document.createElement("td");
      const thumbBtn = document.createElement("button");
      thumbBtn.type = "button";
      thumbBtn.className = "wa-thumb-btn";
      thumbBtn.title = "Ver tarjeta personalizada y mensaje";
      const thumbImg = document.createElement("img");
      thumbImg.loading = "lazy";
      thumbImg.alt = guest.name;
      thumbImg.src = !guest.isCustom && !guest.isModified && guest.imageFile
        ? `${guest.imageFile}?v=${CARD_IMAGE_VERSION}`
        : "assets/design/invitacion-robert.jpg";
      thumbBtn.appendChild(thumbImg);
      thumbBtn.addEventListener("click", () => openPreviewModal(guest));
      tdThumb.appendChild(thumbBtn);

      // 3. Name + tags
      const tdName = document.createElement("td");
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.className = "wa-inline-input wa-name-input";
      nameInput.value = guest.name;
      nameInput.addEventListener("change", () => {
        updateGuestField(guest, "name", nameInput.value.trim() || guest.name);
      });
      tdName.appendChild(nameInput);

      const metaRow = document.createElement("div");
      metaRow.className = "wa-row-tags";
      metaRow.innerHTML = `<span class="wa-tag">${guest.id.toUpperCase()}</span><span class="wa-tag">${guest.country}</span>`;
      if (guest.excelSent) {
        metaRow.innerHTML += `<span class="wa-tag is-excel">Excel: SI</span>`;
      }
      if (guest.confirmed !== null && guest.confirmed !== undefined) {
        metaRow.innerHTML += `<span class="wa-tag ${guest.confirmed === 0 ? "is-zero" : "is-conf"}">Confir: ${guest.confirmed}</span>`;
      }
      if (guest.note) {
        metaRow.innerHTML += `<span class="wa-tag">${guest.note}</span>`;
      }
      tdName.appendChild(metaRow);

      // 4. Passes
      const tdPasses = document.createElement("td");
      const passesInput = document.createElement("input");
      passesInput.type = "number";
      passesInput.min = "0";
      passesInput.max = "20";
      passesInput.className = "wa-inline-input wa-passes-input";
      passesInput.placeholder = "—";
      passesInput.value = guest.passes ?? "";
      passesInput.addEventListener("change", () => {
        const val = passesInput.value.trim();
        updateGuestField(guest, "passes", val === "" ? null : Number(val));
      });
      tdPasses.appendChild(passesInput);

      // 5. Phone
      const tdPhone = document.createElement("td");
      const phoneInput = document.createElement("input");
      phoneInput.type = "text";
      phoneInput.className = "wa-inline-input wa-phone-input";
      phoneInput.placeholder = "Sin número";
      phoneInput.value = guest.phone ? `+${guest.phone}` : "";
      phoneInput.addEventListener("change", () => {
        const norm = catalogApi.normalizePhone(phoneInput.value);
        updateGuestField(guest, "phone", norm);
        phoneInput.value = norm ? `+${norm}` : "";
        renderTable();
      });
      tdPhone.appendChild(phoneInput);

      // 6. Status
      const tdStatus = document.createElement("td");
      const statusBadge = document.createElement("span");
      statusBadge.className = "wa-status-badge";
      if (!guest.phone) {
        statusBadge.textContent = "Sin teléfono";
        statusBadge.classList.add("is-muted");
      } else if (log?.status === "sent") {
        statusBadge.textContent = "Enviado ✓";
        statusBadge.classList.add("is-ok");
      } else if (log?.status === "sending") {
        statusBadge.textContent = "Enviando…";
        statusBadge.classList.add("is-sending");
      } else if (log?.status === "error") {
        statusBadge.textContent = "Error";
        statusBadge.title = log.error || "";
        statusBadge.classList.add("is-err");
      } else {
        statusBadge.textContent = "Listo";
        statusBadge.classList.add("is-ready");
      }
      tdStatus.appendChild(statusBadge);
      if (log?.status === "error" && log.error) {
        const errNote = document.createElement("small");
        errNote.className = "wa-error-note";
        errNote.textContent = log.error;
        tdStatus.appendChild(errNote);
      }

      // 7. Actions
      const tdActions = document.createElement("td");
      tdActions.className = "wa-actions-cell";

      const sendOneBtn = document.createElement("button");
      sendOneBtn.type = "button";
      sendOneBtn.className = "wa-btn-send";
      sendOneBtn.textContent = log?.status === "sent" ? "Reenviar" : "Enviar";
      sendOneBtn.disabled = !guest.phone || state.sending;
      sendOneBtn.addEventListener("click", () => sendSingleGuest(guest));

      const previewLinkBtn = document.createElement("a");
      previewLinkBtn.className = "wa-btn-ghost";
      previewLinkBtn.href = buildGuestPageUrl(guest, { localPreview: true });
      previewLinkBtn.target = "_blank";
      previewLinkBtn.rel = "noreferrer";
      previewLinkBtn.textContent = "Sobre ↗";
      previewLinkBtn.title = "Abrir el sobre personalizado de este invitado";

      const jpgBtn = document.createElement("button");
      jpgBtn.type = "button";
      jpgBtn.className = "wa-btn-ghost";
      jpgBtn.textContent = "JPG";
      jpgBtn.title = "Descargar tarjeta JPG personalizada";
      jpgBtn.addEventListener("click", () => downloadGuestCard(guest));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "wa-btn-delete";
      deleteBtn.textContent = "Eliminar";
      deleteBtn.title = "Eliminar definitivamente de la lista";
      deleteBtn.disabled = state.sending;
      deleteBtn.addEventListener("click", () => deleteGuestPermanently(guest));

      tdActions.append(sendOneBtn, previewLinkBtn, jpgBtn, deleteBtn);

      tr.append(tdCheck, tdThumb, tdName, tdPasses, tdPhone, tdStatus, tdActions);
      fragment.appendChild(tr);
    });

    tableBody.appendChild(fragment);
  }

  function updateGuestField(guest, field, value) {
    if (guest.isCustom) {
      const target = state.customGuests.find((x) => x.id === guest.id);
      if (target) target[field] = value;
    } else {
      state.overrides[guest.id] = {
        ...(state.overrides[guest.id] || {}),
        [field]: value
      };
    }
    saveState();
    pushRemoteDbAction("update", { id: guest.id, field, value });
  }

  function deleteSelectedGuestsPermanently() {
    if (state.sending) return;
    const all = getAllGuests();
    const targets = all.filter((g) => state.selectedIds.has(g.id));
    if (targets.length === 0) return;

    const msg =
      targets.length === 1
        ? `¿Eliminar definitivamente a "${targets[0].name}" de la lista?`
        : `¿Eliminar definitivamente a las ${targets.length} personas seleccionadas de la lista?`;
    if (!confirm(msg)) return;

    const targetIdsList = targets.map((g) => g.id);
    const targetIds = new Set(targetIdsList);
    state.customGuests = state.customGuests.filter((x) => !targetIds.has(x.id));
    targets.forEach((g) => {
      if (!g.isCustom) state.deletedIds.add(g.id);
      state.selectedIds.delete(g.id);
      delete state.sendLog[g.id];
      delete state.overrides[g.id];
    });
    saveState();
    renderTable();
    pushRemoteDbAction("delete", { ids: targetIdsList });
  }

  function deleteGuestPermanently(guest) {
    if (!guest || state.sending) return;
    if (!confirm(`¿Eliminar definitivamente a "${guest.name}" de la lista?`)) return;

    if (guest.isCustom) {
      state.customGuests = state.customGuests.filter((x) => x.id !== guest.id);
    } else {
      state.deletedIds.add(guest.id);
    }
    state.selectedIds.delete(guest.id);
    delete state.sendLog[guest.id];
    delete state.overrides[guest.id];
    saveState();
    renderTable();
    pushRemoteDbAction("delete", { ids: [guest.id] });
  }

  function addSinglePerson({ name, rawPhone, passes, list }) {
    const cleanName = String(name || "").trim();
    if (!cleanName) return null;

    const normPhone = catalogApi.normalizePhone(rawPhone || "");
    const parsedPasses = passes !== "" && passes !== null && !Number.isNaN(Number(passes)) ? Number(passes) : null;
    const id = `custom-${Date.now().toString(36)}`;
    const guest = {
      id,
      list: list === "internacional" ? "internacional" : "ecuador",
      no: state.customGuests.length + 1,
      name: cleanName,
      passes: parsedPasses,
      country: list === "internacional" ? "INTERNACIONAL" : "ECUADOR",
      excelSent: false,
      confirmed: null,
      rawPhone: normPhone,
      phone: normPhone,
      customMessage: "",
      note: "Agregado",
      imageFile: "",
      imageFilename: `${id}-${catalogApi.slugify(cleanName)}.jpg`
    };

    state.customGuests.unshift(guest);
    saveState();
    renderTable();
    pushRemoteDbAction("add", { guests: [guest] });
    return guest;
  }

  async function downloadGuestCard(guest) {
    try {
      const dataUrl = await renderGuestCardDataUrl(guest);
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = guest.imageFilename || `${guest.id}-${catalogApi.slugify(guest.name)}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      alert(err?.message || "No se pudo descargar la imagen.");
    }
  }

  async function openPreviewModal(guest) {
    if (!modal) return;
    currentModalGuest = guest;
    modalTitle.textContent = guest.name;
    const pasesTxt = guest.passes ? `Pases: ${guest.passes}` : "Pases sin definir";
    const phoneTxt = guest.phone ? `+${guest.phone}` : "Sin teléfono";
    modalMeta.textContent = `${guest.id.toUpperCase()} · ${guest.country} · ${pasesTxt} · ${phoneTxt}`;
    modalCaption.textContent = buildGuestMessage(guest);
    modalLink.href = buildGuestPageUrl(guest, { localPreview: true });
    modalSendBtn.disabled = !guest.phone || state.sending;
    modalImg.src = "assets/design/invitacion-robert.jpg";
    modal.classList.remove("hidden");

    try {
      const dataUrl = await renderGuestCardDataUrl(guest);
      if (currentModalGuest?.id === guest.id) {
        modalImg.src = dataUrl;
      }
    } catch (_) {}
  }

  function closePreviewModal() {
    if (!modal) return;
    modal.classList.add("hidden");
    currentModalGuest = null;
  }

  async function sendOneViaExtension(guest) {
    if (!guest.phone) {
      return { ok: false, error: "Este invitado no tiene número de teléfono." };
    }

    state.sendLog[guest.id] = { status: "sending", at: Date.now() };
    renderTable();

    let imageDataUrl = "";
    if (state.includeImage) {
      try {
        imageDataUrl = await renderGuestCardDataUrl(guest);
      } catch (err) {
        const error = err?.message || "No se pudo preparar la tarjeta personalizada.";
        state.sendLog[guest.id] = { status: "error", error, at: Date.now() };
        saveState();
        renderTable();
        return { ok: false, error };
      }
    }

    const caption = buildGuestMessage(guest);
    const filename = guest.imageFilename || `${guest.id}-${catalogApi.slugify(guest.name)}.jpg`;

    const res = await callExtension(
      "ROBERT_WA_SEND_ONE",
      {
        guestId: guest.id,
        name: guest.name,
        phone: guest.phone,
        caption,
        includeImage: state.includeImage,
        imageDataUrl,
        filename
      },
      65000
    );

    if (res?.ok) {
      state.sendLog[guest.id] = { status: "sent", at: Date.now() };
    } else {
      state.sendLog[guest.id] = {
        status: "error",
        error: res?.error || "Error desconocido en WhatsApp Web.",
        at: Date.now()
      };
    }

    saveState();
    pushRemoteDbAction("mark_sent", { id: guest.id, entry: state.sendLog[guest.id] });
    renderTable();
    return res;
  }

  async function sendSingleGuest(guest) {
    if (state.sending) return;
    await refreshExtensionStatus();

    if (!state.extensionReady) {
      alert("La extensión se actualizó o no está conectada en esta pestaña. Recarga esta página (Cmd+R / F5) e inténtalo de nuevo.");
      return;
    }
    if (!state.whatsappOpen) {
      alert("WhatsApp Web no está abierto. Haz clic en 'Abrir WhatsApp Web', inicia sesión y vuelve a intentarlo.");
      return;
    }

    state.sending = true;
    state.stopRequested = false;
    updateToolbarCounts();
    if (progressBox) progressBox.classList.remove("hidden");
    if (progressText) progressText.textContent = `Enviando invitación a ${guest.name} (+${guest.phone})…`;
    if (progressBar) progressBar.style.width = "50%";

    const res = await sendOneViaExtension(guest);

    state.sending = false;
    if (progressBar) progressBar.style.width = "100%";
    if (progressText) {
      progressText.textContent = res?.ok
        ? `✓ Invitación enviada directamente a ${guest.name}.`
        : `⚠ ${guest.name}: ${res?.error || "Error al enviar"}`;
    }
    updateToolbarCounts();
  }

  async function sendSelectedBatch() {
    if (state.sending) return;
    await refreshExtensionStatus();

    if (!state.extensionReady) {
      alert("La extensión se actualizó o no está conectada en esta pestaña. Recarga esta página (Cmd+R / F5) e inténtalo de nuevo.");
      return;
    }
    if (!state.whatsappOpen) {
      alert("Abre primero WhatsApp Web (web.whatsapp.com) en una pestaña con sesión iniciada.");
      return;
    }

    const all = getAllGuests();
    const queue = all.filter((g) => state.selectedIds.has(g.id) && g.phone);
    if (queue.length === 0) return;

    state.sending = true;
    state.stopRequested = false;
    updateToolbarCounts();
    if (progressBox) progressBox.classList.remove("hidden");

    let sentOk = 0;
    let failed = 0;

    for (let i = 0; i < queue.length; i++) {
      if (state.stopRequested) break;
      const guest = queue[i];
      if (progressText) {
        progressText.textContent = `(${i + 1}/${queue.length}) Enviando a ${guest.name} (+${guest.phone})…`;
      }
      if (progressBar) {
        progressBar.style.width = `${Math.round((i / queue.length) * 100)}%`;
      }

      const res = await sendOneViaExtension(guest);
      if (res?.ok) {
        sentOk++;
        state.selectedIds.delete(guest.id);
      } else {
        failed++;
        if (res?.code === "WHATSAPP_NOT_OPEN" || res?.code === "NOT_LOGGED_IN" || res?.code === "NO_EXTENSION") {
          break;
        }
      }

      if (i < queue.length - 1 && !state.stopRequested) {
        const waitSec = Math.max(2, Number(state.delaySeconds) || 6);
        if (progressText) {
          progressText.textContent = `(${i + 1}/${queue.length}) Esperando ${waitSec}s antes del siguiente envío…`;
        }
        for (let s = 0; s < waitSec * 4; s++) {
          if (state.stopRequested) break;
          await new Promise((r) => setTimeout(r, 250));
        }
      }
    }

    state.sending = false;
    if (progressBar) progressBar.style.width = "100%";
    if (progressText) {
      progressText.textContent = state.stopRequested
        ? `Envío detenido. Enviados: ${sentOk} · Errores: ${failed}.`
        : `Lote finalizado. Enviados: ${sentOk} · Errores: ${failed}.`;
    }
    updateToolbarCounts();
    renderTable();
  }

  function importCustomLines(rawText) {
    const lines = String(rawText || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) return 0;

    let added = 0;
    const newlyAdded = [];
    lines.forEach((line, idx) => {
      // Support:
      // 1) "Nombre ; Teléfono ; Pases ; Mensaje opcional"
      // 2) "Nombre | Teléfono | Pases"
      // 3) "Teléfono : Mensaje" or "Nombre : Mensaje"
      let name = "";
      let phone = "";
      let passes = null;
      let customMessage = "";

      if (line.includes(";") || line.includes("|") || line.includes("\t")) {
        const sep = line.includes("\t") ? "\t" : line.includes(";") ? ";" : "|";
        const parts = line.split(sep).map((p) => p.trim());
        name = parts[0] || "";
        phone = catalogApi.normalizePhone(parts[1] || "");
        passes = parts[2] && !Number.isNaN(Number(parts[2])) ? Number(parts[2]) : null;
        customMessage = parts[3] || "";
      } else if (line.includes(":")) {
        const idx = line.indexOf(":");
        const left = line.slice(0, idx).trim();
        const right = line.slice(idx + 1).trim();
        const leftDigits = catalogApi.normalizePhone(left);
        if (leftDigits.length >= 9) {
          phone = leftDigits;
          name = left;
        } else {
          name = left;
        }
        customMessage = right;
      } else {
        name = line;
      }

      if (!name) return;
      const num = state.customGuests.length + 1;
      const id = `custom-${Date.now().toString(36)}-${idx}`;
      const newGuest = {
        id,
        list: "ecuador",
        no: state.customGuests.length + 1,
        name,
        passes,
        country: "PERSONALIZADO",
        excelSent: false,
        confirmed: null,
        rawPhone: phone,
        phone,
        customMessage,
        note: "Agregado",
        imageFile: "",
        imageFilename: `${id}-${catalogApi.slugify(name)}.jpg`
      };
      state.customGuests.unshift(newGuest);
      newlyAdded.push(newGuest);
      added++;
    });

    if (added > 0) {
      saveState();
      renderTable();
      pushRemoteDbAction("add", { guests: newlyAdded });
    }
    return added;
  }

  /* ============================================================
     EVENT BINDINGS
     ============================================================ */
  if (baseUrlInput) {
    baseUrlInput.value = state.baseUrl;
    baseUrlInput.addEventListener("change", () => {
      state.baseUrl = baseUrlInput.value.trim() || DEFAULT_PUBLIC_BASE_URL;
      saveState();
    });
  }

  if (templateInput) {
    templateInput.value = state.template;
    templateInput.addEventListener("input", () => {
      state.template = templateInput.value;
      saveState();
    });
  }

  if (includeImageCheckbox) {
    includeImageCheckbox.checked = state.includeImage;
    includeImageCheckbox.addEventListener("change", () => {
      state.includeImage = includeImageCheckbox.checked;
      saveState();
    });
  }

  if (delayInput) {
    delayInput.value = String(state.delaySeconds);
    delayInput.addEventListener("change", () => {
      state.delaySeconds = Math.max(2, Number(delayInput.value) || 6);
      delayInput.value = String(state.delaySeconds);
      saveState();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      state.search = searchInput.value;
      renderTable();
    });
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filter = btn.dataset.waFilter || "all";
      filterButtons.forEach((b) => b.classList.toggle("active", b === btn));
      renderTable();
    });
  });

  if (deleteSelectedBtn) {
    deleteSelectedBtn.addEventListener("click", deleteSelectedGuestsPermanently);
  }

  if (selectVisibleBtn) {
    selectVisibleBtn.addEventListener("click", () => {
      getFilteredGuests().forEach((g) => {
        state.selectedIds.add(g.id);
      });
      renderTable();
    });
  }

  if (clearSelectionBtn) {
    clearSelectionBtn.addEventListener("click", () => {
      state.selectedIds.clear();
      renderTable();
    });
  }

  if (sendSelectedBtn) {
    sendSelectedBtn.addEventListener("click", sendSelectedBatch);
  }

  if (stopSendingBtn) {
    stopSendingBtn.addEventListener("click", () => {
      state.stopRequested = true;
      callExtension("ROBERT_WA_STOP", null, 3000);
    });
  }

  if (resetLogBtn) {
    resetLogBtn.addEventListener("click", () => {
      if (!confirm("¿Limpiar los estados de envío (Enviado / Error) para todos?")) return;
      state.sendLog = {};
      saveState();
      renderTable();
      pushRemoteDbAction("reset_log");
    });
  }

  if (openWaBtn) {
    openWaBtn.addEventListener("click", async () => {
      if (state.extensionReady) {
        await callExtension("ROBERT_WA_OPEN_WHATSAPP", null, 5000);
        setTimeout(refreshExtensionStatus, 1000);
      } else {
        window.open("https://web.whatsapp.com/", "_blank", "noopener");
      }
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      refreshExtensionStatus();
      syncFromRemoteDb();
    });
  }

  if (toggleAddPersonBtn && addPersonPanel) {
    toggleAddPersonBtn.addEventListener("click", () => {
      const willOpen = addPersonPanel.classList.contains("hidden");
      addPersonPanel.classList.toggle("hidden");
      if (willOpen && addNameInput) {
        if (importPanel) importPanel.classList.add("hidden");
        addNameInput.focus();
      }
    });
  }

  if (addCancelBtn && addPersonPanel) {
    addCancelBtn.addEventListener("click", () => {
      addPersonPanel.reset();
      addPersonPanel.classList.add("hidden");
    });
  }

  if (addPersonPanel) {
    addPersonPanel.addEventListener("submit", (event) => {
      event.preventDefault();
      const created = addSinglePerson({
        name: addNameInput?.value || "",
        rawPhone: addPhoneInput?.value || "",
        passes: addPassesInput?.value ?? "",
        list: addListSelect?.value || "ecuador"
      });
      if (created) {
        addPersonPanel.reset();
        if (addPassesInput) addPassesInput.value = "2";
        addPersonPanel.classList.add("hidden");
      }
    });
  }

  if (toggleImportBtn && importPanel) {
    toggleImportBtn.addEventListener("click", () => {
      importPanel.classList.toggle("hidden");
      if (addPersonPanel && !importPanel.classList.contains("hidden")) {
        addPersonPanel.classList.add("hidden");
      }
    });
  }

  if (importApplyBtn && importTextarea) {
    importApplyBtn.addEventListener("click", () => {
      const added = importCustomLines(importTextarea.value);
      if (added > 0) {
        importTextarea.value = "";
        importPanel.classList.add("hidden");
      }
    });
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closePreviewModal);
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closePreviewModal();
    });
  }
  if (modalDownloadBtn) {
    modalDownloadBtn.addEventListener("click", () => {
      if (currentModalGuest) downloadGuestCard(currentModalGuest);
    });
  }
  if (modalSendBtn) {
    modalSendBtn.addEventListener("click", () => {
      if (!currentModalGuest) return;
      const g = currentModalGuest;
      closePreviewModal();
      sendSingleGuest(g);
    });
  }

  renderStatusPills();
  renderTable();
  refreshExtensionStatus();
  syncFromRemoteDb();
  setInterval(() => {
    if (!state.sending) {
      refreshExtensionStatus();
      syncFromRemoteDb({ silent: true });
    }
  }, 15000);
})();
