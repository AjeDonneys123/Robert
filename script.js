const config = window.DON_ROBERT_CONFIG || {};
const form = document.querySelector("#tribute-form");
const status = document.querySelector("#form-status");
const typeInput = document.querySelector("#tribute-type");
const fileInput = document.querySelector("#photo-file");
const rsvpForm = document.querySelector("#rsvp-form");
const rsvpStatus = document.querySelector("#rsvp-status");
const rsvpAttendanceInput = document.querySelector("#rsvp-attendance");
const rsvpGuestsField = document.querySelector("#rsvp-guests-field");

function setText(id, value) {
  const element = document.querySelector(`#${id}`);
  if (element && value) element.textContent = value;
}

function escapeHtml(value = "") {
  const node = document.createElement("div");
  node.textContent = value;
  return node.innerHTML;
}

function safeUrl(value = "") {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
}

/* =========================================================
   INTRO ART DÉCO FAN (decofan)
   ========================================================= */
function initDecoFanIntro() {
  const overlay = document.querySelector("#decofan-intro");
  if (!overlay) return;
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    overlay.remove();
    return;
  }
  const dismiss = () => {
    overlay.classList.add("is-done");
    window.setTimeout(() => overlay.remove(), 800);
  };
  overlay.addEventListener("click", dismiss, { once: true });
  window.setTimeout(dismiss, 1450);
}

/* =========================================================
   BURBUJAS DE CHAMPAÑA (subtle ambient canvas)
   ========================================================= */
