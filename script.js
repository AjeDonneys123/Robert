const config = window.DON_ROBERT_CONFIG || {};

const tributeForm = document.querySelector("#tribute-form");
const formStatus = document.querySelector("#form-status");
const typeInput = document.querySelector("#tribute-type");
const photoInput = document.querySelector("#photo-file");

const rsvpForm = document.querySelector("#rsvp-form");
const rsvpStatus = document.querySelector("#rsvp-status");
const rsvpAttendanceInput = document.querySelector("#rsvp-attendance");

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
   HORIZONTAL ENVELOPE INTRO + BACKGROUND MUSIC (VIVIR MI VIDA)
   ============================================================ */
function setupEnvelopeAndMusic() {
  const overlay = document.querySelector("#envelope-overlay");
  const trigger = document.querySelector("#envelope-trigger");
  const backgroundMusic = document.querySelector("#background-music");
  const musicFab = document.querySelector("#music-fab");

  let fadeTimer = 0;

  const updateMusicFabUI = (playing) => {
    if (!musicFab) return;
    musicFab.classList.toggle("is-playing", playing);
    musicFab.setAttribute("aria-pressed", String(playing));
    const label = musicFab.querySelector(".music-fab-label");
    if (label) {
      label.textContent = playing ? "Vivir mi vida" : "Reproducir música";
    }
  };

  const stopBackgroundMusic = () => {
    if (!backgroundMusic) return;
    clearInterval(fadeTimer);
    backgroundMusic.pause();
    updateMusicFabUI(false);
  };

  const startBackgroundMusic = () => {
    if (!backgroundMusic) return;
    clearInterval(fadeTimer);
    backgroundMusic.volume = 0.08;
    backgroundMusic
      .play()
      .then(() => {
        if (musicFab) musicFab.classList.remove("hidden");
        updateMusicFabUI(true);
        let vol = 0.08;
        fadeTimer = window.setInterval(() => {
          vol = Math.min(0.55, vol + 0.04);
          backgroundMusic.volume = vol;
          if (vol >= 0.55) clearInterval(fadeTimer);
        }, 80);
      })
      .catch(() => {
        if (musicFab) musicFab.classList.remove("hidden");
        updateMusicFabUI(false);
      });
  };

  if (musicFab && backgroundMusic) {
    musicFab.addEventListener("click", () => {
      if (backgroundMusic.paused) {
        startBackgroundMusic();
      } else {
        stopBackgroundMusic();
      }
    });
  }

  document.addEventListener(
    "play",
    (event) => {
      if (event.target !== backgroundMusic) stopBackgroundMusic();
    },
    true
  );

  window.addEventListener("blur", () => {
    setTimeout(() => {
      if (document.activeElement instanceof HTMLIFrameElement) stopBackgroundMusic();
    }, 0);
  });

  window.stopBackgroundMusic = stopBackgroundMusic;

  const skipEnvelope = new URLSearchParams(window.location.search).get("abierto") === "1";

  if (!overlay || !trigger || skipEnvelope) {
    if (overlay) overlay.classList.add("hidden");
    document.body.classList.remove("envelope-locked");
    document.body.classList.add("letter-revealed");
    if (musicFab && backgroundMusic) {
      musicFab.classList.remove("hidden");
      updateMusicFabUI(false);
    }
    return;
  }

  let opened = false;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const openEnvelope = () => {
    if (opened) return;
    opened = true;
    trigger.disabled = true;

    // Launch Vivir mi vida immediately inside the user click gesture
    startBackgroundMusic();

    window.scrollTo({ top: 0, behavior: "instant" });

    if (reducedMotion) {
      overlay.classList.add("hidden");
      document.body.classList.remove("envelope-locked");
      document.body.classList.add("letter-revealed");
      return;
    }

    // Stage 1: Dissolve wax seal and swing open the 3D top flap
    overlay.classList.add("is-opening");

    // Stage 2: Letter glides upward out of the horizontal envelope
    window.setTimeout(() => {
      overlay.classList.add("is-rising");
    }, 420);

    // Stage 3: Envelope fades out while the full-screen letter expands into place
    window.setTimeout(() => {
      overlay.classList.add("is-expanding");
      document.body.classList.add("letter-revealed");
    }, 1020);

    // Stage 4: Unlock page scrolling so the user can scroll from the full-screen letter
    window.setTimeout(() => {
      overlay.classList.add("hidden");
      document.body.classList.remove("envelope-locked");
    }, 1620);
  };

  trigger.addEventListener("click", openEnvelope);
}

