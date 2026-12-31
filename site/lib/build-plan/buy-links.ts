export type BuyLinkKind = "seller" | "retailer" | "search" | "print";
export type BuyLinkCondition = "new" | "used" | null;

export interface AffiliateTags {
  amazonTag?: string;
  ebayCampaignId?: string;
  /** What Seeed adds after the "?" in an affiliate link, copied from its dashboard. */
  seeedQuery?: string;
  /** The same for Waveshare. */
  waveshareQuery?: string;
}

export interface StoreLink {
  label: string;
  url: string;
  kind: Exclude<BuyLinkKind, "print">;
  note?: string;
}

export interface BuyOption {
  label: string;
  url: string;
  kind: BuyLinkKind;
  condition: BuyLinkCondition;
}

export const BOARD_SLUGS: Record<string, string> = {
  "espressif-esp32-c5-devkitc-1": "esp32-c5-devkitc",
  "ideaspark-esp32-1-9-lcd": "ideaspark-1-9-lcd",
  "seeed-sensecap-indicator": "sensecap-indicator",
  "seeed-reterminal-e1001": "reterminal-e1001",
  "seeed-reterminal-e1002": "reterminal-e1002",
  "home-assistant-voice-pe": "home-assistant-voice-pe",
  "waveshare-esp32-s3-touch-amoled-1-75c": "waveshare-amoled-1-75c",
  "aipi-lite": "aipi-lite",
  "waveshare-esp32-c6-touch-amoled-1-8": "waveshare-c6-amoled-1-8",
  "seeed-sensecap-watcher": "sensecap-watcher",
  "m5stack-sticks3": "sticks3",
  "m5stack-stickc-plus2": "stickc-plus2",
  "raspberry-pi-5": "raspberry-pi-5",
  "raspberry-pi-4b": "raspberry-pi-4b",
  "raspberry-pi-zero-2w": "raspberry-pi-zero-2w",
  "espressif-esp32-c6-devkitc-1": "esp32-c6-devkitc",
  "espressif-esp32-s3-devkitc-1": "esp32-s3-devkitc",
  "waveshare-esp32-c6-lcd-1-47": "waveshare-c6-lcd-1-47",
  "waveshare-esp32-s3-touch-amoled-1-75": "waveshare-amoled-1-75",
  "espressif-esp32-s3-box-3": "esp32-s3-box-3",
  "m5stack-stopwatch": "stopwatch",
  "m5stack-cores3": "cores3",
  "guition-jc3248w535": "jc3248w535",
  "m5stack-core2-v1-0": "core2-v1-0",
  "freenove-fnk0104b": "fnk0104b",
  "m5stack-stackchan": "stackchan",
  "seeed-reterminal-e1003": "reterminal-e1003",
  "waveshare-esp32-p4-wifi6-touch-lcd-3-5": "waveshare-p4-lcd-3-5",
  "waveshare-esp32-s3-touch-lcd-7": "waveshare-lcd-7",
};

const DEVICE_BY_SLUG = new Map(
  Object.entries(BOARD_SLUGS).map(([deviceId, slug]) => [slug, deviceId]),
);

// Boards Meta features on gadgets.muse.ai ("Project Ideas"), with the buy
// links that page uses when they differ from our catalog's seller link.
export const MUSE_FEATURED: ReadonlySet<string> = new Set([
  "raspberry-pi-5",
  "waveshare-esp32-s3-touch-amoled-1-75c",
  "seeed-reterminal-e1002",
  "m5stack-sticks3",
  "aipi-lite",
  "ideaspark-esp32-1-9-lcd",
  "home-assistant-voice-pe",
]);

