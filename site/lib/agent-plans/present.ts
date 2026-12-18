// The "Recently planned with agents" feed on /kits: pure helpers for the
// anonymous plan records (see supabase/migrations/20261215230100_agent_plans.sql).
// Client safe. Every field is a fixed enum or a catalog id; there is no
// free text anywhere in a record.

export const PLAN_TOOLS = ["plan_gadget", "get_build_plan"] as const;
export const PLAN_USE_SLUGS = [
  "fridge-calendar",
  "desk-buddy",
  "ai-charm",
  "muse-stopwatch",
  "claude-lamp",
  "push-to-talk-remote",
  "old-echo-muse-speaker",
] as const;
export const PLAN_SIZES = ["pocket", "desk", "wall", "hidden"] as const;
export const PLAN_INTERACTIONS = ["voice", "touch", "light-button"] as const;
export const PLAN_SENSING = ["camera", "air-quality", "none"] as const;
export const PLAN_BUDGETS = ["under-25", "under-50", "under-100", "no-limit"] as const;

export type PlanTool = (typeof PLAN_TOOLS)[number];
export type PlanUseSlug = (typeof PLAN_USE_SLUGS)[number];
export type PlanSize = (typeof PLAN_SIZES)[number];
export type PlanInteraction = (typeof PLAN_INTERACTIONS)[number];
export type PlanSensing = (typeof PLAN_SENSING)[number];
export type PlanBudget = (typeof PLAN_BUDGETS)[number];

/** What gets stored for one plan. Nothing else is ever written. */
export interface AgentPlanRecord {
  tool: PlanTool;
  device_id: string;
  use_slug: PlanUseSlug | null;
  size: PlanSize | null;
  interaction: PlanInteraction | null;
  sensing: PlanSensing | null;
  budget: PlanBudget | null;
}

/** One feed row from recent_agent_plans(): repeats collapsed with a count. */
export interface AgentPlanRow extends AgentPlanRecord {
  last_at: string;
  plan_count: number;
}

export const DEVICE_ID_RE = /^[a-z0-9][a-z0-9-]{0,99}$/;

export function oneOf<T extends string>(values: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (values as readonly string[]).includes(value) ? (value as T) : null;
}

const USE_LABELS: Record<PlanUseSlug, string> = {
  "fridge-calendar": "a family calendar for the fridge",
  "desk-buddy": "a desk buddy to talk to",
  "ai-charm": "an AI keychain charm",
  "muse-stopwatch": "a Muse stopwatch for the pocket",
  "claude-lamp": "a desk light that signals when Claude needs you",
  "push-to-talk-remote": "a push-to-talk remote",
  "old-echo-muse-speaker": "an old Echo turned into a Muse speaker",
};

const SIZE_WORDS: Record<PlanSize, string> = {
  pocket: "pocket-sized",
  desk: "desk",
  wall: "wall",
  hidden: "tucked-away",
};

const INTERACTION_WORDS: Record<PlanInteraction, string> = {
  voice: "voice",
  touch: "touchscreen",
  "light-button": "light-and-button",
};

const SENSING_WORDS: Record<PlanSensing, string | null> = {
  camera: "with a camera",
  "air-quality": "that senses air quality",
  none: null,
};

const BUDGET_WORDS: Record<PlanBudget, string | null> = {
  "under-25": "under $25",
  "under-50": "under $50",
  "under-100": "under $100",
  "no-limit": null,
};

function article(phrase: string): string {
  return /^[aeiou]/i.test(phrase) ? `an ${phrase}` : `a ${phrase}`;
}

/** "An agent planned a pocket-sized voice gadget, under $50". The board name follows in the UI. */
export function agentPlanSentence(row: AgentPlanRecord): string {
  if (row.tool === "get_build_plan" && !row.use_slug && !row.size && !row.interaction && !row.sensing && !row.budget) {
    return "An agent pulled up the build plan";
  }
  let what: string;
  if (row.use_slug) {
    what = USE_LABELS[row.use_slug];
  } else {
    const words = [row.size ? SIZE_WORDS[row.size] : null, row.interaction ? INTERACTION_WORDS[row.interaction] : null, "gadget"]
      .filter(Boolean)
      .join(" ");
    const sensing = row.sensing ? SENSING_WORDS[row.sensing] : null;
    what = article(sensing ? `${words} ${sensing}` : words);
  }
  const budget = row.budget ? BUDGET_WORDS[row.budget] : null;
  return `An agent planned ${what}${budget ? `, ${budget}` : ""}`;
}

/** "planned 3 times", or null for a single plan. */
export function planCountLabel(count: number): string | null {
  return count > 1 ? `planned ${count} times` : null;
}

/** "today", "yesterday", "3 days ago" (UTC calendar days; no exact times). */
export function relativeDay(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return "recently";
  const day = (date: Date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const days = Math.round((day(now) - day(then)) / 86_400_000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

export function buildPagePath(deviceId: string): string {
  return `/build/${deviceId}`;
}
