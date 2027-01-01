import type { BuildPlan, ShoppingList } from "../build-plan/types.js";
import { firstCheck, modelRequirement } from "../build-plan/first-check.js";
import { sellerSelection } from "../build-plan/buy-links.js";
import type { DirectoryEntry, DirectoryText } from "./directory.js";
import { japanesePartSellersFor, japaneseSellersFor } from "./hardware-comparison-japan.js";
import { partNameJa } from "./hardware-comparison-parts.js";
import { applyOwnership, type ComparisonPart, type HardwareComparison } from "./hardware-comparison-pricing.js";
export { applyOwnership, type ComparisonPart, type HardwareComparison } from "./hardware-comparison-pricing.js";

type Device = Pick<DirectoryEntry, "id" | "name" | "support" | "official" | "priceUsd" |
  "priceMaxUsd" | "priceKind" | "priceSource" | "checked"> & Partial<Pick<DirectoryEntry, "firstStep" | "category">>;
type Plan = Pick<BuildPlan, "device_id" | "shopping_list"> & Partial<Pick<BuildPlan, "est_time_label">>;
type Offer = { usd: number; checked: string; source: string; variant?: string; unavailable?: boolean };
type Check = DirectoryText & { source: string };

const boards = new Map<string, Offer>([
  ["waveshare-esp32-s3-touch-amoled-1-75c", {
    usd: 39.99, checked: "2027-01-01", variant: "33692", source: "https://www.waveshare.com/esp32-s3-touch-amoled-1.75c.htm?sku=33692",
  }],
  ["waveshare-esp32-s3-touch-amoled-1-75", {
    usd: 29.99, checked: "2027-01-01", variant: "31261", source: "https://www.waveshare.com/esp32-s3-touch-amoled-1.75.htm?sku=31261",
  }],
  ["raspberry-pi-4b", { usd: 120, variant: "4 GB", checked: "2027-01-01", source: "https://www.adafruit.com/product/4296" }],
  ["raspberry-pi-5", { usd: 110, variant: "4 GB", checked: "2027-01-01", source: "https://www.pishop.us/product/raspberry-pi-5-4gb/" }],
  ["raspberry-pi-zero-2w", {
    usd: 19.05, checked: "2027-01-01", unavailable: true, source: "https://www.adafruit.com/product/5291",
  }],
  ["m5stack-cardputer-adv", { usd: 29.90, checked: "2027-01-01", source: "https://shop.m5stack.com/products/m5stack-cardputer-adv-version-esp32-s3" }],
  ["m5stack-stopwatch", { usd: 45, checked: "2027-01-01", source: "https://shop.m5stack.com/products/m5stack-stopwatch-dev-kit-esp32-s3" }],
  ["m5stack-stackchan", { usd: 99, checked: "2027-01-01", source: "https://shop.m5stack.com/products/stackchan-kawaii-co-created-open-source-ai-desktop-robot" }],
]);
const dataCable: Offer = { usd: 9.95, checked: "2027-01-01", source: "https://www.adafruit.com/product/4199" };

const piStorage: Offer = {
  usd: 19.95, checked: "2027-01-01", variant: "32 GB",
  source: "https://www.pishop.us/product/class-10-microsd-card-with-raspberry-pi-os-bookworm-32gb/",
};
const piAccessories = new Map<string, Offer>([
  ["USB-C power supply (5.1 V / 3 A)", {
    usd: 8.80, variant: "US", checked: "2027-01-01", source: "https://www.pishop.us/product/raspberry-pi-15w-power-supply-us-black/",
  }],
  ["Official 27 W USB-C power supply", {
    usd: 12.95, variant: "US", checked: "2027-01-01", source: "https://www.pishop.us/product/raspberry-pi-27w-usb-c-power-supply-black-us/",
  }],
  ["Micro-USB power supply (5 V / 2.5 A)", {
    usd: 8.75, variant: "US", checked: "2027-01-01", source: "https://www.pishop.us/product/micro-usb-power-supply-5-1v-2-5a-ul-listed/",
  }],
  ["microSD card, 32 GB or larger", piStorage],
  ["microSD card, 16 GB or larger", piStorage],
]);

