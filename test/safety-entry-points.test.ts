import { describe, expect, it } from "vitest";
import type { DeviceEntry } from "../src/catalog/schema.js";
import { applyBrickRiskSafety as coreSafety } from "../src/core/safety.js";
import { applyBrickRiskSafety as npmSafety } from "../src/safety.js";
import { applyBrickRiskSafety as siteSafety } from "../site/lib/safety";
import { applyBrickRiskSafety as siteCoreSafety } from "../site/lib/core/safety";

// The brick-risk rule had three diverging copies; only the core one labelled
// vendor-docs provenance as an estimate. Every entry point must now agree.

const base: DeviceEntry = {
  id: "test-device",
  name: "Test Device",
  category: "display",
  idea_fit_tags: ["display"],
  hack_difficulty: 3,
  brick_risk: 2,
  brick_provenance: "vendor-docs",
  last_verified: "2026-05-04",
  firmware_links: [],
  community_size_bucket: "small",
  notes: "test",
};

const entryPoints = [
  ["src/safety", npmSafety],
  ["site/lib/safety", siteSafety],
  ["site/lib/core/safety", siteCoreSafety],
] as const;

describe("brick-risk safety entry points", () => {
  it.each(entryPoints)("%s labels vendor-docs risk as an estimate", (_name, apply) => {
    expect(apply(base)).toEqual({
      brick_risk: 2,
      brick_risk_label: "2/5 (vendor docs; brick risk estimated)",
      brick_risk_disclaimer: null,
    });
  });

  const cases: DeviceEntry[] = [
    base,
    { ...base, category: "sbc", brick_provenance: "vendor-docs" },
    { ...base, brick_provenance: "founder-verified" },
    { ...base, brick_provenance: "community-reported" },
    { ...base, brick_provenance: "llm-inferred" },
    { ...base, category: "handheld", brick_provenance: "llm-inferred" },
    { ...base, category: "sbc", brick_provenance: "llm-inferred" },
  ];

  it.each(entryPoints)("%s matches src/core/safety for every provenance", (_name, apply) => {
    for (const device of cases) {
      expect(apply(device)).toEqual(coreSafety(device));
    }
  });
});
