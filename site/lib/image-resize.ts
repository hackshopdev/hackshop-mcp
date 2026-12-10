// Width handling for the /api/img proxy (client-safe: no sharp import here;
// the transcoding lives in lib/image-transform.ts, server-only).
//
// Vendor product shots arrive at whatever size the vendor published (one is a
// 2.9 MB 2539x1912 PNG) but tiles show them at ~300-450 CSS px. The proxy
// resizes to a small fixed set of widths so the CDN only ever caches a handful
// of variants per slug, and so the `w` param can't be used to mint unbounded
// cache keys.

/** Widths the proxy will produce. Requests snap up to the next one. */
export const IMG_WIDTHS = [160, 320, 480, 640, 800, 960, 1280] as const;

/** Width used when a caller passes no `w` (plain `<img src="/api/img?slug=">`). */
export const DEFAULT_IMG_WIDTH = 800;

/**
 * Parse the `w` query param. Missing or empty -> DEFAULT_IMG_WIDTH. Digits ->
 * snapped up to the nearest allowed width (capped at the largest). Anything
 * else -> null (the route answers 400).
 */
export function parseImageWidth(raw: string | null): number | null {
  if (raw === null || raw === "") return DEFAULT_IMG_WIDTH;
  if (!/^\d{1,5}$/.test(raw)) return null;
  const requested = Number(raw);
  if (requested <= 0) return null;
  for (const width of IMG_WIDTHS) {
    if (width >= requested) return width;
  }
  return IMG_WIDTHS[IMG_WIDTHS.length - 1];
}

/** srcset string for a slug across the given widths. */
export function imageSrcSet(slug: string, widths: readonly number[]): string {
  return widths.map((w) => `${imageSrc(slug, w)} ${w}w`).join(", ");
}

export function imageSrc(slug: string, width: number): string {
  return `/api/img?slug=${encodeURIComponent(slug)}&w=${width}`;
}
