/** Offline geometry for the gallery. The source studies are in millimetres. */
import { createRequire } from "node:module";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Cutout, ModelPart, Vec3 } from "../../site/lib/models/types";

const require = createRequire(import.meta.url);
const { geometryForPart, finishFor }: typeof import("../../site/lib/models/build") =
  require("../../site/lib/models/build.ts");
const { outlinePoints }: typeof import("../../site/lib/models/outline") =
  require("../../site/lib/models/outline.ts");

export const tau = Math.PI * 2;
export type XY = [number, number];

function perimeter([w, h]: XY, radius: number, [x, y]: XY = [0, 0]) {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  const steps = !r ? 0 : r < 1 ? 4 : r < 4 ? 6 : 9;
  const points: T.Vector2[] = [];
  for (let quarter = 0; quarter < 4; quarter++) {
    const dx = (quarter === 1 || quarter === 2 ? -1 : 1) * (w / 2 - r);
    const dy = (quarter < 2 ? 1 : -1) * (h / 2 - r);
    for (let i = 0; i <= steps; i++) {
      const angle = (quarter + i / (steps || 1)) * Math.PI / 2;
      const next = new T.Vector2(x + dx + r * Math.cos(angle), y + dy + r * Math.sin(angle));
      if (!points.length || next.distanceToSquared(points.at(-1)!) > 1e-10) points.push(next);
    }
  }
  if (points[0]!.distanceToSquared(points.at(-1)!) < 1e-10) points.pop();
  return points;
}

function ellipse([w, h]: XY, [x, y]: XY = [0, 0], n = w < 3 ? 16 : w < 10 ? 24 : 48) {
  return Array.from({ length: n }, (_, i) => new T.Vector2(
    x + w * .5 * Math.cos(tau * i / n), y + h * .5 * Math.sin(tau * i / n),
  ));
}

function hole(cut: Cutout) {
  const points = cut.shape === "circle"
    ? ellipse(cut.size, cut.offset)
    : perimeter(cut.size, cut.radius ?? 0, cut.offset);
  return new T.Path(points.reverse());
}

// An extruded plate with a light-catching rim. Sample every arc once, avoiding
// the 48 subdivisions per quadrant used for the large standalone viewer.
function extrusion(points: T.Vector2[], thickness: number, bevel: number, holes: T.Path[]) {
  const shape = new T.Shape(points);
  shape.holes.push(...holes);
  const depth = thickness - 2 * bevel;
  const body = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel,
    bevelOffset: -bevel, bevelSegments: 2,
  });
  body.translate(0, 0, -depth / 2);
  return toCreasedNormals(body, .77);
}

export function solid(part: ModelPart): T.BufferGeometry {
  const [w, h, t] = part.size;
  const round = part.shape === "cylinder";
  if (part.shape === "tube" && part.path && part.path.length > 1) {
    const curve = new T.CatmullRomCurve3(part.path.map(p => new T.Vector3(...p)));
    return new T.TubeGeometry(curve, Math.min(96, Math.max(24, part.path.length * 7)), part.thickness ?? 1.8, 10);
  }
  // Share the precise floor/wall joins and non-Z axes with the annotated model.
  if ((part.hollow?.floor && part.hollow.floor !== "none") || (round && part.axis && part.axis !== "z"))
    return geometryForPart(part);
  if (part.shape === "box" && !part.cutouts?.length && !part.outline && !part.hollow)
    return new T.BoxGeometry(w, h, t);

  const r = part.radius ?? .6;
  const outline = part.outline || part.knurl ? outlinePoints(part, r, 0)
    : round ? ellipse([w, h]) : perimeter([w, h], r);
  const holes = (part.cutouts ?? []).map(hole);
  if (part.hollow) {
    const wall = part.hollow.wall;
    const size: XY = [w - 2 * wall, h - 2 * wall];
    const inside = part.outline ? outlinePoints(part, r, wall)
      : round ? ellipse(size) : perimeter(size, Math.max(.1, r - wall));
    holes.push(new T.Path(inside.reverse()));
  }
  const maxBevel = part.kind.startsWith("shell") ? .74 : part.kind === "button" ? .43 : .24;
  const bevel = part.kind === "pcb" || part.knurl || t < .28 || holes.length > 5 ? 0
    : Math.min(maxBevel, t * .21, Math.min(w, h) * .065,
      round ? maxBevel : r * .55, (part.hollow?.wall ?? 4) * .22);
  return extrusion(outline, t, bevel, holes);
}

/** Preserve hard edges and strip zero-area faces at tangent corners. */
export function prepare(input: T.BufferGeometry): T.BufferGeometry {
  input.deleteAttribute("uv");
  input.clearGroups();
  if (!input.hasAttribute("normal")) input.computeVertexNormals();
  const geometry = mergeVertices(input, 1e-5);
  const index = geometry.index!;
  const pos = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3();
  const valid: number[] = [];
  for (let k = 0; k < index.count; k += 3) {
    const ia = index.getX(k), ib = index.getX(k + 1), ic = index.getX(k + 2);
    a.fromBufferAttribute(pos, ia);
    b.fromBufferAttribute(pos, ib).sub(a);
    c.fromBufferAttribute(pos, ic).sub(a);
    if (b.cross(c).lengthSq() < 1e-13) continue;
    valid.push(ia, ib, ic);
    for (const v of [ia, ib, ic]) {
      if (n.fromBufferAttribute(normal, v).lengthSq() < 1e-10) {
        n.copy(b).normalize();
        normal.setXYZ(v, n.x, n.y, n.z);
      }
    }
  }
  if (!valid.length) throw new Error("Empty study geometry");
  geometry.setIndex(valid);
  geometry.normalizeNormals();
  // Also discard vertices that only appeared in the removed faces.
  return valid.length === index.count ? geometry : mergeVertices(geometry, 1e-5);
}