// Checked against the catalog's seller pages on 2026-12-31. A product family
// link is not a guarantee that the seller preselects the matching option.
const SELECTIONS: Readonly<Record<string, { en: string; ja: string }>> = {
  "m5stack-core2-v1-0": {
    en: "Check the back label for Core2 v1.0. This guide does not apply to v1.1.",
    ja: "本体裏の表記がCore2 v1.0か確認してください。v1.1はこの手順の対象外です。",
  },
  "anbernic-rg35xx": {
    en: "Check for the original RG35XX. The Plus and 2024 editions use different hardware.",
    ja: "初代RG35XXか確認してください。Plusと2024年版はハードウェアが異なります。",
  },
  "m5stack-stackchan": {
    en: "Look for the K151 robot with its motorized base. A CoreS3 on its own uses a different Muse target.",
    ja: "首振り台座付きのK151が対象です。CoreS3単体とはMuseの書き込み先が異なります。",
  },
  "seeed-reterminal-e1003": {
    en: "Choose the 10.3-inch E1003 (100090602). The panel supports touch, but Muse does not use touch on this model.",
    ja: "10.3インチのE1003（100090602）です。画面はタッチ対応ですが、この機種のMuseではタッチ操作ができません。",
  },
  "seeed-xiao-nrf54l15-sense": {
    en: "Choose the Sense version (101991422) for its microphone. The standard board sends a test tone in Muse.",
    ja: "マイク付きのSense版（101991422）を選んでください。通常版ではMuseに音声の代わりにテスト音が送られます。",
  },
  "seeed-sensecap-watcher": {
    en: "This W1-A is the clear AI Vision Edition. Seeed says it cannot run XiaoZhi AI Chatting firmware.",
    ja: "このW1-Aは透明ケースのAI Vision版です。SeeedによるとXiaoZhi AI Chatting用ファームウェアには非対応です。",
  },
  "freenove-fnk0104b": {
    en: "Check for FNK0104B with touch. The family page also lists FNK0104A without touch.",
    ja: "タッチ対応のFNK0104Bを選んだか確認してください。FNK0104Aはタッチ非対応です。",
  },
  "seeed-respeaker-lite-xiao-esp32s3": {
    en: "Check for Seeed 110061601 with XIAO ESP32S3. Check the speaker and case separately.",
    ja: "XIAO ESP32S3搭載のSeeed 110061601を選び、スピーカーとケースの有無も確認してください。",
  },
  "seeed-sensecap-indicator": {
    en: "This listing is for the D1S. Check the suffix on the box.",
    ja: "海外ショップのリンク先はD1Sです。箱の型番の末尾を確認してください。",
  },
  "lilygo-t-display-s3": {
    en: "Check the model code on the T-Display-S3 listing (H569 or H577).",
    ja: "T-Display-S3の型番がH569かH577かを確認してください。",
  },
  "lilygo-t5-epaper-s3": {
    en: "Check the T5 is the ESP32-S3 version (H578, H580 or H716).",
    ja: "ESP32-S3版のT5（H578・H580・H716）かどうか確認してください。",
  },
  "raspberry-pi-ai-hat-plus": {
    en: "The primary listing is for 13 TOPS. Choose the separate 26 TOPS listing if needed.",
    ja: "主な購入先は13 TOPS版です。26 TOPS版は別の商品ページです。",
  },
  "waveshare-esp32-p4-wifi6-touch-lcd-4-3": {
    en: "If you need a camera, check that it’s included in the selected kit.",
    ja: "カメラを使う場合は、選んだセットに含まれるか確認してください。",
  },
  "waveshare-esp32-c5-touch-lcd-3-5": {
    en: "Check whether the selected kit includes a camera and battery.",
    ja: "選んだセットにカメラとバッテリーが含まれるか確認してください。",
  },
  "sonoff-nspanel-original": {
    en: "Check the original NSPanel format for your region.",
    ja: "初代NSPanelの地域別モデルを確認してください。",
  },
};

export function sellerSelection(deviceId: string, locale: "en" | "ja") {
  return SELECTIONS[deviceId]?.[locale];
}

/** Distinct sellable variants of a single catalog device. */
export function sellerCapacity(deviceId: string) {
  if (deviceId !== "raspberry-pi-ai-hat-plus") return undefined;
  return {
    primary: "13 TOPS", alternate: "26 TOPS",
    url: "https://www.pishop.us/product/raspberry-pi-ai-hat-26-tops/",
  };
}

export const EXTRA_BUY_LINKS: Readonly<Record<string, StoreLink[]>> = {
  "raspberry-pi-5": [
    {
      label: "Walmart",
      url: "https://www.walmart.com/ip/Raspberry-Pi-5-SC1160-8GB-RAM-Single-Board-Computer/5820957894",
      kind: "retailer",
      note: "8 GB model, the link gadgets.muse.ai uses",
    },
  ],
};

