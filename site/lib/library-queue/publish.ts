import type { LibraryCandidate, LibraryKind, LibraryTarget, QueueItem } from "./schema";

/**
 * What approval produces. Mirrors the reference flow (approve = selection gate,
 * export, then a separate verified fulfillment): approval never edits library
 * files. It yields a draft entry for the right file plus a GitHub issue body that
 * a person or agent completes, verifies and lands as a normal PR.
 */
export type PublishArtifact = {
  target: LibraryTarget;
  files: string[];
  entry: Record<string, unknown> | null;
  needs_verification: string[];
  handoff: "discoveries" | null;
  issue_title: string;
  issue_body: string;
  generated_at: string;
};

export const TARGET_INFO: Record<LibraryTarget, { label: string; files: string[]; how: string }> = {
  catalog: { label: "Catalog (boards and devices)", files: ["catalog-candidates.json"],
    how: "Add the draft to catalog-candidates.json, verify every field against the linked sources, then promote it to catalog.json and site/catalog.json." },
  "community-builds": { label: "Community builds", files: ["community-builds.json", "site/community-builds.json"],
    how: "Complete the draft (hardware, difficulty, license, evidence, safety notes) and add it to both mirrored community-builds.json files." },
  "build-guides": { label: "Build guides", files: [],
    how: "Guides are hand-built pages. Open an issue to scope a guide; do not add a data entry until the guide exists." },
  "re-examples": { label: "Reverse-engineering examples", files: ["reverse-engineering-examples.json", "site/reverse-engineering-examples.json"],
    how: "Hand the source to /admin/discoveries. The existing discovery pipeline researches the draft, resolves evidence claims and opens the data PR." },
  "firmware-playbooks": { label: "Firmware playbooks", files: ["firmware-playbooks.json", "site/firmware-playbooks.json"],
    how: "Playbooks need exact identifiers, backup, recovery and risk fields. Complete and verify all of them before adding the entry to both mirrored files." },
  uses: { label: "Uses (agent and Muse hardware use cases)", files: [],
    how: "No data file exists for use cases yet. Open an issue; it may become a guide, an idea, or a design_ideas entry on an existing record." },
  software: { label: "Software and tools (proposed section)", files: [],
    how: "There is no software section yet. Open an issue; collect approved tools until the section is designed." },
};

export function slugId(title: string): string {
  return title.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || "untitled";
}

/** Reviewer edits layered over the scanner's evidence. Evidence itself is never rewritten. */
export function effectiveCandidate(item: Pick<QueueItem, "candidate" | "edits" | "kind" | "library_target" | "title">): LibraryCandidate {
  const candidate = item.candidate as unknown as LibraryCandidate;
  return {
    ...candidate,
    title: item.edits.title ?? item.title ?? candidate.title,
    summary: item.edits.summary ?? candidate.summary,
    why_fits: item.edits.why_fits ?? candidate.why_fits,
    kind: item.edits.kind ?? item.kind ?? candidate.kind,
    library_target: item.edits.library_target ?? item.library_target ?? candidate.library_target,
  };
}

function firstUrl(candidate: LibraryCandidate, ...roles: string[]): string | null {
  for (const role of roles) { const hit = candidate.urls.find((url) => url.role === role); if (hit) return hit.url; }
  return null;
}
function sourceKind(role: string): string {
  return role === "repo" ? "repo" : role === "docs" || role === "product" ? "primary_docs" : role === "video" ? "video" : role === "post" ? "social_post" : "guide";
}
/** Only sensors map to a known catalog category without review; everything else stays unknown. */
function catalogCategory(kind: LibraryKind): string | null {
  return kind === "sensor" ? "sensor" : null;
}

