export type Stock = { status: "out_of_stock" | "end_of_life"; checked: string } | null | undefined;

/** "sold out" / "end of life", or null when the seller showed no problem. */
export function stockWord(stock: Stock, locale: "en" | "ja" = "en"): string | null {
  if (!stock) return null;
  const ended = stock.status === "end_of_life";
  if (locale === "ja") return ended ? "販売終了" : "在庫切れ";
  return ended ? "end of life" : "sold out";
}

/** A price label with the stock problem after it: "$21.50 · sold out". */
export function withStock(label: string, stock: Stock, locale: "en" | "ja" = "en"): string {
  const word = stockWord(stock, locale);
  return word ? `${label} · ${word}` : label;
}
