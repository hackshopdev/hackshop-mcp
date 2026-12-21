import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";
import sitemap from "../site/app/sitemap";
import { EchoHubContent } from "../site/app/(en)/firmware/amazon-echo/EchoHubContent";
import * as englishHub from "../site/app/(en)/firmware/amazon-echo/page";
import * as japaneseHub from "../site/app/ja/firmware/amazon-echo/page";
import * as japaneseIndex from "../site/app/ja/firmware/page";
import * as japaneseDetail from "../site/app/ja/firmware/[slug]/page";
import { firmwareNote } from "../site/app/ja/firmware/ContentFirmware";
import type { FirmwarePlaybook } from "../site/lib/core/firmware";
import {
  ECHO_HUB_CHECKED,
  ECHO_HUB_COPY,
  ECHO_HUB_FAMILY,
  ECHO_HUB_PATHS,
  ECHO_HUB_SLUG,
  ECHO_HUB_SOURCES,
  ECHO_NOT_SUPPORTED,
  UPSTREAM_ECHO_MODELS,
  buildEchoHubFaqs,
  buildEchoHubJsonLd,
  buildEchoHubRows,
  echoHubInternalLinks,
} from "../site/lib/firmware-echo-hub";
import {
  allFirmwarePlaybooks,
  allFirmwareSlugs,
  buildFirmwareDescription,
  buildFirmwareTitle,
  compatibilityLabels,
} from "../site/lib/firmware-pages";
import {
  MAX_SEO_DESCRIPTION_LENGTH,
  MAX_SEO_TITLE_LENGTH,
  SITE_NAME_SUFFIX,
} from "../site/lib/reverse-engineering-pages";

// The build button needs a mounted App Router and is covered through the browser journey.
vi.mock("@/components/StartBuildButton", () => ({ StartBuildButton: () => null }));

const playbooks = allFirmwarePlaybooks();
const slugs = new Set(allFirmwareSlugs());
const echoPlaybooks = playbooks.filter((playbook) => playbook.family === ECHO_HUB_FAMILY);
const rows = buildEchoHubRows(playbooks);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const JAPANESE = /[ぁ-んァ-ン一-龯]/;

