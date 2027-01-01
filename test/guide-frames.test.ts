import { describe, expect, it, vi } from "vitest";
import { BufferGeometry, Float32BufferAttribute, Mesh } from "three";
import { guideFrames, motionDetail, waitForModelView } from "../site/scripts/robot-guides/guide-frames.js";

describe("standalone guide camera and model", () => {
  it("batches synchronous camera, orbit and shadow changes without delaying a single manual update", () => {
    const paint = vi.fn();
    const resize = vi.fn();
    const frames = guideFrames(paint, resize);
    frames.batch(() => {
      frames.paint();
      frames.batch(() => { frames.paint(); frames.paint(); });
      expect(paint).not.toHaveBeenCalled();
      frames.paint();
    });
    expect(paint).toHaveBeenCalledTimes(1);
    frames.paint();
    expect(paint).toHaveBeenCalledTimes(2);
    frames.batch(() => {});
    expect(paint).toHaveBeenCalledTimes(2);
    expect(() => frames.batch(() => { throw Error("test"); })).toThrow("test");
    frames.paint();
    expect(paint).toHaveBeenCalledTimes(3);
  });
  it("starts immediately for a visible model without installing a watcher", () => {
    expect(waitForModelView({ hidden: false, closest: () => null })).toBeUndefined();
  });

  it("waits for both the drawing and the experiment to close before starting WebGL", async () => {
    const main = { hidden: true };
    const canvas = { hidden: true, closest: () => main };
    const start = vi.fn();
    const observe = vi.fn();
    const disconnect = vi.fn();
    let change!: () => void;
    vi.stubGlobal("MutationObserver", class {
      constructor(fn: () => void) { change = fn; }
      observe = observe;
      disconnect = disconnect;
    });
    try {
      const ready = Promise.resolve(waitForModelView(canvas)).then(start);
      expect(observe.mock.calls.map(([target]) => target)).toEqual([canvas, main]);
      expect(observe.mock.calls.every(([, opts]) => opts.attributeFilter.join() === "hidden")).toBe(true);
      canvas.hidden = false;
      change();
      await Promise.resolve();
      expect(start).not.toHaveBeenCalled();
      expect(disconnect).not.toHaveBeenCalled();
      main.hidden = false;
      canvas.hidden = true;
      change();
      await Promise.resolve();
      expect(start).not.toHaveBeenCalled();
      canvas.hidden = false;
      change();
      await ready;
      expect(start).toHaveBeenCalledTimes(1);
      expect(disconnect).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("skips all hidden 3D draws while reading a drawing, then paints the latest view once", () => {
    const canvas = { hidden: false };
    const draw = vi.fn();
    const f = guideFrames(draw, vi.fn(), canvas);
    f.paint();
    canvas.hidden = true;
    f.paint();
    for (let i = 0; i < 60; i++) f.batch(() => { f.paint(); f.paint(); });
    expect(draw).toHaveBeenCalledTimes(1);
    canvas.hidden = false;
    f.batch(() => { f.paint(); f.paint(); });
    expect(draw).toHaveBeenCalledTimes(2);
    f.batch(() => {});
    expect(draw).toHaveBeenCalledTimes(2);
  });
  it("never resets a canvas while just changing camera angle or fitting step text", () => {
    const setSize = vi.fn();
    const f = guideFrames(vi.fn(), setSize);
    for (let i = 0; i < 60; i++) f.size(870,800);
    expect(setSize.mock.calls).toEqual([[870,800]]);
    f.size(0, 0);
    f.size(870,800);
    f.size(390,444);
    f.size(390,404);
    expect(setSize.mock.calls).toEqual([[870,800],[390,444],[390,404]]);
  });
  function part(name: string) {
    const item = new Mesh(new BufferGeometry());
    item.name = name;
    item.geometry.setAttribute("position", new Float32BufferAttribute([0,0,0, 0,1,0, 1,1,0, 1,0,0], 3));
    item.geometry.setIndex([0,1,2,2,3,0]);
    return item;
  }
  it("returns the exact full index on pause and keeps the tracking target and tower unchanged", () => {
    const parts = ["arm","print-target","print-tower"].map(part);
    const before = parts.map(p => p.geometry.index);
    const preview = motionDetail(parts, Object.fromEntries(parts.map(p => [p.name, {sourceCount:6, index:[0,1,2]}])));
    expect(preview(true)).toBe(true);
    expect(parts[0].geometry.index!.count).toBe(3);
    for (const i of [1,2]) expect(parts[i].geometry.index).toBe(before[i]);
    expect(preview(true)).toBe(false);
    expect(preview(false)).toBe(true);
    parts.forEach((p,i) => expect(p.geometry.index).toBe(before[i]));
    expect(preview(false)).toBe(false);
  });
  it("ignores missing, stale or invalid optional motion data", () => {
    const p = part("test");
    const before = p.geometry.index;
    for (const row of [null, {sourceCount:3,index:[0,1,2]}, ...[[],[0],[0,1,9],[1,-1,2],[1,1.5,2],[0,1,2,2,1,0],"bad"]
      .map(index => ({sourceCount:6,index}))]) {
      const preview = motionDetail([p], { test:row });
      expect(preview(true)).toBe(false);
      expect(p.geometry.index).toBe(before);
    }
  });
});
