import "server-only";
import type { BuildPhoto } from "./validation";

const MAX_PIXELS = 50_000_000;
const MAX_EDGE = 1600;

/**
 * Decode an uploaded photo and write a new WebP. Only pixels survive: camera
 * details and GPS position are dropped, and anything that isn't a real JPEG,
 * PNG or WebP is refused. Never falls back to the original bytes.
 */
export async function cleanPhoto(input: Uint8Array): Promise<{ data: Buffer; size: BuildPhoto } | null> {
  const { default: sharp } = await import("sharp");
  try {
    const image = sharp(input, { limitInputPixels: MAX_PIXELS, animated: false });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) return null;
    const { data, info } = await image.rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    if (info.width < 200 || info.height < 200) return null;
    return { data, size: { w: info.width, h: info.height } };
  } catch { return null; }
}