function initChampagneBubbles() {
  const canvas = document.querySelector("#champagne-bubbles");
  if (!canvas || !canvas.getContext) return;
  const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) return;

  const ctx = canvas.getContext("2d");
  let width = 0;
  let height = 0;
  const bubbles = [];

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const spawnBubble = (randomY = false) => ({
    x: Math.random() * width,
    y: randomY ? Math.random() * height : height + 10 + Math.random() * 60,
    r: 1.1 + Math.random() * 2.4,
    vy: 0.22 + Math.random() * 0.42,
    drift: (Math.random() - 0.5) * 0.22,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.12 + Math.random() * 0.24
  });

  resize();
  const count = Math.min(34, Math.max(16, Math.floor(width / 42)));
  for (let i = 0; i < count; i += 1) bubbles.push(spawnBubble(true));
  window.addEventListener("resize", resize);

  const tick = () => {
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < bubbles.length; i += 1) {
      const b = bubbles[i];
      b.y -= b.vy;
      b.phase += 0.014;
      b.x += Math.sin(b.phase) * 0.18 + b.drift;
      if (b.y < -12) {
        bubbles[i] = spawnBubble(false);
        continue;
      }
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245, 225, 168, ${b.alpha * 0.35})`;
      ctx.fill();
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = `rgba(216, 180, 103, ${b.alpha})`;
      ctx.stroke();
    }
    window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
}

/* =========================================================
   CONTENIDO DINÁMICO + BARAJA DE 13 CARTAS
   ========================================================= */
function renderContent() {
  const event = config.event || {};
  setText("event-date", event.date);
  setText("event-time", event.time);
  setText("event-place", event.place);
  setText("dress-code", event.dressCode);
  setText("tribute-text", config.tributeText);

  if (event.mapUrl) {
    const map = document.querySelector("#map-link");
    if (map) {
      map.href = event.mapUrl;
      map.classList.remove("hidden");
    }
  }

  if (config.playlist?.length) {
    const playlistNode = document.querySelector("#playlist");
    if (playlistNode) {
      playlistNode.innerHTML = config.playlist.map((track, index) => `
        <article class="track">
          <span class="track-number">${String(index + 1).padStart(2, "0")}</span>
          <div><strong>${escapeHtml(track.title)}</strong><span>${escapeHtml(track.artist || "")}</span></div>
          ${track.url ? `<a href="${safeUrl(track.url)}" target="_blank" rel="noreferrer">Escuchar</a>` : ""}
        </article>`).join("");
    }
  }

  const deck = document.querySelector("#memory-deck");
  if (deck && config.memories?.length) {
    deck.innerHTML = config.memories.map((memory, index) => `
      <article class="memory-card ${["♥", "♦"].includes(memory.suit) ? "red-suit" : ""}" tabindex="0" data-index="${index}">
        <span class="card-corner card-corner-top">${escapeHtml(memory.card)}<small>${memory.suit}</small></span>
        <img src="${safeUrl(new URL(memory.photo, window.location.href).href)}" alt="${escapeHtml(memory.stage)}" loading="lazy" />
        <div class="memory-caption">
          <span>${escapeHtml(memory.stage)}</span>
          <strong>${escapeHtml(memory.song)}</strong>
          <small>${escapeHtml(memory.artist)}</small>
          <a href="${safeUrl(memory.musicUrl)}" target="_blank" rel="noreferrer" aria-label="Escuchar ${escapeHtml(memory.song)} de ${escapeHtml(memory.artist)}">Escuchar un momento</a>
        </div>
        <span class="card-corner card-corner-bottom">${escapeHtml(memory.card)}<small>${memory.suit}</small></span>
      </article>`).join("");

    deck.querySelectorAll(".memory-card").forEach((card) => {
      const reveal = () => {
        deck.querySelectorAll(".memory-card.active").forEach((item) => item !== card && item.classList.remove("active"));
        card.classList.toggle("active");
      };
      card.addEventListener("click", (event) => {
        if (!event.target.closest("a")) reveal();
      });
      card.addEventListener("keydown", (event) => {
        if (["Enter", " "].includes(event.key)) {
          event.preventDefault();
          reveal();
        }
      });
    });
  }
}

/* =========================================================
   RSVP (Asistiré con gusto / No podré asistir -> Google Sheet)
   ========================================================= */
if (rsvpForm) {
  document.querySelectorAll(".rsvp-choice").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = btn.dataset.attendance || "willAttend";
      rsvpAttendanceInput.value = val;
      document.querySelectorAll(".rsvp-choice").forEach((item) => {
        const isActive = item === btn;
        item.classList.toggle("active", isActive);
        item.setAttribute("aria-pressed", String(isActive));
      });
      if (rsvpGuestsField) {
        rsvpGuestsField.classList.toggle("hidden", val !== "willAttend");
      }
    });
  });

  rsvpForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    rsvpStatus.className = "form-status";

    if (!config.appsScriptUrl) {
      rsvpStatus.textContent = "La confirmación se habilitará cuando Google Drive esté conectado.";
      rsvpStatus.classList.add("error");
      return;
    }

    const submitBtn = rsvpForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = "Confirmando…";
    rsvpStatus.textContent = "Registrando tu respuesta…";

    try {
      const data = new FormData(rsvpForm);
      const attending = data.get("attendance") === "willAttend";
      const guests = String(data.get("guests") || "1");
      const note = String(data.get("note") || "").trim();
      const summary = attending
        ? `[RSVP: Asistiré con gusto · ${guests} persona${guests === "1" ? "" : "s"}]`
        : "[RSVP: No podré asistir]";
      const payload = {
        type: "mensaje",
        name: String(data.get("name") || "").trim(),
        message: note ? `${summary} ${note}` : summary,
        musicUrl: "",
        fileName: "",
        mimeType: "",
        fileData: ""
      };

      const response = await fetch(config.appsScriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!result.ok) throw new Error(result.error || "No se pudo registrar tu confirmación");

      rsvpForm.reset();
      rsvpAttendanceInput.value = "willAttend";
      rsvpStatus.textContent = attending
        ? "¡Gracias! Tu lugar en la gran noche de Robert quedó confirmado."
        : "Gracias por avisarnos. Tu cariño acompañará a Robert esa noche.";
      rsvpStatus.classList.add("success");
    } catch (error) {
      rsvpStatus.textContent = "No pudimos registrar tu respuesta. Inténtalo nuevamente en unos minutos.";
      rsvpStatus.classList.add("error");
      console.error(error);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Confirmar respuesta";
    }
  });
}

/* =========================================================
   ÁLBUM HOMENAJE (Fotos / Canciones / Mensajes -> Google Drive)
   ========================================================= */
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const selected = tab.dataset.type;
    typeInput.value = selected;
    document.querySelectorAll(".tab").forEach((item) => {
      const active = item === tab;
      item.classList.toggle("active", active);
      item.setAttribute("aria-selected", String(active));
    });
    document.querySelectorAll(".conditional-field").forEach((field) => {
      field.classList.toggle("hidden", field.dataset.for !== selected);
    });
    fileInput.required = selected === "foto";
    document.querySelector('[name="musicUrl"]').required = selected === "musica";
    document.querySelector("#message-label").textContent = selected === "mensaje" ? "Tu mensaje para Robert" : "Cuéntanos sobre este recuerdo";
  });
});

fileInput.addEventListener("change", () => {
  const label = document.querySelector(".upload-box strong");
  if (fileInput.files[0]) label.textContent = fileInput.files[0].name;
});

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  status.className = "form-status";

  if (!config.appsScriptUrl) {
    status.textContent = "El álbum se habilitará cuando la familia conecte Google Drive.";
    status.classList.add("error");
    return;
  }

  const file = fileInput.files[0];
  if (file && file.size > 8 * 1024 * 1024) {
    status.textContent = "La fotografía debe pesar menos de 8 MB.";
    status.classList.add("error");
    return;
  }

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Guardando…";
  status.textContent = "Enviando tu recuerdo de forma segura…";

  try {
    const data = new FormData(form);
    const payload = {
      type: data.get("type"),
      name: data.get("name"),
      message: data.get("message"),
      musicUrl: data.get("musicUrl") || "",
      fileName: file?.name || "",
      mimeType: file?.type || "",
      fileData: file ? await fileToBase64(file) : ""
    };

    const response = await fetch(config.appsScriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (!result.ok) throw new Error(result.error || "No se pudo guardar el recuerdo");

    form.reset();
    document.querySelector(".upload-box strong").textContent = "Elige una foto con Robert";
    status.textContent = "Gracias. Tu recuerdo ya forma parte del homenaje a Robert.";
    status.classList.add("success");
  } catch (error) {
    status.textContent = "No pudimos guardar el recuerdo. Inténtalo nuevamente en unos minutos.";
    status.classList.add("error");
    console.error(error);
  } finally {
    button.disabled = false;
    button.textContent = "Guardar recuerdo";
  }
});

initDecoFanIntro();
initChampagneBubbles();
renderContent();
fileInput.required = true;
