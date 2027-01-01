import { z } from "zod";
import { NEED_VALUES, type CoreContext, type Need } from "./types.js";

/**
 * Build guides and community builds Hackshop can point people to.
 *
 * Two kinds of entries share one shape so matching is data-only:
 * - `hackshop_guide`: Hackshop's own interactive guides. They are digital
 *   prototypes (designed and simulated in 3D, not physically built), or say
 *   in `evidence` how else they were checked.
 * - `community_build`: third-party open-source projects. Hackshop has not
 *   built or tested them; `project_url`, `license`, `evidence` and
 *   `safety_notes` are required.
 *
 * Entries come from build-guides.json (and any further entry files loaded into
 * CoreContext.buildGuides). Adding an entry needs no code change.
 */

const Keyword = z.string().trim().min(1).max(80);

const BaseEntry = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  title: z.string().min(1).max(120),
  subject: z.string().min(1).max(120).optional(),
  summary: z.string().min(1).max(400),
  /** Site-relative ("/guides/...") or absolute URL of the page to open. */
  url: z.string().min(1).max(500).optional(),
  device_ids: z.array(z.string().min(1)).default([]),
  needs: z.array(z.enum(NEED_VALUES)).default([]),
  tags: z.array(z.string().min(1)).default([]),
  /** English keywords and phrases, matched on word boundaries. */
  keywords: z.array(Keyword).min(1),
  /** Japanese keywords, matched as substrings. */
  keywords_ja: z.array(Keyword).default([]),
  /**
   * Ideas containing any of these are about something else (a drone is not a
   * pan-tilt camera), so the entry is left out even if a keyword matches.
   */
  exclude_keywords: z.array(Keyword).default([]),
});

export const HackshopGuideEntry = BaseEntry.extend({
  kind: z.literal("hackshop_guide"),
  url: z.string().min(1).max(500),
  status: z.literal("digital_prototype"),
  /**
   * What was checked, for guides proven some other way than a 3D simulation
   * (firmware that compiles and passes host tests, say). Replaces the default note.
   */
  evidence: z.string().min(1).max(200).optional(),
});

const HttpsUrl = z.string().url().max(500).refine((value) => value.startsWith("https://"), "Must be an https link");

/**
 * A full setup: which software runs on which hardware, the install steps and
 * real examples. Every step, pairing and problem names the page it came from.
 * Japanese text is in site/lib/community/setups-ja.ts.
 */
export const BuildSetup = z.object({
  result: z.string().min(1).max(400),
  software: z.array(z.object({ name: z.string().min(1).max(120), role: z.string().min(1).max(160), url: HttpsUrl })).min(1),
  pairings: z.array(z.object({
    hardware: z.string().min(1).max(240),
    software: z.string().min(1).max(200),
    result: z.string().min(1).max(300),
    /** project: the project's own docs say it. owner: someone else shows it working. */
    shown_by: z.enum(["project", "owner"]),
    source_url: HttpsUrl,
  })).min(1),
  steps: z.array(z.object({ text: z.string().min(1).max(500), source_url: HttpsUrl })).min(3),
  problems: z.array(z.object({ text: z.string().min(1).max(400), source_url: HttpsUrl })),
  examples: z.array(z.object({
    title: z.string().min(1).max(160),
    by: z.string().min(1).max(80),
    url: HttpsUrl,
    kind: z.enum(["video", "photos", "write-up", "code"]),
    /** True when the project's own maker or seller published it. */
    by_maker: z.boolean(),
    shows: z.string().min(1).max(300),
  })),
});
export type BuildSetup = z.infer<typeof BuildSetup>;

export const CommunityBuildEntry = BaseEntry.extend({
  kind: z.literal("community_build"),
  project_url: z.string().url(),
  license: z.string().min(1).max(120),
  /** How well the project is documented or reproduced, in a few words. */
  evidence: z.string().min(1).max(400),
  safety_notes: z.array(z.string().min(1).max(400)),
  status: z.literal("community_project").default("community_project"),
  // Optional display fields, copied into results as given.
  docs_url: z.string().url().optional(),
  hardware: z.array(z.object({ name: z.string().min(1).max(200), role: z.string().min(1).max(80) })).optional(),
  /** 1 = beginner, 5 = expert. */
  difficulty: z.number().int().min(1).max(5).optional(),
  skills: z.array(z.string().min(1).max(80)).optional(),
  /** Low and high estimate in USD, or null when no figure was checked. */
  est_cost_usd: z.tuple([z.number().nonnegative(), z.number().nonnegative()]).nullable().optional(),
  cost_note: z.string().min(1).max(400).nullable().optional(),
  /** Date of the last commit or release seen (YYYY-MM-DD). */
  last_activity: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  /** Rough community size: small, medium or large. */
  community: z.string().min(1).max(40).optional(),
  /** Date Hackshop last checked the project page (YYYY-MM-DD). */
  checked_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  setup: BuildSetup.optional(),
});

