import { describe, expect, it } from "vitest";
import { nextHeroIndex } from "../site/components/hero/RotatingHero";

describe("hero auto-advance waits for the next picture", () => {
  it("advances when the next picture has loaded", () => {
    expect(nextHeroIndex(0, 5, new Set([0, 1]))).toBe(1);
  });

  it("stays on the current slide while the next picture is still loading", () => {
    expect(nextHeroIndex(1, 5, new Set([0, 1]))).toBe(1);
  });

  it("wraps to the first slide, whose picture is always preloaded", () => {
    expect(nextHeroIndex(4, 5, new Set([4]))).toBe(0);
  });

  it("does nothing with a single item", () => {
    expect(nextHeroIndex(0, 1, new Set([0]))).toBe(0);
  });
});
