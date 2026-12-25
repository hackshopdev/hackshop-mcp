import { buildUrls } from "../build-plan/index.js";
import { keywordMatch } from "./build-guides.js";
import type { CoreContext, Need } from "./types.js";

// "Put your AI on something": the use cases behind https://www.hackshop.dev/uses.
// Intake starts here (what the person wants their AI to do) and works back to
// the hardware. Slugs and featured boards must match site/lib/uses/data.ts and
// slugs.json; a test keeps them in step.

export const USE_CASE_SLUGS = [
  "fridge-calendar",
  "desk-buddy",
  "ai-charm",
  "muse-stopwatch",
  "claude-lamp",
  "push-to-talk-remote",
  "old-echo-muse-speaker",
  "pocket-muse-phone",
  "morning-printer",
  "agent-status-board",
  "plane-radar",
  "touchscreen-chess",
  "room-air-sensor",
] as const;
export type UseCaseSlug = (typeof USE_CASE_SLUGS)[number];

/** The "none of these" answer: plan from the person's own words instead. */
export const SOMETHING_ELSE = "something-else";
export const USE_CASE_VALUES = [...USE_CASE_SLUGS, SOMETHING_ELSE] as const;
export type UseCaseValue = (typeof USE_CASE_VALUES)[number];

export interface UseCaseEntry {
  slug: UseCaseSlug;
  label: string;
  label_ja: string;
  /** Catalog id of the board the /uses page features. */
  featured_device_id: string;
  /** Intake answers this use case already settles (asked questions are skipped). */
  answers: { size?: "pocket" | "desk" | "wall" | "hidden"; interaction?: "voice" | "touch" | "light-button" };
  /** Needs on top of the ones those answers map to. */
  needs: Need[];
  /** Device to reuse instead of buying a new board (firmware playbook path). */
  reuse_device?: string;
  keywords: string[];
  keywords_ja: string[];
  /**
   * When set, a keyword match only counts if the idea also names one of these
   * ("a reading lamp" isn't the Claude desk signal; "a lamp for Claude" is).
   */
  requires_any?: string[];
  /**
   * Site path for the featured board when it has no /build page (boards the
   * planner doesn't offer link to their /devices page instead).
   */
  featured_page_path?: string;
  /**
   * Said instead of "another answer ruled it out" when the featured board is
   * missing from the picks because the planner doesn't offer it at all.
   */
  planner_note?: string;
  /** Runs its own firmware, so no Muse board or Muse install does this job. */
  own_firmware?: boolean;
  /** An idea that only resembles this use case still leads with its board. */
  leads_from_idea?: boolean;
  /** What the featured board's shopping list leaves out, for the human. */
  extras_note?: string;
}

