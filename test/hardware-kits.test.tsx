import { withStock } from "../site/lib/ui/stock";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { HardwareKitStrip } from "../site/components/HardwareKitStrip";
import { loadCatalog } from "../site/lib/catalog";
import { editorialPosts } from "../site/lib/editorial";
import { formatCatalogPrice } from "../site/lib/editorial-conversion";
import {
  hardwareKitForGuide,
  kitCards,
  MUSE_PICKER_KIT,
  MUSE_STARTER_KIT,
  PORT_FIX_KIT,
  type HardwareKit,
} from "../site/lib/hardware-kits";

const guideKits = editorialPosts.flatMap((post) => {
  const kit = hardwareKitForGuide(post);
  return kit ? [{ slug: post.slug, kit }] : [];
});
const kits: HardwareKit[] = [PORT_FIX_KIT, MUSE_STARTER_KIT, MUSE_PICKER_KIT, ...guideKits.map(({ kit }) => kit)];
const strip = (locale: "en" | "ja") =>
  renderToStaticMarkup(createElement(HardwareKitStrip, {
    locale, heading: "Parts", intro: "Intro", items: MUSE_PICKER_KIT, surface: "test",
  }));

afterEach(() => vi.unstubAllEnvs());

describe("hardware kits", () => {
  it("takes every board price and seller from the catalog, and shows no price for anything else", () => {
    const devices = new Map(loadCatalog().devices.map((device) => [device.id, device]));
    for (const card of kits.flatMap((kit) => kitCards(kit, "en", {}))) {
      const device = devices.get(card.id);
      if (!device) {
        expect(card.priceLabel, card.id).toBeNull();
        continue;
      }
      expect(card.priceLabel).toBe(withStock(formatCatalogPrice(device.est_used_price_usd_min, device.est_used_price_usd_max), device.stock));
      expect(card.seller?.url).toBe(device.buy_url);
    }
  });

  it("has Japanese copy for every card", () => {
    for (const card of kits.flatMap((kit) => kitCards(kit, "ja", {}))) {
      expect(card.why, card.id).toMatch(/[ぁ-んァ-ヶ]/);
    }
  });

  it("appears only on the guides that tell readers to get these parts", () => {
    expect(guideKits.map(({ slug }) => slug).sort()).toEqual([
      "ai-agent-hardware-parts-explained",
      "build-an-ai-agent-body-in-an-afternoon",
      "first-hardware-project-for-beginners",
      "safe-firmware-flashing-a-preflight-and-recovery-checklist",
    ]);
  });

  it("tags only Amazon and eBay links on English pages, and discloses it", () => {
    vi.stubEnv("AMAZON_ASSOCIATE_TAG", "test-20");
    vi.stubEnv("EBAY_CAMPAIGN_ID", "123");
    const html = strip("en");
    expect(html).toContain("may be affiliate links");
    for (const [, href] of html.matchAll(/href="(https:[^"]+)"/g)) {
      const tagged = /[?&;](tag=test-20|campid=123)/.test(href!);
      expect(tagged, href).toBe(/amazon\.com\/s|ebay\.com\/sch/.test(href!));
    }
    // Amazon.co.jp needs its own tag, so Japanese links carry none and claim none.
    expect(strip("ja")).not.toMatch(/tag=test-20|campid=|アフィリエイト|amazon\.com\/s|ebay\.com/);
  });

  it("doesn't link the port finder to itself", () => {
    const html = renderToStaticMarkup(createElement(HardwareKitStrip, {
      heading: "Parts", intro: "Intro", items: PORT_FIX_KIT, surface: "tool:esp32-port-finder",
    }));
    expect(html).not.toContain('href="/tools/esp32-port-finder"');
    expect(strip("en")).toContain('href="/tools/esp32-port-finder"');
  });

  it("claims no commission when no affiliate tags are set", () => {
    vi.stubEnv("AMAZON_ASSOCIATE_TAG", "");
    vi.stubEnv("EBAY_CAMPAIGN_ID", "");
    expect(strip("en")).not.toMatch(/affiliate|tag=|campid=/);
    expect(strip("ja")).not.toMatch(/アフィリエイト|紹介料/);
  });
});