export const BuildGuideEntry = z.discriminatedUnion("kind", [HackshopGuideEntry, CommunityBuildEntry]);
export type BuildGuideEntry = z.infer<typeof BuildGuideEntry>;
export type BuildGuideKind = BuildGuideEntry["kind"];

export const BuildGuideCatalog = z.array(BuildGuideEntry).superRefine((entries, ctx) => {
  const seen = new Set<string>();
  entries.forEach((entry, index) => {
    if (seen.has(entry.id)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, "id"], message: `Duplicate build guide id "${entry.id}"` });
    }
    seen.add(entry.id);
  });
});

export const DIGITAL_PROTOTYPE_NOTE =
  "Digital prototype: designed and simulated in 3D by Hackshop, not physically built or tested.";
export const COMMUNITY_BUILD_NOTE =
  "Community project: not built or tested by Hackshop. Check the project's own docs, license and safety notes before you start.";

export interface BuildGuideResult {
  id: string;
  kind: BuildGuideKind;
  title: string;
  subject: string | null;
  summary: string;
  url: string;
  /** True for Hackshop's digital-prototype guides. */
  prototype: boolean;
  /** Always false today: no listed build has been physically built and tested by Hackshop. */
  tested_by_hackshop: false;
  status: "digital_prototype" | "community_project";
  note: string;
  device_ids: string[];
  project_url?: string;
  license?: string;
  evidence?: string;
  safety_notes?: string[];
  docs_url?: string;
  hardware?: { name: string; role: string }[];
  difficulty?: number;
  skills?: string[];
  est_cost_usd?: [number, number] | null;
  cost_note?: string | null;
  last_activity?: string | null;
  community?: string;
  checked_at?: string;
  /** Hackshop's page with the full setup, when there is one. */
  setup_url?: string;
  /** Optional interactive assembly simulations on find_build_guides results. */
  studio_url?: string;
  studio_url_ja?: string;
  /** Only on the top find_build_guides matches; everything else gives setup_url, to stay short. */
  setup?: BuildSetup;
  /** Keywords that matched the idea or query; empty when listing everything. */
  matched: string[];
}

const KIND_ORDER: Record<BuildGuideKind, number> = { hackshop_guide: 0, community_build: 1 };

/**
 * Matches `keyword` in `text`: word boundaries for ASCII, substring for
 * Japanese and other scripts. A non-ASCII keyword with spaces ("ドローン 自作")
 * matches when every part appears, since Japanese text has no spaces.
 */
export function keywordMatch(text: string, keyword: string): boolean {
  const lowered = keyword.toLowerCase();
  if (/[^\x00-\x7f]/.test(lowered)) {
    const haystack = text.toLowerCase();
    return lowered.split(/\s+/).filter(Boolean).every((part) => haystack.includes(part));
  }
  const escaped = lowered
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(text);
}

function excluded(entry: BuildGuideEntry, text: string): boolean {
  return entry.exclude_keywords.some((keyword) => keywordMatch(text, keyword));
}

function matchedKeywords(entry: BuildGuideEntry, text: string): string[] {
  if (excluded(entry, text)) return [];
  return [...entry.keywords, ...entry.keywords_ja].filter((keyword) => keywordMatch(text, keyword));
}

function keywordWeight(keyword: string): number {
  // Phrases are more specific than single words.
  return /[^\x00-\x7f]/.test(keyword) ? 1 + Math.min(2, Math.floor(keyword.length / 4)) : keyword.trim().split(/\s+/).length;
}

/** Hackshop's page for a community build with a full setup. */
export const communitySetupPath = (id: string): string => `/community/builds/${id}`;

interface Scored {
  entry: BuildGuideEntry;
  index: number;
  score: number;
  matched: string[];
}

