import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { SiteHeader } from "@/components/SiteHeader";
import { DiscoveryAccess } from "@/components/discoveries/DiscoveryAccess";
import { clerkEnabled } from "@/lib/auth-config";
import { feedbackWriter } from "@/lib/device-feedback/store";
import { photoPath, PHOTO_BUCKET } from "@/lib/device-builds/store";
import { buildPage, photoUrl, PUBLISHED_PAGE_SIZE, type BuildPhoto } from "@/lib/device-builds/validation";
import { publicBuild, reportSnapshot, type BuildRow } from "@/lib/device-builds/evidence";
import { reviewBuild } from "@/lib/device-builds/review";
import { buildLink } from "@/lib/device-builds/link";
import { decodeNote } from "@/lib/device-builds/report-validation";
import { ReportDetails } from "@/components/device-builds/BuildReport";
import { PublishBuild, ReviewPreviews } from "@/components/device-builds/ReviewPreviews";
import reportStyle from "@/components/device-builds/report.module.css";
import { requireDiscoveryReviewer } from "@/lib/discoveries/auth";
import styles from "@/components/device-feedback/devices.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Device feedback | Hackshop", robots: { index: false, follow: false, nocache: true } };

async function moderate(form: FormData) {
  "use server";
  const reviewer = await requireDiscoveryReviewer();
  if (reviewer instanceof Response) throw new Error("Reviewer access required.");
  const id = form.get("id");
  const action = form.get("action");
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid item.");
  const db = feedbackWriter();
  if (action === "hide") {
    const { error } = await db.from("device_reviews").update({ hidden: true }).eq("id", id);
    if (error) throw new Error("Could not hide review.");
  } else if (action === "reviewed" || action === "declined") {
    const { error } = await db.from("device_suggestions").update({ status: action }).eq("id", id).eq("status", "pending");
    if (error) throw new Error("Could not update suggestion.");
  } else if (action === "publish-build" || action === "unpublish-build" || action === "decline-build" || action === "cleanup-build") {
    await reviewBuild(form, reviewer.userId);
  } else { throw new Error("Invalid action."); }
  revalidatePath("/admin/device-feedback");
}

