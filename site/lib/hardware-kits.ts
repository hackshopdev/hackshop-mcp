import { affiliateTagsFromEnv } from "./affiliate";
import { withStock } from "./ui/stock";
import { boardPath } from "./board-slugs";
import { affiliateUrl, amazonQueryFor, amazonSearchUrl, ebayNewestUrl, ebayQueryFor, retailerLabel, type AffiliateTags } from "./build-plan/buy-links";
import { loadCatalog } from "./catalog";
import { boardConversionNote, formatCatalogPrice, selectMuseBoardIdsForPost, shortBoardName } from "./editorial-conversion";
import { amazonJapanSearch, japanesePartSellersFor, japaneseSellersFor, yen } from "./japanese-sellers";
import type { EditorialCluster } from "./editorial";

type Localized = { en: string; ja: string };

/** A catalog board: its name, price and seller come from the catalog. */
type KitBoard = { deviceId: string; why?: Localized };

/** A cable or adapter the catalog doesn't list. It has no checked price, so none is shown. */
type KitAccessory = {
  id: string;
  name: Localized;
  why: Localized;
  sellerUrl?: string;
  search: string;
  toolHref?: string;
  /** The part's name in platforms.json, for its Japanese shops. */
  part?: string;
};

export type HardwareKit = ReadonlyArray<KitBoard | KitAccessory>;

export interface KitCard {
  id: string;
  name: string;
  why: string;
  priceLabel: string | null;
  seller: { label: string; url: string } | null;
  amazonUrl: string;
  ebayUrl: string;
  /** Japanese cards: the overseas store, shown after a Japanese shop. */
  overseas?: { label: string; url: string } | null;
  page: { href: string; kind: "board" | "tool" } | null;
}

const USB_DATA_CABLE: KitAccessory = {
  id: "usb-c-data-cable",
  part: "USB-C data cable",
  name: { en: "USB-C data cable", ja: "USB-C データケーブル" },
  why: {
    en: "Flashing needs a cable that carries data. A charge-only cable lights the board up, but no port appears.",
    ja: "書き込みにはデータ通信対応のケーブルが必要です。充電専用ケーブルでは電源が入ってもポートが表示されません。",
  },
  // The same cable the build plans list.
  sellerUrl: "https://www.adafruit.com/product/4199",
  search: "USB-C data cable",
  toolHref: "/tools/esp32-port-finder",
};

const UART_ADAPTER: KitAccessory = {
  id: "cp2102-usb-uart-adapter",
  name: { en: "CP2102 USB-to-UART adapter (3.3 V)", ja: "CP2102 USB–UART アダプター（3.3 V）" },
  why: {
    en: "Only for boards without a USB port of their own. Match its logic level to the board's documentation, and never connect it to anything on mains power.",
    ja: "USB ポートのないボードにだけ必要です。対応電圧はボードの資料で確認し、コンセントにつながった機器には接続しないでください。",
  },
  search: "CP2102 USB to TTL UART serial adapter 3.3V",
};

const BOARD_WHY_JA: Record<string, string> = {
  "waveshare-esp32-s3-touch-amoled-1-75c": "1.75 インチの丸型タッチ AMOLED とアルミケース。声でも操作できます。",
  "seeed-sensecap-watcher": "カメラ、1.45 インチの丸型画面、ホイール、マイクを搭載しています。",
  "aipi-lite": "手のひらサイズの音声端末です。バッテリーを取り付けられます。",
  "m5stack-sticks3": "ボタンを押して話す小型端末です。スピーカーとバッテリーを内蔵しています。",
  "seeed-reterminal-e1002": "7.3 インチの 6 色電子ペーパーです。",
  "raspberry-pi-5": "Linux 版の Muse SDK が動く小型コンピューターです。",
};

export const PORT_FIX_KIT: HardwareKit = [
  USB_DATA_CABLE,
  UART_ADAPTER,
  {
    deviceId: "espressif-esp32-s3-devkitc-1",
    why: {
      en: "Has native USB, so it can connect without a separate USB-to-UART bridge driver.",
      ja: "チップ内蔵の USB を使えるので、USB–UART ブリッジのドライバーなしで接続できます。",
    },
  },
];

