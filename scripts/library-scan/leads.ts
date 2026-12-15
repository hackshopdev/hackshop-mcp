import type { LibraryIndex } from "../../site/lib/library-queue/dedupe.js";
import type { Confidence, Engagement, LibraryCandidate as Candidate, LibraryKind, LibraryTarget, UrlRole } from "../../site/lib/library-queue/schema.js";
import { dedupe, schema, score } from "./shared.js";

const { canonicalUrl, dedupeKeyFor, groupByAliases, matchLibrary } = dedupe;
const { scoreCandidate } = score;
const { DEFAULT_TARGET, LibraryCandidate, PublicHttpsUrl } = schema;
import type { UrlCheck } from "./verify.js";

/** A lead before verification: whatever a source reported, nothing trusted yet. */
export type RawLead = {
  title: string;
  kind?: LibraryKind | null;
  library_target?: LibraryTarget | null;
  summary: string;
  why_fits?: string | null;
  links: Array<{ url: string; role?: UrlRole | null }>;
  post?: { url: string; author: string | null; posted_at: string | null; engagement: Engagement | null } | null;
  channel: string;
  query_id?: string | null;
  confidence: Confidence;
  source: string;
  topics?: string[];
  unknowns?: string[];
  why_note?: string | null;
};

const KIND_RULES: Array<[LibraryKind, RegExp]> = [
  ["reverse_engineering", /\b(reverse[- ]engineer\w*|jailbr\w+|root(ed|ing)? (an?|the|my)|local control|replacement pcb|custom pcb for|cloud-free|de-cloud\w*|hack(ed|ing) (an?|the|my))\b/i],
  ["robot", /\b(robot\w*|robotic arm|servo\w*|rover|lerobot|humanoid|so-?arm)\b/i],
  ["firmware", /\b(firmware|esphome|tasmota|openwrt|valetudo|flash(ing)? (the|a))\b/i],
  ["sensor", /\b(sensor|thermal camera|mmwave|lidar|imu|air quality|wearable|goggles|smart glasses|radar)\b/i],
  ["use_case", /\b(claude|mcp server|ai agent|agentic|muse)\b/i],
  ["board", /\b(dev(elopment)? ?(board|kit)|devkit|module|sbc|single[- ]board|esp32[-\w]*|rp2350|rp2040|soc|carrier board|compute module)\b/i],
  ["software", /\b(sdk|library|framework|simulator|flasher|imager|release|toolchain|ide|app)\b/i],
];

export function classifyKind(text: string): LibraryKind {
  for (const [kind, pattern] of KIND_RULES) if (pattern.test(text)) return kind;
  return "build";
}

