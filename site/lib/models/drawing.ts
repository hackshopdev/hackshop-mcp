import type { BoardModel, ModelPart, Vec3 } from "./types";
import { keyCenters } from "./keypad";

/** The rotation from board space to camera space, in column-major order. */
export type DrawingCamera = readonly number[];

export interface DrawingPose {
  camera?: DrawingCamera;
  turn: number;
  spacing: number;
  selectedId: string | null;
}

export const DEFAULT_DRAWING: DrawingPose = { turn: 36, spacing: 100, selectedId: null };

/** A board illustration deliberately excludes the separate cable and printable stand. */
export function drawingParts(model: BoardModel) {
  return model.parts.filter((part) => !part.external && !part.stl);
}

type Point = [number, number];

function ring(w: number, h: number, radius = 0, round = false): Point[] {
  if (round) return Array.from({ length: 64 }, (_, i) => {
    const angle = i * Math.PI / 32;
    return [w / 2 * Math.cos(angle), h / 2 * Math.sin(angle)];
  });
  const points: Point[] = [];
  const r = Math.min(radius, w / 2, h / 2);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j <= (r ? 6 : 0); j++) {
      const angle = (i + j / 6) * Math.PI / 2;
      points.push([
        (w / 2 - r) * (i === 0 || i === 3 ? 1 : -1) + r * Math.cos(angle),
        (h / 2 - r) * (i < 2 ? 1 : -1) + r * Math.sin(angle),
      ]);
    }
  }
  return points;
}

// Match the convex, radiused outlines used in the 3D viewer without requiring
// the WebGL renderer on phones that can only display the drawing.
function curvedPolygon(vertices: Vec3[], inset: number): Point[] {
  return vertices.flatMap(([x, y, radius], i) => {
    const [px, py] = vertices[(i + vertices.length - 1) % vertices.length];
    const [qx, qy] = vertices[(i + 1) % vertices.length];
    const start = Math.atan2(px - x, y - py);
    const sweep = (Math.atan2(x - qx, qy - y) - start + 2 * Math.PI) % (2 * Math.PI);
    const distance = radius / Math.cos(sweep / 2);
    const cx = x - Math.cos(start + sweep / 2) * distance;
    const cy = y - Math.sin(start + sweep / 2) * distance;
    const r = Math.max(0.15, radius - inset);
    return Array.from({ length: 9 }, (_, j): Point => {
      const angle = start + j * sweep / 8;
      return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
    });
  });
}

/** Repeat the current view as an orthographic drawing. Rotation is relative
 * to the current angle when a viewer camera is supplied. */
function makeProjector(flat: boolean, { camera, turn }: DrawingPose) {
  const pitch = (flat ? 37 : 23) * Math.PI / 180;
  const angle = turn * Math.PI / 180;
  const c = Math.cos(angle), s = Math.sin(angle);
  return ([x, y, z]: Vec3): Vec3 => {
    // Flat boards rotate about their z axis. Upright boards rotate about y.
    const u = flat ? x * c + y * s : x * c - z * s;
    const v = flat ? y * c - x * s : y;
    const w = flat ? z : z * c + x * s;
    if (camera) return [
      camera[0] * u + camera[4] * v + camera[8] * w,
      -(camera[1] * u + camera[5] * v + camera[9] * w),
      camera[2] * u + camera[6] * v + camera[10] * w,
    ];
    const up = flat ? w : v;
    const depth = flat ? -v : w;
    return [u, -up * Math.cos(pitch) + depth * Math.sin(pitch), up * Math.sin(pitch) + depth * Math.cos(pitch)];
  };
}

function projectPart(part: ModelPart, index: number, eye: (p: Vec3) => Vec3, spacing: number) {
  const [x, y, z] = part.size;
  const axis = part.axis ?? "z";
  const [width, height, thickness] = axis === "x" ? [y, z, x] : axis === "y" ? [x, z, y] : [x, y, z];
  const offset = part.position.map((value, i) => value + part.explode[i] * spacing / 100) as Vec3;
  const roll = (part.rotationZ ?? 0) * Math.PI / 180;
  const c = Math.cos(roll), s = Math.sin(roll);
  function project([u, v]: Point, depth: number) {
    const [dx, dy, dz] = axis === "x" ? [depth, u, v] : axis === "y" ? [u, depth, v] : [u, v, depth];
    return eye([dx * c - dy * s + offset[0], dx * s + dy * c + offset[1], dz + offset[2]]);
  }
  function rim(inset = 0) {
    if (part.outline) return curvedPolygon(part.outline, inset);
    const r = Math.max(0, (part.radius ?? (part.shape === "roundedBox" || part.kind === "pcb" ? 0.6 : 0)) - inset);
    return ring(width - 2 * inset, height - 2 * inset, r, part.shape === "cylinder");
  }
  const front = project([0, 0], 1)[2] >= project([0, 0], -1)[2];
  const depth = (front ? 1 : -1) * thickness / 2;
  const outline = rim();
  const details: Vec3[][] = [];
  const holes: Vec3[][] = [];
  if (part.hollow && part.hollow.floor !== (front ? "front" : "back")) {
    const isRing = !part.hollow.floor || part.hollow.floor === "none";
    (isRing ? holes : details).push(rim(part.hollow.wall).map((p) => project(p, depth)));
  }
  for (const hole of part.cutouts ?? []) {
    const [dx, dy] = hole.offset ?? [0, 0];
    const loop = ring(...hole.size, hole.radius, hole.shape === "circle");
    holes.push(loop.map(([u, v]) => project([u + dx, v + dy], depth)));
  }
  if (front) for (const pane of part.windows ?? []) {
    const [dx, dy] = pane.offset;
    details.push(ring(...pane.size).map(([u, v]) => project([u + dx, v + dy], depth)));
  }
  if (front && part.keypad) {
    const [w, h, z] = part.keypad.keySize;
    for (const [x, y] of keyCenters(part.keypad)) {
      details.push(ring(w, h, 0.5).map(([u, v]) => project([u + x, v + y], depth + z)));
    }
  }
  if (part.kind === "screen" && front) {
    details.push(outline.map(([u, v]) => project([u * 0.92, v * 0.92], depth)));
  }
  return {
    part, index, center: eye(offset), faceCenter: project([0, 0], depth), details, holes,
    face: outline.map((p) => project(p, depth)),
    back: outline.map((p) => project(p, -depth)),
  };
}

