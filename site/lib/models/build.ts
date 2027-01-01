import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { colorBoardCad } from "./board-cad";
import { displayTiltFor } from "./stand";
import { keyCenters } from "./keypad";
import { boardDetails, markingAspect, markingMesh } from "./details";
import { outlinePoints } from "./outline";
import { PCB_TILE_PX, drawMarking, drawPcb, drawScreen } from "./textures";
import type { BoardModel, Cutout, ModelPart, PartFinish, ScreenContent } from "./types";

// Turns a BoardModel into a THREE.Group: one mesh per part (named by part
// id), positioned in millimetres. Explode and highlight helpers work on the
// returned BuiltBoard. Canvas textures (screens, PCB traces) are only made
// when a canvas factory is passed, so the builder also runs under Node.

export const ACCENT = "#ff7a00";

export type PartState = "normal" | "hover" | "selected" | "related" | "dimmed";

export interface BuiltPart {
  part: ModelPart;
  mesh: THREE.Mesh;
  /**
   * Highlight outline. Built lazily on first access (or first highlight by
   * setPartState), because EdgesGeometry over big meshes such as the printed
   * stand STL is expensive and most parts are never highlighted.
   */
  outline: THREE.LineSegments;
  base: THREE.Vector3;
  offset: THREE.Vector3;
  materials: THREE.MeshStandardMaterial[];
  state: PartState;
}

export interface BuiltBoard {
  model: BoardModel;
  group: THREE.Group;
  parts: Map<string, BuiltPart>;
  explode: number;
}

export interface BuildOptions {
  /** Creates a canvas for textures; omit under Node. */
  createCanvas?: (width: number, height: number) => HTMLCanvasElement | OffscreenCanvas | null;
  /**
   * How cover glass renders. "transparent" (default) is alpha-blended with
   * strong environment reflections and works everywhere, including GLB export.
   * "transmission" is physically see-through glass whose reflections are not
   * dimmed by opacity; it costs one extra opaque render pass per frame, so
   * realtime viewers should pick it only on capable (fine-pointer) devices.
   */
  glass?: "transparent" | "transmission";
}

/** Longest edge of a screen texture. */
export const MAX_SCREEN_TEXTURE = 2048;
/** Longest edge of a screen texture when the panel resolution is unknown. */
export const DEFAULT_SCREEN_TEXTURE = 1024;
/** Screens are drawn at this multiple of the panel's native pixels, so text stays sharp up close. */
export const SCREEN_SUPERSAMPLE = 2;

interface MaterialMemo {
  emissive: THREE.Color;
  emissiveIntensity: number;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
}

const DEFAULT_FINISH: Record<ModelPart["kind"], PartFinish> = {
  "shell-front": "plastic",
  "shell-back": "plastic",
  glass: "glass",
  screen: "screen",
  pcb: "pcb",
  chip: "chip",
  battery: "metal",
  speaker: "plastic",
  mic: "plastic",
  camera: "chip",
  motor: "matte-plastic",
  button: "rubber",
  port: "metal",
  led: "led",
  antenna: "pcb",
  cable: "rubber",
  stand: "matte-plastic",
  sensor: "chip",
};

const SHELL_KINDS = new Set<ModelPart["kind"]>(["shell-front", "shell-back"]);

/**
 * The finish the builder renders for a part. Explicit finishes win, with two
 * refinements: 3D-printed (STL) plastic and speaker grilles are matte, since
 * neither has a glossy moulded surface.
 */
export function finishFor(part: ModelPart): PartFinish {
  const finish = part.finish ?? DEFAULT_FINISH[part.kind];
  if (finish === "plastic" && (part.stl || part.kind === "speaker")) return "matte-plastic";
  return finish;
}

// Outlines are created on demand; see BuiltPart.outline.
const outlines = new WeakMap<BuiltPart, THREE.LineSegments>();
const OUTLINE_MATERIAL_COLOR = new THREE.Color(ACCENT);

function peekOutline(built: BuiltPart): THREE.LineSegments | undefined {
  return outlines.get(built);
}

function ensureOutline(built: BuiltPart): THREE.LineSegments {
  let outline = outlines.get(built);
  if (outline) return outline;
  const threshold = (built.mesh.userData.outlineThreshold as number | undefined) ?? 28;
  outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(built.mesh.geometry, threshold),
    new THREE.LineBasicMaterial({ color: OUTLINE_MATERIAL_COLOR, transparent: true, opacity: 0.95 }),
  );
  outline.name = `${built.part.id}-outline`;
  outline.visible = false;
  outline.userData = { partId: built.part.id, outline: true };
  outline.raycast = () => {};
  built.mesh.add(outline);
  outlines.set(built, outline);
  return outline;
}

function dropOutline(built: BuiltPart): void {
  const outline = outlines.get(built);
  if (!outline) return;
  outline.removeFromParent();
  outline.geometry.dispose();
  (outline.material as THREE.Material).dispose();
  outlines.delete(built);
}

