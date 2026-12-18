// Shared types and limits for hackshop-kit/1 (see public/kits/format.md).
// Client safe: the submit form validates in the browser with the same rules.

export const KIT_FORMAT = "hackshop-kit/1";

export const KIT_CATEGORIES = ["home", "desk", "kitchen", "garden", "wearable", "workshop", "other"] as const;
export const KIT_DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export const KIT_STATUSES = ["running", "prototype", "idea"] as const;

export type KitCategory = (typeof KIT_CATEGORIES)[number];
export type KitDifficulty = (typeof KIT_DIFFICULTIES)[number];
export type KitStatus = (typeof KIT_STATUSES)[number];

/** Limits from format.md, plus caps for fields the format leaves open. */
export const KIT_LIMITS = {
  /** Whole kit.md, matching the database check. */
  kitChars: 60_000,
  headerChars: 20_000,
  titleMin: 4,
  titleMax: 80,
  summaryMin: 20,
  summaryMax: 240,
  buildTimeMax: 40,
  madeByMax: 40,
  partsMin: 1,
  partsMax: 40,
  accountsMax: 20,
  softwareMax: 20,
  connectionsMax: 40,
  accountCostMax: 60,
  // Not stated in the format; generous caps so one field can't swallow the page.
  partIdMax: 40,
  nameMax: 120,
  textMax: 240,
  urlMax: 500,
  freeNodeMax: 24,
  viaMax: 40,
  qtyMax: 1000,
  priceMax: 100_000,
} as const;

export interface KitPart {
  id: string;
  name: string;
  qty: number;
  price_usd?: number;
  url?: string;
  role: string;
  optional: boolean;
}

export interface KitAccount {
  name: string;
  cost: string;
  purpose: string;
  url?: string;
}

export interface KitSoftware {
  name: string;
  url?: string;
}

export interface KitConnection {
  from: string;
  to: string;
  via?: string;
}

export interface KitHeader {
  format: typeof KIT_FORMAT;
  title: string;
  summary: string;
  category: KitCategory;
  difficulty: KitDifficulty;
  build_time: string;
  status: KitStatus;
  made_by?: string;
  cost_usd: { min: number; max: number };
  source_url?: string;
  parts: KitPart[];
  accounts: KitAccount[];
  software: KitSoftware[];
  connections: KitConnection[];
}

export interface KitSection {
  /** The heading as written, e.g. "Steps". */
  heading: string;
  /** Markdown under the heading, without the heading line. */
  markdown: string;
}

export interface Kit {
  header: KitHeader;
  /** The Markdown body after the YAML header. */
  body: string;
  sections: KitSection[];
}

export interface KitIssue {
  /** Where the problem is: a header path like "parts[2].url", "body", or a section name. */
  field: string;
  message: string;
  /** 1-based line in the pasted kit.md, when known. */
  line?: number;
}

export type KitParseResult =
  | { ok: true; kit: Kit }
  | { ok: false; errors: KitIssue[] };

/** Body sections in the required order. The first four are required. */
export const KIT_SECTIONS = [
  { heading: "What it does", required: true },
  { heading: "How it works", required: true },
  { heading: "Steps", required: true },
  { heading: "Safety and privacy", required: true },
  { heading: "Wiring", required: false },
  { heading: "Build brief for your coding agent", required: false },
  { heading: "Tips", required: false },
  { heading: "Troubleshooting", required: false },
] as const;

export const CATEGORY_LABELS: Record<KitCategory, string> = {
  home: "Home",
  desk: "Desk",
  kitchen: "Kitchen",
  garden: "Garden",
  wearable: "Wearable",
  workshop: "Workshop",
  other: "Other",
};

export const DIFFICULTY_LABELS: Record<KitDifficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const STATUS_LABELS: Record<KitStatus, string> = {
  running: "In daily use",
  prototype: "Prototype",
  idea: "Idea, not built yet",
};

/** A kit as the pages show it: parsed, with where it came from. */
export interface KitEntry {
  slug: string;
  kit: Kit;
  /** The kit.md text exactly as submitted or committed. */
  markdown: string;
  source: "seed" | "community";
  /** ISO date used for newest-first ordering, or null for undated seeds. */
  published_at: string | null;
}