// Hand-tuned eBay queries: bare product names pull in cases, screens and
// unrelated kits.
export const EBAY_QUERIES: Readonly<Record<string, string>> = {
  "raspberry-pi-5": "Raspberry Pi 5 board 8GB",
  "raspberry-pi-4b": "Raspberry Pi 4 Model B 4GB board",
  "raspberry-pi-zero-2w": "Raspberry Pi Zero 2 W",
  "waveshare-esp32-s3-touch-amoled-1-75c": "Waveshare ESP32-S3 AMOLED 1.75C",
  "waveshare-esp32-c6-touch-amoled-1-8": "Waveshare ESP32-C6 AMOLED 1.8",
  "seeed-reterminal-e1001": "Seeed reTerminal E1001",
  "seeed-reterminal-e1002": "Seeed reTerminal E1002",
  "m5stack-sticks3": "M5Stack StickS3",
  "m5stack-stickc-plus2": "M5StickC Plus2",
  "aipi-lite": "AiPi Lite",
  "ideaspark-esp32-1-9-lcd": "ideaspark ESP32 1.9 inch display",
  "home-assistant-voice-pe": "Home Assistant Voice Preview Edition",
  "espressif-esp32-c5-devkitc-1": "ESP32-C5-DevKitC-1",
  "seeed-sensecap-indicator": "SenseCAP Indicator D1",
  "seeed-sensecap-watcher": "SenseCAP Watcher",
  "dell-wyse-5070": "Dell Wyse 5070 thin client",
  "hp-t620-plus": "HP t620 Plus thin client",
  "intel-nuc": "Intel NUC mini PC",
  "lenovo-thinkcentre-tiny": "Lenovo ThinkCentre Tiny",
  "espressif-esp32-c6-devkitc-1": "ESP32-C6-DevKitC-1",
  "espressif-esp32-s3-devkitc-1": "ESP32-S3-DevKitC-1 N8R8",
  "waveshare-esp32-c6-lcd-1-47": "Waveshare ESP32-C6-LCD-1.47",
  "seeed-respeaker-lite-xiao-esp32s3": "reSpeaker Lite XIAO ESP32S3",
  "waveshare-esp32-s3-touch-amoled-1-75": "Waveshare ESP32-S3 AMOLED 1.75",
  "espressif-esp32-s3-box-3": "ESP32-S3-BOX-3",
  "m5stack-cardputer-adv": "M5Stack Cardputer ADV",
  "m5stack-stopwatch": "M5Stack StopWatch",
  "m5stack-cores3": "M5Stack CoreS3",
  "guition-jc3248w535": "JC3248W535",
  "m5stack-core2-v1-0": "M5Stack Core2 v1.0 -v1.1",
  "anbernic-rg35xx": "Anbernic RG35XX -Plus -2024 -H -SP",
  "freenove-fnk0104b": "Freenove FNK0104B",
  "m5stack-stackchan": "M5Stack Stack-Chan CoreS3",
  "seeed-reterminal-e1003": "Seeed reTerminal E1003",
  "waveshare-esp32-p4-wifi6-touch-lcd-3-5": "Waveshare ESP32-P4 Touch LCD 3.5",
  "waveshare-esp32-s3-touch-lcd-7": "Waveshare ESP32-S3-Touch-LCD-7",
};

const RETAILERS: Array<[RegExp, string]> = [
  [/(^|\.)amazon\./, "Amazon"],
  [/(^|\.)walmart\.com$/, "Walmart"],
  [/(^|\.)waveshare\.com$/, "Waveshare"],
  [/(^|\.)m5stack\.com$/, "M5Stack"],
  [/(^|\.)seeedstudio\.com$/, "Seeed Studio"],
  [/(^|\.)aipi\.com$/, "AiPi"],
  [/(^|\.)home-assistant\.io$/, "Home Assistant"],
  [/(^|\.)raspberrypi\.com$/, "Raspberry Pi"],
  [/(^|\.)digikey\.com$/, "Digi-Key"],
  [/(^|\.)adafruit\.com$/, "Adafruit"],
  [/(^|\.)sparkfun\.com$/, "SparkFun"],
  [/(^|\.)freenove\.com$/, "Freenove"],
  [/(^|\.)ebay\.com$/, "eBay"],
];

export function boardSlug(deviceId: string): string | null {
  return BOARD_SLUGS[deviceId] ?? null;
}

export function boardPath(deviceId: string): string | null {
  const slug = boardSlug(deviceId);
  return slug ? `/muse/${slug}` : null;
}

export function deviceIdForSlug(slug: string): string | null {
  return DEVICE_BY_SLUG.get(slug) ?? null;
}

export function allBoardSlugs(): string[] {
  return [...DEVICE_BY_SLUG.keys()];
}

