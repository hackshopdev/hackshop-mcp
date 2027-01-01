import { partNameJa } from "@/app/(en)/tools/_components/UtilitiesParts";
import { amazonQueryFor, sellerCapacity, sellerSelection } from "../build-plan/buy-links";
import type { BuildPlan } from "../build-plan/types";
import { amazonJapanSearch, japaneseDate, japanesePartSellersFor, japaneseSellersFor, yen, type JapaneseSeller, type JapanesePartSeller } from "../japanese-sellers";

export type JapaneseOffer = JapaneseSeller | JapanesePartSeller;

function countedOffer(offer: JapaneseOffer): boolean {
  return offer.inStock && !("alternative" in offer && offer.alternative);
}

export interface JapaneseListItem {
  id: string;
  name: string;
  qty: number;
  required: boolean;
  kind: "board" | "part" | "printed";
  /** The specified item comes first. Other packages are disclosed separately. */
  offers: JapaneseOffer[];
  /** Amazon.co.jp search, only when no Japanese shop was checked. Results unchecked. */
  searchUrl: string | null;
  /** The seller the English list uses, priced in dollars. */
  overseasUrl: string | null;
  /** Files for a printed part. */
  printUrl: string | null;
}

export interface JapaneseList {
  items: JapaneseListItem[];
  /** Every required part from Japanese shops with stock, or null when one is missing. */
  totalJpy: number | null;
  /** Names of required parts without a checked Japanese shop that has stock. */
  missing: string[];
}

export function japaneseShoppingList(plan: BuildPlan): JapaneseList {
  const items = plan.parts.map((part): JapaneseListItem => {
    const printed = part.kind === "printed";
    const offers = printed ? [] : part.kind === "board" ? japaneseSellersFor(plan.device_id) : japanesePartSellersFor(part.name);
    const query = part.kind === "board" ? amazonQueryFor(plan.device_id, part.name) : part.search;
    return {
      id: part.id,
      name: partNameJa(part.name),
      qty: part.qty,
      required: part.required,
      kind: part.kind,
      offers,
      searchUrl: !printed && offers.length === 0 && query ? amazonJapanSearch(query) : null,
      overseasUrl: printed ? null : part.buy_url,
      printUrl: printed ? part.buy_url : null,
    };
  });
  const required = items.filter((item) => item.required);
  const missing = required.filter((item) => !item.offers.some(countedOffer));
  return {
    items,
    missing: missing.map((item) => item.name),
    totalJpy: missing.length ? null : required.reduce((sum, item) => sum + item.offers.find(countedOffer)!.priceJpy * item.qty, 0),
  };
}

/** "¥4,334（税込）・在庫あり（2026年12月30日確認）" */
export function offerDetail(offer: JapaneseOffer): string {
  return `${yen(offer.priceJpy)}（税込）・${offer.inStock ? "在庫あり" : "在庫切れ"}（${japaneseDate(offer.checked)}確認）`;
}

/** The list a Japanese reader copies: Japanese shops first, then what else there is. */
export function japaneseListText(plan: BuildPlan, missing?: ReadonlySet<string>): string {
  const { items, totalJpy } = japaneseShoppingList(plan);
  const rows = items.filter(item => !missing || missing.has(item.id)).map((item) => {
    const lines = item.offers.map((offer) => `  ${"alternative" in offer && offer.alternative ? "別仕様（合計に含めない） " : ""}${offer.seller}：${offer.product} ${offerDetail(offer)}\n  ${offer.url}`);
    if (item.searchUrl) lines.push(`  Amazon.co.jpで検索：${item.searchUrl}`);
    if (item.searchUrl && !item.overseasUrl && item.kind === "board") {
      const selection = sellerSelection(plan.device_id, "ja");
      if (selection) lines.push("  " + selection);
    }
    if (!item.offers.some(countedOffer) && item.overseasUrl) {
      const capacity = item.kind === "board" ? sellerCapacity(plan.device_id) : undefined;
      const hint = item.kind === "board" && sellerSelection(plan.device_id, "ja");
      if (capacity) lines.push(`  ${capacity.primary}：${item.overseasUrl}`, `  ${capacity.alternate}：${capacity.url}`);
      else {
        lines.push(`  海外ショップ：${item.overseasUrl}`);
        if (hint) lines.push("  " + hint);
      }
    }
    if (item.printUrl) lines.push(`  造形データ：${item.printUrl}`);
    return [`- ${item.qty} × ${item.name}${item.required ? "" : "（任意）"}`, ...lines].join("\n");
  });
  if (missing) return rows.length ? ["未入手の必須部品", ...rows].join("\n") : "";
  if (totalJpy !== null) rows.push(`必須部品の合計 ${yen(totalJpy)}（税込、送料別）`);
  return rows.join("\n");
}
