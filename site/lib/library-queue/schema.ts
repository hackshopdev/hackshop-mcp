import { z } from "zod";

/**
 * Library queue contract. A weekly scan (local launchd + Grok CLI, feeds, GitHub)
 * proposes leads; a reviewer approves, rejects, snoozes or edits them. Nothing in
 * this queue is published automatically: approval produces a draft entry and a
 * GitHub issue body for the matching library file.
 */

const text = (max: number) => z.string().trim().max(max);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** A date (YYYY-MM-DD) or a zoned ISO timestamp. Never invent a time for a date-only source. */
export const DateOrTimestamp = z.string().refine(
  (value) => ISO_DATE.test(value) || z.string().datetime({ offset: true }).safeParse(value).success,
  "expected YYYY-MM-DD or an ISO timestamp with offset",
);

export const LIBRARY_KINDS = ["board", "build", "robot", "reverse_engineering", "firmware", "sensor", "software", "use_case"] as const;
export const LibraryKind = z.enum(LIBRARY_KINDS);
export type LibraryKind = z.infer<typeof LibraryKind>;

export const LIBRARY_TARGETS = ["catalog", "community-builds", "build-guides", "re-examples", "firmware-playbooks", "uses", "software"] as const;
export const LibraryTarget = z.enum(LIBRARY_TARGETS);
export type LibraryTarget = z.infer<typeof LibraryTarget>;

/** Default library destination for each kind. Reviewers can override per item. */
export const DEFAULT_TARGET: Record<LibraryKind, LibraryTarget> = {
  board: "catalog",
  sensor: "catalog",
  robot: "catalog",
  build: "community-builds",
  reverse_engineering: "re-examples",
  firmware: "firmware-playbooks",
  software: "software",
  use_case: "uses",
};

export const Confidence = z.enum(["high", "medium", "low"]);
export type Confidence = z.infer<typeof Confidence>;

/** Public HTTPS URL without credentials, ports, private hosts or secret-looking query keys. */
export const PublicHttpsUrl = z.string().max(2048).refine((value) => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    if (!host.includes(".") || /^\d+(?:\.\d+){3}$/.test(host) || host.includes(":")) return false;
    if (/(^|\.)(localhost|local|internal|test|invalid)$/.test(host)) return false;
    for (const key of url.searchParams.keys()) {
      if (/^(token|key|api_?key|secret|password|auth|sig|signature|session|access_token)$/i.test(key)) return false;
    }
    return true;
  } catch { return false; }
}, "a public HTTPS URL without credentials is required");

export const UrlRole = z.enum(["product", "docs", "repo", "article", "post", "campaign", "video", "other"]);
export type UrlRole = z.infer<typeof UrlRole>;

/** A URL that the scanner fetched with curl and saw resolve (2xx after redirects). */
export const VerifiedUrl = z.object({
  url: PublicHttpsUrl,
  role: UrlRole,
  http_status: z.number().int().min(200).max(299),
  checked_at: z.string().regex(ISO_DATE),
}).strict();
export type VerifiedUrl = z.infer<typeof VerifiedUrl>;

/**
 * Engagement exactly as a tool or person reported it. Missing numbers stay null, never zero.
 * `basis` records who read the numbers; they are never independently re-counted.
 */
export const Engagement = z.object({
  likes: z.number().int().min(0).nullable(),
  reposts: z.number().int().min(0).nullable(),
  replies: z.number().int().min(0).nullable().default(null),
  views: z.number().int().min(0).nullable().default(null),
  captured_at: DateOrTimestamp,
  basis: z.enum(["grok-x-tool", "owner-review", "github-api"]),
}).strict();
export type Engagement = z.infer<typeof Engagement>;

export const SourcePost = z.object({
  url: PublicHttpsUrl,
  author: text(120).nullable().default(null),
  posted_at: DateOrTimestamp.nullable().default(null),
  engagement: Engagement.nullable().default(null),
}).strict();
export type SourcePost = z.infer<typeof SourcePost>;

export const SeenIn = z.object({
  channel: text(80).min(1),          // e.g. "grok-x", "feed:cnx-software", "github:topic-esp32", "owner-review"
  query_id: text(80).nullable().default(null),
  note: text(300).nullable().default(null),
}).strict();

export const DEDUPE_KEY = /^(url|x|title):[a-z0-9._~:/?=&%+-]{2,290}$/;

