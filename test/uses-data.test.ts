import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allBoardSlugs } from "../site/lib/board-slugs";
import { allBuildDeviceIds, platformBuildDeviceIds } from "../site/lib/build-plan-data";
import { allFirmwareSlugs } from "../site/lib/firmware-pages";
import { allReverseEngineeringExamples } from "../site/lib/reverse-engineering-pages";
import { guides, guidePath } from "../site/lib/robot-guides";
import { TOOLS } from "../site/lib/tools/catalog";
import { difficultyFor } from "../site/lib/ui/difficulty";
import {
  COMMUNITY_RECORDS,
  USE_CASES,
  USE_SLUGS,
  communityCredit,
  hardwareFor,
  localHref,
  shareLinks,
  useCampaign,
  usePath,
  useCaseJsonLd,
} from "../site/lib/uses";
import { createUsesTracker, usesClick } from "../site/lib/uses/analytics";

const RESEARCH = "/private/tmp/claude-501/s/797055628062/scratchpad/usecases/usecases.json";
const catalog: { id: string }[] = JSON.parse(readFileSync("site/catalog.json", "utf8"));
const BRIEF_SLUGS = [
  "fridge-calendar",
  "desk-buddy",
  "ai-charm",
  "muse-stopwatch",
  "claude-lamp",
  "push-to-talk-remote",
  "old-echo-muse-speaker",
  "pocket-muse-phone",
  "morning-printer",
  "agent-status-board",
  "plane-radar",
  "touchscreen-chess",
  "room-air-sensor",
];

/** Every site path a /uses page links to must be a page that exists. */
function sitePathExists(path: string): boolean {
  const [section, slug, extra] = path.split("/").filter(Boolean);
  if (extra) return false;
  switch (section) {
    case "build": return platformBuildDeviceIds().includes(slug);
    case "muse": return allBoardSlugs().includes(slug);
    case "devices": return allBuildDeviceIds().includes(slug);
    case "firmware": return slug === "amazon-echo" || allFirmwareSlugs().includes(slug);
    case "reverse-engineering": return allReverseEngineeringExamples().some((r) => r.id === slug);
    case "guides": return guides.some((g) => guidePath(g, "en") === path);
    case "tools": return TOOLS.some((t) => t.path === path);
    case "displays": return slug === "kitchen-calendar" || slug === "sticky-calendar";
    default: return false;
  }
}

