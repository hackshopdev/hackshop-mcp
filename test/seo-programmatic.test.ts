import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "../site/app/sitemap";
import { FOOTER_GROUPS } from "../site/lib/ui/footer";
import {
  MAX_SEO_DESCRIPTION_LENGTH,
  MAX_SEO_TITLE_LENGTH,
  allReverseEngineeringExamples,
  allReverseEngineeringSlugs,
  buildReverseEngineeringAgentPrompt,
  buildReverseEngineeringDescription,
  buildReverseEngineeringDetailJsonLd,
  buildReverseEngineeringFaqs,
  buildReverseEngineeringHubJsonLd,
  buildReverseEngineeringTitle,
  getRelatedReverseEngineeringExamples,
  getReverseEngineeringExample,
} from "../site/lib/reverse-engineering-pages";
import {
  allFirmwarePlaybooks,
  allFirmwareSlugs,
  buildFirmwareAgentPrompt,
  buildFirmwareDescription,
  buildFirmwareDetailJsonLd,
  buildFirmwareFaqs,
  buildFirmwareHubJsonLd,
  buildFirmwareTitle,
  getFirmwarePlaybookBySlug,
  getRelatedFirmwarePlaybooks,
} from "../site/lib/firmware-pages";

describe("programmatic reverse-engineering SEO pages", () => {
  const examples = allReverseEngineeringExamples();

  it("covers every reverse-engineering record with clean titles, descriptions, FAQs, and JSON-LD", () => {
    const raw = JSON.parse(
      readFileSync(join(process.cwd(), "reverse-engineering-examples.json"), "utf8"),
    ) as Array<{ id: string }>;

    expect(examples).toHaveLength(raw.length);
    expect(allReverseEngineeringSlugs()).toHaveLength(raw.length);

    for (const example of examples) {
      expect(getReverseEngineeringExample(example.id)).toEqual(example);

      const title = buildReverseEngineeringTitle(example);
      expect(title.endsWith(" · Hackshop"), `missing suffix for ${example.id}`).toBe(true);
      expect(
        title.length,
        `title too long (${title.length}): ${title}`,
      ).toBeLessThanOrEqual(MAX_SEO_TITLE_LENGTH);

      const description = buildReverseEngineeringDescription(example);
      expect(description.length).toBeGreaterThan(20);
      expect(
        description.length,
        `description too long (${description.length}) for ${example.id}`,
      ).toBeLessThanOrEqual(MAX_SEO_DESCRIPTION_LENGTH);

      const faqs = buildReverseEngineeringFaqs(example);
      expect(faqs.length).toBeGreaterThanOrEqual(3);
      expect(faqs.length).toBeLessThanOrEqual(4);

      const jsonLd = buildReverseEngineeringDetailJsonLd(example, faqs);
      const types = jsonLd["@graph"].map((node) => node["@type"]);
      expect(types).toEqual(["TechArticle", "FAQPage", "BreadcrumbList"]);

      const prompt = buildReverseEngineeringAgentPrompt(example);
      expect(prompt).toContain("https://www.hackshop.dev/mcp");
      expect(prompt).toContain(`hackshop://reverse-engineering/${example.id}`);

      const related = getRelatedReverseEngineeringExamples(example, 4);
      expect(related.length).toBeGreaterThan(0);
      expect(related.every((item) => item.id !== example.id)).toBe(true);
    }
  });

  it("builds hub CollectionPage + ItemList + BreadcrumbList JSON-LD for all examples", () => {
    const hub = buildReverseEngineeringHubJsonLd(examples);
    const types = hub["@graph"].map((node) => node["@type"]);
    expect(types).toEqual(["CollectionPage", "ItemList", "BreadcrumbList"]);
    const itemList = hub["@graph"][1] as {
      numberOfItems: number;
      itemListElement: Array<{ url: string }>;
    };
    expect(itemList.numberOfItems).toBe(examples.length);
    expect(itemList.itemListElement[0]?.url).toMatch(
      /^https:\/\/www\.hackshop\.dev\/reverse-engineering\/[a-z0-9-]+$/,
    );
  });
});