function accessoryOffer(id: string, part: ShoppingList["items"][number]) {
  if (id.startsWith("raspberry-pi-") && boards.has(id)) return piAccessories.get(part.name);
  if (part.url === dataCable.source || (id === "m5stack-cardputer-adv" && part.name === "USB data cable")) return dataCable;
}

const checks = new Map<string, Check>([
  ["waveshare-esp32-s3-touch-amoled-1-75c", {
    en: "Look for 1.75C and 32 MB flash. This price is for 33692 without a battery. The 33691 kit includes one.",
    ja: "末尾のCとフラッシュ32 MBを確認します。ここでの価格は電池なしの33692です。33691は電池付きです。",
    source: "https://docs.waveshare.com/ESP32-S3-Touch-AMOLED-1.75C",
  }],
  ["waveshare-esp32-s3-touch-amoled-1-75", {
    en: "Choose 1.75 without C, with 16 MB flash. This is the standard 31261. Muse support is experimental.",
    ja: "末尾にCのない1.75で、フラッシュは16 MBです。標準版31261の価格を表示しています。Muse対応は実験段階です。",
    source: "https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md",
  }],
  ["raspberry-pi-4b", {
    en: "Match the Pi 4 Model B label. This example uses the 4 GB board, USB-C power and a 32 GB card.",
    ja: "Pi 4 Model Bの印字を確認します。4 GB版とUSB-C電源、32 GBのカードで試算します。",
    source: "https://www.raspberrypi.com/products/raspberry-pi-4-model-b/",
  }],
  ["raspberry-pi-5", {
    en: "Check the Pi 5 label and power supply. This example uses 4 GB and the 27 W USB-C adapter.",
    ja: "Pi 5の印字と電源を確認します。4 GB版と27 WのUSB-C電源で試算します。",
    source: "https://www.raspberrypi.com/products/raspberry-pi-5/",
  }],
  ["raspberry-pi-zero-2w", {
    en: "Match Zero 2 W, without a header. Use Micro USB for power. A wired USB accessory may also need an OTG adapter.",
    ja: "ピンヘッダーなしのZero 2 Wが対象です。電源はMicro USBです。有線USB機器にはOTGアダプターが必要な場合があります。",
    source: "https://www.raspberrypi.com/products/raspberry-pi-zero-2-w/",
  }],
  ["m5stack-cardputer-adv", {
    en: "Match K132-ADV to the ADV build. The v1.1 keyboard uses a different firmware target.",
    ja: "ADV版の対象はK132-ADVです。v1.1はキーボードの制御方法が異なり、別のビルドを使います。",
    source: "https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md#cardputer-v11-port",
  }],
  ["m5stack-cardputer-v1-1", {
    en: "K132-V11 is discontinued. It has its own SDK target. Use the v1.1 instructions.",
    ja: "生産終了のK132-V11には専用のSDK設定があります。v1.1の手順を使ってください。",
    source: "https://github.com/meta/muse-gadget-sdk/blob/main/esp32/devices/README.md#cardputer-v11-port",
  }],
  ["m5stack-stackchan", {
    en: "K151 includes the robot base, CoreS3 and a USB-A to USB-C cable. Check that the cable works for data on your computer before buying another.",
    ja: "K151には台座、CoreS3、USB-A–USB-Cケーブルが付属します。買い足す前にパソコンでデータ通信ができるか確認します。",
    source: boards.get("m5stack-stackchan")!.source,
  }],
  ["m5stack-stopwatch", {
    en: "Check for C152. The kit lists the watch alone. Use a USB-C cable that carries data.",
    ja: "型番はC152です。付属品欄にあるのは本体のみです。データ通信対応のUSB-Cケーブルを用意します。",
    source: boards.get("m5stack-stopwatch")!.source,
  }],
]);

function link(url?: string | null) {
  if (!url?.startsWith("https://")) return null;
  try {
    const parsed = new URL(url);
    return parsed.username || parsed.password ? null : url;
  } catch { return null; }
}

function buyerCheck(device: Device) {
  const exact = checks.get(device.id);
  if (exact) return { check: { en: exact.en, ja: exact.ja }, check_source: exact.source };
  const en = sellerSelection(device.id, "en");
  const ja = sellerSelection(device.id, "ja");
  const [firstEn, firstJa] = modelRequirement(device.id) ?? firstCheck(device);
  const fallback = device.support === "reference" && device.firstStep ? device.firstStep : { en: firstEn, ja: firstJa };
  return { check: en && ja ? { en, ja } : fallback, check_source: link(device.official) };
}