function initCountdown() {
  const container = document.querySelector("#event-countdown");
  const daysEl = document.querySelector("#cd-days");
  const hoursEl = document.querySelector("#cd-hours");
  const minutesEl = document.querySelector("#cd-minutes");
  const secondsEl = document.querySelector("#cd-seconds");
  if (!container || !daysEl || !hoursEl || !minutesEl || !secondsEl) return;

  const isoTarget = (config.event && config.event.isoDate) || "2027-01-08T18:00:00-05:00";
  const targetMs = Date.parse(isoTarget);
  if (Number.isNaN(targetMs)) return;

  const pad = (n) => String(Math.max(0, n)).padStart(2, "0");

  const update = () => {
    const diff = targetMs - Date.now();
    if (diff <= 0) {
      container.innerHTML =
        '<p class="countdown-live-banner">¡Hoy celebramos los 65 años de Robert!</p>';
      clearInterval(timerId);
      return;
    }

    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    daysEl.textContent = String(days);
    hoursEl.textContent = pad(hours);
    minutesEl.textContent = pad(minutes);
    secondsEl.textContent = pad(seconds);
  };

  update();
  const timerId = window.setInterval(update, 1000);
}

/* ============================================================
   DYNAMIC CONTENT (EVENT, 13-CARD DECK, YOUTUBE PLAYLIST)
   ============================================================ */
function renderContent() {
  const event = config.event || {};
  setText("#event-time", event.time || "18H00");
  setText("#dress-code", event.dressCode || "Gala");
  setText("#event-date", event.date || "8 de enero de 2027");
  setText("#event-details-title", (event.date || "8 de enero de 2027").toUpperCase());

  const venueEl = document.querySelector("#event-place");
  if (venueEl && event.place) {
    venueEl.textContent = event.place;
  }

  const mapLink = document.querySelector("#map-link");
  if (mapLink && event.mapUrl) {
    mapLink.href = event.mapUrl;
  }

  renderMemoryDeck();
}

function renderMemoryDeck() {
  const deck = document.querySelector("#memory-deck");
  if (!deck || !Array.isArray(config.memories)) return;

  deck.innerHTML = "";

  config.memories.forEach((memory) => {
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

    body.append(stage);
    card.append(topBar, photoWrap, body);
    deck.append(card);
  });
}

/* ============================================================
   RSVP FORM (SINGLE CONFIRMATION LOCK — PREVENTS DUPLICATES)
   ============================================================ */
const RSVP_STORAGE_KEY = "don_robert_rsvp_confirmed_v1";

