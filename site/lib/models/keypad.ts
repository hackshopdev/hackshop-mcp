import type { ModelPart } from "./types";

/** A centered matrix in the key deck's own x/y plane, shared by GLB and SVG. */
export function keyCenters({ rows, columns, pitch }: NonNullable<ModelPart["keypad"]>): [number, number][] {
  return Array.from({ length: rows * columns }, (_, i) => [
    (i % columns - (columns - 1) / 2) * pitch[0],
    ((rows - 1) / 2 - Math.floor(i / columns)) * pitch[1],
  ]);
}
