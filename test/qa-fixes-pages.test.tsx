import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("../site/node_modules/next/navigation.js", () => ({
  useRouter: () => ({ push: () => {}, replace: () => {}, prefetch: () => {} }),
  usePathname: () => "/muse/stopwatch",
  useSearchParams: () => new URLSearchParams(),
}));
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { BoardBuyLinks } from "../site/app/ja/muse/[slug]/BoardBuyLinks";
import { AgentPageBar } from "../site/components/AgentPageBar";
import { EagerImage } from "../site/components/renders/EagerImage";
import { StopwatchGuide, STOPWATCH_PRICE_CHECKED } from "../site/components/stopwatch/StopwatchGuide";
import { STOPWATCH_RUNNING, StopwatchRunning } from "../site/components/stopwatch/StopwatchRunning";
import { allBoardSlugs, deviceIdForSlug } from "../site/lib/board-slugs";
import { deviceTitle } from "../site/lib/device-reference";
import { JAPANESE_SELLERS, japaneseBuildPrompt } from "../site/lib/japanese-sellers";
import { getMusePageData } from "../site/lib/muse-page";

type Device = { id: string; name: string; notes: string; buy_url?: string; est_used_price_usd_min?: number; est_used_price_usd_max?: number };
const catalog: Device[] = JSON.parse(readFileSync("site/catalog.json", "utf8"));
const byId = (id: string) => catalog.find((d) => d.id === id)!;
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const museRows = () => {
  const data = getMusePageData();
  return [...data.esp32.boards, ...data.linux.officialBoards, ...data.linux.possibleBoards];
};