function rank(a: Scored, b: Scored): number {
  return b.score - a.score || KIND_ORDER[a.entry.kind] - KIND_ORDER[b.entry.kind] || a.index - b.index;
}

/**
 * Build guides that match a free-text idea, most relevant first. Only entries
 * with at least one keyword hit are returned; the entry's `needs` add a small
 * bonus when they overlap the planner's inferred needs. On equal score,
 * Hackshop guides come before community builds.
 */
export function matchBuildGuides(
  idea: string,
  entries: readonly BuildGuideEntry[],
  options: { needs?: readonly Need[]; limit?: number; siteUrl: string },
): BuildGuideResult[] {
  if (!idea.trim()) return [];
  const needs = new Set(options.needs ?? []);
  return entries
    .map((entry, index): Scored => {
      const matched = matchedKeywords(entry, idea);
      const base = matched.reduce((sum, keyword) => sum + keywordWeight(keyword), 0);
      const bonus = base > 0 ? entry.needs.filter((need) => needs.has(need)).length * 0.5 : 0;
      return { entry, index, score: base + bonus, matched };
    })
    .filter((scored) => scored.score > 0)
    .sort(rank)
    .slice(0, options.limit ?? 3)
    .map((scored) => {
      const result = buildGuideResult(scored.entry, options.siteUrl, scored.matched);
      delete result.setup;
      return result;
    });
}

export function buildGuideResult(entry: BuildGuideEntry, siteUrl: string, matched: string[] = []): BuildGuideResult {
  const base = siteUrl.replace(/\/+$/, "");
  const rawUrl = entry.url ?? (entry.kind === "community_build" ? entry.project_url : "");
  const url = rawUrl.startsWith("/") ? `${base}${rawUrl}` : rawUrl;
  const common = {
    id: entry.id,
    kind: entry.kind,
    title: entry.title,
    subject: entry.subject ?? null,
    summary: entry.summary,
    url,
    tested_by_hackshop: false as const,
    device_ids: entry.device_ids,
    matched,
  };
  if (entry.kind === "hackshop_guide") {
    if (entry.evidence) {
      return { ...common, prototype: true, status: "digital_prototype", note: `Digital prototype: ${entry.evidence}.`, evidence: entry.evidence };
    }
    return { ...common, prototype: true, status: "digital_prototype", note: DIGITAL_PROTOTYPE_NOTE };
  }
  return {
    ...common,
    prototype: false,
    status: "community_project",
    note: COMMUNITY_BUILD_NOTE,
    project_url: entry.project_url,
    license: entry.license,
    evidence: entry.evidence,
    safety_notes: entry.safety_notes,
    ...(entry.docs_url !== undefined && { docs_url: entry.docs_url }),
    ...(entry.hardware !== undefined && { hardware: entry.hardware }),
    ...(entry.difficulty !== undefined && { difficulty: entry.difficulty }),
    ...(entry.skills !== undefined && { skills: entry.skills }),
    ...(entry.est_cost_usd !== undefined && { est_cost_usd: entry.est_cost_usd }),
    ...(entry.cost_note !== undefined && { cost_note: entry.cost_note }),
    ...(entry.last_activity !== undefined && { last_activity: entry.last_activity }),
    ...(entry.community !== undefined && { community: entry.community }),
    ...(entry.checked_at !== undefined && { checked_at: entry.checked_at }),
    ...(entry.setup !== undefined && { setup_url: `${base}${communitySetupPath(entry.id)}`, setup: entry.setup }),
  };
}

export const findBuildGuidesInput = z.object({
  query: z.string().max(2000).default(""),
  kind: z.enum(["hackshop_guide", "community_build"]).optional(),
  limit: z.number().int().min(1).max(50).default(10),
});

export type FindBuildGuidesInput = z.infer<typeof findBuildGuidesInput>;

// Keep editorial choices out of the ranked build catalog and its proof labels.
// The npm package runs independently of the site. The tests check both editions.
const COMPARISONS = {
  "reuse-an-echo": ["What can you do with an old Echo?", "古いEchoを再利用するには？", "#speaker-test"],
  "calendar-displays": ["Where should your family calendar live?", "家族のカレンダーをどこに表示する？", "#sample"],
  "print-your-calendar": ["How to print your morning calendar", "朝の予定を印刷するには？", "#sample"],
  "muse-assistant": ["Which devices can run a Muse assistant?", "Muse対応機器の選び方", "#reply-desk"],
} as const;

