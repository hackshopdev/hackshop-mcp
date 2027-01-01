// Static 1200 × 630 social cards. Run with node scripts/directory-share.mjs
// from site/ on a Mac with the standard Helvetica Neue and Hiragino Sans fonts.
// Keep names, alt text and illustrations aligned with GadgetWallPage.
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../public/", import.meta.url));
const width = 1200, height = 630;
const art = [
  "renders/m5stack-stackchan/poster.webp",
  "directory-art/brilliant-labs-halo.svg",
  "renders/m5stack-cardputer-adv/poster.webp",
  "directory-art/xgo-duck.svg",
];

function svg(w, h, body) {
  return Buffer.from(`<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
}
const background = svg(width, height, `
  <defs>
    <radialGradient id="field" cx="76%" cy="36%" r="66%">
      <stop stop-color="#243929"/><stop offset="1" stop-color="#0b100d"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#field)"/>
  <rect x="60" y="90" width="23" height="23" rx="6" fill="#ff8700"/>`);

async function illustration(file, index) {
  const w = 274, h = 218;
  const mask = svg(w, h, '<rect width="100%" height="100%" rx="22" fill="white"/>');
  const input = await sharp(join(root, file)).resize(w,h,{ fit:"cover" })
    .ensureAlpha().composite([{ input:mask, blend:"dest-in" }]).png().toBuffer();
  return { input, left: 578 + (index % 2) * 288, top: 90 + Math.floor(index / 2) * 232 };
}

async function type(text, font, left, top, color, tracking = -1, max = 490) {
  const markup = `<span foreground="${color}" letter_spacing="${Math.round(tracking*1024)}">${text}</span>`;
  const { data, info } = await sharp({ text: { text:markup, font, rgba:true } })
    .png().toBuffer({ resolveWithObject:true });
  if (info.width > max) throw new Error(`Check the installed fonts. "${text}" is too wide (${info.width}px).`);
  return { input:data, left, top };
}

const tiles = await Promise.all(art.map(illustration));
for (const locale of ["en", "ja"]) {
  const white = "#f7f8f5", orange = "#ff921c", muted = "#c3cdc5";
  const wordmark = await type("hackshop", "Helvetica Neue Bold 40", 98, 83, white, -1.5);
  const copy = locale === "en" ? [
    type("AI hardware", "Helvetica Neue Bold 86", 58, 194, white, -3),
    type("directory", "Helvetica Neue Bold 86", 60, 285, orange, -3),
    type("Compare specs.", "Helvetica Neue 36", 60, 446, muted, -.7),
    type("Explore parts in 3D.", "Helvetica Neue 36", 60, 496, muted, -.7),
  ] : [
    type("AIハードウェア", "Hiragino Sans Bold 68", 60, 195, white, -1.5),
    type("図鑑", "Hiragino Sans Bold 86", 61, 280, orange, -1.5),
    type("仕様を比べて、", "Hiragino Sans 35", 60, 442, muted, -.5),
    type("部品の構成を3Dで確認。", "Hiragino Sans 35", 60, 493, muted, -.5),
  ];
  await sharp(background).composite([wordmark, ...await Promise.all(copy), ...tiles])
    .jpeg({ quality:93, chromaSubsampling:"4:4:4", mozjpeg:true })
    .toFile(join(root,"gadgets",`directory-${locale}.jpg`));
}