describe("/uses data", () => {
  it("has exactly the slugs every builder links to", () => {
    expect(USE_SLUGS).toEqual(BRIEF_SLUGS);
    expect(USE_CASES.map((u) => u.slug)).toEqual(BRIEF_SLUGS);
  });

  it("has English and Japanese copy for every field", () => {
    for (const u of USE_CASES) {
      for (const key of ["word", "title", "tagline", "metaTitle", "description", "ai"] as const) {
        expect(u[key].en, `${u.slug} ${key}`).toBeTruthy();
        expect(u[key].ja, `${u.slug} ${key}`).toMatch(/[ぁ-んァ-ヶ一-龠]/);
      }
      for (const key of ["whatYouGet", "howItWorks", "extras"] as const) {
        expect(u[key].en.length, `${u.slug} ${key}`).toBeGreaterThan(0);
        expect(u[key].ja.length, `${u.slug} ${key}`).toBe(u[key].en.length);
      }
      if (u.caveats) expect(u.caveats.ja.length).toBe(u.caveats.en.length);
      for (const alt of u.alternatives) expect(alt.note.ja && alt.note.en, alt.device).toBeTruthy();
      expect(u.metaTitle.en.length, u.slug).toBeLessThan(70);
      expect(u.metaTitle.ja.length, u.slug).toBeLessThan(70);
      expect(u.description.en.length, u.slug).toBeLessThanOrEqual(170);
    }
  });

  it("features boards that exist in the catalog, with prices and sellers from it", () => {
    for (const u of USE_CASES) {
      expect(catalog.some((d) => d.id === u.featured), u.featured).toBe(true);
      for (const alt of u.alternatives) expect(catalog.some((d) => d.id === alt.device), alt.device).toBe(true);
      const hw = hardwareFor(u.featured);
      if (u.slug === "old-echo-muse-speaker") {
        expect(hw.priceUsd).toBeNull(); // never invent a used-Echo price
      } else if (u.priceNote) {
        // No structured catalog price: the page shows a dated seller listing instead.
        expect(hw.priceUsd, u.slug).toBeNull();
        expect(u.priceNote.long.en, u.slug).toMatch(/US\$\d.*20\d\d/);
        expect(u.priceNote.long.ja, u.slug).toMatch(/US\$\d/);
      } else {
        expect(hw.priceUsd, u.slug).toMatch(/^US\$\d/);
        expect(hw.buyUrl, u.slug).toMatch(/^https:\/\//);
        expect(hw.checked, u.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
    expect(hardwareFor("m5stack-stopwatch").priceUsd).toBe("US$45");
  });

  it("uses the board's own Muse difficulty where the build is the Muse build", () => {
    // Untimed use cases add work on top of the Muse build (other firmware, a printer script).
    for (const u of USE_CASES.filter((x) => x.build.some((l) => l.href.startsWith("/build/") || l.href.startsWith("/muse/")) && !x.untimed)) {
      expect(u.difficulty.level, u.slug).toBe(difficultyFor(u.featured)?.level);
    }
    expect(USE_CASES.find((u) => u.slug === "old-echo-muse-speaker")?.difficulty.level).toBe("black");
  });

  it("uses existing scenes, labelled as concept images", () => {
    for (const u of USE_CASES) {
      expect(existsSync("site/public" + u.image.src), u.image.src).toBe(true);
      expect(existsSync("site/public" + u.image.poster), u.image.poster).toBe(true);
      expect(u.image.alt.en).toMatch(/^Concept image: /);
      expect(u.image.alt.ja).toMatch(/^イメージ画像：/);
      // The lead image shows the device in its place, 4:3 for the related cards.
      expect(u.image.src).toBe(`/scenes/${u.slug}.webp`);
      expect(u.image.width * 3).toBe(u.image.height * 4);
    }
  });

  it("links only to pages that exist, in both languages", () => {
    for (const u of USE_CASES) {
      const links = [...u.build, ...u.alternatives, ...(u.safety?.links ?? [])];
      for (const link of links) {
        if (/^https:\/\//.test(link.href)) continue;
        expect(sitePathExists(link.href), `${u.slug} → ${link.href}`).toBe(true);
        expect(localHref(link, "ja")).toBe("/ja" + link.href);
      }
      for (const slug of u.related) expect(USE_SLUGS).toContain(slug);
      expect(u.related).not.toContain(u.slug);
    }
  });

  it("frames the old Echo with the firmware safety rules used on Echo playbooks", () => {
    const echo = USE_CASES.find((u) => u.slug === "old-echo-muse-speaker")!;
    expect(echo.safety?.links.map((l) => l.href)).toContain("/firmware/amazon-echo");
    expect(echo.safety?.text.en).toMatch(/human-run only/);
    expect(echo.safety?.text.en).toMatch(/brick/);
    expect(echo.safety?.text.ja).toMatch(/持ち主本人/);
  });
});

describe("/uses community credits", () => {
  it("credits 2 to 5 builds per page (1 for the old Echo, none yet for the experimental P4 phone)", () => {
    const fewer: Record<string, number> = { "old-echo-muse-speaker": 1, "pocket-muse-phone": 0 };
    for (const u of USE_CASES) {
      const [min, max] = [fewer[u.slug] ?? 2, 5];
      expect(u.community.length, u.slug).toBeGreaterThanOrEqual(min);
      expect(u.community.length, u.slug).toBeLessThanOrEqual(max);
      for (const id of u.community) {
        const credit = communityCredit(id);
        expect(credit.what.en && credit.what.ja).toBeTruthy();
        expect(credit.url).toMatch(/^https:\/\//);
        expect(credit.code ?? "").not.toMatch(/hackshop\.dev/);
      }
    }
  });

  it.skipIf(!existsSync(RESEARCH))("copies every record unchanged from usecases.json", () => {
    const research: { records: Record<string, unknown>[] } = JSON.parse(readFileSync(RESEARCH, "utf8"));
    // Records 100 and up come from the 2026-12-19 research pass, not usecases.json.
    for (const record of COMMUNITY_RECORDS.filter((r) => r.id < 100)) {
      const source = research.records.find((r) => r.id === record.id);
      expect(source, String(record.id)).toBeTruthy();
      for (const [key, value] of Object.entries(record)) expect(source![key], `${record.id}.${key}`).toEqual(value);
    }
  });

  it("leaves out builds that started from another site's guide", () => {
    expect(COMMUNITY_RECORDS.some((r) => /larsi-org\/cyd-chess/i.test(r.url + (r.repo ?? "")))).toBe(false);
  });

  it("keeps descriptions in Hackshop's own words, never long quotes", () => {
    for (const record of COMMUNITY_RECORDS) {
      const credit = communityCredit(record.id);
      expect(credit.what.en.split(/\s+/).length, String(record.id)).toBeLessThan(30);
    }
  });
});

describe("/uses sharing and tracking", () => {
  it("tags every share link with utm_source, utm_medium and utm_campaign", () => {
    for (const u of USE_CASES) {
      const links = shareLinks(usePath(u.slug, "ja"), u.title.ja, useCampaign(u.slug));
      const x = new URL(new URL(links.x).searchParams.get("url")!);
      const line = new URL(new URL(links.line).searchParams.get("url")!);
      expect(new URL(links.line).host).toBe("social-plugins.line.me");
      for (const [target, source] of [[x, "x"], [line, "line"]] as const) {
        expect(target.origin + target.pathname).toBe(`https://www.hackshop.dev/ja/uses/${u.slug}`);
        expect(target.searchParams.get("utm_source")).toBe(source);
        expect(target.searchParams.get("utm_medium")).toBe("social");
        expect(target.searchParams.get("utm_campaign")).toBe(`uses_${u.slug}`);
      }
    }
  });

  it("sends views once and clicks with fixed values only", () => {
    const sent: [string, Record<string, string>][] = [];
    const tracker = createUsesTracker((event, props) => sent.push([event, props]), "desk-buddy", "ja", "use_page");
    tracker.viewed();
    tracker.viewed();
    const link = (attrs: Record<string, string>) => ({ closest: () => ({ getAttribute: (name: string) => attrs[name] ?? null }) });
    tracker.clicked(usesClick(link({ "data-uses-cta": "related", "data-uses-target": "ai-charm" }))!);
    expect(usesClick(link({ "data-uses-cta": "https://evil.example" }))).toBeNull();
    expect(usesClick(link({ "data-uses-cta": "buy", "data-uses-target": "<script>" }))).toEqual({ cta: "buy" });
    expect(sent).toEqual([
      ["use_case_viewed", { use_case: "desk-buddy", locale: "ja", cta_surface: "use_page" }],
      ["use_case_link_clicked", { use_case: "desk-buddy", locale: "ja", cta_surface: "use_page", cta: "related", target_use_case: "ai-charm" }],
    ]);
  });
});

it("describes build articles and their hardware without advertising a product for sale", () => {
  for (const project of USE_CASES) {
    for (const locale of ["en", "ja"] as const) {
      const graph = useCaseJsonLd(project, locale)["@graph"];
      expect(graph.map(node => node["@type"])).toEqual(["Article", "BreadcrumbList"]);
      expect(graph[0].about).toEqual({ "@type": "Thing", name: project.referenceBoard ?? hardwareFor(project.featured, locale).name });
    }
  }
});
