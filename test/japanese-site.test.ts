import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "../site/app/sitemap";
import { languagePaths } from "../site/lib/japanese/paths";
import { japaneseMetadata } from "../site/lib/japanese/metadata";

describe("Japanese site discovery", () => {
  it("provides a Japanese page for every public page template except the English-only workbench", () => {
    const root = resolve(process.cwd(), "site/app");
    const pages = readdirSync(resolve(root, "(en)"), { recursive: true, encoding: "utf8" })
      .filter(path => /(?:^|\/)page\.tsx$/.test(path) && !/^(admin|workbench)\//.test(path));
    for (const path of pages) expect(existsSync(resolve(root, "ja", path)), path).toBe(true);
  });

  it("pairs the homepage, hardware details, and local project routes in both directions", () => {
    expect(languagePaths("/ja/studio")).toEqual({ en: "/studio", ja: "/ja/studio" });
    expect(languagePaths("/ja")).toEqual({ en: "/", ja: "/ja" });
    expect(languagePaths("/ja/projects/local-id")).toEqual({ en: "/projects/local-id", ja: "/ja/projects/local-id" });
    expect(languagePaths("/muse/stopwatch")).toEqual({ en: "/muse/stopwatch", ja: "/ja/muse/stopwatch" });
  });

  it("never invents localized endpoints, files or administrative pages", () => {
    for (const path of ["/mcp", "/api/plan", "/build/m5stack-stopwatch/build.md", "/.well-known/mcp.json", "/admin/discoveries", "//example.org"]) {
      expect(languagePaths(path)).toBeNull();
    }
  });

  it("uses each language's own canonical URL and links to English by default", () => {
    const meta = japaneseMetadata("/tools", "工作ツール", "用途に合わせてツールを選べます。");
    expect(meta.alternates).toEqual({ canonical: "/ja/tools", languages: { en: "/tools", ja: "/ja/tools", "x-default": "/tools" } });
    expect(meta.openGraph).toMatchObject({ locale: "ja_JP", url: "/ja/tools" });
  });

  it("advertises reciprocal alternates only for published page pairs", () => {
    const entries = sitemap();
    const urls = new Set(entries.map(e => e.url));
    expect(urls.size).toBe(entries.length);
    const canonical = "https://www.hackshop.dev";
    for (const entry of entries) {
      if (!entry.alternates) continue;
      const variants = entry.alternates.languages!;
      expect(urls.has(variants.en!)).toBe(true);
      expect(urls.has(variants.ja!)).toBe(true);
      expect(variants["x-default"]).toEqual(variants.en);
      expect(entries.find(e => e.url === variants.ja)?.alternates).toEqual(entry.alternates);
    }
    const en = entries.find(e => e.url === canonical + "/tools/esp32-port-finder");
    expect(en?.alternates?.languages?.ja).toEqual(canonical + "/ja/tools/esp32-port-finder");
  });
});
