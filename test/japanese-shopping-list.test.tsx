import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { HardwareParts } from "../site/components/japanese/HardwareUI";
import { allBuildDeviceIds, buildPlanForDevice, platformBuildDeviceIds } from "../site/lib/build-plan-data";
import { JAPANESE_PART_SELLERS, JAPANESE_SELLERS, japaneseSellersFor } from "../site/lib/japanese-sellers";
import { japaneseListText, japaneseShoppingList } from "../site/lib/japanese/shopping-list";
import { sellerClick } from "../site/lib/ui/nav-analytics";

const plan = (id: string) => buildPlanForDevice(id)!;

describe("Japanese parts lists", () => {
  it("ties every part seller to a part a build plan really lists", () => {
    const names = new Set(platformBuildDeviceIds().flatMap((id) => plan(id).parts.map((part) => part.name)));
    for (const seller of JAPANESE_PART_SELLERS) expect(names.has(seller.part), seller.part).toBe(true);
  });

  it("counts clicks on every Japanese shop it links", () => {
    for (const { url } of [...JAPANESE_SELLERS, ...JAPANESE_PART_SELLERS]) {
      expect(sellerClick(url, "/ja/build/x")?.seller, url).toMatch(/^(switch_science|akizuki|digikey_jp)$/);
    }
  });

  it("puts the requested package first, then prioritizes stock and price", () => {
    expect(japaneseSellersFor("m5stack-sticks3").map((s) => s.seller)).toEqual(["スイッチサイエンス", "秋月電子通商"]);
    expect(japaneseSellersFor("espressif-esp32-c5-devkitc-1").map((s) => s.inStock)).toEqual([true, false]);
    expect(japaneseSellersFor("raspberry-pi-zero-2w").map((s) => s.inStock)).toEqual([false, false]);
    expect(japaneseSellersFor("m5stack-stackchan").map((s) => s.inStock)).toEqual([false, true]);
  });

  it("adds up the required parts in yen, one shop each", () => {
    // StickS3 ¥4,334 + USB-C data cable ¥130. The optional adapter stays out.
    expect(japaneseShoppingList(plan("m5stack-sticks3")).totalJpy).toBe(4464);
  });

  it("gives no total when a required part has no Japanese shop with stock", () => {
    const list = japaneseShoppingList(plan("m5stack-stopwatch"));
    expect(list.totalJpy).toBeNull();
    expect(list.missing).toHaveLength(1);
  });

  it("offers a way to buy every part on every build page, and never an Amazon.com search", () => {
    for (const id of allBuildDeviceIds()) {
      for (const item of japaneseShoppingList(plan(id)).items) {
        if (item.kind === "printed") continue;
        expect(item.offers.length || item.searchUrl || item.overseasUrl, `${id} ${item.id}`).toBeTruthy();
      }
      const html = renderToStaticMarkup(createElement(HardwareParts, { plan: plan(id) }));
      expect(html, id).not.toContain("https://www.amazon.com/s?");
    }
  });

  it("copies the Japanese shops, not the overseas list", () => {
    const text = japaneseListText(plan("m5stack-sticks3"));
    expect(text).toContain("https://www.switch-science.com/products/10921");
    expect(text).toContain("必須部品の合計 ¥4,464（税込、送料別）");
    expect(text).not.toContain("adafruit.com");
  });
});
