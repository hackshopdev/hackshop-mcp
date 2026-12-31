import { MathUtils, Vector3 } from "three";

/**
 * Compute at load time how far the camera must sit from the model center.
 * A corner closer to the camera occupies more screen space than one at the
 * center depth. Keep all eight within 92% of the viewport in the opening pose.
 */
export function frameFor(size: Vector3, direction: Vector3, fov: number, minimum: number) {
  const back = direction.clone().normalize();
  const right = new Vector3(0, 1, 0).cross(back).normalize();
  const up = back.clone().cross(right);
  const slope = Math.tan(MathUtils.degToRad(fov / 2)) * .92;
  const corners: { horizontal: number; vertical: number; depth: number }[] = [];
  for (const x of [-.5, .5]) for (const y of [-.5, .5]) for (const z of [-.5, .5]) {
    const corner = new Vector3(x, y, z).multiply(size);
    corners.push({
      horizontal: Math.abs(corner.dot(right)) / slope,
      vertical: Math.abs(corner.dot(up)) / slope,
      depth: corner.dot(back),
    });
  }
  return (aspect: number) => Math.max(minimum, ...corners.map(({ horizontal, vertical, depth }) =>
    depth + Math.max(horizontal / aspect, vertical)));
}

/** Change distance proportionally to the new fit without resetting an orbit or zoom. */
export function refitOffset(offset: Vector3, previous: number, next: number, radius: number) {
  return offset.setLength(MathUtils.clamp(offset.length() * next / previous, radius * 1.25, radius * 8));
}
