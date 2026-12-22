import * as THREE from "three";
import type { ModelPart } from "./types";

// Part outlines in the x/y plane as plain point loops. Every loop runs
// counter-clockwise, and the number of points never depends on the inset, so
// two insets of the same part can be joined point by point (see the case
// shells in build.ts).

const CORNER_STEPS = 14;
const ROUND_STEPS = 96;

interface Arc {
  center: THREE.Vector2;
  radius: number;
  from: number;
  sweep: number;
}

/** Turns a rounded convex polygon into the arcs at its corners. */
function polygonArcs(corners: ReadonlyArray<readonly [number, number, number]>): Arc[] {
  const n = corners.length;
  return corners.map(([x, y, radius], i) => {
    const at = new THREE.Vector2(x, y);
    const [px, py] = corners[(i + n - 1) % n]!;
    const [qx, qy] = corners[(i + 1) % n]!;
    const incoming = at.clone().sub(new THREE.Vector2(px, py)).normalize();
    const outgoing = new THREE.Vector2(qx, qy).sub(at).normalize();
    // Outward normals of the two edges (the loop is counter-clockwise).
    const from = Math.atan2(-incoming.x, incoming.y);
    let sweep = Math.atan2(-outgoing.x, outgoing.y) - from;
    while (sweep < 0) sweep += Math.PI * 2;
    const inward = outgoing.clone().sub(incoming).normalize();
    const center = at.clone().addScaledVector(inward, radius / Math.cos(sweep / 2));
    return { center, radius, from, sweep };
  });
}

/** Points around a part outline, pulled in by `inset` millimetres. */
export function outlinePoints(part: ModelPart, radius: number, inset: number): THREE.Vector2[] {
  const [sx, sy] = part.size;
  const points: THREE.Vector2[] = [];
  if (part.outline) {
    for (const arc of polygonArcs(part.outline)) {
      const r = Math.max(0.15, arc.radius - inset);
      const steps = Math.max(6, Math.ceil((arc.sweep / (Math.PI * 2)) * ROUND_STEPS));
      for (let i = 0; i <= steps; i += 1) {
        const a = arc.from + (i / steps) * arc.sweep;
        points.push(new THREE.Vector2(arc.center.x + Math.cos(a) * r, arc.center.y + Math.sin(a) * r));
      }
    }
    return points;
  }
  if (part.shape === "cylinder") {
    const teeth = part.knurl ?? 0;
    const steps = teeth ? teeth * 12 : ROUND_STEPS;
    for (let i = 0; i < steps; i += 1) {
      const a = (i / steps) * Math.PI * 2;
      // Shallow scallops between the grips of a knurled wheel.
      const dip = teeth ? 0.035 * sx * Math.max(0, Math.cos(a * teeth)) ** 1.5 : 0;
      const r = sx / 2 - inset - dip;
      points.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    return points;
  }
  const hw = sx / 2 - inset;
  const hh = sy / 2 - inset;
  const r = Math.max(0.15, Math.min(radius - inset, hw, hh));
  const corners: Array<[number, number, number]> = [
    [hw - r, -hh + r, -Math.PI / 2],
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i <= CORNER_STEPS; i += 1) {
      const a = start + (i / CORNER_STEPS) * (Math.PI / 2);
      points.push(new THREE.Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
  }
  return points;
}

/** True when the point lies inside a convex loop from outlinePoints(). */
export function insideLoop(points: readonly THREE.Vector2[], x: number, y: number): boolean {
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % points.length]!;
    if ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) < 0) return false;
  }
  return true;
}
