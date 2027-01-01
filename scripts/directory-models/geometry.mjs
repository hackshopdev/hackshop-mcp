// Local design units, Y up and the face towards +Z. Scale once at the root.
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeVertices, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export const half = Math.PI / 2, tau = Math.PI * 2;
export const signs = [-1, 1];
const vector = a => new T.Vector3(...a);
const up = new T.Vector3(0, 1, 0);
const params = new Map();
const cache = (key, make) => {
  if (!params.has(key)) params.set(key, make());
  return params.get(key);
};

export function paint(name, color, roughness = .44, metalness = 0, more = {}) {
  const material = new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
  material.name = name;
  return material;
}
export const white = paint("Porcelain", 0xf5f3ef, .38);
export const bone = paint("Warm liner", 0xd8d9d5, .48);
export const dark = paint("Graphite", 0x202329, .53);
export const black = paint("Obsidian", 0x0d1016, .4);
export const ink = paint("Recess", 0x06090d, .85);
export const silver = paint("Satin nickel", 0xaeb3bb, .3, .85);
export const steel = paint("Polished steel", 0xc9d3df, .19, .92);
export const lens = paint("Smoked optic", 0x10182a, .13, .46);
export const glint = paint("Optical highlight", 0x739ab4, .16, .6);
export const gold = paint("Contact", 0xe4b052, .25, .8);

export function group(parent, name, at = [0,0,0], rotation = [0,0,0]) {
  const node = new T.Group();
  node.name = name;
  node.position.set(...at);
  node.rotation.set(...rotation);
  parent?.add(node);
  return node;
}
export function model(id) {
  const node = group(null, id);
  node.scale.setScalar(.001);
  node.userData = { creator: "Hackshop", deviceId: id, illustration: true, scaleVerified: false };
  return node;
}
function indexed(source) {
  source.deleteAttribute("uv");
  source.clearGroups();
  return mergeVertices(source, 1e-5);
}
function place(parent, name, mat, point, geometry) {
  const mesh = new T.Mesh(geometry, mat);
  mesh.name = name;
  mesh.position.set(...point);
  parent.add(mesh);
  return mesh;
}
export function box(parent, name, mat, at, [w,h,d], radius, steps = 2) {
  const g = cache(["box",w,h,d,radius,steps].join(), () => indexed(radius
    ? new RoundedBoxGeometry(w,h,d,steps,Math.min(radius, .49 * Math.min(w,h,d))) : new T.BoxGeometry(w,h,d)));
  return place(parent, name, mat, at, g);
}
export function oval(parent, name, mat, at, radii, n = 24) {
  const g = cache("oval" + n, () => indexed(new T.SphereGeometry(1,n,n/2)));
  const shape = place(parent, name, mat, at, g);
  shape.scale.set(...radii);
  return shape;
}
function orient(mesh, axis) {
  if (axis === "z") mesh.rotation.x = half;
  if (axis === "x") mesh.rotation.z = -half;
}
export function disk(parent, name, mat, at, radius, depth, axis = "z", n = 24) {
  const g = cache("disk" + n, () => indexed(new T.CylinderGeometry(1,1,1,n)));
  const mesh = place(parent, name, mat, at, g);
  mesh.scale.set(radius, depth, radius);
  orient(mesh, axis);
  return mesh;
}
export function hoop(parent, name, mat, at, radius, tube, axis = "z", n = 32) {
  const g = cache(["hoop",radius,tube,n].join(), () => indexed(new T.TorusGeometry(radius,tube,8,n)));
  const mesh = place(parent, name, mat, at, g);
  if (axis === "y") mesh.rotation.x = half;
  if (axis === "x") mesh.rotation.y = half;
  return mesh;
}
export function shaft(parent, name, mat, a, b, radius, sides = 12) {
  const start = vector(a), delta = vector(b).sub(start);
  const midpoint = start.addScaledVector(delta, .5);
  const mesh = disk(parent, name, mat, midpoint.toArray(), radius, delta.length(), "y", sides);
  mesh.quaternion.setFromUnitVectors(up, delta.normalize());
  return mesh;
}
export function cable(parent, name, mat, points, radius, steps = 24, sides = 7) {
  const curve = new T.CatmullRomCurve3(points.map(vector));
  const geometry = new T.TubeGeometry(curve, steps, radius, sides);
  geometry.deleteAttribute("uv");
  return place(parent, name, mat, [0,0,0], geometry);
}
export const signed = (x, power) => Math.sign(x) * Math.abs(x) ** power;

// Sweep an arbitrary stack of sections, e.g. a rounded shell with a descending lip.
// Rings run anticlockwise when viewed from the end of the sweep.
export function loft(parent, name, mat, at, rows, axis = "z", n = 48, closed = false) {
  const vertices = [], triangles = [];
  rows.forEach((row, layer) => {
    for (let i = 0; i < n; i++) {
      const t = i * tau / n;
      const [rx, ry, depth, power = 1, x = 0, y = 0] = typeof row === "function" ? row(t) : row;
      const a = x + rx * signed(Math.cos(t), power);
      const b = y + ry * signed(Math.sin(t), power);
      vertices.push(...(axis === "y" ? [a,depth,-b] : [a,b,depth]));
      if (layer) {
        const j = (layer - 1) * n + i, k = (layer - 1) * n + (i + 1) % n;
        triangles.push(j,k,j+n, k,k+n,j+n);
      }
    }
  });
  for (const end of closed ? [] : [0,rows.length - 1]) {
    const center = new T.Vector3();
    const idx = vertices.length / 3;
    for (let i = 0; i < n; i++) {
      const j = end * n + i, k = end * n + (i + 1) % n;
      center.add(new T.Vector3().fromArray(vertices, 3*j));
      if (end) triangles.push(idx,j,k);
      else triangles.push(idx,k,j);
    }
    vertices.push(...center.multiplyScalar(1 / n).toArray());
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices,3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return place(parent, name, mat, at, g);
}

export function plaque(parent, name, mat, at, outline, depth, bevel = .36, holes = []) {
  const shape = new T.Shape(outline.map(([x,y]) => new T.Vector2(x,y)));
  for (const inner of holes) shape.holes.push(new T.Path(inner.map(([x,y]) => new T.Vector2(x,y))));
  const pieces = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: Boolean(bevel), bevelSegments: 3, bevelSize: bevel, bevelThickness: bevel,
  });
  pieces.translate(0,0,-depth / 2);
  return place(parent, name, mat, at, indexed(toCreasedNormals(pieces, .84)));
}

export function loop(n, callback) {
  return Array.from({ length: n }, (_, i) => callback(i * tau / n));
}
