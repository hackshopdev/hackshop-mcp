import { describe, expect, it } from "vitest";
import { searchEntries } from "../site/lib/search/entries";
import { piGuideFor, prepare, search } from "../site/lib/search/match";
import { galleryItems } from "../site/lib/gallery";
import { directoryItems } from "../site/lib/devices/identifiers";
import { filterDevices } from "../site/lib/devices/search";

const models = [
  ["ラズパイ５", "raspberry-pi-5"],
  ["ラズパイ5でMuse", "raspberry-pi-5"],
  ["ラズベリーパイ 5 Muse", "raspberry-pi-5"],
  ["RPi 5 4GB", "raspberry-pi-5"],
  ["ラズパイ4B", "raspberry-pi-4b"],
  ["Raspberry Pi 4 Model B", "raspberry-pi-4b"],
  ["ラズパイＺｅｒｏ２Ｗ", "raspberry-pi-zero-2w"],
  ["ラズパイゼロ2W", "raspberry-pi-zero-2w"],
  ["Pi Zero 2W Muse", "raspberry-pi-zero-2w"],
  ["Raspberry Pi Zero 2 W", "raspberry-pi-zero-2w"],
] as const;
const noListing = [
  "ラズパイ Zero W", "Raspberry Pi Zero WH", "Pi Zero", "Pi Zero W Muse",
  "Raspberry Pi 3B+", "ラズパイ 2", "ラズパイ Zero W vs Zero 2 W", "Pi Zero 2 W vs Zero W",
  "Zero W", "Zero WH", "Zero W with Muse", "Pi Zero 2", "ラズパイゼロ２",
];

describe.each(["ja", "en"] as const)("local hardware and project search (%s)", locale => {
  const root = locale === "ja" ? "/ja" : "";
  const pages = prepare(searchEntries(locale));
  const piGuide = root + "/resources/muse-on-a-raspberry-pi";
  const first = (query: string) => search(pages, query).entries[0]?.href;

  it.each(["ラズパイ Muse", "Raspberry Pi Muse", "ラズパイにMuse", "Museをラズパイで"])(
    "starts with a setup guide for %s", query => {
      const result = search(pages, query);
      expect(result.exact).toBe(true);
      expect(result.entries[0]?.href).toBe(piGuide);
      expect(result.entries.map(entry => entry.href)).toContain(root + "/use-cases/muse-assistant");
    },
  );

  it.each(models)("finds the requested revision for %s", (query, id) => {
    const result = search(pages, query);
    expect(result.exact).toBe(true);
    expect(first(query)).toBe(root + "/muse/" + id);
    expect(result.entries.filter(e => e.kind === "board").map(e => e.picture)).toEqual([id]);
  });

  it.each(noListing)("offers help instead of guessing a different Pi for %s", query => {
    const result = search(pages, query);
    expect(result.entries[0]?.href).toBe(piGuide);
    expect(result.exact).toBe(false);
    expect(result.entries.some(e => ["board", "device", "project"].includes(e.kind))).toBe(false);
    expect(result.entries.some(e => e.href.includes("raspberry-pi-5"))).toBe(false);
  });

  it.each([
    ["予定を印刷", "print-your-calendar"], ["カレンダーを印刷", "print-your-calendar"],
    ["print my calendar", "print-your-calendar"], ["devices to run Muse", "muse-assistant"],
    ["Muse対応ボード", "muse-assistant"], ["Which devices run Muse", "muse-assistant"],
    ["電子ペーパー カレンダー", "calendar-displays"], ["電子ペーパーカレンダー", "calendar-displays"],
    ["e-ink calendar", "calendar-displays"],
  ])("starts with a practical comparison for %s", (query, slug) => {
    const result = search(pages, query);
    expect(result.exact).toBe(true);
    expect(result.entries[0]?.href).toBe(root + "/use-cases/" + slug);
  });

  it("distinguishes the DIY Charm build from battery troubleshooting", () => {
    expect(first("muse charm 自作")).toBe(locale === "ja" ? "/ja/resources/muse-charm-jisaku" : "/uses/ai-charm");
    if (locale === "ja") expect(first("Muse バッテリー消費")).toBe("/ja/resources/muse-battery-shouhi");
  });

  it("offers StackChan's board and local setup guide under its Japanese name", () => {
    expect(search(pages, "スタックチャン").entries.slice(0, 3).map(e => e.href)).toContain(root + "/muse/stackchan");
    expect(first("K151")).toBe(root + "/muse/stackchan");
    if (locale === "ja") {
      expect(first("スタックチャン")).toBe("/ja/resources/stackchan-muse");
      expect(first("スタックチャン Muse")).toBe("/ja/resources/stackchan-muse");
    }
  });

  it("keeps distinct Waveshare firmware targets separate, even for an unknown suffix", () => {
    for (const suffix of ["", "c"]) {
      const result = search(pages, "Waveshare １．７５" + suffix.toUpperCase());
      expect(result.entries[0]?.href).toBe(root + "/muse/waveshare-amoled-1-75" + suffix);
      expect(result.entries.filter(e => e.kind === "board")).toHaveLength(1);
    }
    expect(search(pages, "Waveshare 1.75X").entries.some(e => e.kind === "board")).toBe(false);
  });

  it("preserves Pi accessories in site search", () => {
    expect(first("Raspberry Pi AI HAT+ 2")).toBe(root + "/devices/raspberry-pi-ai-hat-plus-2");
  });

  it("explains an empty Pi search and links to the localized guide without carrying the query", () => {
    const help = piGuideFor("Pi Zero W personal sample", locale);
    expect(help?.href).toBe(piGuide);
    expect(help?.message).toContain(locale === "ja" ? "未掲載" : "no listing");
    expect(help?.label).toContain("Raspberry Pi");
    expect(piGuideFor("Pi Zero", locale)?.message).toContain(locale === "ja" ? "型番" : "model");
    for (const query of ["Pi Zero 2W", "Raspberry Pi AI HAT+ 2", "not-a-real-device"]) {
      expect(piGuideFor(query, locale)).toBeNull();
    }
  });

  for (const [surface, items] of [["gallery", galleryItems(locale)], ["directory", directoryItems(locale)]] as const) {
    const ids = (q: string) => filterDevices(items, q).map(device => device.id);
    it(surface + " never substitutes another Pi revision", () => {
      for (const query of noListing) expect(ids(query), query).toEqual([]);
      for (const [query, id] of models) expect(ids(query), query).toEqual([id]);
    });
    it(surface + " keeps unqualified Pi, accessories, and Japanese nicknames searchable", () => {
      expect(ids("ラズパイ")).toEqual(expect.arrayContaining(["raspberry-pi-4b", "raspberry-pi-5", "raspberry-pi-zero-2w"]));
      for (const name of ["ラズパイ Muse", "Raspberry Pi Muse"]) {
        expect(ids(name).sort(), name).toEqual(["raspberry-pi-4b", "raspberry-pi-5", "raspberry-pi-zero-2w"]);
      }
      expect(ids("スタックチャン Muse")).toEqual(["m5stack-stackchan"]);
      expect(ids("Raspberry Pi AI HAT+ 2")).toContain("raspberry-pi-ai-hat-plus-2");
      expect(ids("スタックチャン")).toEqual(["m5stack-stackchan"]);
      expect(ids("Waveshare １．７５")).toEqual(["waveshare-esp32-s3-touch-amoled-1-75"]);
    });
  }
});
