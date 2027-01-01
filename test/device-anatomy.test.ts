import { describe, expect, it } from "vitest";
import { ANATOMY_MODELS } from "@/lib/models/anatomy";
import { BOARD_MODELS, EXPLODED_MODELS, getBoardModel } from "@/lib/models/boards";
import { buildBoard, applyExplode, disposeObject } from "@/lib/models/build";
import { keyCenters } from "@/lib/models/keypad";
import { modelStepsForDevice } from "@/lib/models/plan-steps";
import { DIMENSION_SOURCES } from "@/lib/models/sources";
import { modelPartName } from "@/components/exploded/part-names";

describe("schematic hardware assemblies", () => {
  it("extends the registered viewer routes without losing or duplicating a board", () => {
    const ids = EXPLODED_MODELS.map((model) => model.deviceId);
    expect(new Set(ids).size).toBe(EXPLODED_MODELS.length);
    expect(ids).toEqual(expect.arrayContaining(BOARD_MODELS.map((model) => model.deviceId)));
    expect(ids).toEqual(expect.arrayContaining(["m5stack-stackchan", "m5stack-cardputer-adv", "m5stack-stopwatch"]));
    expect(getBoardModel("unknown-model")).toBeNull();
  });

  it.each(ANATOMY_MODELS)("checks dimensions, sourcing, localization and build-plan handoff for $deviceId", (model) => {
    const { parts, deviceId, sources, outer } = model;
    expect(getBoardModel(deviceId)).toBe(model);
    expect(sources.some((url) => url.startsWith("https://docs.m5stack.com/en/"))).toBe(true);
    expect(sources.some((url) => url.startsWith("https://shop.m5stack.com/products/"))).toBe(true);
    for (const key of ["w", "h", "t"] as const) {
      const dimension = DIMENSION_SOURCES[deviceId][key];
      expect(outer[key]).toBe(dimension.value);
      expect(sources).toContain(dimension.url);
      expect(dimension.url).toMatch(/\.pdf$/i);
    }
    const ids = new Set(parts.map((part) => part.id));
    expect(ids.size).toBe(parts.length);
    for (const part of parts) {
      expect(part.approx).toBe(true);
      expect(part.lessonJa).toMatch(/[ぁ-んァ-ヶ一-龯]/u);
      if (!part.name.startsWith("ESP32")) expect(modelPartName(part.name, true)).not.toBe(part.name);
      const envelope = [outer.w, outer.h, outer.t];
      for (const axis of [0, 1, 2]) {
        expect(part.size[axis]).toBeGreaterThan(0);
        const extent = Math.abs(part.position[axis]) + part.size[axis] / 2;
        expect(extent, part.id).toBeLessThanOrEqual(envelope[axis] / 2 + 0.001);
      }
    }
    const steps = modelStepsForDevice(deviceId);
    expect(steps.length).toBeGreaterThan(0);
    expect(steps.every((step) => step.partIds.length > 0 && step.partIds.every((id) => ids.has(id)))).toBe(true);
  });

  it.each(ANATOMY_MODELS)("builds every mesh, explodes it and returns it to its starting position for $deviceId", (model) => {
    const board = buildBoard(model);
    try {
      expect(board.parts.size).toBe(model.parts.length);
      for (const fraction of [0, 0.5, 1, 0]) {
        applyExplode(board, fraction);
        for (const { part, mesh } of board.parts.values()) {
          expect(mesh.position.toArray()).toEqual(part.position.map((v, i) => v + fraction * part.explode[i]));
          expect(mesh.geometry.getAttribute("position").count).toBeGreaterThan(0);
        }
      }
    } finally {
      disposeObject(board.group);
    }
  });

  it("renders the Cardputer keyboard as four rows of 14 keycaps sharing a single part", () => {
    const deck = getBoardModel("m5stack-cardputer-adv")!.parts.find((part) => part.keypad)!;
    const keys = keyCenters(deck.keypad!);
    expect(new Set(keys.map(([x]) => x)).size).toBe(14);
    expect(new Set(keys.map(([, y]) => y)).size).toBe(4);
    expect(keys).toHaveLength(56);
  });
});
