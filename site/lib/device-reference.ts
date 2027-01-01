import "server-only";
import { cameraManual, referenceTitle } from "./build-plan/references";
import { firmwareDescription, firmwareTitle } from "../app/ja/firmware/ContentFirmware";
import { recordDescription, recordTitle } from "../app/ja/reverse-engineering/ContentEvidence";
import { boardPath } from "./board-slugs";
import { sellerCapacity, sellerSelection } from "./build-plan/buy-links";
import { loadCatalog } from "./catalog";
import renderSources from "./catalog-render-sources.json";
import { allFirmwarePlaybooks } from "./firmware-pages";
import { makerProjects } from "./maker-projects";
import { getBoardModel } from "./models/boards";
import type { Platform, PlatformBoard } from "./platform-types";
import { loadPlatforms } from "./platforms";
import { getBoardRender } from "./renders";
import { allReverseEngineeringExamples } from "./reverse-engineering-pages";
import { applyBrickRiskSafety } from "./safety";
import { SEO_SITE_URL } from "./seo-schema";
import type { DeviceEntry } from "./types";
import { humanNote } from "./ui/labels";
import { boardPriceRange } from "./ui/price";

// Everything a device page (/devices/<id> and /ja/devices/<id>) shows beyond
// the editorial and the owner reviews: specification rows, source links, the
// render, links to the device's other Hackshop pages, the meta description and
// the structured data. All of it is derived from catalog.json, platforms.json
// and the lookups the other sections already use. A field the data does not
// carry produces no row: missing stays missing.

export type DeviceLocale = "en" | "ja";

export interface SpecRow {
  /** Stable key, unique on a page. */
  id: string;
  label: string;
  value: string;
  /** Catalog free text that only exists in English, shown as-is on the Japanese page. */
  valueLang?: "en";
  /** How to read the value, for example what a 1 to 5 scale means. */
  hint?: string;
  /** Source the catalog records for this value. */
  href?: string;
}

export interface SpecGroup {
  id: string;
  title: string;
  rows: SpecRow[];
}

export interface PlatformListing {
  platform: Pick<Platform, "id" | "name" | "docs_url" | "tiers">;
  board: PlatformBoard;
}

export type DeviceSourceKind = "firmware" | "seller" | "dimensions" | "flash" | "platform" | "render";

export interface DeviceSource {
  url: string;
  label: string;
  kind: DeviceSourceKind;
  kindLabel: string;
}

export type RelatedKind = "build" | "muse" | "model" | "firmware" | "reverse-engineering";

export interface RelatedLink {
  kind: RelatedKind;
  kindLabel: string;
  href: string;
  title: string;
  description: string;
}

export interface DeviceImage {
  /** Image shown on the page. */
  src: string;
  width: number;
  height: number;
  alt: string;
  /** What the render shows, from the gallery's render notes. */
  caption: { text: string; lang: DeviceLocale } | null;
  /** Largest version of the same image, for structured data. */
  full: { src: string; width: number; height: number };
}

/** Count and average from the owner-review store. Only real data may be passed. */
export interface DeviceReviewSummary {
  count: number;
  average: number | null;
}

export interface DeviceReference {
  device: DeviceEntry;
  title: string;
  description: string;
  /** Short facts for the line above the page heading. */
  facts: string[];
  specs: SpecGroup[];
  sources: DeviceSource[];
  image: DeviceImage | null;
  galleryHref: string;
  /** Exploded 3D model page, when the device has one. */
  modelHref: string | null;
  related: RelatedLink[];
  jsonLd: Record<string, unknown>;
}

export const DEVICE_DESCRIPTION_MAX = 155;
// Japanese characters are about twice as wide, so search results cut them sooner.
const JAPANESE_DESCRIPTION_TARGET = 110;

type Copy = Record<DeviceLocale, string>;
const pick = (copy: Copy, locale: DeviceLocale) => copy[locale];

// ── Labels ───────────────────────────────────────────────────────────────

// `noun` is how a sentence names the category. "other" has none: the data does
// not say what kind of device it is, so sentences leave the noun out.
const CATEGORY: Record<DeviceEntry["category"], Copy & { noun: string | null }> = {
  display: { en: "Display", ja: "ディスプレイ", noun: "display" },
  speaker: { en: "Speaker", ja: "スピーカー", noun: "speaker" },
  input: { en: "Input device", ja: "入力機器", noun: "input device" },
  sensor: { en: "Sensor", ja: "センサー", noun: "sensor" },
  bulb: { en: "Lighting", ja: "照明", noun: "smart light" },
  sbc: { en: "Single-board computer", ja: "シングルボードコンピューター", noun: "single-board computer" },
  handheld: { en: "Handheld", ja: "携帯機器", noun: "handheld device" },
  "mini-pc": { en: "Mini PC", ja: "ミニPC", noun: "mini PC" },
  wearable: { en: "Wearable", ja: "ウェアラブル", noun: "wearable" },
  router: { en: "Router", ja: "ルーター", noun: "router" },
  other: { en: "Other hardware", ja: "その他の機器", noun: null },
};

