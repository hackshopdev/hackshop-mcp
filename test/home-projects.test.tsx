import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { HomeProjects } from "../site/components/home/HomeProjects";
import { JAPANESE_SELLERS } from "../site/lib/japanese-sellers";
import {
  HOME_PROJECTS,
  USE_CASES,
  homeProjectCards,
  projectBuyLink,
  projectSourceLink,
  useCaseFor,
  useCasePriceLabel,
  type UsesLocale,
} from "../site/lib/uses";
import { createHomeProjectsTracker, usesClick } from "../site/lib/uses/analytics";

const catalog: { id: string; buy_url?: string | null; firmware_links?: string[] }[] = JSON.parse(
  readFileSync("site/catalog.json", "utf8"),
);
const count = (html: string, pattern: RegExp) => (html.match(pattern) ?? []).length;
const unescape = (s: string) => s.replace(/&amp;/g, "&");
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

describe("home project cards data", () => {
  it("gives every use case a short, verb-first project title in English and Japanese", () => {
    for (const u of USE_CASES) {
      const { en, ja } = u.projectTitle;
      expect(en, u.slug).toMatch(/^[A-Z][a-z]+ /);
      expect(en, u.slug).not.toMatch(/^Put your AI/);
      expect(en, u.slug).not.toMatch(/[.。]$/);
      expect(en.length, u.slug).toBeLessThanOrEqual(40);
      expect(ja, u.slug).toMatch(/[ぁ-んァ-ヶ一-龠]/);
      expect(ja, u.slug).not.toMatch(/[.。]$/);
    }
    expect(useCaseFor("fridge-calendar")!.projectTitle.en).toBe("Make a family calendar");
  });

  it("shows eight projects, all real use cases, with the experimental board marked", () => {
    expect(HOME_PROJECTS).toHaveLength(8);
    expect(new Set(HOME_PROJECTS).size).toBe(8);
    for (const slug of HOME_PROJECTS) expect(useCaseFor(slug), slug).toBeTruthy();
    const flagged = USE_CASES.filter((u) => u.experimental).map((u) => u.slug);
    expect(flagged).toEqual(["pocket-muse-phone"]);
    expect(useCaseFor("pocket-muse-phone")!.tagline.en).toMatch(/experimental/i);
  });

  it("takes buy links only from the catalog, a checked model or the checked Japanese shops, never affiliate or search links", () => {
    for (const locale of ["en", "ja"] as UsesLocale[]) {
      for (const card of homeProjectCards(locale)) {
        const useCase = useCaseFor(card.slug)!;
        expect(card.price).toBe(useCasePriceLabel(useCase, locale));
        const device = catalog.find((d) => d.id === useCase.featured)!;
        if (useCase.referenceBoard) {
          // The catalog board in a concept render can differ from the firmware target.
          expect(card.board).toBe(useCase.referenceBoard);
          expect(card.buy).toBeNull();
          continue;
        }
        const allowed = [device.buy_url, useCase.buy?.url, ...JAPANESE_SELLERS.filter((s) => s.deviceId === useCase.featured).map((s) => s.url)];
        if (card.buy) {
          expect(allowed, card.slug).toContain(card.buy.href);
          expect(card.buy.href).not.toMatch(/[?&](tag|campid|mkcid|aff)/i);
        } else {
          expect(device.buy_url ?? null, card.slug).toBeNull();
        }
      }
    }
    // A used Echo and a gone CYD listing have no seller link: no Buy.
    expect(projectBuyLink(useCaseFor("old-echo-muse-speaker")!, "en")).toBeNull();
    expect(projectBuyLink(useCaseFor("plane-radar")!, "en")).toBeNull();
    // On /ja the card links the Japanese shop whose yen price it shows.
    expect(projectBuyLink(useCaseFor("muse-stopwatch")!, "ja")?.href).toBe("https://www.switch-science.com/products/11200");
  });

  it("takes source links from the use case's build links or the board's Muse SDK link", () => {
    for (const u of USE_CASES) {
      const source = projectSourceLink(u);
      if (!source) continue;
      const fromBuild = u.build.some((l) => l.href === source);
      const fromCatalog = catalog.find((d) => d.id === u.featured)?.firmware_links?.includes(source) ?? false;
      expect(fromBuild || fromCatalog, u.slug).toBe(true);
      expect(source).toMatch(/^https:\/\/github\.com\//);
    }
    expect(projectSourceLink(useCaseFor("claude-lamp")!)).toBe("https://github.com/anthropics/claude-desktop-buddy");
    expect(projectSourceLink(useCaseFor("morning-printer")!)).toBeNull();
  });
});

describe("home Projects section", () => {
  for (const locale of ["en", "ja"] as UsesLocale[]) {
    it(`renders eight ${locale} cards with build, buy and source links and concept image labels`, () => {
      const html = renderToStaticMarkup(createElement(HomeProjects, { locale }));
      const prefix = locale === "ja" ? "/ja" : "";
      expect(count(html, /<article[\s>]/g)).toBe(8);
      expect(count(html, /<h2[\s>]/g)).toBe(1);
      expect(count(html, /<h3[\s>]/g)).toBe(8);
      expect(html).toContain(locale === "ja" ? "作りたいものから選ぶ" : "Pick a project");
      expect(html).toContain(`href="${prefix}/uses"`);
      expect(html).toContain(locale === "ja" ? `${USE_CASES.length}のプロジェクトをすべて見る` : `See all ${USE_CASES.length} projects`);
      expect(count(html, new RegExp(`>${locale === "ja" ? "イメージ画像" : "Concept image"}</figcaption>`, "g"))).toBe(8);
      expect(count(html, /data-uses-cta="build"/g)).toBe(8);
      expect(count(html, /data-uses-cta="card"/g)).toBe(8);

      for (const card of homeProjectCards(locale)) {
        expect(html).toContain(`>${escape(card.title)}</a></h3>`);
        expect(html).toContain(escape(card.sentence));
        expect(html).toContain(escape(card.price));
        expect(card.href).toBe(`${prefix}/uses/${card.slug}`);
        expect(count(html, new RegExp(`href="${card.href}"`, "g")), card.slug).toBe(2); // title + Build it
        expect(html).toContain(`data-uses-target="${card.slug}"`);
        if (card.buy) expect(unescape(html)).toContain(`href="${card.buy.href}" rel="noopener" data-uses-cta="buy"`);
        if (card.source) expect(unescape(html)).toContain(`href="${card.source}" rel="noopener" data-uses-cta="source"`);
      }
      expect(count(html, /data-uses-cta="buy"/g)).toBe(homeProjectCards(locale).filter((c) => c.buy).length);
      expect(count(html, /data-uses-cta="source"/g)).toBe(homeProjectCards(locale).filter((c) => c.source).length);
      // The experimental board keeps its note; nothing else is flagged.
      expect(count(html, new RegExp(`>${locale === "ja" ? "試験的" : "Experimental"}</span>`, "g"))).toBe(1);
      // Every image is a local scene, described as a concept image.
      for (const [, src] of html.matchAll(/<img[^>]* src="([^"]+)"/g)) expect(src).toMatch(/^\/scenes\/[a-z-]+-960\.webp$/);
      for (const [, alt] of html.matchAll(/<img[^>]* alt="([^"]+)"/g)) expect(alt).toMatch(locale === "ja" ? /^イメージ画像：/ : /^Concept image: /);
      // The CC BY-SA model credit travels with the fridge render.
      expect(html).toContain('href="https://creativecommons.org/licenses/by-sa/4.0/"');
    });
  }

  it("sits directly under the hero on both home pages", () => {
    for (const file of ["site/app/(en)/page.tsx", "site/app/ja/page.tsx"]) {
      const source = readFileSync(file, "utf8");
      const heroEnd = source.indexOf("</RotatingHero>");
      const projects = source.indexOf("<HomeProjects");
      expect(heroEnd, file).toBeGreaterThan(0);
      expect(projects, file).toBeGreaterThan(heroEnd);
      expect(source.slice(heroEnd, projects).match(/<section/g), file).toBeNull();
    }
  });

  it("tracks card clicks with the slug and the link that was clicked", () => {
    const sent: [string, Record<string, string>][] = [];
    const tracker = createHomeProjectsTracker((event, props) => sent.push([event, props]), "en");
    const link = (attrs: Record<string, string>) => ({ closest: () => ({ getAttribute: (name: string) => attrs[name] ?? null }) });
    for (const cta of ["card", "build", "buy", "source"]) {
      tracker.clicked(usesClick(link({ "data-uses-cta": cta, "data-uses-target": "fridge-calendar" }))!);
    }
    tracker.clicked(usesClick(link({ "data-uses-cta": "see_all" }))!);
    expect(usesClick(link({ "data-uses-cta": "source", "data-uses-target": "https://evil.example" }))).toEqual({ cta: "source" });
    expect(sent).toEqual([
      ...["card", "build", "buy", "source"].map((cta) => [
        "use_case_link_clicked",
        { use_case: "fridge-calendar", locale: "en", cta_surface: "home", cta },
      ]),
      ["use_case_link_clicked", { use_case: "index", locale: "en", cta_surface: "home", cta: "see_all" }],
    ]);
  });
});
