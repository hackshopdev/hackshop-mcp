// Homepage hero cycle: "Put your AI <place>." Each place links to its use-case
// page and shows the featured device in that place. Every picture is the use
// case's own concept image (lib/uses/data.ts; how they were made is in
// docs/scene-asset-credits.md); captions and alt text say so. Nothing here is a
// photo of a finished build.

import { SEEED_MODEL_CREDIT } from "../../lib/render-credits";
import { useCaseFor } from "../../lib/uses/data";

export type HeroLocale = "en" | "ja";

export interface HeroImage {
  src: string;
  width: number;
  height: number;
}

export interface HeroItem {
  /** Use-case slug, fixed across the site: /uses/<slug>. */
  slug: string;
  /** The cycling words, including the closing punctuation. */
  phrase: string;
  /** Short name of the use case, shown in the caption and the link list. */
  label: string;
  /** Featured device, as shown in the caption. */
  device: string;
  image: HeroImage;
  alt: string;
  /** "Concept image", always shown beside the image. */
  imageKind: string;
  /** Licence attribution shown beside the picture, when its licence needs one. */
  credit?: { label: string; href: string };
  href: string;
}

const scene = (slug: string): HeroImage => ({ src: `/scenes/${slug}.webp`, width: 1600, height: 1200 });

const SLUGS = ["fridge-calendar", "desk-buddy", "ai-charm", "muse-stopwatch", "old-echo-muse-speaker"] as const;

const EN: Array<Omit<HeroItem, "slug" | "href" | "alt" | "imageKind">> = [
  {
    phrase: "on your fridge.",
    label: "Fridge calendar",
    device: "Seeed reTerminal E1001",
    image: scene("fridge-calendar"),
    credit: { label: SEEED_MODEL_CREDIT.text.en, href: SEEED_MODEL_CREDIT.href },
  },
  {
    phrase: "on your desk.",
    label: "Desk buddy",
    device: "M5Stack CoreS3",
    image: scene("desk-buddy"),
  },
  {
    phrase: "on your keychain.",
    label: "AI charm",
    device: "Waveshare ESP32-S3 Touch AMOLED 1.75C",
    image: scene("ai-charm"),
  },
  {
    phrase: "in your pocket.",
    label: "Muse Stopwatch",
    device: "M5Stack StopWatch",
    image: scene("muse-stopwatch"),
  },
  {
    phrase: "on your old Echo.",
    label: "Old Echo speaker",
    device: "Echo Show 5 (2nd gen)",
    image: scene("old-echo-muse-speaker"),
  },
];

const JA: Array<Pick<HeroItem, "phrase" | "label" | "device" | "credit">> = [
  {
    phrase: "冷蔵庫に。",
    label: "冷蔵庫カレンダー",
    device: "Seeed reTerminal E1001",
    credit: { label: SEEED_MODEL_CREDIT.text.ja, href: SEEED_MODEL_CREDIT.href },
  },
  {
    phrase: "机の上に。",
    label: "デスクの相棒",
    device: "M5Stack CoreS3",
  },
  {
    phrase: "キーホルダーに。",
    label: "AI チャーム",
    device: "Waveshare ESP32-S3 Touch AMOLED 1.75C",
  },
  {
    phrase: "ポケットに。",
    label: "Muse ストップウォッチ",
    device: "M5Stack StopWatch",
  },
  {
    phrase: "古いEchoに。",
    label: "古い Echo をスピーカーに",
    device: "Echo Show 5（第2世代）",
  },
];

export function heroItems(locale: HeroLocale): HeroItem[] {
  const prefix = locale === "ja" ? "/ja" : "";
  return SLUGS.map((slug, index) => {
    const base = EN[index];
    const copy = locale === "ja" ? { ...base, ...JA[index] } : base;
    const alt = useCaseFor(slug)!.image.alt[locale];
    return { ...copy, slug, alt, imageKind: locale === "ja" ? "イメージ画像" : "Concept image", href: `${prefix}/uses/${slug}` };
  });
}

export const heroCopy = {
  en: {
    lead: "Put your AI",
    // Stable, complete headline for screen readers and search engines.
    accessible: "Put your AI on your fridge, on your desk, on your keychain, in your pocket or on your old Echo.",
    pause: "Pause",
    play: "Play",
    listLabel: "Places to put your AI",
    see: "See how",
  },
  ja: {
    lead: "AIを、",
    accessible: "AIを、冷蔵庫に、机の上に、キーホルダーに、ポケットに、古いEchoに。",
    pause: "一時停止",
    play: "再生",
    listLabel: "AI を置く場所",
    see: "作り方を見る",
  },
} as const;
