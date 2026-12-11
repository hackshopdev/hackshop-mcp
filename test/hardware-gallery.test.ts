import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import catalog from "../site/catalog.json";
import popular from "../site/lib/gallery-popular.json";
import { galleryItems } from "../site/lib/gallery";
import { languagePaths } from "../site/lib/japanese/paths";

describe("hardware gallery", () => {
  for (const locale of ["en", "ja"] as const) {
    it(`shows every device and its real assets in the ${locale} gallery`, () => {
      const items = galleryItems(locale);
      expect(new Set(items.map(item => item.id))).toEqual(new Set(catalog.map(device => device.id)));
      expect(items.slice(0, popular.length).map(item => item.id)).toEqual(popular);
      const fallback = items.slice(popular.length).map(item => item.name);
      expect(fallback).toEqual([...fallback].sort((a,b) => a.localeCompare(b, locale, { numeric: true })));
      for (const item of items) {
        expect(item.model, item.id).toBeTruthy();
        expect(item.motion, item.id).toBeTruthy();
        for (const file of [item.poster, item.image, item.model, item.motion].filter(Boolean)) {
          expect(existsSync(resolve("site/public", "." + file)), file).toBe(true);
        }
      }
      expect(items.find(item => item.id === "apple-ipad-mini-4")?.modelNumbers).toContain("A1538");
      expect(items.find(item => item.id === "m5stack-stopwatch")?.modelNumbers).toContain("C152");
      const linked = items.filter(item => item.guide).map(item => item.id);
      expect(linked).toEqual(expect.arrayContaining([
        "apple-ipad-mini-4", "clockworkpi-picocalc", "geekmagic-smalltv-ultra",
        "m5stack-stopwatch", "seeed-reterminal-sticky", "waveshare-esp32-s3-touch-lcd-4-3b",
      ]));
    });
  }
  it("pairs the two indexable language URLs", () => {
    expect(languagePaths("/gallery")).toEqual({en:"/gallery",ja:"/ja/gallery"});
    expect(languagePaths("/ja/gallery")).toEqual(languagePaths("/gallery"));
  });
});
