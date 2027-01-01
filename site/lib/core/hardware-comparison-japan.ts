// Japanese retailers for boards and the parts that go with them. Exact product,
// tax-included yen price and stock came from the seller's own pages on the check
// date. Re-check before changing a price. Stock is mail-order stock: Akizuki
// publishes it in the page's JSON-LD, Switch Science marks sold-out items
// 売り切れ, and DigiKey 日本 shows it beside the tax-included price.

type Offer = {
  seller: string;
  /** Model or variant as the seller names it. */
  product: string;
  url: string;
  priceJpy: number;
  inStock: boolean;
  checked: string;
};

export type JapaneseSeller = Offer & { deviceId: string; alternative?: true };
/** `part` is the part's name in platforms.json. */
export type JapanesePartSeller = Offer & { part: string };

export const JAPANESE_SELLERS: readonly JapaneseSeller[] = [
  { deviceId: "m5stack-stopwatch", seller: "スイッチサイエンス", product: "M5Stack Stopwatch開発キット（M5STACK-C152）", url: "https://www.switch-science.com/products/11200", priceJpy: 8404, inStock: false, checked: "2027-01-01" },
  { deviceId: "m5stack-sticks3", seller: "スイッチサイエンス", product: "M5StickS3", url: "https://www.switch-science.com/products/10921", priceJpy: 4334, inStock: true, checked: "2027-01-01" },
  { deviceId: "m5stack-sticks3", seller: "秋月電子通商", product: "M5StickS3", url: "https://akizukidenshi.com/catalog/g/g131822/", priceJpy: 4900, inStock: true, checked: "2027-01-01" },
  { deviceId: "m5stack-cores3", seller: "スイッチサイエンス", product: "M5Stack CoreS3（M5STACK-K128）", url: "https://www.switch-science.com/products/8960", priceJpy: 11154, inStock: true, checked: "2027-01-01" },
  { deviceId: "m5stack-cardputer-adv", seller: "スイッチサイエンス", product: "M5Stack Cardputer Adv（M5STACK-K132-ADV）", url: "https://www.switch-science.com/products/10737", priceJpy: 6336, inStock: true, checked: "2027-01-01" },
  { deviceId: "m5stack-stackchan", seller: "スイッチサイエンス", product: "M5StackChan（M5STACK-K151）", url: "https://www.switch-science.com/products/11129", priceJpy: 18590, inStock: false, checked: "2027-01-01" },
  { deviceId: "m5stack-stackchan", seller: "スイッチサイエンス", product: "M5StackChan コントローラー付き（M5STACK-K151-R）", url: "https://www.switch-science.com/products/11131", priceJpy: 22990, inStock: true, checked: "2027-01-01", alternative: true },
  { deviceId: "raspberry-pi-5", seller: "秋月電子通商", product: "Raspberry Pi 5 4GB", url: "https://akizukidenshi.com/catalog/g/g129325/", priceJpy: 22330, inStock: true, checked: "2026-12-30" },
  { deviceId: "raspberry-pi-5", seller: "秋月電子通商", product: "Raspberry Pi 5 8GB", url: "https://akizukidenshi.com/catalog/g/g129326/", priceJpy: 36300, inStock: true, checked: "2026-12-30" },
  { deviceId: "raspberry-pi-4b", seller: "秋月電子通商", product: "Raspberry Pi 4 Model B 4GB", url: "https://akizukidenshi.com/catalog/g/g116834/", priceJpy: 20900, inStock: true, checked: "2026-12-30" },
  { deviceId: "raspberry-pi-4b", seller: "スイッチサイエンス", product: "Raspberry Pi 4 Model B 4GB", url: "https://www.switch-science.com/products/5680", priceJpy: 20900, inStock: true, checked: "2027-01-01" },
  { deviceId: "raspberry-pi-4b", seller: "秋月電子通商", product: "Raspberry Pi 4 Model B 8GB", url: "https://akizukidenshi.com/catalog/g/g115450/", priceJpy: 32670, inStock: true, checked: "2026-12-30" },
  { deviceId: "raspberry-pi-zero-2w", seller: "秋月電子通商", product: "Raspberry Pi Zero 2 W", url: "https://akizukidenshi.com/catalog/g/g117398/", priceJpy: 3250, inStock: false, checked: "2027-01-01" },
  { deviceId: "raspberry-pi-zero-2w", seller: "秋月電子通商", product: "Raspberry Pi Zero 2 WH（ピンヘッダー付き）", url: "https://akizukidenshi.com/catalog/g/g129607/", priceJpy: 3980, inStock: false, checked: "2027-01-01", alternative: true },
  { deviceId: "espressif-esp32-c5-devkitc-1", seller: "DigiKey 日本", product: "ESP32-C5-DEVKITC-1-N8R8", url: "https://www.digikey.jp/ja/products/detail/espressif-systems/ESP32-C5-DEVKITC-1-N8R8/28718162", priceJpy: 2773, inStock: true, checked: "2026-12-30" },
  { deviceId: "espressif-esp32-c5-devkitc-1", seller: "秋月電子通商", product: "ESP32-C5-DevKitC-1-N8R8", url: "https://akizukidenshi.com/catalog/g/g131642/", priceJpy: 2680, inStock: false, checked: "2026-12-30" },
  { deviceId: "espressif-esp32-c6-devkitc-1", seller: "DigiKey 日本", product: "ESP32-C6-DEVKITC-1-N8", url: "https://www.digikey.jp/ja/products/detail/espressif-systems/ESP32-C6-DEVKITC-1-N8/17728861", priceJpy: 1664, inStock: true, checked: "2026-12-30" },
  { deviceId: "espressif-esp32-s3-box-3", seller: "DigiKey 日本", product: "ESP32-S3-BOX-3", url: "https://www.digikey.jp/ja/products/detail/espressif-systems/ESP32-S3-BOX-3/21556209", priceJpy: 9061, inStock: true, checked: "2026-12-30" },
  { deviceId: "seeed-sensecap-indicator", seller: "秋月電子通商", product: "SenseCAP Indicator D1S", url: "https://akizukidenshi.com/catalog/g/g118094/", priceJpy: 12000, inStock: true, checked: "2026-12-30" },
  { deviceId: "seeed-sensecap-indicator", seller: "スイッチサイエンス", product: "SenseCAP Indicator D1S", url: "https://www.switch-science.com/products/9105", priceJpy: 14960, inStock: true, checked: "2027-01-01" },
  { deviceId: "seeed-sensecap-watcher", seller: "秋月電子通商", product: "SenseCAP Watcher W1-A（クリア）", url: "https://akizukidenshi.com/catalog/g/g130084/", priceJpy: 14680, inStock: true, checked: "2026-12-30" },
  { deviceId: "seeed-reterminal-e1002", seller: "スイッチサイエンス", product: "reTerminal E1002", url: "https://www.switch-science.com/products/10801", priceJpy: 20383, inStock: true, checked: "2027-01-01" },
  { deviceId: "seeed-reterminal-e1001", seller: "スイッチサイエンス", product: "reTerminal E1001", url: "https://www.switch-science.com/products/10802", priceJpy: 14773, inStock: false, checked: "2027-01-01" },
  { deviceId: "seeed-respeaker-lite-xiao-esp32s3", seller: "スイッチサイエンス", product: "XIAO ESP32S3搭載ReSpeaker Lite", url: "https://www.switch-science.com/products/9979", priceJpy: 5591, inStock: true, checked: "2027-01-01" },
  { deviceId: "seeed-xiao-nrf54l15-sense", seller: "秋月電子通商", product: "Seeed Studio XIAO nRF54L15 Sense", url: "https://akizukidenshi.com/catalog/g/g131382/", priceJpy: 2980, inStock: false, checked: "2026-12-30" },
  { deviceId: "seeed-xiao-nrf54l15-sense", seller: "スイッチサイエンス", product: "Seeed Studio XIAO nRF54L15 Sense", url: "https://www.switch-science.com/products/10703", priceJpy: 3069, inStock: false, checked: "2027-01-01" },
];