function normalizeRsvpKey(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function readSavedRsvps() {
  try {
    const raw = localStorage.getItem(RSVP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveConfirmedRsvp(key, record) {
  try {
    const map = readSavedRsvps();
    map[key] = record;
    if (record?.name) {
      map[`name:${normalizeRsvpKey(record.name)}`] = record;
    }
    localStorage.setItem(RSVP_STORAGE_KEY, JSON.stringify(map));
  } catch (_) {}
}

function getCurrentRsvpKey() {
  const guest = resolveCurrentGuest();
  if (guest?.id) return `id:${guest.id.toLowerCase()}`;
  if (guest?.name) return `name:${normalizeRsvpKey(guest.name)}`;
  return "device:default";
}

function findExistingLocalRsvp() {
  const map = readSavedRsvps();
  const key = getCurrentRsvpKey();
  if (map[key]) return map[key];
  const guest = resolveCurrentGuest();
  if (guest?.name) {
    const byName = map[`name:${normalizeRsvpKey(guest.name)}`];
    if (byName) return byName;
  }
  return null;
}

function lockRsvpAsConfirmed(record) {
  if (!rsvpForm) return;
  const confirmedCard = document.querySelector("#rsvp-confirmed-card");
  const titleEl = document.querySelector("#rsvp-confirmed-title");
  const subtitleEl = document.querySelector("#rsvp-confirmed-subtitle");
  const metaEl = document.querySelector("#rsvp-confirmed-meta");
  const submitButton = rsvpForm.querySelector('button[type="submit"]');

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.classList.add("hidden");
  }
  rsvpForm.classList.add("hidden");

  if (confirmedCard) {
    const isAttending = !record || record.attendance !== "willNotAttend";
    if (titleEl) {
      titleEl.textContent = isAttending
        ? "¡Gracias por confirmar, hasta pronto!"
        : "¡Gracias por avisarnos!";
    }
    if (subtitleEl) {
      subtitleEl.textContent = isAttending
        ? "Tu confirmación ya quedó registrada. Te esperamos en la gran noche de Robert."
        : "Tu respuesta ya quedó registrada. Brindaremos recordándote con mucho cariño.";
    }
    if (metaEl) {
      const parts = [];
      if (record?.name) parts.push(record.name);
      const passesLabel = isAttending ? formatPassesLabel(record?.passes) : "";
      if (passesLabel) parts.push(passesLabel);
      if (parts.length > 0) {
        metaEl.textContent = parts.join(" · ");
        metaEl.classList.remove("hidden");
      }
    }
    confirmedCard.classList.remove("hidden");
  }
}

async function syncServerConfirmedRsvp() {
  if (!rsvpForm || !config.appsScriptUrl) return;
  const guest = resolveCurrentGuest();
  if (!guest) return;

  try {
    const res = await fetch(config.appsScriptUrl, { method: "GET", cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    const list = Array.isArray(data?.confirmedGuests) ? data.confirmedGuests : [];
    if (list.length === 0) return;

    const targetId = (guest.id || "").toLowerCase();
    const targetName = normalizeRsvpKey(guest.name);
    const match = list.find((item) => {
      const itemId = String(item?.guestId || "").toLowerCase();
      const itemName = normalizeRsvpKey(item?.name || item);
      return (targetId && itemId && itemId === targetId) || (targetName && itemName && itemName === targetName);
    });

    if (match) {
      const record = {
        name: guest.name,
        attendance: match.attendance === "willNotAttend" ? "willNotAttend" : "willAttend",
        passes: guest.passes,
        confirmedAt: Date.now()
      };
      saveConfirmedRsvp(getCurrentRsvpKey(), record);
      lockRsvpAsConfirmed(record);
    }
  } catch (_) {
    // Ignore if older Apps Script deployment doesn't expose confirmedGuests yet
  }
}

function setupRsvp() {
  if (!rsvpForm) return;

  // 1) If already confirmed on this device/link, immediately lock and hide the button
  const existing = findExistingLocalRsvp();
  if (existing) {
    lockRsvpAsConfirmed(existing);
    return;
  }

  // 2) Background check against Google Sheet (prevents cross-device duplicate confirmations)
  syncServerConfirmedRsvp();

  let isSubmitting = false;

  document.querySelectorAll(".rsvp-choice").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isSubmitting) return;
      const choice = btn.dataset.attendance || "willAttend";
      if (rsvpAttendanceInput) rsvpAttendanceInput.value = choice;

      document.querySelectorAll(".rsvp-choice").forEach((item) => {
        const active = item === btn;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });

      setRsvpStatus("");
    });
  });

  rsvpForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (isSubmitting || findExistingLocalRsvp()) {
      lockRsvpAsConfirmed(findExistingLocalRsvp());
      return;
    }

    setRsvpStatus("");

    const data = new FormData(rsvpForm);
    const name = String(data.get("name") || "").trim();
    const attendance = String(data.get("attendance") || "willAttend");
    const note = String(data.get("note") || "").trim();

    if (!name) {
      setRsvpStatus("Por favor escribe tu nombre y apellido.", "error");
      return;
    }

    // Also block if this exact typed name was already confirmed on this device
    const existingByName = readSavedRsvps()[`name:${normalizeRsvpKey(name)}`];
    if (existingByName) {
      lockRsvpAsConfirmed(existingByName);
      return;
    }

    if (!config.appsScriptUrl) {
      setRsvpStatus("El envío todavía no está conectado.", "error");
      return;
    }

    isSubmitting = true;
    const submitButton = rsvpForm.querySelector('button[type="submit"]');
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = "Confirmando…";
    }

    const currentGuest = resolveCurrentGuest();
    const resolvedPasses =
      attendance === "willAttend"
        ? String(currentGuest?.passes && Number(currentGuest.passes) > 0 ? Number(currentGuest.passes) : 1)
        : "0";

    try {
      const payload = {
        type: "rsvp",
        guestId: currentGuest?.id || "",
        name,
        attendance,
        guests: resolvedPasses,
        note,
      };

      await fetch(config.appsScriptUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });

      const record = {
        guestId: currentGuest?.id || "",
        name,
        attendance,
        passes: attendance === "willAttend" ? Number(resolvedPasses) : 0,
        confirmedAt: Date.now()
      };
      saveConfirmedRsvp(getCurrentRsvpKey(), record);
      lockRsvpAsConfirmed(record);
    } catch (error) {
      isSubmitting = false;
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = "Confirmar respuesta";
      }
      setRsvpStatus("No pudimos registrar tu confirmación. Inténtalo de nuevo.", "error");
    }
  });
}