// The closed tag vocabulary in tags.md. A test checks every tag has both labels.
const TAGS: Record<string, Copy> = {
  display: { en: "Screen", ja: "画面付き" },
  "framed-art": { en: "Framed wall art", ja: "額装・壁掛け表示" },
  "e-ink": { en: "E-ink", ja: "電子ペーパー" },
  ambient: { en: "Ambient display", ja: "アンビエント表示" },
  voice: { en: "Voice", ja: "音声入出力" },
  "audio-out": { en: "Audio output", ja: "音声出力" },
  drone: { en: "Ambient sound", ja: "環境音" },
  input: { en: "Buttons and input", ja: "入力操作" },
  kiosk: { en: "Kiosk", ja: "キオスク端末" },
  wearable: { en: "Wearable", ja: "ウェアラブル" },
  sensor: { en: "Sensing", ja: "センサー" },
  bulb: { en: "Lighting", ja: "照明" },
  "color-cycle": { en: "Color animation", ja: "色のアニメーション" },
  sbc: { en: "Single-board computer", ja: "シングルボードコンピューター" },
  "mini-pc": { en: "Mini PC", ja: "ミニPC" },
  "low-power": { en: "Low power", ja: "低消費電力" },
  "agent-gadget": { en: "AI agent body", ja: "AIエージェントの本体" },
  retrogaming: { en: "Retro gaming", ja: "レトロゲーム" },
  handheld: { en: "Handheld", ja: "携帯型" },
  network: { en: "Networking", ja: "ネットワーク機器" },
  iot: { en: "Connected device", ja: "ネットワーク接続機器" },
  peripheral: { en: "Peripheral", ja: "周辺機器" },
  educational: { en: "Learning", ja: "学習向け" },
  industrial: { en: "Industrial", ja: "産業用" },
  "creative-coding": { en: "Creative coding", ja: "クリエイティブコーディング" },
};

/** Label for a catalog tag, or null when the vocabulary has grown past this table. */
export function deviceTagLabel(tag: string, locale: DeviceLocale): string | null {
  return TAGS[tag]?.[locale] ?? null;
}

const COMMUNITY: Record<DeviceEntry["community_size_bucket"], Copy> = {
  tiny: { en: "Tiny", ja: "ごく小規模" },
  small: { en: "Small", ja: "小規模" },
  active: { en: "Active", ja: "活発" },
  thriving: { en: "Thriving", ja: "非常に活発" },
};

const PROVENANCE: Record<DeviceEntry["brick_provenance"], Copy> = {
  "founder-verified": { en: "Checked first-hand by Hackshop", ja: "Hackshop が実機で確認" },
  "community-reported": { en: "Community reports", ja: "コミュニティの報告" },
  "vendor-docs": { en: "Vendor documentation. The risk score is an estimate.", ja: "メーカーの資料（リスクの数値は推定）" },
  "llm-inferred": {
    en: "LLM-inferred and not verified. Confirm with the device's community before flashing.",
    ja: "LLM による推定で、未検証です。書き込み前にコミュニティの情報で確認してください。",
  },
};

const CHIPS: Record<string, string> = {
  esp32: "ESP32", esp32c5: "ESP32-C5", esp32c6: "ESP32-C6", esp32s3: "ESP32-S3",
};

const INTERFACES: Record<string, Copy> = {
  usb: { en: "USB", ja: "USB" }, i2c: { en: "I2C", ja: "I2C" }, spi: { en: "SPI", ja: "SPI" },
  gpio: { en: "GPIO", ja: "GPIO" }, uart: { en: "UART", ja: "UART" }, wifi: { en: "Wi-Fi", ja: "Wi-Fi" },
  ble: { en: "Bluetooth LE", ja: "Bluetooth LE" }, ros2: { en: "ROS 2", ja: "ROS 2" },
  hdmi: { en: "HDMI", ja: "HDMI" }, aux: { en: "Aux audio", ja: "AUX 音声" }, power: { en: "Power", ja: "電源" },
};

const SIZE_CONFIDENCE: Record<NonNullable<DeviceEntry["physical"]>["size_confidence"], Copy> = {
  published: { en: "vendor-published", ja: "メーカー公表値" },
  drawing: { en: "from the dimension drawing", ja: "寸法図による" },
  approximate: { en: "approximate", ja: "概算" },
  conflicting: { en: "sources disagree", ja: "資料により数値が異なる" },
};

const FACES: Record<string, Copy> = {
  front: { en: "front", ja: "前面" }, back: { en: "back", ja: "背面" }, top: { en: "top", ja: "上面" },
  bottom: { en: "bottom", ja: "底面" }, left: { en: "left", ja: "左側面" }, right: { en: "right", ja: "右側面" },
};

const PRINTABLES: Record<string, Copy> = {
  "desk-stand": { en: "Desk stand", ja: "卓上スタンド" },
  enclosure: { en: "Enclosure", ja: "ケース" },
};

const TIERS: Record<string, Copy> = {
  "full-ui": { en: "Screen and voice", ja: "画面と音声" },
  status: { en: "Status screen", ja: "ステータス表示" },
  linux: { en: "Linux box", ja: "Linux 機" },
  "voice-ui": { en: "Voice and touch screen", ja: "音声とタッチ画面" },
  "voice-satellite": { en: "Voice satellite", ja: "音声サテライト" },
  "ble-gadget": { en: "Bluetooth gadget", ja: "Bluetooth ガジェット" },
};

