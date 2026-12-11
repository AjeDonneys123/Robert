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

async function generatePersonalizedCard(name, passes) {
  const baseImg = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar la plantilla de tarjeta."));
    img.src = chrome.runtime.getURL("assets/invitacion-robert.jpg");
  });

  const W = 900;
  const H = 1125;
  const cx = W / 2;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#05070c";
  ctx.fillRect(0, 0, W, H);

  const artW = 770;
  const artH = Math.round((536 / 633) * artW);
  const artL = Math.round((W - artW) / 2);
  const artT = H - artH - 22;
  ctx.drawImage(baseImg, 22, 444, 633, 536, artL, artT, artW, artH);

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

  const { salutation, inviteLine } = getGreetingForGuest(name);
  const numPasses = passes !== "" && passes !== null && !Number.isNaN(Number(passes)) ? Number(passes) : 0;
  const hasPasses = numPasses > 0;
  const passesLabel = numPasses === 1 ? "Pase: 1" : `Pases: ${numPasses}`;
  const { lines, fontSize } = wrapCanvasLines(name);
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
  ctx.font = "italic 500 40px Georgia, serif";
  ctx.fillText(salutation, cx, salutationY);

  const goldText = ctx.createLinearGradient(0, nameStartY - 40, 0, nameStartY + lineHeight);
  goldText.addColorStop(0, "#fff9df");
  goldText.addColorStop(0.48, "#f4d282");
  goldText.addColorStop(1, "#c69132");
  ctx.fillStyle = goldText;
  ctx.font = `700 ${fontSize}px Didot, Georgia, serif`;
  lines.forEach((line, idx) => {
    ctx.fillText(line, cx, nameStartY + idx * lineHeight);
  });

  if (hasPasses) {
    ctx.fillStyle = "#fae5aa";
    ctx.font = "italic 600 30px Georgia, serif";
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
  ctx.font = "600 21px Georgia, serif";
  ctx.fillText("LA FAMILIA CHÁVEZ CEDEÑO", cx, familyY);

  ctx.fillStyle = "#f4e0ab";
  ctx.font = "italic 500 23px Georgia, serif";
  ctx.fillText(inviteLine, cx, inviteY);

  ctx.fillStyle = goldText;
  ctx.font = "700 60px Didot, Georgia, serif";
  ctx.fillText("ROBERT", cx, robertY);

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
