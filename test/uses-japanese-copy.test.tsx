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
import { USE_CASES } from "../site/lib/uses";

describe("Japanese copy on /ja/uses", () => {
  it("drops the awkward phrasings found in review", () => {
    const data = readFileSync("site/lib/uses/data.ts", "utf8");
    for (const phrase of [
      "コマンド1回の書き込みで完了します",
      "本体のUSB経由でのコマンド1回",
      "動く顔とプッシュトゥトークで。",
      "小さな端末が起きて知らせます",
      "状況のテキスト",
      "コミュニティのHey Museを経由したMuse",
    ]) {
      expect(data, phrase).not.toContain(phrase);
    }
  });

  it("never mixes an English period into a Japanese label", () => {
    for (const useCase of USE_CASES) {
      const html = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale: "ja" }));
      expect(html, useCase.slug).not.toMatch(/向け\.<\/strong>/);
      expect(html, useCase.slug).toMatch(/向け：<\/strong>/);
    }
  });
});

it("distinguishes a DIY SDK build from Meta's Charm and connects the setup and battery guides", () => {
  const useCase = USE_CASES.find((item) => item.slug === "ai-charm")!;
  expect(useCase.metaTitle.ja).toMatch(/Muse Charm.*自作/);
  const page = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale: "ja" }));
  expect(page.includes("Metaの純正品「Muse Charm」")).toBe(true);
  expect(page.includes('href="/ja/resources/muse-gadgets-hajimekata"')).toBe(true);
  expect(page.includes('href="/ja/resources/muse-battery-shouhi"')).toBe(true);
});

it("clarifies the DIY scope before offering to save and distinguishes both round Waveshare models", () => {
  const useCase = USE_CASES.find(row => row.slug === "ai-charm")!;
  const page = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale: "ja" }));
  const intro = page.split("<h1>")[1].split("<button")[0];
  expect(intro).toContain("Muse Charm");
  expect(intro).toContain("1.75C");
  expect(intro).toContain("自作");
  expect(page).toContain('href="/ja/build/waveshare-esp32-s3-touch-amoled-1-75"');
  expect(page).toContain('href="/ja/build/waveshare-esp32-s3-touch-amoled-1-75c"');
  expect(page).toContain('href="https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md"');
  expect(page).not.toContain("Museの全機能");
});
