import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseKit } from "./parse";
import { KIT_SLUG_RE } from "./parse";
import type { KitEntry } from "./types";

// Committed kits in site/content/kits/*.md. The file name is the slug; an
// optional "YYYY-MM-DD-" prefix dates the kit for newest-first ordering
// (2026-12-20-plant-thirst-light.md -> /kits/plant-thirst-light). A seed
// that doesn't parse is skipped with a warning, never a broken page.

const DATED = /^(\d{4}-\d{2}-\d{2})-(.+)$/;

function seedDir(): string | null {
  // Vercel runs from site/; the root test suite runs from the repo root.
  for (const dir of [join(process.cwd(), "site", "content", "kits"), join(process.cwd(), "content", "kits")]) {
    if (existsSync(dir)) return dir;
  }
  return null;
}

let cached: KitEntry[] | null = null;

export function loadSeedKits(): KitEntry[] {
  if (cached) return cached;
  const dir = seedDir();
  const entries: KitEntry[] = [];
  if (dir) {
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".md")).sort()) {
      const base = file.slice(0, -3);
      const dated = DATED.exec(base);
      const slug = dated ? dated[2]! : base;
      const date = dated && !Number.isNaN(Date.parse(`${dated[1]}T00:00:00Z`)) ? `${dated[1]}T00:00:00.000Z` : null;
      if (!KIT_SLUG_RE.test(slug)) {
        console.warn(`[kits] seed ${file}: file name is not a valid slug`);
        continue;
      }
      const markdown = readFileSync(join(dir, file), "utf8");
      const parsed = parseKit(markdown);
      if (!parsed.ok) {
        console.warn(`[kits] seed ${file} skipped: ${parsed.errors.slice(0, 3).map((e) => `${e.field}: ${e.message}`).join("; ")}`);
        continue;
      }
      if (entries.some((entry) => entry.slug === slug)) continue;
      entries.push({ slug, kit: parsed.kit, markdown, source: "seed", published_at: date });
    }
  }
  cached = entries;
  return entries;
}

export function seedKitBySlug(slug: string): KitEntry | null {
  return loadSeedKits().find((entry) => entry.slug === slug) ?? null;
}
