import "server-only";
import { createClient } from "@supabase/supabase-js";
import { timingSafeEqual } from "node:crypto";
import { hashDiscoveryRecord } from "../discoveries/hash";
import { intakeDiscovery } from "../discoveries/store";
import { candidateContentHash, handoffUrl, prepareReview, ReviewError } from "./actions";
import { QueueItem, type ListFilter, type ReviewAction, type ScanPayload } from "./schema";

/**
 * Library queue storage. Same hackshop Supabase project, service credential and
 * RLS posture as the discovery inbox: tables and RPCs are service-only, and
 * authorization happens in the server routes (Clerk reviewer allowlist or the
 * dedicated ingest-only token).
 */
export class LibraryQueueError extends Error {
  constructor(public code: string, public status = 503) { super(code); }
}

function client() {
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://gcmrtdevzgwvhdzromda.supabase.co";
  if (!key) throw new LibraryQueueError("queue_unavailable");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) },
  });
}

async function rpc(name: string, params: Record<string, unknown>) {
  let result;
  try { result = await client().rpc(name, params); } catch (error) {
    if (error instanceof LibraryQueueError) throw error;
    throw new LibraryQueueError("queue_unavailable");
  }
  if (result.error) {
    const message = result.error.message ?? "";
    for (const code of ["stale_item", "invalid_transition", "scan_conflict", "capacity_reached"]) if (message.includes(code)) throw new LibraryQueueError(code, 409);
    if (message.includes("not_found")) throw new LibraryQueueError("not_found", 404);
    if (message.includes("invalid_input")) throw new LibraryQueueError("invalid_input", 400);
    throw new LibraryQueueError("queue_unavailable");
  }
  if (result.data === null || result.data === undefined) throw new LibraryQueueError("queue_unavailable");
  return result.data as Record<string, any>;
}

export type QueueListing = {
  items: QueueItem[]; total: number; offset: number; has_more: boolean;
  counts: Record<string, number>; scans: Array<Record<string, unknown>>;
};

export async function listLibraryQueue(filter: ListFilter): Promise<QueueListing> {
  const data = await rpc("library_queue_list", { p_filter: filter });
  try {
    return {
      items: (data.items ?? []).map((row: unknown) => QueueItem.parse(row)),
      total: Number(data.total ?? 0), offset: Number(data.offset ?? 0), has_more: Boolean(data.has_more),
      counts: data.counts ?? {}, scans: data.scans ?? [],
    };
  } catch { throw new LibraryQueueError("queue_unavailable"); }
}

export async function getLibraryItem(id: string): Promise<QueueItem> {
  const data = await rpc("library_queue_item", { p_id: id });
  if (!data.item) throw new LibraryQueueError("not_found", 404);
  return QueueItem.parse(data.item);
}

/** Apply one reviewer action. Stale versions and invalid transitions fail closed with 409. */
export async function reviewLibraryItem(id: string, reviewer: string, input: ReviewAction, now = new Date()): Promise<QueueItem> {
  const item = await getLibraryItem(id);
  let prepared: Record<string, unknown>;
  try { prepared = prepareReview(item, input, now); } catch (error) {
    if (error instanceof ReviewError) throw new LibraryQueueError(error.code, error.status);
    throw error;
  }
  if (input.action === "handoff") {
    const url = handoffUrl(item);
    if (!url) throw new LibraryQueueError("handoff_unsupported", 422);
    const discovery = await intakeDiscovery(url, reviewer).catch(() => { throw new LibraryQueueError("handoff_failed", 503); });
    prepared = { ...prepared, discovery_id: discovery.id, discovery_url: url };
  }
  const data = await rpc("library_queue_review", { p_id: id, p_actor: reviewer, p_input: prepared });
  return QueueItem.parse(data.item);
}

/** Store one scan delivery. The same scan key with identical content is a duplicate; changed content is a conflict. */
export async function ingestLibraryScan(scan: ScanPayload) {
  const items = scan.items.map((candidate) => ({
    dedupe_key: candidate.dedupe_key, aliases: candidate.aliases, kind: candidate.kind, library_target: candidate.library_target,
    title: candidate.title, source: candidate.source, confidence: candidate.confidence, score: candidate.score,
    content_hash: candidateContentHash(candidate), candidate,
  }));
  return rpc("library_queue_ingest", {
    p_scan: { scan_key: scan.scan_key, mode: scan.mode, started_at: scan.started_at, finished_at: scan.finished_at,
      coverage: scan.coverage, digest: hashDiscoveryRecord(scan) },
    p_items: items,
  });
}

export async function exportApproved(): Promise<{ items: QueueItem[] }> {
  const data = await rpc("library_queue_export", {});
  const rows: unknown[] = Array.isArray(data.items) ? data.items : [];
  return { items: rows.map((row) => QueueItem.parse(row)) };
}

/** Bearer check for the ingest-only token. It can deliver scans; it cannot read the queue or decide. */
export function requireLibraryIngest(request: Request): Response | null {
  const expected = process.env.LIBRARY_QUEUE_INGEST_TOKEN;
  const json = (error: string, status: number) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
  if (!expected || expected.length < 32) return json("ingest_unconfigured", 503);
  if (expected === process.env.DISCOVERY_WORKER_TOKEN) return json("ingest_unconfigured", 503);
  const supplied = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1] ?? "";
  const a = Buffer.from(expected); const b = Buffer.from(supplied);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return json("unauthorized", 401);
  return null;
}

export function libraryQueueErrorResponse(error: unknown): Response {
  const headers = { "Cache-Control": "no-store" };
  if (error instanceof LibraryQueueError) return Response.json({ error: error.code }, { status: error.status, headers });
  if (error instanceof Error && ["invalid_json", "body_too_large"].includes(error.message))
    return Response.json({ error: error.message }, { status: error.message === "body_too_large" ? 413 : 400, headers });
  return Response.json({ error: "queue_unavailable" }, { status: 503, headers });
}
