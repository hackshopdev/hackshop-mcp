import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { labText } from "../site/scripts/robot-guides/lab-text.js";

function read(slug: string, file: string) {
  return readFileSync("site/public/robot-guides/" + slug + "/" + file, "utf8");
}
function book(slug: string, lang: "ja" | "en") {
  const src = read(slug, lang === "ja" ? "viewer.ja.html" : "viewer.html");
  return JSON.parse(src.match(/<script id="book" type="application\/json">(.+?)<\/script>/s)![1]);
}

describe("Japanese prototype controls", () => {
  it.each(["camera-rover", "twin-arm-table"])("translates the %s text only in the Japanese edition", slug => {
    const ja = book(slug, "ja"), en = book(slug, "en");
    expect(en.labCopy).toBeUndefined();
    expect(ja.lab).toBe(en.lab);
    const table = JSON.parse(readFileSync("site/scripts/robot-guides/" + slug + ".lab-ja.json", "utf8"));
    expect(ja.labCopy).toEqual(table);
    for (const key of ["Assembly", "Schematics", "Parts list", "Edit idea", "Parts & tools"]) {
      expect(labText(key, table)).toMatch(/[一-龠ぁ-んァ-ン]/);
    }
    expect(labText("  Parts\u00a0 list ↗ ", table)).toBe("  部品表 ↗ ");
    expect(labText("https://www.hackshop.dev/", table)).toBe("https://www.hackshop.dev/");
    expect(labText("24.8 mm", table)).toBe("24.8 mm");
    expect(labText("constructor", table)).toBe("constructor");
    expect(labText("guide.pdf", table)).toBe("guide.pdf");
    if (slug === "twin-arm-table") {
      expect(en.parts.K1[2]).toContain("$660");
      expect(ja.parts.K1[2]).toContain("660米ドル");
    }
  });

  it("keeps the actual measurements, including negative values and failed tests", () => {
    const text = (s: string) => labText(s, {});
    expect(text("135 mm shelf opening at 320 mm/s. Phone struck the shelf. Forward travel was 394 mm."))
      .toMatch(/135 mm.*320 mm\/s.*接触.*394 mm/);
    expect(text("5 mm strip at 350 mm/s. Crossed the strip. Forward travel was 751 mm."))
      .toMatch(/5 mm.*350 mm\/s.*通過.*751 mm/);
    expect(text("This run ended at X 751.8 mm, Y −1.2 mm and 4.2° yaw. First obstacle contact at 2.25 s."))
      .toMatch(/X 751.8 mm.*Y −1.2 mm.*4.2°.*2.25秒/);
    expect(text("2 / 2 placed")).toContain("2 / 2");
    expect(text("54 mm peak · 0.6 mm off")).toMatch(/54 mm.*0.6 mm/);
    expect(text("Step 02 / 06")).toBe("工程 02 / 06");
    expect(text("190 mm Low shelf test →")).toMatch(/190 mm.*棚/);
    expect(labText("Pass ●", {Pass: "合格"})).toBe("合格 ●");
    expect(text("2 × SO-101 followers · 90 g each cube · slippery pads. The build files use the original 24 g test."))
      .toMatch(/90 g.*滑.*24 g/);
  });
});
