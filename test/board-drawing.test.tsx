import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { describe, expect, it } from "vitest";
import { BoardDrawingSheet } from "@/components/exploded/BoardDrawingSheet";
import { BoardDrawingDialog } from "@/components/exploded/BoardDrawingDialog";
import { ExplodedViewer } from "@/components/exploded/ExplodedViewer";
import { ModelFallback } from "@/components/exploded/ModelFallback";
import { EXPLODED_MODELS, getBoardModel } from "@/lib/models/boards";
import { DEFAULT_DRAWING, drawingParts, projectDrawing } from "@/lib/models/drawing";

describe("board line drawings", () => {
  it.each([true, false])("switches languages with only a real, highlighted part in the address (ja=%s)", ja => {
    const model = getBoardModel("brilliant-labs-halo")!;
    const root = (ja ? "" : "/ja") + "/models/" + model.deviceId;
    const switcher = (selectedId: string | null) => {
      const html = renderToStaticMarkup(createElement(BoardDrawingDialog, {
        model, ja, initial: { ...DEFAULT_DRAWING, selectedId }, onClose() {},
      }));
      return html.match(/<a [^>]*data-language-switch="(ja|en)"[^>]*>/)?.[0];
    };
    expect(switcher("microdisplay")).toContain(`href="${root}#drawing=microdisplay"`);
    expect(switcher("microdisplay")?.toLowerCase()).toContain(`hreflang="${ja ? "en" : "ja"}"`);
    expect(switcher(null)).toContain(`href="${root}#drawing"`);
    expect(switcher("out-of-scope?secret")).toContain(`href="${root}#drawing"`);
  });

  it.each(EXPLODED_MODELS)("fits and indexes the parts of $deviceId at multiple angles and spacings", (model) => {
    const included = model.parts.filter((part) => !part.external && !part.stl);
    const before = JSON.stringify(model);
    for (const [turn, spacing] of [[-180, 0], [0, 50], [36, 100], [90, 140]]) {
      const { layers, pins } = projectDrawing(model, { turn, spacing, selectedId: null });
      expect(layers.length).toBe(included.length);
      expect(new Set(pins.map((p) => [p.x, p.y].join(","))).size).toBe(included.length);
      for (const { index, part, x, y, center } of pins) {
        expect(included[index]).toBe(part);
        expect(layers.some((p) => p.part === part && p.index === index)).toBe(true);
        expect(x > 44 && x < 622 && y > 125 && y < 669).toBe(true);
        expect(center[0] > 80 && center[0] < 586 && center[1] > 105 && center[1] < 689).toBe(true);
      }
      expect(JSON.stringify(layers)).not.toMatch(/NaN|Infinity|undefined/);
    }
    expect(JSON.stringify(model)).toBe(before);
  });

  it("renders standalone bilingual sheets with a full numbered key and a permanent approximation note", () => {
    for (const model of EXPLODED_MODELS) {
      for (const ja of [false, true]) {
        const parts = drawingParts(model);
        const pose = { ...DEFAULT_DRAWING, selectedId: parts[0].id };
        const svg = renderToStaticMarkup(createElement(BoardDrawingSheet, { model, pose, ja }));
        expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
        expect(svg).toContain('viewBox="0 0 1080 768"');
        expect(svg).toContain(ja ? "部品一覧" : "PART INDEX");
        expect(svg).toContain(ja ? "製作や分解には使用しないでください" : "Do not use for fabrication or disassembly");
        expect(svg).toContain(`hackshop.dev/${ja ? "ja/" : ""}models/${model.deviceId}`);
        expect(svg).toContain('stroke-dasharray="5 4"');
        expect(svg.match(/data-part=/g)).toHaveLength(3 * parts.length);
        expect(svg).not.toMatch(/<script|<image|<foreignObject|href=|NaN|Infinity/);
      }
    }
  });

  it("uses the captured camera basis and preserves the 3D part selection without exporting attached accessories", () => {
    const model = getBoardModel("waveshare-esp32-s3-touch-amoled-1-75c")!;
    const camera = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const pose = { camera, turn: 0, spacing: 72, selectedId: "pcb" };
    const straight = projectDrawing(model, pose);
    const turned = projectDrawing(model, { ...pose, turn: 43 });
    expect(straight.layers.map((l) => l.face)).not.toEqual(turned.layers.map((l) => l.face));
    expect(straight.layers.every(({ part }) => !part.external && !part.stl)).toBe(true);
    const html = renderToStaticMarkup(createElement(BoardDrawingDialog, { model, ja: true, initial: pose, onClose() {} }));
    expect(html).toContain('value="pcb" selected=""');
    expect(html).toContain('aria-valuetext="72%"');
    expect(html).toContain("SVG を保存");
    expect(html).toContain("PNG を保存");
  });

  it("keeps the action in WebGL and fallback views and out of recipe flows", () => {
    const model = EXPLODED_MODELS[0];
    const normal = renderToStaticMarkup(createElement(ExplodedViewer, { model }));
    const fallback = renderToStaticMarkup(createElement(ModelFallback, { model, ja: true }));
    const recipe = renderToStaticMarkup(createElement(ExplodedViewer, { model, variant: "recipe" }));
    const recipeFallback = renderToStaticMarkup(createElement(ModelFallback, { model, ja: true, allowDrawing: false }));
    expect(normal).toContain("Line drawing (SVG, PNG)");
    expect(fallback).toContain("線画（SVG・PNG）");
    expect(recipe).not.toContain("board-drawing-open");
    expect(recipeFallback).not.toContain("board-drawing-open");
  });
});
