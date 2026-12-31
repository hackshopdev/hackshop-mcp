import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import MusePage from "../site/app/(en)/muse/page";
import BoardPage from "../site/app/(en)/muse/[slug]/page";
import JapaneseBoardPage from "../site/app/ja/muse/[slug]/page";
import JapaneseStopwatch from "../site/app/ja/muse/stopwatch/page";
import { BoardTable, BoardCard } from "@/components/muse/BoardCompare";
import { allBoardSlugs, boardPath, boardSlug, deviceIdForSlug } from "@/lib/board-slugs";
import { buildPlanForDevice } from "@/lib/build-plan-data";
import { getMusePageData } from "@/lib/muse-page";
import { StoreCard } from "@/components/store/StoreCard";
import { storeBoard, storeBoards, type StoreBoard } from "@/lib/store";
import { japaneseDate, japaneseSellersFor, amazonJapanFrom } from "@/lib/japanese-sellers";
import { affiliateUrl, ebayNewestUrl } from "@/lib/build-plan/buy-links";

vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, prefetch: () => {} }),
  usePathname: () => "/muse",
  useSearchParams: () => new URLSearchParams(),
}));

const data = getMusePageData();
const rows = data.esp32.boards;

describe.each(["en", "ja"] as const)("Muse comparison (%s)", locale => {
  const base = locale === "ja" ? "/ja" : "";
  const renderTable = (row: typeof rows[number]) => renderToStaticMarkup(
    createElement(BoardTable, { rows: [row], totals: new Map(), locale }),
  );

  it("matches each catalog model to its exact board page or build plan in both layouts", () => {
    for (const row of rows) {
      const id = row.device.id;
      const expected = base + (boardPath(id) ?? "/build/" + id);
      const card = renderToStaticMarkup(createElement(BoardCard, { row, locale, total: null }));
      expect(renderTable(row).includes('href="' + expected + '"'), id).toBe(true);
      expect(card.includes('href="' + expected + '"'), id).toBe(true);
      expect(card.includes('href="' + base + '/build/' + id + '"'), id).toBe(true);
    }
  });

  it("shows temperature / humidity only instead of reporting no sensors", () => {
    for (const row of rows.filter(r => r.board.features.air_sensors === "temperature-humidity")) {
      const table = renderTable(row);
      expect(table.includes(locale === "ja" ? "温湿度" : "Temperature and humidity"), row.device.id).toBe(true);
    }
  });

  it("jumps directly to the matching stand files, even inside a details element", () => {
    for (const row of rows.filter(r => r.printables.length)) {
      const card = renderToStaticMarkup(createElement(BoardCard, { row, locale, total: null }));
      const target = "stand-" + row.device.id;
      expect(renderTable(row).includes('href="#' + target + '"'), target).toBe(true);
      expect(card.includes('id="' + target + '"'), target).toBe(true);
      expect(card.includes('href="' + row.printables[0].urls.stl + '"'), target).toBe(true);
    }
  });
});

it("links official Raspberry Pi boards and community mini PCs from the Linux reference", () => {
  const html = renderToStaticMarkup(createElement(MusePage));
  for (const { device } of [...data.linux.officialBoards, ...data.linux.possibleBoards]) {
    expect(html.includes('href="' + (boardPath(device.id) ?? '/build/' + device.id) + '"'), device.id).toBe(true);
  }
});

it("keeps each public slug, profile, store anchor and build on the selected device", async () => {
  for (const slug of allBoardSlugs()) {
    const id = deviceIdForSlug(slug)!;
    expect(boardSlug(id)).toBe(slug);
    expect(storeBoard(id)?.slug).toBe(slug);
    expect(buildPlanForDevice(id)?.device_id).toBe(id);
    const props = { params: Promise.resolve({ slug }) };
    const en = renderToStaticMarkup(await BoardPage(props));
    const ja = renderToStaticMarkup(slug === "stopwatch" ? createElement(JapaneseStopwatch) : await JapaneseBoardPage(props));
    for (const [root, html] of [["", en], ["/ja", ja]]) {
      expect(html.includes('href="' + root + '/build/' + id + '"'), id).toBe(true);
      expect(html.includes('href="' + root + '/devices/' + id + '#reviews"'), id).toBe(true);
      expect(html.includes('href="' + root + '/gallery#view=' + id + '"'), id).toBe(true);
    }
  }
});

