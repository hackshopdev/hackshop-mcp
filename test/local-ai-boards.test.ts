import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DeviceEntry } from "../src/catalog/schema.js";

// Local AI boards drafted on 2026-12-22. They stay in catalog-candidates.json
// until each has editorial notes and a picture, and is approved for catalog.json.

const read = (file: string) => readFileSync(file, "utf8");
const { candidates } = JSON.parse(read("catalog-candidates.json")) as { candidates: Array<{ id: string }> };
const catalogIds = new Set((JSON.parse(read("catalog.json")) as Array<{ id: string }>).map((device) => device.id));
const tags = new Set([...read("tags.md").matchAll(/^- `([^`]+)`/gm)].map((match) => match[1]));

const IDS = [
  "nvidia-jetson-orin-nano-super-devkit",
  "nvidia-jetson-agx-orin-64gb-devkit",
  "nvidia-jetson-agx-thor-devkit",
  "seeed-recomputer-super-j4012",
  "nvidia-jetson-nano-4gb-devkit",
  "raspberry-pi-ai-hat-plus",
  "raspberry-pi-ai-hat-plus-2",
  "waveshare-hailo-8-m2",
  "synaptics-coralboard-sl",
];

describe("staged local AI boards", () => {
  it.each(IDS)("%s is a valid, sourced draft with a dated price, outside the live catalog", (id) => {
    const matches = candidates.filter((candidate) => candidate.id === id);
    expect(matches).toHaveLength(1);
    const entry = DeviceEntry.parse(matches[0]);
    expect(entry.last_verified).toBe("2026-12-22");
    expect(entry.firmware_links.length).toBeGreaterThan(0);
    expect(entry.est_used_price_usd_min).toBeLessThanOrEqual(entry.est_used_price_usd_max!);
    expect(entry.notes).toMatch(/2026-\d{2}-\d{2}/);
    for (const tag of entry.idea_fit_tags) expect(tags.has(tag), tag).toBe(true);
    // agent-gadget means an officially supported agent body, which none of these is confirmed to be.
    expect(entry.idea_fit_tags).not.toContain("agent-gadget");
    expect(catalogIds.has(id)).toBe(false);
  });

  it("labels the discontinued Jetson Nano kit in its name", () => {
    const nano = DeviceEntry.parse(candidates.find((candidate) => candidate.id === "nvidia-jetson-nano-4gb-devkit"));
    expect(nano.name).toMatch(/discontinued/);
  });
});
