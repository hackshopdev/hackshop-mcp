import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Project } from "../site/components/robot-guides/Guides";
import { guides } from "../site/lib/robot-guides";
import {
  shelfKey, readProgress, saveProgress, supplyKeys, nextStep, guideKey,
} from "../site/studio/guide-progress.mjs";

const slug = "camera-rover";
const stock = ["part/R1", "part/R2", "tool/scale"];
function storage(init: Record<string, string> = {}) {
  const items = new Map(Object.entries(init));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  });
  return items;
}
afterEach(() => vi.unstubAllGlobals());

describe("Guide progress in this browser", () => {
  it("joins the two old lists once on an explicit supply edit and remembers removals", () => {
    expect(guideKey(slug)).toBe("hackshop-guide-01-Camera-rover");
    const legacy = JSON.stringify(["R1", "R1", "scale", "../x", "unknown"]);
    const saved = JSON.stringify({
      [slug]: { last: 3, checkedSteps: [1, 1, 2, 11, -2, "3"], packed: ["part/R2", "part/not-in-kit"], physicalTest: true },
      "other-project": { packed: ["part/keep"] },
    });
    const items = storage({ [guideKey(slug)]: legacy, [shelfKey]: saved });
    expect(readProgress(slug, stock)).toEqual({ last: 3, checkedSteps: [1, 2], packed: stock });
    expect(items.get(shelfKey)).toBe(saved);
    expect(saveProgress(slug, { last: 4 })).toBe(true);
    expect(readProgress(slug, stock).packed).toEqual(stock);
    expect(saveProgress(slug, { packed: ["part/R2"] })).toBe(true);
    expect(readProgress(slug, stock)).toEqual({ last: 4, checkedSteps: [1, 2], packed: ["part/R2"] });
    expect(saveProgress(slug, { packed: [] })).toBe(true);
    expect(readProgress(slug, stock).packed).toEqual([]);
    expect(items.get(guideKey(slug))).toBe(legacy);
    expect(JSON.parse(items.get(shelfKey)!)["other-project"]).toEqual({ packed: ["part/keep"] });
  });

  it("keeps the scanner's print job separate from its printer and ignores unrelated IDs", () => {
    const id = "3d-scanner";
    const keys = supplyKeys({ print: 1, T1: 2 }, { print: 3, bench: 4 });
    expect(keys).toEqual(["part/print", "tool/print", "tool/bench"]);
    storage({ [guideKey(id)]: JSON.stringify(["print", "bench", "T1"]) });
    expect(readProgress(id, keys).packed).toEqual(["part/print", "tool/bench"]);
    expect(readProgress(slug, stock).packed).toEqual([]);
  });

  it("keeps edits to parts, steps and location independent, even with a stale tab", () => {
    storage();
    saveProgress(slug, { packed: ["part/R2"] });
    saveProgress("plant-caretaker", { checkedSteps: [3], last: 2 });
    saveProgress(slug, { checkedSteps: [2, 3] });
    saveProgress(slug, { last: 2 });
    expect(readProgress(slug, stock)).toEqual({ packed: ["part/R2"], checkedSteps: [2, 3], last: 2 });
    expect(readProgress("plant-caretaker", []).checkedSteps).toEqual([3]);
  });

  it("leaves malformed or unavailable storage alone and keeps reporting honest", () => {
    const items = storage({ [shelfKey]: "{bad" });
    expect(readProgress(slug, stock)).toEqual({ packed: [], checkedSteps: [], last: 0 });
    expect(saveProgress(slug, { last: 1 })).toBe(false);
    expect(items.get(shelfKey)).toBe("{bad");
    vi.stubGlobal("localStorage", { getItem() { throw Error("blocked"); } });
    expect(readProgress(slug, stock).checkedSteps).toEqual([]);
    expect(saveProgress(slug, { checkedSteps: [1] })).toBe(false);
  });

  it("resumes at the first unchecked step, without checking a step just because it was read", () => {
    expect(nextStep([1, 2, 5], 10)).toBe(3);
    expect(nextStep([], 10)).toBe(1);
    expect(nextStep([1, 2], 2)).toBeNull();
  });
});

describe("Written guides work without a 3D renderer", () => {
  it.each(["en", "ja"] as const)("covers all ten steps on each %s page", locale => {
    for (const g of guides) {
      const html = renderToStaticMarkup(createElement(Project, { g, locale }));
      for (let n = 1; n <= 10; n++) {
        expect(html).toContain('data-guide-check="' + n + '"');
        expect(html).toContain('href="#' + (n === 10 ? "simulation" : "step-" + (n + 1)) + '"');
      }
      expect(html).toContain(locale === "ja" ? "次の工程" : "Next step");
      expect(html).not.toContain("physically verified");
    }
  });
});