/** Monotone chain for the outer silhouette of an extruded component. */
function silhouette(points: Vec3[]) {
  function half(sequence: Vec3[]) {
    const chain: Vec3[] = [];
    for (const p of sequence) {
      while (chain.length >= 2) {
        const [a, b] = chain.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break;
        chain.pop();
      }
      chain.push(p);
    }
    return chain.slice(0, -1);
  }
  const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return [...half(sorted), ...half(sorted.reverse())];
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}

function contains(loop: Point[], [x, y]: Point) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [a, b] = loop[i], [c, d] = loop[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) inside = !inside;
  }
  return inside;
}

/** Fit one 618 × 584 illustration on the 1080 × 768 sheet. Part indices are
 * stable across rotations, sorting and localized labels. */
export function projectDrawing(model: BoardModel, pose: DrawingPose) {
  const eye = makeProjector(model.orientation === "flat", pose);
  const parts = drawingParts(model).map((part, index) => projectPart(part, index, eye, pose.spacing));
  const corners = parts.flatMap((p) => [...p.face, ...p.back]);
  const [[x0, x1], [y0, y1]] = [0, 1].map((i) => {
    const values = corners.map((p) => p[i]);
    return [Math.min(...values), Math.max(...values)];
  });
  const scale = Math.min(466 / (x1 - x0), 526 / (y1 - y0));
  const point = ([x, y]: Vec3): Point => [
    round(333 + (x - (x0 + x1) / 2) * scale),
    round(397 + (y - (y0 + y1) / 2) * scale),
  ];
  const path = (points: Vec3[]) => `M${points.map(point).join("L")}Z`;
  const shapes = parts.map(({ part, index, center, face, faceCenter, back, details, holes }) => {
    const hull = silhouette([...face, ...back]);
    const outer = hull.map(point);
    const inner = holes.map((loop) => loop.map(point));
    const edges = face.map((p, i) => {
      if (!hull.includes(p) || !hull.includes(back[i])) return "";
      return `M${point(p)}L${point(back[i])}`;
    }).join("");
    // Prefer a visible patch of material over the center of a bezel's hole
    // or a point on a completely different component in front of this one.
    const anchors = [point(center), point(faceCenter)];
    for (const fraction of [0.62, 0.9, 0.98]) {
      for (let i = 0; i < face.length; i += Math.ceil(face.length / 12)) {
        const [x, y] = point(face[i]);
        const [cx, cy] = point(faceCenter);
        anchors.push([round(cx + (x - cx) * fraction), round(cy + (y - cy) * fraction)]);
      }
    }
    return {
      part, index, anchors, depth: center[2], edges, hull: path(hull), face: path(face),
      details: details.map(path).join(""), holes: holes.map(path).join(""),
      covers: (p: Point) => contains(outer, p) && !inner.some((loop) => contains(loop, p)),
    };
  }).sort((a, b) => a.depth - b.depth);
  const layers = shapes.map(({ anchors, covers, ...layer }, i) => {
    const nearer = shapes.slice(i + 1);
    const visible = anchors.find((p) => covers(p) && !nearer.some((shape) => shape.covers(p)));
    const center = visible ?? anchors.find(covers) ?? anchors[0];
    return { ...layer, center, hidden: !visible };
  });
  // Split the leaders between the margins, then preserve vertical order on
  // each side. This avoids label collisions even on the 18-part Stick boards.
  const byX = layers.slice().sort((a, b) => a.center[0] - b.center[0]);
  const mid = Math.ceil(layers.length / 2);
  const pins = [byX.slice(0, mid), byX.slice(mid)].flatMap((side, right) =>
    side.sort((a, b) => a.center[1] - b.center[1]).map(({ part, center, index, hidden }, i) => {
      const step = Math.min(76, 510 / Math.max(1, side.length - 1));
      const x = right ? 608 : 58;
      const y = round(397 + (i - (side.length - 1) / 2) * step);
      return { part, center, index, x, y, hidden, line: `M${x},${y}h${right ? -28 : 28}L${center}` };
    }),
  );
  return { layers, pins };
}
