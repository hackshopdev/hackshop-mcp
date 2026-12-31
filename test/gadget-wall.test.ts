import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { affiliateUrl } from "../site/lib/build-plan/buy-links";
import { wallFilters, wallItems, wallOrder } from "../site/lib/gadget-wall";
import { matches, readFilters, toggle } from "../site/lib/gadget-wall/filter";
import sheet from "../site/lib/gadget-wall/sheet.json";
import handTags from "../site/lib/gadget-wall/tags.json";
import { loadCatalog } from "../site/lib/catalog";
import { languagePaths } from "../site/lib/japanese/paths";

const catalog: Array<{ id: string; idea_fit_tags: string[] }> = JSON.parse(readFileSync("catalog.json", "utf8"));
const ids = catalog.map((device) => device.id);
const stubAll = () => {
  vi.stubEnv("AMAZON_ASSOCIATE_TAG", "test-20");
  vi.stubEnv("EBAY_CAMPAIGN_ID", "42");
  vi.stubEnv("SEEED_AFFILIATE_QUERY", "?ref=abc&via=link");
  vi.stubEnv("WAVESHARE_AFFILIATE_QUERY", "ref=xyz");
};
afterEach(() => vi.unstubAllEnvs());

describe("gadget wall", () => {
  it("has a picture and a turntable for every device (run `npm run gadget-wall` in site/ after adding one)", () => {
    expect([...sheet.ids].sort()).toEqual([...ids].sort());
    for (const id of sheet.ids) if (!sheet.still.includes(id as never)) expect(existsSync(`site/public/gadgets/spin/${id}.webp`), id).toBe(true);
  });

  it("shows every device once, popular boards first", () => {
    const order = wallOrder(loadCatalog().devices).map((device) => device.id);
    expect([...order].sort()).toEqual([...ids].sort());
    expect(order.slice(0, 4)).toEqual(["m5stack-stopwatch", "waveshare-esp32-s3-touch-amoled-1-75c", "m5stack-sticks3", "m5stack-stackchan"]);
  });

  it("keeps hand-made tags in step with the catalog", () => {
    const tags: Record<string, string[]> = handTags;
    for (const [tag, list] of Object.entries(tags)) {
      expect(list.filter((id) => !ids.includes(id)), tag).toEqual([]);
      expect(new Set(list).size, tag).toBe(list.length);
    }
    for (const id of tags.epaper) expect(tags.screen, id).toContain(id);
    const tagged = new Set(Object.values(tags).flat());
    for (const { id, idea_fit_tags } of catalog) {
      if (idea_fit_tags.includes("display") && id !== "chromecast-1st-gen") expect(tags.screen, id).toContain(id);
      if (idea_fit_tags.includes("e-ink") && id !== "pebble-time") expect(tags.epaper, id).toContain(id);
      // Plain boards and routers have nothing to filter on but price.
      if (!["sbc", "router"].includes(catalog.find((d) => d.id === id)!["category" as never])) expect(tagged.has(id), id).toBe(true);
    }
  });

  it("links to pages that exist, in both languages", () => {
    for (const locale of ["en", "ja"] as const) {
      for (const item of wallItems(locale)) {
        expect(item.links.length, item.id).toBeGreaterThan(0);
        for (const { href, label } of [...item.links, { href: item.href, label: item.name }]) {
          expect(label, href).toBeTruthy();
          expect(href.startsWith("/ja/"), href).toBe(locale === "ja");
          expect(languagePaths(href), href).not.toBeNull();
        }
      }
    }
    expect(languagePaths("/gadgets")).toEqual({ en: "/gadgets", ja: "/ja/gadgets" });
  });

  it("never shows a typed-in price beside an Amazon link", () => {
    for (const item of wallItems("en")) if (item.buy.href.includes("amazon.")) expect(item.price, item.id).toBeUndefined();
  });

  it("marks a link as paid exactly when it carries affiliate details", () => {
    vi.stubEnv("AMAZON_ASSOCIATE_TAG", "");
    vi.stubEnv("EBAY_CAMPAIGN_ID", "");
    expect(wallItems("en").some((item) => item.buy.paid)).toBe(false);
    stubAll();
    const paid = wallItems("en").filter((item) => item.buy.paid);
    expect(new Set(paid.map((item) => item.buy.seller))).toEqual(new Set(["eBay", "Amazon", "Seeed Studio", "Waveshare"]));
    for (const item of paid) expect(item.buy.href).toMatch(/[?&](tag=test-20|campid=42|ref=(abc|xyz))/);
    expect(wallItems("ja").filter((item) => item.buy.seller === "秋月電子通商").every((item) => !item.buy.paid)).toBe(true);
  });

  it("adds only what the shop asks for to a seller link", () => {
    const tags = { seeedQuery: "?ref=abc&via=link", waveshareQuery: "ref=xyz", amazonTag: "test-20" };
    expect(affiliateUrl("https://www.seeedstudio.com/a-p-1.html?sku=2", tags)).toBe("https://www.seeedstudio.com/a-p-1.html?sku=2&ref=abc&via=link");
    expect(affiliateUrl("https://www.waveshare.com/a.htm", tags)).toBe("https://www.waveshare.com/a.htm?ref=xyz");
    expect(affiliateUrl("https://www.amazon.com/dp/B0", tags)).toBe("https://www.amazon.com/dp/B0?tag=test-20");
    for (const url of ["https://www.amazon.co.jp/dp/B0", "https://shop.m5stack.com/products/x"]) expect(affiliateUrl(url, tags)).toBe(url);
    expect(affiliateUrl("https://www.seeedstudio.com/a-p-1.html", {})).toBe("https://www.seeedstudio.com/a-p-1.html");
  });

  it("filters: tags combine, and one that would empty the wall replaces the rest", () => {
    const items = wallItems("en");
    const known = wallFilters("en").map((filter) => filter.key);
    for (const tag of known) expect(items.filter((item) => matches(item, [tag])).length, tag).toBeGreaterThan(4);
    expect(toggle(items, ["epaper"], "calendar")).toEqual(["epaper", "calendar"]);
    expect(toggle(items, ["epaper", "calendar"], "epaper")).toEqual(["calendar"]);
    expect(toggle(items, ["ai"], "games")).toEqual(["games"]);
    expect(readFilters("?show=cheap,epaper,nope", known, items)).toEqual(["epaper", "cheap"]);
    expect(readFilters("?show=ai,games", known, items)).toEqual([]);
  });
});
