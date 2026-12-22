import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PremiumDevice } from "../site/lib/premium-types.js";

const entries = JSON.parse(
  readFileSync(new URL("../site/premium-catalog.json", import.meta.url), "utf8"),
) as unknown[];

describe("premium catalog", () => {
  it("only holds valid entries with unique ids and an ordered price range", () => {
    const devices = entries.map((entry) => PremiumDevice.parse(entry));
    expect(new Set(devices.map((device) => device.id)).size).toBe(devices.length);
    for (const device of devices) {
      expect(device.price_usd_max, device.id).toBeGreaterThanOrEqual(device.price_usd_min);
    }
  });

  it("does not list products their makers have discontinued", () => {
    const ids = new Set(entries.map((entry) => PremiumDevice.parse(entry).id));
    for (const id of [
      "pimoroni-tufty-2040",
      "pimoroni-inky-frame-5-7",
      "pimoroni-enviro-indoor",
      "openmv-cam-h7-plus",
      "m5stack-core2",
      "m5stack-cardputer",
      "m5stack-atoms3r",
      "m5stack-m5stickc-plus2",
    ]) {
      expect(ids.has(id), id).toBe(false);
    }
  });
});
