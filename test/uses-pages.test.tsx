import { describe, expect, it, vi } from "vitest";
vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/uses",
}));
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { UseCasePage } from "../site/components/uses/UseCasePage";
import { UsesIndex } from "../site/components/uses/UsesIndex";
import { USE_CASES, communityCredit, type UsesLocale } from "../site/lib/uses";

const count = (html: string, pattern: RegExp) => (html.match(pattern) ?? []).length;
const jsonLd = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

describe("/uses pages", () => {
  for (const locale of ["en", "ja"] as UsesLocale[]) {
    it(`renders the ${locale} index with one h1, all thirteen cards and a CollectionPage`, () => {
      const html = renderToStaticMarkup(createElement(UsesIndex, { locale }));
      expect(count(html, /<h1[\s>]/g)).toBe(1);
      expect(html).toContain(locale === "ja" ? "AIを、モノに。" : "Put your AI on something.");
      for (const u of USE_CASES) expect(html).toContain(`href="${locale === "ja" ? "/ja" : ""}/uses/${u.slug}"`);
      expect(html).toContain(`href="${locale === "ja" ? "/ja" : ""}/body"`);
      expect(html).toMatch(locale === "ja" ? /コンピューターで作成したイメージ/ : /computer-generated concept images, not photos/);
      const graph = jsonLd(html)[0]["@graph"];
      expect(graph.map((n: { "@type": string }) => n["@type"])).toEqual(["CollectionPage", "ItemList", "BreadcrumbList"]);
      expect(html).toContain("utm_campaign%3Duses_index");
    });

    for (const useCase of USE_CASES) {
      it(`renders /${locale === "ja" ? "ja/" : ""}uses/${useCase.slug} with the experience first and credits framed as not Hackshop's`, () => {
        const html = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale }));
        expect(count(html, /<h1[\s>]/g)).toBe(1);
        expect(html).toContain(useCase.title[locale].replace(/"/g, "&quot;"));
        // Sections in order: what you get, how it works, what you need, build, community.
        const order = locale === "ja"
          ? ["できること", "しくみ", "必要なもの", "作ってみる", "コミュニティの作例"]
          : ["What you get", "How it works", "What you need", "Build it", "Made by the community"];
        const positions = order.map((heading) => html.indexOf(`>${heading}</h2>`));
        expect(positions.every((p) => p > 0), positions.join()).toBe(true);
        expect([...positions].sort((a, b) => a - b)).toEqual(positions);
        expect(html).toMatch(locale === "ja" ? /Hackshopの作品ではありません/ : /not by Hackshop/);
        expect(html).toMatch(locale === "ja" ? /イメージ画像（完成品の写真ではありません）/ : /Concept image, not a photo/);
        for (const id of useCase.community) {
          const credit = communityCredit(id);
          expect(html).toContain(`href="${credit.url}"`);
          expect(html).toContain(credit.author.replace(/'/g, "&#x27;"));
        }
        expect(html).toContain(`utm_campaign%3Duses_${useCase.slug}`);
        expect(html).toContain("social-plugins.line.me");
        expect(html).toContain('data-uses-cta="build"');
        const types = jsonLd(html)[0]["@graph"].map((n: { "@type": string }) => n["@type"]);
        expect(types).toEqual(["Article", "BreadcrumbList"]);
        // Never hotlink community photos: every image is a local file (studio render or in-place scene).
        for (const [, src] of html.matchAll(/<img[^>]* src="([^"]+)"/g)) expect(src).toMatch(/^\/(?:renders|scenes)\//);
      });
    }
  }

  it("shows the Japanese seller and yen price for the StopWatch, and USD labelled as USD elsewhere", () => {
    const stopwatch = USE_CASES.find((u) => u.slug === "muse-stopwatch")!;
    const ja = renderToStaticMarkup(createElement(UseCasePage, { useCase: stopwatch, locale: "ja" }));
    expect(ja).toContain("https://www.switch-science.com/products/11200");
    expect(ja).toContain("¥8,404");
    const charm = renderToStaticMarkup(createElement(UseCasePage, { useCase: USE_CASES.find((u) => u.slug === "ai-charm")!, locale: "ja" }));
    expect(charm).toMatch(/US\$40–42（米ドル表示/);
  });

  it("puts the firmware safety box on the old Echo page before what you need", () => {
    const echo = USE_CASES.find((u) => u.slug === "old-echo-muse-speaker")!;
    const html = renderToStaticMarkup(createElement(UseCasePage, { useCase: echo, locale: "en" }));
    expect(html).toContain('href="/firmware/amazon-echo"');
    expect(html.indexOf("Firmware safety")).toBeLessThan(html.indexOf(">What you need</h2>"));
    expect(html).toMatch(/human-run only/);
  });
});