export const USE_CASES: readonly UseCaseEntry[] = [
  {
    slug: "fridge-calendar",
    label: "A family calendar on the fridge",
    label_ja: "冷蔵庫に家族のカレンダー",
    featured_device_id: "seeed-reterminal-e1001",
    answers: { size: "wall" },
    needs: ["e-ink"],
    leads_from_idea: true,
    keywords: ["fridge", "refrigerator", "family calendar", "kitchen calendar", "calendar"],
    keywords_ja: ["冷蔵庫", "カレンダー", "家族の予定"],
  },
  {
    slug: "desk-buddy",
    label: "A desk buddy you talk to",
    label_ja: "机の上の相棒",
    featured_device_id: "m5stack-cores3",
    answers: { size: "desk", interaction: "voice" },
    needs: ["screen"],
    keywords: ["desk buddy", "desk companion", "desk pet", "desk friend", "stack-chan", "stackchan"],
    keywords_ja: ["スタックチャン", "相棒"],
  },
  {
    slug: "ai-charm",
    label: "A keychain charm",
    label_ja: "キーホルダーのチャーム",
    featured_device_id: "waveshare-esp32-s3-touch-amoled-1-75c",
    answers: { size: "pocket", interaction: "voice" },
    needs: ["round"],
    keywords: ["keychain", "key chain", "keyring", "charm", "pendant", "necklace"],
    keywords_ja: ["キーホルダー", "チャーム", "お守り", "ペンダント"],
  },
  {
    slug: "muse-stopwatch",
    label: "Muse in your pocket on a stopwatch",
    label_ja: "ポケットのストップウォッチでMuse",
    featured_device_id: "m5stack-stopwatch",
    answers: { size: "pocket", interaction: "voice" },
    needs: ["round"],
    keywords: ["stopwatch", "stop watch"],
    keywords_ja: ["ストップウォッチ"],
  },
  {
    slug: "claude-lamp",
    label: "A desk signal that lights up when Claude needs you",
    label_ja: "Claudeに呼ばれたら光って知らせる卓上サイン",
    featured_device_id: "m5stack-stickc-plus2",
    answers: { size: "desk", interaction: "light-button" },
    needs: [],
    keywords: [
      "desk signal", "signal", "lamp", "light", "lights", "lights up", "light up", "glow", "glows", "glowing",
      "led", "beacon", "blink", "blinks", "notification light", "claude needs", "needs me", "needs my approval",
      "approval light", "is waiting", "waiting for me",
    ],
    keywords_ja: ["卓上サイン", "ランプ", "ライト", "光って", "光る", "呼ばれたら", "承認", "待って"],
    requires_any: ["claude", "claude code", "クロード"],
    own_firmware: true,
    planner_note:
      "This project runs Anthropic's open-source Hardware Buddy firmware with the Claude desktop app, not Muse, and that firmware targets the original M5StickC Plus: newer sticks need a driver fork Hackshop hasn't tested.",
  },
  {
    slug: "push-to-talk-remote",
    label: "A push-to-talk remote",
    label_ja: "プッシュトゥトークのリモコン",
    featured_device_id: "m5stack-sticks3",
    answers: { size: "pocket", interaction: "voice" },
    needs: [],
    keywords: ["push-to-talk", "push to talk", "ptt", "remote", "walkie-talkie", "walkie talkie", "one button"],
    keywords_ja: ["プッシュトゥトーク", "リモコン", "ボタンひとつ", "ボタン一つ", "トランシーバー"],
  },
  {
    slug: "old-echo-muse-speaker",
    label: "Your old Echo as a Muse speaker",
    label_ja: "古いEchoをMuseのスピーカーに",
    featured_device_id: "amazon-echo-show-5-2nd-gen-techo5",
    answers: { interaction: "voice" },
    needs: [],
    reuse_device: "echo show",
    keywords: ["old echo", "echo show", "echo dot", "my echo", "old alexa"],
    keywords_ja: ["古いecho", "echo show", "エコー", "アレクサ"],
  },
  {
    slug: "pocket-muse-phone",
    label: "A pocket Muse phone",
    label_ja: "ポケットサイズのMuseフォン",
    featured_device_id: "waveshare-esp32-p4-wifi6-touch-lcd-4-3",
    answers: { size: "pocket", interaction: "touch" },
    needs: ["voice"],
    keywords: ["muse phone", "pocket phone", "phone-size", "phone size", "phone-like", "pocket muse", "esp32-p4"],
    keywords_ja: ["Museフォン", "スマホサイズ", "スマホみたい", "携帯電話"],
    featured_page_path: "/devices/waveshare-esp32-p4-wifi6-touch-lcd-4-3",
    planner_note:
      "The planner doesn't offer it yet: its Muse support is experimental and Hackshop hasn't flashed one, so the picks are supported boards with a touch screen.",
  },
  {
    slug: "morning-printer",
    label: "A printer that prints your morning",
    label_ja: "朝の予定を印刷するプリンター",
    featured_device_id: "raspberry-pi-zero-2w",
    answers: { size: "hidden" },
    needs: ["linux"],
    keywords: ["receipt printer", "thermal printer", "printer", "print my day", "prints my day", "print my morning", "receipt"],
    keywords_ja: ["レシートプリンター", "サーマルプリンター", "プリンター", "印刷", "レシート"],
    extras_note:
      "This project also needs a USB thermal receipt printer, paper and a micro-USB OTG adapter. The build plan's shopping list and total cover only the Raspberry Pi; Hackshop has no checked price for a printer, and the printer script is yours to write and test.",
  },
  {
    slug: "agent-status-board",
    label: "An LED status board for your AI agents",
    label_ja: "AIエージェントの状況を表示するLEDボード",
    featured_device_id: "ulanzi-tc001-awtrix-ng",
    answers: { size: "desk", interaction: "light-button" },
    needs: [],
    keywords: [
      "status board", "split-flap", "split flap", "led matrix", "pixel clock", "awtrix", "ulanzi", "tidbyt",
      "agent status", "agents' status", "status display",
    ],
    keywords_ja: ["ステータスボード", "LEDマトリクス", "ピクセル時計", "パタパタ", "エージェントの状況"],
    featured_page_path: "/devices/ulanzi-tc001-awtrix-ng",
    own_firmware: true,
    planner_note:
      "The planner doesn't offer it: it runs AWTRIX NG, not Muse, and shows what the human's agent sends over HTTP or MQTT.",
  },
  {
    slug: "plane-radar",
    label: "A radar of the planes overhead",
    label_ja: "頭上の飛行機を表示するレーダー",
    featured_device_id: "sunton-esp32-2432s028r",
    answers: { size: "desk", interaction: "touch" },
    needs: [],
    keywords: ["plane", "planes", "airplane", "airplanes", "aircraft", "flight", "flights", "flight tracker", "ads-b", "adsb", "flight radar"],
    keywords_ja: ["飛行機", "フライト", "航空機", "フライトレーダー"],
    featured_page_path: "/devices/sunton-esp32-2432s028r",
    own_firmware: true,
    planner_note:
      "The planner doesn't offer it: the Cheap Yellow Display runs open-source tracker firmware with adsb.lol data, not Muse.",
  },
  {
    slug: "touchscreen-chess",
    label: "Chess on a cheap touch screen",
    label_ja: "小さなタッチ画面でチェス",
    featured_device_id: "sunton-esp32-2432s028r",
    answers: { size: "desk", interaction: "touch" },
    needs: [],
    keywords: ["chess", "checkers", "othello", "connect four", "board game"],
    keywords_ja: ["チェス", "オセロ", "ボードゲーム"],
    featured_page_path: "/devices/sunton-esp32-2432s028r",
    own_firmware: true,
    planner_note:
      "The planner doesn't offer it: the Cheap Yellow Display runs open-source game firmware with the engine on the board, not Muse.",
  },
  {
    slug: "room-air-sensor",
    label: "A CO2 and air-quality sensor for your room",
    label_ja: "部屋のCO2と空気の質を測るセンサー",
    featured_device_id: "seeed-sensecap-indicator",
    answers: { size: "desk" },
    needs: ["air-sensors", "screen"],
    keywords: ["co2", "co₂", "carbon dioxide", "air quality", "air-quality", "tvoc", "air sensor", "ventilation", "stuffy"],
    keywords_ja: ["二酸化炭素", "空気の質", "空気質", "換気", "CO2"],
  },
];