/** One proposed library addition, as produced by the scanner or a seed file. */
export const LibraryCandidate = z.object({
  dedupe_key: z.string().regex(DEDUPE_KEY),
  aliases: z.array(z.string().regex(DEDUPE_KEY)).min(1).max(40),
  title: text(200).min(3),
  kind: LibraryKind,
  library_target: LibraryTarget,
  summary: text(1200).min(10),
  why_fits: text(800).min(10),
  urls: z.array(VerifiedUrl).min(1).max(12),
  source_post: SourcePost.nullable().default(null),
  seen_in: z.array(SeenIn).min(1).max(12),
  source: text(80).min(1),           // provenance label, e.g. "weekly-scan" or "owner-review-2026-12-15"
  confidence: Confidence,
  topics: z.array(text(60)).max(12).default([]),
  unknowns: z.array(text(300)).max(12).default([]),
  score: z.number().int().min(0).max(100),
  score_breakdown: z.record(z.number()).default({}),
}).strict().superRefine((candidate, ctx) => {
  if (!candidate.aliases.includes(candidate.dedupe_key))
    ctx.addIssue({ code: "custom", message: "aliases must include the dedupe key", path: ["aliases"] });
  if (JSON.stringify(candidate).length > 24000)
    ctx.addIssue({ code: "custom", message: "candidate exceeds 24 KB" });
  if (candidate.source_post && !/^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+$/.test(candidate.source_post.url) &&
      !/^https:\/\/github\.com\//.test(candidate.source_post.url))
    ctx.addIssue({ code: "custom", message: "source posts must be exact x.com status or GitHub URLs", path: ["source_post", "url"] });
});
export type LibraryCandidate = z.infer<typeof LibraryCandidate>;

export const CoverageEntry = z.object({
  channel: text(80).min(1),
  status: z.enum(["ok", "partial", "failed", "skipped"]),
  items: z.number().int().min(0),
  note: text(400).default(""),
}).strict();

export const ScanPayload = z.object({
  schema_version: z.literal(1),
  scan_key: z.string().regex(/^[a-z0-9][a-z0-9._-]{2,119}$/),
  mode: z.enum(["weekly", "manual", "seed"]),
  started_at: z.string().datetime({ offset: true }),
  finished_at: z.string().datetime({ offset: true }),
  coverage: z.array(CoverageEntry).max(60).default([]),
  items: z.array(LibraryCandidate).max(200),
}).strict().superRefine((scan, ctx) => {
  const keys = new Set<string>();
  for (const item of scan.items) {
    if (keys.has(item.dedupe_key)) ctx.addIssue({ code: "custom", message: `duplicate dedupe key ${item.dedupe_key}` });
    keys.add(item.dedupe_key);
  }
});
export type ScanPayload = z.infer<typeof ScanPayload>;

export const QueueStatus = z.enum(["pending", "approved", "rejected", "snoozed", "published"]);
export type QueueStatus = z.infer<typeof QueueStatus>;

/** Reviewer overrides. The original scanner evidence is kept unchanged next to them. */
export const ItemEdits = z.object({
  title: text(200).min(3).optional(),
  summary: text(1200).min(10).optional(),
  why_fits: text(800).min(10).optional(),
  kind: LibraryKind.optional(),
  library_target: LibraryTarget.optional(),
}).strict();
export type ItemEdits = z.infer<typeof ItemEdits>;

export const QueueItem = z.object({
  id: z.string().uuid(),
  dedupe_key: z.string(),
  aliases: z.array(z.string()),
  kind: LibraryKind,
  library_target: LibraryTarget,
  title: z.string(),
  candidate: z.record(z.unknown()),
  content_hash: z.string(),
  edits: ItemEdits.default({}),
  source: z.string(),
  confidence: Confidence,
  score: z.number().int(),
  status: QueueStatus,
  snoozed_until: z.string().nullable(),
  note: z.string(),
  version: z.number().int().min(1),
  publish_artifact: z.record(z.unknown()).nullable(),
  decided_by: z.string().nullable(),
  decided_at: z.string().nullable(),
  first_seen_at: z.string(),
  last_seen_at: z.string(),
  seen_count: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
}).passthrough();
export type QueueItem = z.infer<typeof QueueItem>;

export const ListFilter = z.object({
  status: z.enum(["pending", "approved", "rejected", "snoozed", "published", "all"]).default("pending"),
  kind: LibraryKind.optional(),
  library_target: LibraryTarget.optional(),
  confidence: Confidence.optional(),
  source: text(80).optional(),
  q: text(120).optional(),
  sort: z.enum(["score", "recent"]).default("score"),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
}).strict();
export type ListFilter = z.infer<typeof ListFilter>;

const version = z.number().int().min(1);
export const ReviewAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve"), version }).strict(),
  z.object({ action: z.literal("reject"), version, reason: text(600).optional() }).strict(),
  z.object({ action: z.literal("snooze"), version, days: z.union([z.literal(7), z.literal(30), z.literal(90)]).optional(),
    until: z.string().regex(ISO_DATE).optional() }).strict(),
  z.object({ action: z.literal("edit"), version, edits: ItemEdits }).strict(),
  z.object({ action: z.literal("note"), version, note: text(4000) }).strict(),
  z.object({ action: z.literal("reopen"), version }).strict(),
  z.object({ action: z.literal("mark_published"), version,
    pr_url: PublicHttpsUrl.refine((url) => /^https:\/\/github\.com\/hackshopdev\/hackshop-mcp\/(pull|issues)\/\d+$/.test(url),
      "must be a hackshop-mcp GitHub PR or issue").optional() }).strict(),
  z.object({ action: z.literal("handoff"), version }).strict(),
]).superRefine((input, ctx) => {
  if (input.action === "snooze" && (input.days === undefined) === (input.until === undefined))
    ctx.addIssue({ code: "custom", message: "snooze needs exactly one of days or until" });
  if (input.action === "edit" && Object.keys(input.edits).length === 0)
    ctx.addIssue({ code: "custom", message: "edit needs at least one field" });
});
export type ReviewAction = z.infer<typeof ReviewAction>;
