import "server-only";
import { affiliateTagsFromEnv } from "../affiliate";
import { affiliateUrl, ebayNewestUrl, ebayQueryFor, retailerLabel, sellerCapacity, sellerSelection } from "../build-plan/buy-links";
import { loadCatalog } from "../catalog";
import { usesForDevice } from "../device-uses";
import popular from "../gallery-popular.json";
import { japaneseDate, japaneseSellersFor, yen } from "../japanese-sellers";
import { storeLabelJa } from "../japanese/store-labels";
import type { DeviceEntry } from "../types";
import { boardPriceRange } from "../ui/price";
import { projectsForDevice, shortHardwareName, usePath } from "../uses";
import sheet from "./sheet.json";
import handTags from "./tags.json";
import type { WallFilter, WallItem, WallLocale, WallTag } from "./types";

// Everything on /gadgets: one tile per catalog device. Names, prices, sellers
// and projects come from the catalog; the filters are in tags.json.

export const WALL_PATH = "/gadgets";
export const WALL_PICTURE = `/gadgets/wall.webp?v=${sheet.version}`;
export const WALL_SHEET = { cols: sheet.cols, rows: sheet.rows };

const FILTERS: Array<[WallTag, string, string]> = [
  ["calendar", "Calendar", "カレンダー"],
  ["voice", "Voice assistant", "音声アシスタント"],
  ["buddy", "Desk buddy", "机の相棒"],
  ["art", "Wall art", "壁に飾る"],
  ["games", "Retro games", "レトロゲーム"],
  ["home", "Smart home", "スマートホーム"],
  ["ai", "Local AI", "ローカルAI"],
  ["screen", "Screen", "画面"],
  ["epaper", "E-paper", "電子ペーパー"],
  ["speaker", "Speaker", "スピーカー"],
  ["mic", "Microphone", "マイク"],
  ["camera", "Camera", "カメラ"],
  ["old", "Old tech", "古い機器"],
  ["cheap", "Under $50", "50ドル以下"],
];
export const wallFilters = (locale: WallLocale): WallFilter[] =>
  FILTERS.map(([key, en, ja]) => ({ key, label: locale === "ja" ? ja : en }));

/** Shown between the popular boards, so the first rows aren't all small dev boards. */
const SHOWPIECES = [
  "m5stack-stackchan", "rabbit-r1", "geekmagic-smalltv-ultra", "tidbyt-gen1", "ulanzi-tc001-awtrix-ng",
  "nintendo-3ds", "seeed-reterminal-sticky", "clockworkpi-picocalc", "chumby", "electric-objects-eo1",
];

const tagsByDevice = new Map<string, WallTag[]>();
for (const [tag, ids] of Object.entries(handTags) as Array<[WallTag, string[]]>) {
  for (const id of ids) tagsByDevice.set(id, [...(tagsByDevice.get(id) ?? []), tag]);
}

function tagsFor(device: DeviceEntry): WallTag[] {
  const price = device.est_used_price_usd_max;
  return [...(tagsByDevice.get(device.id) ?? []), ...(price != null && price <= 50 ? ["cheap" as const] : [])];
}

/** Popular boards and showpieces first, then the rest dealt out by type so lookalikes sit apart. */
export function wallOrder(devices: DeviceEntry[]): DeviceEntry[] {
  const byId = new Map(devices.map((device) => [device.id, device]));
  const lead: string[] = [];
  const boards = popular.filter((id) => byId.has(id));
  const pieces = SHOWPIECES.filter((id) => byId.has(id));
  while (boards.length || pieces.length) lead.push(...boards.splice(0, 3), ...pieces.splice(0, 1));

  const groups = new Map<string, DeviceEntry[]>();
  for (const device of devices) {
    if (lead.includes(device.id)) continue;
    const group = tagsByDevice.get(device.id)?.includes("epaper") ? "epaper"
      : ["router", "mini-pc"].includes(device.category) ? "box" : device.category;
    groups.set(group, [...(groups.get(group) ?? []), device]);
  }
  const dealt = [...groups].flatMap(([group, list]) => list.map((device, n) => ({
    // Routers and mini PCs look alike, so they start a quarter of the way down.
    device, group, at: (n + 0.5) / list.length + (group === "box" ? 0.25 : 0),
  }))).sort((a, b) => a.at - b.at || a.group.localeCompare(b.group));
  return [...lead.map((id) => byId.get(id)!), ...dealt.map((entry) => entry.device)];
}

