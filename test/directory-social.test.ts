import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import sharp from "../site/node_modules/sharp";
import { wallMetadata } from "@/components/gadget-wall/GadgetWallPage";
import sitemap from "../site/app/sitemap";

const host = "https://www.hackshop.dev";

it.each(["en", "ja"] as const)("uses a localized directory preview across the page, X and the sitemap (%s)", async locale => {
  const path = locale === "ja" ? "/ja/gadgets" : "/gadgets";
  const url = "/gadgets/directory-" + locale + ".jpg";
  const metadata = wallMetadata(locale);
  const image = { url, width: 1200, height: 630, alt: expect.stringMatching(locale === "ja" ? /図鑑/ : /directory/) };
  expect(metadata).toMatchObject({
    alternates: { canonical: path, languages: { en: "/gadgets", ja: "/ja/gadgets" } },
    openGraph: { url: path, images: [{ ...image, type: "image/jpeg" }] },
    twitter: { site: "@hackshopdev", card: "summary_large_image", images: [image] },
  });
  expect(String(metadata.title).length).toBeLessThanOrEqual(60);
  expect(String(metadata.description).length).toBeLessThanOrEqual(160);
  expect(metadata.description).toMatch(/3D.*SVG.*PNG/);
  expect(sitemap().find(entry => entry.url === host + path)?.images).toEqual([host + url]);
  const data = readFileSync("site/public" + url);
  expect(await sharp(data).metadata()).toMatchObject({ format: "jpeg", width: 1200, height: 630 });
  expect(data.length).toBeLessThan(300_000);
});

it("serves distinct artwork for Japanese and English links", () => {
  const card = (locale: string) => readFileSync("site/public/gadgets/directory-" + locale + ".jpg");
  expect(card("en").equals(card("ja"))).toBe(false);
});