export function buildBoard(model: BoardModel, options: BuildOptions = {}): BuiltBoard {
  const group = new THREE.Group();
  group.name = model.deviceId;
  if (model.orientation === "flat") group.rotation.x = -Math.PI / 2;
  else group.rotation.x = (-displayTiltFor(model) * Math.PI) / 180;

  const parts = new Map<string, BuiltPart>();
  const textures = new TextureCache(options);

  for (const part of model.parts) {
    const geometry = geometryForPart(part);
    const finish = finishFor(part);
    const material = materialFor(part, finish, textures, {
      glass: options.glass ?? "transparent",
      hasUv: Boolean(geometry.getAttribute("uv")),
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = part.id;
    mesh.userData = { partId: part.id, kind: part.kind, name: part.name, outlineThreshold: 28 };
    mesh.castShadow = finish !== "glass";
    mesh.receiveShadow = true;
    mesh.position.set(...part.position);
    if (part.rotationZ) mesh.rotation.z = THREE.MathUtils.degToRad(part.rotationZ);

    const materials: THREE.MeshStandardMaterial[] = [material];
    for (const extra of detailMeshes(part, textures, model)) {
      extra.userData = { partId: part.id, detail: true };
      mesh.add(extra);
      materials.push(extra.material as THREE.MeshStandardMaterial);
    }

    for (const mat of materials) {
      mat.userData.memo = {
        emissive: mat.emissive.clone(),
        emissiveIntensity: mat.emissiveIntensity,
        opacity: mat.opacity,
        transparent: mat.transparent,
        depthWrite: mat.depthWrite,
      } satisfies MaterialMemo;
    }

    group.add(mesh);
    const built = {
      part,
      mesh,
      base: new THREE.Vector3(...part.position),
      offset: new THREE.Vector3(...part.explode),
      materials,
      state: "normal",
    } as Omit<BuiltPart, "outline"> as BuiltPart;
    Object.defineProperty(built, "outline", {
      get: () => ensureOutline(built),
      enumerable: false,
      configurable: true,
    });
    parts.set(part.id, built);
  }

  return { model, group, parts, explode: 0 };
}

/** Moves every part to `amount` (0 = assembled, 1 = fully exploded). */
export function applyExplode(board: BuiltBoard, amount: number): void {
  const t = Math.min(1, Math.max(0, amount));
  board.explode = t;
  for (const built of board.parts.values()) {
    built.mesh.position.copy(built.base).addScaledVector(built.offset, t);
  }
  board.group.updateMatrixWorld(true);
}

/** Moves each part by its own explode amount (0-1), e.g. one per assembly component. */
export function applyPartExplode(board: BuiltBoard, amountFor: (partId: string) => number): void {
  for (const [id, built] of board.parts) {
    const t = Math.min(1, Math.max(0, amountFor(id)));
    built.mesh.position.copy(built.base).addScaledVector(built.offset, t);
  }
  board.group.updateMatrixWorld(true);
}

/** World-space bounds of the board at a given explode amount. */
export function boundsAt(board: BuiltBoard, amount: number): THREE.Box3 {
  const previous = board.explode;
  applyExplode(board, amount);
  const box = new THREE.Box3();
  for (const built of board.parts.values()) box.expandByObject(built.mesh, true);
  applyExplode(board, previous);
  return box;
}

export function setPartState(built: BuiltPart, state: PartState): void {
  if (built.state === state) return;
  built.state = state;
  const accent = new THREE.Color(ACCENT);
  for (const mat of built.materials) {
    const memo = mat.userData.memo as MaterialMemo;
    mat.emissive.copy(memo.emissive);
    mat.emissiveIntensity = memo.emissiveIntensity;
    mat.opacity = memo.opacity;
    mat.transparent = memo.transparent;
    mat.depthWrite = memo.depthWrite;
    if (state === "selected" || state === "related" || state === "hover") {
      const strength = state === "selected" ? 0.45 : state === "related" ? 0.3 : 0.04;
      if (mat.emissiveMap) {
        mat.emissiveIntensity = memo.emissiveIntensity * 0.75;
      } else {
        mat.emissive.copy(accent);
        mat.emissiveIntensity = strength;
      }
    } else if (state === "dimmed") {
      mat.transparent = true;
      mat.opacity = Math.min(memo.opacity, 0.16);
      mat.depthWrite = false;
    }
    mat.needsUpdate = true;
  }
  const highlighted = state === "selected" || state === "related" || state === "hover";
  const outline = highlighted ? ensureOutline(built) : peekOutline(built);
  if (!outline) return;
  outline.visible = highlighted;
  (outline.material as THREE.LineBasicMaterial).opacity =
    state === "selected" ? 0.95 : state === "related" ? 0.65 : 0.45;
}

/** Swaps a stand placeholder for the printable STL geometry. */
export function attachStlGeometry(board: BuiltBoard, partId: string, stl: THREE.BufferGeometry): void {
  const built = board.parts.get(partId);
  if (!built?.part.stlMatrix) return;
  const geometry = stl.clone();
  const m = built.part.stlMatrix;
  const matrix = new THREE.Matrix4().set(
    m[0]!, m[1]!, m[2]!, m[3]!,
    m[4]!, m[5]!, m[6]!, m[7]!,
    m[8]!, m[9]!, m[10]!, m[11]!,
    m[12]!, m[13]!, m[14]!, m[15]!,
  );
  geometry.applyMatrix4(matrix);
  geometry.translate(-built.base.x, -built.base.y, -built.base.z);
  if (finishFor(built.part) === "pcb") {
    // Vendor board CAD arrives as one colourless mesh: tint it by component.
    if (colorBoardCad(geometry, built.part.color)) {
      for (const mat of built.materials) {
        mat.color.set("#ffffff");
        mat.map = null;
        mat.vertexColors = true;
        mat.roughness = 0.46;
        mat.metalness = 0.25;
        mat.needsUpdate = true;
      }
    }
  } else if (geometry.getAttribute("position").count < SMOOTH_STL_VERTICES) {
    const smooth = toCreasedNormals(geometry, SMOOTH_ANGLE);
    geometry.setAttribute("normal", smooth.getAttribute("normal"));
  }
  if (!geometry.getAttribute("normal")) geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  built.mesh.geometry.dispose();
  built.mesh.geometry = geometry;
  built.mesh.userData.outlineThreshold = 35;
  // Anisotropy reads the tangent frame from UVs; STLs have none.
  if (!geometry.getAttribute("uv")) {
    for (const mat of built.materials) {
      if ((mat as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial && (mat as THREE.MeshPhysicalMaterial).anisotropy > 0) {
        (mat as THREE.MeshPhysicalMaterial).anisotropy = 0;
        mat.needsUpdate = true;
      }
    }
  }
  // Rebuild the outline lazily against the new geometry, keeping its state.
  const wasVisible = peekOutline(built)?.visible ?? false;
  dropOutline(built);
  if (wasVisible) {
    const outline = ensureOutline(built);
    outline.visible = true;
    (outline.material as THREE.LineBasicMaterial).opacity =
      built.state === "selected" ? 0.95 : built.state === "related" ? 0.65 : 0.45;
  }
}

export function disposeObject(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (!material) return;
    for (const mat of Array.isArray(material) ? material : [material]) {
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
      mat.dispose();
    }
  });
  for (const texture of textures) texture.dispose();
}

// ---------------------------------------------------------------------------
// Geometry

/** Edges flatter than this (radians) are shaded smooth: curves and bevels, not real corners. */
const SMOOTH_ANGLE = (38 * Math.PI) / 180;
/** Skip normal smoothing for STLs above this size; it is a CPU pass over every vertex. */
const SMOOTH_STL_VERTICES = 60_000;

export function geometryForPart(part: ModelPart): THREE.BufferGeometry {
  const [sx, sy, sz] = part.size;
  if (part.shape === "tube") {
    const points = part.path?.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    if (!points || points.length < 2) throw new Error(`${part.id} tube needs at least two path points`);
    const curve = new THREE.CatmullRomCurve3(points, false, "centripetal", 0.45);
    return new THREE.TubeGeometry(curve, Math.max(48, points.length * 18), part.thickness ?? 1.8, 16, false);
  }
  if (part.shape === "cylinder") {
    if (part.hollow || part.cutouts?.length) {
      const r = sx / 2;
      const outline = () => circleShape(r);
      return extrudedPart(outline, r, part, sz);
    }
    const segments = Math.max(24, Math.min(72, Math.round(Math.max(sx, sy, sz) * 2)));
    const axis = part.axis ?? "z";
    if (axis === "z" && Math.abs(sy - sx) < 1e-6) {
      const outline = part.knurl ? new THREE.Shape(outlinePoints(part, 0, 0)) : circleShape(sx / 2);
      return extrudeCentered(outline, sz, edgeBevel(part, sx / 2, sz));
    }
    if (axis === "z") {
      const g = new THREE.CylinderGeometry(sx / 2, sx / 2, sz, segments);
      g.rotateX(Math.PI / 2);
      if (Math.abs(sy - sx) > 1e-6) g.scale(1, sy / sx, 1);
      return g;
    }
    if (axis === "x") {
      const g = new THREE.CylinderGeometry(sy / 2, sy / 2, sx, segments);
      g.rotateZ(Math.PI / 2);
      if (Math.abs(sz - sy) > 1e-6) g.scale(1, 1, sz / sy);
      return g;
    }
    const g = new THREE.CylinderGeometry(sx / 2, sx / 2, sy, segments);
    if (Math.abs(sz - sx) > 1e-6) g.scale(1, 1, sz / sx);
    return g;
  }

  if (part.shape === "roundedBox" || part.kind === "pcb" || part.cutouts?.length || part.hollow) {
    const radius = Math.min(part.radius ?? 0.6, sx / 2, sy / 2);
    const outline = () =>
      part.outline ? new THREE.Shape(outlinePoints(part, radius, 0)) : roundedRectShape(sx, sy, radius);
    return extrudedPart(outline, radius, part, sz);
  }

  const bevel = Math.min(0.35, sx / 4, sy / 4, sz / 4);
  if (bevel < 0.05) return new THREE.BoxGeometry(sx, sy, sz);
  return new RoundedBoxGeometry(sx, sy, sz, 2, bevel);
}

function extrudedPart(
  outline: () => THREE.Shape,
  radius: number,
  part: ModelPart,
  depth: number,
): THREE.BufferGeometry {
  const [sx, sy] = part.size;
  const cutouts = part.cutouts ?? [];

  if (!part.hollow) {
    const shape = outline();
    for (const cutout of cutouts) shape.holes.push(cutoutPath(cutout));
    return extrudeCentered(shape, depth, edgeBevel(part, Math.min(sx, sy) / 2, depth));
  }

  const wall = part.hollow.wall;
  const floorSide = part.hollow.floor ?? "none";

  const ring = outline();
  const innerW = sx - 2 * wall;
  const innerH = sy - 2 * wall;
  const inner =
    part.shape === "cylinder"
      ? circlePath(innerW / 2)
      : roundedRectPath(innerW, innerH, Math.max(0.3, radius - wall));
  ring.holes.push(inner);

  if (floorSide === "none") {
    return extrudeCentered(ring, depth, Math.min(0.35, wall / 3.5, depth / 4));
  }
  return shellGeometry(part, radius, depth, wall, floorSide === "back" ? -1 : 1);
}

/** Edge rounding that suits the part: circuit boards stay square, moulded parts are softer. */
function edgeBevel(part: ModelPart, half: number, depth: number): number {
  if (part.kind === "pcb" || depth < 0.5) return 0;
  const most = SHELL_KINDS.has(part.kind) || part.kind === "stand" ? 0.9 : part.kind === "button" ? 0.6 : 0.35;
  return Math.min(most, depth / 4, half / 4);
}

/**
 * An open-backed case half: a wall lofted from the rim round a soft outer
 * edge into the floor, so it reads as one moulded piece instead of a ring
 * glued to a plate. `side` is the z direction the floor faces.
 */
function shellGeometry(
  part: ModelPart,
  radius: number,
  depth: number,
  wall: number,
  side: 1 | -1,
): THREE.BufferGeometry {
  const [sx, sy] = part.size;
  const cutouts = part.cutouts ?? [];
  const floorT = Math.min(wall, depth / 2);
  // Keep the rounded edge clear of any opening near the border.
  let margin = Infinity;
  for (const cutout of cutouts) {
    const [ox, oy] = cutout.offset ?? [0, 0];
    margin = Math.min(margin, sx / 2 - Math.abs(ox) - cutout.size[0] / 2, sy / 2 - Math.abs(oy) - cutout.size[1] / 2);
  }
  const fillet = Math.max(0.1, Math.min(wall * 0.95, 1.6, depth * 0.45, margin - 0.25));
  const lip = Math.min(0.25, wall / 5);

  // Rings run from the inner floor corner, up the inside, over the rim and
  // down the outside. t is the height above the outer floor face.
  const profile: Array<[inset: number, t: number]> = [
    [wall, floorT],
    [wall, depth - lip],
    [wall - lip, depth],
    [lip, depth],
    [0, depth - lip],
    [0, fillet],
  ];
  const steps = 6;
  for (let i = 1; i <= steps; i += 1) {
    const a = (i / steps) * (Math.PI / 2);
    profile.push([fillet * (1 - Math.cos(a)), fillet * (1 - Math.sin(a))]);
  }

  const zOf = (t: number) => side * (depth / 2 - t);
  const rings = profile.map(([inset]) => outlinePoints(part, radius, inset));
  const position: number[] = [];
  const uv: number[] = [];
  const vertex = (p: THREE.Vector2, t: number, u: number, v: number) => {
    position.push(p.x, p.y, zOf(t));
    uv.push(u, v);
  };
  let v = 0;
  for (let k = 0; k + 1 < rings.length; k += 1) {
    const a = rings[k]!;
    const b = rings[k + 1]!;
    const ta = profile[k]![1];
    const tb = profile[k + 1]![1];
    const vb = v + Math.hypot(profile[k + 1]![0] - profile[k]![0], tb - ta);
    let u = 0;
    for (let i = 0; i < a.length; i += 1) {
      const j = (i + 1) % a.length;
      const ub = u + rings[4]![i]!.distanceTo(rings[4]![j]!);
      const quad: Array<[THREE.Vector2, number, number, number]> = [
        [a[i]!, ta, u, v],
        [b[i]!, tb, u, vb],
        [b[j]!, tb, ub, vb],
        [a[i]!, ta, u, v],
        [b[j]!, tb, ub, vb],
        [a[j]!, ta, ub, v],
      ];
      if (side > 0) quad.reverse();
      for (const corner of quad) vertex(...corner);
      u = ub;
    }
    v = vb;
  }

  const holes = cutouts.map(cutoutPath);
  // Floor faces: the outer one inside the rounded edge, the inner one inside the wall.
  const face = (inset: number, t: number, outward: boolean) => {
    const shape = new THREE.Shape(outlinePoints(part, radius, inset));
    shape.holes.push(...holes);
    const flat = new THREE.ShapeGeometry(shape, 32).toNonIndexed();
    const p = flat.getAttribute("position");
    const facesUp = outward === side > 0;
    for (let i = 0; i < p.count; i += 3) {
      for (const o of facesUp ? [0, 1, 2] : [0, 2, 1]) {
        const point = new THREE.Vector2(p.getX(i + o), p.getY(i + o));
        vertex(point, t, point.x, point.y);
      }
    }
    flat.dispose();
  };
  face(fillet, 0, true);
  face(wall, floorT, false);

  // Sides of the openings through the floor.
  for (const hole of holes) {
    const points = hole.getPoints(32);
    for (let i = 0; i + 1 < points.length; i += 1) {
      const p = points[i]!;
      const q = points[i + 1]!;
      const quad: Array<[THREE.Vector2, number]> = [[p, 0], [q, 0], [q, floorT], [p, 0], [q, floorT], [p, floorT]];
      if (side > 0 === THREE.ShapeUtils.isClockWise(points)) quad.reverse();
      for (const [point, t] of quad) vertex(point, t, point.x + point.y, t);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return smoothEdges(geometry);
}

/**
 * Smooths curves and bevels but keeps the flat front and back faces flat.
 * Averaged normals along their edges would shade a whole panel like a pillow.
 */
function smoothEdges(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = toCreasedNormals(source, SMOOTH_ANGLE);
  if (geometry !== source) source.dispose();
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  for (let i = 0; i < position.count; i += 3) {
    const z = position.getZ(i);
    if (Math.abs(position.getZ(i + 1) - z) > 1e-5 || Math.abs(position.getZ(i + 2) - z) > 1e-5) continue;
    const up = normal.getZ(i) + normal.getZ(i + 1) + normal.getZ(i + 2) >= 0 ? 1 : -1;
    for (let v = 0; v < 3; v += 1) normal.setXYZ(i + v, 0, 0, up);
  }
  return geometry;
}

function extrudeCentered(shape: THREE.Shape, depth: number, bevel: number): THREE.BufferGeometry {
  const usable = Math.max(0.05, depth - 2 * bevel);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: usable,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    curveSegments: 48,
  });
  geometry.translate(0, 0, -usable / 2);
  // ExtrudeGeometry shades every facet flat; smooth the curves and bevels so
  // round cases catch one clean highlight.
  return smoothEdges(geometry);
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  traceRoundedRect(shape, w, h, r, 0, 0);
  return shape;
}

function roundedRectPath(w: number, h: number, r: number, cx = 0, cy = 0): THREE.Path {
  const path = new THREE.Path();
  traceRoundedRect(path, w, h, r, cx, cy);
  return path;
}

function traceRoundedRect(path: THREE.Path, w: number, h: number, radius: number, cx: number, cy: number): void {
  const r = Math.max(0, Math.min(radius, w / 2 - 0.01, h / 2 - 0.01));
  const x = cx - w / 2;
  const y = cy - h / 2;
  if (r < 0.05) {
    path.moveTo(x, y);
    path.lineTo(x + w, y);
    path.lineTo(x + w, y + h);
    path.lineTo(x, y + h);
    path.lineTo(x, y);
    return;
  }
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + h - r);
  path.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  path.lineTo(x + r, y + h);
  path.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + r);
  path.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
}