export function surface(part: ModelPart) {
  const finish = finishFor(part);
  const paint: T.MeshStandardMaterialParameters = { color: part.color, roughness: .47, metalness: .04 };
  switch (finish) {
    case "glass":
      Object.assign(paint, { roughness: .14, metalness: .11 });
      if (!part.cutouts?.length) Object.assign(paint, { transparent: true, opacity: .25, depthWrite: false });
      break;
    case "epaper": paint.roughness = .83; break;
    case "screen": Object.assign(paint, { roughness: .19, metalness: .16 }); break;
    case "led": Object.assign(paint, { emissive: part.glow ?? part.color, emissiveIntensity: .7, roughness: .26 }); break;
    case "metal": Object.assign(paint, { roughness: .31, metalness: .78 }); break;
    case "anodized": Object.assign(paint, { roughness: .42, metalness: .66 }); break;
    case "rubber": paint.roughness = .82; break;
    case "matte-plastic": paint.roughness = .66; break;
    case "pcb": Object.assign(paint, { roughness: .4, metalness: .13 }); break;
    case "plastic": paint.roughness = .35; break;
    case "chip": paint.roughness = .56; break;
  }
  const material = new T.MeshStandardMaterial(paint);
  material.name = finish + " " + part.color;
  return material;
}

// A single draw call per illustrated feature, even for many glyphs or pads.
// Details use linear vertex colours. No downloaded font or image is embedded.
export class Drawing {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private indices: number[] = [];
  private colors = new Map<string, T.Color>();

  polygon(color: string, points: T.Vector2[], z: number) {
    const start = this.xyz.length / 3;
    if (!this.colors.has(color)) this.colors.set(color, new T.Color(color));
    const ink = this.colors.get(color)!;
    for (const p of points) {
      this.xyz.push(p.x, p.y, z);
      this.rgb.push(ink.r, ink.g, ink.b);
    }
    // All drawing primitives are convex and counter-clockwise.
    for (let i = 1; i + 1 < points.length; i++) this.indices.push(start, start + i, start + i + 1);
  }

  rect(color: string, x: number, y: number, w: number, h: number, z = 0, radius = 0) {
    this.polygon(color, perimeter([w, h], radius, [x, y]), z);
  }

  dot(color: string, x: number, y: number, r: number, z = 0) {
    this.polygon(color, ellipse([r * 2, r * 2], [x, y]), z);
  }

  line(color: string, from: XY, to: XY, width: number, z = 0) {
    const [x, y] = from;
    const [u, v] = to;
    const length = Math.hypot(u - x, v - y);
    if (!length) return;
    const dx = (y - v) * width / (2 * length), dy = (u - x) * width / (2 * length);
    this.polygon(color, [
      new T.Vector2(x - dx, y - dy), new T.Vector2(u - dx, v - dy),
      new T.Vector2(u + dx, v + dy), new T.Vector2(x + dx, y + dy),
    ], z);
  }

  text(text: string, color: string, x: number, y: number, width: number, height: number, z = 0) {
    const pitch = Math.min(width / (text.length * 4 - 1), height / 5);
    const left = x - pitch * (text.length * 4 - 2) / 2;
    [...text].forEach((letter, i) => {
      const data = glyphs[letter];
      if (!data) return;
      for (let row = 0; row < 5; row++) {
        const bits = Number(data[row]);
        for (let col = 0; col < 3; col++) {
          if (!(bits & (4 >> col))) continue;
          let n = 1;
          while (col + n < 3 && (bits & (4 >> (col + n)))) n++;
          this.rect(color, left + (i * 4 + col + (n - 1) / 2) * pitch, y + (2 - row) * pitch, n * pitch, pitch, z);
          col += n - 1;
        }
      }
    });
  }

  geometry() {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    return geo;
  }
}

// Three columns per row, encoded as octal digits from top to bottom.
const glyphs: Record<string, string> = {
  "0":"75557","1":"26227","2":"71747","3":"71717","4":"55711",
  "5":"74717","6":"74757","7":"71111","8":"75757","9":"75717",
  A:"25755",B:"65656",C:"74447",D:"65556",E:"74647",F:"74644",G:"74557",
  H:"55755",I:"72227",J:"11152",K:"55655",L:"44447",M:"57755",N:"57775",
  O:"25552",P:"65644",Q:"25573",R:"65655",S:"34116",T:"72222",U:"55557",
  V:"55552",W:"55775",X:"55255",Y:"55222",Z:"71247","-":"00700","+":"02720",
};

export function keyShape([w, h, t]: Vec3) {
  return new RoundedBoxGeometry(w, h, t, 1, Math.min(.38, t * .36, h * .25, w * .25));
}
