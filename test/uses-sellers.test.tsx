import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/uses",
}));
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { UseCasePage } from "../site/components/uses/UseCasePage";
import { UsesIndex } from "../site/components/uses/UsesIndex";
import { japaneseDate, japaneseSellersFor, yen } from "../site/lib/japanese-sellers";
import { USE_CASES } from "../site/lib/uses";

const unescape = (html: string) => html.replace(/&amp;/g, "&");

describe("Japanese sellers on /ja/uses", () => {
  it("reads sellers only from japanese-sellers.ts (one source of truth)", () => {
    const data = readFileSync("site/lib/uses/data.ts", "utf8");
    expect(data).not.toMatch(/jpSeller|switch-science\.com|¥\d/);
  });

  it("every featured board with a Japanese seller shows the shop, yen price, stock and check date", () => {
    const withSeller = USE_CASES.filter((u) => japaneseSellersFor(u.featured).length > 0);
    // The StopWatch, CoreS3, StickS3, Pi Zero 2 W and SenseCAP Indicator D1S and reTerminal E1001 have checked Japanese shops.
    expect(withSeller.map((u) => u.slug).sort()).toEqual(["desk-buddy", "fridge-calendar", "morning-printer", "muse-stopwatch", "push-to-talk-remote", "room-air-sensor"]);
    for (const useCase of USE_CASES) {
      const html = unescape(renderToStaticMarkup(createElement(UseCasePage, { useCase, locale: "ja" })));
      const sellers = japaneseSellersFor(useCase.featured);
      if (sellers.length === 0) {
        expect(html, useCase.slug).not.toContain("国内の販売店で見る");
        continue;
      }
      expect(html, useCase.slug).not.toContain("国内の販売店は、Hackshopではまだ確認していません");
      for (const seller of sellers) {
        expect(html, useCase.slug).toContain(`href="${seller.url}"`);
        expect(html, useCase.slug).toContain(seller.seller);
        expect(html, useCase.slug).toContain(yen(seller.priceJpy));
        expect(html, useCase.slug).toContain(`${seller.inStock ? "在庫あり" : "在庫切れ"}（${japaneseDate(seller.checked)}確認）`);
      }
    }
  });

  it("is honest that the StopWatch was out of stock when checked", () => {
    const stopwatch = USE_CASES.find((u) => u.slug === "muse-stopwatch")!;
    const html = renderToStaticMarkup(createElement(UseCasePage, { useCase: stopwatch, locale: "ja" }));
    const c152 = japaneseSellersFor(stopwatch.featured).find(seller => seller.product.includes("M5STACK-C152"));
    expect(c152).toMatchObject({ inStock: false, priceJpy: 8404 });
    expect(c152?.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(html).toContain(`在庫切れ（${japaneseDate(c152!.checked)}確認）`);
    expect(html).not.toContain("2026年12月11日確認）。在庫は");
  });

  it("the Japanese index shows the yen price for boards sold in Japan", () => {
    const html = renderToStaticMarkup(createElement(UsesIndex, { locale: "ja" }));
    for (const useCase of USE_CASES) {
      const [first] = japaneseSellersFor(useCase.featured);
      if (first) expect(html, useCase.slug).toContain(yen(first.priceJpy));
    }
  });
});