// Ski-style levels from lib/core/difficulty.ts, with the labels the Japanese build page uses.
const BUILD_LEVEL: Record<"green" | "blue" | "black", Copy> = {
  green: { en: "Beginner", ja: "初級" },
  blue: { en: "Intermediate", ja: "中級" },
  black: { en: "Expert", ja: "上級" },
};

const COMPUTE: Record<string, Copy> = {
  light: { en: "Light", ja: "軽量" },
  standard: { en: "Standard", ja: "標準" },
  desktop: { en: "Desktop class", ja: "デスクトップ級" },
};

const SOURCE_KIND: Record<Exclude<DeviceSourceKind, "platform">, Copy> = {
  firmware: { en: "Firmware and documentation", ja: "ファームウェア・技術資料" },
  seller: { en: "Seller page", ja: "販売ページ" },
  dimensions: { en: "Dimensions", ja: "寸法の出典" },
  flash: { en: "Flashing notes", ja: "書き込み手順の出典" },
  render: { en: "Reference for the 3D render", ja: "3Dレンダリングの参考資料" },
};

const RELATED_KIND: Record<RelatedKind, Copy> = {
  build: { en: "Build plan", ja: "製作計画" },
  muse: { en: "Muse board guide", ja: "Muse 対応情報" },
  model: { en: "3D model", ja: "3D モデル" },
  firmware: { en: "Firmware playbook", ja: "ファームウェアの記録" },
  "reverse-engineering": { en: "Reverse-engineering example", ja: "改造・解析の事例" },
};

// ── Formatting ───────────────────────────────────────────────────────────