function setRsvpStatus(message, state = "") {
  if (!rsvpStatus) return;
  rsvpStatus.textContent = message;
  rsvpStatus.className = `form-status ${state}`.trim();
}

/* ============================================================
   TRIBUTE WALL (MURO DE HOMENAJES EN VIVO)
   ============================================================ */
const LOCAL_TRIBUTES_KEY = "don_robert_tributes_v1";
let allTributes = [];
let activeWallFilter = "all";

function readLocalTributes() {
  try {
    const raw = localStorage.getItem(LOCAL_TRIBUTES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalTribute(tribute) {
  try {
    const existing = readLocalTributes();
    // Avoid exceeding localStorage quota with huge base64 strings
    const storable = { ...tribute };
    if (storable.photoUrl && storable.photoUrl.startsWith("data:") && storable.photoUrl.length > 260000) {
      storable.photoUrl = "";
    }
    const next = [storable, ...existing].slice(0, 25);
    localStorage.setItem(LOCAL_TRIBUTES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function tributeFingerprint(item) {
  return [
    String(item.type || "").toLowerCase(),
    String(item.name || "").trim().toLowerCase(),
    String(item.message || "").trim().toLowerCase(),
    String(item.musicUrl || "").trim().toLowerCase(),
  ].join("|");
}

function mergeTributes(serverList, localList) {
  const merged = [];
  const seen = new Set();

  for (const item of [...serverList, ...localList]) {
    if (!item || !item.name) continue;
    const itemName = String(item.name || "").trim();
    const msg = String(item.message || "");
    if (msg.startsWith("[RSVP:") || itemName === "__WA_SYNC__" || msg.startsWith("[WA_SYNC]")) continue;
    const key = tributeFingerprint(item);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  merged.sort((a, b) => {
    const ta = a.date ? Date.parse(a.date) || 0 : 0;
    const tb = b.date ? Date.parse(b.date) || 0 : 0;
    return tb - ta;
  });

  return merged;
}

function formatTributeDate(isoDate) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("es-EC", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return "";
  }
}

function createGuestMusicEmbed(url, title) {
  const text = String(url || "").trim();
  if (!text) return null;

  const ytMatch = text.match(/(?:v=|\/embed\/|youtu\.be\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) {
    const wrap = document.createElement("div");
    wrap.className = "tribute-music-embed";
    wrap.append(createYouTubeIframe(ytMatch[1], title || "Canción dedicada a Robert", false));
    return wrap;
  }

  const sunoMatch = text.match(/suno\.com\/(?:song|embed)\/([a-f0-9-]{36})/i);
  if (sunoMatch) {
    const wrap = document.createElement("div");
    wrap.className = "tribute-music-embed is-suno";
    const iframe = document.createElement("iframe");
    iframe.src = `https://suno.com/embed/${sunoMatch[1]}`;
    iframe.title = title || "Canción en Suno";
    iframe.loading = "lazy";
    iframe.allow = "autoplay; encrypted-media; fullscreen";
    iframe.allowFullscreen = true;
    wrap.append(iframe);
    return wrap;
  }

  const spMatch = text.match(/open\.spotify\.com\/(track|album|playlist)\/([a-zA-Z0-9]+)/);
  if (spMatch) {
    const wrap = document.createElement("div");
    wrap.className = "tribute-music-embed is-spotify";
    const iframe = document.createElement("iframe");
    iframe.src = `https://open.spotify.com/embed/${spMatch[1]}/${spMatch[2]}?theme=0`;
    iframe.title = title || "Canción en Spotify";
    iframe.loading = "lazy";
    iframe.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
    wrap.append(iframe);
    return wrap;
  }

  return null;
}

function renderTributeWall() {
  const wall = document.querySelector("#tribute-wall");
  const countBadge = document.querySelector("#tribute-count");
  if (!wall) return;

  const total = allTributes.length;
  if (countBadge) {
    countBadge.textContent =
      total === 0
        ? "Aún sin homenajes"
        : total === 1
          ? "1 homenaje publicado"
          : `${total} homenajes publicados`;
  }

  const visible =
    activeWallFilter === "all"
      ? allTributes
      : allTributes.filter((item) => item.type === activeWallFilter);

  wall.innerHTML = "";

  if (visible.length === 0) {
    const empty = document.createElement("p");
    empty.className = "wall-empty";
    empty.textContent =
      total === 0
        ? "Sé el primero en dejar un mensaje, una foto o una canción para Robert justo aquí debajo ↓"
        : "Todavía no hay homenajes en esta categoría. ¡Anímate a agregar el primero debajo ↓!";
    wall.append(empty);
    return;
  }

  const typeMeta = {
    foto: { label: "♠ Foto", red: false },
    musica: { label: "♥ Canción", red: true },
    mensaje: { label: "♦ Mensaje", red: true },
  };

  visible.forEach((item) => {
    const card = document.createElement("article");
    card.className = `tribute-card type-${item.type || "mensaje"}${item.isNew ? " is-new" : ""}`;

    const head = document.createElement("div");
    head.className = "tribute-card-head";

    const authorBlock = document.createElement("div");
    authorBlock.className = "tribute-author-block";

    const author = document.createElement("h4");
    author.className = "tribute-author";
    author.textContent = item.name;
    authorBlock.append(author);

    const formattedDate = formatTributeDate(item.date);
    if (formattedDate) {
      const dateEl = document.createElement("span");
      dateEl.className = "tribute-date";
      dateEl.textContent = formattedDate;
      authorBlock.append(dateEl);
    }

    const meta = typeMeta[item.type] || typeMeta.mensaje;
    const pill = document.createElement("span");
    pill.className = `tribute-type-pill${meta.red ? " is-red" : ""}`;
    pill.textContent = meta.label;

    head.append(authorBlock, pill);
    card.append(head);

    if (item.photoUrl) {
      const photoFrame = document.createElement("div");
      photoFrame.className = "tribute-photo-frame";
      const img = document.createElement("img");
      img.src = item.photoUrl;
      img.alt = `Recuerdo compartido por ${item.name}`;
      img.loading = "lazy";
      photoFrame.append(img);
      card.append(photoFrame);
    }

    if (item.musicUrl) {
      const embed = createGuestMusicEmbed(item.musicUrl, `Canción de ${item.name} para Robert`);
      if (embed) card.append(embed);
    }

    if (item.message) {
      const quote = document.createElement("p");
      quote.className = "tribute-quote";
      quote.textContent = item.message;
      card.append(quote);
    }

    wall.append(card);
  });
}

async function loadTributes() {
  if (!document.querySelector("#tribute-wall")) return;

  const localTributes = readLocalTributes();
  if (localTributes.length > 0) {
    allTributes = mergeTributes([], localTributes);
    renderTributeWall();
  }

  if (!config.appsScriptUrl) {
    renderTributeWall();
    return;
  }

  try {
    const res = await fetch(config.appsScriptUrl, { method: "GET", cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const serverTributes = Array.isArray(data.tributes) ? data.tributes : [];
      allTributes = mergeTributes(serverTributes, readLocalTributes());
      renderTributeWall();
      return;
    }
  } catch {
    // Keep local fallback if network or script version doesn't return list yet
  }

  renderTributeWall();
}

function setupWallFilters() {
  document.querySelectorAll(".wall-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeWallFilter = btn.dataset.filter || "all";
      document.querySelectorAll(".wall-filter").forEach((item) => {
        item.classList.toggle("active", item === btn);
      });
      renderTributeWall();
    });
  });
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

const messageSentOverlay = document.querySelector("#message-sent-overlay");
const messageSentCloseBtn = document.querySelector("#message-sent-close-btn");
const messageSentCloseX = document.querySelector("#message-sent-close-x");

function openMessageSentModal() {
  if (!messageSentOverlay) return;
  messageSentOverlay.classList.remove("hidden");
  if (messageSentCloseBtn) messageSentCloseBtn.focus();
}

function closeMessageSentModal() {
  if (!messageSentOverlay) return;
  messageSentOverlay.classList.add("hidden");
}

if (messageSentOverlay) {
  if (messageSentCloseBtn) messageSentCloseBtn.addEventListener("click", closeMessageSentModal);
  if (messageSentCloseX) messageSentCloseX.addEventListener("click", closeMessageSentModal);
  messageSentOverlay.addEventListener("click", (e) => {
    if (e.target === messageSentOverlay) closeMessageSentModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !messageSentOverlay.classList.contains("hidden")) {
      closeMessageSentModal();
    }
  });
}

if (tributeForm) {
  tributeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("");

    const data = new FormData(tributeForm);
    const type = String(data.get("type") || "mensaje");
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
    const originalButtonLabel = submitButton.dataset.defaultLabel || submitButton.textContent.trim();
    const hasTributeWall = Boolean(document.querySelector("#tribute-wall"));
    submitButton.disabled = true;
    submitButton.textContent = hasTributeWall ? "Publicando…" : "Enviando…";

    try {
      const fileData = file ? await readFileAsBase64(file) : "";
      const payload = {
        type,
        name,
        message,
        musicUrl,
        fileName: file ? file.name : "",
        mimeType: file ? file.type : "",
        fileData,
      };

      await fetch(config.appsScriptUrl, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });

      const localPreviewUrl = file && fileData ? `data:${file.type};base64,${fileData}` : "";
      const newTribute = {
        id: `local-${Date.now()}`,
        date: new Date().toISOString(),
        type,
        name,
        message,
        musicUrl,
        photoUrl: localPreviewUrl,
        isNew: true,
      };

      saveLocalTribute(newTribute);

      tributeForm.reset();
      typeInput.value = type;
      const currentGuest = resolveCurrentGuest();
      const tributeNameInput = tributeForm.querySelector('input[name="name"]');
      if (tributeNameInput && currentGuest?.name) {
        tributeNameInput.value = currentGuest.name;
      }

      const uploadTitle = document.querySelector(".upload-box strong");
      if (uploadTitle) uploadTitle.textContent = "Seleccionar imagen desde tu teléfono";

      if (hasTributeWall) {
        allTributes = mergeTributes([newTribute], allTributes);
        activeWallFilter = "all";
        document.querySelectorAll(".wall-filter").forEach((item) => {
          item.classList.toggle("active", item.dataset.filter === "all");
        });
        renderTributeWall();
        setStatus("¡Publicado! Tu homenaje ya aparece en el muro de arriba.", "success");

        const wallSection = document.querySelector("#homenaje");
        if (wallSection) {
          wallSection.scrollIntoView({ behavior: "smooth", block: "start" });
        }

        setTimeout(() => {
          loadTributes();
        }, 1800);
      } else {
        setStatus("");
        openMessageSentModal();
      }
    } catch (error) {
      setStatus("No pudimos enviar el recuerdo. Inténtalo de nuevo en unos segundos.", "error");
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = originalButtonLabel;
    }
  });
}

function setupCopyButtons() {
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const value = btn.dataset.copy || "";
      const original = btn.dataset.copyLabel || btn.textContent.trim();
      if (!value) return;

      try {
        await navigator.clipboard.writeText(value);
      } catch {
        const temp = document.createElement("textarea");
        temp.value = value;
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.append(temp);
        temp.select();
        document.execCommand("copy");
        temp.remove();
      }

      btn.classList.add("is-copied");
      btn.textContent = "¡Copiado! ✓";
      window.setTimeout(() => {
        btn.classList.remove("is-copied");
        btn.textContent = original;
      }, 2200);
    });
  });
}