export const JAPANESE_PART_SELLERS: readonly JapanesePartSeller[] = [
  { part: "USB-C data cable", seller: "秋月電子通商", product: "USB-Cケーブル（A–C、1.5 m、通信対応）", url: "https://akizukidenshi.com/catalog/g/g113563/", priceJpy: 130, inStock: true, checked: "2026-12-30" },
  { part: "USB-C data cable", seller: "秋月電子通商", product: "USB-Cケーブル（C–C、0.5 m、通信対応）", url: "https://akizukidenshi.com/catalog/g/g117018/", priceJpy: 130, inStock: true, checked: "2026-12-30" },
  { part: "USB data cable", seller: "秋月電子通商", product: "USB-Cケーブル（A–C、1.5 m、通信対応）", url: "https://akizukidenshi.com/catalog/g/g113563/", priceJpy: 130, inStock: true, checked: "2026-12-30" },
  { part: "Micro-USB data cable", seller: "秋月電子通商", product: "Micro-USBケーブル（A–microB、1.5 m、通信対応）", url: "https://akizukidenshi.com/catalog/g/g107607/", priceJpy: 200, inStock: true, checked: "2026-12-30" },
  { part: "USB-C power adapter (5 V / 2 A or more)", seller: "秋月電子通商", product: "USB-C ACアダプター 5.1 V / 3.8 A", url: "https://akizukidenshi.com/catalog/g/g114935/", priceJpy: 1350, inStock: true, checked: "2026-12-30" },
  { part: "USB-C power supply (5 V / 2 A)", seller: "秋月電子通商", product: "USB-C ACアダプター 5.1 V / 3.8 A", url: "https://akizukidenshi.com/catalog/g/g114935/", priceJpy: 1350, inStock: true, checked: "2026-12-30" },
  { part: "USB-C power supply (5.1 V / 3 A)", seller: "秋月電子通商", product: "USB-C ACアダプター 5.1 V / 3.8 A", url: "https://akizukidenshi.com/catalog/g/g114935/", priceJpy: 1350, inStock: true, checked: "2026-12-30" },
  { part: "USB power adapter (5 V / 2 A or more)", seller: "秋月電子通商", product: "USB ACアダプター 5 V / 2 A（USB-A）", url: "https://akizukidenshi.com/catalog/g/g113658/", priceJpy: 770, inStock: true, checked: "2026-12-30" },
  { part: "Micro-USB power supply (5 V / 2.5 A)", seller: "スイッチサイエンス", product: "Micro-B ACアダプター 5 V / 3.0 A", url: "https://www.switch-science.com/products/2801", priceJpy: 1936, inStock: true, checked: "2027-01-01" },
  { part: "Official 27 W USB-C power supply", seller: "秋月電子通商", product: "Raspberry Pi 公式ACアダプター 27 W（黒）", url: "https://akizukidenshi.com/catalog/g/g130328/", priceJpy: 2750, inStock: true, checked: "2026-12-30" },
  { part: "Official 27 W USB-C power supply", seller: "スイッチサイエンス", product: "Raspberry Pi 公式ACアダプター 27 W（黒）", url: "https://www.switch-science.com/products/10259", priceJpy: 2860, inStock: true, checked: "2027-01-01" },
  { part: "Case with active cooler", seller: "秋月電子通商", product: "Raspberry Pi 5用公式ケース（黒、ファン内蔵）", url: "https://akizukidenshi.com/catalog/g/g129329/", priceJpy: 1870, inStock: true, checked: "2026-12-30" },
  { part: "microSD card, 32 GB or larger", seller: "秋月電子通商", product: "KIOXIA microSDHC 32GB", url: "https://akizukidenshi.com/catalog/g/g115844/", priceJpy: 2980, inStock: true, checked: "2026-12-30" },
  { part: "microSD card, 16 GB or larger", seller: "秋月電子通商", product: "KIOXIA microSDHC 32GB", url: "https://akizukidenshi.com/catalog/g/g115844/", priceJpy: 2980, inStock: true, checked: "2026-12-30" },
  { part: "Mono enclosed speaker (4 ohm / 5 W)", seller: "スイッチサイエンス", product: "モノラル密閉型スピーカー 4 Ω / 5 W（114993346）", url: "https://www.switch-science.com/products/9978", priceJpy: 623, inStock: true, checked: "2027-01-01" },
  { part: "Acrylic enclosure for reSpeaker Lite", seller: "スイッチサイエンス", product: "ReSpeaker Lite用アクリルケース（110991984）", url: "https://www.switch-science.com/products/10013", priceJpy: 1246, inStock: true, checked: "2027-01-01" },
];

