import * as THREE from "three";

// Vendor board CAD exported as STL has no colours: board, chips, sockets and
// solder all share one mesh. This splits the mesh into its connected solids
// and tints each one by its shape, so the board reads as a populated PCB.
// Geometry is untouched.

/** Skip meshes this large; the split is a CPU pass over every vertex. */
const MAX_VERTICES = 600_000;

/** Adds a "color" attribute to `geometry`. Returns false when it could not. */
export function colorBoardCad(geometry: THREE.BufferGeometry, boardColor: string): boolean {
  const position = geometry.getAttribute("position");
  if (!position || geometry.index || position.count > MAX_VERTICES || position.count < 3) return false;
  const count = position.count;

  // Weld corners by position to find which triangles touch.
  const ids = new Uint32Array(count);
  const seen = new Map<number, number>();
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const cells = 2 ** 17;
  const step = Math.max(max.x - min.x, max.y - min.y, max.z - min.z, 1e-6) / (cells - 2);
  let next = 0;
  for (let i = 0; i < count; i += 1) {
    const x = Math.round((position.getX(i) - min.x) / step);
    const y = Math.round((position.getY(i) - min.y) / step);
    const z = Math.round((position.getZ(i) - min.z) / step);
    const key = (x * cells + y) * cells + z;
    let id = seen.get(key);
    if (id === undefined) {
      id = next;
      next += 1;
      seen.set(key, id);
    }
    ids[i] = id;
  }

  const parent = new Uint32Array(next);
  for (let i = 0; i < next; i += 1) parent[i] = i;
  const find = (start: number) => {
    let i = start;
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  for (let i = 0; i + 2 < count; i += 3) {
    const a = find(ids[i]!);
    parent[find(ids[i + 1]!)] = a;
    parent[find(ids[i + 2]!)] = a;
  }

  const boxes = new Map<number, THREE.Box3>();
  const point = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    const root = find(ids[i]!);
    let box = boxes.get(root);
    if (!box) boxes.set(root, (box = new THREE.Box3()));
    box.expandByPoint(point.set(position.getX(i), position.getY(i), position.getZ(i)));
  }

  const board = new THREE.Color(boardColor);
  const metal = new THREE.Color("#b9beba");
  const epoxy = new THREE.Color("#202423");
  const ceramic = new THREE.Color("#a98a63");
  const resistor = new THREE.Color("#2b2f2e");
  const gold = new THREE.Color("#c8a65a");
  const full = max.x - min.x;
  const tints = new Map<number, THREE.Color>();
  const size = new THREE.Vector3();
  let n = 0;
  for (const [root, box] of boxes) {
    box.getSize(size);
    const across = Math.max(size.x, size.y);
    const least = Math.min(size.x, size.y);
    n += 1;
    let tint = epoxy;
    if (across > full * 0.6) tint = board;
    else if (across < 0.35) tint = gold;
    else if (across < 2.3 && size.z < 1.3) tint = n % 3 === 0 ? resistor : ceramic;
    else if (least < 0.7) tint = metal;
    else if (size.z > 2.4) tint = metal;
    tints.set(root, tint);
  }

  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) tints.get(find(ids[i]!))!.toArray(colors, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return true;
}
