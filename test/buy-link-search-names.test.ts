import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ebayQueryFor, searchName } from "../src/build-plan/buy-links.js";
import { buildReverseEngineeringSearchLinks } from "../site/lib/reverse-engineering-pages";
import { buildPlanForDevice } from "../site/lib/build-plan-data";
import { japaneseListText, japaneseShoppingList } from "../site/lib/japanese/shopping-list";

const examples = JSON.parse(readFileSync(new URL("../reverse-engineering-examples.json", import.meta.url), "utf8"));
const ebay = (id: string) =>
  buildReverseEngineeringSearchLinks(examples.find((entry: { id: string }) => entry.id === id)).find((link) => link.url.includes("ebay.com"));

describe("shop search names", () => {
  it.each([
    ["m5stack-core2-v1-0", "v1.0", "v1.1"],
    ["anbernic-rg35xx", "RG35XX", "2024"],
  ])("keeps %s separate from incompatible seller results", (id, wanted, avoid) => {
    const plan = buildPlanForDevice(id)!;
    const product = plan.parts[0];
    const used = new URL(product.search_url!).searchParams.get("_nkw");
    expect(used).toContain(wanted);
    expect(used).toContain("-" + avoid);
    expect(product.note).toContain(avoid);
    const japanese = new URL(japaneseShoppingList(plan).items[0].searchUrl!).searchParams.get("k");
    expect(japanese).toContain(wanted);
    expect(japanese).not.toContain("-" + avoid);
    expect(japaneseListText(plan)).toContain(avoid);
  });
  it("drops bracketed notes but keeps what tells two models apart", () => {
    expect(searchName("NVIDIA Jetson Nano Developer Kit (4GB, discontinued)")).toBe("NVIDIA Jetson Nano Developer Kit");
    expect(searchName("Amazon Echo Show 5 (2nd Generation, 2021)")).toBe("Amazon Echo Show 5 2nd Generation");
    expect(searchName("Samsung Galaxy S9 (Exynos)")).toBe("Samsung Galaxy S9 Exynos");
    expect(searchName("Philips Hue White and Color Ambiance A19 (Gen 1/2)")).toBe("Philips Hue White and Color Ambiance A19");
  });

  it("searches for the exact round Waveshare board, not its older sibling", () => {
    expect(ebayQueryFor("waveshare-esp32-s3-touch-amoled-1-75c", "")).toContain("1.75C");
  });

  it("names the exact teardown model, and offers no search where there is no one device", () => {
    expect(decodeURIComponent(ebay("skylight-calendar-15-local-dashboard")!.url)).toContain("Skylight Calendar 150-CAL");
    expect(decodeURIComponent(ebay("echo-dot-3rd-gen-localdot-board")!.url)).toContain("Echo Dot 3rd generation");
    expect(ebay("apartment-iot-3d-menu-demo")).toBeUndefined();
  });

  it("only overrides searches for teardowns that exist", () => {
    const source = readFileSync(new URL("../site/lib/reverse-engineering-pages.ts", import.meta.url), "utf8");
    const block = source.slice(source.indexOf("const SEARCH_QUERIES"), source.indexOf("export function buildReverseEngineeringSearchLinks"));
    const ids = new Set(examples.map((entry: { id: string }) => entry.id));
    for (const [, id] of block.matchAll(/^ {2}"([^"]+)":/gm)) expect(ids.has(id), id).toBe(true);
  });
});
