import type { KitEntry, KitHeader } from "./types";

// Pure helpers shared by the kit pages, API and tests. Client safe.

export const SITE_URL = "https://www.hackshop.dev";

/** Kit titles, part names and summaries come from Markdown supplied by a builder. */
export function kitStructuredData(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function kitPath(slug: string): string {
  return `/kits/${slug}`;
}

export function kitUrl(slug: string): string {
  return `${SITE_URL}${kitPath(slug)}`;
}

export function kitMdUrl(slug: string): string {
  return `${kitUrl(slug)}/kit.md`;
}

export type KitModerationAction = "approve" | "hide";

export function isModerationAction(value: unknown): value is KitModerationAction {
  return value === "approve" || value === "hide";
}

export function moderateUrl(id: string, token: string, action: KitModerationAction): string {
  const params = new URLSearchParams({ id, token, action });
  return `${SITE_URL}/api/kits/moderate?${params.toString()}`;
}

function usd(value: number): string {
  return `$${value.toLocaleString("en-US", { maximumFractionDigits: value < 100 && !Number.isInteger(value) ? 2 : 0 })}`;
}

/** "$320–900" or "$45". */
export function costLabel(header: Pick<KitHeader, "cost_usd">): string {
  const { min, max } = header.cost_usd;
  if (min === max) return usd(min);
  return `${usd(min)}–${usd(max).replace("$", "")}`;
}

export function formatUsd(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** Newest first: dated kits by date, then undated seeds by title. Ties on slug. */
export function sortKits(entries: ReadonlyArray<KitEntry>): KitEntry[] {
  return [...entries].sort((a, b) => {
    const at = a.published_at ? Date.parse(a.published_at) : Number.NEGATIVE_INFINITY;
    const bt = b.published_at ? Date.parse(b.published_at) : Number.NEGATIVE_INFINITY;
    if (at !== bt) return bt - at;
    const title = a.kit.header.title.localeCompare(b.kit.header.title);
    return title !== 0 ? title : a.slug.localeCompare(b.slug);
  });
}

export function madeByLabel(header: Pick<KitHeader, "made_by">): string {
  return header.made_by?.trim() || "A Hackshop builder";
}