const SELLER_NAMES: Record<string, string> = {
  "itead.cc": "SONOFF", "lilygo.cc": "LILYGO", "clockworkpi.com": "ClockworkPi",
  "shop.geekmagic.cc": "GeekMagic", "ulanzi.com": "Ulanzi", "pishop.us": "PiShop",
};

function shopping(device: DeviceEntry, locale: WallLocale): Pick<WallItem, "price" | "note" | "buy" | "alternateBuy"> {
  const ja = locale === "ja";
  const shop = ja ? japaneseSellersFor(device.id).find((entry) => entry.inStock) : undefined;
  if (shop) {
    return {
      price: `${yen(shop.priceJpy)}（税込）`,
      note: `${shop.product}（${japaneseDate(shop.checked)}確認）`,
      buy: { href: shop.url, seller: shop.seller, label: `${shop.seller}で見る`, paid: false },
    };
  }
  const range = boardPriceRange(device.est_used_price_usd_min, device.est_used_price_usd_max);
  const price = range ? (ja ? range.replace("$", "US$") : range) : undefined;
  const tags = affiliateTagsFromEnv();
  if (!device.buy_url) {
    const query = ebayQueryFor(device.id, device.name);
    return { price, note: sellerSelection(device.id, locale), buy: {
      href: ebayNewestUrl(query, tags), seller: "eBay", label: ja ? "eBay で中古を探す" : "Find one on eBay", paid: Boolean(tags.ebayCampaignId),
    } };
  }
  const known = retailerLabel(device.buy_url);
  const seller = SELLER_NAMES[known] ?? known;
  const href = affiliateUrl(device.buy_url, tags);
  const out = device.stock?.status;
  const capacity = sellerCapacity(device.id);
  const selection = sellerSelection(device.id, locale);
  const stock = out === "end_of_life" ? (ja ? "販売終了" : "No longer made")
    : out ? (ja ? "前回の確認時は在庫切れ" : "Sold out when last checked") : undefined;
  const shopLink = (name: string) => ja ? `${seller}で${name}版を見る` : `View ${name} at ${seller}`;
  return {
    // Amazon only allows prices that come from its own API beside its links.
    price: seller === "Amazon" ? undefined : price,
    note: [stock, capacity ? undefined : selection].filter(Boolean).join(" · ") || undefined,
    buy: { href, seller, paid: href !== device.buy_url,
      label: capacity ? shopLink(capacity.primary) : ja ? `${seller}（海外）で見る` : out || selection ? `See it at ${seller}` : `Buy at ${seller}` },
    alternateBuy: capacity && { href: capacity.url, seller, label: shopLink(capacity.alternate), paid: false },
  };
}

export function wallItems(locale: WallLocale): WallItem[] {
  const root = locale === "ja" ? "/ja" : "";
  const place = new Map(sheet.ids.map((id, n) => [id, n]));
  const still = new Set<string>(sheet.still);
  return wallOrder(loadCatalog().devices).map((device) => {
    const uses = usesForDevice(device.id, locale);
    const name = shortHardwareName(device.name, locale);
    const links = [
      { label: locale === "ja" ? "この機種の製作計画・部品表" : "Build plan & parts", href: `${root}/build/${device.id}` },
      ...projectsForDevice(device.id).map(({ useCase, featured }) => ({
        label: useCase.projectTitle[locale] + (featured ? "" : locale === "ja" ? "（別の機種での作例）" : " (alternative hardware)"),
        href: usePath(useCase.slug, locale),
      })),
      ...(uses?.pages ?? []).map((page) => ({ label: page.title, href: page.href })),
    ];
    return {
      id: device.id,
      name: locale === "ja" ? storeLabelJa(name) : name,
      href: `${root}/devices/${device.id}`,
      cell: place.get(device.id) ?? null,
      spins: place.has(device.id) && !still.has(device.id),
      tags: tagsFor(device),
      links: links.slice(0, 3),
      builds: uses?.builds.length ?? 0,
      ...shopping(device, locale),
    };
  });
}
