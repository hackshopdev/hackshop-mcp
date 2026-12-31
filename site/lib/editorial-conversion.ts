import type { EditorialCluster } from "./editorial";
import { formatUsd, formatUsdRange } from "./tools/sources";

export type ArticleConversionKind = "muse-boards" | "3d-printing" | "field-guides";

export type ConversionBoardCard = {
  deviceId: string;
  name: string;
  priceLabel: string;
  note: string;
  href: string;
};

export type PostSelectorInput = {
  slug: string;
  tags: string[];
  cluster?: EditorialCluster;
};

const BOARD_BLURBS: Record<string, string> = {
  "waveshare-esp32-s3-touch-amoled-1-75c": "1.75\" round AMOLED, touch, voice & aluminum case",
  "seeed-sensecap-watcher": "5MP camera, 1.45\" round screen, wheel & voice",
  "aipi-lite": "Palm-size voice buddy with snap-on battery",
  "m5stack-sticks3": "Pocket push-to-talk stick with speaker & battery",
  "raspberry-pi-5": "Linux shell, file access & Home Assistant host",
  "raspberry-pi-zero-2w": "Compact Linux helper with built-in BLE",
  "raspberry-pi-4b": "Reuse a Pi 4 for commands and file checks",
  "seeed-reterminal-e1001": "7.5\" black-and-white e-paper wall display",
  "seeed-reterminal-e1002": "7.3\" six-color e-paper status board",
};

const BOARD_SHORT_NAMES: Record<string, string> = {
  "waveshare-esp32-s3-touch-amoled-1-75c": "Waveshare AMOLED 1.75C",
  "seeed-sensecap-watcher": "Seeed SenseCAP Watcher",
  "aipi-lite": "AIPI Lite",
  "m5stack-sticks3": "M5Stack StickS3",
  "raspberry-pi-5": "Raspberry Pi 5",
  "raspberry-pi-4b": "Raspberry Pi 4 Model B",
  "raspberry-pi-zero-2w": "Raspberry Pi Zero 2 W",
  "seeed-reterminal-e1001": "Seeed reTerminal E1001",
  "seeed-reterminal-e1002": "Seeed reTerminal E1002",
};

function is3dPrintingPost(post: PostSelectorInput): boolean {
  const haystack = `${post.slug} ${post.tags.join(" ")}`.toLowerCase();
  return haystack.includes("3d-print") || haystack.includes("3d print");
}

export function selectArticleConversionKind(post: PostSelectorInput): ArticleConversionKind {
  if (is3dPrintingPost(post)) return "3d-printing";
  if (post.cluster === "muse" || post.cluster === "agent-body" || post.cluster === "build-buy") {
    return "muse-boards";
  }
  return "field-guides";
}

export function selectMuseBoardIdsForPost(post: PostSelectorInput): string[] {
  const { slug, tags, cluster } = post;
  if (slug === "muse-on-a-raspberry-pi") {
    return ["raspberry-pi-5", "raspberry-pi-zero-2w", "raspberry-pi-4b"];
  }
  if (slug === "muse-desk-companion-watcher-vs-waveshare-vs-aipi") {
    return ["waveshare-esp32-s3-touch-amoled-1-75c", "seeed-sensecap-watcher", "aipi-lite"];
  }
  if (slug === "muse-family-calendar-e-paper") {
    return ["seeed-reterminal-e1001", "seeed-reterminal-e1002", "waveshare-esp32-s3-touch-amoled-1-75c"];
  }
  if (slug === "push-to-talk-vs-always-listening-ai-devices") {
    return ["m5stack-sticks3", "waveshare-esp32-s3-touch-amoled-1-75c", "aipi-lite"];
  }
  if (slug === "where-should-your-ai-agent-live-desk-pocket-wall-hidden") {
    return ["waveshare-esp32-s3-touch-amoled-1-75c", "m5stack-sticks3", "raspberry-pi-5"];
  }
  const tagText = tags.join(" ").toLowerCase();
  if (tagText.includes("raspberry pi")) {
    return ["waveshare-esp32-s3-touch-amoled-1-75c", "m5stack-sticks3", "raspberry-pi-5"];
  }
  if (cluster === "build-buy") {
    return ["m5stack-sticks3", "waveshare-esp32-s3-touch-amoled-1-75c", "aipi-lite"];
  }
  return ["waveshare-esp32-s3-touch-amoled-1-75c", "seeed-sensecap-watcher", "m5stack-sticks3"];
}

export function shortBoardName(deviceId: string, fallbackName: string): string {
  return BOARD_SHORT_NAMES[deviceId] ?? fallbackName;
}

export function boardConversionNote(deviceId: string, fallbackNote: string): string {
  return BOARD_BLURBS[deviceId] ?? fallbackNote;
}

export function formatCatalogPrice(min?: number | null, max?: number | null): string {
  if (typeof min === "number" && typeof max === "number") return formatUsdRange(min, max);
  if (typeof min === "number") return `From ${formatUsd(min)}`;
  if (typeof max === "number") return `Up to ${formatUsd(max)}`;
  return "Check seller";
}
