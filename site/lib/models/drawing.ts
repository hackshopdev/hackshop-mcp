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

// Match the viewer's centripetal Catmull–Rom curve using plain coordinates.
// In particular, the long straight runs and tightly spaced corners of a bent
// wire need different knot intervals. No Three.js or canvas on the SVG path.
function sampleTube(path: Vec3[]) {
  const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const points = path.filter((p, i) => !i || distance(p, path[i - 1]) > 1e-7);
  if (points.length < 3) return points;
  const mix = (a: Vec3, b: Vec3, f: number): Vec3 => [
    a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f,
  ];
  const result = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const b = points[i - 1], c = points[i];
    const a = points[i - 2] ?? mix(c, b, 2);
    const d = points[i + 1] ?? mix(b, c, 2);
    const start = -Math.sqrt(distance(a, b)), end = Math.sqrt(distance(b, c));
    const next = end + Math.sqrt(distance(c, d));
    for (let step = 1; step <= 12; step++) {
      const f = step / 12, t = end * f;
      const ab = mix(a, b, (t - start) / -start);
      const bc = mix(b, c, f);
      const cd = mix(c, d, (t - end) / (next - end));
      result.push(mix(mix(ab, bc, (t - start) / (end - start)), mix(bc, cd, t / next), f));
    }
  }
  return result;
}

// In orthographic projection the two visible rails are one radius either
// side of the projected tangent. A circular end projects as an ellipse whose
// short radius depends on the bearing of the tube relative to the camera.
function tubeProfile(spine: Vec3[], radius: number) {
  const epsilon = 1e-7;
  const run = spine.filter(([x, y], i) => !i || Math.hypot(x - spine[i - 1][0], y - spine[i - 1][1]) > epsilon);
  if (run.length === 1) {
    const [x, y, z] = run[0];
    const face = ring(2 * radius, 2 * radius, 0, true).map(([dx, dy]): Vec3 => [x + dx, y + dy, z]);
    return { face, details: [] as Vec3[][] };
  }

  const sections = run.map(([x, y, z], i) => {
    // Near the line of sight a short bend can double back within the tube's
    // own width. Look along the path until the screen tangent is stable.
    const near = (j: number) => Math.hypot(run[j][0] - x, run[j][1] - y) < radius * .5;
    let before = i, after = i;
    while (before > 0 && near(before)) before--;
    while (after < run.length - 1 && near(after)) after++;
    let [ax, ay, az] = run[before];
    let [bx, by, bz] = run[after];
    // At a fold viewed edge-on, the incoming and outgoing points coincide.
    if (Math.hypot(bx - ax, by - ay) < epsilon) {
      [ax, ay, az] = run[i ? i - 1 : i];
      [bx, by, bz] = run[i ? i : 1];
    }
    const length = Math.hypot(bx - ax, by - ay);
    const u = (bx - ax) * radius / length, v = (by - ay) * radius / length;
    const tilt = (bz - az) / Math.hypot(length, bz - az);
    const at = (angle: number): Vec3 => {
      const across = Math.cos(angle), along = Math.sin(angle) * Math.abs(tilt);
      return [x - v * across + u * along, y + u * across + v * along, z];
    };
    return { at, tilt };
  });
  const head = sections[0], tail = sections[sections.length - 1];
  const cap = (section: typeof head, side: number) => Math.abs(section.tilt) < epsilon ? [] :
    Array.from({ length: 11 }, (_, i) => section.at(side * Math.PI + (i + 1) * Math.PI / 12));
  const face = [
    ...sections.map(s => s.at(0)), ...cap(tail, 0),
    ...sections.slice().reverse().map(s => s.at(Math.PI)), ...cap(head, 1),
  ];
  const details = [head, tail].filter((s, i) => i ? s.tilt > .12 : s.tilt < -.12)
    .map(s => Array.from({ length: 24 }, (_, i) => s.at(i * Math.PI / 12)));
  return { face, details };
}

function projectPart(part: ModelPart, index: number, eye: (p: Vec3) => Vec3, spacing: number) {
  const [x, y, z] = part.size;
  const axis = part.axis ?? "z";
  const [width, height, thickness] = axis === "x" ? [y, z, x] : axis === "y" ? [x, z, y] : [x, y, z];
  const offset = part.position.map((value, i) => value + part.explode[i] * spacing / 100) as Vec3;
  const roll = (part.rotationZ ?? 0) * Math.PI / 180;
  const c = Math.cos(roll), s = Math.sin(roll);
  function local([dx, dy, dz]: Vec3) {
    return eye([dx * c - dy * s + offset[0], dx * s + dy * c + offset[1], dz + offset[2]]);
  }
  if (part.shape === "tube" && part.path?.length) {
    const spine = sampleTube(part.path).map(local);
    const { face, details } = tubeProfile(spine, part.thickness ?? 1.8);
    const a = spine[Math.floor((spine.length - 1) / 2)], b = spine[Math.floor(spine.length / 2)];
    const center: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    return { part, index, center, faceCenter: center, face, back: [], details, holes: [], spine };
  }
  function project([u, v]: Point, depth: number) {
    return local(axis === "x" ? [depth, u, v] : axis === "y" ? [u, depth, v] : [u, v, depth]);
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

function contains(loop: Point[], [x, y]: Point, nonzero = false) {
  let winding = 0;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [a, b] = loop[i], [c, d] = loop[j];
    if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) winding += d > b ? 1 : -1;
  }
  // A folded tube can cover the same pixel twice in an edge-on view.
  return nonzero ? winding !== 0 : winding % 2 !== 0;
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
  const shapes = parts.map(({ part, index, center, face, faceCenter, back, details, holes, spine }) => {
    // A convex hull across both rails would fill the opening in a C-shaped clip.
    const hull = spine ? face : silhouette([...face, ...back]);
    const outer = hull.map(point);
    const inner = holes.map((loop) => loop.map(point));
    const edges = spine ? "" : face.map((p, i) => {
      if (!hull.includes(p) || !hull.includes(back[i])) return "";
      return `M${point(p)}L${point(back[i])}`;
    }).join("");
    // Prefer a visible patch of material over the center of a bezel's hole
    // or a point on a completely different component in front of this one.
    const anchors = [point(center), point(faceCenter)];
    if (spine) {
      // Stay on the wire when the centre of the curve is occluded.
      for (let i = 0; i < spine.length; i += Math.ceil(spine.length / 24)) anchors.push(point(spine[i]));
    } else for (const fraction of [0.62, 0.9, 0.98]) {
      for (let i = 0; i < face.length; i += Math.ceil(face.length / 12)) {
        const [x, y] = point(face[i]);
        const [cx, cy] = point(faceCenter);
        anchors.push([round(cx + (x - cx) * fraction), round(cy + (y - cy) * fraction)]);
      }
    }
    return {
      part, index, anchors, depth: center[2], edges, hull: path(hull), face: path(face),
      details: details.map(path).join(""), holes: holes.map(path).join(""),
      covers: (p: Point) => contains(outer, p, !!spine) && !inner.some((loop) => contains(loop, p)),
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