export function retailerLabel(url: string): string {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "seller";
  }
  for (const [pattern, label] of RETAILERS) {
    if (pattern.test(host)) return label;
  }
  return host;
}

export function amazonSearchUrl(query: string, affiliate?: AffiliateTags): string {
  const params = [`k=${encodeURIComponent(query)}`];
  if (affiliate?.amazonTag) params.push(`tag=${encodeURIComponent(affiliate.amazonTag)}`);
  return `https://www.amazon.com/s?${params.join("&")}`;
}

/** A seller's product link with our affiliate details, or the same link when we have none for that shop. */
export function affiliateUrl(url: string, affiliate?: AffiliateTags): string {
  const shop = retailerLabel(url);
  const query = shop === "Seeed Studio" ? affiliate?.seeedQuery
    : shop === "Waveshare" ? affiliate?.waveshareQuery
    : shop === "Amazon" && /(^|\.)amazon\.com$/.test(new URL(url).hostname) && affiliate?.amazonTag
      ? `tag=${encodeURIComponent(affiliate.amazonTag)}` : undefined;
  const added = new URLSearchParams(query?.replace(/^[?&]+/, ""));
  if (added.size === 0) return url;
  const link = new URL(url);
  for (const [key, value] of added) link.searchParams.set(key, value);
  return link.toString();
}

/** eBay search sorted by newly listed (_sop=10), US Buy It Now + auctions. */
export function ebayNewestUrl(query: string, affiliate?: AffiliateTags): string {
  const params = [`_nkw=${encodeURIComponent(query)}`, "_sop=10"];
  if (affiliate?.ebayCampaignId) {
    params.push(
      "mkcid=1",
      "mkrid=711-53200-19255-0",
      "siteid=0",
      `campid=${encodeURIComponent(affiliate.ebayCampaignId)}`,
      "toolid=10001",
      "mkevt=1",
    );
  }
  return `https://www.ebay.com/sch/i.html?${params.join("&")}`;
}

/**
 * A catalog name as a shop search. Bracketed notes such as "(thin client)" or
 * "(4GB, discontinued)" hide real listings, but the generation in
 * "(2nd Generation, 2021)" and the chip in "(Exynos)" tell two models apart, so they stay.
 */
export function searchName(name: string): string {
  return name
    .replace(/\(([^)]*)\)/g, (_match, inside: string) =>
      inside.match(/\b(?:\d+(?:st|nd|rd|th) gen(?:eration)?|gen \d+|exynos)\b(?!\/)/i)?.[0] ?? "")
    .replace(/["']/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function ebayQueryFor(deviceId: string, name: string): string {
  return EBAY_QUERIES[deviceId] ?? searchName(name);
}

// eBay exclusion terms aren't model names. Preserve the positive match on
// both Amazon locales and on lists users copy for later.
export function amazonQueryFor(deviceId: string, name: string): string {
  if (deviceId === "anbernic-rg35xx") return "Anbernic RG35XX original";
  return ebayQueryFor(deviceId, name).replace(/\s+-\S+/g, "");
}

/**
 * Seller link first (the catalog's buy_url), then the retailer links
 * gadgets.muse.ai uses, then an Amazon search unless one is already an
 * Amazon link. Deduplicated by URL.
 */
export function buyLinksFor(input: {
  deviceId: string;
  name: string;
  buyUrl: string | null | undefined;
  affiliate?: AffiliateTags;
}): StoreLink[] {
  const links: StoreLink[] = [];
  if (input.buyUrl) {
    const capacity = sellerCapacity(input.deviceId);
    const seller = retailerLabel(input.buyUrl);
    links.push({ label: capacity ? seller + " · " + capacity.primary : seller, url: affiliateUrl(input.buyUrl, input.affiliate), kind: "seller" });
    if (capacity) links.push({ label: seller + " · " + capacity.alternate, url: capacity.url, kind: "retailer" });
  }
  for (const extra of EXTRA_BUY_LINKS[input.deviceId] ?? []) links.push(extra);
  if (!links.some((link) => retailerLabel(link.url) === "Amazon")) {
    links.push({
      label: "Amazon",
      url: amazonSearchUrl(amazonQueryFor(input.deviceId, input.name), input.affiliate),
      kind: "search",
    });
  }
  const seen = new Set<string>();
  return links.filter((link) => {
    if (seen.has(link.url)) return false;
    seen.add(link.url);
    return true;
  });
}
