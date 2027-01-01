import { describe, expect, it } from "vitest";
import { STUDY_MODELS } from "@/lib/models/studies";
import { DIMENSION_SOURCES } from "@/lib/models/sources";
import { geometryForPart } from "@/lib/models/build";
import { directoryDevice } from "@/lib/directory";
import { modelPartName } from "@/components/exploded/part-names";
import { formatOuter } from "@/components/exploded/labels";
import { modelStepsForDevice } from "@/lib/models/plan-steps";
import { directoryDetail } from "../src/core/directory-query";
import { publicShareTarget } from "@/lib/public-share";
import { EXPLODED_MODELS, getBoardModel } from "@/lib/models/boards";
import { drawingParts } from "@/lib/models/drawing";

describe("sourced device studies", () => {
  it.each(STUDY_MODELS)("keeps $deviceId localized, educational, sourced and within its envelope", model => {
    const { deviceId, outer, parts, sources } = model;
    const device = directoryDevice(deviceId)!;
    expect(device.hasExploded).toBe(true);
    expect(getBoardModel(deviceId)).toBe(model);
    expect(drawingParts(model)).toHaveLength(parts.length);
    expect(parts.length).toBeGreaterThanOrEqual(6);
    expect(new Set(parts.map(p => p.id)).size).toBe(parts.length);
    const dims = DIMENSION_SOURCES[deviceId];
    const approx = Object.values(dims).some(d => d.approx);
    expect(formatOuter(model).includes("≈")).toBe(approx);
    expect(formatOuter(model,true).includes("約")).toBe(approx);
    for (const key of ["w","h","t"] as const) {
      const source = dims[key];
      expect(source.value).toBe(outer[key]);
      expect(sources).toContain(source.url);
      expect(new URL(source.url).protocol).toBe("https:");
      if (source.approx) expect(source.note?.length).toBeGreaterThan(10);
    }
    for (const part of parts) {
      expect(part.approx).toBe(true);
      expect(part.nameJa?.length,part.id).toBeGreaterThan(0);
      expect(modelPartName(part,true)).toEqual(part.nameJa);
      expect(part.lessonJa,part.id).toMatch(/[ぁ-んァ-ヶ一-龯]/u);
      expect(part.lesson.length,part.id).toBeGreaterThan(15);
      expect(part.id).toMatch(/^[a-z0-9-]+$/);
      expect([...part.explode,...part.position,...part.size].every(Number.isFinite)).toBe(true);
      [outer.w,outer.h,outer.t].forEach((max,i)=>{
        expect(part.size[i]).toBeGreaterThan(0);
        expect(Math.abs(part.position[i])+part.size[i]/2,part.id).toBeLessThanOrEqual(max/2+.001);
      });
      const geometry=geometryForPart(part);
      try {
        geometry.computeBoundingBox();
        expect(geometry.boundingBox!.isEmpty()).toBe(false);
        expect(geometry.boundingBox!.min.toArray().every(Number.isFinite)).toBe(true);
        expect(geometry.boundingBox!.max.toArray().every(Number.isFinite)).toBe(true);
      } finally { geometry.dispose(); }
    }
    const steps = modelStepsForDevice(deviceId);
    if (device.support === "reference") {
      expect(steps).toEqual([]);
      expect(device.urls.build).toBeNull();
    }
    for (const step of steps) expect(step.partIds.every(id => parts.some(part=>part.id===id))).toBe(true);
  });
});


describe("drawing links and numbered component data", () => {
  it("only shares a drawing link for a safe path and component id", () => {
    expect(publicShareTarget("/models/omi-pendant#drawing=../../profile")).toBeNull();
    expect(publicShareTarget("/ja/models/omi-pendant#drawing=x?private=1")).toBeNull();
    expect(publicShareTarget("/models/omi-pendant#drawing")?.surface).toBe("models");
  });
  it.each(EXPLODED_MODELS)("keeps every part of $deviceId aligned across both languages", model => {
    const detail = directoryDetail(directoryDevice(model.deviceId)!);
    const parts = drawingParts(model);
    expect(detail.diagram!.parts.length).toBe(parts.length);
    for (const [i,part] of parts.entries()) {
      const row = detail.diagram!.parts[i];
      expect(row.id).toBe(part.id);
      expect(row.number).toBe(i+1);
      expect(row.role.ja).toEqual(part.lessonJa);
      expect(row.role.ja).toMatch(/[ぁ-んァ-ヶ一-龯]/u);
      expect(row.name.ja).toBe(modelPartName(part,true));
      expect(row.role.en).toBe(part.lesson);
      for (const prefix of ["", "/ja"]) {
        const link = (prefix ? row.drawing_ja : row.drawing);
        const path = prefix + "/models/" + model.deviceId + "#drawing=" + row.id;
        expect(link).toBe("https://www.hackshop.dev" + path);
        const target = publicShareTarget(path);
        expect(target?.surface).toEqual("models");
        expect(new URL(target!.url).hash).toEqual("#drawing=" + row.id);
      }
    }
  });
});
