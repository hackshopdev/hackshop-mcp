/**
 * How far one part has travelled at scrubber position t. The last assembly step
 * leaves first, so dragging back to zero plays the build in order.
 */
export function partProgress(t: number, step: number, steps: number): number {
  const window = 0.5;
  const start = steps > 1 ? ((steps - step) / (steps - 1)) * (1 - window) : 0;
  const x = Math.min(1, Math.max(0, (t - start) / window));
  return x >= 1 ? 1 : x * x * (3 - 2 * x);
}

/** Height to raise the whole assembly so its lowest part rests on the mat. */
export function groundLift(parts: Iterable<{ bottom: number; dy: number }>): number {
  let low = Infinity;
  for (const { bottom, dy } of parts) low = Math.min(low, bottom + dy);
  return Number.isFinite(low) ? -low : 0;
}
