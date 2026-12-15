import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { languagePaths } from "../site/lib/japanese/paths";

// React error #418 on the English homepage: Vercel's background ISR
// regeneration rendered "/" with the pathname "/index" (the payload said
// "c":["","index"]), languagePaths("/index") is null, so the server HTML had
// no 日本語 link while the browser (pathname "/") rendered one.
describe("English homepage hydration (#418 regression)", () => {
  it("is built once per deploy, not regenerated in the background", () => {
    const source = readFileSync("site/app/(en)/page.tsx", "utf8");
    expect(source).toMatch(/export const dynamic = "force-static"/);
    expect(source).not.toMatch(/export const revalidate\b/);
  });

  it("offers the Japanese link for the homepage path the browser sees", () => {
    expect(languagePaths("/")).toEqual({ en: "/", ja: "/ja" });
  });
});
