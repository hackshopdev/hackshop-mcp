import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import sitemap from "../site/app/sitemap";
import { NAV_GROUPS } from "@/lib/ui/nav";
import { searchEntries } from "@/lib/search/entries";
import { prepare, search } from "@/lib/search/match";
import { USE_CASE_SLUGS } from "@/lib/use-cases/slugs";
import { newItems } from "@/lib/whats-new";
import { languagePaths } from "@/lib/japanese/paths";

const host = "https://www.hackshop.dev";
const required = {
  "calendar-displays": ["/displays/kitchen-calendar#sample", "/displays/sticky-calendar#backup", "/uses/fridge-calendar", "/use-cases/print-your-calendar#sample"],
  "print-your-calendar": ["/templates#pi-print-server", "/uses/morning-printer", "/use-cases/calendar-displays", "https://support.google.com/calendar/answer/41067"],
  "muse-assistant": ["/tools/does-my-board-run-muse", "/muse#compare", "/muse#linux", "/muse#sdk-boards", "/uses/desk-buddy", "/uses/muse-stopwatch"],
} as const;

describe.each(["en","ja"] as const)("From a job to an observable first result in %s", locale => {
  const pre = locale === "ja" ? "/ja" : "";
  const edition = locale === "ja" ? "ja" : "(en)";
  const dir = "site/app/" + edition;
  const index = pre + "/use-cases";
  it("has a findable home including phone navigation, the gallery, projects and guides", () => {
    expect(NAV_GROUPS[0].links.map(l => l.href)).toContain("/use-cases");
    for (const path of ["/use-cases/page.tsx", "/use-cases/[slug]/page.tsx", "/use-cases/[slug]/guide.md/route.ts"]) {
      expect(existsSync(dir + path),path).toBe(true);
    }
    for (const file of [dir + "/page.tsx", dir + "/resources/page.tsx","site/components/uses/UsesIndex.tsx"]) {
      expect(readFileSync(file, "utf8"),file).toContain("<UseCaseLinks");
    }
  });
  it("has canonical sitemap pairs, site search results and correctly dated new releases", () => {
    const map = sitemap();
    const entries = prepare(searchEntries(locale));
    const digest = newItems(locale,new Date("2026-12-31T23:00:00Z"));
    for (const path of [index, ...USE_CASE_SLUGS.map(s=>index + "/" + s)]) {
      const items = map.filter(item => item.url === host + path);
      expect(items,path).toHaveLength(1);
      expect(items[0].alternates?.languages?.ja).toBe(host + languagePaths(path)!.ja);
      if (path!==index) expect(digest.find(r=>r.href===path)?.added).toBe("2026-12-31");
    }
    const queries = locale==="ja" ? ["カレンダー 表示","予定 印刷","Muse 対応"] : ["calendar display","print calendar","Muse assistant"];
    queries.forEach((q,i)=> expect(search(entries,q).entries.slice(0,5).map(e=>e.href),q).toContain(index + "/" + USE_CASE_SLUGS[i]));
  });
  it("includes the actual device choices, first checks, limitations, localized sources and portable briefs in HTML", async () => {
    const { UseCaseArticle, UseCaseLibrary } = await import("@/components/use-cases/UseCases");
    const { guideMarkdown } = await import("@/lib/use-cases/guides");
    const grid = renderToStaticMarkup(createElement(UseCaseLibrary, {locale}));
    for (const slug of USE_CASE_SLUGS) {
      expect(grid.includes('href="' + index + "/" + slug + '"')).toBe(true);
      const html = renderToStaticMarkup(createElement(UseCaseArticle, {slug, locale}));
      const brief = guideMarkdown(slug,locale);
      expect((html.match(/<h1\b/g) ?? []).length).toBe(1);
      expect(html).toContain('"@type":"Article"');
      expect(html.includes(index + "/" + slug + "/guide.md")).toBe(true);
      expect(html.includes('data-public-share="use-cases"')).toBe(true);
      if (slug === "muse-assistant" && locale === "ja") {
        for (const route of ["sticks3-muse#backup", "stackchan-muse", "muse-charm-jisaku#japanese", "muse-on-a-raspberry-pi#setup"]) {
          const path = "/ja/resources/" + route;
          expect(html.includes('href="' + path + '"'), path).toBe(true);
          expect(brief.includes(host + path), path).toBe(true);
        }
      }
      for (const href of required[slug]) {
        const path = href.startsWith("https:") ? href : pre + href;
        expect(html.includes('href="' + path), path).toBe(true);
        expect(brief.includes(href.startsWith("https:") ? path : host + path), path).toBe(true);
      }
      if (slug === "calendar-displays") expect(html).toContain("https://creativecommons.org/licenses/by-sa/4.0/");
      if (slug === "print-your-calendar") {
        expect(html).toContain('id="sample"');
        expect(html.includes('data-agenda-preview')).toBe(true);
        expect(html).toContain('data-agenda-sheet');
        expect(html).toContain(locale==="ja" ? "印刷" : "Print");
        expect(html).toContain("58 mm");
        expect(html).toContain("80 mm");
      }
      expect(brief).toContain(locale==="ja" ? "確認" : "Check");
    }
  });
});
