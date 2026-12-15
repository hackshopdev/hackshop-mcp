import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { createElement, type ReactElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { LanguageSwitchLink } from "../site/components/lang/LanguageSwitchLink";
import { UseCasePage } from "../site/components/uses/UseCasePage";
import { UsesIndex } from "../site/components/uses/UsesIndex";
import { LANGUAGE_COOKIE } from "../site/lib/lang/japanese-redirect";
import { USE_CASES } from "../site/lib/uses";

type LinkProps = {
  onClick?: () => void;
  onAuxClick?: (event: { button: number }) => void;
  onKeyDown?: (event: { key: string }) => void;
};

const fakeDocument = () => {
  const doc = { cookie: "" };
  (globalThis as { document?: unknown }).document = doc;
  return doc;
};

afterEach(() => {
  delete (globalThis as { document?: unknown }).document;
});

const linkProps = (to: "en" | "ja") =>
  (LanguageSwitchLink({ href: to === "en" ? "/uses/desk-buddy" : "/ja/uses/desk-buddy", to, children: "x" }) as ReactElement<LinkProps>).props;

describe("language switch saves the reader's choice", () => {
  it("every /ja/uses page links to English through the cookie-saving switch", () => {
    for (const useCase of USE_CASES) {
      const html = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale: "ja" }));
      expect(html, useCase.slug).toMatch(new RegExp(`<a(?=[^>]*href="/uses/${useCase.slug}")(?=[^>]*data-language-switch="en")`));
      const en = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale: "en" }));
      expect(en, useCase.slug).toMatch(new RegExp(`<a(?=[^>]*href="/ja/uses/${useCase.slug}")(?=[^>]*data-language-switch="ja")`));
    }
    const index = renderToStaticMarkup(createElement(UsesIndex, { locale: "ja" }));
    expect(index).toMatch(/<a(?=[^>]*href="\/uses")(?=[^>]*data-language-switch="en")/);
  });

  it("switching to English from a /ja/uses page sets the hackshop_lang cookie", () => {
    const doc = fakeDocument();
    linkProps("en").onClick?.();
    expect(doc.cookie).toMatch(new RegExp(`^${LANGUAGE_COOKIE}=en;`));
  });

  it("also saves on middle-click and keyboard activation", () => {
    const doc = fakeDocument();
    linkProps("en").onAuxClick?.({ button: 1 });
    expect(doc.cookie).toMatch(/hackshop_lang=en/);
    doc.cookie = "";
    linkProps("en").onAuxClick?.({ button: 2 }); // right-click opens a menu, not the page
    expect(doc.cookie).toBe("");
    linkProps("ja").onKeyDown?.({ key: "Enter" });
    expect(doc.cookie).toMatch(/hackshop_lang=ja/);
  });

  it("the Japanese article page's English link uses the switch", () => {
    const source = readFileSync("site/app/ja/resources/[slug]/page.tsx", "utf8");
    expect(source).toMatch(/<LanguageSwitchLink href=\{path\} to="en">English<\/LanguageSwitchLink>/);
  });
});
