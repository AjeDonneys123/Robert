const config = window.DON_ROBERT_CONFIG || {};

const tributeForm = document.querySelector("#tribute-form");
const formStatus = document.querySelector("#form-status");
const typeInput = document.querySelector("#tribute-type");
const photoInput = document.querySelector("#photo-file");

const rsvpForm = document.querySelector("#rsvp-form");
const rsvpStatus = document.querySelector("#rsvp-status");
const rsvpAttendanceInput = document.querySelector("#rsvp-attendance");
const rsvpGuestsField = document.querySelector("#rsvp-guests-field");

const setText = (selector, value) => {
  const el = document.querySelector(selector);
  if (el && value) el.textContent = value;
};

/* ============================================================
   CHAMPAIGN BUBBLES (SUBTLE AMBIENT BACKGROUND)
   ============================================================ */
function initChampagneBubbles() {
  const canvas = document.querySelector("#champagne-bubbles");
  if (!canvas) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let bubbles = [];

  const createBubble = (randomY = false) => ({
    x: Math.random() * width,
    y: randomY ? Math.random() * height : height + Math.random() * 60,
    radius: 0.9 + Math.random() * 2.1,
    speedY: 0.22 + Math.random() * 0.45,
    swayAmp: 0.2 + Math.random() * 0.45,
    swaySpeed: 0.006 + Math.random() * 0.01,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.12 + Math.random() * 0.26,
  });

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.max(16, Math.min(34, Math.floor(width / 46)));
    bubbles = Array.from({ length: targetCount }, () => createBubble(true));
  };

  let rafId = 0;
  const tick = () => {
    ctx.clearRect(0, 0, width, height);

    for (const b of bubbles) {
      b.y -= b.speedY;
      b.phase += b.swaySpeed;
      const x = b.x + Math.sin(b.phase) * b.swayAmp * 14;

      if (b.y < -12) {
        Object.assign(b, createBubble(false));
        continue;
      }

      const fadeEdge = Math.min(1, b.y / 140, (height - b.y) / 90);
      const a = Math.max(0, b.alpha * fadeEdge);

      ctx.beginPath();
      ctx.arc(x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(248, 228, 166, ${a * 0.48})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(248, 228, 166, ${a})`;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }

    rafId = requestAnimationFrame(tick);
  };

  resize();
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
    } else {
      rafId = requestAnimationFrame(tick);
    }
  });
  rafId = requestAnimationFrame(tick);
}

/* ============================================================
   YOUTUBE EMBED HELPERS (NO EXTERNAL LINKS — PURE IFRAMES)
   ============================================================ */
function extractYouTubeId(item) {
  if (item.youtubeId && /^[a-zA-Z0-9_-]{11}$/.test(item.youtubeId)) {
    return item.youtubeId;
  }
  const url = String(item.musicUrl || item.url || "");
  const match = url.match(/(?:v=|\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : "";
}

function createYouTubeIframe(videoId, title, autoplay = false) {
  const iframe = document.createElement("iframe");
  const params = new URLSearchParams({
    rel: "0",
    modestbranding: "1",
    ...(autoplay ? { autoplay: "1" } : {}),
  });
  iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
  iframe.title = title;
  iframe.loading = autoplay ? "eager" : "lazy";
  iframe.allow =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.allowFullscreen = true;
  return iframe;
}

/* ============================================================
   DYNAMIC CONTENT (EVENT, 13-CARD DECK, YOUTUBE PLAYLIST)
   ============================================================ */
function renderContent() {
  const event = config.event || {};
  setText("#event-time", event.time || "20H00");
  setText("#dress-code", event.dressCode || "Formal");

  const dateEl = document.querySelector("#event-date");
  if (dateEl) {
    if (event.date && event.date !== "Fecha por confirmar") {
      dateEl.textContent = event.date;
    } else {
      dateEl.textContent = "";
    }
  }

  const venueEl = document.querySelector("#event-place");
  if (venueEl && event.place) {
    if (event.place.toLowerCase().includes("oro verde")) {
      venueEl.innerHTML = "Hotel<br />Oro Verde<br />Portoviejo";
    } else {
      venueEl.textContent = event.place;
    }
  }

  const mapLink = document.querySelector("#map-link");
  if (mapLink && event.mapUrl) {
    mapLink.href = event.mapUrl;
  }

  renderPlaylist();
  renderMemoryDeck();
}

function renderPlaylist() {
  const playlist = document.querySelector("#playlist");
  if (!playlist) return;

  const tracks = Array.isArray(config.playlist) ? config.playlist : [];
  playlist.innerHTML = "";

  tracks.forEach((track) => {
    const videoId = extractYouTubeId(track);
    if (!videoId) return;

    const isRed = track.suit === "♥" || track.suit === "♦";
    const card = document.createElement("article");
    card.className = "track-card";

    const header = document.createElement("div");
    header.className = "track-header";

    const suitBadge = document.createElement("div");
    suitBadge.className = `track-suit${isRed ? " is-red" : ""}`;
    suitBadge.setAttribute("aria-hidden", "true");
    suitBadge.textContent = track.suit || "♠";

    const meta = document.createElement("div");
    meta.className = "track-meta";
    const title = document.createElement("h3");
    title.textContent = track.title || "Canción";
    const artist = document.createElement("p");
    artist.textContent = track.artist || "";
    meta.append(title, artist);

    header.append(suitBadge, meta);

    const frameWrap = document.createElement("div");
    frameWrap.className = "video-frame";
    frameWrap.append(
      createYouTubeIframe(videoId, `${track.title || "Canción"} — ${track.artist || "YouTube"}`, false)
    );

    card.append(header, frameWrap);
    playlist.append(card);
  });
}

function renderMemoryDeck() {
  const deck = document.querySelector("#memory-deck");
  if (!deck || !Array.isArray(config.memories)) return;

  deck.innerHTML = "";
  let activeCardEl = null;

  const closeActivePlayer = () => {
    if (!activeCardEl) return;
    activeCardEl.classList.remove("is-playing");
    const slot = activeCardEl.querySelector(".card-player-slot");
    const btn = activeCardEl.querySelector(".card-play-btn");
    if (slot) {
      slot.innerHTML = "";
      slot.classList.add("hidden");
    }
    if (btn) btn.textContent = "▶ Escuchar en YouTube";
    activeCardEl = null;
  };

  config.memories.forEach((memory) => {
    const videoId = extractYouTubeId(memory);
    const isRed = memory.suit === "♥" || memory.suit === "♦";

    const card = document.createElement("article");
    card.className = "memory-card";

    const topBar = document.createElement("div");
    topBar.className = "card-top-bar";
    topBar.setAttribute("aria-hidden", "true");
    topBar.innerHTML = `
      <span class="card-corner${isRed ? " is-red" : ""}">${memory.card}<span>${memory.suit}</span></span>
      <span class="card-top-rule"></span>
      <span class="card-corner${isRed ? " is-red" : ""}"><span>${memory.suit}</span>${memory.card}</span>
    `;

    const photoWrap = document.createElement("div");
    photoWrap.className = "memory-photo-wrap";
    const img = document.createElement("img");
    img.className = "memory-photo";
    img.src = memory.photo;
    img.alt = `${memory.stage} · Robert`;
    img.loading = "lazy";
    photoWrap.append(img);

    const body = document.createElement("div");
    body.className = "memory-body";

    const stage = document.createElement("h3");
    stage.className = "memory-stage";
    stage.textContent = memory.stage;

    const songMeta = document.createElement("p");
    songMeta.className = "memory-song-meta";
    songMeta.innerHTML = `<strong>${memory.song}</strong> · ${memory.artist}`;

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "card-play-btn";
    playBtn.textContent = "▶ Escuchar en YouTube";

    const playerSlot = document.createElement("div");
    playerSlot.className = "card-player-slot hidden";

    playBtn.addEventListener("click", () => {
      if (!videoId) return;
      const wasActive = activeCardEl === card;
      closeActivePlayer();
      if (wasActive) return;

      card.classList.add("is-playing");
      playerSlot.classList.remove("hidden");
      playerSlot.append(
        createYouTubeIframe(videoId, `${memory.song} — ${memory.artist}`, true)
      );
      playBtn.textContent = "■ Cerrar reproductor";
      activeCardEl = card;
    });

    body.append(stage, songMeta, playBtn, playerSlot);
    card.append(topBar, photoWrap, body);
    deck.append(card);
  });
}

/* ============================================================
   RSVP FORM (WILL ATTEND / WILL NOT ATTEND)
   ============================================================ */
function setupRsvp() {
  if (!rsvpForm) return;

  document.querySelectorAll(".rsvp-choice").forEach((btn) => {
    btn.addEventListener("click", () => {
      const choice = btn.dataset.attendance || "willAttend";
      if (rsvpAttendanceInput) rsvpAttendanceInput.value = choice;

      document.querySelectorAll(".rsvp-choice").forEach((item) => {
        const active = item === btn;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });

      if (rsvpGuestsField) {
        rsvpGuestsField.classList.toggle("hidden", choice !== "willAttend");
      }
      setRsvpStatus("");
    });
  });

  rsvpForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setRsvpStatus("");

    const data = new FormData(rsvpForm);
    const name = String(data.get("name") || "").trim();
    const attendance = String(data.get("attendance") || "willAttend");
    const guests = String(data.get("guests") || "1");
    const note = String(data.get("note") || "").trim();

    if (!name) {
      setRsvpStatus("Por favor escribe tu nombre y apellido.", "error");
      return;
    }

    if (!config.appsScriptUrl) {
      setRsvpStatus("El envío todavía no está conectado.", "error");
      return;
    }

    const attendanceLabel =
      attendance === "willAttend"
        ? `Asistiré con gusto (${guests} ${guests === "1" ? "persona" : "personas"})`
        : "No podré asistir";

    const submitButton = rsvpForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "Confirmando…";

    try {
      const payload = {
        type: "mensaje",
        name,
        message: note ? `[RSVP: ${attendanceLabel}] ${note}` : `[RSVP: ${attendanceLabel}]`,
        musicUrl: "",
        fileName: "",
        mimeType: "",
        fileData: "",
      };

      await fetch(config.appsScriptUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });

      rsvpForm.reset();
      if (rsvpAttendanceInput) rsvpAttendanceInput.value = "willAttend";
      document.querySelectorAll(".rsvp-choice").forEach((item) => {
        const isYes = item.dataset.attendance === "willAttend";
        item.classList.toggle("active", isYes);
        item.setAttribute("aria-pressed", String(isYes));
      });
      if (rsvpGuestsField) rsvpGuestsField.classList.remove("hidden");

      setRsvpStatus(
        attendance === "willAttend"
          ? "¡Confirmación recibida! Te esperamos en la gran noche de Robert."
          : "Gracias por avisarnos. Tu saludo ha quedado guardado para Robert.",
        "success"
      );
    } catch (error) {
      setRsvpStatus("No pudimos registrar tu confirmación. Inténtalo de nuevo.", "error");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Confirmar respuesta";
    }
  });
}

function setRsvpStatus(message, state = "") {
  if (!rsvpStatus) return;
  rsvpStatus.textContent = message;
  rsvpStatus.className = `form-status ${state}`.trim();
}

/* ============================================================
   TRIBUTE FORM (PHOTO / SONG / MESSAGE -> GOOGLE DRIVE)
   ============================================================ */
function setupTabs() {
  const labels = {
    foto: "Historia o dedicatoria de la foto",
    musica: "¿Por qué elegiste esta canción?",
    mensaje: "Tu mensaje para Robert",
  };

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const selected = tab.dataset.type;
      typeInput.value = selected;

      document.querySelectorAll(".tab").forEach((button) => {
        const active = button === tab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
      });

      document.querySelectorAll(".conditional-field").forEach((field) => {
        field.classList.toggle("hidden", field.dataset.for !== selected);
      });

      setText("#message-label", labels[selected]);
      setStatus("");
    });
  });

  if (photoInput) {
    photoInput.addEventListener("change", () => {
      const file = photoInput.files[0];
      const title = document.querySelector(".upload-box strong");
      if (title) {
        title.textContent = file ? file.name : "Seleccionar imagen desde tu teléfono";
      }
    });
  }
}

function setStatus(message, state = "") {
  if (!formStatus) return;
  formStatus.textContent = message;
  formStatus.className = `form-status ${state}`.trim();
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.split(",")[1] || "");
    };
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });
}

if (tributeForm) {
  tributeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("");

    const data = new FormData(tributeForm);
    const type = String(data.get("type") || "foto");
    const name = String(data.get("name") || "").trim();
    const message = String(data.get("message") || "").trim();
    const musicUrl = String(data.get("musicUrl") || "").trim();
    const file = photoInput ? photoInput.files[0] : null;

    if (!name) {
      setStatus("Por favor escribe tu nombre.", "error");
      return;
    }

    if (type === "foto" && !file) {
      setStatus("Selecciona una foto antes de enviar.", "error");
      return;
    }

    if (type === "foto" && file.size > 8 * 1024 * 1024) {
      setStatus("La foto supera los 8 MB. Elige una versión más ligera.", "error");
      return;
    }

    if (type === "musica" && !musicUrl) {
      setStatus("Agrega el enlace de YouTube o Spotify.", "error");
      return;
    }

    if (type === "mensaje" && !message) {
      setStatus("Escribe unas palabras para Robert.", "error");
      return;
    }

    if (!config.appsScriptUrl) {
      setStatus("Falta configurar el destino de Google Drive.", "error");
      return;
    }

    const submitButton = tributeForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "Enviando…";

    try {
      const payload = {
        type,
        name,
        message,
        musicUrl,
        fileName: file ? file.name : "",
        mimeType: file ? file.type : "",
        fileData: file ? await readFileAsBase64(file) : "",
      };

      await fetch(config.appsScriptUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });

      tributeForm.reset();
      const uploadTitle = document.querySelector(".upload-box strong");
      if (uploadTitle) uploadTitle.textContent = "Seleccionar imagen desde tu teléfono";
      setStatus("¡Gracias! Tu recuerdo ya quedó guardado para Robert.", "success");
    } catch (error) {
      setStatus("No pudimos enviar el recuerdo. Inténtalo de nuevo en unos segundos.", "error");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Enviar al álbum de Robert";
    }
  });
}

initChampagneBubbles();
renderContent();
setupRsvp();
setupTabs();
