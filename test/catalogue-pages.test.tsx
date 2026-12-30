import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { PortText } from "../site/app/(en)/tools/esp32-port-finder/PortText";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";

vi.mock("server-only", () => ({}));
vi.mock("@/components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("@/components/SiteFooter", () => ({ SiteFooter: () => null }));
vi.mock("@/components/GadgetPlanner", () => ({ GadgetPlanner: () => null }));
vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: ({ label }: { label: string }) => createElement("button", null, label) }));
vi.mock("@/components/TellMyAgent", () => ({ TellMyAgent: ({ label }: { label?: string }) => createElement("button", null, label) }));

import MusePage from "../site/app/(en)/muse/page";
import MusePageJa from "../site/app/ja/muse/page";
import StorePage from "../site/app/(en)/store/page";
import StorePageJa from "../site/app/ja/store/page";
import LibraryPage from "../site/app/(en)/reverse-engineering/page";
import LibraryPageJa from "../site/app/ja/reverse-engineering/page";
import { CardList, FIRST_CARDS } from "../site/components/catalogue/Catalogue";
import { boardsForDisplay, getMusePageData } from "../site/lib/muse-page";
import { amazonJapanFrom, japanesePartSellersFor, japaneseSellersFor } from "../site/lib/japanese-sellers";
import { storeLabelJa } from "../site/lib/japanese/store-labels";
import { allReverseEngineeringExamples } from "../site/lib/reverse-engineering-pages";
import { storeBoards } from "../site/lib/store";

const escaped = (text: string) => renderToStaticMarkup(text);

/** The markup of the card with this id. */
function card(html: string, id: string): string {
  const start = html.search(new RegExp(`<article[^>]* id="${id}"`));
  expect(start, id).toBeGreaterThan(-1);
  return html.slice(start, html.indexOf("</article>", start));
}

/** A card with its folded part cut out: what a visitor sees before opening it. */
const closed = (markup: string) => markup.slice(0, markup.indexOf("<details"));

describe("/muse", () => {
  const boards = getMusePageData().esp32.boards;
  const pages = { en: renderToStaticMarkup(createElement(MusePage)), ja: renderToStaticMarkup(createElement(MusePageJa)) };

  it("puts boards without a price last and keeps the data order otherwise", () => {
    const shown = boardsForDisplay(boards);
    expect(shown).toHaveLength(boards.length);
    const unknown = shown.map((row) => row.priceLabel === "Price unknown");
    expect(unknown.indexOf(true)).toBeGreaterThan(0);
    expect(unknown.slice(unknown.indexOf(true)).every(Boolean)).toBe(true);
    const priced = boards.filter((row) => row.priceLabel !== "Price unknown");
    expect(shown.slice(0, priced.length)).toEqual(priced);
  });

  it("has every board in the table and in a card with an anchor and folded details", () => {
    for (const html of Object.values(pages)) {
      const table = html.slice(html.indexOf("<table"), html.indexOf("</table>"));
      expect(html).toContain('id="compare"');
      expect(html).toContain('id="start"');
      for (const row of boards) {
        expect(table).toContain(escaped(row.device.name));
        const markup = card(html, row.device.id);
        expect(markup).toContain('data-hash-open=""');
        expect(markup).toContain(escaped(row.board.build));
      }
    }
    const first = boardsForDisplay(boards)[0]!;
    expect(card(pages.en, first.device.id)).toContain(escaped(first.whatWorks[0]!));
  });

  it("keeps the page sections other pages link to", () => {
    for (const id of ["compare", "start", "board-cards", "sdk-boards", "build", "linux", "print", "terms", "caveats", "faq", "sources", "templates"]) {
      expect(pages.en, id).toContain(`id="${id}"`);
    }
    expect(pages.ja).toContain('id="sdk-boards"');
  });

  it("says what it is and has one primary and one secondary button in the hero", () => {
    const hero = pages.en.slice(pages.en.indexOf("<header"), pages.en.indexOf("</header>"));
    expect(hero).toContain("Muse boards");
    expect(hero.match(/href="#(compare|start)"/g)).toEqual(['href="#compare"', 'href="#start"']);
  });
});