describe("programmatic firmware playbook SEO pages", () => {
  const playbooks = allFirmwarePlaybooks();

  it("covers every firmware playbook with clean metadata, fail-closed FAQs, MCP handoff, and JSON-LD", () => {
    const raw = JSON.parse(
      readFileSync(join(process.cwd(), "firmware-playbooks.json"), "utf8"),
    ) as Array<{ id: string }>;

    expect(playbooks).toHaveLength(raw.length);
    expect(allFirmwareSlugs()).toHaveLength(raw.length);

    for (const playbook of playbooks) {
      expect(getFirmwarePlaybookBySlug(playbook.id)).toEqual(playbook);

      const title = buildFirmwareTitle(playbook);
      expect(title.endsWith(" · Hackshop"), `missing suffix for ${playbook.id}`).toBe(true);
      expect(
        title.length,
        `title too long (${title.length}): ${title}`,
      ).toBeLessThanOrEqual(MAX_SEO_TITLE_LENGTH);

      const description = buildFirmwareDescription(playbook);
      expect(description.length).toBeGreaterThan(20);
      expect(
        description.length,
        `description too long (${description.length}) for ${playbook.id}`,
      ).toBeLessThanOrEqual(MAX_SEO_DESCRIPTION_LENGTH);

      const faqs = buildFirmwareFaqs(playbook);
      expect(faqs.length).toBeGreaterThanOrEqual(3);
      expect(faqs.length).toBeLessThanOrEqual(4);
      expect(faqs.some((faq) => /human-run only/i.test(faq.a))).toBe(true);

      const jsonLd = buildFirmwareDetailJsonLd(playbook, faqs);
      const types = jsonLd["@graph"].map((node) => node["@type"]);
      expect(types).toEqual(["TechArticle", "FAQPage", "BreadcrumbList"]);

      const prompt = buildFirmwareAgentPrompt(playbook);
      expect(prompt).toContain("check_firmware_compatibility");
      expect(prompt).toContain("get_firmware_playbook");
      expect(prompt).toContain(playbook.id);
      expect(prompt).toMatch(/human-run only/i);

      const related = getRelatedFirmwarePlaybooks(playbook, 4);
      expect(related.length).toBeGreaterThan(0);
      expect(related.every((item) => item.id !== playbook.id)).toBe(true);
    }
  });

  it("builds hub CollectionPage + ItemList + BreadcrumbList JSON-LD for all playbooks", () => {
    const hub = buildFirmwareHubJsonLd(playbooks);
    const types = hub["@graph"].map((node) => node["@type"]);
    expect(types).toEqual(["CollectionPage", "ItemList", "BreadcrumbList"]);
    const itemList = hub["@graph"][1] as {
      numberOfItems: number;
      itemListElement: Array<{ url: string }>;
    };
    expect(itemList.numberOfItems).toBe(playbooks.length);
    expect(itemList.itemListElement[0]?.url).toMatch(
      /^https:\/\/www\.hackshop\.dev\/firmware\/[a-z0-9-]+$/,
    );
  });
});

describe("sitemap and footer coverage for programmatic SEO routes", () => {
  it("dates each page from its launch, hardware evidence or published example, whichever is latest", () => {
    const entries = sitemap();
    const byUrl = new Map(entries.map((entry) => [entry.url, entry]));
    const expectedIso = "2026-12-07T00:00:00.000Z";

    expect(byUrl.get("https://www.hackshop.dev/firmware")?.lastModified).toEqual(
      new Date(expectedIso),
    );
    expect(byUrl.get("https://www.hackshop.dev/reverse-engineering")?.lastModified).toEqual(
      new Date("2026-12-11"),
    );

    const edits = new Map([
      ["skylight-calendar-15-local-dashboard", "2026-12-31"],
      ["lenovo-smart-clock-2-helios", "2026-12-31"],
      ["aimor-pf1007l-photo-frame", "2026-12-31"],
      ["echo-dot-3rd-gen-localdot-board", "2026-12-31"],
      ["echo-dot-and-echo-2-local-assist", "2027-01-01"],
    ]);
    for (const record of allReverseEngineeringExamples()) {
      const entry = byUrl.get(`https://www.hackshop.dev/reverse-engineering/${record.id}`);
      expect(entry, `missing sitemap entry for /reverse-engineering/${record.id}`).toBeDefined();
      const dates = [expectedIso, record.last_verified, edits.get(record.id) ?? expectedIso];
      expect(entry?.lastModified).toEqual(new Date(Math.max(...dates.map(Date.parse))));
    }

    for (const { id: slug, last_verified } of allFirmwarePlaybooks()) {
      const entry = byUrl.get(`https://www.hackshop.dev/firmware/${slug}`);
      expect(entry, `missing sitemap entry for /firmware/${slug}`).toBeDefined();
      const dates = [expectedIso, last_verified, slug === "techo5-echo-spot-1" ? "2027-01-01" : expectedIso];
      expect(entry?.lastModified).toEqual(new Date(Math.max(...dates.map(Date.parse))));
    }
  });

  it("links /firmware in the footer's Tools & guides group", () => {
    const tools = FOOTER_GROUPS.find((group) => group.title.en === "Tools & guides");
    expect(tools?.links).toContainEqual(
      expect.objectContaining({ href: "/firmware", label: { en: "Firmware playbooks", ja: "ファームウェア資料" } }),
    );
    const footer = readFileSync(join(process.cwd(), "site/components/SiteFooter.tsx"), "utf8");
    expect(footer).toContain("FOOTER_GROUPS");
  });
});