type ComparisonSlug = keyof typeof COMPARISONS;

function comparisonLinks(query: string, site: string) {
  const text = query.normalize("NFKC").toLowerCase().replace(/\s+/g, " ");
  const topics: ComparisonSlug[] = [];
  // A support question about an existing board is a different job.
  if (/\b(?:firmware|flash(?:ing)?|drivers?|pinouts?|debug|troubleshoot\w*|errors?|fix|reset|repair|wrong|won['’]t|doesn['’]t|not working)\b/.test(text)
      || /ファーム|書き込|書込|ピン配置|エラー|不具合|故障|起動しない|動かない|できない/.test(text)) return [];

  const choice = /\b(?:which|what|choose|choosing|pick|picking|recommend\w*|compare|comparing|comparison|options|best|compatible|supported)\b/.test(text)
    || /どの|どんな|どれ|選び|選ぶ|比べ|比較|おすすめ|対応|使える|動かせる|動く|載せられる/.test(text);
  const device = /\b(?:devices?|boards?|hardware|gadgets?)\b|機器|端末|機種|ボード|デバイス|ハードウェア/;
  const choosingDevice = choice && device.test(text);
  // 予定 is also used to say someone plans to buy a device (購入予定).
  const calendar = /\b(?:calendars?|schedules?|agendas?)\b|カレンダー?|スケジュール|予定[表を]|(?:^|\s|の)予定/;
  const software = /\b(?:api|sync|software|widget|css|html|react|javascript|python|sheets|settings)\b|同期|設定|ウィジェット/;
  const otherPrinting = /\b(?:3d[ -]?print\w*|print jobs?|maintenance)\b|3dプリン/;
  if (calendar.test(text) && !software.test(text) && !otherPrinting.test(text)) {
    const printing = /\b(?:print(?:ing|ers?|outs?)?|paper copy|on paper|receipt roll)\b|印刷|プリント|プリンター?|紙に(?:出|する|したい)/.test(text);
    const display = /\b(?:displays?|displaying|screens?)\b|表示|ディスプレイ|映したい/;
    const placement = /\b(?:fridge|refrigerator|wall|kitchen|e-?ink|e-?paper|tablet|ipad)\b|冷蔵庫|壁掛け|キッチン|電子ペーパー|タブレット/;
    const where = /\bwhere\b.{0,60}\b(?:put|live|place|hang|show|mount)\b|どこに.{0,20}(?:置|貼|出す)/;
    if (printing) topics.push("print-your-calendar");
    if (!/\b(?:app|outlook)\b|アプリ/.test(text)
        && (display.test(text) || (!printing && (placement.test(text) || where.test(text) || choosingDevice)))) {
      topics.push("calendar-displays");
    }
  }
  const runWhere = /\b(?:what|where) (?:can|could|should|would) (?:i |we )?(?:run|install|put|use)\b|(?:どこ|何)に(?:載せ|入れ)|何で(?:使え|動く)/;
  if (/\bmuse\b|ミューズ/.test(text) && (choosingDevice || runWhere.test(text))) {
    topics.push("muse-assistant");
  }
  // A room echo or microphone echo is not an Amazon device.
  const echo = /\becho\b|エコー(?:ドット|ショー)/.test(text);
  const reuse = /\b(?:reuse|repurpose|old|bluetooth|home assistant)\b|古い|再利用|活用|スピーカー|ホームアシスタント/.test(text);
  const acoustic = /\b(?:cancel\w*|suppress\w*|remov\w*|reverb|delay|reduce)\b|を消|除去|キャンセル/.test(text);
  if (echo && reuse && !acoustic) topics.push("reuse-an-echo");
  return topics.map(slug => {
    const [title, title_ja, anchor] = COMPARISONS[slug];
    const page_url = site + "/use-cases/" + slug;
    const page_url_ja = site + "/ja/use-cases/" + slug;
    return {
      slug, title, title_ja, page_url, page_url_ja,
      sample_url: page_url + anchor, sample_url_ja: page_url_ja + anchor,
      markdown_url: page_url + "/guide.md", markdown_url_ja: page_url_ja + "/guide.md",
    };
  });
}

