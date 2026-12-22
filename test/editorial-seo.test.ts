import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import wave2Posts from "../content/editorial/wave2-content.json";
import { editorialPosts, getEditorialPost } from "../site/lib/editorial";
import {
  formatCatalogPrice,
  selectArticleConversionKind,
  selectMuseBoardIdsForPost,
} from "../site/lib/editorial-conversion";

const root = process.cwd();
const catalog = JSON.parse(readFileSync(join(root, "catalog.json"), "utf8")) as Array<{ id: string }>;
const catalogIds = new Set(catalog.map((d) => d.id));

describe("editorial Wave-2 FAQs and striking-distance SEO upgrades", () => {
  it("populates 3-4 accurate, visible FAQs on all 10 Wave-2 guides for FAQPage JSON-LD", () => {
    expect(wave2Posts).toHaveLength(10);
    for (const raw of wave2Posts) {
      const post = getEditorialPost(raw.slug);
      expect(post, `missing post ${raw.slug}`).toBeDefined();
      const faq = post!.faq ?? [];
      expect(faq.length, `${raw.slug} should have 3-4 FAQs`).toBeGreaterThanOrEqual(3);
      expect(faq.length, `${raw.slug} should have 3-4 FAQs`).toBeLessThanOrEqual(4);
      for (const item of faq) {
        expect(item.q.trim().length).toBeGreaterThan(15);
        expect(item.a.trim().length).toBeGreaterThan(40);
        // Ensure every FAQ question in JSON-LD is visibly rendered in bodyHtml.
        expect(post!.bodyHtml, `${raw.slug} bodyHtml should render FAQ question`).toContain(item.q);
      }
    }
  });

  it("upgrades get-something-3d-printed-without-a-printer with quick comparison table and calculator link", () => {
    const post = getEditorialPost("get-something-3d-printed-without-a-printer");
    expect(post).toBeDefined();
    expect(post!.updatedAt).toBe("2026-12-07");
    expect(post!.bodyHtml).toContain("Public library");
    expect(post!.bodyHtml).toContain("Makerspace or Fab Lab");
    expect(post!.bodyHtml).toContain("JLC3DP");
    expect(post!.bodyHtml).toContain("Craftcloud");
    expect(post!.bodyHtml).toContain("<th>File type</th>");
    expect(post!.bodyHtml).toContain("/tools/3d-print-cost-calculator");
    expect(post!.faq?.some((item) => /free/i.test(item.q))).toBe(true);
  });

  it("upgrades Muse striking-distance guides with grounded board and extension coverage", () => {
    const setups = getEditorialPost("best-muse-gadget-setups");
    const pi = getEditorialPost("muse-on-a-raspberry-pi");
    const desk = getEditorialPost("muse-desk-companion-watcher-vs-waveshare-vs-aipi");

    for (const post of [setups, pi, desk]) {
      expect(post).toBeDefined();
      expect(post!.updatedAt).toBe(post === pi ? "2026-12-22" : "2026-12-22");
    }

    expect(setups!.bodyHtml).toContain("Guition JC3248W535");
    expect(setups!.bodyHtml).toContain("Cardputer ADV");
    expect(setups!.bodyHtml).toContain("StickC Plus2");
    expect(setups!.bodyHtml).toContain("muse-widgets");
    expect(setups!.bodyHtml).toContain("CONFIG_MUSE_JC3248W535_MIC_GPIO");
    expect(setups!.bodyHtml).toContain("230400");

    expect(pi!.bodyHtml).toContain("/etc/musegadget/commands.d/");
    expect(pi!.bodyHtml).toContain("musegadget send-user-msg");
    expect(pi!.bodyHtml).toContain("muse-widgets");

    expect(desk!.bodyHtml).toContain("Guition JC3248W535");
    expect(desk!.bodyHtml).toContain("Cardputer ADV");
    expect(desk!.bodyHtml).toContain("StickC Plus2");
  });

  it("keeps all editorial HTML safe and free of scripts, iframes, or inline handlers", () => {
    for (const post of editorialPosts) {
      expect(post.bodyHtml, `${post.slug} contains unsafe HTML`).not.toMatch(/<script|<iframe|\bon\w+=/i);
    }
    const bodyPost = getEditorialPost("give-your-ai-agent-a-body");
    expect(bodyPost).toBeDefined();
    expect(bodyPost!.faq?.length).toBeGreaterThanOrEqual(4);
  });
});

describe("editorial contextual conversion card selection", () => {
  it("routes every editorial post to a valid conversion kind and verified catalog boards", () => {
    for (const post of editorialPosts) {
      const kind = selectArticleConversionKind(post);
      expect(["muse-boards", "3d-printing", "field-guides"]).toContain(kind);
      if (kind === "muse-boards") {
        const boardIds = selectMuseBoardIdsForPost(post);
        expect(boardIds.length).toBeGreaterThanOrEqual(2);
        expect(boardIds.length).toBeLessThanOrEqual(3);
        for (const id of boardIds) {
          expect(catalogIds.has(id), `unknown board id ${id} for ${post.slug}`).toBe(true);
        }
      }
    }

    expect(selectArticleConversionKind(getEditorialPost("get-something-3d-printed-without-a-printer")!)).toBe(
      "3d-printing",
    );
    expect(selectArticleConversionKind(getEditorialPost("should-you-buy-a-3d-printer")!)).toBe("3d-printing");
    expect(selectArticleConversionKind(getEditorialPost("used-hardware-hackability-checklist")!)).toBe("field-guides");
    expect(selectArticleConversionKind(getEditorialPost("best-muse-gadget-setups")!)).toBe("muse-boards");
    expect(selectArticleConversionKind(getEditorialPost("give-your-ai-agent-a-body")!)).toBe("muse-boards");
    expect(selectMuseBoardIdsForPost(getEditorialPost("muse-on-a-raspberry-pi")!)).toContain("raspberry-pi-5");
    expect(formatCatalogPrice(40, 42)).toBe("$40–$42");
    expect(formatCatalogPrice(61, 61)).toBe("$61");
    expect(formatCatalogPrice(null, null)).toBe("Check seller");
  });

  it("wires ArticleConversionCard into desktop sidebar and mobile article footer on /resources/[slug]", () => {
    const page = readFileSync(join(root, "site/app/(en)/resources/[slug]/page.tsx"), "utf8");
    expect(page).toContain("ArticleConversionCard");
    expect(page).toContain('variant="sidebar"');
    expect(page).toContain('variant="mobile"');
    expect(page).toContain("HardwareGuideMedia");
    expect(page).toContain('"@type": "FAQPage"');
  });
});
