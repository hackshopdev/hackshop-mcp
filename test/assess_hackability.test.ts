import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadCatalog } from "../src/catalog/load.js";
import { setLoadedPlatforms } from "../src/platforms/index.js";
import { Platforms } from "../src/platforms/schema.js";
import { assessHackability } from "../src/tools/assess_hackability.js";
import type { DeviceEntry } from "../src/catalog/schema.js";

const fixture: DeviceEntry[] = [
  {
    id: "tidbyt-gen1",
    name: "Tidbyt (Gen 1)",
    category: "display",
    idea_fit_tags: ["display"],
    hack_difficulty: 2,
    brick_risk: 2,
    brick_provenance: "community-reported",
    last_verified: "2026-05-04",
    firmware_links: ["https://github.com/tronbyt/server"],
    community_size_bucket: "active",
    notes: "test",
  },
  {
    id: "psp-1000",
    name: "Sony PSP-1000",
    category: "handheld",
    idea_fit_tags: ["retrogaming"],
    hack_difficulty: 2,
    brick_risk: 4,
    brick_provenance: "llm-inferred",
    last_verified: "2026-05-04",
    firmware_links: [],
    community_size_bucket: "thriving",
    notes: "test",
  },
];

describe("assess_hackability", () => {
  it("finds device by exact id", () => {
    const out = assessHackability({ device_name: "tidbyt-gen1" }, fixture);
    expect(out.found).toBe(true);
    expect(out.device?.id).toBe("tidbyt-gen1");
  });

  it("finds device by exact name (with normalization)", () => {
    const out = assessHackability({ device_name: "Tidbyt Gen 1" }, fixture);
    expect(out.found).toBe(true);
    expect(out.device?.id).toBe("tidbyt-gen1");
  });

  it("finds device by substring", () => {
    const out = assessHackability({ device_name: "PSP" }, fixture);
    expect(out.found).toBe(true);
    expect(out.device?.id).toBe("psp-1000");
  });

  it("returns not-found for unknown device with helpful message", () => {
    const out = assessHackability({ device_name: "Nintendo Wii U" }, fixture);
    expect(out.found).toBe(false);
    expect(out.message).toContain("not in the catalog");
  });

  it("applies brick-risk safety rule on output (handheld + llm-inferred)", () => {
    const out = assessHackability({ device_name: "psp-1000" }, fixture);
    expect(out.found).toBe(true);
    expect(out.device?.brick_risk).toBeNull();
    expect(out.device?.brick_risk_label).toContain("unknown");
  });

  it("preserves brick-risk score for verified non-handheld device", () => {
    const out = assessHackability({ device_name: "tidbyt-gen1" }, fixture);
    expect(out.device?.brick_risk).toBe(2);
    expect(out.device?.brick_risk_disclaimer).toBeNull();
  });

  it("includes clickable links in the output (eBay, Hackaday, Reddit, Google)", () => {
    const out = assessHackability({ device_name: "tidbyt-gen1" }, fixture);
    expect(out.device?.links.ebay_search_url).toContain("ebay.com");
    expect(out.device?.links.ebay_search_url).toContain("Tidbyt");
    expect(out.device?.links.hackaday_search_url).toContain("hackaday.com");
    expect(out.device?.links.reddit_search_url).toContain("reddit.com");
    expect(out.device?.links.google_search_url).toContain("google.com");
  });

  it("includes agent platforms, physical metadata and printables for Muse boards", () => {
    setLoadedPlatforms(
      Platforms.parse(JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8"))),
    );
    const { devices } = loadCatalog();

    const out = assessHackability({ device_name: "StickS3" }, devices);

    expect(out.found).toBe(true);
    expect(out.device?.agent_platforms[0]?.tier).toBe("full-ui");
    expect(out.device?.build_page_url).toBe("https://www.hackshop.dev/build/m5stack-sticks3");
    expect(out.device?.physical).toBeTruthy();
    expect(out.device?.printables[0]?.part).toBe("desk-stand");
  });

  it("surfaces curated firmware playbooks for a catalog device", () => {
    const { devices } = loadCatalog();
    const out = assessHackability({ device_name: "Echo Dot 2" }, devices);

    expect(out.found).toBe(true);
    expect(out.device?.firmware_playbooks).toContainEqual(
      expect.objectContaining({
        id: "techo5-echo-dot-2",
        intervention: "custom_userspace",
      }),
    );
  });

  it("resolves board slugs and close typos, and surfaces multiple agent platforms", () => {
    setLoadedPlatforms(
      Platforms.parse(JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8"))),
    );
    const { devices } = loadCatalog();

    expect(assessHackability({ device_name: "sensecap-watcher" }, devices).device?.id)
      .toBe("seeed-sensecap-watcher");
    expect(assessHackability({ device_name: "waveshare-amoled-1-75c" }, devices).device?.id)
      .toBe("waveshare-esp32-s3-touch-amoled-1-75c");
    expect(assessHackability({ device_name: "sensecap-wacher" }, devices).device?.id)
      .toBe("seeed-sensecap-watcher");

    const voicePe = assessHackability({ device_name: "home-assistant-voice-pe" }, devices);
    expect(voicePe.found).toBe(true);
    expect(voicePe.device?.agent_platforms.map((platform) => platform.platform_id)).toEqual(
      expect.arrayContaining(["muse-esp32", "esphome-voice"]),
    );
  });

  it("returns structured did_you_mean candidates when ambiguous", () => {
    const { devices } = loadCatalog();
    const out = assessHackability({ device_name: "sensecap" }, devices);
    expect(out.found).toBe(false);
    expect(out.did_you_mean?.map((c) => c.device_id)).toEqual(
      expect.arrayContaining(["seeed-sensecap-indicator", "seeed-sensecap-watcher"]),
    );
  });
});