describe("/store", () => {
  it("has every board as a card with one buy link, one build button and the rest folded", async () => {
    for (const [locale, page] of [["en", await StorePage()], ["ja", await StorePageJa()]] as const) {
      const html = renderToStaticMarkup(page);
      for (const board of storeBoards()) {
        const markup = card(html, board.slug ?? board.device_id);
        const visible = closed(markup);
        expect(visible).toContain(escaped(locale === "ja" ? storeLabelJa(board.name) : board.name));
        expect(visible.match(/target="_blank"/g) ?? [], board.name).toHaveLength(1);
        expect(visible.match(/<button/g), board.name).toHaveLength(1);
        for (const link of board.buy) {
          if (locale === "ja" && link.kind === "search") expect(markup, board.name).toContain("https://www.amazon.co.jp/s?k=");
          else expect(markup, board.name).toContain(escaped(link.url));
        }
        if (locale === "ja") {
          expect(markup).not.toContain("https://www.amazon.com/s?");
          for (const shop of japaneseSellersFor(board.device_id)) expect(markup, board.name).toContain(escaped(shop.url));
          // The one visible button goes to a Japanese shop whenever one has stock.
          const [shop] = japaneseSellersFor(board.device_id);
          if (shop?.inStock) expect(visible, board.name).toContain(`href="${escaped(shop.url)}"`);
        }
        expect(markup).toContain(escaped(board.ebay.newest_url));
        expect(markup).toContain(`/devices/${board.device_id}#reviews`);
        for (const part of board.parts.filter((item) => item.qty > 0 && item.url)) {
          const shop = locale === "ja" ? japanesePartSellersFor(part.name)[0] : undefined;
          const search = locale === "ja" && part.url_kind === "search";
          expect(markup).toContain(escaped(shop?.url ?? (search ? amazonJapanFrom(part.url!) : part.url!)));
        }
        for (const link of markup.match(/<a [^>]*target="_blank"[^>]*>/g) ?? []) expect(link).toContain('rel="noopener nofollow"');
      }
      expect(html).toContain('id="parts"');
    }
  });

  it("keeps the seller disclosures", async () => {
    vi.stubEnv("AMAZON_ASSOCIATE_TAG", "test-20");
    try {
      const en = renderToStaticMarkup(await StorePage());
      expect(en).toContain("Some links are affiliate links.");
      expect(en).toContain("Hackshop doesn&#x27;t sell hardware");
    } finally {
      vi.unstubAllEnvs();
    }
    expect(renderToStaticMarkup(await StorePageJa())).toContain("紹介料が入る場合があります");
  });
});

describe("/reverse-engineering", () => {
  const examples = allReverseEngineeringExamples();
  const en = renderToStaticMarkup(createElement(LibraryPage));
  const ja = renderToStaticMarkup(createElement(LibraryPageJa));

  it("keeps every entry in the HTML with its warnings and sources", () => {
    for (const example of examples) {
      const markup = card(en, example.id);
      expect(markup).toContain(`href="/reverse-engineering/${example.id}"`);
      expect(markup).toContain(escaped(example.outcome));
      for (const warning of example.warnings) expect(markup).toContain(escaped(warning));
      for (const source of example.sources) expect(markup).toContain(escaped(source.url));
      expect(card(ja, example.id)).toContain(`href="/ja/reverse-engineering/${example.id}"`);
    }
  });

  it("shows the first builds and folds the rest behind Show all", () => {
    const builds = en.slice(en.indexOf('id="builds"'), en.indexOf('id="demos"'));
    const before = builds.slice(0, builds.indexOf("Show all"));
    expect(before.match(/<article/g)).toHaveLength(FIRST_CARDS);
  });

  it("explains the badges before the first card", () => {
    const legend = en.indexOf("It does not mean Hackshop built or tested it");
    expect(legend).toBeGreaterThan(-1);
    expect(legend).toBeLessThan(en.indexOf("<article"));
    expect(en).toContain("Teardowns &amp; hacks");
  });
});

describe("CardList", () => {
  it("does not hide one or two leftovers", () => {
    const cards = (count: number) => Array.from({ length: count }, (_, index) => createElement("i", { key: index }));
    expect(renderToStaticMarkup(createElement(CardList, { label: "x", cards: cards(FIRST_CARDS + 2) }))).not.toContain("<details");
    const long = renderToStaticMarkup(createElement(CardList, { label: "x", cards: cards(FIRST_CARDS + 3) }));
    expect(long).toContain(`Show all ${FIRST_CARDS + 3}`);
    expect(long.match(/<i>/g)).toHaveLength(FIRST_CARDS + 3);
  });
});

describe("/tools/esp32-port-finder", () => {
  const read = (path: string) => readFileSync(`site/${path}`, "utf8");

  it("keeps IDs and port names in one piece, in both languages", () => {
    const css = read("app/(en)/tools/esp32-port-finder/ports.module.css");
    expect(css).toMatch(/\.portTable \.portName \{ white-space: nowrap; \}/);
    const text = renderToStaticMarkup(createElement(PortText, { text: "/dev/cu.usbserial-* or /dev/cu.wchusbserial*" }));
    expect(text.match(/<span[^>]*>[^<]*<\/span>/g)?.map((span) => span.replace(/<[^>]*>/g, ""))).toEqual([
      "/dev/cu.usbserial-*",
      "/dev/cu.wchusbserial*",
    ]);
    expect(text.replace(/<[^>]*>/g, "")).toBe("/dev/cu.usbserial-* or /dev/cu.wchusbserial*");
    expect(read("app/(en)/tools/esp32-port-finder/page.tsx")).toContain("${shared.dataTable} ${styles.portTable}");
    expect(read("app/ja/tools/esp32-port-finder/UtilitiesPortReference.tsx")).toContain("${styles.table} ${ports.portTable}");
  });

  it("does not list unrelated projects", () => {
    for (const path of ["app/(en)/tools/esp32-port-finder/page.tsx", "app/ja/tools/esp32-port-finder/page.tsx"]) {
      expect(read(path), path).not.toContain("RelatedGuides");
    }
  });
});