function circleShape(r: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, 0, Math.PI * 2, false);
  return shape;
}

function circlePath(r: number, cx = 0, cy = 0): THREE.Path {
  const path = new THREE.Path();
  path.absarc(cx, cy, r, 0, Math.PI * 2, true);
  return path;
}

function cutoutPath(cutout: Cutout): THREE.Path {
  const [ox, oy] = cutout.offset ?? [0, 0];
  if (cutout.shape === "circle") return circlePath(cutout.size[0] / 2, ox, oy);
  return roundedRectPath(cutout.size[0], cutout.size[1], cutout.radius ?? 0, ox, oy);
}

// ---------------------------------------------------------------------------
// Materials and small details

interface MaterialContext {
  glass: NonNullable<BuildOptions["glass"]>;
  /** The geometry has UVs, so anisotropy has a tangent frame to follow. */
  hasUv: boolean;
}

function materialFor(
  part: ModelPart,
  finish: PartFinish,
  textures: TextureCache,
  ctx: MaterialContext = { glass: "transparent", hasUv: false },
): THREE.MeshStandardMaterial {
  const color = new THREE.Color(part.color);
  const shell = SHELL_KINDS.has(part.kind);
  switch (finish) {
    case "plastic":
      // Glossy moulded plastic: the only finish with a clearcoat.
      return new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.42,
        metalness: 0,
        clearcoat: 0.5,
        clearcoatRoughness: 0.22,
      });
    case "matte-plastic":
      // Satin / 3D-printed plastic: broad soft highlight, no coat.
      return new THREE.MeshStandardMaterial({ color, roughness: 0.74, metalness: 0 });
    case "metal":
      // Case shells read as brushed aluminium (anisotropic streaks follow the
      // UVs: around the rim, across the faces); small metal parts stay plain.
      return new THREE.MeshPhysicalMaterial({
        color,
        metalness: 1,
        roughness: shell ? 0.26 : 0.3,
        anisotropy: shell && ctx.hasUv ? 0.5 : 0,
        specularIntensity: 1,
      });
    case "anodized":
      // Anodized aluminium: bead-blasted satin metal under a thin oxide layer.
      return new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0.92,
        roughness: 0.42,
        anisotropy: ctx.hasUv ? 0.28 : 0,
        clearcoat: 0.18,
        clearcoatRoughness: 0.4,
      });
    case "glass":
      if (ctx.glass === "transmission") {
        // Thin-walled transmissive glass: fully see-through, and Fresnel
        // reflections of the studio softboxes stay at full strength. The base
        // colour tints what is seen through it, so keep it near white.
        return new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#ffffff").lerp(color, 0.12),
          metalness: 0,
          roughness: 0.03,
          ior: 1.5,
          specularIntensity: 1,
          transmission: 1,
          thickness: 0,
        });
      }
      return new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0,
        roughness: 0.03,
        ior: 1.5,
        specularIntensity: 1,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        // Alpha blending also scales reflections, so lift them to compensate.
        envMapIntensity: 2.4,
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      });
    case "pcb": {
      const map = textures.pcb(part.color);
      return new THREE.MeshStandardMaterial({ color: map ? "#ffffff" : color, map, roughness: 0.44, metalness: 0.06 });
    }
    case "chip":
      // Moulded epoxy is satin; bare lids and cans are brushed metal.
      return color.getHSL({ h: 0, s: 0, l: 0 }).l > 0.45
        ? new THREE.MeshStandardMaterial({ color, roughness: 0.34, metalness: 0.9 })
        : new THREE.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.05 });
    case "screen":
      return new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.1 });
    case "epaper":
      return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 });
    case "rubber":
      return new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0 });
    case "led":
      return new THREE.MeshStandardMaterial({
        color,
        roughness: 0.35,
        metalness: 0,
        emissive: new THREE.Color(part.glow ?? part.color),
        emissiveIntensity: 1.4,
      });
  }
}

