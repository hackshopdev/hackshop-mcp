import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { BoardDrawingSheet } from "@/components/exploded/BoardDrawingSheet";
import { geometryForPart } from "@/lib/models/build";
import { DEFAULT_DRAWING, projectDrawing } from "@/lib/models/drawing";
import { deskStudies } from "@/lib/models/studies/desk";
import { interfaceStudies } from "@/lib/models/studies/interfaces";
import { opticsStudies } from "@/lib/models/studies/optics";
import { studyModel } from "@/lib/models/studies/study";
import type { BoardModel, ModelPart, Vec3 } from "@/lib/models/types";

const front = { camera: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], turn: 0, spacing: 0, selectedId: null };
const examples = [...deskStudies, ...interfaceStudies, ...opticsStudies]
  .filter(s => s.parts.some(p => p.shape === "tube")).map(studyModel);
const clip = examples.find(m => m.deviceId === "qwen-clip")!;
const wire = clip.parts.find(p => p.id === "clip")!;

// Keep the fit fixed across poses so an incorrect angle or translation cannot
// accidentally disappear when the drawing automatically centres the model.
const reference: ModelPart = {
  ...wire, id: "reference", kind: "shell-front", shape: "box", size: [200, 200, 200],
  position: [0, 0, 0], explode: [0, 0, 0], path: undefined,
};
const unit = 466 / 200;
const x = (value: number) => 333 + value * unit;
const y = (value: number) => 397 - value * unit;
function placed(part: ModelPart, pose = front, orientation: BoardModel["orientation"] = "upright") {
  const model = { ...clip, orientation, parts: [reference, part] };
  return projectDrawing(model, pose).layers.find(l => l.index === 1)!;
}
function bounds(d: string) {
  const points = d.slice(1, -1).split("L").map(p => p.split(",").map(Number));
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}
function expectClose(actual: number[], wanted: number[], tolerance = .015) {
  expect(actual).toHaveLength(wanted.length);
  actual.forEach((n, i) => expect(Math.abs(n - wanted[i])).toBeLessThan(tolerance));
}

describe("wireframe paths", () => {
  const straight: ModelPart = {
    ...wire, position: [0, 0, 0], explode: [0, 0, 0], thickness: 2,
    path: [[-10, 0, 0], [10, 0, 0]],
  };

  it("rolls locally before exploding in board space, then respects the captured camera", () => {
    const bar: ModelPart = { ...straight, position: [5, -10, 1], rotationZ: 90, explode: [10, 10, 0] };
    const pose = { ...front, spacing: 50 };
    const side = placed(bar, pose);
    expectClose(side.center, [x(10), y(-5)]);
    expectClose(bounds(side.hull), [x(8), x(12), y(5), y(-15)]);
    const camera = [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const rotated = placed(bar, { ...pose, camera });
    expectClose(rotated.center, [x(5), y(10)]);
    expectClose(bounds(rotated.hull), [x(-5), x(15), y(12), y(8)]);
  });

  it("turns an upright rod end-on and rotates a flat one in the board plane", () => {
    const pose = { ...front, turn: 90 };
    expectClose(bounds(placed(straight, pose).hull), [x(-2), x(2), y(2), y(-2)]);
    expectClose(bounds(placed(straight, pose, "flat").hull), [x(-2), x(2), y(10), y(-10)]);
    const inclined: Vec3[] = [[-8, 0, -6], [8, 0, 6]];
    // A 3:4 slope projects the end radius to 60 percent along the rod.
    const tilted = placed({ ...straight, path: inclined });
    expectClose(bounds(tilted.hull), [x(-9.2), x(9.2), y(2), y(-2)]);
    expect(tilted.details).toMatch(/^M.+Z$/);
  });

  it("keeps the Qwen opening empty, anchors on the bend and tolerates repeated knots", () => {
    const layer = placed(wire);
    const [u, v] = layer.center;
    expectClose([u, v], [x(0), y(6.5 + 5.45)]);
    const [left, right, top, bottom] = bounds(layer.hull);
    const area = layer.hull.slice(1, -1).split("L").map(p => p.split(",").map(Number));
    const twice = area.reduce((sum, [ax, ay], i) => {
      const [bx, by] = area[(i + 1) % area.length];
      return sum + ax * by - bx * ay;
    }, 0);
    expect(Math.abs(twice) / 2).toBeLessThan((right - left) * (bottom - top) * .52);
    const path = wire.path!;
    expect(placed({ ...wire, path: [...path.slice(0, 2), ...path.slice(1)] }).hull).toBe(layer.hull);
    expect(placed({ ...wire, size: [77, 113, 100] }).hull).toBe(layer.hull);
  });

  it.each(examples)("matches the actual tube extents for $deviceId, including bends and diagonal strips", model => {
    for (const part of model.parts.filter(p => p.shape === "tube")) {
      const geometry = geometryForPart(part);
      const attr = geometry.getAttribute("position");
      const v = new Vector3();
      let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
      for (let i = 0; i < attr.count; i++) {
        v.fromBufferAttribute(attr, i);
        left = Math.min(left, x(v.x + part.position[0]));
        right = Math.max(right, x(v.x + part.position[0]));
        top = Math.min(top, y(v.y + part.position[1]));
        bottom = Math.max(bottom, y(v.y + part.position[1]));
      }
      geometry.dispose();
      expectClose(bounds(placed(part).hull), [left, right, top, bottom], .6);
      const layer = projectDrawing(model, DEFAULT_DRAWING).layers.find(l => l.part === part)!;
      expect(layer.hidden).toBe(false);
      expect(layer.edges).toBe("");
    }
  });

  it("draws folded paths as a single solid stroke and preserves SVG selection without WebGL", () => {
    const folded: ModelPart = { ...straight, path: [[-15, 0, 0], [0, 0, 8], [-15, 0, 16]] };
    const model = { ...clip, parts: [folded] };
    const pose = { ...front, selectedId: folded.id };
    const { layers, pins } = projectDrawing(model, pose);
    expect(layers[0].hidden).toBe(false);
    expect(pins).toHaveLength(1);
    const svg = renderToStaticMarkup(createElement(BoardDrawingSheet, { model, pose, ja: true }));
    expect(svg).toContain('fill-rule="nonzero"');
    expect(svg).toContain('stroke-dasharray="5 4"');
    expect(svg).toContain(folded.nameJa);
    expect(svg).not.toMatch(/NaN|Infinity|<canvas|<image/);
  });
});
