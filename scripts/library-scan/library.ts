import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { LibraryIndex } from "../../site/lib/library-queue/dedupe.js";
import { dedupe } from "./shared.js";

const { buildLibraryIndex } = dedupe;

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const LIBRARY_FILES = [
  "catalog.json", "catalog-candidates.json", "community-builds.json", "build-guides.json", "firmware-playbooks.json",
  "reverse-engineering-examples.json", "site/premium-catalog.json",
];
export const LIVE_LLMS_FULL = "https://www.hackshop.dev/llms-full.txt";

/** What the library already holds: local JSON files plus, when reachable, the live llms-full.txt. */
export async function loadLibraryIndex(options: { live?: boolean; fetcher?: typeof fetch } = {}): Promise<{ index: LibraryIndex; notes: string[] }> {
  const records: unknown[] = [];
  const notes: string[] = [];
  for (const file of LIBRARY_FILES) {
    try {
      const json = JSON.parse(await readFile(ROOT + file, "utf8"));
      const rows = Array.isArray(json) ? json : Array.isArray(json.candidates) ? json.candidates : Object.values(json).find(Array.isArray) ?? [json];
      records.push(...(rows as unknown[]));
      notes.push(`${file}: ${(rows as unknown[]).length}`);
    } catch { notes.push(`${file}: unreadable`); }
  }
  const texts: string[] = [];
  if (options.live !== false) {
    try {
      const response = await (options.fetcher ?? fetch)(LIVE_LLMS_FULL, { signal: AbortSignal.timeout(20_000), headers: { "user-agent": "hackshop-library-scan" } });
      if (response.ok) { const text = await response.text(); texts.push(text); notes.push(`llms-full.txt (live): ${text.length} chars`); }
      else notes.push(`llms-full.txt (live): HTTP ${response.status}, local files only`);
    } catch { notes.push("llms-full.txt (live): unreachable, local files only"); }
  }
  return { index: buildLibraryIndex({ records, texts }), notes };
}