/* ============================================================
   GUEST PERSONALIZATION (?g=ec-01 or ?invitado=...&pases=2)
   ============================================================ */
function resolveCurrentGuest() {
  const params = new URLSearchParams(window.location.search);
  const guestId = (params.get("g") || params.get("id") || "").trim().toLowerCase();
  const customName = (params.get("invitado") || params.get("para") || params.get("nombre") || "").trim();
  const customPassesRaw = (params.get("pases") || params.get("pase") || "").trim();
  const customPasses = customPassesRaw !== "" && !Number.isNaN(Number(customPassesRaw)) ? Number(customPassesRaw) : null;

  const catalog = window.DON_ROBERT_GUESTS_DATA?.guests || [];
  const matched = guestId ? catalog.find((item) => item.id.toLowerCase() === guestId) : null;

  if (!matched && !customName) return null;

  const name = customName || matched.name;
  const passes = customPasses !== null ? customPasses : matched ? matched.passes : null;
  const imageFile = matched && !customName && customPasses === null ? matched.imageFile : "";

  return {
    id: matched ? matched.id : "",
    name,
    passes,
    imageFile
  };
}

function formatPassesLabel(passes) {
  if (passes === null || passes === undefined || passes === "") return "";
  const num = Number(passes);
  if (!Number.isFinite(num) || num <= 0) return "";
  return num === 1 ? "Pase: 1" : `Pases: ${num}`;
}

