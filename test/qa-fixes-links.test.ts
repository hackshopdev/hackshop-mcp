import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Outbound links the 2026-12-15 QA crawl found dead (404) or redirected
// elsewhere. Archived copies (web.archive.org/web/<timestamp>/<url>) are fine.
const DEAD = [
  "https://hackaday.com/tag/electric-objects/",
  "https://wiki.mobileread.com/wiki/Nook_ST",
  "https://forum.xda-developers.com/c/barnes-noble-nook.5045/",
  "https://support.apple.com/guided-access",
  "https://www.waveshare.com/wiki/10.3inch_e-Paper\"",
  "https://docs.waveshare.com/docs/ESP32/ESP32-S3/ESP32-S3-Touch-LCD-7/Arduino/Arduino-LVGL-Demo",
  "parkytowers.me.uk/thin/Dell5070/",
  "parkytowers.me.uk/thin/hp/T620P/",
  "https://github.com/chromecast-mods",
  "https://github.com/themactep/thingino-firmware/blob/master/docs/camera-recovery.md",
  "https://consumer.ftc.gov/articles/how-secure-your-home-wi-fi-network",
  "https://www.ftc.gov/reports/nixing-fix-ftc-report-congress-repair-restrictions",
  "https://www.makerfabs.com/sunton-esp32-2-8-inch-tft-with-touch.html",
  "https://cursor.com/docs/context/mcp",
];

const root = fileURLToPath(new URL("..", import.meta.url));
const SCAN = [
  "catalog.json", "site/catalog.json",
  "reverse-engineering-examples.json", "site/reverse-engineering-examples.json",
  "firmware-playbooks.json", "site/firmware-playbooks.json",
  "community-builds.json", "site/community-builds.json",
  "build-guides.json", "site/build-guides.json",
  "content", "site/lib", "site/app", "site/components", "src",
];

function files(path: string): string[] {
  const full = join(root, path);
  if (statSync(full).isFile()) return [full];
  return readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) return [];
    const child = join(path, entry.name);
    if (entry.isDirectory()) return files(child);
    return /\.(json|ts|tsx|md|mdx|txt)$/.test(entry.name) ? [join(root, child)] : [];
  });
}

describe("dead outbound links stay fixed", () => {
  const corpus = SCAN.flatMap(files).map((file) => ({
    file,
    text: readFileSync(file, "utf8").replace(/https?:\/\/web\.archive\.org\/web\/\d{14}\/https?:\/\/[^\s"'\\<)]+/g, "[archived]"),
  }));

  it("scans the data and page sources", () => {
    expect(corpus.length).toBeGreaterThan(100);
  });

  for (const url of DEAD) {
    it(`no live reference to ${url}`, () => {
      const hits = corpus.filter(({ text }) => text.includes(url)).map(({ file }) => file.replace(root, ""));
      expect(hits).toEqual([]);
    });
  }

  it("catalog copies stay byte-identical", () => {
    expect(readFileSync(join(root, "site/catalog.json"), "utf8")).toBe(readFileSync(join(root, "catalog.json"), "utf8"));
    expect(readFileSync(join(root, "site/reverse-engineering-examples.json"), "utf8")).toBe(readFileSync(join(root, "reverse-engineering-examples.json"), "utf8"));
    expect(readFileSync(join(root, "site/firmware-playbooks.json"), "utf8")).toBe(readFileSync(join(root, "firmware-playbooks.json"), "utf8"));
  });

  it("archived replacements are labelled as archives", () => {
    const en = readFileSync(join(root, "content/editorial/wave3-content.json"), "utf8");
    expect(en).toMatch(/web\.archive\.org\/web\/20261207191627\/https:\/\/consumer\.ftc\.gov[^>]*>[^<]*\(archived copy\)/);
    const ja = readFileSync(join(root, "site/lib/japanese/editorial-bodies.json"), "utf8");
    expect(ja).toMatch(/web\.archive\.org\/web\/20261207191627\/https:\/\/consumer\.ftc\.gov[^>]*>[^<]*（アーカイブ版）/);
  });
});
