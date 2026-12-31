import type { WallItem, WallTag } from "./types";

export const matches = (item: Pick<WallItem, "tags">, on: readonly WallTag[]) => on.every((tag) => item.tags.includes(tag));

/** Turns a filter on or off. One that would leave an empty wall replaces the others instead. */
export function toggle(items: readonly Pick<WallItem, "tags">[], on: readonly WallTag[], tag: WallTag): WallTag[] {
  if (on.includes(tag)) return on.filter((other) => other !== tag);
  const next = [...on, tag];
  return items.some((item) => matches(item, next)) ? next : [tag];
}

/** Filters from a shared link such as /gadgets?show=epaper,cheap. */
export function readFilters(search: string, known: readonly WallTag[], items: readonly Pick<WallItem, "tags">[]): WallTag[] {
  const asked = (new URLSearchParams(search).get("show") ?? "").split(",");
  const on = known.filter((tag) => asked.includes(tag));
  return items.some((item) => matches(item, on)) ? on : [];
}