function setupGuestPersonalization() {
  const guest = resolveCurrentGuest();
  if (!guest || !guest.name) return;

  const passesLabel = formatPassesLabel(guest.passes);
  document.title = `Robert · 65 Años · ${guest.name}`;

  const recipientBox = document.querySelector("#envelope-recipient");
  const recipientName = document.querySelector("#envelope-recipient-name");
  const recipientPasses = document.querySelector("#envelope-recipient-passes");
  if (recipientBox && recipientName) {
    recipientName.textContent = guest.name;
    recipientBox.classList.remove("hidden");
    if (recipientPasses && passesLabel) {
      recipientPasses.textContent = `♦ ${passesLabel} ♦`;
      recipientPasses.classList.remove("hidden");
    }
  }

  const pocketKicker = document.querySelector("#envelope-pocket-kicker");
  const pocketName = document.querySelector("#envelope-pocket-name");
  const pocketPasses = document.querySelector("#envelope-pocket-passes");
  if (pocketKicker) pocketKicker.textContent = "Para";
  if (pocketName) {
    pocketName.textContent = guest.name;
    pocketName.classList.add("is-guest-name");
  }
  if (pocketPasses && passesLabel) {
    pocketPasses.textContent = passesLabel;
    pocketPasses.classList.remove("hidden");
  }

  const envelopeTrigger = document.querySelector("#envelope-trigger");
  if (envelopeTrigger) {
    envelopeTrigger.setAttribute("aria-label", `Toca el sobre para abrir la invitación de ${guest.name}`);
  }

  if (guest.imageFile) {
    const swapImage = (selector) => {
      const img = document.querySelector(selector);
      if (!img) return;
      const fallback = img.getAttribute("src") || "assets/design/invitacion-robert.jpg";
      img.addEventListener(
        "error",
        () => {
          if (img.getAttribute("src") !== fallback) {
            img.src = fallback;
          }
        },
        { once: true }
      );
      img.src = `${guest.imageFile}?v=20261210c`;
    };
    swapImage("#envelope-letter-img");
    swapImage("#fullscreen-letter-img");
  }

  const welcomeBanner = document.querySelector("#guest-welcome-banner");
  const welcomeName = document.querySelector("#guest-welcome-name");
  const welcomePasses = document.querySelector("#guest-welcome-passes");
  if (welcomeBanner && welcomeName) {
    welcomeName.textContent = guest.name;
    welcomeBanner.classList.remove("hidden");
    if (welcomePasses && passesLabel) {
      welcomePasses.textContent = passesLabel;
      welcomePasses.classList.remove("hidden");
    }
  }

  const rsvpNameInput = rsvpForm?.querySelector('input[name="name"]');
  if (rsvpNameInput && !rsvpNameInput.value) {
    rsvpNameInput.value = guest.name;
  }

  const tributeNameInput = tributeForm?.querySelector('input[name="name"]');
  if (tributeNameInput && !tributeNameInput.value) {
    tributeNameInput.value = guest.name;
  }
}

initChampagneBubbles();
setupGuestPersonalization();
setupEnvelopeAndMusic();
renderContent();
initCountdown();
setupRsvp();
setupCopyButtons();
setupTabs();
setupWallFilters();
loadTributes();