const OPENING_PORT = /usb|hdmi|ethernet|jack|sd|grove|power/;

/** Dark socket openings on the outward face of connector parts. */
function portOpenings(part: ModelPart, outer: BoardModel["outer"]): THREE.Mesh[] {
  if (part.kind !== "port" || !OPENING_PORT.test(part.id)) return [];
  const half = [outer.w / 2, outer.h / 2, outer.t / 2];
  const gaps = [0, 1, 2].map((a) => half[a]! - (Math.abs(part.position[a]!) + part.size[a]! / 2));
  const best = Math.min(...gaps);
  // The opening is on the face nearest the outer box. When several faces are
  // (nearly) flush, as for a USB-C port at the edge of a flat dev board whose
  // top also touches the outer box, pick the smallest face: a connector opens
  // on its small end, not on its broad top.
  const faceArea = (a: number) => (part.size[0]! * part.size[1]! * part.size[2]!) / part.size[a]!;
  let axis = gaps.indexOf(best);
  for (let a = 0; a < 3; a += 1) {
    if (gaps[a]! - best <= 0.25 && faceArea(a) < faceArea(axis)) axis = a;
  }
  if (part.opens) axis = "xyz".indexOf(part.opens);
  const sign = part.position[axis]! >= 0 ? 1 : -1;
  const [sx, sy, sz] = part.size;
  // Face size in the plane facing out, as (width, height) of the shape.
  const face: [number, number] = axis === 0 ? [sz, sy] : axis === 1 ? [sx, sz] : [sx, sy];
  const usbC = /usb/.test(part.id) && part.shape === "roundedBox";
  const stacked = /\(2\)/.test(part.name);
  const count = stacked ? 2 : 1;
  const w = face[0] * (usbC ? 0.8 : 0.8);
  const h = face[1] * (usbC ? 0.56 : stacked ? 0.36 : 0.66);
  const meshes: THREE.Mesh[] = [];
  // Places a flat shape on the outward face, `lift` mm proud of it.
  const place = (shape: THREE.Shape, lift: number) => {
    const geometry = new THREE.ShapeGeometry(shape, 12);
    if (axis === 0) geometry.rotateY((sign * Math.PI) / 2);
    else if (axis === 1) geometry.rotateX((-sign * Math.PI) / 2);
    else if (sign < 0) geometry.rotateY(Math.PI);
    const offset = [0, 0, 0];
    offset[axis] = sign * (part.size[axis]! / 2 + lift);
    geometry.translate(offset[0]!, offset[1]!, offset[2]!);
    return geometry;
  };
  // Tongue inside the socket: blue on USB 3, white on USB 2, dark elsewhere.
  const tongue = part.id === "usb3" ? "#2458b8" : part.id === "usb2" ? "#dfe0da" : usbC ? "#4a4e4d" : null;
  for (let i = 0; i < count; i += 1) {
    const along = count === 1 ? 0 : (i === 0 ? -1 : 1) * face[1] * 0.24;
    const opening = new THREE.Shape();
    traceRoundedRect(opening, w, h, Math.min(w, h) * (usbC ? 0.48 : 0.1), 0, along);
    const mesh = new THREE.Mesh(
      place(opening, 0.04),
      new THREE.MeshStandardMaterial({
        color: "#0b0d0d",
        roughness: 0.9,
        metalness: 0,
        envMapIntensity: 0.35,
        side: THREE.DoubleSide,
      }),
    );
    mesh.name = `${part.id}-opening-${i}`;
    meshes.push(mesh);
    if (tongue) {
      const shape = new THREE.Shape();
      const tw = w * (usbC ? 0.7 : 0.84);
      const th = h * (usbC ? 0.24 : 0.3);
      traceRoundedRect(shape, tw, th, usbC ? th * 0.3 : 0.1, 0, along + (usbC ? 0 : h * 0.12));
      const inner = new THREE.Mesh(
        place(shape, 0.07),
        new THREE.MeshStandardMaterial({ color: tongue, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }),
      );
      inner.name = `${part.id}-tongue-${i}`;
      meshes.push(inner);
    }
  }
  return meshes;
}

