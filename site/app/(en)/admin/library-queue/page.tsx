import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { DiscoveryAccess } from "@/components/discoveries/DiscoveryAccess";
import { clerkEnabled } from "@/lib/auth-config";
import { requireDiscoveryReviewer } from "@/lib/discoveries/auth";
import { effectiveCandidate, TARGET_INFO } from "@/lib/library-queue/publish";
import { LIBRARY_KINDS, LIBRARY_TARGETS, ListFilter, ReviewAction, type QueueItem } from "@/lib/library-queue/schema";
import { LibraryQueueError, listLibraryQueue, reviewLibraryItem, type QueueListing } from "@/lib/library-queue/store";
import styles from "@/components/library-queue/library-queue.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Library queue | hackshop", robots: { index: false, follow: false, nocache: true } };

type Search = Record<string, string | string[] | undefined>;
const STATUSES = ["pending", "approved", "snoozed", "rejected", "published", "all"] as const;
const ERRORS: Record<string, string> = {
  stale_item: "Someone changed this lead since the page loaded. Review the refreshed version.",
  invalid_transition: "That action is not available for this lead's current status.",
  invalid_input: "The action was not valid. Check the fields and try again.",
  handoff_unsupported: "Only reverse-engineering leads can be handed to the discovery inbox.",
  handoff_failed: "The discovery inbox could not accept the source. Nothing was changed.",
  queue_unavailable: "The private queue is unavailable. Nothing was changed.",
  not_found: "That lead no longer exists.",
};

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value || undefined;
}

async function review(form: FormData) {
  "use server";
  const reviewer = await requireDiscoveryReviewer();
  if (reviewer instanceof Response) throw new Error("Reviewer access required.");
  const id = String(form.get("id") ?? "");
  const back = String(form.get("back") ?? "/admin/library-queue");
  const safeBack = back.startsWith("/admin/library-queue") ? back : "/admin/library-queue";
  const action = String(form.get("action") ?? "");
  const version = Number(form.get("version"));
  const field = (name: string) => { const value = form.get(name); return typeof value === "string" && value.trim() ? value.trim() : undefined; };
  const raw: Record<string, unknown> = { action, version };
  if (action === "reject" && field("reason")) raw.reason = field("reason");
  if (action === "snooze") raw.days = Number(form.get("days"));
  if (action === "note") raw.note = String(form.get("note") ?? "").trim();
  if (action === "mark_published" && field("pr_url")) raw.pr_url = field("pr_url");
  if (action === "edit") {
    const edits: Record<string, string> = {};
    for (const key of ["title", "summary", "why_fits", "kind", "library_target"]) {
      const value = field(key); const original = field(`original_${key}`);
      if (value && value !== original) edits[key] = value;
    }
    raw.edits = edits;
  }
  const parsed = ReviewAction.safeParse(raw);
  let error = "";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !parsed.success) error = "invalid_input";
  else {
    try { await reviewLibraryItem(id, reviewer.userId, parsed.data); }
    catch (caught) { error = caught instanceof LibraryQueueError ? caught.code : "queue_unavailable"; }
  }
  revalidatePath("/admin/library-queue");
  const url = new URL(safeBack, "https://www.hackshop.dev");
  url.searchParams.delete("error"); url.searchParams.delete("done");
  if (error) url.searchParams.set("error", error); else url.searchParams.set("done", action);
  url.hash = `item-${id}`;
  redirect(url.pathname + url.search + url.hash);
}

