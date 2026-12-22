import type { PlanPick } from "@/lib/plan-api";
import ui from "./ui.module.css";

/** "Sold out, checked 2026-12-22". Nothing when no stock problem was seen. */
export function StockPill({ stock, ja = false }: { stock: PlanPick["stock"]; ja?: boolean }) {
  if (!stock) return null;
  const ended = stock.status === "end_of_life";
  return (
    <span className={ui.pillWarn}>
      {ja
        ? `${ended ? "販売終了" : "在庫切れ"}（${stock.checked} 確認）`
        : `${ended ? "End of life" : "Sold out"}, checked ${stock.checked}`}
    </span>
  );
}