/** Shops with stock first, then the lowest price. */
const byStockThenPrice = (a: Offer, b: Offer) =>
  Number(b.inStock) - Number(a.inStock) || a.priceJpy - b.priceJpy;

export function japaneseSellersFor(deviceId: string): JapaneseSeller[] {
  // The 2 WH adds headers and K151-R adds a controller. Keep these options
  // visible, but do not quietly swap them in when the original is sold out.
  return JAPANESE_SELLERS.filter((entry) => entry.deviceId === deviceId).sort((a, b) =>
    Number(!!a.alternative) - Number(!!b.alternative) || byStockThenPrice(a, b));
}

export function japaneseBoardOffer(deviceId: string): JapaneseSeller | undefined {
  return japaneseSellersFor(deviceId).find(entry => !entry.alternative);
}

export function japanesePartSellersFor(part: string): JapanesePartSeller[] {
  return JAPANESE_PART_SELLERS.filter((entry) => entry.part === part).sort(byStockThenPrice);
}

/** A search on Amazon's Japanese store. Its results are not checked by Hackshop. */
export function amazonJapanSearch(query: string): string {
  return `https://www.amazon.co.jp/s?k=${encodeURIComponent(query)}`;
}

/** The same search on the Japanese store as an Amazon.com search link. */
export function amazonJapanFrom(searchUrl: string): string {
  return amazonJapanSearch(new URL(searchUrl).searchParams.get("k") ?? "");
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
  return `国内の取扱店も案内してください：${shops.map((shop) => `${shop.alternative ? "別仕様（合計に含めない） " : ""}${shop.seller} ${shop.product} ${yen(shop.priceJpy)}（税込、${japaneseDate(shop.checked)}時点で${shop.inStock ? "在庫あり" : "在庫切れ"}） ${shop.url} `).join("、")}。`;
}

/** Prompt a Japanese reader can paste into their agent for one board. */
export function japaneseBuildPrompt(name: string, deviceId: string): string {
  return `${name}をMuse用のガジェットにしたいです。https://www.hackshop.dev/build/${deviceId}/build.md を読み、必要な部品と価格、書き込み前の注意事項を日本語で説明してください。${japaneseSellersSentence(deviceId)}書き込む前に機種と接続先を一緒に確認し、購入は私がはっきり同意するまで行わないでください。`;
}
