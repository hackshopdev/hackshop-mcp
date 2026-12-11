import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { SiteHeader } from "@/components/SiteHeader";
import { DiscoveryAccess } from "@/components/discoveries/DiscoveryAccess";
import { clerkEnabled } from "@/lib/auth-config";
import { feedbackWriter } from "@/lib/device-feedback/store";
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
  } else { throw new Error("Invalid action."); }
  revalidatePath("/admin/device-feedback");
}

export default async function FeedbackInbox() {
  const access = await requireDiscoveryReviewer();
  if (access instanceof Response) return <main className={styles.page}><h1>Device feedback</h1>
    <DiscoveryAccess state={access.status === 401 ? "sign_in_required" : access.status === 403 ? "reviewer_required" : "auth_unavailable"} signInEnabled={clerkEnabled} /></main>;
  const db = feedbackWriter();
  const [suggestions, reviews] = await Promise.all([
    db.from("device_suggestions").select("id,model,reason,source_url").eq("status", "pending").order("created_at").limit(100),
    db.from("device_reviews").select("id,device_id,rating,body").eq("hidden", false).order("updated_at", { ascending: false }).limit(100),
  ]);
  if (suggestions.error || reviews.error) throw new Error("Could not load device feedback.");
  return <><SiteHeader cta={null} /><main className={styles.page}><h1>Device feedback</h1>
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
  </main></>;
}
