import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { StopWatch } from "../site/components/lessons/StopWatch";
import {
  counterAction, firstBatch, loadBatch, saveBatch, type Button, type Counter,
} from "../site/components/lessons/stopwatch-counter";

vi.mock("@/components/StartBuildButton", () => ({
  StartBuildButton: ({ source, locale, deviceId, label, entrySurface }: Record<string, string>) =>
    createElement("button", { "data-plan": source, "data-language": locale, "data-device": deviceId, "data-surface": entrySurface }, label),
}));
vi.mock("@/components/lessons/events", () => ({ lessonEvent: vi.fn() }));

const run = (...keys: Button[]) => keys.reduce(counterAction, firstBatch);

describe("C152 bench counter", () => {
  it("matches the shipped sketch and needs a restart to finish", () => {
    const source = readFileSync("site/public/bench/counter/BenchCounter.ino", "utf8");
    expect(source).toContain("int tally = 0;");
    expect(source).toContain("M5.BtnA.wasPressed()");
    expect(source).toContain("M5.BtnB.wasPressed()");
    expect(source).toContain("constrain(tally + (up ? 1 : -1), 0, 9999)");
    const path: Counter[] = [firstBatch];
    for (const key of ["a", "a", "b", "reset"] as const) path.push(counterAction(path.at(-1)!, key));
    expect(path.map(c => c.count)).toEqual([0, 1, 2, 1, 0]);
    expect(path.map(c => c.done)).toEqual([0, 1, 2, 3, 4]);
    expect(counterAction(path[3], "b")).toMatchObject({ count: 0, done: 3 });
    expect(counterAction(path[4], "a")).toMatchObject({ count: 1, done: 4 });
    expect(counterAction(path[4], "restart")).toEqual(firstBatch);
  });
  it("gives a path back after early resets, missed taps and extra presses", () => {
    expect(run("b")).toMatchObject({ count: 0, done: 0 });
    expect(run("a", "b")).toMatchObject({ count: 0, done: 0 });
    expect(run("a", "reset")).toMatchObject({ count: 0, done: 0 });
    expect(run("a", "a", "a", "b")).toMatchObject({ count: 2, done: 2 });
    expect(run("b", "a", "a", "a", "b", "b", "reset")).toMatchObject({ count: 0, done: 4 });
    expect(run("a", "a", "reset")).toMatchObject({ count: 0, done: 0 });
    const full = { ...run("a", "a"), count: 9999 };
    expect(counterAction(full, "a").count).toBe(9999);
    expect(counterAction(full, "b").count).toBe(9998);
  });
  it("restores only a valid tab-local simulation across a language switch", () => {
    const data = new Map<string, string>();
    const storage = {
      setItem(key: string, value: string) { data.set(key, value); },
      getItem(key: string) { return data.get(key) ?? null; },
    };
    const halfway = run("a", "a");
    saveBatch(storage, halfway);
    expect(loadBatch(storage)).toEqual(halfway);
    expect(data.size).toBe(1);
    const slot = [...data.keys()][0];
    for (const bad of ["oops", "null", '{"done":0,"count":7}', '{"done":3,"count":10000}', '{"done":-1,"count":-1}', '{"done":3,"count":1,"last":"script"}']) {
      storage.setItem(slot, bad);
      expect(loadBatch(storage)).toEqual(firstBatch);
    }
    const denied = () => { throw new Error("disabled"); };
    expect(loadBatch({ getItem: denied })).toEqual(firstBatch);
    expect(() => saveBatch({ setItem: denied }, halfway)).not.toThrow();
  });
  for (const locale of ["en", "ja"] as const) {
    it("offers the correct counter checklist, drawing, sources and sketch in " + locale, () => {
      const prefix = locale === "ja" ? "/ja" : "";
      const html = renderToStaticMarkup(createElement(StopWatch, { locale, initialDevice: "m5stack-stopwatch" }));
      expect(html).toContain('data-counter-complete="false"');
      for (const control of ["a", "b", "reset"]) expect(html).toContain('data-counter-control="' + control + '"');
      expect(html).toContain('data-counter-value');
      expect(html).toContain('href="' + prefix + '/reverse-engineering/m5stack-stopwatch-bench-counter"');
      expect(html).not.toContain('href="' + prefix + '/build/m5stack-stopwatch"');
      expect(html).toContain('href="' + prefix + '/models/m5stack-stopwatch#drawing=key-a"');
      expect(html).toContain('href="/bench/counter/BenchCounter.ino"');
      expect(html).toContain('href="https://docs.m5stack.com/' + locale + '/core/StopWatch"');
      expect(html).toContain('data-plan="m5stack-stopwatch-bench-counter"');
      expect(html).toContain('data-language="' + locale + '"');
      expect(html).toContain('data-device="m5stack-stopwatch"');
    expect(html).toContain('data-surface="hardware_lesson"');
      expect(html).toContain(locale === "ja" ? "実機での動作は未検証" : "Physical test pending");
      expect(html).toContain(locale === "ja" ? "シミュレーション" : "Simulation");
    });
  }
});