export const MUSE_STARTER_KIT: HardwareKit = [
  { deviceId: "seeed-sensecap-watcher" },
  { deviceId: "m5stack-sticks3" },
  { deviceId: "waveshare-esp32-s3-touch-amoled-1-75c" },
  USB_DATA_CABLE,
];

/** The three boards the picker page recommends for most people. */
export const MUSE_PICKER_KIT: HardwareKit = [
  { deviceId: "m5stack-sticks3" },
  { deviceId: "waveshare-esp32-s3-touch-amoled-1-75c" },
  { deviceId: "seeed-reterminal-e1002" },
  USB_DATA_CABLE,
];

const MUSE_BUILD_GUIDES: ReadonlySet<string> = new Set([
  "build-an-ai-agent-body-in-an-afternoon",
  "ai-agent-hardware-parts-explained",
  "first-hardware-project-for-beginners",
]);

/**
 * Parts for the guides that tell readers to get them. Listed by slug on
 * purpose: matching on tags put flashing gear on guides that never mention it.
 * Muse guides reuse the boards their sidebar already recommends.
 */
export function hardwareKitForGuide(post: {
  slug: string;
  tags: string[];
  cluster?: EditorialCluster;
}): HardwareKit | null {
  if (post.slug === "safe-firmware-flashing-a-preflight-and-recovery-checklist") {
    return [USB_DATA_CABLE, UART_ADAPTER];
  }
  if (!MUSE_BUILD_GUIDES.has(post.slug)) return null;
  return [...selectMuseBoardIdsForPost(post).map((deviceId) => ({ deviceId })), USB_DATA_CABLE];
}

export { affiliateTagsFromEnv };

export function kitCards(kit: HardwareKit, locale: "en" | "ja", tags: AffiliateTags): KitCard[] {
  const { devices } = loadCatalog();
  const cards = kit.map((item): KitCard => {
    if ("id" in item) {
      return {
        id: item.id,
        name: item.name[locale],
        why: item.why[locale],
        priceLabel: null,
        seller: item.sellerUrl ? { label: retailerLabel(item.sellerUrl), url: item.sellerUrl } : null,
        amazonUrl: amazonSearchUrl(item.search, tags),
        ebayUrl: ebayNewestUrl(item.search, tags),
        page: item.toolHref ? { href: item.toolHref, kind: "tool" } : null,
      };
    }
    const device = devices.find((candidate) => candidate.id === item.deviceId);
    if (!device) throw new Error(`Hardware kit board is not in the catalog: ${item.deviceId}`);
    const why = item.why?.[locale]
      ?? (locale === "ja" ? BOARD_WHY_JA[device.id] : boardConversionNote(device.id, device.notes));
    if (!why) throw new Error(`Hardware kit board has no ${locale} description: ${device.id}`);
    const price = formatCatalogPrice(device.est_used_price_usd_min, device.est_used_price_usd_max);
    return {
      id: device.id,
      name: shortBoardName(device.id, device.name),
      why,
      priceLabel: withStock(locale === "ja" ? price.replace(/\$/g, "US$") : price, device.stock, locale),
      seller: device.buy_url ? { label: retailerLabel(device.buy_url), url: locale === "ja" ? device.buy_url : affiliateUrl(device.buy_url, tags) } : null,
      amazonUrl: amazonSearchUrl(amazonQueryFor(device.id, device.name), tags),
      ebayUrl: ebayNewestUrl(ebayQueryFor(device.id, device.name), tags),
      page: { href: boardPath(device.id) ?? `/build/${device.id}`, kind: "board" },
    };
  });
  return locale === "ja" ? cards.map((card, i) => japaneseCard(card, kit[i])) : cards;
}

/** Japanese readers get a checked Japanese shop first and Amazon.co.jp for the search. */
function japaneseCard(card: KitCard, item: KitBoard | KitAccessory): KitCard {
  const shops = "id" in item ? (item.part ? japanesePartSellersFor(item.part) : []) : japaneseSellersFor(item.deviceId);
  const shop = shops.find((entry) => entry.inStock && !("alternative" in entry && entry.alternative));
  const query = "id" in item ? item.search : amazonQueryFor(item.deviceId, card.name);
  return {
    ...card,
    amazonUrl: amazonJapanSearch(query),
    ...(shop ? { priceLabel: `${yen(shop.priceJpy)}（税込）`, seller: { label: shop.seller, url: shop.url }, overseas: card.seller } : {}),
  };
}