export default async function FeedbackInbox({ searchParams }: { searchParams?: Promise<{ published?: string | string[] }> } = {}) {
  const access = await requireDiscoveryReviewer();
  if (access instanceof Response) return <main className={styles.page}><h1>Device feedback</h1>
    <DiscoveryAccess inbox="feedback" state={access.status === 401 ? "sign_in_required" : access.status === 403 ? "reviewer_required" : "auth_unavailable"} signInEnabled={clerkEnabled} /></main>;
  const db = feedbackWriter();
  const page = buildPage((await searchParams)?.published);
  const start = (page - 1) * PUBLISHED_PAGE_SIZE;
  const columns = "id,device_id,author_id,title,body,maker_name,link_url,locale,photos,status,reviewed_at";
  const [suggestions, reviews, pending, live, cleanup] = await Promise.all([
    db.from("device_suggestions").select("id,model,reason,source_url").eq("status", "pending").order("created_at").limit(100),
    db.from("device_reviews").select("id,device_id,rating,body").eq("hidden", false).order("updated_at", { ascending: false }).limit(100),
    db.from("device_builds").select(columns).eq("status", "pending").order("created_at").limit(60),
    db.from("device_builds").select(columns).eq("status", "published").order("reviewed_at", { ascending: false })
      .order("id", { ascending: false }).range(start, start + PUBLISHED_PAGE_SIZE),
    db.from("device_builds").select("id,reviewed_at").eq("status", "declined")
      .eq("photos->0->>cleanup_pending", "true").order("reviewed_at").limit(60),
  ]);
  if (suggestions.error || reviews.error || pending.error || live.error) throw new Error("Could not load device feedback.");
  // Photos are private until published, so the reviewer gets links that expire after an hour.
  const paths = pending.data.flatMap(b => (b.photos as BuildPhoto[]).map((_, i) => photoPath(b.id, i)));
  const links = new Map<string, string>();
  if (paths.length) {
    try {
      const signed = await db.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600);
      if (!signed.error) for (const item of signed.data) {
        if (!item.error && item.path && item.signedUrl) links.set(item.path, item.signedUrl);
      }
    } catch {
      // Leave decline and takedown available during a signing outage.
      links.clear();
    }
  }
  const showBuild = (b: (typeof pending.data)[number]) => {
    const row: BuildRow = b;
    const { body, report, checked_photo } = publicBuild(row);
    const link = buildLink(b.link_url);
    const cannotReviewLink = !!b.link_url && (!link || !b.author_id || b.author_id === access.userId);
    const sources = row.photos.map((_, i) => b.status === "published" ? photoUrl(b.id, i) : links.get(photoPath(b.id, i)) ?? null);
    return <article key={b.id}>
    <h3>{b.title}</h3>
    <p><Link href={`/devices/${b.device_id}#built-this`}>{b.device_id}</Link> · {b.maker_name || "no name given"} · {b.locale === "ja" ? "Japanese" : "English"}</p>
    <ReviewPreviews sources={sources} pending={b.status === "pending"}>
    {report && <ReportDetails report={report} checkedPhoto={checked_photo} locale="en" />}
    {body && <p style={{ whiteSpace: "pre-wrap" }}>{body}</p>}
    {link ? <p><a href={link.href} rel="nofollow ugc noopener noreferrer" target="_blank">
      {link.provider ? "Watch reader clip on " + link.provider : "Open reader link on " + link.host} ↗</a></p>
      : b.link_url && <p>This link is unsupported or may contain private data. Publication is disabled.</p>}
    <form action={moderate} className={styles.actions}><input type="hidden" name="id" value={b.id} />
      <input type="hidden" name="snapshot" value={reportSnapshot(row)} />
      {b.status === "pending" ? <>
        {link && (cannotReviewLink ? <p>Ask another reviewer to check the public link on this build.</p> :
          <fieldset className={reportStyle.decisions}>
            <legend>{link.provider ? "Check the clip separately from the photo" : "Check the reader’s link"}</legend>
            <label><input type="checkbox" name="review_link" value="yes" required />
              I checked while signed out that this {link.provider ? "clip" : "page"} is public, safe to share and shows this build.</label>
            {link.provider && <p>A clip cannot verify the model, revision or operation.</p>}
          </fieldset>)}
        {report ? <fieldset className={reportStyle.decisions}>
          <legend>Review the model markings</legend>
          <label><input required type="radio" name="photo_check" value="none" />Publish as a reader report without a verification label</label>
          {b.author_id === access.userId ? <p>Ask a different reviewer to check the markings on your own build.</p>
            : row.photos.map((photo, i) => photo.sha256 && links.get(photoPath(row.id, i)) &&
            <label key={i}><input type="radio" name="photo_check" value={i} />
              I matched the device and the printed revision “{report.revision}” in photo {i + 1}.</label>)}
        </fieldset> : <input type="hidden" name="photo_check" value="none" />}
        <PublishBuild blocked={cannotReviewLink} />
        <button name="action" value="decline-build" formNoValidate>Decline and delete photos</button></>
        : <button name="action" value="unpublish-build">Take down</button>}
    </form></ReviewPreviews></article>;
  };
  return <><SiteHeader cta={null} /><main data-private="" className={`${styles.page} ${reportStyle.inbox} ph-no-capture ph-mask`}><h1>Device feedback</h1>
    <section className={styles.panel}><h2>Finished builds to review</h2>
      <p>Check for a real build of this device. Decline renders, missing photos, unsafe links and images with people, addresses, serial numbers or keys.</p>
      <p>Verify markings only if the model and revision are legible and the submission is someone else’s. The label applies to the photo alone.</p>
      {pending.data.length ? pending.data.map(showBuild) : <p>No builds waiting.</p>}</section>
    {cleanup.error ? <p role="alert">Could not check for pending photo deletions. Reload to retry.</p>
      : cleanup.data.length > 0 && <section className={styles.panel} data-retry-private-photos="">
        <h2>Pending photo deletions</h2>
        <p>These builds were declined. Their photos are private. Deletion has not been confirmed.</p>
        {cleanup.data.map(item => <form key={item.id} action={moderate} className={styles.actions}>
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="reviewed_at" value={item.reviewed_at} />
          <time dateTime={item.reviewed_at}>{item.reviewed_at}</time>
          <button name="action" value="cleanup-build" data-agent-danger="true">Retry private photo deletion</button>
        </form>)}</section>}
    <section className={styles.panel}><h2>Pending device suggestions</h2>
      {!suggestions.data?.length && <p>No pending suggestions.</p>}
      {suggestions.data?.map(s => <article key={s.id}><h3>{s.model}</h3><p>{s.reason}</p>
        {s.source_url && <p><a href={s.source_url} rel="nofollow noreferrer">Open suggested source</a></p>}
        <form action={moderate} className={styles.actions}><input type="hidden" name="id" value={s.id} />
          <button name="action" value="reviewed">Mark reviewed</button><button name="action" value="declined">Decline</button>
        </form></article>)}</section>
    <section className={styles.panel}><h2>Recent public reviews</h2>
      {!reviews.data?.length && <p>No reviews yet.</p>}
      {reviews.data?.map(r => {
        const { body, report } = decodeNote(r.body);
        return <article key={r.id}><h3><Link href={`/devices/${r.device_id}#reviews`}>{r.device_id}</Link></h3><p>{r.rating}/5 {body}</p>
          {report && <ReportDetails report={report} locale="en" />}
          <form action={moderate}><input type="hidden" name="id" value={r.id} /><button name="action" value="hide">Hide review</button></form></article>;
      })}</section>
    <section className={styles.panel} id="published-builds"><h2>Published builds</h2>
      {live.data.length ? live.data.slice(0, PUBLISHED_PAGE_SIZE).map(showBuild) : <p>No published builds on this page.</p>}
      {(page > 1 || live.data.length > PUBLISHED_PAGE_SIZE) && <nav className={styles.actions} aria-label="Published build pages">
        {page > 1 && <Link prefetch={false} href={"?published=" + (page - 1) + "#published-builds"}>Newer builds</Link>}
        <span>Page {page}</span>
        {live.data.length > PUBLISHED_PAGE_SIZE && <Link prefetch={false} href={"?published=" + (page + 1) + "#published-builds"}>Older builds</Link>}
      </nav>}
    </section>
  </main></>;
}
