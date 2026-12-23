import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/uses",
}));

vi.mock("server-only", () => ({}));

import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { UsesIndex } from "../site/components/uses/UsesIndex";
import { UseCasePage } from "../site/components/uses/UseCasePage";
import { storeLabelJa } from "../site/lib/japanese/store-labels";
import {
  COMMUNITY_RECORDS,
  USE_CASES,
  boardPriceLabel,
  communityCredit,
  creditField,
  hardwareFor,
  shortHardwareName,
  useCaseFor,
} from "../site/lib/uses";

const site = (path: string) => readFileSync(join(process.cwd(), "site", path), "utf8");

describe("/ja/body page container", () => {
  it("wraps the page in ui.page and ui.shell like /body", () => {
    const ja = site("app/ja/body/page.tsx");
    expect(ja).toContain("className={ui.page}");
    expect(ja).toContain("className={ui.shell}");
  });
});

describe("Add to Cursor button contrast", () => {
  it("scopes the home page's orange link colour to the intro copy, not the AgentConnect card", () => {
    const home = site("app/(en)/home.module.css");
    expect(home).not.toMatch(/\.agentGrid a \{/);
    expect(home).toMatch(/\.agentGrid > div:first-child a \{\s*(\/\*[\s\S]*?\*\/\s*)?color: var\(--hs-accent-text\);/);
    // The button keeps dark text on orange even under a `.x a { color }` rule.
    const card = site("components/AgentConnect.module.css");
    expect(card).toMatch(/\.quickBar a\.cursorBtn \{[\s\S]*?background: (?:var\(--(?:hs-)?accent\)|#ff7a00);\s*color: #111;\s*\}/);
  });
});

describe("AgentConnect tab row at 390px", () => {
  it("wraps instead of hiding overflow in an unmarked scroller", () => {
    const tabs = site("components/AgentConnect.module.css").match(/\.tabs \{[^}]*\}/)?.[0] ?? "";
    expect(tabs).toContain("flex-wrap: wrap");
    expect(tabs).not.toContain("overflow-x: auto");
    expect(tabs).not.toContain("scrollbar-width: none");
  });
});

describe("site palette", () => {
  it("is dark, with one orange, and page styles do not redefine it", () => {
    const css = site("app/globals.css");
    for (const [name, value] of [["bg", "#0b0e0c"], ["panel", "#151a16"], ["text", "#f4f4f2"], ["accent", "#ff7a00"], ["accent-text", "#ffb066"]]) {
      expect(css).toContain(`--hs-${name}: ${value};`);
    }
    for (const path of ["components/robot-guides/guides.module.css", "components/ui.module.css", "components/japanese/japanese.module.css"]) {
      expect(site(path), path).not.toMatch(/--hs-[a-z-]+:/);
      expect(site(path), path).not.toContain("color-scheme: light");
    }
  });
});

describe("product tiles", () => {
  it("put contained images on the dark surface, not a white tile", () => {
    const css = site("components/ui.module.css");
    expect(css).not.toContain("--tile: #f1f1ee");
    expect(css).toMatch(/--tile: var\(--hs-panel\)/);
    expect(css).toMatch(/\.tile \{[^}]*background: var\(--tile, (?:#161b17|var\(--hs-panel\))\);/);
  });
});

describe("Japanese headings break at phrase boundaries", () => {
  it("sets keep-all, strict line breaks and auto-phrase for /ja/uses and /ja/body headings", () => {
    for (const path of ["components/uses/uses.module.css", "app/(en)/body/body.module.css"]) {
      const css = site(path);
      expect(css, path).toMatch(/:lang\(ja\)[^{]*\{[^}]*word-break: keep-all;[^}]*line-break: strict;/);
      expect(css, path).toMatch(/@supports \(word-break: auto-phrase\)/);
      expect(css, path).toContain("text-wrap: balance");
    }
    expect(site("components/uses/uses.module.css")).toMatch(/\.intro h1:lang\(ja\)/);
  });
});

describe("/uses card prices and names", () => {
  it("shows the old Echo with its short name and an honest used-price label", () => {
    const echo = useCaseFor("old-echo-muse-speaker")!;
    expect(hardwareFor(echo.featured).name).toBe("Amazon Echo Show 5 (2nd gen)");
    expect(hardwareFor(echo.featured, "ja").name).toBe("Amazon Echo Show 5（第2世代）");
    expect(boardPriceLabel(echo.featured, "en")).toBe("Used, price varies");
    expect(boardPriceLabel(echo.featured, "ja")).toBe("中古・価格は変動");
    expect(shortHardwareName("Foo (1st Generation, 2019)")).toBe("Foo (1st gen)");
    expect(shortHardwareName("M5Stack CoreS3")).toBe("M5Stack CoreS3");
  });

  it("labels every /ja card price as tax-included yen or approximate US dollars", () => {
    for (const useCase of USE_CASES) {
      const label = boardPriceLabel(useCase.featured, "ja");
      expect(label, useCase.slug).toMatch(/^(¥[\d,]+（税込）|約US\$[\d.–]+(?:–US\$[\d.]+)?（米ドル）|中古・価格は変動|価格は未確認)$/);
    }
    const html = renderToStaticMarkup(createElement(UsesIndex, { locale: "ja" }));
    expect(html).toContain("中古・価格は変動");
    expect(html).not.toMatch(/· US\$/); // never a bare dollar figure next to yen cards
    expect(html).not.toContain("2nd Generation, 2021");
    const en = renderToStaticMarkup(createElement(UsesIndex, { locale: "en" }));
    expect(en).toContain("Amazon Echo Show 5 (2nd gen) · Used, price varies");
  });
});

describe("/ja community cards", () => {
  it("has Japanese for every device/ai field that is more than names", () => {
    const english = /\b(on the|wrote|recognition|lamp|puck|breadboard|recorder|thin|voice|incl\.|also|via|any|tool calling|color|round|smartwatch|display)\b/i;
    for (const record of COMMUNITY_RECORDS) {
      const credit = communityCredit(record.id);
      for (const field of ["device", "ai"] as const) {
        const { text, lang } = creditField(credit, field, "ja");
        if (lang === "en") expect(text, `${record.id}.${field}`).not.toMatch(english);
      }
    }
    expect(creditField(communityCredit(15), "ai", "ja")).toEqual({ text: "Claude Opus（ファームウェアを作成）", lang: "ja" });
    expect(creditField(communityCredit(15), "ai", "en")).toEqual({ text: "Claude Opus (wrote firmware)", lang: "en" });
  });

  it("renders the Japanese fields on /ja/uses pages", () => {
    const html = renderToStaticMarkup(createElement(UseCasePage, { useCase: useCaseFor("fridge-calendar")!, locale: "ja" }));
    expect(html).toContain('<span lang="ja">冷蔵庫に貼ったNote4cの電子ペーパー</span>');
    expect(html).not.toContain("Note4c e-paper on the fridge");
    expect(html).not.toContain("Claude Opus (wrote firmware)");
  });
});

describe("/ja/store labels", () => {
  it("localizes descriptive tags and keeps model names", () => {
    expect(storeLabelJa("Intel NUC (Older Generations)")).toBe("Intel NUC（旧世代）");
    expect(storeLabelJa("Dell Wyse 5070 (thin client)")).toBe("Dell Wyse 5070（シンクライアント）");
    expect(storeLabelJa("Seeed Studio (USB-C to USB-A)")).toBe("Seeed Studio（USB-C – USB-A ケーブル）");
    expect(storeLabelJa("M5Stack Core2 (v1.0)")).toBe("M5Stack Core2 (v1.0)");
    // Both labels are rendered by the card /store and /ja/store share; catalogue-pages.test.tsx checks the HTML.
    const card = site("components/store/StoreCard.tsx");
    expect(card).toContain("const name = ja ? storeLabelJa(board.name) : board.name;");
    expect(card).toContain("{storeLabelJa(link.label)} で見る");
    expect(site("app/ja/store/page.tsx")).toMatch(/<StoreCard[^>]*locale="ja"/);
  });
});

describe("404 page", () => {
  it("uses the site document, header, footer and clear links home", () => {
    const page = site("app/global-not-found.tsx");
    expect(page).toContain("<SiteDocument");
    expect(page).toContain("<SiteHeader");
    expect(page).toContain("<SiteFooter");
    for (const href of ['href="/"', 'href="/uses"', 'href="/muse"', 'href="/ja"']) expect(page).toContain(href);
    expect(page).not.toMatch(/notFound\(|status: 200/);
  });
});
