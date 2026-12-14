import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BuildGuideCatalog, type BuildGuideEntry } from "../core/build-guides.js";

/**
 * Entry files merged into CoreContext.buildGuides, in ranking order (earlier
 * files win ties). Each is a JSON array of BuildGuideEntry, at the package
 * root and mirrored byte-for-byte in site/. A new file also needs importing in
 * site/lib/mcp/context.ts, the mirror list in test/site-data.test.ts,
 * package.json "files" and site/package.json "sync-data".
 */
export const BUILD_GUIDE_FILES = ["build-guides.json", "community-builds.json"] as const;

let cache: BuildGuideEntry[] | null = null;

export function loadBuildGuides(files: readonly string[] = BUILD_GUIDE_FILES): BuildGuideEntry[] {
  if (files === BUILD_GUIDE_FILES && cache) return cache;
  const here = dirname(fileURLToPath(import.meta.url));
  const entries = files.flatMap((file) => {
    const path = join(here, "..", "..", file);
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(path, "utf8"));
    } catch (error) {
      throw new Error(`${file} could not be read: ${(error as Error).message}\nPath: ${path}`);
    }
    const result = BuildGuideCatalog.safeParse(parsed);
    if (!result.success) {
      const issues = result.error.issues
        .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
        .join("\n");
      throw new Error(`${file} failed schema validation:\n${issues}\nPath: ${path}`);
    }
    return result.data;
  });
  // Ids must be unique across files too.
  const merged = BuildGuideCatalog.parse(entries);
  if (files === BUILD_GUIDE_FILES) cache = merged;
  return merged;
}
