import { platformBuildDeviceIds } from "../build-plan-data";
import { languageAlternates } from "../japanese/paths";

// Every Muse board has both a /build/<id> page (the build plan, in the
// sitemap) and a /devices/<id> page (catalog facts and owner reviews). For
// those boards the device page is canonical to the build page and stays out
// of the sitemap. Every other device page is its own canonical and listed.

const BUILD_PAGE_IDS = new Set(platformBuildDeviceIds());

export function duplicatesBuildPage(deviceId: string): boolean {
  return BUILD_PAGE_IDS.has(deviceId);
}

/** The ids whose /devices page points at /build. */
export function buildCanonicalDeviceIds(): string[] {
  return [...BUILD_PAGE_IDS].sort();
}

/**
 * Metadata alternates for a /devices/<id> page that duplicates /build/<id>:
 * canonical and hreflang both name the build pages. Null for every other device.
 */
export function deviceBuildAlternates(deviceId: string, locale: "en" | "ja") {
  if (!duplicatesBuildPage(deviceId)) return null;
  const en = `/build/${deviceId}`;
  return { canonical: locale === "ja" ? `/ja${en}` : en, languages: languageAlternates(en) };
}