/** Gold pins (or pads) on Raspberry Pi GPIO headers, 2.54 mm pitch, pointing up. */
function headerPins(part: ModelPart): THREE.Mesh[] {
  const match = /(\d+)-pin/.exec(part.name);
  if (part.kind !== "port" || !match || !/gpio/.test(part.id)) return [];
  const pins = Number(match[1]);
  const rows = 2;
  const cols = Math.ceil(pins / rows);
  const pitch = 2.54;
  const sz = part.size[2];
  const pad = /pads/.test(part.id);
  const geometry = pad
    ? new THREE.CylinderGeometry(0.55, 0.55, 0.06, 12).rotateX(Math.PI / 2)
    : new THREE.BoxGeometry(0.64, 0.64, 1.6);
  const material = new THREE.MeshStandardMaterial({ color: "#d4b25c", roughness: 0.3, metalness: 0.9 });
  const mesh = new THREE.InstancedMesh(geometry, material, cols * rows);
  const matrix = new THREE.Matrix4();
  let i = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const u = (c - (cols - 1) / 2) * pitch;
      const v = (r - (rows - 1) / 2) * pitch;
      matrix.makeTranslation(u, v, sz / 2 + (pad ? 0.03 : 0.5));
      mesh.setMatrixAt(i, matrix);
      i += 1;
    }
  }
  mesh.name = `${part.id}-pins`;
  mesh.instanceMatrix.needsUpdate = true;
  return [mesh];
}

