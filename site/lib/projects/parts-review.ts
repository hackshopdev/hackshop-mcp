import type { BuildPlanPart } from "../build-plan/types";
import type { PartStatus } from "./types";

export type ReviewPart = Pick<BuildPlanPart, "id" | "kind" | "name" | "qty" | "required">;

/** Use the current plan as the inventory of required items. A saved draft may
 * predate a new part or still contain retired parts. Orders never imply receipt. */
export function reviewParts(parts: readonly ReviewPart[], statuses: Record<string, PartStatus>) {
  let required = 0, have = 0, ordered = 0;
  const missing = new Set<string>();
  let board: ReviewPart | undefined;
  for (const part of parts) {
    if (!part.required) continue;
    required += part.qty;
    if (part.kind === "board" && part.qty === 1) board = part;
    const state = statuses[part.id];
    if (state === "have") have += part.qty;
    else if (state === "ordered") ordered += part.qty;
    else missing.add(part.id);
  }
  return { required, have, ordered, board, missing };
}
