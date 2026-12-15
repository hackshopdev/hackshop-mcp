// Homepage hero cycle: "Put your AI <place>." Each place links to its use-case
// page and shows the featured device in that place. Every picture here is a 3D
// render (scripts/blender/use_case_scenes.py puts the device's site model in a
// procedural scene); captions and alt text say so. Nothing here is a photo of a
// finished build.

import { SEEED_MODEL_CREDIT } from "../../lib/uses/data";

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
  /** "3D render" / "Concept render", always shown beside the image. */
  imageKind: string;
  /** Licence attribution shown beside the picture, when its licence needs one. */
  credit?: { label: string; href: string };
  href: string;
}

const scene = (slug: string): HeroImage => ({ src: `/scenes/${slug}.webp`, width: 1600, height: 1200 });

const SLUGS = ["fridge-calendar", "desk-buddy", "ai-charm", "muse-stopwatch", "old-echo-muse-speaker"] as const;

const EN: Array<Omit<HeroItem, "slug" | "href">> = [
  {
    phrase: "on your fridge.",
    label: "Fridge calendar",
    device: "Seeed reTerminal E1001",
    image: scene("fridge-calendar"),
    alt: "3D render of a Seeed reTerminal E1001 e-paper display showing a family calendar on a fridge door, resting on a printed ledge",
    imageKind: "3D render",
    credit: { label: SEEED_MODEL_CREDIT.text.en, href: SEEED_MODEL_CREDIT.href },
  },
  {
    phrase: "on your desk.",
    label: "Desk buddy",
    device: "M5Stack CoreS3",
    image: scene("desk-buddy"),
    alt: "3D render of an M5Stack CoreS3 with a face on its screen, on a wooden desk beside a keyboard and a mug",
    imageKind: "3D render",
  },
  {
    phrase: "on your keychain.",
    label: "AI charm",
    device: "Waveshare ESP32-S3 Touch AMOLED 1.75C",
    image: scene("ai-charm"),
    alt: "3D render of the round Waveshare 1.75-inch AMOLED board on a key ring with two keys (the keyring loop is illustrative)",
    imageKind: "3D render",
  },
  {
    phrase: "in your pocket.",
    label: "Muse Stopwatch",
    device: "M5Stack StopWatch",
    image: scene("muse-stopwatch"),
    alt: "3D render of an M5Stack StopWatch peeking out of a jeans back pocket, its screen showing Hold to talk",
    imageKind: "3D render",
  },
  {
    phrase: "on your old Echo.",
    label: "Old Echo speaker",
    device: "Echo Show 5 (2nd gen)",
    image: scene("old-echo-muse-speaker"),
    alt: "3D render of an Amazon Echo Show 5 (2nd gen) on a bookshelf, showing the time and a listening wave",
    imageKind: "3D render",
  },
];

const JA: Array<Pick<HeroItem, "phrase" | "label" | "device" | "alt" | "imageKind" | "credit">> = [
  {
    phrase: "冷蔵庫に。",
    label: "冷蔵庫カレンダー",
    device: "Seeed reTerminal E1001",
    alt: "冷蔵庫のドアで印刷した台に載せ、家族の予定を表示した Seeed reTerminal E1001（電子ペーパー）の 3D レンダリング",
    imageKind: "3D レンダリング",
    credit: { label: SEEED_MODEL_CREDIT.text.ja, href: SEEED_MODEL_CREDIT.href },
  },
  {
    phrase: "机の上に。",
    label: "デスクの相棒",
    device: "M5Stack CoreS3",
    alt: "木の机でキーボードとマグカップの横に置き、画面に顔を表示した M5Stack CoreS3 の 3D レンダリング",
    imageKind: "3D レンダリング",
  },
  {
    phrase: "キーホルダーに。",
    label: "AI チャーム",
    device: "Waveshare ESP32-S3 Touch AMOLED 1.75C",
    alt: "2 本の鍵と一緒にキーリングに付けた Waveshare の 1.75 インチ丸型 AMOLED ボード（キーリング用の輪は想定）の 3D レンダリング",
    imageKind: "3D レンダリング",
  },
  {
    phrase: "ポケットに。",
    label: "Muse ストップウォッチ",
    device: "M5Stack StopWatch",
    alt: "ジーンズの後ろポケットから顔を出し、画面に「Hold to talk」と表示した M5Stack StopWatch の 3D レンダリング",
    imageKind: "3D レンダリング",
  },
  {
    phrase: "古いEchoに。",
    label: "古い Echo をスピーカーに",
    device: "Echo Show 5（第2世代）",
    alt: "本棚に置き、時刻と音声待ちの波形を表示した Amazon Echo Show 5（第2世代）の 3D レンダリング",
    imageKind: "3D レンダリング",
  },
];

export function heroItems(locale: HeroLocale): HeroItem[] {
  const prefix = locale === "ja" ? "/ja" : "";
  return SLUGS.map((slug, index) => {
    const base = EN[index];
    const copy = locale === "ja" ? { ...base, ...JA[index] } : base;
    return { ...copy, slug, href: `${prefix}/uses/${slug}` };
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