function japanOffer(deviceId: string, board: boolean, part: string): ComparisonPart["japan"] {
  // Do not substitute a different package solely because it is in stock.
  const offer = board ? japaneseSellersFor(deviceId).find(item => {
    if (deviceId === "m5stack-stackchan") return !item.product.includes("K151-R");
    if (deviceId === "raspberry-pi-zero-2w") return !item.product.includes("2 WH");
    return true;
  }) : japanesePartSellersFor(part)[0];
  if (!offer || !link(offer.url)) return null;
  return {
    seller: offer.seller, product: offer.product, price_jpy: offer.priceJpy, in_stock: offer.inStock,
    checked: offer.checked, source: offer.url,
  };
}

function itemFor(device: Device, list?: ShoppingList, entry?: ShoppingList["items"][number]): ComparisonPart {
  const board = !entry || entry.part_id === "board";
  const label = entry?.name ?? device.name;
  const offer = board ? boards.get(device.id) : accessoryOffer(device.id, entry);
  // A more recent check of this exact seller and variant takes precedence.
  const stock = board && (!offer || (list?.board_stock?.checked ?? "") > offer.checked) ? list?.board_stock : undefined;
  const dated = board ? list?.board_price_checked ?? device.checked : list?.price_checked ?? null;
  const price = offer?.usd ?? (entry ? entry.est_price_usd : device.priceUsd);
  const upper = board && !offer ? device.priceMaxUsd : null;
  const shop = link(offer?.source) ?? (entry?.url_kind === "buy" || entry?.url_kind === "print" ? link(entry.url) : null);
  return {
    part_id: entry?.part_id ?? "board",
    ownership_key: board ? device.id : device.id + "/" + entry.part_id,
    name: { en: label, ja: board ? device.name : partNameJa(label) },
    quantity: entry?.qty ?? 1, required: entry?.required ?? true, owned: false,
    price_usd: price,
    max_price_usd: price != null && upper != null && upper > price ? upper : null,
    price_kind: price == null ? "unknown" : offer ? "seller" : "estimate",
    unavailable: !!offer?.unavailable || !!stock,
    unavailable_reason: stock?.status ?? (offer?.unavailable ? "out_of_stock" : null),
    stock_checked: stock?.checked ?? (offer?.unavailable ? offer.checked : null),
    variant: offer?.variant ?? null,
    in_box: device.id === "m5stack-stackchan" && label === "USB-C data cable" ? {
      en: "K151 comes with an A-to-C cable. The upper estimate allows for a replacement if the included cable cannot transfer data or your computer needs USB-C.",
      ja: "K151にはA–Cケーブルが付属します。上限額は付属品でデータ通信ができない場合やPC側がUSB-Cの場合の買い足し分を含みます。",
    } : null,
    checked: price == null ? null : offer?.checked ?? dated,
    source: shop ?? (board ? link(device.priceSource) ?? link(device.official) : null),
    japan: japanOffer(device.id, board, label),
  };
}

/** Compare a real plan only with its own directory record. Reference profiles
 * retain any dated device price but can never imply a build or a build total. */
export function hardwareComparison(device: Device, plan?: Plan | null, owned: readonly string[] = []): HardwareComparison {
  const matched = device.support === "build" && plan?.device_id === device.id ? plan : null;
  const list = matched?.shopping_list;
  // Some plans use zero-quantity informational rows for model selection.
  const orderable = list?.items.filter(item => item.qty > 0);
  const parts = orderable?.some(item => item.part_id === "board" && item.required)
    ? orderable.map(item => itemFor(device, list, item)) : [itemFor(device, list)];
  const time = matched?.est_time_label;
  return applyOwnership({
    device_id: device.id, support: device.support,
    scope: device.support === "reference" ? "reference"
      : parts.some(p => p.required && p.part_id !== "board") ? "listed_parts" : "device_only",
    ...buyerCheck(device),
    setup_time: time ? { en: time, ja: time.replace("~", "約").replace(" hr setup", "時間").replace("-", "〜") } : null,
    items: parts,
  }, owned);
}
