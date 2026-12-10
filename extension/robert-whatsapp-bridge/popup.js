const statusEl = document.getElementById("wa-status");
const openWaBtn = document.getElementById("btn-open-wa");
const openHomenajeBtn = document.getElementById("btn-open-homenaje");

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

openWaBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "ROBERT_WA_OPEN_WHATSAPP" }, () => {
    setTimeout(refreshStatus, 800);
  });
});

openHomenajeBtn.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "ROBERT_WA_OPEN_HOMENAJE" });
});

refreshStatus();
