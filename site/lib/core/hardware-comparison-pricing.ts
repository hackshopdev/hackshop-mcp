// Keep the client-side calculation independent from the catalog and offer tables.
// Ownership is an explicit, temporary selection, never a change to saved stock.
import type { DirectoryText } from "./directory.js";

export type ComparisonPart = {
  part_id: string;
  /** Scoped to this exact model. The bare directory ID is sufficient for the board. */
  ownership_key: string;
  name: DirectoryText;
  quantity: number;
  required: boolean;
  owned: boolean;
  /** Price per unit. A checked range keeps its upper bound separate. */
  price_usd: number | null;
  max_price_usd: number | null;
  price_kind: "seller" | "estimate" | "unknown";
  /** An unavailable listing is evidence of price only, never an offer to buy. */
  unavailable: boolean;
  unavailable_reason: "out_of_stock" | "end_of_life" | null;
  stock_checked: string | null;
  /** Exact package, where one seller offers multiple options. */
  variant: string | null;
  /** A new kit may already supply this part. State what still needs a check. */
  in_box: DirectoryText | null;
  checked: string | null;
  source: string | null;
  japan: {
    seller: string;
    product: string;
    price_jpy: number;
    in_stock: boolean;
    checked: string;
    source: string;
  } | null;
};

type ComparisonBasis = {
  device_id: string;
  support: "build" | "reference";
  /** A board-only listing cannot establish the cost of a complete build. */
  scope: "listed_parts" | "device_only" | "reference";
  check: DirectoryText;
  check_source: string | null;
  setup_time: DirectoryText | null;
  items: ComparisonPart[];
};
export type HardwareComparison = ComparisonBasis & {
  required_missing: number;
  /** Missing items with no usable quote, including sold-out listings. */
  unpriced_missing: number;
  known_subtotal_usd: number | null;
  estimated_total_usd: number | null;
  estimated_max_total_usd: number | null;
  japan_unpriced_missing: number;
  japan_known_subtotal_jpy: number | null;
  japan_estimated_total_jpy: number | null;
  japan_estimated_max_total_jpy: number | null;
};

/** All amounts exclude shipping. USD estimates exclude tax. Japanese seller prices
 * include tax and only offers in stock at the recorded check enter the sum.
 * Missing items never contribute a zero. Optional items never enter the estimate.
 */
export function applyOwnership(data: ComparisonBasis, owned: readonly string[]): HardwareComparison {
  const existing = new Set(owned);
  const items = data.items.map(part => ({ ...part, owned: existing.has(part.ownership_key) }));
  const buyingKit = !existing.has(data.device_id);
  let missing = 0, unknown = 0, unknownJp = 0, cents = 0, maxCents = 0, yen = 0, maxYen = 0;
  for (const part of items) {
    if (part.owned || !part.required) continue;
    missing += part.quantity;
    if (part.price_usd == null || part.unavailable) {
      unknown += part.quantity;
    } else {
      // A new package may already have a working cable. Quote both outcomes,
      // never silently charge for a duplicate. Existing owners know what they lack.
      if (!part.in_box || !buyingKit) cents += part.quantity * Math.round(part.price_usd * 100);
      maxCents += part.quantity * Math.round((part.max_price_usd ?? part.price_usd) * 100);
    }
    if (part.japan?.in_stock) {
      // The same box contents apply to the exact Japanese kit. An included
      // lead is only a potential replacement cost, in either currency.
      const amount = part.quantity * part.japan.price_jpy;
      if (!part.in_box || !buyingKit) yen += amount;
      maxYen += amount;
    } else unknownJp += part.quantity;
  }
  const plan = data.scope === "listed_parts";
  const total = plan && !unknown ? cents / 100 : null;
  const totalJpy = plan && !unknownJp ? yen : null;
  return {
    ...data, items,
    required_missing: missing,
    unpriced_missing: unknown,
    known_subtotal_usd: unknown && (unknown === missing || !cents) ? null : cents / 100,
    estimated_total_usd: total,
    estimated_max_total_usd: total != null && cents < maxCents ? maxCents / 100 : null,
    japan_unpriced_missing: unknownJp,
    japan_known_subtotal_jpy: unknownJp && (unknownJp === missing || !yen) ? null : yen,
    japan_estimated_total_jpy: totalJpy,
    japan_estimated_max_total_jpy: totalJpy != null && yen < maxYen ? maxYen : null,
  };
}
