import "server-only";
import { createHash } from "node:crypto";
import { decodeNote } from "./report-validation";
import { buildLink } from "./link";
import type { BuildPhoto, PublicBuild } from "./validation";

// Only the service role writes this private JSON. A digest belongs to the
// re-encoded WebP. A reviewer can later attach a check to one specific image.
export type StoredPhoto = BuildPhoto & { sha256?: string; revision_check?: string; cleanup_pending?: true };
export type BuildRow = Omit<PublicBuild, "photos" | "report" | "checked_photo"> & {
  device_id: string; photos: StoredPhoto[];
};

export function photoDigest(data: Uint8Array) {
  return createHash("sha256").update(data).digest("hex");
}

export function reportSnapshot(row: BuildRow) {
  return createHash("sha256").update(JSON.stringify([
    row.id, row.device_id, row.title, row.body, row.locale, row.maker_name, row.link_url, Date.parse(row.reviewed_at),
    row.photos.map(p => [p.w, p.h, p.sha256]),
  ])).digest("hex");
}

function checkStamp(row: BuildRow, index: number) {
  return createHash("sha256").update(JSON.stringify([
    "revision-photo-v1", reportSnapshot(row), index,
  ])).digest("hex");
}

export async function matchesPhoto(photo: StoredPhoto, file: Blob | null) {
  return !!file?.size && file.type === "image/webp" && !!photo.sha256 &&
    photoDigest(new Uint8Array(await file.arrayBuffer())) === photo.sha256;
}

/** Strip prior decisions on every transition, including a takedown. Private
 * fields never travel back to the client or count as proof of operation. */
export function withoutChecks(photos: StoredPhoto[]): StoredPhoto[] {
  return photos.map(({ w, h, sha256 }) => sha256 ? { w, h, sha256 } : { w, h });
}

export async function checkRevision(row: BuildRow & { author_id: string }, reviewer: string, index: number, file: Blob | null) {
  const photos = withoutChecks(row.photos);
  const photo = photos[index];
  if (!reviewer || !row.author_id || row.author_id === reviewer || !decodeNote(row.body).report ||
    !photo || !Number.isInteger(index) || !Number.isFinite(Date.parse(row.reviewed_at)) || !await matchesPhoto(photo, file))
    throw new Error("Could not confirm this revision photo.");
  photo.revision_check = checkStamp(row, index);
  return photos;
}

export function publicBuild(row: BuildRow): PublicBuild {
  const { id, title, maker_name, link_url, locale, reviewed_at } = row;
  const note = decodeNote(row.body);
  const checked = row.photos.findIndex((photo, i) => photo.sha256 && photo.revision_check === checkStamp(row, i));
  return {
    id, title, maker_name, link_url: buildLink(link_url)?.href ?? null, locale, reviewed_at, ...note,
    photos: row.photos.map(({ w, h }) => ({ w, h })),
    ...(note.report && checked >= 0 && Number.isFinite(Date.parse(reviewed_at)) ? { checked_photo: checked } : {}),
  };
}
