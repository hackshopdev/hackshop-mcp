// Japanese retailers for Muse boards. Each entry was opened with curl on the
// check date: exact product name, tax-included yen price and stock label came
// from the seller's own product page. Re-check before changing a price.

export type JapaneseSeller = {
  deviceId: string;
  seller: string;
  /** Model or variant as the seller names it. */
  product: string;
  url: string;
  priceJpy: number;
  inStock: boolean;
  checked: string;
};

export const JAPANESE_SELLERS: readonly JapaneseSeller[] = [
  { deviceId: "m5stack-stopwatch", seller: "スイッチサイエンス", product: "M5Stack Stopwatch開発キット（M5STACK-C152）", url: "https://www.switch-science.com/products/11200", priceJpy: 8404, inStock: false, checked: "2026-12-15" },
  { deviceId: "m5stack-sticks3", seller: "秋月電子通商", product: "M5StickS3", url: "https://akizukidenshi.com/catalog/g/g131822/", priceJpy: 4900, inStock: true, checked: "2026-12-15" },
  { deviceId: "m5stack-cores3", seller: "千石電商", product: "M5Stack CoreS3（M5STACK-K128）", url: "https://www.sengoku.co.jp/mod/sgk_cart/detail.php?code=EEHD-666F", priceJpy: 12980, inStock: true, checked: "2026-12-15" },
  { deviceId: "raspberry-pi-5", seller: "秋月電子通商", product: "Raspberry Pi 5 4GB", url: "https://akizukidenshi.com/catalog/g/g129325/", priceJpy: 22330, inStock: true, checked: "2026-12-15" },
  { deviceId: "raspberry-pi-5", seller: "秋月電子通商", product: "Raspberry Pi 5 8GB", url: "https://akizukidenshi.com/catalog/g/g129326/", priceJpy: 36300, inStock: true, checked: "2026-12-15" },
  { deviceId: "raspberry-pi-4b", seller: "秋月電子通商", product: "Raspberry Pi 4 Model B 8GB", url: "https://akizukidenshi.com/catalog/g/g115450/", priceJpy: 32670, inStock: true, checked: "2026-12-15" },
  { deviceId: "raspberry-pi-4b", seller: "秋月電子通商", product: "Raspberry Pi 4 Model B 4GB", url: "https://akizukidenshi.com/catalog/g/g116834/", priceJpy: 20900, inStock: false, checked: "2026-12-15" },
  { deviceId: "raspberry-pi-zero-2w", seller: "秋月電子通商", product: "Raspberry Pi Zero 2 W", url: "https://akizukidenshi.com/catalog/g/g117398/", priceJpy: 3250, inStock: false, checked: "2026-12-15" },
  { deviceId: "espressif-esp32-c5-devkitc-1", seller: "秋月電子通商", product: "ESP32-C5-DevKitC-1-N8R8", url: "https://akizukidenshi.com/catalog/g/g131642/", priceJpy: 2680, inStock: false, checked: "2026-12-15" },
  { deviceId: "seeed-sensecap-indicator", seller: "秋月電子通商", product: "SenseCAP Indicator D1S", url: "https://akizukidenshi.com/catalog/g/g118094/", priceJpy: 12000, inStock: true, checked: "2026-12-15" },
  { deviceId: "seeed-sensecap-watcher", seller: "秋月電子通商", product: "SenseCAP Watcher W1-A（クリア）", url: "https://akizukidenshi.com/catalog/g/g130084/", priceJpy: 14680, inStock: true, checked: "2026-12-15" },
];

export function japaneseSellersFor(deviceId: string): JapaneseSeller[] {
  return JAPANESE_SELLERS.filter((entry) => entry.deviceId === deviceId);
}

/** "2026年12月15日" from an ISO date. */
export function japaneseDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${year}年${month}月${day}日`;
}

export function yen(value: number): string {
  return `¥${value.toLocaleString("en-US")}`;
}

/** Overseas store link label, honest about the currency and shipping origin. */
export function overseasStoreLabel(url: string): string {
  let host = "販売店";
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* keep default */ }
  return `${host}で見る（米ドル表示・海外ショップ）`;
}

/** One sentence naming the Japanese shops, for prompts; the build brief lists overseas stores only. */
export function japaneseSellersSentence(deviceId: string): string {
  const shops = japaneseSellersFor(deviceId);
  if (shops.length === 0) return "";
  return `国内の取扱店も案内してください：${shops.map((shop) => `${shop.seller} ${shop.product} ${yen(shop.priceJpy)}（税込、${japaneseDate(shop.checked)}時点で${shop.inStock ? "在庫あり" : "在庫切れ"}） ${shop.url} `).join("、")}。`;
}

/** Prompt a Japanese reader can paste into their agent for one board. */
export function japaneseBuildPrompt(name: string, deviceId: string): string {
  return `${name}をMuse用のガジェットにしたいです。https://www.hackshop.dev/build/${deviceId}/build.md を読み、必要な部品と価格、書き込み前の注意事項を日本語で説明してください。${japaneseSellersSentence(deviceId)}書き込む前に機種と接続先を一緒に確認し、購入は私がはっきり同意するまで行わないでください。`;
}
