import type { Confidence, Engagement, LibraryKind, UrlRole } from "./schema";

/**
 * Transparent 0-100 ranking for the review queue. It orders leads for a human;
 * it is not evidence of quality, compatibility or popularity. Every component is
 * stored in score_breakdown so the reviewer can see why an item ranks where it does.
 */
export const KIND_WEIGHT: Record<LibraryKind, number> = {
  reverse_engineering: 22, board: 20, robot: 20, use_case: 18, firmware: 18, build: 16, sensor: 14, software: 12,
};

/** Themes hackshop covers: agent bodies, local control, ESP32/Linux boards, voice, displays, robots. */
const THEMES: Array<[string, RegExp]> = [
  ["agent", /\b(agent|agentic|mcp|claude|muse|llm|vibe[- ]?coding|ai[- ]assisted)\b/i],
  ["esp32", /\besp32|esphome\b/i],
  ["local-control", /\b(local[- ]control|reverse[- ]engineer|jailbreak|root(ed|ing)?|custom firmware|open[- ]source firmware|home assistant|replacement pcb)\b/i],
  ["voice", /\b(voice|speech|microphone|mic array|wake word)\b/i],
  ["display", /\b(display|amoled|e-?paper|e-?ink|lcd|screen)\b/i],
  ["robot", /\b(robot|robotic|servo|arm|rover|lerobot|ros ?2)\b/i],
  ["sensing", /\b(sensor|thermal|mmwave|camera|imu|lidar)\b/i],
  ["open-hardware", /\b(open[- ]source|open hardware|github|cad|bom)\b/i],
];

export type ScoreInput = {
  kind: LibraryKind;
  title: string;
  summary: string;
  confidence: Confidence;
  urls: Array<{ role: UrlRole }>;
  engagement: Engagement | null;
  posted_at: string | null;
  independent_sources: number;
};

export function engagementPoints(engagement: Engagement | null): number {
  if (!engagement || (engagement.likes === null && engagement.reposts === null)) return 0;
  const weighted = (engagement.likes ?? 0) + 2 * (engagement.reposts ?? 0);
  return Math.min(20, Math.round((Math.log10(weighted + 1) / 3) * 20));
}

export function recencyPoints(postedAt: string | null, now: Date): number {
  if (!postedAt) return 0;
  const time = Date.parse(postedAt.length === 10 ? postedAt + "T12:00:00Z" : postedAt);
  if (Number.isNaN(time)) return 0;
  const days = (now.getTime() - time) / 86_400_000;
  if (days < -2) return 0; // future-dated input is not trusted
  if (days <= 7) return 10;
  if (days <= 30) return 6;
  if (days <= 90) return 3;
  return 0;
}

export function scoreCandidate(input: ScoreInput, now: Date): { score: number; breakdown: Record<string, number> } {
  const text = `${input.title} ${input.summary}`;
  const themes = THEMES.filter(([, pattern]) => pattern.test(text)).length;
  const roles = new Set(input.urls.map((url) => url.role));
  const breakdown: Record<string, number> = {
    kind: KIND_WEIGHT[input.kind],
    themes: Math.min(20, themes * 5),
    engagement: engagementPoints(input.engagement),
    primary_source: roles.has("product") || roles.has("repo") || roles.has("docs") ? 15 : roles.has("campaign") ? 10 : 0,
    corroboration: Math.min(10, Math.max(0, input.independent_sources - 1) * 5),
    recency: recencyPoints(input.posted_at, now),
    confidence: input.confidence === "high" ? 5 : input.confidence === "low" ? -15 : 0,
  };
  const total = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  return { score: Math.max(0, Math.min(100, Math.round(total))), breakdown };
}