it("offers printable CAD files as downloads instead of attributing them to a store", async () => {
  for (const row of rows.filter(r => r.printables.length)) {
    const slug = boardSlug(row.device.id)!;
    const html = renderToStaticMarkup(await BoardPage({ params: Promise.resolve({ slug }) }));
    const stl = html.match(/<a [^>]*href="[^"]*\.stl"[^>]*>[^<]*<\/a>/g) ?? [];
    expect(stl.length).toBeGreaterThan(0);
    for (const link of stl) {
      expect(link).not.toContain("data-shop-device");
      expect(link).toContain("STL");
    }
  }
});

const storeCard = (board: StoreBoard, locale: "ja" | "en") =>
  renderToStaticMarkup(createElement(StoreCard, {board, locale, listings: null, ebayLive: false}));

it("pairs a Japanese shelf price with its exact variant and date before opening details", () => {
  for (const board of storeBoards()) {
    const shop = japaneseSellersFor(board.device_id)[0];
    const html = storeCard(board, "ja");
    const visible = html.split("<details")[0].replace(/<[^>]+>/g, " ");
    if (shop?.inStock) {
      expect(visible, board.name).toContain(shop.product);
      expect(visible, board.name).toContain(japaneseDate(shop.checked));
    }
    for (const link of board.buy.filter(link => link.kind === "search")) {
      expect(html.includes('href="' + amazonJapanFrom(link.url) + '"'), board.name).toBe(true);
    }
  }
});

it("distinguishes catalog estimates from an overseas Amazon listing", async () => {
  const board = storeBoard("ideaspark-esp32-1-9-lcd")!;
  const card = storeCard(board, "ja").split("<details")[0];
  expect(card).toContain("海外");
  expect(card).not.toContain("$12");
  const props = { params: Promise.resolve({slug: board.slug!}) };
  const en = renderToStaticMarkup(await BoardPage(props));
  expect(en.includes("Board $12-18")).toBe(false);
  const ja = renderToStaticMarkup(await JapaneseBoardPage(props));
  expect(ja).not.toContain("ボード参考価格 US$12");
});

it("marks paid board, search and eBay links while preserving the product SKU", () => {
  const board = storeBoard("waveshare-esp32-s3-touch-lcd-7")!;
  const tags = {waveshareQuery: "ref=test", amazonTag: "test-20", ebayCampaignId: "42"};
  vi.stubEnv("WAVESHARE_AFFILIATE_QUERY", tags.waveshareQuery);
  vi.stubEnv("AMAZON_ASSOCIATE_TAG", tags.amazonTag);
  try {
    const html = storeCard({
      ...board,
      buy: board.buy.map(link => ({ ...link, url: affiliateUrl(link.url, tags) })),
      ebay: { ...board.ebay, newest_url: ebayNewestUrl(board.ebay.query, tags) },
    }, "en");
    const paid = html.match(/<a [^>]*href="[^"]*(?:tag=test-20|campid=42|ref=test)[^"]*"[^>]*>/g) ?? [];
    expect(paid).toHaveLength(3);
    expect(paid.some(a => a.includes("sku=27078"))).toBe(true);
    for (const link of paid) expect(link).toContain("sponsored");
  } finally {
    vi.unstubAllEnvs();
  }
});

it("describes the Raspberry Pi setup step without promising a board firmware flash", async () => {
  for (const row of data.linux.officialBoards) {
    const slug = boardSlug(row.device.id)!;
    const html = renderToStaticMarkup(await JapaneseBoardPage({params: Promise.resolve({slug})}));
    expect(html.includes('href="/ja/resources/muse-on-a-raspberry-pi#setup"'), slug).toBe(true);
    expect(html.includes("書き込み手順を日本語で読む"), slug).toBe(false);
  }
});
