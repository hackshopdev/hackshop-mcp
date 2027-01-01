import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BUILD_GROUPS, COMMUNITY_BUILDS, groupOf } from "../site/lib/community/builds";
import { searchEntries } from "../site/lib/search/entries";
import { normalize, prepare, search } from "../site/lib/search/match";

const pages = { en: prepare(searchEntries("en")), ja: prepare(searchEntries("ja")) };
const top = (query: string, locale: "en" | "ja" = "en", count = 3) =>
  search(pages[locale], query).entries.slice(0, count).map((entry) => entry.href);
const all = (query: string) => search(pages.en, query).entries;

describe("site search", () => {
  it("never directs another RG35XX revision to the original board", () => {
    for (const query of ["RG35XX H", "RG35XX SP", "RG35XX+", "RG35XX Plus", "Anbernic RG35XX 2024"]) {
      expect(all(query).some(entry => entry.picture === "anbernic-rg35xx"), query).toBe(false);
    }
  });
  it("keeps complete hardware names ahead of incomplete Pi model guesses", () => {
    for (const locale of ["en", "ja"] as const) {
      expect(search(pages[locale], "myCobot 280 Pi 2023").entries[0]?.title).toBe("myCobot 280 Pi 2023");
    }
  });
  it("preserves a separated revision suffix when choosing a device", () => {
    for (const locale of ["en", "ja"] as const) {
      const results = search(pages[locale], "Waveshare １．７５ Ｃ").entries;
      expect(results.some(entry => entry.picture === "waveshare-esp32-s3-touch-amoled-1-75c")).toBe(true);
      expect(results.some(entry => entry.picture === "waveshare-esp32-s3-touch-amoled-1-75")).toBe(false);
    }
  });
  it("locates a buildable watering light in the requested language", () => {
    expect(top("plant thirst light")).toContain("/kits/plant-thirst-light");
    expect(top("水やり", "ja")).toContain("/ja/kits/plant-thirst-light");
    expect(top("土壌水分", "ja")).toContain("/ja/kits/plant-thirst-light");
  });
  it("finds a board by its name, however it is typed", () => {
    for (const query of ["StickS3", "stick s3", "m5stack sticks3", "STICKS3"]) {
      expect(top(query), query).toContain("/muse/sticks3");
    }
  });

  it("knows nicknames, model numbers and other spellings", () => {
    for (const query of ["CYD", "cheap yellow display", "2432S028R"]) {
      expect(top(query), query).toContain("/devices/sunton-esp32-2432s028r");
    }
    expect(all("pi 5").some((entry) => entry.picture === "raspberry-pi-5")).toBe(true);
    expect(all("RS03QR").some((entry) => entry.kind === "firmware")).toBe(true);
    const spellings = ["e-ink", "eink", "e-paper", "epaper", "E Ink"].map((query) => all(query).map((entry) => entry.href));
    for (const hrefs of spellings) expect(hrefs).toEqual(spellings[0]);
    expect(spellings[0].length).toBeGreaterThan(5);
  });

  it("covers teardowns, firmware, community builds, articles and tools", () => {
    expect(all("zigbee").map((entry) => entry.kind)).toContain("firmware");
    expect(top("robot lawn mower")).toContain("/community/builds#openmower-robot-lawnmower");
    expect(top("board picker")).toContain("/tools/muse-board-picker");
    expect(new Set(pages.en.map((page) => page.entry.kind)).size).toBe(10);
  });

  it("says when a result is only the closest, and returns nothing for nonsense", () => {
    expect(search(pages.en, "zigbee xylophone").exact).toBe(false);
    expect(search(pages.en, "zigbee xylophone").entries.length).toBeGreaterThan(0);
    expect(search(pages.en, "qqqqzzzz").entries).toEqual([]);
    expect(search(pages.en, "  ").entries).toEqual([]);
    expect(normalize("ＥＳＰ３２－Ｓ３")).toBe("esp32 s3");
  });

  it("searches in Japanese and links to Japanese pages", () => {
    expect(top("StickS3", "ja")).toContain("/ja/muse/sticks3");
    expect(search(pages.ja, "カレンダー").entries.length).toBeGreaterThan(2);
    for (const { entry } of pages.ja) {
      expect(entry.href, entry.title).toMatch(/^\/ja\/|^\/(kits|workbench)$/);
    }
  });

  it("keeps the words people type out of the address and out of analytics", () => {
    const source = readFileSync(join(process.cwd(), "site/components/search/SiteSearch.tsx"), "utf8");
    expect(source).not.toMatch(/replaceState|pushState|router\./);
    expect(source.match(/track\([^;]*?\)/g)).toEqual(['track("site_search_opened", { kind: entry.kind, locale })']);
  });

  it("lists each address once", () => {
    for (const list of Object.values(pages)) {
      const hrefs = list.map((page) => page.entry.href);
      expect(hrefs.filter((href, index) => hrefs.indexOf(href) !== index)).toEqual([]);
      for (const page of list) expect(page.entry.title.trim(), page.entry.href).not.toBe("");
    }
  });
});

describe("open-source builds page", () => {
  it("puts every build in one group", () => {
    const groups = new Set<string>(BUILD_GROUPS.map((group) => group.id));
    for (const build of COMMUNITY_BUILDS) expect(groups.has(groupOf(build) ?? ""), build.id).toBe(true);
    for (const id of groups) expect(COMMUNITY_BUILDS.some((build) => groupOf(build) === id), id).toBe(true);
    expect(existsSync(join(process.cwd(), "site/app/(en)/community/builds/page.tsx"))).toBe(true);
  });
});
