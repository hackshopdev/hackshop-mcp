import * as THREE from "three";
import type { BuiltBoard } from "@/lib/models/build";

// Framing and label placement shared by the model viewers.

/** Box corners of every part that counts, in world space, for tight framing. */
export function partCorners(board: BuiltBoard, include: (partId: string) => boolean = () => true): THREE.Vector3[] {
  board.group.updateMatrixWorld(true);
  const corners: THREE.Vector3[] = [];
  for (const [id, built] of board.parts) {
    if (!include(id)) continue;
    const { geometry } = built.mesh;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!box || box.isEmpty()) continue;
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          corners.push(new THREE.Vector3(x, y, z).applyMatrix4(built.mesh.matrixWorld));
        }
      }
    }
  }
  return corners;
}

/** Camera target and distance along `dir` that centre the points and fill the frame. */
export function fitView(
  points: THREE.Vector3[],
  dir: THREE.Vector3,
  camera: THREE.PerspectiveCamera,
  fill: { x: number; y: number },
): { target: THREE.Vector3; distance: number } {
  const vTan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * fill.y;
  const hTan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect * fill.x;
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
  const up = new THREE.Vector3().crossVectors(dir, right).normalize();
  const box = new THREE.Box3();
  const local = points.map((point) => new THREE.Vector3(point.dot(right), point.dot(up), point.dot(dir)));
  for (const point of local) box.expandByPoint(point);
  const middle = box.getCenter(new THREE.Vector3());
  let distance = 0;
  for (const point of local) {
    distance = Math.max(
      distance,
      point.z - middle.z + Math.abs(point.x - middle.x) / hTan,
      point.z - middle.z + Math.abs(point.y - middle.y) / vTan,
    );
  }
  const target = right
    .multiplyScalar(middle.x)
    .addScaledVector(up, middle.y)
    .addScaledVector(dir, middle.z);
  return { target, distance };
}

/** Left and right edge of the points on screen, in pixels. */
export function screenSpan(points: THREE.Vector3[], camera: THREE.Camera, width: number): { left: number; right: number } {
  let left = Infinity;
  let right = -Infinity;
  const tmp = new THREE.Vector3();
  for (const point of points) {
    const x = ((tmp.copy(point).project(camera).x + 1) / 2) * width;
    left = Math.min(left, x);
    right = Math.max(right, x);
  }
  return points.length ? { left, right } : { left: width / 2, right: width / 2 };
}

export interface StageLabelItem {
  /** Wrapper whose first child is the leader line and last child the text chip. */
  el: HTMLElement;
  /** Anchor on the model, in stage pixels. */
  x: number;
  y: number;
}

/**
 * Puts the labels in tidy columns beside the subject, each joined to its part
 * by a leader line, so they stay readable however many are switched on.
 */
export function layoutLabels(
  items: StageLabelItem[],
  stage: { width: number; height: number; top: number; bottom: number },
  span: { left: number; right: number },
): void {
  if (items.length === 0) return;
  const { width, height } = stage;
  const edge = 12;
  const air = 24;
  const labels = items.map((item) => {
    const text = item.el.lastElementChild as HTMLElement;
    return { ...item, text, w: text.offsetWidth, h: text.offsetHeight, ty: 0 };
  });
  const byX = [...labels].sort((a, b) => a.x - b.x);
  const widest = Math.max(...labels.map((label) => label.w));
  // One column on the roomier side when the stage is too narrow for two.
  const narrow = width < widest * 2 + (span.right - span.left) * 0.6 + edge * 2;
  const half = Math.ceil(byX.length / 2);
  const columns = narrow && labels.length < 6
    ? width - span.right >= span.left ? [[], byX] : [byX, []]
    : labels.length < 4
      ? [byX.filter((l) => l.x < (span.left + span.right) / 2), byX.filter((l) => l.x >= (span.left + span.right) / 2)]
      : [byX.slice(0, half), byX.slice(half)];

  columns.forEach((column, side) => {
    if (column.length === 0) return;
    column.sort((a, b) => a.y - b.y);
    const limitBottom = height - stage.bottom;
    const row = Math.min(column[0]!.h + 5, (limitBottom - stage.top) / column.length);
    let cursor = stage.top;
    for (const label of column) {
      label.ty = Math.max(cursor, label.y - label.h / 2);
      cursor = label.ty + row;
    }
    // Push back up from the bottom edge if the column ran past it.
    let limit = limitBottom - column[0]!.h;
    for (const label of [...column].reverse()) {
      label.ty = Math.min(label.ty, limit);
      limit = label.ty - row;
    }
    const columnWidth = Math.max(...column.map((label) => label.w));
    const inner = side === 0
      ? Math.max(edge + columnWidth, span.left - air)
      : Math.min(width - edge - columnWidth, span.right + air);
    for (const { el, text, x, y, w, h, ty } of column) {
      const left = side === 0 ? inner - w : inner;
      const endX = inner - x;
      const endY = ty + h / 2 - y;
      el.style.transform = `translate(${x}px, ${y}px)`;
      text.style.transform = `translate(${left - x}px, ${ty - y}px)`;
      (el.firstElementChild as HTMLElement).style.transform =
        `rotate(${Math.atan2(endY, endX)}rad) scaleX(${Math.hypot(endX, endY)})`;
    }
  });
}