function detailMeshes(part: ModelPart, textures: TextureCache, model: BoardModel): THREE.Mesh[] {
  const [sx, sy, sz] = part.size;
  const meshes: THREE.Mesh[] = [
    ...portOpenings(part, model.outer),
    ...headerPins(part),
    ...boardDetails(part, model, (text, ink) => textures.marking(text, ink)),
  ];
  const marking = markingMesh(part, model, (text, ink, dot) => textures.marking(text, ink, dot));
  if (marking) meshes.push(marking);

  if (part.kind === "screen" && part.display) {
    const texture = textures.screen(part.display, sx, sy, part.shape === "cylinder", part.displayResolution);
    if (texture) {
      const isPaper = part.display.startsWith("epaper");
      const face =
        part.shape === "cylinder"
          ? new THREE.CircleGeometry(sx / 2 - 0.15, 96)
          : new THREE.PlaneGeometry(sx - 0.3, sy - 0.3);
      const material = new THREE.MeshStandardMaterial({
        color: isPaper ? "#ffffff" : "#0a0f10",
        map: texture,
        roughness: isPaper ? 0.92 : 0.2,
        metalness: 0,
        emissive: new THREE.Color(isPaper ? "#000000" : "#ffffff"),
        emissiveMap: isPaper ? null : texture,
        emissiveIntensity: isPaper ? 0 : 1,
      });
      if (!isPaper) material.toneMapped = false;
      const mesh = new THREE.Mesh(face, material);
      mesh.position.z = sz / 2 + 0.02;
      mesh.name = `${part.id}-face`;
      meshes.push(mesh);
    }
  }

  if (part.keypad) {
    const [width, height, depth] = part.keypad.keySize;
    const centers = keyCenters(part.keypad);
    const keys = new THREE.InstancedMesh(
      new RoundedBoxGeometry(width, height, depth, 2, 0.42),
      new THREE.MeshStandardMaterial({ color: "#161719", roughness: 0.72 }),
      centers.length,
    );
    keys.name = `${part.id}-keycaps`;
    centers.forEach(([x, y], i) => {
      keys.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, (sz + depth) / 2));
    });
    keys.instanceMatrix.needsUpdate = true;
    meshes.push(keys);
  }

  for (const [i, window] of (part.windows ?? []).entries()) {
    const shape = new THREE.Shape();
    traceRoundedRect(shape, window.size[0], window.size[1], Math.min(...window.size) / 2, ...window.offset);
    const mesh = new THREE.Mesh(
      new THREE.ShapeGeometry(shape, 24),
      new THREE.MeshPhysicalMaterial({ color: window.color, roughness: 0.18, metalness: 0, clearcoat: 1 }),
    );
    mesh.position.z = sz / 2 + 0.03;
    mesh.name = `${part.id}-window-${i}`;
    meshes.push(mesh);
  }

  if (part.kind === "glass" && part.shape === "cylinder") {
    // Round panels are smaller than their cover glass: the border is printed
    // black on the back of the glass.
    const screen = model.parts.find((other) => other.kind === "screen" && other.shape === "cylinder");
    if (screen && sx - screen.size[0] > 8) {
      const border = new THREE.Mesh(
        new THREE.RingGeometry(screen.size[0] / 2 - 0.2, sx / 2 - 0.05, 96),
        new THREE.MeshStandardMaterial({ color: "#0b0f10", roughness: 0.3, metalness: 0 }),
      );
      border.position.z = -sz / 2 - 0.02;
      border.name = `${part.id}-border`;
      meshes.push(border);
    }
  }

  if (part.knurl) {
    // The hub that carries a knurled wheel, in the colour of the case.
    const shell = model.parts.find((other) => other.kind === "shell-back");
    const hub = new THREE.Mesh(
      extrudeCentered(circleShape(sx * 0.37), sz * 1.7, 0.5),
      new THREE.MeshPhysicalMaterial({
        color: shell?.color ?? "#ecebe6",
        roughness: 0.42,
        clearcoat: 0.5,
        clearcoatRoughness: 0.22,
      }),
    );
    hub.position.z = sz * 0.85;
    hub.name = `${part.id}-hub`;
    meshes.push(hub);
  }

  if (part.kind === "camera") {
    const lensR = Math.min(sx, sy) * 0.32;
    const face = part.facing === "back" ? -1 : 1;
    const lens = new THREE.Mesh(
      new THREE.CylinderGeometry(lensR, lensR, 0.6, 40).rotateX(Math.PI / 2),
      new THREE.MeshPhysicalMaterial({ color: "#070b0d", roughness: 0.04, metalness: 0, clearcoat: 1 }),
    );
    lens.position.z = face * (sz / 2 + 0.3);
    lens.name = `${part.id}-lens`;
    // The inner elements: a coated ring around a dark pupil.
    for (const [i, [r, color]] of ([[0.62, "#1d3b41"], [0.5, "#0a1114"], [0.24, "#2b5a5f"], [0.16, "#05080a"]] as const).entries()) {
      const element = new THREE.Mesh(
        new THREE.CircleGeometry(lensR * r, 40),
        new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, metalness: 0, clearcoat: 1 }),
      );
      element.position.z = face * (sz / 2 + 0.62 + i * 0.02);
      if (face === -1) element.rotateY(Math.PI);
      element.name = `${part.id}-element-${i}`;
      meshes.push(element);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(lensR + 0.45, 0.35, 12, 40),
      new THREE.MeshStandardMaterial({ color: "#3a4142", roughness: 0.32, metalness: 0.8 }),
    );
    ring.position.z = face * (sz / 2 + 0.2);
    ring.name = `${part.id}-ring`;
    meshes.push(lens, ring);
  }

  if (part.kind === "speaker" && part.shape === "cylinder" && (part.axis ?? "z") === "z" && sx >= 8) {
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(sx * 0.18, sx * 0.4, 0.6, 40).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: "#2b2f2e", roughness: 0.62, metalness: 0 }),
    );
    cone.position.z = sz / 2 + 0.3;
    cone.name = `${part.id}-cone`;
    // Rubber surround and domed dust cap, the two things that read as "speaker".
    const surround = new THREE.Mesh(
      new THREE.TorusGeometry(sx * 0.41, sx * 0.035, 12, 64),
      new THREE.MeshStandardMaterial({ color: "#1b1e1d", roughness: 0.7, metalness: 0 }),
    );
    surround.position.z = sz / 2;
    surround.name = `${part.id}-surround`;
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(sx * 0.16, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.45),
      new THREE.MeshStandardMaterial({ color: "#3c4140", roughness: 0.4, metalness: 0.1 }),
    );
    cap.position.z = sz / 2 + 0.55;
    cap.name = `${part.id}-cap`;
    meshes.push(cone, surround, cap);
  }

  return meshes;
}