// Most specific first: "stopwatch" beats "pocket", "old Echo" beats "speaker".
// The six newer use cases name a thing (printer, planes, chess, CO2, an LED
// board, a phone) and come before the broad remote and light words.
// The Claude signal's light words are broad, so it comes after the gadgets
// with a named form ("a Claude remote with an LED" is still a remote).
const MATCH_ORDER: UseCaseSlug[] = [
  "old-echo-muse-speaker",
  "muse-stopwatch",
  "morning-printer",
  "plane-radar",
  "touchscreen-chess",
  "room-air-sensor",
  "agent-status-board",
  "pocket-muse-phone",
  "push-to-talk-remote",
  "ai-charm",
  "fridge-calendar",
  "claude-lamp",
  "desk-buddy",
];

export function useCaseFor(slug: string | undefined): UseCaseEntry | undefined {
  return USE_CASES.find((useCase) => useCase.slug === slug);
}

/** The use case an idea describes, in English or Japanese; null when none fits. */
export function inferUseCase(idea: string): UseCaseSlug | null {
  // A 3D printer is something to watch or control, not the receipt printer.
  const text = idea.normalize("NFKC").replace(/\b3-?d[\s-]*print(?:er|ers|ing|s)?\b|3Dプリンター?|3D印刷/gi, " ");
  if (!text.trim()) return null;
  for (const slug of MATCH_ORDER) {
    const useCase = useCaseFor(slug)!;
    if (useCase.requires_any && !useCase.requires_any.some((word) => keywordMatch(text, word))) continue;
    if ([...useCase.keywords, ...useCase.keywords_ja].some((keyword) => keywordMatch(text, keyword))) return slug;
  }
  return null;
}

export interface UseCaseSummary {
  slug: UseCaseSlug;
  label: string;
  label_ja: string;
  /** "input": the caller chose it; "idea": suggested from the idea text only. */
  matched_from: "input" | "idea";
  page_url: string;
  page_url_ja: string;
  featured: { device_id: string; name: string | null; build_page_url: string };
}

const DEFAULT_SITE_URL = "https://www.hackshop.dev";

export function useCaseSummary(
  slug: UseCaseSlug,
  matchedFrom: UseCaseSummary["matched_from"],
  ctx?: Pick<CoreContext, "catalog" | "siteUrl">,
): UseCaseSummary {
  const useCase = useCaseFor(slug)!;
  const site = (ctx?.siteUrl ?? DEFAULT_SITE_URL).replace(/\/+$/, "");
  const device = ctx?.catalog.find((candidate) => candidate.id === useCase.featured_device_id);
  return {
    slug,
    label: useCase.label,
    label_ja: useCase.label_ja,
    matched_from: matchedFrom,
    page_url: `${site}/uses/${slug}`,
    page_url_ja: `${site}/ja/uses/${slug}`,
    featured: {
      device_id: useCase.featured_device_id,
      name: device?.name ?? null,
      build_page_url: useCase.featured_page_path
        ? `${site}${useCase.featured_page_path}`
        : buildUrls(useCase.featured_device_id, site, false).build_page,
    },
  };
}
