// WebP transcoding for the /api/img proxy (server-only: import it from route
// handlers, never from client components). sharp ships with Next as an optional
// dependency (it is what Next's own image optimizer uses when self-hosted); if
// it is missing or fails, the proxy serves the original bytes.

/** Refuse to decode images bigger than this (decompression-bomb guard). */
const MAX_INPUT_PIXELS = 50_000_000;

const WEBP_QUALITY = 78;

/** Formats we pass through untouched: vector, and possibly-animated GIF. */
function shouldPassThrough(contentType: string): boolean {
  const type = contentType.toLowerCase();
  return type.includes("svg") || type.includes("gif");
}

export interface TransformedImage {
  body: Uint8Array;
  contentType: string;
}

type SharpFactory = typeof import("sharp").default;

let sharpPromise: Promise<SharpFactory | null> | null = null;

/** sharp ships with Next as an optional dependency; tolerate it missing. */
function loadSharp(): Promise<SharpFactory | null> {
  if (!sharpPromise) {
    sharpPromise = import("sharp")
      .then((mod) => mod.default ?? (mod as unknown as SharpFactory))
      .catch(() => null);
  }
  return sharpPromise;
}

/**
 * Resize to `width` (never enlarging) and re-encode as WebP. Returns the
 * original bytes when the format should pass through, sharp is unavailable,
 * decoding fails, or the WebP would be larger than the source.
 */
export async function transformImage(
  input: Uint8Array,
  contentType: string,
  width: number,
): Promise<TransformedImage> {
  const original: TransformedImage = { body: input, contentType };
  if (shouldPassThrough(contentType)) return original;

  const sharp = await loadSharp();
  if (!sharp) return original;

  try {
    const output = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, animated: false })
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY, effort: 4 })
      .toBuffer();
    if (output.byteLength >= input.byteLength) return original;
    return { body: new Uint8Array(output), contentType: "image/webp" };
  } catch {
    return original;
  }
}
