import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import cards from "../site/lib/social-card-subjects.json";

describe("share cards", () => {
  it("has a picture in both languages for every listed page", () => {
    const missing = Object.keys(cards).flatMap((key) =>
      ["en", "ja"].map((lang) => `site/public/social/${lang}/${key}.jpg`).filter((file) => !existsSync(new URL(`../${file}`, import.meta.url))),
    );
    expect(missing).toEqual([]);
  });
});
