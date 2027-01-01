import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { BuildExperience } from "@/components/BuildExperience";
import { BoardBuyLinks } from "../site/app/ja/muse/[slug]/BoardBuyLinks";
import JapaneseBuild from "../site/app/ja/build/[deviceId]/page";
import { RequestedBoard } from "@/components/GadgetPlanner";
import { StopwatchGuide } from "@/components/stopwatch/StopwatchGuide";
import { UseCasePage } from "@/components/uses/UseCasePage";
import { BenchPartLink } from "@/components/bench/BenchMedia";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { USE_CASES } from "@/lib/uses";
import { buildReverseEngineeringTitle, getReverseEngineeringExample } from "@/lib/reverse-engineering-pages";

vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, prefetch: () => {} }),
  usePathname: () => "/build/raspberry-pi-5",
  useSearchParams: () => new URLSearchParams(),
}));
const id = "raspberry-pi-5";

describe("search landing pages", () => {
  it.each(["ja", "en"])("lets the reader check the suffix and save the right plan before a full-size render (%s)", async locale => {
    for (const deviceId of ["waveshare-esp32-s3-touch-amoled-1-75c", "waveshare-esp32-s3-touch-amoled-1-75", "raspberry-pi-zero-2w"]) {
      const html = renderToStaticMarkup(locale === "ja"
        ? await JapaneseBuild({ params: Promise.resolve({ deviceId }) })
        : createElement(BuildExperience, { plan: buildPlanForDevice(deviceId)! }));
      const action = locale === "ja" ? "製作記録を作成する" : "Start this build";
      const pos = html.indexOf(action);
      expect(pos).toBeGreaterThan(0);
      expect(html.lastIndexOf(action)).toBe(pos);
      expect(pos).toBeLessThan(html.indexOf("/gallery#view=" + deviceId));
      if (deviceId.startsWith("waveshare-")) {
        expect(html.indexOf('data-model-check=')).toBeGreaterThan(0);
        expect(html.indexOf('data-model-check=')).toBeLessThan(pos);
        if (locale === "ja") expect(html.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1]).not.toContain("(round)");
      }
    }
  });
  it.each(["ja", "en"])("lets readers preview and share the public build and attributes each store link (%s)", async locale => {
    const html = renderToStaticMarkup(locale === "ja" ? await JapaneseBuild({ params: Promise.resolve({ deviceId: id }) }) :
      createElement(BuildExperience, { plan: buildPlanForDevice(id)! }));
    const sellers = html.match(/<a [^>]*href="https:\/\/www\.(?:amazon\.com|raspberrypi\.com)\/(?:products\/|s\?)[^>]*>/g) ?? [];
    expect(sellers.length).toBeGreaterThan(1);
    for (const link of sellers) expect(link).toContain('data-shop-device="raspberry-pi-5"');
    expect(html).toContain('data-public-share="build"');
  });

  it.each(["ja", "en"] as const)("lets the StopWatch customer share the board itself in %s", locale => {
    const html = renderToStaticMarkup(createElement(StopwatchGuide, { locale }));
    expect(html).toContain('data-public-share="muse"');
  });

  it("marks board, bench and project seller links with the same public product ID", () => {
    const html = renderToStaticMarkup(createElement(BoardBuyLinks, { deviceId: "m5stack-sticks3", priceLabel: null, buyUrl: "https://shop.m5stack.com/test" }));
    expect(html.match(/data-shop-device="m5stack-sticks3"/g)?.length).toBeGreaterThan(1);
    expect(renderToStaticMarkup(createElement(BenchPartLink, { slug: "sample", device: id, label: "Check seller", href: "https://www.raspberrypi.com/products/raspberry-pi-5/" }))).toContain('data-shop-device="raspberry-pi-5"');
    const project = USE_CASES.find(item => item.slug === "muse-stopwatch")!;
    const page = renderToStaticMarkup(createElement(UseCasePage, { useCase: project, locale: "ja" }));
    const buy = page.match(/<a [^>]*data-uses-cta="buy"[^>]*>/g) ?? [];
    expect(buy.length).toBeGreaterThan(0);
    for (const a of buy) expect(a).toContain('data-shop-device="m5stack-stopwatch"');
  });

  it("offers the Japanese reader a direct choice between a stationary CoreS3 and Stack-Chan", () => {
    const project = USE_CASES.find(item => item.slug === "desk-buddy")!;
    const html = renderToStaticMarkup(createElement(UseCasePage, { useCase: project, locale: "ja" }));
    expect(project.metaTitle.ja).toMatch(/Muse.*スタックチャン|スタックチャン.*Muse/);
    expect(html).toContain('href="/ja/muse/stackchan"');
    expect(html).toContain("K151");
    expect(html).toContain("CoreS3単体");
  });

  it("names the public Echo Dot Assist project in its search result title", () => {
    expect(buildReverseEngineeringTitle(getReverseEngineeringExample("echo-dot-and-echo-2-local-assist")!)).toMatch(/^Echo Dot Assist.*Home Assistant/);
  });

  it.each([true, false])("offers the exact named board before alternatives (ja=%s)", ja => {
    const device = "m5stack-sticks3";
    const board = { device_id: device, name: "M5Stack StickS3", selected: false, stock: null,
      build_page_url: "/build/" + device, build_page_url_ja: "/ja/build/" + device };
    const html = renderToStaticMarkup(createElement(RequestedBoard, { ja, board, onUseBoard: () => {} }));
    expect(html).toContain('data-named-board="m5stack-sticks3"');
    expect(html).toContain('data-choose-board="m5stack-sticks3"');
    expect(html).toContain(ja ? "M5Stack StickS3を使う" : "Use M5Stack StickS3");
    expect(html).toContain(ja ? "別の機種" : "different board");
    expect(html).not.toContain('type="submit"');
    const readOnly = renderToStaticMarkup(createElement(RequestedBoard, { ja, board }));
    expect(readOnly).not.toContain('data-choose-board');
  });

  it("links to the model the person named even if the first pick is a substitute", () => {
    const board = { device_id: id, name: "Raspberry Pi 5", selected: false, stock: null, build_page_url: "/build/" + id, build_page_url_ja: "/ja/build/" + id };
    const html = renderToStaticMarkup(createElement(RequestedBoard, { ja: true, board }));
    expect(html).toContain('href="/ja/build/raspberry-pi-5"');
    expect(html).toContain("別の機種");
    expect(html).not.toContain('type="submit"');
  });
});