function num(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

function list(items: string[], locale: DeviceLocale): string {
  return items.join(locale === "ja" ? "、" : ", ");
}

function sentenceList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function sourceLabel(value: string): string {
  try {
    const url = new URL(value);
    if (url.hostname === "github.com") {
      const repo = url.pathname.split("/").filter(Boolean).slice(0, 2).join("/");
      if (repo) return repo;
    }
    return url.hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
}

function usbType(value: string): string {
  const known: Record<string, string> = { "usb-c": "USB-C", "micro-usb": "Micro-USB", "usb-a": "USB-A", "mini-usb": "Mini-USB" };
  return known[value.toLowerCase()] ?? value;
}

function hours(min: number | undefined, max: number | undefined, locale: DeviceLocale): string | null {
  const low = min ?? max;
  const high = max ?? min;
  if (low === undefined || high === undefined) return null;
  if (locale === "ja") return low === high ? `約 ${num(low)} 時間` : `${num(low)}～${num(high)} 時間`;
  if (low === high) return `About ${num(low)} ${low === 1 ? "hour" : "hours"}`;
  return `${num(low)}–${num(high)} hours`;
}

function chipOf(listings: PlatformListing[]): string | null {
  const chip = listings.find((item) => item.board.chip)?.board.chip;
  return chip ? (CHIPS[chip] ?? chip.toUpperCase()) : null;
}

function priceOf(device: DeviceEntry): string | null {
  return boardPriceRange(device.est_used_price_usd_min, device.est_used_price_usd_max);
}

// ── Lookups ──────────────────────────────────────────────────────────────

/** Every platforms.json entry for a device (a board can be listed by more than one platform). */
export function platformListingsFor(deviceId: string): PlatformListing[] {
  return loadPlatforms().flatMap((platform) =>
    platform.boards.filter((board) => board.device_id === deviceId).map((board) => ({ platform, board })));
}

/** The device's cover image: the Blender render the gallery and the device page already use. */
export function deviceImage(device: Pick<DeviceEntry, "id" | "name">, locale: DeviceLocale): DeviceImage | null {
  const render = getBoardRender(device.id);
  if (!render) return null;
  const shown = render.poster ?? render.hero;
  const notes = (renderSources as Record<string, { detail?: string; detailJa?: string }>)[device.id];
  const caption = locale === "ja" && notes?.detailJa ? { text: notes.detailJa, lang: "ja" as const }
    : notes?.detail ? { text: notes.detail, lang: "en" as const } : null;
  return {
    src: shown.src, width: shown.width, height: shown.height,
    alt: locale === "ja" ? `${device.name} の3Dレンダリング` : `3D render of the ${device.name}`,
    caption,
    full: { src: render.hero.src, width: render.hero.width, height: render.hero.height },
  };
}

// ── Specifications ───────────────────────────────────────────────────────

/** Specification groups for a device. Groups and rows exist only for data the device has. */
export function deviceSpecGroups(device: DeviceEntry, listings: PlatformListing[], locale: DeviceLocale): SpecGroup[] {
  const ja = locale === "ja";
  const groups: SpecGroup[] = [];
  const add = (id: string, title: string, rows: Array<SpecRow | null>) => {
    const present = rows.filter((row): row is SpecRow => row !== null && row.value.trim() !== "");
    if (present.length > 0) groups.push({ id, title, rows: present });
  };
  const fact = (id: string, label: string, value: string | null | undefined, extra: Partial<SpecRow> = {}): SpecRow | null =>
    value ? { id, label, value, ...extra } : null;
  /** English-only catalog prose. Shown as-is and marked as English on the Japanese page. */
  const prose = (id: string, label: Copy, value: string | null | undefined, extra: Partial<SpecRow> = {}): SpecRow | null =>
    value?.trim() ? { id, label: ja ? `${label.ja}（英語）` : label.en, value: value.trim(), ...(ja ? { valueLang: "en" as const } : {}), ...extra } : null;

  // At a glance
  const tags = device.idea_fit_tags.map((tag) => deviceTagLabel(tag, locale)).filter((label): label is string => label !== null);
  const price = priceOf(device);
  const priceNote = listings.find((item) => item.board.price_note)?.board.price_note;
  add("overview", ja ? "概要" : "At a glance", [
    fact("category", ja ? "分類" : "Category", CATEGORY[device.category][locale]),
    fact("tags", ja ? "向いている用途" : "Good for", list(tags, locale)),
    price ? {
      id: "price", label: ja ? "参考価格（米ドル）" : "Estimated price (USD)", value: price,
      hint: ja ? "カタログに記録した目安です。購入前に販売店の表示を確認してください。"
        : "A catalog estimate. Check the seller's page before you buy.",
    } : null,
    prose("price-note", { en: "Price note", ja: "価格の補足" }, priceNote),
    fact("setup", ja ? "初回の作業時間の目安" : "Estimated first setup", hours(device.est_setup_hours_min, device.est_setup_hours_max, locale)),
    fact("community", ja ? "コミュニティの規模" : "Community", COMMUNITY[device.community_size_bucket][locale]),
    { id: "checked", label: ja ? "カタログの最終確認日" : "Catalog entry last checked", value: device.last_verified },
  ]);

  // Hardware
  const display = listings.map((item) => item.board.features).find((features) => typeof features.display_in === "number");
  const displayValue = display
    ? (ja ? `${display.display_in} インチ${display.round_display === true ? "（円形）" : ""}`
      : `${display.display_in}-inch${display.round_display === true ? ", round" : ""}`)
    : null;
  const interfaces = (device.interfaces ?? []).map((token) => INTERFACES[token]?.[locale] ?? token);
  const watts = (value: number | undefined) => (value === undefined ? null : `${num(value)} W`);
  const kilograms = (value: number | undefined) => (value === undefined ? null : `${num(value)} kg`);
  add("hardware", ja ? "ハードウェア" : "Hardware", [
    fact("chip", ja ? "チップ" : "Chip", chipOf(listings)),
    fact("display", ja ? "画面" : "Display", displayValue),
    fact("interfaces", ja ? "接続方式" : "Connectivity", list(interfaces, locale)),
    fact("power-draw", ja ? "消費電力（標準）" : "Typical power draw", watts(device.power_draw_w)),
    fact("power-supply", ja ? "供給できる電力" : "Power it can supply", watts(device.power_supply_w)),
    fact("mass", ja ? "質量" : "Mass", kilograms(device.mass_kg)),
    fact("payload", ja ? "可搬質量" : "Rated payload", kilograms(device.payload_kg)),
  ]);

  // Size and ports
  const physical = device.physical;
  if (physical) {
    const { w, h, t } = physical.size_mm;
    const size = [w, h, ...(t === null ? [] : [t])].map(num).join(" × ");
    const confidence = SIZE_CONFIDENCE[physical.size_confidence][locale];
    const usb = physical.usb;
    const faces = usb ? usb.faces.map((face) => FACES[face]?.[locale] ?? face) : [];
    const usbValue = usb && usb.count > 0
      ? `${usb.count > 1 ? `${usb.count} × ` : ""}${usbType(usb.type)}${faces.length > 0 ? (ja ? `（${list(faces, locale)}）` : ` (${list(faces, locale)})`) : ""}`
      : null;
    const printable = physical.printables.map((part) => PRINTABLES[part]?.[locale] ?? part);
    add("physical", ja ? "寸法と端子" : "Size and ports", [
      fact("size", ja ? "外形寸法" : "Size", ja ? `${size} mm（${confidence}）` : `${size} mm (${confidence})`, { href: physical.source_url }),
      prose("size-note", { en: "Size note", ja: "寸法の補足" }, physical.size_note),
      fact("weight", ja ? "重さ" : "Weight", physical.mass_g === null ? null : `${num(physical.mass_g)} g`),
      fact("usb", ja ? "USB 端子" : "USB", usbValue),
      prose("usb-note", { en: "USB note", ja: "USB 端子の補足" }, usb?.note),
      fact("case", ja ? "筐体" : "Enclosure",
        physical.comes_in_case ? (ja ? "筐体あり" : "Has its own enclosure") : (ja ? "筐体なし（基板のみ）" : "Bare board")),
      prose("mounting", { en: "Mounting", ja: "取り付け方法" }, physical.mounting),
      fact("printables", ja ? "Hackshop の造形データ" : "Printable parts on Hackshop", list(printable, locale)),
    ]);
  }

  // Hackability and risk. The brick-risk wording follows the shared safety rule:
  // no number for an AI-inferred risk on hardware that cannot be recovered, and
  // the rule's own "unverified" label, inside the value, for any other AI-inferred risk.
  const safety = applyBrickRiskSafety(device);
  const inferred = safety.brick_risk !== null && safety.brick_risk_disclaimer !== null;
  const brickRisk = safety.brick_risk === null ? (ja ? "不明。書き込み前に調査が必要です。" : "Not known. Research before flashing.")
    : inferred ? (ja ? `${safety.brick_risk}/5（LLM による推定、未検証）` : safety.brick_risk_label)
    : `${safety.brick_risk} / 5`;
  add("hacking", ja ? "改造の難しさとリスク" : "Hackability and risk", [
    fact("hack-difficulty", ja ? "改造の難易度" : "Hack difficulty", `${device.hack_difficulty} / 5`, {
      hint: ja ? "1 は公開ファームウェアを書き込むだけで使える水準、5 は基板レベルの解析が必要な水準です。"
        : "1 is plug-and-play firmware. 5 is board-level reverse engineering.",
    }),
    // The scale hint reads the score as a fact, so it only accompanies a score with a named basis.
    fact("brick-risk", ja ? "文鎮化（復旧不能）のリスク" : "Brick risk", brickRisk,
      safety.brick_risk === null || inferred ? {} : {
        hint: ja ? "1 は復旧不能になりにくく、5 は復旧不能になりやすいことを示します。" : "1 is unbrickable. 5 is easily bricked for good.",
      }),
    fact("risk-source", ja ? "リスク評価の根拠" : "Risk rating based on", PROVENANCE[device.brick_provenance][locale]),
  ]);

  // One group per platform that lists the board. Feature flags describe what the
  // platform's build uses, so only working features are listed.
  for (const { platform, board } of listings) {
    const key = (name: string) => `${platform.id}-${name}`;
    const platformFact = (name: string, label: string, value: string | null | undefined) =>
      value ? { id: key(name), label, value } : null;
    const features = board.features;
    const works = platform.id === "muse-esp32" ? museFeatures(board, locale) : [];
    const level = board.difficulty?.level;
    const compute = typeof features.compute === "string" ? COMPUTE[features.compute]?.[locale] : null;
    const bluetooth = platform.id !== "muse-linux" || typeof features.ble_builtin !== "boolean" ? null
      : features.ble_builtin ? (ja ? "内蔵" : "Built in") : (ja ? "非搭載（USB アダプターが必要）" : "Not built in. Needs a USB adapter.");
    add(`platform-${platform.id}`, ja ? `${platform.name} での対応状況` : `${platform.name} support`, [
      platformFact("support", ja ? "対応状況" : "Support",
        board.support === "official" ? (ja ? "公式対応" : "Officially supported") : (ja ? "対応候補（公式の一覧には未掲載）" : "Possible. Not on the official list.")),
      platformFact("tier", ja ? "ボード区分" : "Board tier", TIERS[board.tier]?.[locale] ?? (ja ? null : platform.tiers.find((tier) => tier.id === board.tier)?.label)),
      platformFact("works", ja ? "利用できる機能" : "What works", list(works, locale)),
      platformFact("compute", ja ? "処理性能の区分" : "Compute class", compute),
      platformFact("bluetooth", ja ? "Bluetooth LE の搭載" : "Bluetooth LE", bluetooth),
      platformFact("difficulty", ja ? "製作難易度" : "Build difficulty", level ? BUILD_LEVEL[level][locale] : null),
      prose(key("difficulty-why"), { en: "Why this difficulty", ja: "難易度の理由" }, board.difficulty?.why),
      board.eol === true ? platformFact("status", ja ? "販売状況" : "Status", ja ? "メーカーが生産終了を告知" : "Marked end of life by the vendor") : null,
      prose(key("flash-warning"), { en: "Before you flash", ja: "書き込み前の注意" }, board.flash?.warning, { href: board.flash?.source }),
      prose(key("note"), { en: "Board note", ja: "ボードの補足" }, humanNote(board.note)),
    ]);
  }

  return groups;
}

/** Muse ESP32 features the SDK build uses on this board, in the muse page's terms. */
function museFeatures(board: PlatformBoard, locale: DeviceLocale): string[] {
  const features = board.features;
  const ja = locale === "ja";
  const out: string[] = [];
  if (features.push_to_talk === "voice" && features.audio === "speaker-mic") out.push(ja ? "音声入力・テキスト応答" : "Voice in, text replies");
  else if (features.push_to_talk === "voice" && features.audio === "buzzer-mic") out.push(ja ? "音声入力・スピーカーなし" : "Voice in, no speaker");
  else if (features.push_to_talk === "text") out.push(ja ? "テキスト応答" : "Text replies");
  if (features.images === "color") out.push(ja ? "カラー画像の表示" : "Color images");
  if (features.images === "black-and-white") out.push(ja ? "白黒画像の表示" : "Black-and-white images");
  if (features.images === "grayscale") out.push(ja ? "4階調グレー画像の表示" : "Images in four grays");
  if (features.touch === true) out.push(ja ? "タッチ操作" : "Touchscreen");
  if (features.camera === true) out.push(ja ? "カメラ撮影" : "Camera capture");
  if (features.air_sensors === true) out.push(ja ? "空気センサー" : "Air sensors");
  if (features.air_sensors === "temperature-humidity") out.push(ja ? "温湿度センサー" : "Temperature and humidity sensor");
  if (features.home_tunnel === true) out.push(ja ? "家庭内ネットワークへのトンネル" : "Home-network tunnel");
  if (features.ota === true) out.push(ja ? "無線アップデート" : "Over-the-air updates");
  if (features.battery === "yes") out.push(ja ? "バッテリー駆動" : "Battery powered");
  if (features.battery === "optional") out.push(ja ? "バッテリー（任意）" : "Optional battery");
  return out;
}

/** Every source link the catalog and platform data carry for a device, without repeats. */
export function deviceSources(device: DeviceEntry, listings: PlatformListing[], locale: DeviceLocale): DeviceSource[] {
  const ja = locale === "ja";
  const out: DeviceSource[] = [];
  const add = (url: string | null | undefined, kind: DeviceSourceKind, kindLabel: string, version?: string, title?: string) => {
    if (!url || !/^https?:\/\//.test(url) || out.some((source) => source.url === url)) return;
    out.push({ url, label: (title ?? sourceLabel(url)) + (version ? " · " + version : ""), kind, kindLabel });
  };
  // Some catalog products double as the manufacturer's reference. Preserve
  // the seller label when deduplicating those links.
  const capacity = sellerCapacity(device.id);
  const note = sellerSelection(device.id, locale);
  const seller = SOURCE_KIND.seller[locale];
  if (capacity) {
    if (device.buy_url !== capacity.url) add(device.buy_url, "seller", seller, capacity.primary);
    add(capacity.url, "seller", seller, capacity.alternate);
  } else add(device.buy_url, "seller", note ? seller + " · " + note : seller);
  const references = [...device.firmware_links];
  if (ja) references.sort((a, b) => Number(!!cameraManual(b)?.japanese) - Number(!!cameraManual(a)?.japanese));
  for (const url of references) {
    add(url, "firmware", SOURCE_KIND.firmware[locale], undefined, referenceTitle(url, locale));
  }
  add(device.physical?.source_url, "dimensions", SOURCE_KIND.dimensions[locale]);
  for (const { platform, board } of listings) {
    add(board.flash?.source, "flash", SOURCE_KIND.flash[locale]);
    add(platform.docs_url, "platform", ja ? `${platform.name} の公式資料` : `${platform.name} documentation`);
  }
  const render = (renderSources as Record<string, {
    source: string; sourceJa?: string; sourceLabel?: string; sourceLabelJa?: string;
  }>)[device.id];
  if (render) {
    const url = ja ? render.sourceJa ?? render.source : render.source;
    const label = ja ? render.sourceLabelJa ?? render.sourceLabel : render.sourceLabel;
    add(url, "render", SOURCE_KIND.render[locale], undefined, label);
  }
  // Two links into one site or repository need link text that tells them apart.
  const shared = (label: string) => out.filter((source) => source.label === label).length > 1;
  return out.map((source) => shared(source.label)
    ? { ...source, label: source.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") }
    : source);
}

// ── Related pages ────────────────────────────────────────────────────────

/**
 * The device's other Hackshop pages, using the lookups those sections build
 * their own routes from. Build guides (/guides) are left to RelatedGuides.
 */
export function deviceRelatedLinks(deviceId: string, locale: DeviceLocale): RelatedLink[] {
  if (!loadCatalog().devices.some((device) => device.id === deviceId)) return [];
  const ja = locale === "ja";
  const base = ja ? "/ja" : "";
  const out: RelatedLink[] = [];
  const add = (kind: RelatedKind, path: string, title: string, description: string) =>
    out.push({ kind, kindLabel: RELATED_KIND[kind][locale], href: base + path, title, description });

  // /build/<id> is generated for every catalog device.
  add("build", `/build/${deviceId}`, ja ? "製作計画と部品表" : "Build plan and parts list",
    ja ? "この機器の部品表と作業手順を確認し、自分の製作記録を始められます。" : "The parts list and build steps for this device, ready to save as your own build.");

  // /muse/<slug> exists for boards with a slug that a Muse platform lists.
  const muse = boardPath(deviceId);
  if (muse && loadPlatforms().some((platform) => platform.id.startsWith("muse-") && platform.boards.some((board) => board.device_id === deviceId))) {
    add("muse", muse, ja ? "Muse SDK での対応状況と仕様" : "Muse board guide",
      ja ? "Muse SDK での対応状況と入出力、他のボードとの違いを確認できます。" : "How this board works as a Muse gadget: support status, features, price and limits.");
  }

  if (getBoardModel(deviceId)) {
    add("model", `/models/${deviceId}`, ja ? "3D モデル（分解表示）" : "Exploded 3D model",
      ja ? "モデルを回転・分解して、部品の位置と役割を確認できます。" : "Rotate the model and pull the parts apart to see what is inside.");
  }

  for (const playbook of allFirmwarePlaybooks()) {
    if (playbook.device_id !== deviceId) continue;
    add("firmware", `/firmware/${playbook.id}`, ja ? firmwareTitle(playbook) : playbook.title, ja ? firmwareDescription(playbook) : playbook.summary);
  }

  for (const example of allReverseEngineeringExamples()) {
    if (!example.catalog_device_ids.includes(deviceId)) continue;
    const maker = makerProjects.find((project) => project.slug === example.id);
    add("reverse-engineering", `/reverse-engineering/${example.id}`,
      ja ? recordTitle(example) : (maker?.en.title ?? example.title), ja ? recordDescription(example) : (maker?.en.summary ?? example.summary));
  }
  return out;
}

// ── Metadata ─────────────────────────────────────────────────────────────

/** The existing title pattern for device pages. */
export function deviceTitle(device: Pick<DeviceEntry, "name">, locale: DeviceLocale): string {
  return locale === "ja" ? `${device.name} の工作・評価 | Hackshop` : `${device.name} builds & owner reviews · Hackshop`;
}

/**
 * Meta description from facts only: the full catalog name, what the device is
 * and its chip when the data says so, and the pages Hackshop really has for it.
 * The name is never shortened (a generation or revision tells two entries
 * apart); when space runs out the list of pages gets shorter instead.
 */
export function deviceMetaDescription(
  input: {
    device: DeviceEntry;
    listings: PlatformListing[];
    related: Array<Pick<RelatedLink, "kind">>;
    hasRender: boolean;
    /** Firmware project the entry documents. Passed when another catalog entry has the same name. */
    firmwareReference?: string | null;
  },
  locale: DeviceLocale,
): string {
  const { device, listings, related, hasRender, firmwareReference } = input;
  const chip = chipOf(listings);
  const category = CATEGORY[device.category];
  const count = (kind: RelatedKind) => related.filter((link) => link.kind === kind).length;
  const firmware = count("firmware");
  const examples = count("reverse-engineering");
  /** The richest text within `target`, else within the hard limit. Every candidate carries the full name. */
  const choose = (candidates: string[], target: number, stop: string) =>
    candidates.find((text) => text.length <= target)
      ?? candidates.find((text) => text.length <= DEVICE_DESCRIPTION_MAX)
      ?? clip(candidates.at(-1)!, DEVICE_DESCRIPTION_MAX, stop);

  if (locale === "ja") {
    const has = (render: boolean, counts: boolean) => [
      "仕様",
      ...(render && hasRender ? ["3Dレンダリング"] : []),
      ...(count("build") ? ["製作計画"] : []),
      ...(count("muse") ? ["Muse 対応情報"] : []),
      ...(count("model") ? ["3D モデル"] : []),
      ...(firmware ? [counts ? `ファームウェアの記録 ${firmware} 件` : "ファームウェアの記録"] : []),
      ...(examples ? [counts ? `改造事例 ${examples} 件` : "改造事例"] : []),
    ].join("、");
    const lists = [has(true, true), has(false, true), has(false, false), "仕様と関連資料"];
    // With a category: "<name> は <chip> 搭載の<category>です。" Without one, the name leads the sentence about the pages.
    const bodies = category.noun
      ? lists.map((items) => `${device.name} は${chip ? ` ${chip} 搭載の` : ""}${category.ja}です。Hackshop では${items}を掲載しています。`)
      : lists.map((items) => `${device.name}${chip ? `（${chip} 搭載）` : ""} の${items}を Hackshop に掲載しています。`);
    const tail = firmwareReference ? `参照ファームウェアは ${firmwareReference} です。` : "";
    return choose([...bodies.map((text) => text + tail), bodies.at(-1)!], JAPANESE_DESCRIPTION_TARGET, "。");
  }

  const has = (render: boolean) => sentenceList([
    "specs",
    ...(render && hasRender ? ["a 3D render"] : []),
    ...(count("build") ? ["a build plan"] : []),
    ...(count("muse") ? ["a Muse board guide"] : []),
    ...(count("model") ? ["a 3D model"] : []),
    ...(firmware ? [`${firmware} firmware ${firmware === 1 ? "playbook" : "playbooks"}`] : []),
    ...(examples ? [`${examples} reverse-engineering ${examples === 1 ? "example" : "examples"}`] : []),
  ]);
  const bodies = category.noun
    ? [
        `Hackshop has ${has(true)} for it.`, `Hackshop has ${has(false)} for it.`, `Hackshop has ${has(false)}.`,
        "Specs and related pages on Hackshop.",
      ].map((text) => `${device.name}: ${chip ? `${chip} ` : ""}${category.noun}. ${text}`)
    : [`${has(true)} on Hackshop.`, `${has(false)} on Hackshop.`, "specs and related pages on Hackshop."]
        .map((text) => `${device.name}${chip ? ` (${chip})` : ""}: ${text}`);
  const tail = firmwareReference ? ` Firmware reference: ${firmwareReference}.` : "";
  return choose([...bodies.map((text) => text + tail), bodies.at(-1)!], DEVICE_DESCRIPTION_MAX, ".");
}

function clip(text: string, max: number, stop: string): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return (space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,、:：]+$/, "") + stop;
}

// ── Structured data ──────────────────────────────────────────────────────

/**
 * ItemPage + its main entity + BreadcrumbList.
 *
 * Hackshop does not sell these devices, so there is no Offer and no price. The
 * main entity is a plain Thing with a name and an image: schema.org's Product is
 * only useful to search engines with an offer, a review or an aggregate rating,
 * and none of those can be stated truthfully for a device nobody has rated.
 * Specifications are not exported: schema.org has no property for them on Thing,
 * and a risk or difficulty score would leave the page without its caveats. The
 * entity has no description either, because the only text at hand describes the
 * page. When a real review count and average are passed, the entity becomes a
 * Product with an AggregateRating built from exactly those numbers. Individual
 * reviews are not marked up: the public review data has no author to credit.
 */
export function deviceJsonLd(input: {
  device: DeviceEntry;
  locale: DeviceLocale;
  title: string;
  /** The page's meta description. Used for the page node only. */
  description: string;
  image: DeviceImage | null;
  related: Array<Pick<RelatedLink, "href">>;
  reviews?: DeviceReviewSummary | null;
}): Record<string, unknown> {
  const { device, locale, title, description, image, related, reviews } = input;
  const ja = locale === "ja";
  const home = SEO_SITE_URL + (ja ? "/ja" : "");
  const directory = `${home}/devices`;
  const pageUrl = `${directory}/${device.id}`;
  const imageUrl = image ? SEO_SITE_URL + image.full.src : null;
  const rated = reviews && Number.isInteger(reviews.count) && reviews.count > 0 && typeof reviews.average === "number"
    && Number.isFinite(reviews.average) && reviews.average >= 1 && reviews.average <= 5
    ? { count: reviews.count, average: Number(reviews.average.toFixed(2)) } : null;

  const page: Record<string, unknown> = {
    "@type": "ItemPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: title,
    description,
    inLanguage: locale,
    isPartOf: { "@id": `${SEO_SITE_URL}/#site` },
    breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
    mainEntity: { "@id": `${pageUrl}#device` },
  };
  if (/^\d{4}-\d{2}-\d{2}$/.test(device.last_verified)) page.lastReviewed = device.last_verified;
  if (image && imageUrl) {
    page.primaryImageOfPage = {
      "@type": "ImageObject", url: imageUrl, width: image.full.width, height: image.full.height, caption: image.alt,
    };
  }
  if (related.length > 0) page.relatedLink = related.map((link) => SEO_SITE_URL + link.href);

  const entity: Record<string, unknown> = {
    "@type": rated ? "Product" : "Thing",
    "@id": `${pageUrl}#device`,
    name: device.name,
  };
  if (imageUrl) entity.image = imageUrl;
  if (rated) {
    entity.aggregateRating = {
      "@type": "AggregateRating", ratingValue: rated.average, ratingCount: rated.count, bestRating: 5, worstRating: 1,
    };
  }

  return {
    "@context": "https://schema.org",
    "@graph": [
      page,
      entity,
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: ja ? "ホーム" : "Home", item: home },
          { "@type": "ListItem", position: 2, name: ja ? "機器カタログ" : "Hardware directory", item: directory },
          { "@type": "ListItem", position: 3, name: device.name, item: pageUrl },
        ],
      },
    ],
  };
}

