import "server-only";
import { feedbackWriter } from "../device-feedback/store";
import { checkRevision, matchesPhoto, reportSnapshot, withoutChecks, type BuildRow } from "./evidence";
import { isStoredPhoto } from "./photo";
import { deletePhotos, photoPath, PHOTO_BUCKET, PUBLIC_BUILD_COLUMNS } from "./store";
import { isBuildId, MAX_PHOTOS } from "./validation";
import { buildLink } from "./link";

const REVIEW_BUILD_COLUMNS = `${PUBLIC_BUILD_COLUMNS},device_id,author_id` as const;

type DeclinedPhotos = Pick<BuildRow, "id" | "reviewed_at" | "photos">;

/** Only called after a committed decline or an authorized retry against its
 * exact tombstone. Leave the private marker in place until deletion succeeds. */
async function finishDecline({ id, reviewed_at, photos }: DeclinedPhotos) {
  if (photos[0]?.cleanup_pending !== true || photos.length > MAX_PHOTOS)
    throw new Error("No private photos awaiting deletion.");
  try {
    await deletePhotos(id, photos.length);
    const result = await feedbackWriter().from("device_builds")
      .update({ photos: withoutChecks(photos) }).eq("id", id).eq("status", "declined")
      .eq("reviewed_at", reviewed_at).eq("photos->0->>cleanup_pending", "true").select("id").maybeSingle();
    return { cleanupPending: !!result.error || result.data?.id !== id };
  } catch {
    // An interrupted storage or database response is safe to retry by path.
    return { cleanupPending: true };
  }
}

/** Called only after requireDiscoveryReviewer. A normal publish never awards
 * a check. A checked publication also needs an explicit reviewer choice,
 * another author, the same report and the exact uploaded WebP. */
export async function reviewBuild(form: FormData, reviewer: string) {
  const id = form.get("id");
  const action = form.get("action");
  if (!isBuildId(id) || !reviewer ||
    (action !== "publish-build" && action !== "unpublish-build" && action !== "decline-build" && action !== "cleanup-build"))
    throw new Error("Invalid review.");
  const db = feedbackWriter();
  if (action === "cleanup-build") {
    const { data, error } = await db.from("device_builds").select("id,reviewed_at,photos")
      .eq("id", id).eq("status", "declined").eq("photos->0->>cleanup_pending", "true").maybeSingle();
    if (error || !data || data.id !== id || !data.reviewed_at || data.reviewed_at !== form.get("reviewed_at"))
      throw new Error("This cleanup is no longer available. Reload the review queue.");
    return finishDecline(data);
  }
  const publish = action === "publish-build";
  const from = action === "unpublish-build" ? "published" : "pending";
  const status = action === "decline-build" ? "declined" : publish ? "published" : "pending";
  const { data, error } = await db.from("device_builds").select(REVIEW_BUILD_COLUMNS)
    .eq("id", id).eq("status", from).maybeSingle();
  if (error || !data || data.id !== id) throw new Error("This build is no longer available for review.");
  const row: BuildRow & { author_id: string } = data;
  if (reportSnapshot(row) !== form.get("snapshot")) throw new Error("Reload this build before making a decision.");
  if (publish && row.link_url && (!row.author_id || reviewer === row.author_id || !buildLink(row.link_url) ||
    form.getAll("review_link").length !== 1 || form.get("review_link") !== "yes"))
    throw new Error("A different reviewer must check this public link before publication.");

  const reviewed_at = new Date().toISOString();
  let photos = withoutChecks(row.photos);
  const choice = form.get("photo_check");
  if (publish) {
    if (row.photos.length < 1 || row.photos.length > MAX_PHOTOS)
      throw new Error("A build must include one to three photos.");
    if (form.getAll("photo_check").length !== 1 || typeof choice !== "string" ||
      (choice !== "none" && (!/^[0-2]$/.test(choice) || !photos[Number(choice)]?.sha256)))
      throw new Error("Choose a revision photo or publish without a check.");
    // Check every attachment, including unselected photos and builds with
    // clips or no verification request. Bound peak decode memory to one file.
    for (const [index, photo] of row.photos.entries()) {
      const file = await db.storage.from(PHOTO_BUCKET).download(photoPath(id, index));
      if (file.error !== null || !await isStoredPhoto(file.data, photo) ||
        (photo.sha256 !== undefined && !await matchesPhoto(photo, file.data)))
        throw new Error("Photo " + (index + 1) + " is missing, changed or unreadable. Publication stopped.");
      if (choice === String(index))
        photos = await checkRevision({ ...row, reviewed_at }, reviewer, index, file.data);
    }
  }
  if (status === "declined" && photos[0]) photos[0].cleanup_pending = true;
  const update = db.from("device_builds").update({
    status, reviewed_at, reviewed_by: reviewer, photos,
  }).eq("id", id).eq("status", from);
  // A takedown followed by a new review can put the same build back into
  // the old status. Don't let an earlier form revive an outdated decision.
  const unchanged = row.reviewed_at == null
    ? update.is("reviewed_at", null) : update.eq("reviewed_at", row.reviewed_at);
  const updated = await unchanged.select("id,status").maybeSingle();
  if (updated.error || updated.data?.id !== id || updated.data?.status !== status)
    throw new Error("Could not confirm this decision. Reload the review queue.");
  if (status === "declined" && photos.length) return finishDecline({ id, reviewed_at, photos });
}
