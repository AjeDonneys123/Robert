import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

let sharp;
try {
  sharp = require("sharp");
} catch {
  sharp = require("/Users/jean/Desktop/code/CONDAMINEWEB/node_modules/sharp");
}

const { guests } = require(path.join(ROOT, "invitados-data.js"));

const BASE_IMAGE = path.join(ROOT, "assets", "design", "invitacion-robert.jpg");
const OUT_DIR = path.join(ROOT, "assets", "invitaciones");

// Exact 4:5 ratio so WhatsApp displays 100% of the card with ZERO top/bottom cropping
const CARD_WIDTH = 900;
const CARD_HEIGHT = 1125;

// Cropped bottom artwork from invitacion-robert.jpg (677x1024): skyline + 65 AÑOS + glasses + chips
const ART_CROP = { left: 22, top: 444, width: 633, height: 536 };
const ART_WIDTH = 770;
const ART_HEIGHT = Math.round((ART_CROP.height / ART_CROP.width) * ART_WIDTH); // ~652
const ART_LEFT = Math.round((CARD_WIDTH - ART_WIDTH) / 2); // 65
const ART_TOP = CARD_HEIGHT - ART_HEIGHT - 22; // ~451

function escapeXml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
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

function wrapGuestName(name) {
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

function buildOverlaySvg(guest) {
  const { salutation, inviteLine } = getGreetingForGuest(guest.name);
  const { lines, fontSize } = wrapGuestName(guest.name);
  const hasPasses = guest.passes !== null && guest.passes !== undefined && Number(guest.passes) > 0;
  const passesLabel = hasPasses ? (Number(guest.passes) === 1 ? "Pase: 1" : `Pases: ${Number(guest.passes)}`) : "";

  const cx = CARD_WIDTH / 2;
  const lineHeight = Math.round(fontSize * 1.2);

  // Vertical rhythm centered prominently in the upper-middle focal area (100% safe from WhatsApp crop)
  const salutationY = lines.length === 1 ? (hasPasses ? 142 : 162) : (hasPasses ? 120 : 144);
  const nameStartY = lines.length === 1 ? (hasPasses ? 204 : 226) : (hasPasses ? 174 : 200);
  const passesY = lines.length === 1 ? 256 : nameStartY + lineHeight + 44;
  const ruleY = hasPasses ? passesY + 30 : (lines.length === 1 ? 276 : nameStartY + lineHeight + 34);
  const familyY = ruleY + 38;
  const inviteY = familyY + 32;
  const robertY = Math.min(454, inviteY + 58);

  const nameSvg = lines
    .map(
      (line, idx) => `
    <text
      x="${cx}"
      y="${nameStartY + idx * lineHeight}"
      text-anchor="middle"
      font-family="Didot, Bodoni 72, Georgia, Times New Roman, serif"
      font-size="${fontSize}"
      font-weight="700"
      letter-spacing="1.6"
      fill="url(#goldText)"
    >${escapeXml(line)}</text>`
    )
    .join("");

  const passesSvg = hasPasses
    ? `
    <polygon points="${cx - 108},${passesY - 9} ${cx - 100},${passesY - 16} ${cx - 92},${passesY - 9} ${cx - 100},${passesY - 2}" fill="#e6be67" />
    <text
      x="${cx}"
      y="${passesY}"
      text-anchor="middle"
      font-family="Georgia, Baskerville, Times New Roman, serif"
      font-size="30"
      font-style="italic"
      font-weight="600"
      letter-spacing="2.4"
      fill="#fae5aa"
    >${escapeXml(passesLabel)}</text>
    <polygon points="${cx + 92},${passesY - 9} ${cx + 100},${passesY - 16} ${cx + 108},${passesY - 9} ${cx + 100},${passesY - 2}" fill="#e6be67" />`
    : "";

  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">
  <defs>
    <!-- Soft vignette masks blending the bottom artwork seamlessly into obsidian black -->
    <linearGradient id="topFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#05070c" stop-opacity="1" />
      <stop offset="60%" stop-color="#05070c" stop-opacity="0.88" />
      <stop offset="100%" stop-color="#05070c" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="leftFade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#05070c" stop-opacity="1" />
      <stop offset="100%" stop-color="#05070c" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="rightFade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#05070c" stop-opacity="0" />
      <stop offset="100%" stop-color="#05070c" stop-opacity="1" />
    </linearGradient>
    <radialGradient id="nameGlow" cx="50%" cy="22%" r="44%">
      <stop offset="0%" stop-color="#e5b856" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#05070c" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="goldBorder" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${CARD_WIDTH}" y2="${CARD_HEIGHT}">
      <stop offset="0%" stop-color="#fff2c2" />
      <stop offset="35%" stop-color="#d8a744" />
      <stop offset="70%" stop-color="#fae49e" />
      <stop offset="100%" stop-color="#b9862a" />
    </linearGradient>
    <linearGradient id="goldText" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff9df" />
      <stop offset="48%" stop-color="#f4d282" />
      <stop offset="100%" stop-color="#c69132" />
    </linearGradient>
    <linearGradient id="crestGold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff4ca" />
      <stop offset="55%" stop-color="#deb052" />
      <stop offset="100%" stop-color="#9e7122" />
    </linearGradient>
  </defs>

  <!-- Seamless obsidian top area + gentle feather blend into the bottom artwork (keeps 65 100% bright gold) -->
  <rect x="0" y="0" width="${CARD_WIDTH}" height="${ART_TOP + 2}" fill="#05070c" />
  <rect x="0" y="${ART_TOP - 2}" width="${CARD_WIDTH}" height="34" fill="url(#topFade)" />
  <rect x="0" y="${ART_TOP}" width="${ART_LEFT + 105}" height="${ART_HEIGHT + 30}" fill="url(#leftFade)" />
  <rect x="${ART_LEFT + ART_WIDTH - 105}" y="${ART_TOP}" width="${CARD_WIDTH - (ART_LEFT + ART_WIDTH - 105)}" height="${ART_HEIGHT + 30}" fill="url(#rightFade)" />
  <rect x="0" y="0" width="${CARD_WIDTH}" height="480" fill="url(#nameGlow)" />

  <!-- Unified Art Deco Double Gold Frame -->
  <rect x="18" y="18" width="${CARD_WIDTH - 36}" height="${CARD_HEIGHT - 36}" fill="none" stroke="url(#goldBorder)" stroke-width="2.6" />
  <rect x="28" y="28" width="${CARD_WIDTH - 56}" height="${CARD_HEIGHT - 56}" fill="none" stroke="url(#goldBorder)" stroke-width="1.2" stroke-opacity="0.72" />

  <!-- 4 Art Deco Sunburst Corners -->
  <g stroke="url(#goldBorder)" stroke-width="1.6" fill="none" stroke-opacity="0.9">
    <polyline points="18,86 86,86 86,18" />
    <path d="M18,18 L82,36 M18,18 L72,62 M18,18 L62,72 M18,18 L36,82" stroke-opacity="0.78" />
    <polyline points="${CARD_WIDTH - 18},86 ${CARD_WIDTH - 86},86 ${CARD_WIDTH - 86},18" />
    <path d="M${CARD_WIDTH - 18},18 L${CARD_WIDTH - 82},36 M${CARD_WIDTH - 18},18 L${CARD_WIDTH - 72},62 M${CARD_WIDTH - 18},18 L${CARD_WIDTH - 62},72 M${CARD_WIDTH - 18},18 L${CARD_WIDTH - 36},82" stroke-opacity="0.78" />
    <polyline points="18,${CARD_HEIGHT - 86} 86,${CARD_HEIGHT - 86} 86,${CARD_HEIGHT - 18}" />
    <path d="M18,${CARD_HEIGHT - 18} L82,${CARD_HEIGHT - 36} M18,${CARD_HEIGHT - 18} L72,${CARD_HEIGHT - 62} M18,${CARD_HEIGHT - 18} L62,${CARD_HEIGHT - 72} M18,${CARD_HEIGHT - 18} L36,${CARD_HEIGHT - 82}" stroke-opacity="0.78" />
    <polyline points="${CARD_WIDTH - 18},${CARD_HEIGHT - 86} ${CARD_WIDTH - 86},${CARD_HEIGHT - 86} ${CARD_WIDTH - 86},${CARD_HEIGHT - 18}" />
    <path d="M${CARD_WIDTH - 18},${CARD_HEIGHT - 18} L${CARD_WIDTH - 82},${CARD_HEIGHT - 36} M${CARD_WIDTH - 18},${CARD_HEIGHT - 18} L${CARD_WIDTH - 72},${CARD_HEIGHT - 62} M${CARD_WIDTH - 18},${CARD_HEIGHT - 18} L${CARD_WIDTH - 62},${CARD_HEIGHT - 72} M${CARD_WIDTH - 18},${CARD_HEIGHT - 18} L${CARD_WIDTH - 36},${CARD_HEIGHT - 82}" stroke-opacity="0.78" />
  </g>

  <!-- Top Art Deco Fan Crest -->
  <g transform="translate(${cx - 58}, 14)">
    <polygon points="58,52 10,16 26,8 58,52" fill="url(#crestGold)" />
    <polygon points="58,52 30,6 45,2 58,52" fill="url(#crestGold)" />
    <polygon points="58,52 50,1 66,1 58,52" fill="url(#crestGold)" />
    <polygon points="58,52 71,2 86,6 58,52" fill="url(#crestGold)" />
    <polygon points="58,52 90,8 106,16 58,52" fill="url(#crestGold)" />
  </g>

  <!-- Warm Greeting -->
  <text
    x="${cx}"
    y="${salutationY}"
    text-anchor="middle"
    font-family="Snell Roundhand, Georgia, Baskerville, serif"
    font-size="40"
    font-style="italic"
    font-weight="500"
    letter-spacing="1.2"
    fill="#f5d98f"
  >${escapeXml(salutation)}</text>

  <!-- STAR FOCAL ELEMENT: Guest Name -->
  ${nameSvg}

  <!-- Passes -->
  ${passesSvg}

  <!-- Diamond Divider -->
  <line x1="150" y1="${ruleY}" x2="${cx - 24}" y2="${ruleY}" stroke="url(#goldBorder)" stroke-width="1.3" stroke-opacity="0.78" />
  <line x1="${cx + 24}" y1="${ruleY}" x2="${CARD_WIDTH - 150}" y2="${ruleY}" stroke="url(#goldBorder)" stroke-width="1.3" stroke-opacity="0.78" />
  <polygon points="${cx},${ruleY - 8} ${cx + 8},${ruleY} ${cx},${ruleY + 8} ${cx - 8},${ruleY}" fill="url(#goldText)" />

  <!-- Compact Family Invitation Header leading into ROBERT 65 AÑOS -->
  <text
    x="${cx}"
    y="${familyY}"
    text-anchor="middle"
    font-family="Georgia, Times New Roman, serif"
    font-size="21"
    font-weight="600"
    letter-spacing="4.2"
    fill="#e8c776"
  >LA FAMILIA CHÁVEZ CEDEÑO</text>

  <text
    x="${cx}"
    y="${inviteY}"
    text-anchor="middle"
    font-family="Georgia, Baskerville, Times New Roman, serif"
    font-size="23"
    font-style="italic"
    letter-spacing="1"
    fill="#f4e0ab"
  >${escapeXml(inviteLine)}</text>

  <text
    x="${cx}"
    y="${robertY}"
    text-anchor="middle"
    font-family="Didot, Bodoni 72, Georgia, Times New Roman, serif"
    font-size="60"
    font-weight="700"
    letter-spacing="8"
    fill="url(#goldText)"
  >ROBERT</text>

  <!-- Bottom Art Deco Fan Crest -->
  <g transform="translate(${cx - 46}, ${CARD_HEIGHT - 54})">
    <polygon points="46,4 8,34 20,40 46,4" fill="url(#crestGold)" />
    <polygon points="46,4 24,42 36,44 46,4" fill="url(#crestGold)" />
    <polygon points="46,4 40,45 52,45 46,4" fill="url(#crestGold)" />
    <polygon points="46,4 56,44 68,42 46,4" fill="url(#crestGold)" />
    <polygon points="46,4 72,40 84,34 46,4" fill="url(#crestGold)" />
  </g>
</svg>`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const artBuffer = await sharp(BASE_IMAGE)
    .extract(ART_CROP)
    .resize(ART_WIDTH, ART_HEIGHT)
    .toBuffer();

  let count = 0;
  for (const guest of guests) {
    const overlaySvg = buildOverlaySvg(guest);
    const outPath = path.join(OUT_DIR, guest.imageFilename);

    await sharp({
      create: {
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        channels: 3,
        background: { r: 5, g: 7, b: 12 }
      }
    })
      .composite([
        { input: artBuffer, top: ART_TOP, left: ART_LEFT },
        { input: overlaySvg, top: 0, left: 0 }
      ])
      .jpeg({ quality: 88, mozjpeg: true })
      .toFile(outPath);

    count++;
  }

  console.log(`Generated ${count} centered 4:5 personalized invitation cards (${CARD_WIDTH}x${CARD_HEIGHT}) in ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
