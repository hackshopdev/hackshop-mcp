import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getEditorialPost } from "../site/lib/editorial";
import { guides } from "../site/lib/robot-guides";
import { SHORTS, shortFor } from "../site/lib/shorts";
import { USE_SLUGS } from "../site/lib/uses";

const dir = "site/public/shorts/";

describe("build guide shorts", () => {
  it("has a film and a poster for every entry, and no strays", () => {
    const keys = Object.values(SHORTS).map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(readdirSync(dir).sort()).toEqual(keys.flatMap((k) => [`${k}.jpg`, `${k}.mp4`]).sort());
  });

  it("points at pages that exist, with both languages and a render disclosure", () => {
    for (const [path, film] of Object.entries(SHORTS)) {
      const [, section, slug] = path.split("/");
      if (section === "guides") expect(guides.some((g) => g.slug === slug), path).toBe(true);
      if (section === "uses") expect(USE_SLUGS as readonly string[], path).toContain(slug);
      if (section === "resources") expect(getEditorialPost(slug), path).toBeTruthy();
      expect(film.title.ja, path).toMatch(/[ぁ-んァ-ヶ一-龠]/);
      expect(film.note.en, path).toContain("3D render");
    }
    expect(shortFor("/guides/camera-rover")).toBeNull();
  });
});
