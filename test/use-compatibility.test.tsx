import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { MakeThis } from "@/components/uses/MakeThis";
import { UseCasePage } from "@/components/uses/UseCasePage";
import { UsesIndex } from "@/components/uses/UsesIndex";
import {
  USE_CASES, projectCard, projectBuyLink, projectsForDevice, projectsForDevices, useCaseFor,
  useCaseJsonLd, useCaseHardware, usePath, usesSitemapEntries, type UsesLocale,
} from "@/lib/uses";

vi.mock("../site/node_modules/next/navigation.js", async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ push: () => undefined }),
  usePathname: () => "/uses",
}));

const unsupported = [
  ["freenove-fnk0104b", "plane-radar"],
  ["freenove-fnk0104b", "touchscreen-chess"],
  ["amazon-echo-show-5-1st-gen-techo5", "old-echo-muse-speaker"],
  ["amazon-echo-show-8-1st-gen-techo5", "old-echo-muse-speaker"],
  ["m5stack-sticks3", "claude-lamp"],
  ["m5stack-stickc-plus2", "claude-lamp"],
] as const;

function deviceProjects(id: string, locale: UsesLocale) {
  return renderToStaticMarkup(createElement(MakeThis, { deviceIds: [id], locale, surface: "device_page" }));
}

describe.each(["en", "ja"] as const)("Use-case compatibility (%s)", locale => {
  const ja = locale === "ja";
  for (const [device, slug] of unsupported) {
    it(`doesn't sell ${slug} as working on ${device}`, () => {
      const page = renderToStaticMarkup(createElement(UseCasePage, { useCase: useCaseFor(slug)!, locale }));
      expect(page).not.toContain("Other boards that work");
      expect(page).toContain(ja ? "比較用" : "Comparison only");
      expect(projectsForDevice(device).map(project => project.useCase.slug)).not.toContain(slug);
      expect(deviceProjects(device, locale)).not.toContain(usePath(slug, locale));
    });
  }

  it("keeps the matching board and its firmware visible", () => {
    expect(deviceProjects("freenove-fnk0104b", locale)).toContain(usePath("pocket-muse-phone", locale));
    for (const slug of ["plane-radar", "touchscreen-chess"] as const) {
      expect(deviceProjects("sunton-esp32-2432s028r", locale)).toContain(usePath(slug, locale));
    }
    expect(deviceProjects("amazon-echo-show-5-2nd-gen-techo5", locale)).toContain(usePath("old-echo-muse-speaker", locale));
    expect(deviceProjects("m5stack-sticks3", locale)).toContain(usePath("push-to-talk-remote", locale));
  });

  it("points to the original Plus firmware without a Plus2 seller or a StickS3 shopping recommendation", () => {
    const useCase = useCaseFor("claude-lamp")!;
    const card = projectCard(useCase, locale);
    expect(card.board).toBe("M5StickC Plus");
    expect(card.source).toBe("https://github.com/anthropics/claude-desktop-buddy");
    expect(card.buy).toBeNull();
    expect(projectBuyLink(useCase, locale)).toBeNull();
    expect(useCaseHardware(useCase, locale).buyUrl).toBeNull();
    expect(useCaseHardware(useCase, locale).id).toBeNull();
    expect(useCaseJsonLd(useCase, locale)["@graph"][0].about?.name).toBe(card.board);
    const html = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale }));
    expect(html).toContain(`href="${card.source}"`);
    expect(html).not.toMatch(/data-uses-cta="buy"|Buy the StickS3|StickS3を選んでください/);
    expect(html.split("<h1>")[1].split("</section>")[0]).toMatch(ja ? /初代M5StickC Plus/ : /original M5StickC Plus/);
    const index = renderToStaticMarkup(createElement(UsesIndex, { locale }));
    const row = index.split('data-uses-target="claude-lamp"')[1].split("</li>")[0];
    expect(row).toContain("M5StickC Plus ·");
    expect(row).not.toMatch(/US\$|¥/);
  });

  it("keeps article modification dates aligned to actual changes in the sitemap", () => {
    const sitemap = usesSitemapEntries();
    for (const useCase of USE_CASES) {
      const article = useCaseJsonLd(useCase, locale)["@graph"][0];
      const entry = sitemap.find(row => row.url === article.url);
      const hasReply = ["desk-buddy", "ai-charm", "push-to-talk-remote", "muse-stopwatch", "fridge-calendar"].includes(useCase.slug);
      const date = hasReply ? "2027-01-01" : ["pocket-muse-phone", "room-air-sensor"].includes(useCase.slug) ? "2026-12-15" : "2026-12-31";
      expect(article.dateModified, useCase.slug).toBe(date);
      expect(entry?.lastModified).toEqual(new Date(date));
    }
    for (const path of ["/uses", "/body"]) {
      const entry = sitemap.find(row => new URL(row.url).pathname === (ja ? "/ja" : "") + path);
      expect(entry?.lastModified).toEqual(new Date("2026-12-31"));
    }
  });

  it("keeps the matching comparison visible on every legitimate alternative", () => {
    for (const useCase of USE_CASES) {
      const page = renderToStaticMarkup(createElement(UseCasePage, { useCase, locale }));
      for (const alternative of useCase.alternatives) {
        if (unsupported.some(([id, slug]) => id === alternative.device && slug === useCase.slug)) continue;
        const html = deviceProjects(alternative.device, locale);
        const anchor = "compare-" + alternative.device;
        expect(page).toContain(`id="${anchor}"`);
        expect(html).toContain(`href="${usePath(useCase.slug, locale)}#${anchor}"`);
        expect(html).not.toMatch(/This board works too|このボードでも作れます/);
        if (["seeed-reterminal-sticky", "apple-ipad-mini-4", "raspberry-pi-4b"].includes(alternative.device)) {
          expect(html).toMatch(ja ? /実機未検証/ : /concept|prototype/i);
        }
      }
    }
  });
});

it("prefers the actual featured board when a record includes both it and a comparison", () => {
  const projects = projectsForDevices(["seeed-reterminal-e1002", "seeed-reterminal-e1001"]);
  expect(projects.find(({ useCase }) => useCase.slug === "fridge-calendar")?.featured).toBe(true);
});
