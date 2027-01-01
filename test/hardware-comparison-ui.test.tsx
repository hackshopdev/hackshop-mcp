import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { ComparisonCostRows } from "@/components/directory/ComparisonCost";
import { directoryEntries } from "@/lib/core/directory";
import { hardwareComparison } from "@/lib/core/hardware-comparison";
import { buildPlanForDevice } from "@/lib/build-plan-data";

const watch = "m5stack-stopwatch";
const robot = "m5stack-stackchan";
const card = "m5stack-cardputer-adv";
const oldCard = "m5stack-cardputer-v1-1";
function markup(ids: string[], language: "en" | "ja", market: "USD" | "JPY", owned: string[] = []) {
  const rows = ids.map(id => hardwareComparison(directoryEntries().find(item => item.id === id)!, buildPlanForDevice(id), owned));
  return renderToStaticMarkup(createElement("table", {}, createElement("tbody", {}, createElement(ComparisonCostRows, {
    rows, market, locale: language, edit: () => {},
  }))));
}

describe("side-by-side parts view", () => {
  it("names the exact variant, totals and optional parts, with a separate reference column", () => {
    const html = markup([card, oldCard, robot], "en", "USD");
    expect(html).toContain("Estimated parts");
    expect(html).toContain("$39.85");
    expect(html).toContain("Reference only");
    expect(html).toContain("K132-V11");
    expect(html).toContain("K132-ADV");
    expect(html).toContain("$99.00–$108.95");
    expect(html).toContain("if the included cable cannot transfer data");
    expect(html).toContain("Optional · excluded");
    expect(html).toContain("2027-01-01");
    expect(html).not.toContain("¥");
    expect(html).not.toContain("data-part-key=\"m5stack-cardputer-v1-1/part-");
  });

  it("computes a partial subtotal in yen when the exact model is unavailable there", () => {
    const html = markup([watch, card], "ja", "JPY");
    expect(html).toContain("判明分の小計");
    expect(html).toContain('data-estimate="partial"');
    expect(html).toContain("<strong>本体価格を要確認</strong>");
    expect(html).not.toContain("<strong>¥130</strong>");
    expect(html).toContain("確認時は在庫切れ");
    expect(html).toContain("¥130");
    expect(html).toContain("¥6,466");
    expect(html).toContain("スイッチサイエンス");
    expect(html).toContain("持っている");
    expect(html).toContain("USB-C データケーブル");
    const kit = markup([robot, card], "ja", "JPY");
    expect(kit).toContain("K151にはA–Cケーブルが付属します");
    expect(kit).not.toContain("判明分の小計 ¥130");
    expect(html).not.toContain("¥8,534");
    expect(html).not.toContain("$");
  });

  it("distinguishes discontinued hardware from temporary stock gaps", () => {
    const ids = ["m5stack-sticks3", "m5stack-stickc-plus2"];
    const en = markup(ids, "en", "USD"), ja = markup(ids, "ja", "USD");
    expect(en).toContain("Sold out when checked");
    expect(en).toContain("Discontinued");
    expect(ja).toContain("確認時は在庫切れ");
    expect(ja).toContain("生産終了");
  });

  it("retains user language across markets and supports a temporary have-it scenario", () => {
    const board = markup([watch, card], "ja", "USD", [watch]);
    expect(board).toContain("必須部品の目安");
    expect(board).toContain('data-part-key="m5stack-stopwatch" checked=""');
    expect(board).toContain("あと1点");
    expect(board).toContain("$9.95");
    expect(board).not.toContain("$54.95");
    expect(board).not.toContain("¥");
    const jp = markup([card, oldCard, watch], "en", "JPY");
    expect(jp).toContain("Known subtotal");
    expect(jp).toContain("Check device price");
    expect(jp).toContain("¥6,466");
    expect(jp).toContain("Check price");
  });
});