function issueLink(artifact: Record<string, unknown>): string | null {
  const title = String(artifact.issue_title ?? ""); const body = String(artifact.issue_body ?? "");
  const url = `https://github.com/hackshopdev/hackshop-mcp/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  return url.length <= 7500 ? url : null;
}

function Engagement({ item }: { item: QueueItem }) {
  const post = effectiveCandidate(item).source_post;
  if (!post) return <span>No source post</span>;
  const e = post.engagement;
  const counts = e ? [e.likes === null ? null : `${e.likes} ${e.basis === "github-api" ? "stars" : "likes"}`, e.reposts === null ? null : `${e.reposts} reposts`, e.views === null ? null : `${e.views} views`].filter(Boolean).join(" · ") : "";
  return <span><a href={post.url} rel="nofollow noreferrer" target="_blank">{post.author ?? "Source post"}</a>
    {post.posted_at ? ` · ${post.posted_at.slice(0, 10)}` : ""}{counts ? ` · ${counts} (${e!.basis}, read ${e!.captured_at.slice(0, 10)})` : " · engagement not reported"}</span>;
}

function ItemCard({ item, back }: { item: QueueItem; back: string }) {
  const c = effectiveCandidate(item);
  const hidden = <><input type="hidden" name="id" value={item.id} /><input type="hidden" name="version" value={item.version} /><input type="hidden" name="back" value={back} /></>;
  const artifact = item.publish_artifact;
  const link = artifact ? issueLink(artifact) : null;
  const status = item.status === "snoozed" && item.snoozed_until ? `snoozed until ${item.snoozed_until}` : item.status;
  return <article className={styles.item} id={`item-${item.id}`}>
    <header className={styles.itemHead}>
      <span className={styles.score} title={Object.entries(c.score_breakdown ?? {}).map(([k, v]) => `${k} ${v}`).join(", ")}>{item.score}</span>
      <div>
        <h3>{c.title}</h3>
        <p className={styles.meta}>{c.kind.replace("_", " ")} → {TARGET_INFO[c.library_target].label} · {item.confidence} confidence · {item.source} · {status} · seen {item.seen_count}× · last {item.last_seen_at.slice(0, 10)}</p>
      </div>
    </header>
    <p>{c.summary}</p>
    <p className={styles.why}><strong>Why it fits:</strong> {c.why_fits}</p>
    <p className={styles.meta}><Engagement item={item} /></p>
    <ul className={styles.links}>{c.urls.map((url) => <li key={url.url}><span>{url.role}</span> <a href={url.url} rel="nofollow noreferrer" target="_blank">{url.url}</a> <small>HTTP {url.http_status}, {url.checked_at}</small></li>)}</ul>
    {c.unknowns?.length ? <p className={styles.meta}>Unknown: {c.unknowns.join(" · ")}</p> : null}
    {item.note && <p className={styles.note}><strong>Note:</strong> {item.note}</p>}

    <div className={styles.actions}>
      {(item.status === "pending" || item.status === "snoozed") && <form action={review}>{hidden}<button name="action" value="approve" className={styles.primary}>Approve</button></form>}
      {(item.status === "pending" || item.status === "snoozed") && <form action={review} className={styles.inline}>{hidden}<input type="hidden" name="action" value="snooze" />
        <select name="days" aria-label="Snooze length" defaultValue="30"><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select>
        <button>Snooze</button></form>}
      {["pending", "snoozed", "approved"].includes(item.status) && <form action={review} className={styles.inline}>{hidden}<input type="hidden" name="action" value="reject" />
        <input name="reason" placeholder="Reason (optional)" maxLength={600} aria-label="Reject reason" /><button>Reject</button></form>}
      {["approved", "rejected", "snoozed"].includes(item.status) && <form action={review}>{hidden}<button name="action" value="reopen">Reopen</button></form>}
      {c.library_target === "re-examples" && ["pending", "snoozed", "approved"].includes(item.status) &&
        <form action={review}>{hidden}<button name="action" value="handoff" title="Adds the primary source to the private discovery research queue">Send to discovery inbox</button></form>}
    </div>

    <details className={styles.more}><summary>Edit or add a note</summary>
      <form action={review} className={styles.form}>{hidden}<input type="hidden" name="action" value="edit" />
        {(["title", "summary", "why_fits"] as const).map((key) => <label key={key}>{key.replace("_", " ")}
          <input type="hidden" name={`original_${key}`} value={c[key]} />
          {key === "title" ? <input name={key} defaultValue={c[key]} maxLength={200} /> : <textarea name={key} defaultValue={c[key]} rows={3} maxLength={key === "summary" ? 1200 : 800} />}
        </label>)}
        <label>Kind<input type="hidden" name="original_kind" value={c.kind} /><select name="kind" defaultValue={c.kind}>{LIBRARY_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
        <label>Library target<input type="hidden" name="original_library_target" value={c.library_target} /><select name="library_target" defaultValue={c.library_target}>{LIBRARY_TARGETS.map((t) => <option key={t} value={t}>{TARGET_INFO[t].label}</option>)}</select></label>
        <button>Save edits{item.status === "approved" ? " (clears approval)" : ""}</button>
      </form>
      <form action={review} className={styles.form}>{hidden}<input type="hidden" name="action" value="note" />
        <label>Note<textarea name="note" defaultValue={item.note} rows={3} maxLength={4000} /></label><button>Save note</button>
      </form>
    </details>

    {artifact && <details className={styles.more} open={item.status === "approved"}><summary>Publish draft · {String(artifact.target)}</summary>
      <p className={styles.meta}>Files: {(artifact.files as string[] | undefined)?.length ? (artifact.files as string[]).join(", ") : "no data file yet (issue only)"}
        {artifact.handoff === "discoveries" ? " · publish through the discovery inbox" : ""}</p>
      {link ? <p><a href={link} target="_blank" rel="noreferrer">Open a prefilled GitHub issue</a> (review before submitting)</p>
        : <p className={styles.meta}>The issue body is too long for a prefilled link; copy it below.</p>}
      <label className={styles.copy}>Issue title<input readOnly value={String(artifact.issue_title ?? "")} /></label>
      <label className={styles.copy}>Issue body<textarea readOnly rows={12} value={String(artifact.issue_body ?? "")} /></label>
      {item.status === "approved" && <form action={review} className={styles.inline}>{hidden}<input type="hidden" name="action" value="mark_published" />
        <input name="pr_url" placeholder="https://github.com/hackshopdev/hackshop-mcp/pull/123" aria-label="Merged PR URL" />
        <button>Mark published</button></form>}
    </details>}
  </article>;
}

export default async function LibraryQueuePage({ searchParams }: { searchParams: Promise<Search> }) {
  const access = await requireDiscoveryReviewer();
  if (access instanceof Response) return <><SiteHeader cta={null} /><main className={styles.page}><h1>Library queue</h1>
    <DiscoveryAccess state={access.status === 401 ? "sign_in_required" : access.status === 403 ? "reviewer_required" : "auth_unavailable"} signInEnabled={clerkEnabled} /></main></>;
  const params = await searchParams;
  const filter = ListFilter.safeParse({
    status: one(params.status), kind: one(params.kind), library_target: one(params.target), confidence: one(params.confidence),
    source: one(params.source), q: one(params.q), sort: one(params.sort), offset: one(params.offset),
  });
  const active = filter.success ? filter.data : ListFilter.parse({});
  let listing: QueueListing | null = null; let loadError = "";
  try { listing = await listLibraryQueue(active); } catch (error) { loadError = error instanceof LibraryQueueError ? error.code : "queue_unavailable"; }
  const query = new URLSearchParams(Object.entries({ status: active.status, kind: active.kind, target: active.library_target,
    confidence: active.confidence, source: active.source, q: active.q, sort: active.sort, offset: active.offset ? String(active.offset) : undefined })
    .filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== ""));
  const back = `/admin/library-queue${query.toString() ? "?" + query.toString() : ""}`;
  const withParams = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(query); for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); }
    if (!("offset" in changes)) next.delete("offset");
    return `/admin/library-queue?${next.toString()}`;
  };
  const flash = one(params.error); const done = one(params.done);

  return <><SiteHeader cta={null} /><main className={styles.page}>
    <p className={styles.private}>Private reviewer workspace</p>
    <h1>Library queue</h1>
    <p className={styles.intro}>Leads from the weekly scan (X via Grok, vendor and news feeds, GitHub) and owner reviews. Every listed URL resolved with curl when scanned; engagement is shown as reported, never re-counted. Approval stores a draft entry and issue body for a normal PR. It does not edit the library or publish anything.</p>
    <p><Link href="/admin/discoveries">Discovery inbox</Link> · <Link href="/admin/device-feedback">Device feedback</Link> · <a href="/api/admin/library-queue/export">Export approved (JSON)</a></p>
    {flash && <p className={styles.error} role="alert">{ERRORS[flash] ?? "The action failed. Nothing was changed."}</p>}
    {done && !flash && <p className={styles.notice} role="status">Saved: {done.replace("_", " ")}.</p>}
    {!filter.success && <p className={styles.error}>Some filters were invalid and were reset.</p>}

    <nav className={styles.tabs} aria-label="Status">{STATUSES.map((s) => <Link key={s} href={withParams({ status: s })} aria-current={active.status === s ? "page" : undefined}>
      {s} {listing ? <small>{listing.counts[s] ?? 0}</small> : null}</Link>)}</nav>

    <form className={styles.filters} method="get" action="/admin/library-queue">
      <input type="hidden" name="status" value={active.status} />
      <label>Kind<select name="kind" defaultValue={active.kind ?? ""}><option value="">Any</option>{LIBRARY_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
      <label>Target<select name="target" defaultValue={active.library_target ?? ""}><option value="">Any</option>{LIBRARY_TARGETS.map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
      <label>Confidence<select name="confidence" defaultValue={active.confidence ?? ""}><option value="">Any</option><option>high</option><option>medium</option><option>low</option></select></label>
      <label>Source<input name="source" defaultValue={active.source ?? ""} placeholder="weekly-scan" maxLength={80} /></label>
      <label>Search<input name="q" defaultValue={active.q ?? ""} maxLength={120} /></label>
      <label>Sort<select name="sort" defaultValue={active.sort}><option value="score">Score</option><option value="recent">Most recently seen</option></select></label>
      <button>Apply</button>
    </form>

    {loadError && <p className={styles.error} role="alert">{ERRORS[loadError] ?? ERRORS.queue_unavailable} The queue was not loaded; this is not an empty queue.</p>}
    {listing && <>
      <p className={styles.meta}>{listing.total} matching · showing {listing.items.length ? `${listing.offset + 1}–${listing.offset + listing.items.length}` : "none"}</p>
      {!listing.items.length && <p>No leads match these filters.</p>}
      <div className={styles.list}>{listing.items.map((item) => <ItemCard key={item.id} item={item} back={back} />)}</div>
      <p className={styles.pager}>
        {listing.offset > 0 && <Link href={withParams({ offset: String(Math.max(0, listing.offset - 50)) })}>Previous</Link>}
        {listing.has_more && <Link href={withParams({ offset: String(listing.offset + 50) })}>Next</Link>}
      </p>
      <section className={styles.scans}><h2>Recent scans</h2>
        {!listing.scans.length && <p>No scans delivered yet.</p>}
        <ul>{listing.scans.map((scan) => <li key={String(scan.id)}>
          <strong>{String(scan.scan_key)}</strong> · {String(scan.mode)} · received {String(scan.received_at).slice(0, 16).replace("T", " ")} UTC · {String(scan.item_count)} leads ({String(scan.added)} new, {String(scan.updated)} updated, {String(scan.unchanged)} unchanged)
          {Array.isArray(scan.coverage) && scan.coverage.length > 0 && <ul className={styles.coverage}>{(scan.coverage as Array<Record<string, unknown>>).map((entry, i) =>
            <li key={i}>{String(entry.channel)}: {String(entry.status)}, {String(entry.items)} items{entry.note ? ` — ${String(entry.note)}` : ""}</li>)}</ul>}
        </li>)}</ul>
      </section>
    </>}
  </main></>;
}
