import type { BoardDimensionSources, BoardModel, ModelPart } from "../types";

export type StudyPart = Omit<ModelPart, "approx" | "shape" | "lessonJa"> & {
  nameJa: string;
  lessonJa: string;
  shape?: ModelPart["shape"];
};

export interface Study {
  deviceId: string;
  name: string;
  orientation: BoardModel["orientation"];
  shape: BoardModel["outer"]["shape"];
  cornerRadius?: number;
  dimensions: BoardDimensionSources;
  /** Put the exact product specification first. Dimension links are added once below. */
  sources: string[];
  parts: StudyPart[];
}

export function studyModel(study: Study): BoardModel {
  const { deviceId, name, orientation, shape, cornerRadius, dimensions: { w, h, t }, parts } = study;
  return {
    deviceId, name, orientation, ...(cornerRadius !== undefined && { cornerRadius }),
    outer: { w: w.value, h: h.value, t: t.value, shape },
    estimatedDimensions: (["w", "h", "t"] as const).filter(key => study.dimensions[key].approx),
    sources: [...new Set([...study.sources, w.url, h.url, t.url])],
    parts: parts.map(part => ({ shape: "roundedBox", ...part, approx: true })),
  };
}
