import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/uses",
}));
import { createElement, type ReactElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { languagePaths } from "../site/lib/japanese/paths";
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
  it("the header links every /uses page to its other language through the cookie-saving switch", () => {
    for (const { slug } of USE_CASES) {
      expect(languagePaths(`/ja/uses/${slug}`), slug).toEqual({ en: `/uses/${slug}`, ja: `/ja/uses/${slug}` });
      expect(languagePaths(`/uses/${slug}`), slug).toEqual({ en: `/uses/${slug}`, ja: `/ja/uses/${slug}` });
    }
    expect(languagePaths("/ja/uses")).toEqual({ en: "/uses", ja: "/ja/uses" });
    // Once in the bar and once in the menu; the page itself has no second switch.
    const header = readFileSync("site/components/SiteHeaderBar.tsx", "utf8");
    expect(header.match(/<LanguageLink to=\{locale === "ja" \? "en" : "ja"\} \/>/g)).toHaveLength(2);
    expect(readFileSync("site/components/japanese/LanguageLink.tsx", "utf8")).toContain("<LanguageSwitchLink href={paths[to]} to={to}");
    for (const locale of ["en", "ja"] as const) {
      expect(renderToStaticMarkup(createElement(UsesIndex, { locale }))).not.toContain("data-language-switch");
      expect(renderToStaticMarkup(createElement(UseCasePage, { useCase: USE_CASES[0], locale }))).not.toContain("data-language-switch");
    }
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