function internalHrefs(markup: string): string[] {
  return [...markup.matchAll(/href="(\/[^"#]*)(?:#[^"]*)?"/g)].map((match) => match[1]!);
}

function expectFirmwareLinksResolve(markup: string, prefix: "" | "/ja") {
  const hrefs = internalHrefs(markup);
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) {
    const detail = href.match(/^(?:\/ja)?\/firmware\/([a-z0-9-]+)$/);
    if (!detail) continue;
    expect(href.startsWith(`${prefix}/firmware/`), `${href} leaves the ${prefix || "en"} site`).toBe(true);
    expect(
      slugs.has(detail[1]!) || detail[1] === ECHO_HUB_SLUG,
      `${href} does not point to a real playbook`,
    ).toBe(true);
  }
  return hrefs;
}

describe("Amazon Echo firmware hub rows", () => {
  it("generates one linked row per Hackshop Echo playbook, straight from the playbook data", () => {
    expect(echoPlaybooks.length).toBeGreaterThan(0);
    expect(rows.supported.map((row) => row.slug).sort()).toEqual(
      echoPlaybooks.map((playbook) => playbook.id).sort(),
    );
    for (const row of rows.supported) {
      const playbook = echoPlaybooks.find((entry) => entry.id === row.slug)!;
      expect(slugs.has(row.slug)).toBe(true);
      expect(row.href.en).toBe(`/firmware/${playbook.id}`);
      expect(row.href.ja).toBe(`/ja/firmware/${playbook.id}`);
      expect(row.name).toBe(playbook.targets[0]!.marketing_name);
      expect(row.modelNumbers).toEqual(playbook.targets.flatMap((target) => target.model_numbers));
      expect(row.codenames).toEqual(playbook.targets.flatMap((target) => target.codenames));
      // Hackshop's own rating is shown as it is in the data, never the upstream wording.
      expect(row.compatibility).toBe(playbook.compatibility);
      expect(row.lastVerified).toBe(playbook.last_verified);
    }
  });

  it("keeps Hackshop's stricter rating when upstream reports more", () => {
    const show8 = rows.supported.find((row) => row.modelNumbers.includes("C7H6N3"));
    expect(show8?.compatibility).toBe("experimental");
    expect(show8?.upstream?.status).toBe("In daily use");
  });

  it("never links a model that only the upstream project lists", () => {
    expect(rows.upstreamOnly.length).toBeGreaterThan(0);
    const playbookModels = new Set(rows.supported.flatMap((row) => row.modelNumbers));
    for (const row of rows.upstreamOnly) {
      expect(row.kind).toBe("upstream_only");
      expect(row.href).toBeNull();
      expect("slug" in row).toBe(false);
      expect(playbookModels.has(row.modelNumber), `${row.modelNumber} has a playbook`).toBe(false);
    }
  });

  it("gives every row at least one dated https source", () => {
    for (const row of [...rows.supported, ...rows.upstreamOnly]) {
      expect(row.sources.length, `${row.name} has no source`).toBeGreaterThan(0);
      for (const source of row.sources) {
        expect(source.url).toMatch(/^https:\/\//);
        expect(source.checked).toMatch(DATE);
        expect(source.checked <= ECHO_HUB_CHECKED).toBe(true);
      }
    }
    for (const row of rows.upstreamOnly) {
      expect(row.sources.every((source) => source.checked === ECHO_HUB_CHECKED)).toBe(true);
      expect(row.sources.some((source) => source.url.startsWith("https://github.com/HuskerMinion/"))).toBe(true);
    }
  });

  it("moves a model out of the upstream-only group as soon as a playbook covers it", () => {
    const template = echoPlaybooks.find((playbook) => playbook.id === "techo5-echo-show-8-1")!;
    const added: FirmwarePlaybook = {
      ...template,
      id: "techo5-echo-show-8-2",
      targets: [{ ...template.targets[0]!, marketing_name: "Amazon Echo Show 8 (2nd Generation, 2021)", model_numbers: ["A8H3N2"], codenames: ["athena"] }],
    };
    const next = buildEchoHubRows([...playbooks, added]);
    expect(next.upstreamOnly.some((row) => row.modelNumber === "A8H3N2")).toBe(false);
    expect(next.supported.find((row) => row.slug === "techo5-echo-show-8-2")?.href.en)
      .toBe("/firmware/techo5-echo-show-8-2");
    expect(next.supported).toHaveLength(rows.supported.length + 1);
    expect(next.upstreamOnly).toHaveLength(rows.upstreamOnly.length - 1);
  });

  it("ignores playbooks from other families and lists nothing without playbooks", () => {
    const others = playbooks.filter((playbook) => playbook.family !== ECHO_HUB_FAMILY);
    const none = buildEchoHubRows(others);
    expect(none.supported).toEqual([]);
    expect(none.upstreamOnly).toHaveLength(UPSTREAM_ECHO_MODELS.length);
    expect(none.upstreamOnly.every((row) => row.href === null)).toBe(true);
  });

  it("states unsupported models with a source and never overlaps a listed model", () => {
    expect(ECHO_NOT_SUPPORTED.length).toBeGreaterThan(5);
    const listed = UPSTREAM_ECHO_MODELS.map((model) => model.modelNumber);
    for (const entry of ECHO_NOT_SUPPORTED) {
      expect(entry.sources.length, entry.name.en).toBeGreaterThan(0);
      expect(entry.sources.every((source) => DATE.test(source.checked) && /^https:\/\//.test(source.url))).toBe(true);
      expect(entry.name.ja).toMatch(/Echo/);
      expect(entry.reason.ja).toMatch(JAPANESE);
      for (const model of listed) expect(`${entry.name.en} ${entry.reason.en}`).not.toContain(model);
    }
    const names = ECHO_NOT_SUPPORTED.map((entry) => entry.name.en).join(" | ");
    expect(names).toMatch(/Echo Show 5 \(3rd Generation\)/);
    expect(names).toMatch(/Echo Show 15/);
  });

  it("only cites sources that were loaded on the recorded date", () => {
    for (const source of Object.values(ECHO_HUB_SOURCES)) {
      expect(source.url).toMatch(/^https:\/\/(github\.com\/HuskerMinion\/|digprjsurvey\.amazon\.com\/)/);
      expect(source.checked).toBe(ECHO_HUB_CHECKED);
      expect(source.label.ja).toMatch(JAPANESE);
    }
  });
});

describe("Amazon Echo firmware hub FAQ", () => {
  const en = buildEchoHubFaqs(rows, "en");
  const ja = buildEchoHubFaqs(rows, "ja");

  it("answers the searched questions in both languages from the row data", () => {
    expect(en.length).toBeGreaterThanOrEqual(8);
    expect(ja).toHaveLength(en.length);
    const text = en.map((item) => `${item.q} ${item.a}`).join("\n");
    for (const model of ["C76N8S", "H23K37", "C7H6N3", "A8H3N2", "C2N6L4", "VN94DQ", "RS03QR"]) {
      expect(text, `FAQ never mentions ${model}`).toContain(model);
    }
    expect(text).toMatch(/custom firmware/i);
    expect(text).toMatch(/TWRP/);
    expect(text).toMatch(/brick/i);
    expect(text).toMatch(/human-run only/i);
    for (const item of [...en, ...ja]) {
      expect(item.q.length).toBeGreaterThan(8);
      expect(item.a.length).toBeGreaterThan(40);
    }
    for (const item of ja) {
      expect(item.q).toMatch(JAPANESE);
      expect(item.a).toMatch(JAPANESE);
    }
    expect(ja.map((item) => item.q).join("\n")).toMatch(/改造/);
  });

  it("reports the playbook rating, not a stronger one, and marks upstream-only models", () => {
    const text = en.map((item) => item.a).join("\n");
    for (const row of rows.supported) {
      expect(text).toContain(compatibilityLabels[row.compatibility]);
    }
    const dot5 = en.find((item) => /Echo Dot 5/i.test(item.q));
    expect(dot5?.a).toMatch(/no playbook/i);
    expect(dot5?.a).toMatch(/has not checked/i);
    expect(text).not.toMatch(/Hackshop (has )?(tested|verified) (it|this|the install)/i);
    expect(text).not.toMatch(/guaranteed|safe to flash|cannot brick/i);
  });

  it("drops the playbook wording when the playbook is gone", () => {
    const without = buildEchoHubRows(playbooks.filter((playbook) => playbook.id !== "techo5-echo-spot-1"));
    const spot = buildEchoHubFaqs(without, "en").find((item) => /Echo Spot/i.test(item.q));
    expect(spot?.a).toMatch(/no playbook/i);
  });
});

describe("Amazon Echo firmware hub metadata and structured data", () => {
  it("uses a searched, unique title and description in English", () => {
    const { title, description, h1 } = ECHO_HUB_COPY.en;
    expect(title.startsWith("Amazon Echo Custom Firmware")).toBe(true);
    expect(title.endsWith(SITE_NAME_SUFFIX)).toBe(true);
    expect(title.length).toBeLessThanOrEqual(MAX_SEO_TITLE_LENGTH);
    expect(description.length).toBeLessThanOrEqual(MAX_SEO_DESCRIPTION_LENGTH);
    expect(description.length).toBeGreaterThan(100);
    expect(h1).toMatch(/which/i);
    expect(playbooks.map(buildFirmwareTitle)).not.toContain(title);
    expect(playbooks.map(buildFirmwareDescription)).not.toContain(description);
    expect(englishHub.metadata.alternates?.canonical).toBe("/firmware/amazon-echo");
    expect(englishHub.metadata.alternates?.languages).toMatchObject({ ja: "/ja/firmware/amazon-echo" });
  });

  it("uses a Japanese title that names the unsupported searches near the top", () => {
    const { title, description } = ECHO_HUB_COPY.ja;
    expect(title).toMatch(/改造/);
    expect(title).toMatch(/カスタムファームウェア/);
    expect(description).toMatch(/Echo Show 15/);
    expect(description).toMatch(/第3世代/);
    expect(japaneseHub.metadata.alternates?.canonical).toBe("/ja/firmware/amazon-echo");
    expect(japaneseHub.metadata.alternates?.languages).toMatchObject({ en: "/firmware/amazon-echo" });
  });

  it.each(["en", "ja"] as const)("builds truthful %s JSON-LD with real playbook URLs only", (locale) => {
    const faqs = buildEchoHubFaqs(rows, locale);
    const graph = buildEchoHubJsonLd(rows, faqs, locale)["@graph"] as Array<Record<string, unknown>>;
    expect(graph.map((node) => node["@type"])).toEqual(["CollectionPage", "ItemList", "FAQPage", "BreadcrumbList"]);
    const list = graph[1] as { numberOfItems: number; itemListElement: Array<{ url: string; name: string }> };
    expect(list.numberOfItems).toBe(rows.supported.length);
    const base = locale === "ja" ? "https://www.hackshop.dev/ja/firmware/" : "https://www.hackshop.dev/firmware/";
    for (const item of list.itemListElement) {
      expect(item.url.startsWith(base)).toBe(true);
      expect(slugs.has(item.url.slice(base.length))).toBe(true);
    }
    const faq = graph[2] as { mainEntity: unknown[] };
    expect(faq.mainEntity).toHaveLength(faqs.length);
    const crumbs = graph[3] as { itemListElement: Array<{ item: string }> };
    expect(crumbs.itemListElement.at(-1)?.item).toBe(`https://www.hackshop.dev${ECHO_HUB_PATHS[locale]}`);
    const json = JSON.stringify(graph);
    expect(json).not.toMatch(/HowTo|aggregateRating|"review"|ratingValue/);
    for (const row of rows.upstreamOnly) expect(JSON.stringify(list)).not.toContain(row.modelNumber);
    if (locale === "ja") {
      expect(list.itemListElement.map((item) => item.name)).toEqual(rows.supported.map((row) => row.upstream!.name.ja));
    }
  });
});

describe("Amazon Echo firmware hub pages", () => {
  const english = renderToStaticMarkup(createElement(EchoHubContent));
  const japanese = renderToStaticMarkup(createElement(japaneseHub.default));

  it("does not collide with a playbook slug", () => {
    expect(slugs.has(ECHO_HUB_SLUG)).toBe(false);
    expect(ECHO_HUB_PATHS).toEqual({ en: "/firmware/amazon-echo", ja: "/ja/firmware/amazon-echo" });
  });

  it("links every English playbook row and nothing that is not a real playbook", () => {
    const hrefs = expectFirmwareLinksResolve(english, "");
    for (const row of rows.supported) expect(hrefs).toContain(row.href.en);
    expect(hrefs).toContain("/firmware");
    // The "Make this" block names the project page (/uses is the main page per project).
    expect(hrefs).toContain("/uses/old-echo-muse-speaker");
    expect(echoHubInternalLinks(rows, "en").every((href) => hrefs.includes(href))).toBe(true);
    // Every internal link is one the pure link builder knows about.
    const known = new Set(echoHubInternalLinks(rows, "en"));
    expect(hrefs.filter((href) => !known.has(href))).toEqual([]);
  });

  it("links every Japanese playbook row to the Japanese playbook", () => {
    const hrefs = expectFirmwareLinksResolve(japanese, "/ja");
    for (const row of rows.supported) expect(hrefs).toContain(row.href.ja);
    expect(hrefs).toContain("/ja/firmware");
    expect(hrefs).toContain("/ja/uses/old-echo-muse-speaker");
    expect(echoHubInternalLinks(rows, "ja").every((href) => hrefs.includes(href))).toBe(true);
    const known = new Set(echoHubInternalLinks(rows, "ja"));
    expect(hrefs.filter((href) => !known.has(href))).toEqual([]);
  });

  it("shows upstream-only models in their own group with source and date, without a link", () => {
    expect(english).toMatch(/listed by the upstream project; Hackshop has no playbook and has not checked it/i);
    for (const row of rows.upstreamOnly) {
      expect(english).toContain(row.modelNumber);
      expect(japanese).toContain(row.modelNumber);
      // No anchor wraps an upstream-only model number.
      expect(english).not.toMatch(new RegExp(`<a [^>]*href="/[^"]*"[^>]*>[^<]*${row.modelNumber}`));
      expect(japanese).not.toMatch(new RegExp(`<a [^>]*href="/[^"]*"[^>]*>[^<]*${row.modelNumber}`));
    }
    expect(english).toContain("https://github.com/HuskerMinion/techo5");
    expect(english).toContain(ECHO_HUB_CHECKED);
    expect(japanese).toContain(ECHO_HUB_CHECKED);
  });

  it("keeps the brick-risk and human-run framing and claims no Hackshop testing", () => {
    expect(english).toMatch(/brick/i);
    expect(english).toMatch(/human-run only/i);
    expect(english).toMatch(/Hackshop has not (run|tested)/i);
    expect(english).not.toMatch(/<script(?! type="application\/ld\+json")/);
    expect(japanese).toMatch(/文鎮化/);
    expect(japanese).toMatch(/Hackshop では実機で確認していません|Hackshop は実機で確認していません/);
  });

  it("renders the Japanese page in Japanese with the unsupported models near the top", () => {
    expect(japanese).toContain(`<h1>${ECHO_HUB_COPY.ja.title}</h1>`);
    expect(japanese).not.toMatch(/<main\b/);
    expect(japanese).toMatch(/出典/);
    const intro = japanese.slice(0, japanese.indexOf("<section"));
    expect(intro).toMatch(/Echo Show 15/);
    expect(intro).toMatch(/第3世代/);
    expect(japanese).toMatch(/改造/);
    expect(japanese).toMatch(/型番/);
    // The Japanese firmware pages name upstream unlock sources without hyperlinking them.
    expect(japanese).not.toMatch(/href="https:\/\/github\.com\/HuskerMinion/);
    expect(japanese).toContain("github.com / HuskerMinion/techo5");
  });

  it("embeds JSON-LD on both pages", () => {
    expect(english).toContain('"@type":"FAQPage"');
    expect(japanese).toContain('"@type":"FAQPage"');
  });
});

describe("Amazon Echo firmware hub discovery", () => {
  it("is in the sitemap with reciprocal English and Japanese alternates", () => {
    const entries = sitemap();
    const site = "https://www.hackshop.dev";
    const en = entries.find((entry) => entry.url === site + ECHO_HUB_PATHS.en);
    const ja = entries.find((entry) => entry.url === site + ECHO_HUB_PATHS.ja);
    expect(en, "missing English hub in sitemap").toBeDefined();
    expect(ja, "missing Japanese hub in sitemap").toBeDefined();
    expect(en?.alternates?.languages).toEqual({ en: site + ECHO_HUB_PATHS.en, ja: site + ECHO_HUB_PATHS.ja, "x-default": site + ECHO_HUB_PATHS.en });
    expect(ja?.alternates).toEqual(en?.alternates);
    expect(entries.filter((entry) => entry.url.endsWith("/firmware/amazon-echo"))).toHaveLength(2);
  });

  it("is linked from both firmware indexes", () => {
    const englishIndex = readFileSync(join(process.cwd(), "site/app/(en)/firmware/page.tsx"), "utf8");
    expect(englishIndex).toMatch(/ECHO_HUB_PATHS\.en|"\/firmware\/amazon-echo"/);
    const markup = renderToStaticMarkup(createElement(japaneseIndex.default));
    expect(markup).toContain('href="/ja/firmware/amazon-echo"');
  });

  it("is linked from every Echo playbook page and from no other playbook", async () => {
    const englishDetail = readFileSync(join(process.cwd(), "site/app/(en)/firmware/[slug]/page.tsx"), "utf8");
    expect(englishDetail).toMatch(/ECHO_HUB_FAMILY/);
    expect(englishDetail).toMatch(/ECHO_HUB_PATHS\.en/);
    expect(englishDetail).toContain('<RelatedGuides locale="en" from="firmware" device={playbook.device_id} />');
    for (const playbook of playbooks) {
      const markup = renderToStaticMarkup(
        await japaneseDetail.default({ params: Promise.resolve({ slug: playbook.id }) }),
      );
      expect(markup.includes('href="/ja/firmware/amazon-echo"'), playbook.id)
        .toBe(playbook.family === ECHO_HUB_FAMILY);
    }
  });
});

describe("Echo playbook wording matches the upstream source", () => {
  const byId = new Map(playbooks.map((playbook) => [playbook.id, playbook]));

  it("no longer says later Echo Dots are unsupported upstream", () => {
    const dot = byId.get("techo5-echo-dot-2")!;
    expect(dot.targets[0]!.note).not.toMatch(/later Dots are unsupported/i);
    expect(dot.targets[0]!.note).toMatch(/no playbook/i);
    expect(firmwareNote(dot)).not.toMatch(/TECHO5 の対象は第2世代の Echo Dot です/);
  });

  it("does not claim TWRP stays in place on the Echo Dot 2", () => {
    const dot = byId.get("techo5-echo-dot-2")!;
    const text = JSON.stringify(dot);
    expect(text).not.toMatch(/retaining TWRP|Keep TWRP intact|TWRP remains reachable/);
    expect(dot.recovery.instructions).toMatch(/backup/i);
    // TWRP is gone from recovery after the install, so the level must not promise an on-device recovery.
    expect(dot.recovery.level).toBe("serial");
  });

  it("cites the Dot and Spot repositories for the Dot and Spot playbooks", () => {
    expect(byId.get("techo5-echo-dot-2")!.sources.map((source) => source.url))
      .toContain("https://github.com/HuskerMinion/techo5-dot");
    expect(byId.get("techo5-echo-spot-1")!.sources.map((source) => source.url))
      .toContain("https://github.com/HuskerMinion/techo5-spot");
    for (const id of ["techo5-echo-dot-2", "techo5-echo-spot-1"]) {
      expect(byId.get(id)!.recovery.url).not.toBe("https://github.com/HuskerMinion/techo5/blob/main/docs/install.md");
    }
  });

  it("states the LineageOS base build each Show playbook depends on", () => {
    for (const [id, build] of [["techo5-echo-show-5-2", "v0.4"], ["techo5-echo-show-5-1", "v0.7"], ["techo5-echo-show-8-1", "v0.5"]] as const) {
      const prerequisites = byId.get(id)!.prerequisites.join(" | ");
      expect(prerequisites, id).toMatch(/2026-09-04/);
      expect(prerequisites, id).toContain(build);
      // Only the getting started guide gives the version numbers of the unsupported builds.
      expect(byId.get(id)!.sources.map((source) => source.url))
        .toContain("https://github.com/HuskerMinion/techo5/blob/main/docs/getting-started.md");
    }
  });

  it("attributes the Echo Show 8 experimental rating to Hackshop in Japanese", () => {
    const note = firmwareNote(byId.get("techo5-echo-show-8-1")!);
    expect(note).not.toMatch(/TECHO5 の資料では初代 Echo Show 8 への対応は実験段階/);
    expect(note).toMatch(/Hackshop/);
  });

  it("keeps both playbook copies byte-identical", () => {
    const root = readFileSync(join(process.cwd(), "firmware-playbooks.json"));
    const site = readFileSync(join(process.cwd(), "site/firmware-playbooks.json"));
    expect(root.equals(site)).toBe(true);
  });
});
