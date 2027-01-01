import { stockSource, stockWord, type Stock } from "@/lib/ui/stock";
import ui from "./ui.module.css";

/** "Sold out, checked 2026-12-22". Nothing when no stock problem was seen. */
export function StockPill({ stock, deviceId, ja = false, short = false }: { stock: Stock; deviceId: string; ja?: boolean; /** Leaves the date to the tooltip, for tables. */ short?: boolean }) {
  const word = stockWord(stock, ja ? "ja" : "en");
  if (!stock || !word) return null;
  const seller = stockSource(deviceId, ja ? "ja" : "en");
  const label = `${seller ? seller + " · " : ""}${word[0]!.toUpperCase()}${word.slice(1)}`;
  const dated = ja ? `${label}（${stock.checked} 確認）` : `${label}, checked ${stock.checked}`;
  return <span className={ui.stockPill} title={short ? dated : undefined}>{short ? label : dated}</span>;
}