export function inferRole(url: string): UrlRole {
  let host = ""; let path = "";
  try { const u = new URL(url); host = u.hostname.replace(/^www\./, ""); path = u.pathname.toLowerCase(); } catch { return "other"; }
  if ((host === "x.com" || host === "twitter.com") && /\/status\/\d+/.test(path)) return "post";
  if (host === "github.com" || host === "gitlab.com" || host === "codeberg.org" || host === "huggingface.co" && path.split("/").length > 2 && !path.startsWith("/blog")) return "repo";
  if (/^(docs|wiki|developer|learn)\./.test(host) || /readthedocs|gitbook/.test(host) || /\/(docs?|wiki|documentation|getting[_-]started)(\/|$)/.test(path)) return "docs";
  if (/kickstarter\.com|crowdsupply\.com|indiegogo\.com|makuake\.com|campaign/.test(host + path)) return "campaign";
  if (/youtube\.com|youtu\.be|vimeo\.com/.test(host)) return "video";
  if (/cnx-software|hackaday|hackster|tomshardware|theverge|liliputing|\/blog/.test(host + path)) return "article";
  if (/^(shop|store)\./.test(host) || /\/(products?|shop|store)\//.test(path) || /\.html?$/.test(path)) return "product";
  return "other";
}

export type BuildResult = {
  candidates: Candidate[];
  skipped_in_library: Array<{ title: string; reason: string }>;
  dropped: Array<{ title: string; reason: string }>;
  unresolved_urls: Array<{ url: string; status: number | null; title: string }>;
};

/**
 * Verify, dedupe, merge and score raw leads into queue candidates.
 * - every URL must resolve with curl (2xx after redirects); unresolved URLs are dropped and reported
 * - a lead with no resolving primary URL and no resolving source post is dropped
 * - engagement is copied as reported; nothing is estimated
 */
export function buildCandidates(leads: RawLead[], checks: Map<string, UrlCheck>, index: LibraryIndex, now: Date,
  options: { keepLibraryMatches?: boolean } = {}): BuildResult {
  const today = now.toISOString().slice(0, 10);
  const result: BuildResult = { candidates: [], skipped_in_library: [], dropped: [], unresolved_urls: [] };
  type Prepared = { lead: RawLead; urls: Array<{ url: string; role: UrlRole; http_status: number; checked_at: string }>; post: RawLead["post"]; key: string; aliases: string[] };
  const prepared: Prepared[] = [];

  for (const lead of leads) {
    const urls: Prepared["urls"] = [];
    const seen = new Set<string>();
    for (const link of lead.links) {
      const check = checks.get(link.url);
      if (!check?.ok || !check.final_url) { result.unresolved_urls.push({ url: link.url, status: check?.status ?? null, title: lead.title }); continue; }
      const final = check.final_url;
      if (!PublicHttpsUrl.safeParse(final).success) { result.unresolved_urls.push({ url: link.url, status: check.status, title: lead.title }); continue; }
      const role = link.role && link.role !== "other" && !(link.role === "product" && inferRole(final) === "repo") ? link.role : inferRole(final);
      // The lead's own post is carried in source_post; other verified posts stay as corroborating links.
      if (role === "post" && lead.post && canonicalUrl(lead.post.url) === canonicalUrl(final)) continue;
      const canonical = canonicalUrl(final) ?? final;
      if (seen.has(canonical)) continue;
      seen.add(canonical);
      urls.push({ url: final, role, http_status: check.status!, checked_at: today });
    }
    let post = lead.post ?? null;
    if (post) {
      const check = checks.get(post.url);
      if (!check?.ok) { result.unresolved_urls.push({ url: post.url, status: check?.status ?? null, title: lead.title }); post = null; }
    }
    if (post && !urls.length) {
      // A verified post is still evidence; keep it as the only link so the reviewer can open it.
      urls.push({ url: post.url, role: "post", http_status: checks.get(post.url)!.status!, checked_at: today });
    }
    if (!urls.length) { result.dropped.push({ title: lead.title, reason: "no URL resolved with curl" }); continue; }
    const { key, aliases } = dedupeKeyFor({ title: lead.title, urls, post_url: post?.url ?? null });
    prepared.push({ lead, urls, post, key, aliases });
  }

  for (const group of groupByAliases(prepared)) {
    const rank = { high: 0, medium: 1, low: 2 } as const;
    const ordered = [...group].sort((a, b) => rank[a.lead.confidence] - rank[b.lead.confidence] || b.urls.length - a.urls.length);
    const best = ordered[0]!;
    const urls = new Map<string, Prepared["urls"][number]>();
    for (const entry of ordered) for (const url of entry.urls) { const c = canonicalUrl(url.url) ?? url.url; if (!urls.has(c)) urls.set(c, url); }
    const posts = ordered.map((entry) => entry.post).filter((post): post is NonNullable<RawLead["post"]> => !!post);
    const weight = (p: NonNullable<RawLead["post"]>) => (p.engagement?.likes ?? -1) + 2 * (p.engagement?.reposts ?? 0);
    const post = posts.sort((a, b) => weight(b) - weight(a))[0] ?? null;
    const chosenPost = post ? canonicalUrl(post.url) : null;
    const allUrls = [...urls.values()].filter((url) => !chosenPost || canonicalUrl(url.url) !== chosenPost)
      .sort((a, b) => (a.role === "post" ? 1 : 0) - (b.role === "post" ? 1 : 0)).slice(0, 12);
    if (!allUrls.length && post) allUrls.push({ url: post.url, role: "post", http_status: checks.get(post.url)!.status!, checked_at: today });
    const kind = best.lead.kind ?? classifyKind(`${best.lead.title} ${best.lead.summary}`);
    const aliases = [...new Set(ordered.flatMap((entry) => entry.aliases))].slice(0, 40);
    const key = best.key;
    if (!aliases.includes(key)) aliases.unshift(key);
    const match = matchLibrary({ title: best.lead.title, urls: allUrls, source_post: post }, index);
    if (match.matched) {
      result.skipped_in_library.push({ title: best.lead.title, reason: match.reason });
      if (!options.keepLibraryMatches) continue;
    }
    const libraryNote = match.matched ? [`Possibly already in the library: ${match.reason}`] : [];
    const channels = new Set(ordered.map((entry) => entry.lead.channel));
    const seenIn = ordered.map((entry) => ({ channel: entry.lead.channel, query_id: entry.lead.query_id ?? null, note: entry.lead.why_note ?? null }))
      .filter((entry, i, all) => all.findIndex((other) => other.channel === entry.channel && other.query_id === entry.query_id) === i).slice(0, 12);
    const confidence = best.lead.confidence;
    const summary = best.lead.summary.slice(0, 1200);
    const { score, breakdown } = scoreCandidate({
      kind, title: best.lead.title, summary, confidence, urls: allUrls,
      engagement: post?.engagement ?? null, posted_at: post?.posted_at ?? null, independent_sources: channels.size,
    }, now);
    const candidate = LibraryCandidate.safeParse({
      dedupe_key: key, aliases, title: best.lead.title.slice(0, 200), kind, library_target: best.lead.library_target ?? DEFAULT_TARGET[kind], summary,
      why_fits: (best.lead.why_fits || `Matches the ${kind.replace("_", " ")} lane of the hackshop library.`).slice(0, 800),
      urls: allUrls, source_post: post ? { url: canonicalPostUrl(post.url), author: post.author, posted_at: post.posted_at, engagement: post.engagement } : null,
      seen_in: seenIn, source: best.lead.source, confidence,
      topics: [...new Set(ordered.flatMap((entry) => entry.lead.topics ?? []))].slice(0, 12),
      unknowns: [...new Set([...libraryNote, ...ordered.flatMap((entry) => entry.lead.unknowns ?? [])])].slice(0, 12),
      score, score_breakdown: breakdown,
    });
    if (!candidate.success) { result.dropped.push({ title: best.lead.title, reason: "schema: " + candidate.error.issues[0]?.message }); continue; }
    result.candidates.push(candidate.data);
  }
  result.candidates.sort((a, b) => b.score - a.score);
  return result;
}

/** x.com status URLs keep the author handle when present; twitter.com is normalized to x.com. */
export function canonicalPostUrl(url: string): string {
  const match = url.match(/^https:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)/);
  return match ? `https://x.com/${match[1]}/status/${match[2]}` : url;
}
