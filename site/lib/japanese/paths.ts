import { JAPANESE_STARTER_SLUG } from "../kits/editions";
import { isLesson } from "../lessons/paths";
import originalSlugs from "./original-slugs.json";
import { isUseCaseSlug } from "../use-cases/slugs";

// Articles written for the Japanese edition have no English page to pair with.
const japaneseOnly = new Set(originalSlugs.map((slug) => `/ja/resources/${slug}`));
export function japaneseOnlyPath(pathname: string | null) {
  const ja = "/ja" + (pathname ?? "").replace(/^\/ja(?=\/|$)/, "").replace(/\/$/, "");
  return japaneseOnly.has(ja) ? ja : null;
}

// Match user-facing page shapes only. APIs, downloaded files and private admin
// routes have one language-independent URL.
export function languagePaths(pathname: string | null) {
  if (!pathname || !pathname.startsWith("/") || pathname.startsWith("//")) return null;
  if (japaneseOnlyPath(pathname)) return null;
  // Vercel's background regeneration can report the root page as "/index".
  const en = (pathname.replace(/^\/ja(?=\/|$)/, "").replace(/\/$/, "").replace(/^\/index$/, "") || "/");
  if (en !== "/" && en !== "/displays/kitchen-calendar" && en !== "/displays/sticky-calendar" && !/^\/(?:about|contact|privacy|terms|store|learn|inventory|search|templates|displays|gallery|gadgets|studio|body|new)$/.test(en)
    && !/^\/(?:devices|projects|community|ideas|models|resources|firmware|reverse-engineering|muse|tools|uses)(?:\/[a-zA-Z0-9_-]+)?$/.test(en)
    && en !== "/lessons" && !isLesson(/^\/lessons\/([a-z-]+)$/.exec(en)?.[1])
    && en !== "/kits" && en !== "/kits/" + JAPANESE_STARTER_SLUG
    && en !== "/use-cases" && !isUseCaseSlug(/^\/use-cases\/([^/]+)$/.exec(en)?.[1])
    && !/^\/guides(?:\/(?:twin-arm-table|camera-rover|voice-assistant|tracking-camera|3d-scanner|plant-caretaker))?$/.test(en)
    && !/^\/build\/[a-zA-Z0-9_-]+$/.test(en)
    && !/^\/community\/builds\/[a-z0-9-]+$/.test(en)
    && !/^\/builds\/[a-zA-Z0-9_-]+(?:\/film)?$/.test(en)) return null;
  return { en, ja: en === "/" ? "/ja" : `/ja${en}` };
}

export function languageAlternates(pathname: string) {
  const paths = languagePaths(pathname);
  if (paths) return { ...paths, "x-default": paths.en };
  const ja = japaneseOnlyPath(pathname);
  return ja ? { ja } : undefined;
}
