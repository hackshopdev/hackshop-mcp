import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import * as guides from "../site/app/ja/resources/[slug]/page";
import * as firmware from "../site/app/ja/firmware/[slug]/page";
import * as hardware from "../site/app/ja/reverse-engineering/[slug]/page";
import { editorialPosts } from "@/lib/editorial";
import { japaneseOriginals } from "@/lib/japanese/originals";
import { allFirmwarePlaybooks } from "@/lib/firmware-pages";
import { allReverseEngineeringExamples } from "@/lib/reverse-engineering-pages";
import { makerProjects } from "@/lib/maker-projects";
import teardownWarnings from "@/lib/japanese/teardown-warnings.json";

// The build button needs a mounted App Router and is covered through the browser journey.
vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));

const groups = [
  // Japanese originals have no English page. test/japanese-originals.test.tsx covers them.
  { prefix: "resources", pages: guides, slugs: editorialPosts.map(p => p.slug), japaneseOnly: japaneseOriginals.map(p => p.slug) },
  { prefix: "firmware", pages: firmware, slugs: allFirmwarePlaybooks().map(p => p.id), japaneseOnly: [] },
  { prefix: "reverse-engineering", pages: hardware, slugs: allReverseEngineeringExamples().map(p => p.id), japaneseOnly: [] },
];

describe.each(groups)("Japanese $prefix details", ({ pages, prefix, slugs, japaneseOnly }) => {
  it("provides a Japanese title, unique metadata and source provenance for every record", async () => {
    const titles = new Set();
    const descriptions = new Set();
    expect(pages.generateStaticParams().map(p => p.slug).sort()).toEqual([...slugs, ...japaneseOnly].sort());
    for (const slug of slugs) {
      const props = { params: Promise.resolve({ slug }) };
      const meta = await pages.generateMetadata(props);
      expect(meta.alternates?.canonical).toBe('/ja/' + prefix + '/' + slug);
      expect(meta.alternates?.languages?.en).toBe('/' + prefix + '/' + slug);
      expect(meta.title).toMatch(/[ぁ-んァ-ン一-龯]/);
      const markup = renderToStaticMarkup(await pages.default(props));
      // The page heading is the title without the " · Hackshop" suffix.
      expect(meta.title).toMatch(/ · Hackshop$/);
      expect(markup).toContain("<h1>" + String(meta.title).replace(/ · Hackshop$/, "") + "</h1>");
      expect(markup).toMatch(/出典|参照する資料/);
      expect(markup).not.toMatch(/<main\b/);
      titles.add(meta.title);
      descriptions.add(meta.description);
    }
    expect(titles.size).toBe(slugs.length);
    expect(descriptions.size).toBe(slugs.length);
  });
});

describe("Japanese teardown warnings", () => {
  const records = allReverseEngineeringExamples().filter(p => !makerProjects.some(m => m.slug === p.id));

  it("translates every warning the English pages show, with none left over", () => {
    expect(Object.keys(teardownWarnings).sort()).toEqual([...new Set(records.flatMap(p => p.warnings))].sort());
    for (const text of Object.values(teardownWarnings)) expect(text).toMatch(/[ぁ-ん]/);
  });

  it("shows them in Japanese on the page", async () => {
    const copy: Record<string, string> = teardownWarnings;
    for (const record of records) {
      const markup = renderToStaticMarkup(await hardware.default({ params: Promise.resolve({ slug: record.id }) }));
      expect(markup, record.id).toContain('id="warnings-title"');
      for (const warning of record.warnings) expect(markup, record.id).toContain(copy[warning]);
    }
  });
});
