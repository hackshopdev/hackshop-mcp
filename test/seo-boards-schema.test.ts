import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { CommunityGallery } from "../site/components/community/CommunityContent";
import { NextStepBar } from "../site/components/NextStepBar";
import { allBoardSlugs, boardPath, deviceIdForSlug } from "../site/lib/board-slugs";
import { buildPlanForDevice } from "../site/lib/build-plan-data";
import { communityEditorialEntries } from "../site/lib/community/editorial";
import { hasImage } from "../site/lib/image-sources";
import { getMusePageData } from "../site/lib/muse-page";
import {
  buildGuideDescription,
  buildGuideJsonLd,
  buildGuideTitle,
  collectionPageJsonLd,
  museBoardDescription,
  museBoardFaqs,
  museBoardJsonLd,
  museBoardTitle,
} from "../site/lib/seo-schema";
import { difficultyFor } from "../site/lib/ui/difficulty";

const site = (path: string) => readFileSync(join(process.cwd(), "site", path), "utf8");

describe("Item 6: /muse/[slug] board review SEO & Rich Snippets", () => {
  const data = getMusePageData();
  const allRows = [
    ...data.esp32.boards,
    ...data.linux.officialBoards,
    ...data.linux.possibleBoards,
  ];
  const rowById = new Map(allRows.map((row) => [row.device.id, row]));

  it("keeps every /muse/[slug] title <= 60 chars with unified '· Hackshop' suffix", () => {
    for (const slug of allBoardSlugs()) {
      const deviceId = deviceIdForSlug(slug)!;
      const row = rowById.get(deviceId)!;
      const title = museBoardTitle(row.device.name, deviceId);
      expect(title.length, `${slug}: ${title}`).toBeLessThanOrEqual(60);
      expect(title, slug).toMatch(/ · Hackshop$/);
      expect(title.toLowerCase(), slug).toContain("specs");
    }
  });

  it("differentiates /muse/[slug] titles & descriptions from /build/[deviceId]", () => {
    for (const slug of allBoardSlugs()) {
      const deviceId = deviceIdForSlug(slug)!;
      const row = rowById.get(deviceId)!;
      const plan = buildPlanForDevice(deviceId)!;
      const boardTitle = museBoardTitle(row.device.name, deviceId);
      const buildTitle = buildGuideTitle(plan);
      const boardDesc = museBoardDescription(row, difficultyFor(deviceId));
      const buildDesc = buildGuideDescription(plan);

      expect(boardTitle).not.toBe(buildTitle);
      expect(boardDesc).not.toBe(buildDesc);
      expect(boardDesc.length, `${slug} boardDesc`).toBeLessThanOrEqual(160);
      expect(buildDesc.length, `${slug} buildDesc`).toBeLessThanOrEqual(160);
      expect(boardDesc, `${slug} boardDesc clean`).not.toMatch(/[&(]\.?$/);
      expect(buildDesc, `${slug} buildDesc clean`).not.toMatch(/[&(]\.?$/);
      expect(buildTitle, slug).toMatch(/^How to Build & (Flash|Set Up) .+ · Hackshop$/);
    }
  });

  it("emits Product + Offer/AggregateOffer + BreadcrumbList + 3-4 FAQPage entries for Muse boards", () => {
    for (const slug of allBoardSlugs()) {
      const deviceId = deviceIdForSlug(slug)!;
      const row = rowById.get(deviceId)!;
      const plan = buildPlanForDevice(deviceId);
      const difficulty = difficultyFor(deviceId);
      const faqs = museBoardFaqs(row, plan, difficulty);

      expect(faqs.length, slug).toBeGreaterThanOrEqual(3);
      expect(faqs.length, slug).toBeLessThanOrEqual(4);
      for (const item of faqs) {
        expect(item.question.length).toBeGreaterThan(10);
        expect(item.answer.length).toBeGreaterThan(20);
        // Respect site copy guards
        expect(item.answer).not.toMatch(/with spoken replies|spoken replies and|hear Muse answer|"Spoken"/i);
      }

      const jsonLd = museBoardJsonLd({
        slug,
        row,
        description: museBoardDescription(row, difficulty),
        faqs,
        hasPhoto: hasImage(deviceId),
      }) as { "@context": string; "@graph": Array<Record<string, unknown>> };

      expect(jsonLd["@context"]).toBe("https://schema.org");
      const types = jsonLd["@graph"].map((node) => node["@type"]);
      expect(types).toEqual(["Product", "BreadcrumbList", "FAQPage"]);

      const product = jsonLd["@graph"][0];
      expect(product.name).toBe(row.device.name);
      expect(product.sku).toBe(deviceId);

      const hasVerifiedPrice =
        row.device.est_used_price_usd_min !== undefined ||
        row.device.est_used_price_usd_max !== undefined;
      if (hasVerifiedPrice) {
        const offers = product.offers as Record<string, unknown>;
        expect(offers).toBeDefined();
        expect(offers.priceCurrency).toBe("USD");
        expect(["Offer", "AggregateOffer"]).toContain(offers["@type"]);
      } else {
        expect(product.offers).toBeUndefined();
      }
    }
  });

  it("includes key flash warning in SenseCAP Watcher build description and FAQ", () => {
    const watcherPlan = buildPlanForDevice("seeed-sensecap-watcher")!;
    const desc = buildGuideDescription(watcherPlan);
    expect(desc.toLowerCase()).toContain("nvsfactory");
    expect(desc.length).toBeLessThanOrEqual(160);

    const watcherRow = rowById.get("seeed-sensecap-watcher")!;
    const faqs = museBoardFaqs(watcherRow, watcherPlan, difficultyFor("seeed-sensecap-watcher"));
    expect(faqs.some((f) => f.answer.includes("nvsfactory"))).toBe(true);
  });

  it("matches board FAQ time and cable claims to the corresponding plan", () => {
    for (const slug of allBoardSlugs()) {
      const id = deviceIdForSlug(slug)!;
      const plan = buildPlanForDevice(id)!;
      const answers = museBoardFaqs(rowById.get(id)!, plan).map(question => question.answer).join(" ");
      expect(answers, id).not.toContain("30 to 45 minutes");
      if (plan.est_time_label) expect(answers, id).toContain(plan.est_time_label);
      const cable = plan.parts.find(part => part.required && /data cable/i.test(part.name));
      if (cable) expect(answers, id).toContain(cable.name);
      if (cable?.name !== "USB-C data cable") expect(answers, id).not.toContain("USB-C data cable");
    }
  });
});

describe("Item 6: /build/[deviceId] HowTo & BreadcrumbList JSON-LD", () => {
  it("maps plan.steps and plan.parts into HowTo JSON-LD with BreadcrumbList", () => {
    const plan = buildPlanForDevice("m5stack-sticks3")!;
    const boardHref = boardPath("m5stack-sticks3");
    const jsonLd = buildGuideJsonLd({
      plan,
      boardHref,
      description: buildGuideDescription(plan),
    }) as { "@context": string; "@graph": Array<Record<string, unknown>> };

    expect(jsonLd["@context"]).toBe("https://schema.org");
    const [howTo, breadcrumb] = jsonLd["@graph"];
    expect(howTo["@type"]).toBe("HowTo");
    expect(plan.est_time_label).toBe("1-2 hr setup");
    expect(howTo.totalTime).toBe("PT2H");
    expect((howTo.supply as unknown[]).length).toBe(plan.parts.length);
    expect((howTo.step as unknown[]).length).toBe(plan.steps.length);
    expect(breadcrumb["@type"]).toBe("BreadcrumbList");
    expect((breadcrumb.itemListElement as unknown[]).length).toBe(4);
  });
});

describe("Item 6: /muse, /displays, and /community SEO + typo fix", () => {
  it("tightens /muse meta description into 140-155 chars", () => {
    const source = site("app/(en)/muse/page.tsx");
    const match = source.match(/const DESCRIPTION =\s*\n?\s*"([^"]+)"/);
    expect(match).not.toBeNull();
    const desc = match![1];
    expect(desc.length).toBeGreaterThanOrEqual(140);
    expect(desc.length).toBeLessThanOrEqual(155);
  });

  it("unifies '· Hackshop' brand suffix on /displays and /community and builds CollectionPage JSON-LD", () => {
    expect(site("app/(en)/displays/page.tsx")).toContain("Cheap displays and design ideas · Hackshop");
    expect(site("app/(en)/displays/page.tsx")).not.toContain("| hackshop");
    expect(site("app/(en)/community/page.tsx")).toContain("Community builds and ideas · Hackshop");
    expect(site("app/(en)/community/page.tsx")).not.toContain("| Hackshop");

    const entries = communityEditorialEntries();
    const communityLd = collectionPageJsonLd({
      path: "/community",
      pageName: "Community builds and ideas · Hackshop",
      description: "Test description",
      breadcrumbName: "Community",
      listName: "Hackshop community concepts and builds",
      items: entries.map((e) => ({ name: e.title, url: `/community/${e.slug}` })),
    }) as { "@graph": Array<Record<string, unknown>> };

    expect(communityLd["@graph"].map((n) => n["@type"])).toEqual([
      "CollectionPage",
      "ItemList",
      "BreadcrumbList",
    ]);
  });

  it("fixes the /community H1 spacing typo so text reads 'A place for things you make.'", () => {
    const html = renderToStaticMarkup(createElement(CommunityGallery));
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    expect(h1Match).not.toBeNull();
    const plainH1 = h1Match![1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    expect(plainH1).toBe("A place for things you make.");
    expect(plainH1).not.toContain("forthings");
  });
});

describe("Item 12: NextStepBar reusable component", () => {
  it("renders contextual next-step cards for internal and external destinations", () => {
    const html = renderToStaticMarkup(
      createElement(NextStepBar, {
        heading: "Keep going",
        items: [
          {
            eyebrow: "Guide",
            title: "Build & flash",
            description: "Follow the steps.",
            href: "/build/m5stack-sticks3",
            cta: "Open guide",
          },
          {
            eyebrow: "Tool",
            title: "ESP32 Port Finder",
            description: "Find your serial port.",
            href: "/tools/esp32-port-finder",
          },
        ],
      }),
    );

    expect(html).toContain("data-next-step-bar");
    expect(html).toContain('href="/build/m5stack-sticks3"');
    expect(html).toContain('href="/tools/esp32-port-finder"');
    expect(html).toContain("Open guide");
  });
});
