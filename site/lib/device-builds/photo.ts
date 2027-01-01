import "server-only";
import type { BuildPhoto } from "./validation";

const MAX_PIXELS = 50_000_000;
const MAX_EDGE = 1600;
const MAX_STORED_BYTES = 4 * 1024 * 1024; // build-photos bucket limit

/** A signed URL or a successful GET alone cannot establish that a real photo
 * will load. Check the actual bytes, including older uploads without hashes. */
export async function isStoredPhoto(file: Blob | null, expected: BuildPhoto): Promise<boolean> {
  if (!file || file.type !== "image/webp" || file.size < 20 || file.size > MAX_STORED_BYTES) return false;
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP" ||
      bytes.readUInt32LE(4) + 8 !== bytes.length) return false;
    const { default: sharp } = await import("sharp");
    const image = sharp(bytes, { limitInputPixels: MAX_EDGE * MAX_EDGE, failOn: "warning" });
    const meta = await image.metadata();
    if (meta.format !== "webp" || (meta.pages ?? 1) !== 1 ||
      meta.width !== expected.w || meta.height !== expected.h || meta.width > MAX_EDGE || meta.height > MAX_EDGE)
      return false;
    // metadata() reads the header only. Force a complete pixel decode too.
    const { info } = await image.raw().toBuffer({ resolveWithObject: true });
    return info.width === expected.w && info.height === expected.h && info.size > 0;
  } catch { return false; }
}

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
