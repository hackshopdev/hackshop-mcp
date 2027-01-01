// Pictures for /gadgets, made from the renders in public/renders (which it never changes).
// Run `npm run gadget-wall` in site/ after adding a device or changing its poster or turntable.
// Needs ffmpeg.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import popular from "../lib/gallery-popular.json";

const COLS = 13;
const W = 360;
const H = 270;
const FRAMES = 12;

async function main() {
  const site = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const renders = join(site, "public", "renders");
  const out = join(site, "public", "gadgets");
  const catalog: Array<{ id: string }> = JSON.parse(readFileSync(join(site, "catalog.json"), "utf8"));
  const ids = catalog.map((device) => device.id).filter((id) => existsSync(join(renders, id, "poster.webp")));
  const posters = new Map(await Promise.all(ids.map(async (id) =>
    [id, await sharp(join(renders, id, "poster.webp")).resize(W, H, { fit: "cover" }).toBuffer()] as const)));

  const rows = Math.ceil(ids.length / COLS);
  const sheet = await sharp({ create: { width: COLS * W, height: rows * H, channels: 3, background: "#aab2ad" } })
    .composite(ids.map((id, n) => ({ input: posters.get(id)!, left: (n % COLS) * W, top: Math.floor(n / COLS) * H })))
    .webp({ quality: 74, effort: 6 }).toBuffer();
  mkdirSync(join(out, "spin"), { recursive: true });
  writeFileSync(join(out, "wall.webp"), sheet);

  // Preserve the original wall collage for existing links. The current
  // bilingual previews are made by node scripts/directory-share.mjs.
  const share = [...new Set([...popular, ...ids])].filter((id) => posters.has(id)).slice(0, 48);
  const tiles = await Promise.all(share.map((id) => sharp(posters.get(id)!).resize(150, 113, { fit: "cover" }).toBuffer()));
  await sharp({ create: { width: 1200, height: 678, channels: 3, background: "#aab2ad" } })
    .composite(tiles.map((input, n) => ({ input, left: (n % 8) * 150, top: Math.floor(n / 8) * 113 })))
    .png().toBuffer().then((all) => sharp(all).extract({ left: 0, top: 24, width: 1200, height: 630 }).jpeg({ quality: 84 }).toFile(join(out, "share.jpg")));

  // One strip of frames per device, loaded only when someone points at it.
  const spin: string[] = [];
  for (const id of ids) {
    const film = join(renders, id, "turntable.mp4");
    if (!existsSync(film)) continue;
    const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", film]));
    const raw = execFileSync("ffmpeg", ["-v", "error", "-i", film, "-vf", `fps=${FRAMES / seconds}:round=up:start_time=0,scale=${W}:${H}`,
      "-frames:v", String(FRAMES), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1 << 28 });
    const size = W * H * 3;
    const count = Math.floor(raw.length / size);
    await sharp({ create: { width: FRAMES * W, height: H, channels: 3, background: "#aab2ad" } })
      .composite(Array.from({ length: FRAMES }, (_, n) => {
        const at = Math.min(n, count - 1) * size;
        return { input: raw.subarray(at, at + size), raw: { width: W, height: H, channels: 3 as const }, left: n * W, top: 0 };
      }))
      .webp({ quality: 62, effort: 5 }).toFile(join(out, "spin", id + ".webp"));
    spin.push(id);
  }
  for (const file of readdirSync(join(out, "spin"))) if (!spin.includes(file.replace(/\.webp$/, ""))) rmSync(join(out, "spin", file));

  const version = createHash("sha256").update(sheet).digest("hex").slice(0, 8);
  writeFileSync(join(site, "lib", "gadget-wall", "sheet.json"), JSON.stringify({ version, cols: COLS, rows, ids, still: ids.filter((id) => !spin.includes(id)) }) + "\n");
  console.log(`${ids.length} pictures, ${spin.length} turntables`);
}
void main();