// ── Page data ────────────────────────────────────────────────────────────

/**
 * Everything the device page needs, or null for an id the catalog does not have.
 * `reviews` is for a caller that holds real owner-review data; the static pages
 * do not have it at build time and pass nothing.
 */
export function deviceReference(id: string, locale: DeviceLocale, reviews?: DeviceReviewSummary | null): DeviceReference | null {
  const { devices } = loadCatalog();
  const device = devices.find((item) => item.id === id);
  if (!device) return null;
  // Two catalog entries can cover one product through different firmware projects.
  const sharesName = devices.some((item) => item.id !== id && item.name === device.name);
  const firmwareReference = sharesName && device.firmware_links[0] ? sourceLabel(device.firmware_links[0]) : null;
  const base = locale === "ja" ? "/ja" : "";
  const listings = platformListingsFor(id);
  const specs = deviceSpecGroups(device, listings, locale);
  const image = deviceImage(device, locale);
  const related = deviceRelatedLinks(id, locale);
  const title = deviceTitle(device, locale);
  const description = deviceMetaDescription({ device, listings, related, hasRender: image !== null, firmwareReference }, locale);
  const price = priceOf(device);
  return {
    device, title, description, specs, image, related,
    facts: [
      CATEGORY[device.category][locale],
      ...(chipOf(listings) ? [chipOf(listings)!] : []),
      ...(price ? [locale === "ja" ? `参考価格 US${price}` : `est. ${price}`] : []),
    ],
    sources: deviceSources(device, listings, locale),
    galleryHref: `${base}/gallery#view=${id}`,
    modelHref: getBoardModel(id) ? `${base}/models/${id}` : null,
    jsonLd: deviceJsonLd({ device, locale, title, description, image, related, reviews }),
  };
}
