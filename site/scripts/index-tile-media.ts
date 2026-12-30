// Regenerate with npx tsx site/scripts/index-tile-media.ts after changing hardware artwork or photo sources.
import { readdirSync, existsSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { IMAGE_SOURCES } from "../lib/image-sources";

async function main() {
  const site = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  // Folders holding a poster.webp and a hero.webp, with the width of each.
  async function pictures(folder: string) {
    const root = join(site, "public", folder);
    const found: Record<string, number[]> = {};
    if (!existsSync(root)) return found;
    for (const dir of readdirSync(root, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name, "en"))) {
      if (!dir.isDirectory()) continue;
      const poster = join(root, dir.name, "poster.webp");
      const hero = join(root, dir.name, "hero.webp");
      if (!existsSync(poster) || !existsSync(hero)) continue;
      const sizes = await Promise.all([sharp(poster).metadata(), sharp(hero).metadata()]);
      found[dir.name] = sizes.map(image => image.width);
    }
    return found;
  }
  const json = JSON.stringify({ renders: await pictures("renders"), teardowns: await pictures("teardowns"), setups: await pictures("setups"), photos: Object.keys(IMAGE_SOURCES).sort() });
  writeFileSync(join(site, "lib", "tile-media.json"), json + "\n");
}
void main();
