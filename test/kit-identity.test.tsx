import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import JapaneseArticle from "../site/app/ja/reverse-engineering/[slug]/page";
import Article from "../site/app/(en)/reverse-engineering/[slug]/page";
import { loadCatalog } from "@/lib/catalog";
import { storeBoards } from "@/lib/store";
import { createElement } from "../site/node_modules/react";
import { HardwareParts } from "@/components/japanese/HardwareUI";
import { wallItems } from "@/lib/gadget-wall";
import { buildPlanForDevice, buildPlanForProject } from "@/lib/build-plan-data";
import { japaneseListText, japaneseShoppingList } from "@/lib/japanese/shopping-list";
import { createProjectFromPlan, shoppingListText } from "@/lib/projects/build";
import { matchingBuild } from "@/lib/ui/project-summary";

vi.mock("../site/node_modules/next/navigation.js", async original => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {} }),
  usePathname: () => "/reverse-engineering/m5stack-stackchan-muse-body",
  useSearchParams: () => new URLSearchParams(),
}));

describe("identified manufacturer offers", () => {
  it.each([
    ["m5stack-stackchan", "https://shop.m5stack.com/products/stackchan-kawaii-co-created-open-source-ai-desktop-robot", "K151"],
    ["seeed-reterminal-e1003", "https://www.seeedstudio.com/reTerminal-E1003-p-6731.html", "100090602"],
    ["seeed-xiao-nrf54l15-sense", "https://www.seeedstudio.com/XIAO-nRF54L15-Sense-p-6494.html", "101991422"],
  ])("uses the verified %s listing in web, saved lists and agent plans", (id, url, sku) => {
    const device = loadCatalog().devices.find(d => d.id === id)!;
    const plan = buildPlanForDevice(id)!;
    const board = plan.parts.find(p => p.kind === "board")!;
    expect(device.buy_url).toBe(url);
    expect(board.buy_url).toBe(url);
    expect(board.search_url).toBeNull();
    expect(shoppingListText(plan)).toContain(url);
    expect(shoppingListText(plan)).toContain(sku);
    const overseas = japaneseShoppingList(plan).items.find(item => item.kind === "board");
    expect(overseas?.overseasUrl).toBe(url);
    const copy = japaneseListText(plan);
    expect(copy).toContain(sku);
    if (!overseas!.offers.some(offer => offer.inStock)) expect(copy).toContain(url);
    expect(wallItems("en").find(r => r.id === id)!.buy.href.split("?")[0]).toBe(url);
    expect(JSON.stringify(plan.shopping_list)).toContain(url);
  });

  it("dates a newly priced board separately from the rest of the parts", () => {
    const id = "seeed-reterminal-e1003";
    const plan = buildPlanForDevice(id)!;
    const d = loadCatalog().devices.find(item => item.id === id)!.price_checked;
    expect(d).toBeTruthy();
    expect(plan.shopping_list.board_price_checked).toBe(d);
    expect(storeBoards().find(row => row.device_id === id)?.board_price_checked).toBe(d);
    const html = renderToStaticMarkup(createElement(HardwareParts, { plan }));
    expect(html).toContain("本体価格");
    expect(html).toContain(d);
  });

  it("distinguishes a panel from SDK support, a mic from a test tone and the Watcher editions", () => {
    const paper = buildPlanForDevice("seeed-reterminal-e1003")!;
    expect(shoppingListText(paper)).toMatch(/touch.*Muse.*touch/i);
    expect(japaneseListText(paper)).toMatch(/タッチ.*Muse.*タッチ/);
    expect(shoppingListText(buildPlanForDevice("seeed-xiao-nrf54l15-sense")!)).toMatch(/Sense.*microphone/);
    expect(shoppingListText(buildPlanForDevice("seeed-sensecap-watcher")!)).toMatch(/AI Vision.*XiaoZhi/);
  });
});

const slug = "m5stack-stackchan-muse-body";
const source = "start_top:" + slug;
const deviceId = "m5stack-stackchan";
describe("StackChan article to build", () => {
  it.each(["en", "ja"] as const)("leads with the actual kit and a safe next step in %s", async locale => {
    const ja = locale === "ja";
    const Page = ja ? JapaneseArticle : Article;
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ slug }) }));
    const afterTitle = html.split("</h1>").at(-1)!;
    const offer = afterTitle.split('data-start-here="top"')[1]?.split("</section>")[0] ?? "";
    expect(offer).toContain("K151");
    expect(offer).toContain("CoreS3");
    expect(offer).toContain(ja ? "バックアップ" : "back up");
    expect(offer).toContain(ja ? "保存" : "Save");
    expect(afterTitle).toContain("make-this-library_page");
    if (ja) expect(afterTitle).toContain("<figure");
    expect(offer).toContain('href="' + (ja ? "/ja" : "") + '/build/m5stack-stackchan"');
    expect(offer).toContain('href="' + (ja ? "/ja/resources/stackchan-muse" : "/muse/stackchan") + '"');
    expect(afterTitle.indexOf('data-start-here="top"')).toBeLessThan(afterTitle.indexOf("make-this-library_page"));
    expect((afterTitle.match(/data-start-here="top"/g) ?? [])).toHaveLength(1);
    if (ja) expect(afterTitle.indexOf('data-start-here="top"')).toBeLessThan(afterTitle.indexOf("<figure"));
  });
  it("reuses the unfinished hardware checklist across both articles but keeps a custom idea separate", () => {
    const plan = buildPlanForProject(deviceId, source, "ja")!;
    const project = createProjectFromPlan({ plan, source });
    for (const other of ["device_page", "start_end:stackchan-muse", "ja_build"]) {
      expect(matchingBuild([project], { plan, source: other })).toBeTruthy();
      expect(matchingBuild([{ ...project, idea: "Custom" }], { plan, source: other })).toBeNull();
    }
  });
});
