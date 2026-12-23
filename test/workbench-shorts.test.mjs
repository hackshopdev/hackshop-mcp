import { describe, expect, it } from "vitest";
import { KITS, kitBySlug } from "../site/lib/workbench";
import { connection } from "../site/lib/workbench/pins";
import { COLORWAYS } from "../site/components/workbench/colorways";
import { fps, seconds, starts, stories } from "../site/scripts/workbench/shorts/stories.mjs";
import { soundtrack } from "../site/scripts/workbench/shorts/foley.mjs";

describe("workbench films", () => {
  it("gives each kit two distinct hooks and valid shot timings", () => {
    expect(new Set(stories.map(s => s.id)).size).toBe(10);
    expect(new Set(stories.map(s => s.shots[0].title)).size).toBe(10);
    for (const kit of KITS) expect(stories.filter(s => s.slug === kit.slug)).toHaveLength(2);
    expect(starts[0]).toBe(0);
    expect(starts.every((t, i) => t + 2 <= (starts[i + 1] ?? seconds) && Number.isInteger(t * fps))).toBe(true);
    expect(seconds).toBeGreaterThanOrEqual(20);
    expect(seconds).toBeLessThanOrEqual(30);
  });

  it.each(stories)("uses real kit connections and a complete end card in $id", story => {
    const kit = kitBySlug(story.slug);
    expect(COLORWAYS.some(c => c.id === story.color)).toBe(true);
    expect(story.shots).toHaveLength(starts.length);
    for (const shot of story.shots) {
      expect(shot.title.split("|")).toHaveLength(2);
      expect(shot.camera).toHaveLength(6);
      expect(shot.camera.every(Number.isFinite)).toBe(true);
      expect(shot.apart.every(n => n >= 0 && n <= 1)).toBe(true);
      if (shot.wire) {
        const lead = kit.wires.find(w => w.id === shot.wire);
        expect(lead).toBeDefined();
        expect(connection(kit, lead).to.pin).toBeDefined();
      }
    }
    expect(story.shots.at(-1).value).toBe("hackshop.dev/workbench");
  });

  it("synthesizes repeatable stereo samples with headroom for the full cut", () => {
    const raw = soundtrack(stories[0]);
    expect(raw.equals(soundtrack(stories[0]))).toBe(true);
    expect(raw.length).toBe(seconds * 48000 * 2 * 4);
    const samples = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(peak).toBeGreaterThan(.4);
    expect(peak).toBeLessThan(.6);
  });
});
