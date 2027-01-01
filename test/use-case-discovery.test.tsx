import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/uses",
}));
import sitemap from "../site/app/sitemap";
import { NAV_GROUPS } from "@/lib/ui/nav";
import { searchEntries } from "@/lib/search/entries";
import { prepare, search } from "@/lib/search/match";
import { USE_CASE_SLUGS } from "@/lib/use-cases/slugs";
import { newItems } from "@/lib/whats-new";
import { languagePaths } from "@/lib/japanese/paths";

const host = "https://www.hackshop.dev";
const required = {
  "reuse-an-echo": ["/guides/voice-assistant", "https://www.home-assistant.io/voice_control/", "/use-cases/muse-assistant"],
  "calendar-displays": ["/displays/kitchen-calendar#sample", "/displays/sticky-calendar#backup", "/uses/fridge-calendar", "/use-cases/print-your-calendar#sample"],
  "print-your-calendar": ["/templates#pi-print-server", "/uses/morning-printer", "/use-cases/calendar-displays", "https://support.google.com/calendar/answer/41067"],
  "muse-assistant": ["/tools/does-my-board-run-muse", "/muse#compare", "/muse#linux", "/muse#sdk-boards", "/uses/desk-buddy", "/uses/muse-stopwatch"],
} as const;

describe.each(["en","ja"] as const)("From a job to an observable first result in %s", locale => {
  const pre = locale === "ja" ? "/ja" : "";
  const edition = locale === "ja" ? "ja" : "(en)";
  const dir = "site/app/" + edition;
  const index = pre + "/use-cases";
  it("keeps the Echo and printing first steps distinct on the project pages", async () => {
    const { UseCasePage } = await import("@/components/uses/UseCasePage");
    const { useCaseFor } = await import("@/lib/uses");
    for (const slug of ["old-echo-muse-speaker", "morning-printer"] as const) {
      const html = renderToStaticMarkup(createElement(UseCasePage, {locale, useCase:useCaseFor(slug)!}));
      const band = html.split('aria-labelledby="build"')[1].split("</section>")[0];
      const echo = slug === "old-echo-muse-speaker";
      expect(band.includes("Bluetooth")).toBe(echo);
      expect(band.includes(locale === "ja" ? "用紙幅" : "paper width")).toBe(!echo);
      expect(band.includes(index + (echo ? "/reuse-an-echo#speaker-test" : "/print-your-calendar#sample"))).toBe(true);
    }
  });
  it("reaches reversible speaker instructions from the matching device, including devices without a project", async () => {
    const { MakeThis } = await import("@/components/uses/MakeThis");
    for (const id of ["amazon-echo-dot-2nd-gen-echocli", "amazon-echo-show-5-2nd-gen-techo5", "unrelated-board"]) {
      const html = renderToStaticMarkup(createElement(MakeThis, {locale, deviceIds:[id], surface:"library_page"}));
      expect(html.includes('href="' + index + '/reuse-an-echo#speaker-test"')).toBe(id !== "unrelated-board");
    }
    const empty = renderToStaticMarkup(createElement(MakeThis, {locale, deviceIds:[], surface:"library_page"}));
    expect(empty).toBe("");
  });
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
    const queries = locale==="ja" ? ["カレンダー 表示","予定 印刷","Muse 対応","Echo 再利用"] : ["calendar display","print calendar","Muse assistant","reuse echo"];
    queries.forEach((q,i)=> expect(search(entries,q).entries.slice(0,5).map(e=>e.href),q).toContain(index + "/" + USE_CASE_SLUGS[i]));
  });
  it.each(USE_CASE_SLUGS)("gives the %s reader and an assistant the same first browser action", async slug => {
    const { UseCaseArticle } = await import("@/components/use-cases/UseCases");
    const { guideMarkdown } = await import("@/lib/use-cases/guides");
    const html = renderToStaticMarkup(createElement(UseCaseArticle, { slug, locale }));
    const guide = guideMarkdown(slug, locale);
    const target = slug === "reuse-an-echo" ? "speaker-test" : slug === "muse-assistant" ? "reply-desk" : "sample";
    const intro = guide.split("## ")[0];
    const link = host + index + "/" + slug + "#" + target;
    expect(intro.slice(0, 350)).toContain("](" + link + ")");
    for (const file of ["agents.md", "llms.txt"]) {
      const instructions = readFileSync("site/public/" + file, "utf8");
      expect(instructions).toContain("](" + link + ")");
    }
    expect(intro.indexOf(link)).toBeLessThan(intro.indexOf("/guide.md"));
    expect(intro).toContain(locale === "ja" ? "本文は説明用" : "text-only");
    expect(html.split("</header>")[0]).toContain('href="#' + target + '" data-guide-action="sample"');
    expect(html.split('id="' + target + '"')).toHaveLength(2);
    if (slug === "reuse-an-echo") {
      expect(guide).toContain(locale === "ja" ? "テスト音を再生" : "Play test tone");
      expect(guide).toContain(locale === "ja" ? "ペアリングは解除" : "Keep the pairing");
    }
    if (slug !== "calendar-displays") return;
    const preview = html.slice(html.indexOf('id="sample"'), html.indexOf('id="compare"'));
    expect(preview).toContain('sandbox="allow-scripts"');
    expect(preview).toContain('loading="lazy"');
    expect(preview).toContain('src="/kitchen-calendar/sample' + (locale === "ja" ? ".ja" : "") + '.html"');
    expect(preview).not.toMatch(/allow-same-origin|google\.com|data-start-build|data-checklist-offer/);
    for (const copy of [guide, preview]) {
      expect(copy).toContain(locale === "ja" ? "17時" : "5 PM");
      expect(copy).toContain(locale === "ja" ? "18時15分" : "6:15");
      expect(copy).toContain(pre + "/displays/kitchen-calendar#build");
    }
    expect(preview).toContain('href="#compare"');
    expect(preview).toContain('data-guide-action="start"');
  });

  it("includes the actual device choices, first checks, limitations, localized sources and portable briefs in HTML", async () => {
    const { UseCaseArticle, UseCaseLibrary } = await import("@/components/use-cases/UseCases");
    const { guideMarkdown } = await import("@/lib/use-cases/guides");
    const grid = renderToStaticMarkup(createElement(UseCaseLibrary, {locale}));
    const topics = grid.match(/<nav[^>]*data-guide-topics[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
    for (const slug of USE_CASE_SLUGS) {
      expect(topics.includes('href="' + index + "/" + slug + '"')).toBe(true);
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
      if (slug === "reuse-an-echo") {
        const amazon = locale === "ja" ? "https://digprjsurvey.amazon.co.jp" : "https://digprjsurvey.amazon.com";
        for (const id of ["GG8S76D3BYTGC424", "GVM2K9GDQKVHBLR4"]) {
          const link = amazon + "/csad/help/node/" + id;
          expect(html).toContain('href="' + link + '"');
          expect(brief).toContain(link);
        }
        expect(html).toContain('id="speaker-test"');
        expect(html).toContain('href="#speaker-test"');
        expect(html).toContain('data-speaker-test');
        expect(html).toContain('/renders/amazon-echo-dot-2nd-gen-echocli/');
        expect(html).not.toContain("/scenes/old-echo-muse-speaker");
        expect(html).not.toMatch(/autoplay|ipc:\/\/|getUserMedia/i);
        expect(html).toContain(locale === "ja" ? "マイク" : "microphone");
        expect(brief).toContain(host + index + "/reuse-an-echo#speaker-test");
      }
      if (slug === "print-your-calendar") {
        expect(html).toContain('id="sample"');
        expect(html.includes('data-agenda-preview')).toBe(true);
        expect(html).toContain('data-agenda-sheet');
        expect(html).toContain(locale==="ja" ? "印刷" : "Print");
        for (const copy of [html, brief]) {
          expect(copy).toContain(locale === "ja" ? "印刷せずに" : "without printing");
          expect(copy).toContain("58 mm");
          expect(copy).toContain("80 mm");
        }
        expect(brief).toContain(locale === "ja" ? "印刷画面" : "print dialog");
        expect(html).toContain('"dateModified":"2027-01-01"');
      }
      expect(brief).toContain(locale==="ja" ? "確認" : "Check");
    }
  });
});
