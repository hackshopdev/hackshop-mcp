import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { editorialPosts } from "@/lib/editorial";
import bodies from "@/lib/japanese/editorial-bodies.json";
import translated from "@/lib/lang/ja-resource-slugs.json";
import {
  isCrawler,
  japaneseRedirectTarget,
  japaneseTwinPath,
  primaryLanguage,
  type RedirectInput,
} from "@/lib/lang/japanese-redirect";
import { shouldOfferJapanese } from "@/components/lang/JapaneseBanner";

const CHROME_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

function request(over: Partial<RedirectInput> & { h?: Record<string, string> } = {}): RedirectInput {
  const headers: Record<string, string> = {
    accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "accept-language": "ja-JP,ja;q=0.9,en-US;q=0.8",
    "user-agent": IPHONE,
    "sec-fetch-dest": "document",
    ...over.h,
  };
  return {
    method: "GET",
    pathname: "/muse/stopwatch",
    search: "",
    hasLanguageCookie: false,
    headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
    ...over,
  };
}

describe("Japanese first-visit redirect", () => {
  it("sends a Japanese phone browser to the /ja twin", () => {
    expect(japaneseRedirectTarget(request())).toBe("/ja/muse/stopwatch");
    expect(japaneseRedirectTarget(request({ pathname: "/" }))).toBe("/ja");
    expect(japaneseRedirectTarget(request({ pathname: "/devices/m5stack-cores3", h: { "user-agent": CHROME_MAC } }))).toBe("/ja/devices/m5stack-cores3");
  });

  it("keeps the query string", () => {
    expect(japaneseRedirectTarget(request({ search: "?utm_source=x&ref=shimokura" }))).toBe("/ja/muse/stopwatch?utm_source=x&ref=shimokura");
  });

  it("never redirects crawlers or scripts", () => {
    for (const ua of [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ClaudeBot/1.0; +claudebot@anthropic.com",
      "Mozilla/5.0 (compatible; YandexBot/3.0)",
      "facebookexternalhit/1.1",
      "Twitterbot/1.0",
      "curl/8.7.1",
      "",
    ]) {
      expect(isCrawler(ua)).toBe(true);
      expect(japaneseRedirectTarget(request({ h: { "user-agent": ua } }))).toBeNull();
    }
    expect(isCrawler(IPHONE)).toBe(false);
    expect(isCrawler(CHROME_MAC)).toBe(false);
  });

  it("respects a saved language choice either way", () => {
    expect(japaneseRedirectTarget(request({ hasLanguageCookie: true }))).toBeNull();
  });

  it("leaves APIs, MCP, files and agent files alone", () => {
    for (const pathname of ["/api/plan", "/mcp", "/.well-known/mcp.json", "/llms.txt", "/build/m5stack-stopwatch/build.md", "/renders/m5stack-stopwatch/hero.webp", "/_next/static/x.js", "/admin"]) {
      expect(japaneseRedirectTarget(request({ pathname }))).toBeNull();
    }
  });

  it("only redirects full-page GETs", () => {
    expect(japaneseRedirectTarget(request({ method: "POST" }))).toBeNull();
    expect(japaneseRedirectTarget(request({ method: "HEAD" }))).toBeNull();
    // Next strips RSC/Next-Router-* headers before the proxy runs, so a client
    // navigation is recognised by what remains: a non-document fetch.
    expect(japaneseRedirectTarget(request({ h: { accept: "*/*", "sec-fetch-dest": "empty" } }))).toBeNull();
    expect(japaneseRedirectTarget(request({ h: { "sec-purpose": "prefetch" } }))).toBeNull();
    expect(japaneseRedirectTarget(request({ h: { "sec-fetch-dest": "iframe" } }))).toBeNull();
    expect(japaneseRedirectTarget(request({ h: { accept: "application/json" } }))).toBeNull();
  });

  it("needs Japanese to be the primary language", () => {
    expect(japaneseRedirectTarget(request({ h: { "accept-language": "en-US,en;q=0.9,ja;q=0.8" } }))).toBeNull();
    expect(japaneseRedirectTarget(request({ h: { "accept-language": "en;q=0.5,ja;q=0.9" } }))).toBe("/ja/muse/stopwatch");
    expect(japaneseRedirectTarget(request({ h: { "accept-language": "" } }))).toBeNull();
    expect(primaryLanguage("ja")).toBe("ja");
    expect(primaryLanguage("fr-CA,ja;q=1")).toBe("fr-ca");
  });

  it("does nothing when there is no Japanese twin", () => {
    expect(japaneseTwinPath("/ja/muse/stopwatch")).toBeNull();
    expect(japaneseRedirectTarget(request({ pathname: "/ja/muse" }))).toBeNull();
    expect(japaneseRedirectTarget(request({ pathname: "/sign-in" }))).toBeNull();
    expect(japaneseRedirectTarget(request({ pathname: "/resources/not-a-translated-article" }))).toBeNull();
    expect(japaneseRedirectTarget(request({ pathname: "/a/b/c/d" }))).toBeNull();
  });

  it("knows which articles are translated", () => {
    const expected = editorialPosts.map((p) => p.slug).filter((slug) => (bodies as Record<string, unknown>)[slug]).sort();
    expect([...translated].sort()).toEqual(expected);
    expect(japaneseTwinPath(`/resources/${expected[0]}`)).toBe(`/ja/resources/${expected[0]}`);
  });
});

describe("proxy wiring", () => {
  const proxy = readFileSync(new URL("../site/proxy.ts", import.meta.url), "utf8");
  it("307-redirects with Vary: Accept-Language before Clerk and analytics", () => {
    const redirect = readFileSync(new URL("../site/lib/lang/japanese-redirect.ts", import.meta.url), "utf8");
    expect(redirect).not.toMatch(/headers\.get\("(rsc|next-router-[a-z-]+)"\)/);
    expect(proxy).toMatch(/NextResponse\.redirect\([^)]*\), 307\)/);
    expect(proxy).toMatch(/"Vary", "Accept-Language"/);
    expect(proxy.match(/languageRedirect\(request\)/g)?.length).toBe(2);
  });
});

describe("language switcher and fallback banner", () => {
  it("switcher links save the choice", () => {
    const link = readFileSync(new URL("../site/components/lang/LanguageSwitchLink.tsx", import.meta.url), "utf8");
    expect(link).toMatch(/onClick=\{\(\) => rememberLanguage\(to\)\}/);
    const header = readFileSync(new URL("../site/components/japanese/LanguageLink.tsx", import.meta.url), "utf8");
    expect(header).toContain("LanguageSwitchLink");
  });

  it("banner shows only for Japanese browsers without a saved choice", () => {
    expect(shouldOfferJapanese({ languages: ["ja-JP", "en"], cookie: "", dismissed: false })).toBe(true);
    expect(shouldOfferJapanese({ languages: ["en-US", "ja"], cookie: "", dismissed: false })).toBe(false);
    expect(shouldOfferJapanese({ languages: ["ja"], cookie: "a=1; hackshop_lang=en", dismissed: false })).toBe(false);
    expect(shouldOfferJapanese({ languages: ["ja"], cookie: "", dismissed: true })).toBe(false);
  });

  it("English layout mounts the banner", () => {
    const layout = readFileSync(new URL("../site/app/(en)/layout.tsx", import.meta.url), "utf8");
    expect(layout).toContain("<JapaneseBanner />");
  });
});
