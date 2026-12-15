// Homepage hero cycle: "Put your AI <place>." Each place links to its use-case
// page and shows the featured device. Every picture here is a render (Blender
// studio renders, or the kitchen calendar concept render); captions and alt
// text say so. Nothing here is a photo of a finished build.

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
  href: string;
}

const kitchenPoster: HeroImage = { src: "/kitchen-calendar/poster.jpg", width: 1920, height: 1080 };
const render = (id: string, width = 1600, height = 1200): HeroImage => ({
  src: `/renders/${id}/hero.webp`,
  width,
  height,
});

const SLUGS = ["fridge-calendar", "desk-buddy", "ai-charm", "muse-stopwatch", "old-echo-muse-speaker"] as const;

const EN: Array<Omit<HeroItem, "slug" | "href">> = [
  {
    phrase: "on your fridge.",
    label: "Fridge calendar",
    device: "Seeed reTerminal E1001 or an old iPad",
    image: kitchenPoster,
    alt: "Concept render of a family calendar on an old iPad mini 4 in a printed stand on a kitchen counter",
    imageKind: "Concept render",
  },
  {
    phrase: "on your desk.",
    label: "Desk buddy",
    device: "M5Stack CoreS3",
    image: render("m5stack-cores3", 1280, 960),
    alt: "Studio render of the M5Stack CoreS3, a small cube with a touch screen",
    imageKind: "3D render",
  },
  {
    phrase: "on your keychain.",
    label: "AI charm",
    device: "Waveshare ESP32-S3 Touch AMOLED 1.75C",
    image: render("waveshare-esp32-s3-touch-amoled-1-75c"),
    alt: "Studio render of the Waveshare round 1.75-inch AMOLED touch board",
    imageKind: "3D render",
  },
  {
    phrase: "in your pocket.",
    label: "Muse Stopwatch",
    device: "M5Stack StopWatch",
    image: render("m5stack-stopwatch", 1440, 1080),
    alt: "Studio render of the M5Stack StopWatch, a pocket-size round screen",
    imageKind: "3D render",
  },
  {
    phrase: "on your old Echo.",
    label: "Old Echo speaker",
    device: "Echo Show 5 (2nd gen)",
    image: render("amazon-echo-show-5-2nd-gen-techo5", 1280, 960),
    alt: "Studio render of an Amazon Echo Show 5 (2nd gen)",
    imageKind: "3D render",
  },
];

const JA: Array<Pick<HeroItem, "phrase" | "label" | "device" | "alt" | "imageKind">> = [
  {
    phrase: "冷蔵庫に。",
    label: "冷蔵庫カレンダー",
    device: "Seeed reTerminal E1001 または古い iPad",
    alt: "古い iPad mini 4 を印刷スタンドに立てた家族カレンダーの CG イメージ",
    imageKind: "CG イメージ",
  },
  {
    phrase: "机の上に。",
    label: "デスクの相棒",
    device: "M5Stack CoreS3",
    alt: "タッチ画面付きの小さな立方体 M5Stack CoreS3 の 3D レンダリング",
    imageKind: "3D レンダリング",
  },
  {
    phrase: "キーホルダーに。",
    label: "AI チャーム",
    device: "Waveshare ESP32-S3 Touch AMOLED 1.75C",
    alt: "Waveshare の 1.75 インチ丸型 AMOLED タッチボードの 3D レンダリング",
    imageKind: "3D レンダリング",
  },
  {
    phrase: "ポケットに。",
    label: "Muse ストップウォッチ",
    device: "M5Stack StopWatch",
    alt: "ポケットサイズの丸い画面 M5Stack StopWatch の 3D レンダリング",
    imageKind: "3D レンダリング",
  },
  {
    phrase: "古いEchoに。",
    label: "古い Echo をスピーカーに",
    device: "Echo Show 5（第2世代）",
    alt: "Amazon Echo Show 5（第2世代）の 3D レンダリング",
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
