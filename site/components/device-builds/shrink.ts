import { MAX_PHOTOS, MAX_UPLOAD_BYTES } from "@/lib/device-builds/validation";

const EDGE = 1600;
/** Leaves room for the text fields when every photo is at its limit. */
export const PHOTO_BUDGET = Math.floor((MAX_UPLOAD_BYTES - 100_000) / MAX_PHOTOS);

/** Shrink a phone photo in the browser, so it fits the upload limit and its location never leaves the device. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, EDGE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("no_canvas");
    // JPEG has no transparency; a transparent PNG would otherwise turn black.
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.7, 0.5]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob && blob.size <= PHOTO_BUDGET) return blob;
    }
    throw new Error("too_large");
  } finally { URL.revokeObjectURL(url); }
}