// ---------------------------------------------------------------------------
// Canvas textures

class TextureCache {
  private readonly cache = new Map<string, THREE.Texture | null>();

  constructor(private readonly options: BuildOptions) {}

  pcb(color: string): THREE.Texture | null {
    const key = `pcb:${color}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    const canvas = this.options.createCanvas?.(PCB_TILE_PX, PCB_TILE_PX) ?? null;
    const texture = canvas ? drawPcb(canvas, color) : null;
    this.cache.set(key, texture);
    return texture;
  }

  marking(text: string, ink: string, dot = false): THREE.Texture | null {
    const aspect = markingAspect(text);
    const canvas = this.options.createCanvas?.(Math.round(128 * aspect), 128) ?? null;
    return canvas ? drawMarking(canvas, text, ink, dot) : null;
  }

  screen(
    content: ScreenContent,
    w: number,
    h: number,
    round: boolean,
    native?: [number, number],
  ): THREE.Texture | null {
    const [cw, ch] = screenTextureSize(w, h, native);
    const canvas = this.options.createCanvas?.(cw, ch) ?? null;
    if (!canvas) return null;
    return drawScreen(canvas, content, round);
  }
}

/**
 * Canvas size for a screen texture: the panel's native pixels times
 * SCREEN_SUPERSAMPLE when known (scaled down to fit MAX_SCREEN_TEXTURE),
 * otherwise DEFAULT_SCREEN_TEXTURE on the long edge in the panel's physical
 * aspect.
 */
export function screenTextureSize(w: number, h: number, native?: [number, number]): [number, number] {
  if (native && native[0] > 0 && native[1] > 0) {
    const fit = Math.min(SCREEN_SUPERSAMPLE, MAX_SCREEN_TEXTURE / Math.max(native[0], native[1]));
    return [Math.max(64, Math.round(native[0] * fit)), Math.max(64, Math.round(native[1] * fit))];
  }
  const scale = DEFAULT_SCREEN_TEXTURE / Math.max(w, h);
  return [Math.max(64, Math.round(w * scale)), Math.max(64, Math.round(h * scale))];
}
