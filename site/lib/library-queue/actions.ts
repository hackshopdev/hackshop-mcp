import { createHash } from "node:crypto";
import { canonicalJson } from "../discoveries/hash";
import { buildPublishArtifact } from "./publish";
import type { LibraryCandidate, QueueItem, QueueStatus, ReviewAction } from "./schema";

/** Statuses each reviewer action may start from. The database RPC enforces the same table. */
export const ALLOWED_FROM: Record<ReviewAction["action"], QueueStatus[]> = {
  approve: ["pending", "snoozed"],
  reject: ["pending", "snoozed", "approved"],
  snooze: ["pending", "snoozed"],
  edit: ["pending", "snoozed", "approved", "rejected"],
  note: ["pending", "snoozed", "approved", "rejected", "published"],
  reopen: ["approved", "rejected", "snoozed"],
  mark_published: ["approved"],
  handoff: ["pending", "snoozed", "approved"],
};

export class ReviewError extends Error {
  constructor(public code: "invalid_transition" | "stale_item" | "invalid_input" | "handoff_unsupported", public status = 409) { super(code); }
}

/** Evidence hash used to detect a changed lead. Volatile check dates do not count as a change. */
export function candidateContentHash(candidate: LibraryCandidate): string {
  const stable = {
    ...candidate,
    urls: candidate.urls.map(({ url, role }) => ({ url, role })),
    source_post: candidate.source_post ? { ...candidate.source_post, engagement: candidate.source_post.engagement
      ? { likes: candidate.source_post.engagement.likes, reposts: candidate.source_post.engagement.reposts } : null } : null,
    score: undefined, score_breakdown: undefined, seen_in: undefined,
  };
  return createHash("sha256").update(canonicalJson(stable)).digest("hex");
}

function addDays(now: Date, days: number): string {
  return new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Validate a reviewer action against the current item and build the RPC input.
 * Approval attaches the generated publish artifact so the exact reviewed
 * version and its draft are stored together.
 */
export function prepareReview(item: QueueItem, input: ReviewAction, now: Date): Record<string, unknown> {
  if (input.version !== item.version) throw new ReviewError("stale_item");
  if (!ALLOWED_FROM[input.action].includes(item.status)) throw new ReviewError("invalid_transition");
  switch (input.action) {
    case "approve":
      return { action: "approve", version: input.version, publish_artifact: buildPublishArtifact(item, now) };
    case "snooze": {
      const until = input.until ?? addDays(now, input.days!);
      const today = now.toISOString().slice(0, 10);
      if (until <= today || until > addDays(now, 366)) throw new ReviewError("invalid_input", 422);
      return { action: "snooze", version: input.version, until };
    }
    case "edit":
      return { action: "edit", version: input.version, edits: { ...item.edits, ...input.edits } };
    case "handoff": {
      const target = item.edits.library_target ?? item.library_target;
      if (target !== "re-examples") throw new ReviewError("handoff_unsupported", 422);
      return { action: "handoff", version: input.version };
    }
    default:
      return { ...input };
  }
}

/** The best URL to hand to the discovery intake: the primary source, never a social post when a page exists. */
export function handoffUrl(item: QueueItem): string | null {
  const candidate = item.candidate as unknown as LibraryCandidate;
  const order = ["repo", "docs", "product", "article", "campaign", "video", "other", "post"];
  const urls = [...(candidate.urls ?? [])].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
  return urls[0]?.url ?? candidate.source_post?.url ?? null;
}
