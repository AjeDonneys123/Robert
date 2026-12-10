const DEFAULT_INVITE_BASE = "https://ajedonneys123.github.io/Robert/";
const DEFAULT_TEST_MESSAGE =
  "🥂✨ ¡Hola! Prueba de invitación para los *65 años de Robert*.\nAbre tu sobre personalizado aquí 👇\n{link}";

const statusEl = document.getElementById("wa-status");
const openWaBtn = document.getElementById("btn-open-wa");
const openHomenajeBtn = document.getElementById("btn-open-homenaje");

const targetInput = document.getElementById("test-target");
const targetModeEl = document.getElementById("target-mode");
const cardNameInput = document.getElementById("test-card-name");
const passesInput = document.getElementById("test-passes");
const messageInput = document.getElementById("test-message");
const includeImageCheckbox = document.getElementById("test-include-image");
const sendTestBtn = document.getElementById("btn-send-test");
const testStatusEl = document.getElementById("test-status");

function looksLikePhone(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return false;
  if (/[a-zA-ZÀ-ÿ]/.test(trimmed)) return false;
  return trimmed.replace(/\D/g, "").length >= 8;
}

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10 && digits.startsWith("09")) return "593" + digits.slice(1);
  if (digits.length === 9 && digits.startsWith("9")) return "593" + digits;
  return digits;
}

function updateTargetMode() {
  const raw = targetInput.value.trim();
  if (!raw) {
    targetModeEl.textContent = "Número o nombre";
    return;
  }
  if (looksLikePhone(raw)) {
    targetModeEl.textContent = `Número (+${normalizePhone(raw)})`;
  } else {
    targetModeEl.textContent = "Búsqueda por nombre";
  }
}

function setTestStatus(msg, kind = "info") {
  testStatusEl.textContent = msg;
  testStatusEl.className = `test-status is-${kind}`;
}

function saveDraft() {
  chrome.storage.local.set({
    robertTestDraft: {
      target: targetInput.value,
      cardName: cardNameInput.value,
      passes: passesInput.value,
      message: messageInput.value,
      includeImage: includeImageCheckbox.checked
    }
  });
}

function loadDraft() {
  chrome.storage.local.get(["robertTestDraft"], (data) => {
    const draft = data?.robertTestDraft;
    if (draft) {
      targetInput.value = draft.target || "";
      cardNameInput.value = draft.cardName || "";
      passesInput.value = draft.passes !== undefined ? draft.passes : "2";
      messageInput.value = draft.message || DEFAULT_TEST_MESSAGE;
      includeImageCheckbox.checked = draft.includeImage !== false;
    } else {
      messageInput.value = DEFAULT_TEST_MESSAGE;
    }
    updateTargetMode();
  });
}

function wrapCanvasLines(name) {
  const clean = String(name || "").trim().replace(/\s+/g, " ");
  if (clean.length <= 24) {
    return { lines: [clean], fontSize: clean.length <= 18 ? 31 : 27 };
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
  const fontSize = maxLen <= 20 ? 27 : maxLen <= 25 ? 24 : 21;
  return { lines: [line1, line2], fontSize };
}

async function generatePersonalizedCard(name, passes) {
  const baseImg = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar la plantilla de tarjeta."));
    img.src = chrome.runtime.getURL("assets/invitacion-robert.jpg");
  });

  const W = 677;
  const H_HEAD = 216;
  const H_BASE = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H_HEAD + H_BASE;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#05070b";
  ctx.fillRect(0, 0, W, H_HEAD + H_BASE);
  ctx.drawImage(baseImg, 0, H_HEAD, W, H_BASE);

  const bgGrad = ctx.createLinearGradient(0, 0, 0, H_HEAD);
  bgGrad.addColorStop(0, "#05070c");
  bgGrad.addColorStop(0.55, "#0b0f18");
  bgGrad.addColorStop(1, "#05070b");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H_HEAD);

  ctx.fillStyle = "#05070b";
  ctx.beginPath();
  ctx.moveTo(0, H_HEAD - 1);
  ctx.lineTo(24, H_HEAD - 1);
  ctx.lineTo(0, H_HEAD + 24);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, H_HEAD - 1);
  ctx.lineTo(W - 24, H_HEAD - 1);
  ctx.lineTo(W, H_HEAD + 24);
  ctx.closePath();
  ctx.fill();

  const goldBorder = ctx.createLinearGradient(0, 0, W, H_HEAD);
  goldBorder.addColorStop(0, "#fff2c2");
  goldBorder.addColorStop(0.45, "#d8a744");
  goldBorder.addColorStop(0.75, "#fae49e");
  goldBorder.addColorStop(1, "#b9862a");

  ctx.strokeStyle = goldBorder;
  ctx.lineWidth = 2.2;
  ctx.strokeRect(8, 10, W - 16, H_HEAD - 16);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.7;
  ctx.strokeRect(16, 18, W - 32, H_HEAD - 32);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = goldBorder;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(8, 56);
  ctx.lineTo(56, 56);
  ctx.lineTo(56, 10);
  ctx.moveTo(W - 8, 56);
  ctx.lineTo(W - 56, 56);
  ctx.lineTo(W - 56, 10);
  ctx.stroke();

  const numPasses = passes !== "" && passes !== null && !Number.isNaN(Number(passes)) ? Number(passes) : 0;
  const hasPasses = numPasses > 0;
  const passesLabel = numPasses === 1 ? "Pase: 1" : `Pases: ${numPasses}`;
  const { lines, fontSize } = wrapCanvasLines(name);

  ctx.textAlign = "center";
  ctx.fillStyle = "#d9b263";
  ctx.font = "600 13.5px Georgia, serif";
  ctx.fillText("INVITACIÓN PERSONAL PARA", W / 2, hasPasses ? 48 : 58);

  const goldText = ctx.createLinearGradient(0, 65, 0, 145);
  goldText.addColorStop(0, "#fff7d6");
  goldText.addColorStop(0.5, "#f2cf7e");
  goldText.addColorStop(1, "#c99535");
  ctx.fillStyle = goldText;
  ctx.font = `700 ${fontSize}px Didot, Georgia, serif`;

  const lineHeight = Math.round(fontSize * 1.24);
  const startY = lines.length === 1 ? (hasPasses ? 102 : 124) : (hasPasses ? 90 : 108);
  lines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, startY + idx * lineHeight);
  });

  if (hasPasses) {
    const py = lines.length === 1 ? 156 : 168;
    ctx.fillStyle = "#f8e3a6";
    ctx.font = "italic 600 23px Georgia, serif";
    ctx.fillText(passesLabel, W / 2, py);

    ctx.fillStyle = "#e6be67";
    [248, 429].forEach((cx) => {
      ctx.beginPath();
      ctx.moveTo(cx, py - 12);
      ctx.lineTo(cx + 6, py - 7);
      ctx.lineTo(cx, py - 2);
      ctx.lineTo(cx - 6, py - 7);
      ctx.closePath();
      ctx.fill();
    });
  }

  ctx.strokeStyle = goldBorder;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(78, 194);
  ctx.lineTo(314, 194);
  ctx.moveTo(363, 194);
  ctx.lineTo(W - 78, 194);
  ctx.stroke();

  ctx.fillStyle = goldText;
  ctx.beginPath();
  ctx.moveTo(W / 2, 187);
  ctx.lineTo(W / 2 + 7.5, 194);
  ctx.lineTo(W / 2, 201);
  ctx.lineTo(W / 2 - 7.5, 194);
  ctx.closePath();
  ctx.fill();

  return canvas.toDataURL("image/jpeg", 0.88);
}

