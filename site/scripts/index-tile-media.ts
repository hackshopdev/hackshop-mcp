// Regenerate with npx tsx site/scripts/index-tile-media.ts after changing hardware artwork or photo sources.
import { readdirSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { IMAGE_SOURCES } from "../lib/image-sources";

async function main() {
  const site = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const root = join(site, "public", "renders");
  const renders: Record<string, number[]> = {};
  for (const dir of readdirSync(root, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name, "en"))) {
    if (!dir.isDirectory()) continue;
    const poster = join(root, dir.name, "poster.webp");
    const hero = join(root, dir.name, "hero.webp");
    if (!existsSync(poster) || !existsSync(hero)) continue;
    const sizes = await Promise.all([sharp(poster).metadata(), sharp(hero).metadata()]);
    renders[dir.name] = sizes.map(image => image.width);
  }
  const json = JSON.stringify({ renders, photos: Object.keys(IMAGE_SOURCES).sort() });
  writeFileSync(join(site, "lib", "tile-media.json"), json + "\n");
}
void main();
