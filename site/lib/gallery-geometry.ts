import { Box3, Matrix3, Object3D, Raycaster, Vector2, Vector3, type Camera, type Mesh } from "three";

/**
 * A gallery GLB is an illustration. A mesh might just be ink on a button.
 * Preserve its authored pose and index instead of guessing what it represents.
 * Gallery exports have static, leaf meshes and may reuse the same geometry.
 */
export function galleryGeometry(model: Object3D, bounds: Box3) {
  const origin = bounds.getCenter(new Vector3());
  const size = bounds.getSize(new Vector3());
  const radius = size.length() / 2;
  const shapes: { mesh: Mesh; rest: Vector3; box: Box3; world: Vector3; local: Vector3 }[] = [];
  model.updateWorldMatrix(true, true);
  model.traverseVisible(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
    if (box.isEmpty()) return;
    const world = box.getCenter(new Vector3()).sub(origin);
    // Give thin layers room to separate without flinging tiny details off a board.
    for (const axis of ["x", "y", "z"] as const) {
      world[axis] *= 1.45 * radius / Math.max(size[axis], radius * .05, 1e-8);
    }
    const local = world.clone();
    if (mesh.parent) local.applyMatrix3(new Matrix3().setFromMatrix4(mesh.parent.matrixWorld).invert());
    shapes.push({ mesh, rest: mesh.position.clone(), box, world, local });
  });

  const moved = new Box3();
  const offset = new Vector3();
  function pose(percent: number, isolated: number) {
    const extent = new Box3();
    const fraction = Math.max(0, Math.min(1, percent / 100));
    shapes.forEach(({ mesh, rest, box, world, local }, index) => {
      mesh.visible = isolated < 0 || isolated === index;
      mesh.position.copy(rest).addScaledVector(local, fraction);
      if (mesh.visible) extent.union(moved.copy(box).translate(offset.copy(world).multiplyScalar(fraction)));
    });
    model.updateMatrixWorld(true);
    // The original viewer measures exact vertex bounds for the assembled view.
    return isolated < 0 && !fraction ? bounds : extent;
  }

  const meshes = shapes.map(shape => shape.mesh);
  const ray = new Raycaster();
  function pick(camera: Camera, x: number, y: number) {
    ray.setFromCamera(new Vector2(x, y), camera);
    const hit = ray.intersectObjects(meshes, false).find(({ object }) => object.visible);
    return hit ? meshes.indexOf(hit.object as Mesh) : -1;
  }
  return { meshes, pose, pick };
}

// Only the five authored illustrations have a reviewed visual vocabulary.
// Never use node names from the legacy library as component names.
const labeled = new Set(["reachy-mini-wireless", "xgo-duck", "brilliant-labs-halo", "omi-pendant", "seeed-respeaker-clip"]);
export function galleryDetailNames(model: Object3D, meshes: Mesh[], deviceId: string, locale: "en" | "ja") {
  if (!labeled.has(deviceId)) return null;
  const root = model.children.find(node => node.userData.deviceId === deviceId
    && node.userData.illustration === true && node.userData.labelVersion === 1);
  if (!root) return null;
  const names: string[] = [];
  for (const mesh of meshes) {
    const name = mesh.userData.illustrationDetail?.[locale];
    if (typeof name !== "string" || !name.trim() || name.length > 64) return null;
    names.push(name);
  }
  return names;
}
