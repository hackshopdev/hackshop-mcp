import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { readFileSync } from "node:fs";
import { StopwatchGuide } from "@/components/stopwatch/StopwatchGuide";
import { StockPill } from "@/components/StockPill";
import { RequestedBoard } from "@/components/GadgetPlanner";
import { BoardBuyLinks } from "../site/app/ja/muse/[slug]/BoardBuyLinks";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { boardPath } from "@/lib/board-slugs";
import { japaneseListText, japaneseShoppingList } from "@/lib/japanese/shopping-list";
import { JAPANESE_SELLERS, japaneseDate, japaneseSellersFor, japaneseBuildPrompt, yen } from "@/lib/japanese-sellers";
import type { Stock } from "@/lib/ui/stock";

vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, prefetch: () => {} }),
  usePathname: () => "/ja/muse/stopwatch",
  useSearchParams: () => new URLSearchParams(),
}));

const devices: { id: string; buy_url?: string; stock?: Stock }[] = JSON.parse(readFileSync("catalog.json", "utf8"));
const dates = devices.filter(row => row.stock);
const stick = "m5stack-sticks3";

describe("Which shop and which box?", () => {
  it.each(dates)("labels the catalog warning with the actual seller for $id", row => {
    const domain = new URL(row.buy_url!).hostname.replace(/^(www|shop)\./, "").split(".")[0];
    for (const ja of [true, false]) {
      const html = renderToStaticMarkup(createElement(StockPill, { stock: row.stock, deviceId: row.id, ja }));
      expect(html.toLowerCase()).toContain(domain);
      expect(html).toContain(row.stock!.checked);
    }
  });
  const board = (id: string) => ({
    name: id, device_id: id, selected: false, stock: devices.find(d => d.id === id)!.stock ?? null,
    build_page_url: "/build/" + id, build_page_url_ja: "/ja/build/" + id,
  });
  it("does not treat the M5Stack store check as a Japan-wide shortage", () => {
    const html = renderToStaticMarkup(createElement(RequestedBoard, { ja: true, board: board(stick) }));
    expect(html).toContain("M5Stack");
    expect(html).toContain("在庫切れ");
    expect(html).toContain("スイッチサイエンス");
    expect(html).toContain("在庫あり");
    expect(html).toContain('href="/ja/muse/sticks3#where-to-buy"');
    const en = renderToStaticMarkup(createElement(RequestedBoard, { ja: false, board: board(stick) }));
    expect(en).toContain("M5Stack");
    expect(en).not.toContain("国内");
    expect(en).not.toContain("¥");
  });
  const local = [...new Set(JAPANESE_SELLERS.map(entry => entry.deviceId))].filter(id => boardPath(id));
  it.each(local)("links each checked Japanese offer to the same device, price and date (%s)", id => {
    const html = renderToStaticMarkup(createElement(RequestedBoard, { ja: true, board: board(id) }));
    const offer = japaneseSellersFor(id)[0];
    const stopwatch = id === "m5stack-stopwatch";
    const section = stopwatch ? "buy" : "where-to-buy";
    const target = renderToStaticMarkup(stopwatch
      ? createElement(StopwatchGuide, { locale: "ja" })
      : createElement(BoardBuyLinks, { deviceId: id, buyUrl: null, priceLabel: null }));
    expect(html).toContain('href="/ja' + boardPath(id) + '#' + section + '"');
    expect(target).toContain('id="' + section + '"');
    for (const s of [offer.seller, offer.product, yen(offer.priceJpy), japaneseDate(offer.checked), offer.inStock ? "在庫あり" : "在庫切れ"]) {
      expect(html).toContain(s);
      if (!stopwatch || s !== offer.product) expect(target).toContain(s);
    }
    expect(html).not.toContain(offer.url);
    expect(target).toContain(offer.url.replaceAll("&", "&amp;"));
  });
  it("keeps unsupported local pricing absent", () => {
    const id = "freenove-fnk0104b";
    expect(renderToStaticMarkup(createElement(RequestedBoard, { ja: true, board: board(id) }))).not.toContain("#where-to-buy");
  });
  it.each([
    ["m5stack-stackchan", "K151）", "K151-R"],
    ["raspberry-pi-zero-2w", "Zero 2 W", "Zero 2 WH"],
  ])("keeps different packages out of default pricing and labels them when copied (%s)", (id, model, variant) => {
    const plan = buildPlanForDevice(id)!;
    const list = japaneseShoppingList(plan);
    const offers = list.items.find(item => item.kind === "board")!.offers;
    expect(offers[0].product).toContain(model);
    expect(offers[0].product).not.toContain(variant);
    expect(offers[1].product).toContain(variant);
    expect(list.totalJpy).toBeNull();
    const summary = renderToStaticMarkup(createElement(RequestedBoard, { ja: true, board: board(id) }));
    expect(summary).not.toContain(variant);
    const copied = japaneseListText(plan);
    expect(copied).not.toContain("必須部品の合計");
    for (const s of [copied, japaneseBuildPrompt(plan.device_id, id),
      renderToStaticMarkup(createElement(BoardBuyLinks, { deviceId: id, buyUrl: null, priceLabel: null }))]) {
      expect(s).toContain("別仕様");
      expect(s.indexOf(variant)).toBeGreaterThan(s.indexOf("別仕様"));
      expect(s.indexOf("別仕様")).toBeGreaterThan(s.indexOf(model));
    }
  });
});
