import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { budget, pose } from "../site/scripts/robot-guides/experiments.mjs";
import { guides } from "../site/lib/robot-guides";

describe("interactive field guides", () => {
  it("keeps the two camera passes at constant azimuth spacing", () => {
    expect(pose(0, 12, 35)).toEqual({ yaw: 0, elevation: 0 });
    expect(pose(11, 12, 35)).toEqual({ yaw: 330, elevation: 0 });
    expect(pose(12, 12, 35)).toEqual({ yaw: 0, elevation: 35 });
    expect(pose(23, 12, 35)).toEqual({ yaw: 330, elevation: 35 });
  });
  it("balances the default week and never silently dispenses a partial dose", () => {
    const days = Array.from({ length: 8 }, (_, d) => budget(d, 16, 45, 25, 100));
    expect(days.map((d) => d.remaining)).toEqual([100, 100, 75, 75, 50, 25, 25, 0]);
    expect(days[7]).toMatchObject({ water: 96, percent: 53, pulses: 4, spill: 0 });
    expect(budget(7, 16, 45, 25, 26)).toMatchObject({ remaining: 1, pulses: 1, skipped: 4 });
    expect(budget(1, 5, 95, 80, 100)).toMatchObject({ remaining: 20, water: 180, spill: 3 });
    expect(budget(1, 18, 50, 25, 100).pulses).toBe(0);
  });
  it("keeps OpenScan V1 sources pinned, with one holder and explicit bridge instructions", () => {
    const g = guides.find((g) => g.slug === "3d-scanner")!;
    const { references } = JSON.parse(readFileSync("site/public" + g.root + "/cad.json", "utf8"));
    expect(references).toHaveLength(11);
    expect(
      references
        .filter((p: { selection: string }) => p.selection === "frame")
        .map((p: { id: string }) => p.id),
    ).toEqual(["01", "02", "03", "04", "05b", "06"]);
    for (const p of references) {
      expect(p.href).toMatch(
        /^https:\/\/raw\.githubusercontent\.com\/OpenScan-org\/OpenScan-Design\/[a-f0-9]{40}\/files\/Mini\/V1\//,
      );
      expect(p.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(p.support).toBe(["01", "07b"].includes(p.id));
      expect(p.grams).toBeGreaterThan(0);
    }
    expect(references[0].unsupported.warning).toMatch(/bridging/);
  });
});