function refreshStatus() {
  chrome.runtime.sendMessage({ type: "ROBERT_WA_GET_STATUS" }, (res) => {
    if (chrome.runtime.lastError || !res?.ok) {
      statusEl.textContent = "Error";
      statusEl.className = "badge err";
      return;
    }
    if (!res.whatsappOpen) {
      statusEl.textContent = "No abierto";
      statusEl.className = "badge err";
    } else if (res.whatsappQrVisible) {
      statusEl.textContent = "Escanear QR";
      statusEl.className = "badge warn";
    } else if (res.whatsappLoggedIn) {
      statusEl.textContent = "Conectado ✓";
      statusEl.className = "badge ok";
    } else {
      statusEl.textContent = "Cargando…";
      statusEl.className = "badge warn";
    }
  });
}

sendTestBtn.addEventListener("click", async () => {
  const target = targetInput.value.trim();
  if (!target) {
    setTestStatus("Escribe un número o un nombre de contacto.", "err");
    targetInput.focus();
    return;
  }

  saveDraft();
  sendTestBtn.disabled = true;
  const isPhone = looksLikePhone(target);
  const displayName =
    cardNameInput.value.trim() || (!isPhone ? target.toUpperCase() : "INVITADO ESPECIAL");
  const passesRaw = passesInput.value.trim();
  const passesNum = passesRaw !== "" && !Number.isNaN(Number(passesRaw)) ? Number(passesRaw) : null;

  const inviteUrl = new URL(DEFAULT_INVITE_BASE);
  inviteUrl.searchParams.set("invitado", displayName);
  if (passesNum && passesNum > 0) {
    inviteUrl.searchParams.set("pases", String(passesNum));
  }

  const caption = (messageInput.value.trim() || DEFAULT_TEST_MESSAGE)
    .replace(/\{nombre\}/gi, displayName)
    .replace(/\{pases\}/gi, passesNum ? String(passesNum) : "")
    .replace(/\{link\}/gi, inviteUrl.toString());

  setTestStatus(
    isPhone ? `Abriendo +${normalizePhone(target)} y enviando…` : `Buscando "${target}" en WhatsApp y enviando…`,
    "info"
  );

  try {
    let imageDataUrl = "";
    if (includeImageCheckbox.checked) {
      imageDataUrl = await generatePersonalizedCard(displayName, passesNum);
    }

    chrome.runtime.sendMessage(
      {
        type: "ROBERT_WA_SEND_ONE",
        payload: {
          target,
          phone: isPhone ? target : "",
          contactName: !isPhone ? target : "",
          caption,
          includeImage: includeImageCheckbox.checked,
          imageDataUrl,
          filename: "invitacion-robert-prueba.jpg"
        }
      },
      (res) => {
        sendTestBtn.disabled = false;
        if (chrome.runtime.lastError) {
          setTestStatus(`Error: ${chrome.runtime.lastError.message}`, "err");
          return;
        }
        if (res?.ok) {
          setTestStatus("✓ Prueba enviada correctamente en WhatsApp Web.", "ok");
        } else {
          setTestStatus(`⚠ ${res?.error || "No se pudo enviar la prueba."}`, "err");
        }
      }
    );
  } catch (err) {
    sendTestBtn.disabled = false;
    setTestStatus(`⚠ ${err?.message || "Error generando la tarjeta."}`, "err");
  }
});

[targetInput, cardNameInput, passesInput, messageInput, includeImageCheckbox].forEach((el) => {
  el.addEventListener("input", () => {
    updateTargetMode();
    saveDraft();
  });
  el.addEventListener("change", saveDraft);
});

openWaBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "ROBERT_WA_OPEN_WHATSAPP" }, () => {
    setTimeout(refreshStatus, 800);
  });
});

openHomenajeBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "ROBERT_WA_OPEN_HOMENAJE" });
});

loadDraft();
refreshStatus();