// Only these four guide pages currently have a Studio assembly entry point.
const STUDIO_ASSEMBLIES = new Map([
  ["tracking-camera", "assemble"],
  ["voice-assistant", "voice-assistant/1"],
  ["camera-rover", "camera-rover/1"],
  ["twin-arm-table", "twin-arm-table/1"],
]);

export interface FindBuildGuidesOutput {
  total: number;
  returned: number;
  matches: BuildGuideResult[];
  /** Independent reading suggestions. They never count toward matches or limit. */
  comparisons?: ReturnType<typeof comparisonLinks>;
  note: string;
}

/** How many results of a find_build_guides query include their full setup. */
const FULL_SETUPS = 2;

const STOPWORDS = new Set([
  // Reuse language describes intent. Only the device or task should match.
  // Complete curated phrases such as "old phone" still score above.
  "reuse", "repurpose", "old", "as",
  "a", "an", "and", "the", "for", "with", "that", "this", "my", "to", "of", "on", "in", "i", "it",
  "can", "make", "build", "want", "how", "use", "using", "into", "from", "you", "your", "me",
  "smart", "automatic", "system", "device", "gadget", "diy", "home", "project", "kit",
]);

/**
 * Search the build guides. An empty query lists every entry, Hackshop guides
 * first. A query scores keyword phrases first, then single words found in the
 * id, title, subject, tags and keywords. In a query of several words, an entry
 * needs a keyword match or two shared words; entries scoring under half of the
 * best match are dropped.
 */
export function findBuildGuides(
  input: FindBuildGuidesInput,
  ctx: Pick<CoreContext, "buildGuides" | "siteUrl">,
): FindBuildGuidesOutput {
  const entries = (ctx.buildGuides ?? []).filter((entry) => !input.kind || entry.kind === input.kind);
  const query = (input.query ?? "").trim();
  const limit = input.limit ?? 10;
  let scored: Scored[];
  if (!query) {
    scored = entries.map((entry, index) => ({ entry, index, score: 0, matched: [] }));
  } else {
    const words = query
      .toLowerCase()
      .split(/[^a-z0-9぀-ヿ㐀-鿿]+/)
      .filter((word) => word.length >= 2 && !STOPWORDS.has(word));
    scored = entries
      .filter((entry) => !excluded(entry, query))
      .map((entry, index): Scored => {
        const matched = matchedKeywords(entry, query);
        const haystack = [
          entry.id,
          entry.title,
          entry.subject ?? "",
          ...entry.tags,
          ...entry.device_ids,
          ...entry.keywords,
          ...entry.keywords_ja,
        ].join(" ").toLowerCase();
        const wordHits = words.filter((word) => keywordMatch(haystack, word) || keywordMatch(haystack, word.replace(/s$/, "")));
        // One stray shared word ("camera", "screen") isn't enough in a longer query.
        const enough = matched.length > 0 || wordHits.length >= Math.min(2, words.length);
        const score = enough ? matched.reduce((sum, keyword) => sum + 2 * keywordWeight(keyword), 0) + wordHits.length : 0;
        return { entry, index, score, matched: [...new Set([...matched, ...wordHits])] };
      })
      .filter((item) => item.score > 0);
    // Keep the clearly relevant ones: a stray shared word shouldn't list every guide.
    const top = Math.max(0, ...scored.map((item) => item.score));
    scored = scored.filter((item) => item.score * 2 >= top);
  }
  scored.sort(rank);
  const site = ctx.siteUrl.replace(/\/+$/, "");
  const comparisons = query && !input.kind ? comparisonLinks(query, site) : [];
  // The steps and examples are long, so only the best answers to a query carry them.
  const matches = scored.slice(0, limit).map((item, index) => {
    const result = buildGuideResult(item.entry, ctx.siteUrl, item.matched);
    if (!query || index >= FULL_SETUPS) delete result.setup;
    const assembly = STUDIO_ASSEMBLIES.get(result.id);
    if (assembly && result.kind === "hackshop_guide" && result.url === site + "/guides/" + result.id) {
      result.studio_url = site + "/studio#" + assembly;
      result.studio_url_ja = site + "/ja/studio#" + assembly;
    }
    return result;
  });
  return {
    total: scored.length,
    returned: matches.length,
    matches,
    ...(comparisons.length > 0 && { comparisons }),
    note: `${DIGITAL_PROTOTYPE_NOTE} ${COMMUNITY_BUILD_NOTE}`,
  };
}
