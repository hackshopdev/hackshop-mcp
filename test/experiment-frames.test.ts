import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { experimentFrames } from "../site/scripts/robot-guides/experiment-frames.js";

function viewer({ width = 1200, height = 900, scale = 2, float = true } = {}) {
  const scene = {}, camera = {}, page = { hidden: false };
  let now = 0, ratio = scale;
  const scheduled: (() => void)[] = [];
  vi.stubGlobal("document", page);
  vi.stubGlobal("performance", { now: () => now });
  vi.stubGlobal("requestAnimationFrame", (cb: () => void) => scheduled.push(cb));
  const gl = {
    extensions: { has: () => float },
    getPixelRatio: () => ratio,
    setPixelRatio: (value: number) => { ratio = value; },
    getSize: (size: { set: (x: number, y: number) => void }) => size.set(width, height),
    getDrawingBufferSize: (size: { set: (x: number, y: number) => void }) =>
      size.set(Math.floor(width * ratio), Math.floor(height * ratio)),
    shadowMap: { enabled: true },
    setRenderTarget: vi.fn(),
    render: vi.fn(),
  };
  const task = experimentFrames();
  const paint = () => task(gl, scene, camera);
  function tick(ms: number) {
    now += ms;
    for (const fn of scheduled.splice(0)) fn();
  }
  const motion = (time: number, count: number) => {
    for (let i = 0; i < count; i++) { paint(); tick(time); }
  };
  const resize = (w: number, h: number) => { width = w; height = h; };
  return { paint, tick, motion, gl, scene, camera, page, resize };
}

afterEach(() => vi.unstubAllGlobals());

describe("Simulation rendering", () => {
  it("keeps the normal renderer for fast devices, hidden pages, or occasional stalls", () => {
    const { gl, motion, tick, page } = viewer();
    motion(95, 2);
    tick(1000);
    motion(120, 1);
    motion(16, 4);
    page.hidden = true;
    motion(1000, 6);
    expect(gl.getPixelRatio()).toBe(2);
    expect(gl.shadowMap.enabled).toBe(true);
    expect(gl.setRenderTarget).not.toHaveBeenCalled();
  });

  it("leaves devices without float buffers on the supported path", () => {
    const { gl, motion } = viewer({ float: false });
    motion(150, 8);
    expect(gl.setRenderTarget).not.toHaveBeenCalled();
    expect(gl.render).toHaveBeenCalledTimes(8);
  });

  it("keeps a small phone at native resolution", () => {
    const { gl, motion } = viewer({ width: 320, height: 300, scale: 1 });
    motion(120, 5);
    expect(gl.getPixelRatio()).toBe(1);
    expect(gl.setRenderTarget).toHaveBeenCalled();
  });

  it("draws the same scene once at full resolution after sustained motion", () => {
    const { gl, motion, tick, scene, camera } = viewer();
    motion(145, 6);
    expect(gl.getPixelRatio()).toBeLessThan(0.5);
    expect(gl.shadowMap.enabled).toBe(false);
    expect(gl.setRenderTarget).toHaveBeenLastCalledWith(null);
    expect(gl.setRenderTarget.mock.calls[0]![0]).toBe(gl.setRenderTarget.mock.calls[2]![0]);
    tick(180);
    expect(gl.getPixelRatio()).toBe(2);
    expect(gl.shadowMap.enabled).toBe(true);
    expect(gl.render).toHaveBeenLastCalledWith(scene, camera);
    const count = gl.render.mock.calls.length;
    tick(180);
    expect(gl.render).toHaveBeenCalledTimes(count);
  });

  it("resizes the same motion buffer and restores the original scale and shadow choice", () => {
    const { motion, resize, tick, gl } = viewer({ width: 1200, height: 800, scale: 1.75 });
    gl.shadowMap.enabled = false;
    motion(105, 5);
    const target = gl.setRenderTarget.mock.calls[0]![0];
    expect(target.width * target.height).toBeLessThanOrEqual(225000);
    resize(320, 200);
    motion(105, 1);
    expect(gl.setRenderTarget.mock.calls.at(-2)?.[0]).toBe(target);
    expect([target.width, target.height]).toEqual([560, 350]);
    tick(105);
    expect(gl.getPixelRatio()).toBe(1.75);
    expect(gl.shadowMap.enabled).toBe(false);
  });

  it("cancels the pending full draw if the picture moves again", () => {
    const { motion, tick, gl } = viewer();
    motion(120, 4);
    const count = gl.render.mock.calls.length;
    motion(16, 1);
    expect(gl.render.mock.calls.length).toBe(count + 2);
    expect(gl.shadowMap.enabled).toBe(false);
    tick(16);
    expect(gl.render.mock.calls.length).toBe(count + 3);
    expect(gl.shadowMap.enabled).toBe(true);
  });

  // Hash everything except the final app script. Recheck the source export
  // before changing these fixtures, including robot meshes and downloadable ZIPs.
  it.each([
    ["camera-rover", "440302d275f08be334497782870ebc0b1737783d144a2d24251ed3b8835879de"],
    ["twin-arm-table", "2b7d46152260bec519a51545b4ca8b41535f09e616c7ab393541cbe1b419c1c3"],
  ])("preserves the reviewed %s assets and embedded experiment data", (slug, expected) => {
    const data = gunzipSync(readFileSync("site/public/robot-guides/" + slug + "/lab.bin"));
    const start = data.lastIndexOf("<script>"), end = data.lastIndexOf("</script>");
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    expect(createHash("sha256").update(data.subarray(0, start)).update(data.subarray(end)).digest("hex"))
      .toBe(expected);
    expect(data.subarray(start, end).includes("225e3")).toBe(true);
  });
});
