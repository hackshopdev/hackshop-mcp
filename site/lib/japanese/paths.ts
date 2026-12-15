// Match user-facing page shapes only. APIs, downloaded files and private admin
// routes have one language-independent URL.
export function languagePaths(pathname: string | null) {
  if (!pathname || !pathname.startsWith("/") || pathname.startsWith("//")) return null;
  const en = (pathname.replace(/^\/ja(?=\/|$)/, "").replace(/\/$/, "") || "/");
  if (en !== "/" && en !== "/displays/kitchen-calendar" && !/^\/(?:about|contact|privacy|terms|store|learn|inventory|templates|displays|gallery|studio)$/.test(en)
    && !/^\/(?:devices|projects|community|ideas|models|resources|firmware|reverse-engineering|muse|tools)(?:\/[a-zA-Z0-9_-]+)?$/.test(en)
    && !/^\/guides(?:\/(?:twin-arm-table|camera-rover|voice-assistant|tracking-camera|3d-scanner|plant-caretaker))?$/.test(en)
    && !/^\/build\/[a-zA-Z0-9_-]+$/.test(en)
    && !/^\/builds\/[a-zA-Z0-9_-]+(?:\/film)?$/.test(en)) return null;
  return { en, ja: en === "/" ? "/ja" : `/ja${en}` };
}

export function languageAlternates(pathname: string) {
  const paths = languagePaths(pathname);
  return paths ? { ...paths, "x-default": paths.en } : undefined;
}
