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

const CARD_WIDTH = 677;
const HEADER_HEIGHT = 216;
const BASE_HEIGHT = 1024;
const TOTAL_HEIGHT = HEADER_HEIGHT + BASE_HEIGHT;

function escapeXml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapGuestName(name) {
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

function buildHeaderSvg(guest) {
  const { lines, fontSize } = wrapGuestName(guest.name);
  const hasPasses = guest.passes !== null && guest.passes !== undefined && Number(guest.passes) > 0;
  const passesLabel = hasPasses ? (Number(guest.passes) === 1 ? "Pase: 1" : `Pases: ${Number(guest.passes)}`) : "";

  const kickerY = hasPasses ? 48 : 58;
  const lineHeight = Math.round(fontSize * 1.24);
  let nameStartY;
  if (lines.length === 1) {
    nameStartY = hasPasses ? 102 : 124;
  } else {
    nameStartY = hasPasses ? 90 : 108;
  }
  const passesY = lines.length === 1 ? 156 : 168;

  const nameSvg = lines
    .map(
      (line, idx) => `
    <text
      x="338.5"
      y="${nameStartY + idx * lineHeight}"
      text-anchor="middle"
      font-family="Didot, Bodoni 72, Georgia, Times New Roman, serif"
      font-size="${fontSize}"
      font-weight="700"
      letter-spacing="1.4"
      fill="url(#goldText)"
    >${escapeXml(line)}</text>`
    )
    .join("");

  const passesSvg = hasPasses
    ? `
    <polygon points="244,${passesY - 7} 250,${passesY - 12} 256,${passesY - 7} 250,${passesY - 2}" fill="#e6be67" />
    <text
      x="338.5"
      y="${passesY}"
      text-anchor="middle"
      font-family="Georgia, Baskerville, Times New Roman, serif"
      font-size="23"
      font-style="italic"
      font-weight="600"
      letter-spacing="2.2"
      fill="#f8e3a6"
    >${escapeXml(passesLabel)}</text>
    <polygon points="421,${passesY - 7} 427,${passesY - 12} 433,${passesY - 7} 427,${passesY - 2}" fill="#e6be67" />`
    : "";

  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${HEADER_HEIGHT + 28}" viewBox="0 0 ${CARD_WIDTH} ${HEADER_HEIGHT + 28}">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#05070c" />
      <stop offset="55%" stop-color="#0b0f18" />
      <stop offset="100%" stop-color="#05070b" />
    </linearGradient>
    <radialGradient id="topGlow" cx="50%" cy="46%" r="52%">
      <stop offset="0%" stop-color="#e5b856" stop-opacity="0.16" />
      <stop offset="100%" stop-color="#05070c" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="goldBorder" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${CARD_WIDTH}" y2="${HEADER_HEIGHT}">
      <stop offset="0%" stop-color="#fff2c2" />
      <stop offset="45%" stop-color="#d8a744" />
      <stop offset="75%" stop-color="#fae49e" />
      <stop offset="100%" stop-color="#b9862a" />
    </linearGradient>
    <linearGradient id="goldText" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff7d6" />
      <stop offset="48%" stop-color="#f2cf7e" />
      <stop offset="100%" stop-color="#c99535" />
    </linearGradient>
  </defs>

  <!-- Header background -->
  <rect x="0" y="0" width="${CARD_WIDTH}" height="${HEADER_HEIGHT}" fill="url(#bgGrad)" />
  <rect x="0" y="0" width="${CARD_WIDTH}" height="${HEADER_HEIGHT}" fill="url(#topGlow)" />

  <!-- Cover tiny white rounded-corner slivers at the top edge of base image -->
  <polygon points="0,${HEADER_HEIGHT - 1} 24,${HEADER_HEIGHT - 1} 0,${HEADER_HEIGHT + 24}" fill="#05070b" />
  <polygon points="${CARD_WIDTH},${HEADER_HEIGHT - 1} ${CARD_WIDTH - 24},${HEADER_HEIGHT - 1} ${CARD_WIDTH},${HEADER_HEIGHT + 24}" fill="#05070b" />

  <!-- Matching double gold frame -->
  <rect x="8" y="10" width="${CARD_WIDTH - 16}" height="${HEADER_HEIGHT - 16}" fill="none" stroke="url(#goldBorder)" stroke-width="2.2" />
  <rect x="16" y="18" width="${CARD_WIDTH - 32}" height="${HEADER_HEIGHT - 32}" fill="none" stroke="url(#goldBorder)" stroke-width="1" stroke-opacity="0.68" />

  <!-- Art Deco corner accents -->
  <g stroke="url(#goldBorder)" stroke-width="1.35" fill="none" stroke-opacity="0.88">
    <polyline points="8,56 56,56 56,10" />
    <path d="M8,10 L52,23 M8,10 L44,41 M8,10 L23,52" stroke-opacity="0.72" />
    <polyline points="${CARD_WIDTH - 8},56 ${CARD_WIDTH - 56},56 ${CARD_WIDTH - 56},10" />
    <path d="M${CARD_WIDTH - 8},10 L${CARD_WIDTH - 52},23 M${CARD_WIDTH - 8},10 L${CARD_WIDTH - 44},41 M${CARD_WIDTH - 8},10 L${CARD_WIDTH - 23},52" stroke-opacity="0.72" />
  </g>

  <!-- Kicker -->
  <text
    x="338.5"
    y="${kickerY}"
    text-anchor="middle"
    font-family="Georgia, Times New Roman, serif"
    font-size="13.5"
    font-weight="600"
    letter-spacing="4.6"
    fill="#d9b263"
  >INVITACIÓN PERSONAL PARA</text>

  ${nameSvg}
  ${passesSvg}

  <!-- Bottom diamond divider -->
  <line x1="78" y1="194" x2="314" y2="194" stroke="url(#goldBorder)" stroke-width="1.2" stroke-opacity="0.78" />
  <line x1="363" y1="194" x2="${CARD_WIDTH - 78}" y2="194" stroke="url(#goldBorder)" stroke-width="1.2" stroke-opacity="0.78" />
  <polygon points="338.5,187 346,194 338.5,201 331,194" fill="url(#goldText)" />
</svg>`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const baseBuffer = await sharp(BASE_IMAGE).resize(CARD_WIDTH, BASE_HEIGHT).toBuffer();

  let count = 0;
  for (const guest of guests) {
    const headerSvg = buildHeaderSvg(guest);
    const outPath = path.join(OUT_DIR, guest.imageFilename);

    await sharp({
      create: {
        width: CARD_WIDTH,
        height: TOTAL_HEIGHT,
        channels: 3,
        background: { r: 5, g: 7, b: 11 }
      }
    })
      .composite([
        { input: baseBuffer, top: HEADER_HEIGHT, left: 0 },
        { input: headerSvg, top: 0, left: 0 }
      ])
      .jpeg({ quality: 86, mozjpeg: true })
      .toFile(outPath);

    count++;
  }

  console.log(`Generated ${count} personalized invitation cards in ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
