export type Stock = { status: "out_of_stock" | "end_of_life"; checked: string } | null | undefined;

/** "sold out" / "end of life", or null when the seller showed no problem. */
export function stockWord(stock: Stock, locale: "en" | "ja" = "en"): string | null {
  if (!stock) return null;
  const ended = stock.status === "end_of_life";
  if (locale === "ja") return ended ? "販売終了" : "在庫切れ";
  return ended ? "end of life" : "sold out";
}

/** These observations belong to the seller of the catalog listing. Keep this
 * small lookup in sync with the catalog without shipping the full catalog. */
export function stockSource(deviceId?: string, locale: "en" | "ja" = "en"): string | undefined {
  switch (deviceId) {
    case "m5stack-sticks3":
    case "m5stack-stickc-plus2":
    case "m5stack-coreink":
      return locale === "ja" ? "M5Stack公式ストア" : "M5Stack store";
    case "espressif-esp32-s3-devkitc-1":
      return "Adafruit";
    case "onn-7-2024-kiosk":
      return "Walmart";
    default:
      return undefined;
  }
}

/** A price label with the stock problem after it: "$21.50 · sold out". */
export function withStock(label: string, stock: Stock, locale: "en" | "ja" = "en", deviceId?: string): string {
  const word = stockWord(stock, locale);
  const seller = stockSource(deviceId, locale);
  return word ? `${label} · ${seller ? seller + " " : ""}${word}` : label;
}
