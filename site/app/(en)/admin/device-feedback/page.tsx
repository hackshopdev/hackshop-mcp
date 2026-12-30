import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { SiteHeader } from "@/components/SiteHeader";
import { DiscoveryAccess } from "@/components/discoveries/DiscoveryAccess";
import { clerkEnabled } from "@/lib/auth-config";
import { feedbackWriter } from "@/lib/device-feedback/store";
import { deletePhotos, photoPath, PHOTO_BUCKET } from "@/lib/device-builds/store";
import type { BuildPhoto } from "@/lib/device-builds/validation";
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
  } else if (action === "publish-build" || action === "unpublish-build") {
    const publish = action === "publish-build";
    const { error } = await db.from("device_builds").update({
      status: publish ? "published" : "pending", reviewed_at: new Date().toISOString(), reviewed_by: reviewer.userId,
    }).eq("id", id).eq("status", publish ? "pending" : "published");
    if (error) throw new Error("Could not update build.");
  } else if (action === "decline-build") {
    const { data, error } = await db.from("device_builds").update({
      status: "declined", reviewed_at: new Date().toISOString(), reviewed_by: reviewer.userId,
    }).eq("id", id).eq("status", "pending").select("photos").maybeSingle();
    if (error) throw new Error("Could not decline build.");
    if (data) await deletePhotos(id, (data.photos as BuildPhoto[]).length);
  } else { throw new Error("Invalid action."); }
  revalidatePath("/admin/device-feedback");
}

export default async function FeedbackInbox() {
  const access = await requireDiscoveryReviewer();
  if (access instanceof Response) return <main className={styles.page}><h1>Device feedback</h1>
    <DiscoveryAccess state={access.status === 401 ? "sign_in_required" : access.status === 403 ? "reviewer_required" : "auth_unavailable"} signInEnabled={clerkEnabled} /></main>;
  const db = feedbackWriter();
  const [suggestions, reviews, builds] = await Promise.all([
    db.from("device_suggestions").select("id,model,reason,source_url").eq("status", "pending").order("created_at").limit(100),
    db.from("device_reviews").select("id,device_id,rating,body").eq("hidden", false).order("updated_at", { ascending: false }).limit(100),
    db.from("device_builds").select("id,device_id,title,body,maker_name,link_url,locale,photos,status")
      .in("status", ["pending", "published"]).order("created_at", { ascending: false }).limit(60),
  ]);
  if (suggestions.error || reviews.error || builds.error) throw new Error("Could not load device feedback.");
  // Photos are private until published, so the reviewer gets links that expire after an hour.
  const paths = builds.data.flatMap(b => (b.photos as BuildPhoto[]).map((_, i) => photoPath(b.id, i)));
  const signed = paths.length ? await db.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600) : { data: [], error: null };
  if (signed.error) throw new Error("Could not load build photos.");
  const links = new Map(signed.data.map(item => [item.path, item.signedUrl]));
  const waiting = builds.data.filter(b => b.status === "pending");
  const published = builds.data.filter(b => b.status === "published");
  const showBuild = (b: (typeof builds.data)[number]) => <article key={b.id}>
    <h3>{b.title}</h3>
    <p><Link href={`/devices/${b.device_id}#built-this`}>{b.device_id}</Link> · {b.maker_name || "no name given"} · {b.locale === "ja" ? "Japanese" : "English"}</p>
    <div className={styles.actions}>{(b.photos as BuildPhoto[]).map((_, i) => {
      const src = links.get(photoPath(b.id, i));
      return src ? <a key={i} href={src} target="_blank" rel="noreferrer"><img src={src} alt={`Photo ${i + 1}`} style={{ height: 220, maxWidth: "100%", borderRadius: 10 }} /></a>
        : <span key={i}>Photo {i + 1} is missing</span>;
    })}</div>
    {b.body && <p style={{ whiteSpace: "pre-wrap" }}>{b.body}</p>}
    {b.link_url && <p><a href={b.link_url} rel="nofollow noreferrer">{b.link_url}</a></p>}
    <form action={moderate} className={styles.actions}><input type="hidden" name="id" value={b.id} />
      {b.status === "pending" ? <><button name="action" value="publish-build">Publish</button><button name="action" value="decline-build">Decline and delete photos</button></>
        : <button name="action" value="unpublish-build">Take down</button>}
    </form></article>;
  return <><SiteHeader cta={null} /><main className={styles.page}><h1>Device feedback</h1>
    <section className={styles.panel}><h2>Finished builds to review</h2>
      <p>Check that the photos show a real build of this device, with no people, addresses or keys in view.</p>
      {waiting.length ? waiting.map(showBuild) : <p>No builds waiting.</p>}</section>
    <section className={styles.panel}><h2>Pending device suggestions</h2>
      {!suggestions.data?.length && <p>No pending suggestions.</p>}
      {suggestions.data?.map(s => <article key={s.id}><h3>{s.model}</h3><p>{s.reason}</p>
        {s.source_url && <p><a href={s.source_url} rel="nofollow noreferrer">Open suggested source</a></p>}
        <form action={moderate} className={styles.actions}><input type="hidden" name="id" value={s.id} />
          <button name="action" value="reviewed">Mark reviewed</button><button name="action" value="declined">Decline</button>
        </form></article>)}</section>
    <section className={styles.panel}><h2>Recent public reviews</h2>
      {!reviews.data?.length && <p>No reviews yet.</p>}
      {reviews.data?.map(r => <article key={r.id}><h3><Link href={`/devices/${r.device_id}#reviews`}>{r.device_id}</Link></h3><p>{r.rating}/5 · {r.body}</p>
        <form action={moderate}><input type="hidden" name="id" value={r.id} /><button name="action" value="hide">Hide review</button></form></article>)}</section>
    <section className={styles.panel}><h2>Published builds</h2>
      {published.length ? published.map(showBuild) : <p>No published builds yet.</p>}</section>
  </main></>;
}