function draftEntry(candidate: LibraryCandidate, today: string): { entry: Record<string, unknown> | null; needs: string[] } {
  const id = slugId(candidate.title);
  const repo = firstUrl(candidate, "repo");
  const docs = firstUrl(candidate, "docs");
  const product = firstUrl(candidate, "product", "campaign");
  switch (candidate.library_target) {
    case "catalog":
      return { entry: {
        id, name: candidate.title, category: catalogCategory(candidate.kind), idea_fit_tags: candidate.topics.slice(0, 6),
        hack_difficulty: null, brick_risk: null, brick_provenance: "community-reported", last_verified: today,
        firmware_links: [repo, docs].filter(Boolean), community_size_bucket: null,
        ...(product ? { buy_url: product } : {}), notes: candidate.summary,
      }, needs: ["category", "idea_fit_tags", "hack_difficulty", "brick_risk", "community_size_bucket", "notes (rewrite from primary sources; add a dated price only if read from the seller)"] };
    case "community-builds":
      return { entry: {
        id, kind: "community_build", title: candidate.title, summary: candidate.summary, needs: [], tags: candidate.topics.slice(0, 8),
        keywords: [], keywords_ja: [], project_url: repo ?? product, docs_url: docs, license: null, evidence: null,
        safety_notes: [], hardware: [], difficulty: null, skills: [], est_cost_usd: null, cost_note: "", last_activity: null,
        community: null, checked_at: today,
      }, needs: ["needs", "keywords", "keywords_ja", "license", "evidence", "safety_notes", "hardware", "difficulty", "skills", "est_cost_usd (only from a cited source)", "last_activity", "community"] };
    case "re-examples":
      return { entry: {
        id, title: candidate.title, device_name: null, exact_models: [], category: null, summary: candidate.summary, outcome: null,
        method: null, evidence: null, reproducibility: null, catalog_device_ids: [], tags: candidate.topics.slice(0, 8), design_ideas: [],
        risk_level: null, warnings: [],
        sources: candidate.urls.map((url) => ({ label: url.role, url: url.url, kind: sourceKind(url.role), checked_at: url.checked_at })),
        last_verified: today,
      }, needs: ["device_name", "exact_models", "category", "outcome", "method", "evidence", "reproducibility", "risk_level", "warnings", "design_ideas"] };
    case "firmware-playbooks":
      return { entry: {
        id, device_id: null, family: null, title: candidate.title, summary: candidate.summary, tags: candidate.topics.slice(0, 8),
        sources: candidate.urls.filter((url) => url.role !== "post").map((url) => ({ label: url.role, url: url.url, kind: url.role === "repo" ? "repo" : "official_docs" })),
        last_verified: today,
      }, needs: ["device_id", "family", "intervention", "compatibility", "targets", "project_health", "prerequisites", "backup", "recovery", "risks",
        "capabilities_before", "capabilities_after", "cloud_dependency_after", "steps", "validation", "proprietary_artifacts_policy", "destructive_action", "confirmation_prompt"] };
    default:
      return { entry: null, needs: [] };
  }
}

function engagementLine(candidate: LibraryCandidate): string {
  const engagement = candidate.source_post?.engagement;
  if (!engagement) return "not reported";
  const parts = [
    engagement.likes === null ? null : `${engagement.likes} ${engagement.basis === "github-api" ? "stars" : "likes"}`, engagement.reposts === null ? null : `${engagement.reposts} reposts`,
    engagement.views === null ? null : `${engagement.views} views`,
  ].filter(Boolean);
  return parts.length ? `${parts.join(", ")} (${engagement.basis}, read ${engagement.captured_at}; not re-counted)` : "not reported";
}

export function buildPublishArtifact(item: Pick<QueueItem, "candidate" | "edits" | "kind" | "library_target" | "title" | "note" | "id">, now: Date): PublishArtifact {
  const candidate = effectiveCandidate(item);
  const today = now.toISOString().slice(0, 10);
  const info = TARGET_INFO[candidate.library_target];
  const { entry, needs } = draftEntry(candidate, today);
  const handoff = candidate.library_target === "re-examples" ? "discoveries" as const : null;
  const lines = [
    `**Library target:** ${info.label}${info.files.length ? ` (${info.files.map((file) => "`" + file + "`").join(", ")})` : " (no data file yet)"}`,
    `**Kind:** ${candidate.kind} · **Confidence:** ${candidate.confidence} · **Queue source:** ${candidate.source}`,
    "",
    candidate.summary,
    "",
    `**Why it fits hackshop:** ${candidate.why_fits}`,
    "",
    "**Verified links** (resolved with curl at scan time):",
    ...candidate.urls.map((url) => `- ${url.role}: ${url.url} (HTTP ${url.http_status}, ${url.checked_at})`),
    ...(candidate.source_post ? ["", `**Source post:** ${candidate.source_post.url}${candidate.source_post.author ? ` by ${candidate.source_post.author}` : ""} · engagement ${engagementLine(candidate)}`] : []),
    ...(candidate.unknowns.length ? ["", "**Still unknown:**", ...candidate.unknowns.map((u) => `- ${u}`)] : []),
    ...(item.note ? ["", "**Reviewer note:**", item.note] : []),
    "",
    "**How to publish:** " + info.how,
    ...(needs.length ? ["", "**Fields to verify before merging:** " + needs.join(", ")] : []),
    ...(entry ? ["", "Draft entry (incomplete by design; nulls are unknowns, never guesses):", "", "```json", JSON.stringify(entry, null, 2), "```"] : []),
    "",
    `Queue item: ${item.id}. Approval selects this lead; it is not verification, a merged PR or a live listing.`,
  ];
  return {
    target: candidate.library_target, files: info.files, entry, needs_verification: needs, handoff,
    issue_title: `Library addition: ${candidate.title}`.slice(0, 200), issue_body: lines.join("\n"), generated_at: now.toISOString(),
  };
}
