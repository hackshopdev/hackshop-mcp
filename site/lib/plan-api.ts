import { isQaSession, privacyOptOut } from "./analytics-context";

// Client-side view of POST /api/plan (the plan_gadget planner). Only the
// fields the UI uses are typed here; the endpoint returns more.

export interface PlanPick {
  device_id: string;
  name: string;
  platform_id: string;
  platform_name?: string;
  support?: "official" | "possible";
  tier?: string;
  tier_label?: string;
  why: string;
  gaps: string[];
  needs_met?: string[];
  within_budget?: boolean | null;
  fits_size?: boolean | null;
  est_total_usd?: number | null;
  price_label: string | null;
  stock?: { status: "out_of_stock" | "end_of_life"; checked: string } | null;
  difficulty?: { level: string; label?: string; why?: string } | null;
  build_page_url: string;
  agent_brief_url?: string;
}

export interface PlanQuestionOption {
  label: string;
  value: string;
  needs?: string[];
  budget_usd?: number;
  size?: string;
}

export interface PlanQuestion {
  id: string;
  question: string;
  why?: string;
  options: PlanQuestionOption[];
}

/** A Hackshop build guide (digital prototype) or a third-party community build. */
export interface PlanBuildGuide {
  id: string;
  kind: "hackshop_guide" | "community_build";
  title: string;
  summary: string;
  url: string;
  prototype: boolean;
  note: string;
  /** For a Hackshop guide checked some other way than a 3D simulation. */
  evidence?: string;
  license?: string;
  difficulty?: number;
}

/** A Jetson, Hailo or Coral board: a device page, not something the planner builds. */
export interface PlanDevice {
  device_id: string;
  name: string;
  price_label: string | null;
  owned: boolean;
  url: string;
}

/** The /uses page behind a plan: chosen by the caller or matched from the idea. */
export interface PlanUseCase {
  slug: string;
  label: string;
  label_ja: string;
  matched_from: "input" | "idea";
  page_url: string;
  page_url_ja: string;
}

export interface PlanResponse {
  raspberry_pi?: import("./core/device-names").PiNotice;
  requested_board?: {
    device_id: string;
    name: string;
    selected: boolean;
    build_page_url: string;
    build_page_url_ja: string;
    stock: PlanPick["stock"];
  };
  use_case?: PlanUseCase | null;
  inferred_needs: string[];
  intake?: { complete: boolean };
  fit?: "all" | "partial" | "none" | "unknown";
  notes?: string[];
  /** Plain language for the person. Agent instructions are in agent_hints. */
  warnings?: string[];
  agent_hints?: string[];
  see_also?: { build_guides: PlanBuildGuide[]; devices?: PlanDevice[] };
  questions?: PlanQuestion[];
  picks: PlanPick[];
}

export class PlanRequestError extends Error {
  readonly reason: "input" | "rate_limit" | "server";
  constructor(status: number, message: string) {
    super(message);
    this.reason = status === 429 ? "rate_limit" : status >= 500 ? "server" : "input";
  }
}

export async function requestPlan(input: {
  idea: string;
  budget_usd?: number;
  needs?: string[];
  size?: string;
  /** Intake chip answers ({ size, interaction, sensing, budget } option values). */
  answers?: Record<string, string>;
}): Promise<PlanResponse> {
  const response = await fetch("/api/plan", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(isQaSession() ? { "X-Hackshop-QA": "1" } : {}),
      ...(privacyOptOut() ? { "X-Hackshop-Opt-Out": "1" } : {}),
    },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    let message = `Planner returned ${response.status}`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // keep the status message
    }
    throw new PlanRequestError(response.status, message);
  }
  return (await response.json()) as PlanResponse;
}

/** Stock is shown as its own label, so it isn't repeated among the missing features. */
export function featureGaps(pick: PlanPick): string[] {
  return pick.stock ? pick.gaps.filter((gap) => !/^(?:out of stock|End of life)/.test(gap)) : pick.gaps;
}

export function pathOf(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

const NEED_LABELS: Record<string, string> = {
  voice: "Voice",
  screen: "Screen",
  images: "Images",
  touch: "Touch",
  camera: "Camera",
  "air-sensors": "Air sensors",
  "e-ink": "E-paper",
  battery: "Battery",
  round: "Round screen",
  "home-tunnel": "Home network",
  "big-screen": "Big screen",
  compute: "Server power",
  linux: "Linux",
};

export function needLabel(need: string): string {
  return NEED_LABELS[need] ?? need;
}
