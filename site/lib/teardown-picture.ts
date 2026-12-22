import type { ReverseEngineeringExample } from "@/lib/core/reverse-engineering";
import { originalTile, teardownTile } from "@/lib/tile-media";

/** Teardowns about a device that the library already pictures under another entry. */
const SAME_DEVICE: Record<string, string> = {
  "geekmagic-open-firmware": "geekmagic-smalltv-ultra",
  "alexa-jukebox-personal-music-radio": "amazon-echo-dot-2nd-gen-echocli",
};

const TYPICAL = {
  en: "3D render of a typical unit. The author did not name the model.",
  ja: "3Dレンダリング画像です。型番が公表されていないため、一般的な機種を示しています。",
};

/** Captions for pictures that need more than "3D render". */
const NOTES: Record<string, typeof TYPICAL> = {
  "blue-star-ac-mcp-demo": TYPICAL,
  "ilter-della-ac-control-demo": TYPICAL,
  "sengled-z01-z02-hub-reclaim": { en: "3D render of the Z02 hub, not a photo.", ja: "Z02ハブの3Dレンダリング画像です。" },
};

export function teardownPictureNote(slug: string, locale: "en" | "ja") {
  return NOTES[slug]?.[locale] ?? (locale === "ja" ? "3Dレンダリング画像です。" : "3D render, not a photo.");
}

type Example = Pick<ReverseEngineeringExample, "id" | "catalog_device_ids">;

/** Every teardown has a picture: its own, or the catalogue render of its device. */
export function teardownPicture(example: Example) {
  const own = teardownTile(example.id);
  if (own) return own;
  for (const id of [...example.catalog_device_ids, SAME_DEVICE[example.id]]) {
    const found = id ? originalTile(id) : undefined;
    if (found) return found;
  }
  return undefined;
}