describe("Japanese board pages: where to buy", () => {
  const jaSlugs = allBoardSlugs().filter((slug) => slug !== "stopwatch");

  it("shows a seller link on every board that has one in the catalog or a verified Japanese shop", () => {
    let withSeller = 0;
    for (const slug of jaSlugs) {
      const row = museRows().find((r) => r.device.id === deviceIdForSlug(slug))!;
      const domestic = JAPANESE_SELLERS.filter((s) => s.deviceId === row.device.id);
      const markup = html(createElement(BoardBuyLinks, { deviceId: row.device.id, buyUrl: row.device.buy_url ?? null, priceLabel: row.priceLabel }));
      if (!row.device.buy_url && domestic.length === 0) {
        expect(markup, slug).toBe("");
        continue;
      }
      withSeller++;
      if (row.device.buy_url) {
        expect(markup, slug).toContain(`href="${row.device.buy_url.replace(/&/g, "&amp;")}"`);
        expect(markup, slug).toContain("米ドル表示・海外ショップ");
      }
      for (const shop of domestic) expect(markup, slug).toContain(shop.url.replace(/&/g, "&amp;"));
    }
    expect(withSeller).toBeGreaterThanOrEqual(22);
  });

  it("labels Japanese shop prices in yen with stock and check date", () => {
    const markup = html(createElement(BoardBuyLinks, { deviceId: "m5stack-sticks3", buyUrl: byId("m5stack-sticks3").buy_url!, priceLabel: "$21.50" }));
    expect(markup).toContain("秋月電子通商");
    expect(markup).toContain("¥4,900");
    expect(markup).toContain("在庫あり");
    expect(markup).toContain("2026年12月15日確認");
    expect(markup).toContain("US$21.50（米ドル）");
  });

  it("records only verified Japanese sellers for real catalog boards", () => {
    for (const shop of JAPANESE_SELLERS) {
      expect(byId(shop.deviceId), shop.deviceId).toBeTruthy();
      expect(shop.url).toMatch(/^https:\/\/(akizukidenshi\.com|www\.switch-science\.com|www\.sengoku\.co\.jp)\//);
      expect(shop.priceJpy).toBeGreaterThan(0);
      expect(shop.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("gives Japanese boards the same agent buttons as English ones", () => {
    const page = readFileSync("site/app/ja/muse/[slug]/page.tsx", "utf8");
    expect(page).toMatch(/<StartBuildButton[^>]*locale="ja"/);
    expect(page).toMatch(/<TellMyAgent[^>]*locale="ja"/);
    expect(page).toMatch(/<AgentPageBar[^>]*locale="ja"/);
    const bar = html(createElement(AgentPageBar, { title: "M5Stack StickS3", pageUrl: "/ja/muse/sticks3", surface: "board_page_ja", locale: "ja", prompt: japaneseBuildPrompt("M5Stack StickS3", "m5stack-sticks3") }));
    expect(bar).toContain("依頼文をコピー");
    expect(bar).toContain("URLをコピー");
    expect(bar).toContain('href="/ja#use-with-your-agent"');
    expect(japaneseBuildPrompt("M5Stack StickS3", "m5stack-sticks3")).toContain("https://www.hackshop.dev/build/m5stack-sticks3/build.md");
  });
});

describe("StopWatch page", () => {
  for (const locale of ["en", "ja"] as const) {
    it(`puts price and buy link right under the title (${locale})`, () => {
      const markup = html(createElement(StopwatchGuide, { locale }));
      const tagline = markup.indexOf("</h2>");
      const buy = markup.indexOf('id="buy"');
      const quickstart = markup.indexOf('id="quickstart"');
      expect(buy).toBeGreaterThan(markup.indexOf("<h1"));
      expect(buy).toBeGreaterThan(tagline);
      expect(buy).toBeLessThan(quickstart);
      const box = markup.slice(buy, markup.indexOf("</div>", buy));
      expect(box).toContain("https://shop.m5stack.com/products/m5stack-stopwatch-dev-kit-esp32-s3");
      expect(box).toContain(locale === "ja" ? "¥8,404" : "$45");
      if (locale === "ja") {
        expect(box).toContain("https://www.switch-science.com/products/11200");
        expect(box).toContain("在庫切れ");
        expect(box).toContain("米ドル表示・海外ショップ");
      }
      expect(markup).toContain('id="see-it-running"');
      expect(markup).not.toContain("Dec 11, 2026");
    });
  }

  it("credits real maker posts with text links only", () => {
    const markup = html(createElement(StopwatchRunning, { locale: "en" }));
    expect(markup).toContain("https://x.com/AILogDev/status/2132448166549377482");
    expect(markup).toContain("https://x.com/shimokura_vio/status/2130897411883294847");
    expect(markup).not.toMatch(/<img|<video|<iframe/);
    expect(STOPWATCH_RUNNING.length).toBeGreaterThanOrEqual(3);
  });

  it("matches the catalog's check date", () => {
    expect(byId("m5stack-stopwatch").notes).toContain(`$45 on ${STOPWATCH_PRICE_CHECKED}`);
  });
});

describe("prices agree everywhere", () => {
  it("uses M5Stack's exact prices for CoreS3 and StickS3", () => {
    expect(byId("m5stack-cores3")).toMatchObject({ est_used_price_usd_min: 59.9, est_used_price_usd_max: 59.9 });
    expect(byId("m5stack-cores3").notes).toContain("$59.90 on 2026-12-22");
    expect(byId("m5stack-sticks3")).toMatchObject({ est_used_price_usd_min: 21.5, est_used_price_usd_max: 21.5 });
    const rows = museRows();
    expect(rows.find((r) => r.device.id === "m5stack-cores3")!.priceLabel).toBe("$59.90");
    expect(rows.find((r) => r.device.id === "m5stack-sticks3")!.priceLabel).toBe("$21.50");
    expect(readFileSync("site/catalog.json", "utf8")).toBe(readFileSync("catalog.json", "utf8"));
  });
});

describe("smaller QA fixes", () => {
  it("gives the two Wyze Cam v2 records distinct titles", () => {
    const a = byId("wyze-cam-v2"), b = byId("wyze-cam-v2-dafang-hacks");
    expect(a.name).not.toBe(b.name);
    for (const locale of ["en", "ja"] as const) expect(deviceTitle(a, locale)).not.toBe(deviceTitle(b, locale));
  });

  it("keeps hero images eager without React preload hints", () => {
    const markup = html(createElement(EagerImage, { src: "/x.webp", alt: "", fetchPriority: "high" }));
    expect(markup).toMatch(/^<picture style="display:contents"><img/);
    for (const file of ["site/components/renders/RenderHero.tsx", "site/components/editorial/CollectionCover.tsx", "site/components/device-feedback/DeviceReference.tsx", "site/components/stopwatch/StopwatchGuide.tsx"]) {
      expect(readFileSync(file, "utf8"), file).toContain("<EagerImage");
    }
  });

  it("links Japanese ideas to /ja?idea= without a redirect hop", () => {
    for (const file of ["site/app/ja/ideas/UtilitiesIdeaCard.tsx", "site/app/ja/templates/page.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toContain("/ja/?idea");
      expect(source).not.toContain('"/ja" + buildThisHref');
    }
  });
});
