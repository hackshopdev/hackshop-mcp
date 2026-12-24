import { describe, expect, it } from "vitest";
import { kitBySlug } from "../site/lib/workbench";
import { connection } from "../site/lib/workbench/pins";
import { edit, fps, pose } from "../site/scripts/workbench/flagship/edit.mjs";

describe("Workbench teardown reels", () => {
  it.each([["x", 1920, 1080, 32, 40], ["yt", 1080, 1920, 26, 32]])(
    "keeps the %s timeline continuous and attached to real kit data", (format, width, height, min, max) => {
      const reel = edit(format);
      expect(fps).toBe(60);
      expect([reel.width, reel.height]).toEqual([width, height]);
      expect(reel.frames / fps).toBeGreaterThanOrEqual(min);
      expect(reel.frames / fps).toBeLessThanOrEqual(max);
      let frame = 0;
      for (const shot of reel.shots) {
        const kit = kitBySlug(shot.kit);
        expect(shot.start).toBe(frame);
        expect(shot.end).toBeGreaterThan(shot.start);
        if (shot.wire) {
          const lead = kit.wires.find(w => w.id === shot.wire);
          expect(lead.flow).toBe("forward");
          expect(connection(kit, lead).to.pin).toBeDefined();
        }
        if (shot.part) expect(kit.callouts.some(c => c.part === shot.part)).toBe(true);
        for (; frame < shot.end; frame++) {
          const { yaw, pitch, zoom, apart } = pose(shot, frame);
          if (![yaw, pitch, zoom, apart].every(Number.isFinite) || zoom <= 0 || apart < 0 || apart > 1) {
            throw Error("Invalid pose at " + frame);
          }
        }
      }
      expect(frame).toBe(reel.frames);
      const scrub = reel.shots.find(s => s.id === "scrub");
      expect(pose(scrub, scrub.start).apart).toBe(0);
      expect(pose(scrub, scrub.end - 1).apart).toBe(1);
      expect(reel.shots.at(-1).detail).toBe("hackshop.dev/workbench");
    },
  );
});
