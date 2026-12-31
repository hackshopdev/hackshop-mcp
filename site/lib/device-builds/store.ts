import "server-only";
import { randomUUID } from "node:crypto";
import { feedbackWriter } from "../device-feedback/store";
import type { BuildPhoto, MyBuild, PublicBuild } from "./validation";

export const PHOTO_BUCKET = "build-photos";
export const PUBLIC_BUILD_COLUMNS = "id,title,body,maker_name,link_url,locale,photos,reviewed_at";
export const photoPath = (id: string, index: number) => `${id}/${index}.webp`;
const photoPaths = (id: string, count: number) => Array.from({ length: count }, (_, i) => photoPath(id, i));

export type NewBuild = {
  device_id: string; author_id: string; maker_name: string; title: string; body: string;
  link_url: string | null; locale: "en" | "ja";
};

/** Reserve the row first (the database enforces the daily limit), then store the photos, then queue it for review. */
export async function createBuild(build: NewBuild, photos: Array<{ data: Buffer; size: BuildPhoto }>): Promise<"ok" | "limited"> {
  const db = feedbackWriter();
  const id = randomUUID();
  const { data: reserved, error } = await db.from("device_builds")
    .insert({ ...build, id, photos: photos.map(photo => photo.size), status: "uploading" })
    .select("id,status").maybeSingle();
  if (error?.message?.includes("build_daily_limit")) return "limited";
  if (error !== null || reserved?.id !== id || reserved.status !== "uploading") throw new Error("build_reservation_failed");

  async function currentStatus() {
    const { data, error } = await db.from("device_builds").select("id,status")
      .eq("id", id).eq("author_id", build.author_id).eq("device_id", build.device_id).maybeSingle();
    if (error !== null || data?.id !== id) throw new Error("build_status_unknown");
    return data.status;
  }

  // A rejected upload must not trigger removal while a sibling is still writing.
  const stored = await Promise.allSettled(photos.map(async (photo, i) =>
    db.storage.from(PHOTO_BUCKET).upload(photoPath(id, i), photo.data, { contentType: "image/webp" })));
  // The SDK's path repeats the request. fullPath is the storage service's object key.
  if (stored.some((result, index) => result.status === "rejected" || result.value?.error !== null ||
      result.value.data?.fullPath !== PHOTO_BUCKET + "/" + photoPath(id, index))) {
    if (await currentStatus() === "uploading") {
      // Keep the reservation and its photo paths discoverable if removal fails.
      try {
        await deletePhotos(id, photos.length);
        const removed = await db.from("device_builds").delete().eq("id", id).eq("status", "uploading");
        if (removed.error !== null) throw removed.error;
      } catch { throw new Error("build_cleanup_failed"); }
    }
    throw new Error("build_upload_failed");
  }

  // Once the transition starts, a lost response can mean the write committed.
  // Never roll back photos here, even if the read races an in-flight commit.
  try {
    const queued = await db.from("device_builds").update({ status: "pending" })
      .eq("id", id).eq("status", "uploading").select("id,status").maybeSingle();
    if (queued.error === null && queued.data?.id === id && queued.data.status === "pending") return "ok";
  } catch { /* Verify the reservation below. */ }
  if (await currentStatus() === "pending") return "ok";
  throw new Error("build_queue_unconfirmed");
}

export async function publishedBuilds(deviceId: string): Promise<PublicBuild[]> {
  const { data, error } = await feedbackWriter().from("device_builds").select(PUBLIC_BUILD_COLUMNS)
    .eq("device_id", deviceId).eq("status", "published").order("reviewed_at", { ascending: false }).limit(24);
  if (error || !data) throw new Error("read_failed");
  return data as PublicBuild[];
}

export async function buildsBy(authorId: string, deviceId: string): Promise<MyBuild[]> {
  const { data, error } = await feedbackWriter().from("device_builds").select("id,title,status")
    .eq("device_id", deviceId).eq("author_id", authorId).neq("status", "uploading")
    .order("created_at", { ascending: false }).limit(20);
  if (error || !data) throw new Error("read_failed");
  return data as MyBuild[];
}

/** Delete the photos before the row, so a failure never leaves photos nobody can find. */
export async function removeBuild(id: string, authorId: string): Promise<boolean> {
  const db = feedbackWriter();
  const { data, error } = await db.from("device_builds").select("photos").eq("id", id).eq("author_id", authorId).maybeSingle();
  if (error) throw error;
  if (!data) return false;
  await deletePhotos(id, (data.photos as BuildPhoto[]).length);
  const removed = await db.from("device_builds").delete().eq("id", id).eq("author_id", authorId);
  if (removed.error) throw removed.error;
  return true;
}

export async function deletePhotos(id: string, count: number): Promise<void> {
  const { error } = await feedbackWriter().storage.from(PHOTO_BUCKET).remove(photoPaths(id, count));
  if (error !== null) throw error ?? new Error("photo_deletion_unconfirmed");
}

/** The stored photo of a published build, or null. */
export async function publishedPhoto(id: string, index: number): Promise<Blob | null> {
  const db = feedbackWriter();
  const { data, error } = await db.from("device_builds").select("photos").eq("id", id).eq("status", "published").maybeSingle();
  if (error) throw error;
  if (!data || index >= (data.photos as BuildPhoto[]).length) return null;
  const file = await db.storage.from(PHOTO_BUCKET).download(photoPath(id, index));
  if (file.error) throw file.error;
  return file.data;
}
