import { z } from "zod";
import { directoryReference, referenceNotice } from "./directory-reference.js";
import { boardStockNote, buildPlan, flashCommandForBuild, formatUsd, roundMoney } from "../build-plan/index.js";
import {
  MOVEMENT_DIFFICULTY_NOTE,
  difficultySummary,
  type DifficultyLevel,
} from "./difficulty.js";
import {
  keywordMatch,
  matchBuildGuides,
  findBuildGuides,
  type BuildGuideResult,
} from "./build-guides.js";
import { REFUSED_JAPANESE_FEATURES } from "./japanese-terms.js";
import { aiBoardsInIdea, aiBoardsIn, mentionedBoards, namedOwnedBoards, piGuidance, piNotice, raspberryPiModel, type PiNotice } from "./device-names.js";
import { findFirmwarePlaybooks } from "./firmware-tools.js";
import { findReverseEngineeringExamples } from "./reverse-engineering-tools.js";
import {
  SOMETHING_ELSE,
  USE_CASES,
  USE_CASE_VALUES,
  inferUseCase,
  useCaseFor,
  useCaseSummary,
  type UseCaseEntry,
  type UseCaseSummary,
} from "./use-cases.js";
import {
  NEED_VALUES,
  type CoreContext,
  type DeviceEntry,
  type FitSize,
  type Need,
  type Platform,
  type PlatformBoard,
  type Printable,
  type Size,
} from "./types.js";

export { NEED_VALUES, type Need, type Size };

const NeedSchema = z.enum(NEED_VALUES);
const SizeSchema = z.enum(["pocket", "desk", "wall", "hidden", "any"]);

export interface PlanGadgetQuestionOption {
  label: string;
  value: string;
  needs?: Need[];
  budget_usd?: number;
  size?: Size;
  /** Use-case options only: Japanese label, its /uses page, featured board and the answers it settles. */
  label_ja?: string;
  page_url?: string;
  page_url_ja?: string;
  featured_device_id?: string;
  answers?: Partial<Record<IntakeQuestionId, string>>;
}

export interface PlanGadgetQuestion {
  id: IntakeStepId;
  question: string;
  question_ja?: string;
  why: string;
  options: PlanGadgetQuestionOption[];
}

export const INTAKE_QUESTION_IDS = ["size", "interaction", "sensing", "budget"] as const;
export type IntakeQuestionId = (typeof INTAKE_QUESTION_IDS)[number];
/** "use_case" (what the AI should do) is asked before the four hardware questions. */
export const INTAKE_STEP_IDS = ["use_case", ...INTAKE_QUESTION_IDS] as const;
export type IntakeStepId = (typeof INTAKE_STEP_IDS)[number];

/**
 * The four intake questions shared by plan_gadget, intake_gadget, /api/plan
 * and the site planner. Each option declares exactly what it maps to.
 */
export const INTAKE_QUESTIONS: readonly PlanGadgetQuestion[] = [
  {
    id: "size",
    question: "Where should this body live?",
    why: "Size and placement decide whether a pocket remote, desk object, wall display, or hidden no-screen board fits.",
    options: [
      { label: "Pocket", value: "pocket", needs: ["battery"], size: "pocket" },
      { label: "Desk", value: "desk", size: "desk" },
      { label: "Wall or fridge", value: "wall", needs: ["big-screen"], size: "wall" },
      { label: "Hidden, no screen", value: "hidden", needs: ["home-tunnel"], size: "hidden" },
    ],
  },
  {
    id: "interaction",
    question: "How should you interact with it?",
    why: "Some boards have push-to-talk with a mic and speaker. Replies show as text on the screen or in the Muse app (add a text-to-speech service for spoken replies). Other choices are a touch screen or a connection to your home network.",
    options: [
      { label: "Talk to it", value: "voice", needs: ["voice"] },
      { label: "Touch screen", value: "touch", needs: ["screen", "touch"] },
      { label: "Home network", value: "light-button", needs: ["home-tunnel"] },
    ],
  },
  {
    id: "sensing",
    question: "Should it sense the room?",
    why: "Camera and air-quality boards are specialized, so choosing this early prevents a mismatched build.",
    options: [
      { label: "Camera", value: "camera", needs: ["camera"] },
      { label: "Air quality", value: "air-quality", needs: ["air-sensors"] },
      { label: "None", value: "none" },
    ],
  },
  {
    id: "budget",
    question: "What budget should I plan around?",
    why: "Required features and boards you own come first. I then compare the estimated cost of the board and parts with your limit and flag any shortfall.",
    options: [
      { label: "Up to $25", value: "under-25", budget_usd: 25 },
      { label: "Up to $50", value: "under-50", budget_usd: 50 },
      { label: "Up to $100", value: "under-100", budget_usd: 100 },
      { label: "No limit", value: "no-limit" },
    ],
  },
];

const USES_SITE = "https://www.hackshop.dev";

/** The question asked first: what the person wants their AI to do, then where it lives. */
export const USE_CASE_QUESTION: PlanGadgetQuestion = {
  id: "use_case",
  question: "What do you want your AI to do for you?",
  question_ja: "AIに何をしてほしいですか？",
  why: "Start from the job and where it happens, then work back to the board. Each use case has a page at hackshop.dev/uses with its featured board, build steps and community builds; picking one also settles where it lives and how you talk to it.",
  options: [
    ...USE_CASES.map((useCase) => useCaseOption(useCase)),
    { label: "Something else", label_ja: "その他", value: SOMETHING_ELSE },
  ],
};

function useCaseOption(useCase: UseCaseEntry): PlanGadgetQuestionOption {
  const mapped = mapAnswers(useCase.answers);
  const given = new Set<Need>([...mapped.needs, ...useCase.needs]);
  // NEED_VALUES order; NEED_ORDER is not initialised yet when this runs.
  const needs = NEED_VALUES.filter((need) => given.has(need));
  return {
    label: useCase.label,
    label_ja: useCase.label_ja,
    value: useCase.slug,
    ...(needs.length > 0 ? { needs } : {}),
    ...(mapped.size ? { size: mapped.size } : {}),
    page_url: `${USES_SITE}/uses/${useCase.slug}`,
    page_url_ja: `${USES_SITE}/ja/uses/${useCase.slug}`,
    featured_device_id: useCase.featured_device_id,
    answers: { ...useCase.answers },
  };
}

/** Every intake question in the order to ask them: the use case, then the hardware questions. */
export const INTAKE_FLOW: readonly PlanGadgetQuestion[] = [USE_CASE_QUESTION, ...INTAKE_QUESTIONS];

const AnswersSchema = z.object({
  size: z.enum(["pocket", "desk", "wall", "hidden"]).optional(),
  interaction: z.enum(["voice", "touch", "light-button"]).optional(),
  sensing: z.enum(["camera", "air-quality", "none"]).optional(),
  budget: z.enum(["under-25", "under-50", "under-100", "no-limit"]).optional(),
}).strict();

export type IntakeAnswers = z.infer<typeof AnswersSchema>;

// A blank idea is the same as no idea: the planner can run on answers alone.
const IdeaSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().min(3).max(2000).optional(),
);

const UseCaseSchema = z.enum(USE_CASE_VALUES);

/**
 * `answers.use_case` is accepted as an alias for the top-level `use_case`, and
 * `query` (find_build_guides' field) for `idea`, so a misnamed idea isn't
 * silently dropped and planned as an empty request.
 */
function liftUseCase(raw: unknown): unknown {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) return raw;
  let record = raw as Record<string, unknown>;
  if (record.idea === undefined && typeof record.query === "string") {
    const { query, ...rest } = record;
    record = { ...rest, idea: query };
  }
  const answers = record.answers;
  if (!answers || typeof answers !== "object" || Array.isArray(answers) || !("use_case" in answers)) return record;
  const { use_case: nested, ...rest } = answers as Record<string, unknown>;
  return {
    ...record,
    ...(record.use_case === undefined ? { use_case: nested } : {}),
    answers: rest,
  };
}

export const planGadgetInput = z.preprocess(
  liftUseCase,
  z.object({
    idea: IdeaSchema,
    use_case: UseCaseSchema.optional(),
    platform: z.enum(["muse-esp32", "muse-linux", "esphome-voice", "muse-beken", "muse-zephyr", "any"]).default("any"),
    budget_usd: z.number().positive().max(100000).optional(),
    owned_device_ids: z.array(z.string().min(1)).max(50).optional(),
    needs: z.array(NeedSchema).optional(),
    size: SizeSchema.default("any"),
    limit: z.number().int().min(1).max(5).default(3),
    answers: AnswersSchema.optional(),
  }),
);

export type PlanGadgetInput = z.infer<typeof planGadgetInput>;

export interface PlanGadgetPickDifficulty {
  level: DifficultyLevel;
  label: string;
  short: string;
  why: string;
}

export interface PlanGadgetOutput {
  ok: true;
  /**
   * The use case behind the plan, with its /uses page and featured board:
   * matched_from "input" when the caller chose it (it seeds needs, size and
   * ranking), "idea" when only suggested from the idea text. Null otherwise.
   */
  use_case: UseCaseSummary | null;
  inferred_needs: Need[];
  inferred_preferences: InferredPreference[];
  inferred_size: Size;
  budget_usd: number | null;
  /**
   * all: the top pick matches features, placement and budget. partial: some of it, or the idea
   * also needs something these boards can't do (see out_of_scope). none:
   * nothing workable fits the budget, or the idea is out of scope and the top
   * pick meets none of its needs. unknown: the idea named no need the planner
   * recognises, so the picks are general-purpose boards, not a match.
   */
  fit: PlanFit;
  notes: string[];
  /** Plain-language cautions for the person; no tool names. */
  warnings: string[];
  /** Instructions for the calling agent: which tools or fields to use next. */
  agent_hints: string[];
  /** An ambiguous or uncatalogued Pi cannot use a nearby model's build plan. */
  raspberry_pi?: PiNotice;
  /** An explicitly named board. It may differ from the best feature or budget match. */
  requested_board?: {
    device_id: string;
    name: string;
    selected: boolean;
    build_page_url: string;
    build_page_url_ja: string;
    stock: DeviceEntry["stock"] | null;
  };
  /** Optional read-only preview for an exact match. Never authorizes a purchase or flash. */
  next_call?: { name: "get_build_plan"; arguments: { device_id: string } };
  /** Parts of the idea these boards can't do (movement, 3D scanning, pumps, mains switching...). */
  out_of_scope: ScopeLimitId[];
  /** Related build guides and other hackshop tools worth calling for this idea. */
  see_also: PlanSeeAlso;
  difficulty_note?: string;
  intake: {
    complete: boolean;
    missing: IntakeStepId[];
    remaining_questions: PlanGadgetQuestion[];
  };
  questions: PlanGadgetQuestion[];
  picks: Array<{
    device_id: string;
    name: string;
    platform_id: string;
    platform_name: string;
    support: "official" | "possible";
    tier: string;
    tier_label: string;
    score: number;
    why: string;
    gaps: string[];
    needs_met: Need[];
    est_total_usd: number | null;
    within_budget: boolean | null;
    /** True when the board suits the requested size (pocket, desk, wall, hidden); null when no size was asked. */
    fits_size: boolean | null;
    price_label: string | null;
    /** Set when the seller showed the board sold out or end of life on the checked date; null when no problem was seen. */
    stock: { status: "out_of_stock" | "end_of_life"; checked: string } | null;
    difficulty: PlanGadgetPickDifficulty | null;
    build_page_url: string;
    build_page_url_ja: string;
    agent_brief_url: string;
    links: string[];
    build_command: string;
    setup_steps: string[];
    warnings: string[];
    caveats: string[];
    fabrication: {
      printables: Printable[];
      note: string;
    };
  }>;
  terms: Array<{
    platform_id: string;
    summary: string;
    url: string;
    max_devices_per_token: number | null;
    selling_allowed: boolean;
  }>;
  next_steps: string[];
}

type InferredPreference = "cheap" | FitSize;

export const PLAN_FIT_VALUES = ["all", "partial", "none", "unknown"] as const;
export type PlanFit = (typeof PLAN_FIT_VALUES)[number];

export const SCOPE_LIMIT_IDS = [
  "movement",
  "3d-scanning",
  "actuation",
  "mains-switching",
  "led-lighting",
  "large-display",
  "outdoor",
  "gps-cellular",
  "device-reuse",
  "offline",
  "ai-accelerator",
] as const;
export type ScopeLimitId = (typeof SCOPE_LIMIT_IDS)[number];

export interface PlanToolPointer {
  tool: "find_build_guides" | "find_firmware_playbooks" | "find_reverse_engineering_examples";
  arguments: Record<string, unknown>;
  why: string;
  /** Ids the call returns today, computed deterministically from the same data. */
  matching_ids: string[];
}

export interface PlanSeeAlso {
  build_guides: BuildGuideResult[];
  tools: PlanToolPointer[];
  /** Local-AI boards (Jetson, Hailo, Coral) the idea names or needs. They have a device page, not a Muse build plan. */
  devices: PlanDevicePointer[];
}

export interface PlanDevicePointer {
  device_id: string;
  name: string;
  price_label: string | null;
  owned: boolean;
  url: string;
  note: string;
}

const NEED_ORDER: Need[] = [...NEED_VALUES];
const HARD_NEEDS = new Set<Need>(["voice", "camera", "air-sensors", "e-ink", "linux"]);

const NEED_KEYWORDS: Record<Need, string[]> = {
  voice: [
    "talk",
    "talks",
    "speak",
    "speaks",
    "voice",
    "push-to-talk",
    "ptt",
    "ask",
    "conversation",
    "chat",
    "mic",
    "microphone",
    "listen",
    "companion",
    "talking",
    "speaking",
  ],
  screen: ["screen", "display", "show", "shows", "showing", "face", "avatar", "dashboard", "status"],
  images: ["image", "images", "photo", "photos", "picture", "pictures", "art", "album"],
  touch: ["touch", "touchscreen", "tap", "swipe"],
  camera: ["camera", "see", "look", "looks", "watch", "watches", "vision"],
  "air-sensors": ["air", "co2", "air quality", "tvoc", "humidity", "temperature", "weather station"],
  "e-ink": ["e-ink", "eink", "e-paper", "epaper"],
  battery: ["battery", "portable", "pocket", "carry", "wearable", "keychain"],
  round: ["round", "circle", "circular", "orb", "puck"],
  "home-tunnel": ["home network", "lan", "smart home", "lights", "sonos", "hue", "tv"],
  "big-screen": ["calendar", "wall", "fridge", "kitchen", "frame", "poster", "big screen", "large screen", "smart mirror", "magic mirror", "bathroom mirror", "mirror display"],
  compute: ["server", "home assistant", "homelab", "nas", "docker", "media server", "plex"],
  linux: [
    "shell",
    "server",
    "sysadmin",
    "home assistant",
    "homelab",
    "raspberry pi",
    "thin client",
    "mini pc",
    "nas",
    "linux",
  ],
};

// Japanese words for the same needs and sizes, matched as substrings. Only
// words whose meaning is unambiguous in a gadget idea.
const NEED_KEYWORDS_JA: Partial<Record<Need, string[]>> = {
  linux: ["ラズパイ", "ラズベリーパイ"],
  voice: ["声", "話す", "話せ", "話し", "会話", "音声", "しゃべ", "喋"],
  screen: ["画面", "ディスプレイ", "表示"],
  touch: ["タッチ"],
  camera: ["カメラ"],
  "air-sensors": ["空気", "二酸化炭素", "温度", "湿度"],
  "e-ink": ["電子ペーパー"],
  battery: ["電池", "バッテリー", "持ち歩", "ポケット"],
  round: ["丸い", "円形"],
  "big-screen": ["カレンダー", "壁", "冷蔵庫"],
};
const SIZE_KEYWORDS_JA: Record<FitSize, string[]> = {
  pocket: ["ポケット", "持ち歩"],
  desk: ["机", "デスク", "卓上"],
  wall: ["壁", "冷蔵庫"],
  hidden: ["隠", "画面なし"],
};

// Negated phrases ("no screen", "no mic or camera", "no budget limit") must not
// count as asking for the thing.
const REFUSABLE = "(?:touch[- ]?screens?|e-?ink|e-?paper|screens?|displays?|mic(?:rophone)?s?|cameras?|speakers?|voice|touch|batter(?:y|ies))";
const REFUSED = `(?:(?:an?|any|the|built-in)\\s+)*${REFUSABLE}`;
// "no mic, camera or speaker" refuses all three; "no screen and a camera" still asks for the camera.
const REFUSED_LIST = `${REFUSED}(?:(?:\\s*,\\s*${REFUSABLE})*\\s*,?\\s+(?:or|nor)\\s+${REFUSED}|\\s*/\\s*${REFUSABLE}|\\s+(?:and|&)\\s+${REFUSABLE})?`;
const NEGATED_PHRASES = new RegExp(
  [
    `\\b(?:no|without|zero|(?:don['’]?t|do\\s+not)\\s+(?:want|need))\\s+${REFUSED_LIST}\\b`,
    `\\b${REFUSABLE}-free\\b`,
    "\\bscreenless\\b",
    "\\bno\\s+(?:budget(?:\\s+limit)?|limit|price\\s+limit)\\b",
    "\\bunlimited\\s+budget\\b",
    REFUSED_JAPANESE_FEATURES.source,
  ].join("|"),
  "gi",
);

function scrubNegations(idea: string): string {
  return idea.replace(NEGATED_PHRASES, " ");
}

/** The microphone or camera an idea rules out ("no mic or camera"). */
function refusedSensors(idea: string): Array<"microphone" | "camera"> {
  const refused = (idea.match(NEGATED_PHRASES) ?? []).join(" ");
  const kept = scrubNegations(idea);
  return [
    ...(/\bmic(?:rophone)?s?\b|マイク/i.test(refused) && !/\bmic(?:rophone)?s?\b|マイク/i.test(kept) ? ["microphone" as const] : []),
    ...(/\bcameras?\b|カメラ/i.test(refused) && !/\bcameras?\b|カメラ/i.test(kept) ? ["camera" as const] : []),
  ];
}

/** Says so when the first pick carries a microphone or camera the idea ruled out. */
function refusedSensorWarnings(idea: string, top: ScoredBoard | undefined): string[] {
  if (!top) return [];
  const { features } = top.board;
  return refusedSensors(idea).flatMap((sensor) => {
    if (sensor === "camera") {
      return features.camera === true ? [`${top.device.name} has a camera, and the idea says no camera.`] : [];
    }
    if (typeof features.audio === "string" && features.audio.includes("mic")) {
      return [`${top.device.name} has a microphone, and the idea says no microphone.`];
    }
    return features.unused_mic === true
      ? [`${top.device.name} has a microphone on its board, and the idea says no microphone. Muse's firmware doesn't use it, but the part is there.`]
      : [];
  });
}

const CHEAP_KEYWORDS = ["cheap", "cheapest", "inexpensive", "budget", "low-cost", "affordable"];
const SIZE_KEYWORDS: Record<FitSize, string[]> = {
  pocket: ["pocket", "portable", "keychain", "wearable"],
  desk: ["desk", "desktop", "table", "nightstand", "bedside", "shelf"],
  wall: ["wall", "fridge", "kitchen", "frame", "poster"],
  hidden: ["hidden", "closet", "no screen", "headless"],
};
// The most specific placement wins: "hidden in a shelf" is hidden, not desk.
const SIZE_ORDER: FitSize[] = ["hidden", "pocket", "desk", "wall"];

const NON_MUSE_ASSISTANTS: Array<[RegExp, string]> = [
  [/\b(alexa|echo)\b/i, "Alexa"],
  [/\b(google assistant|google home|nest hub)\b/i, "Google Assistant"],
  [/\b(siri|homepod)\b/i, "Siri"],
  [/\bcortana\b/i, "Cortana"],
  [/\bbixby\b/i, "Bixby"],
];

// Ideas that need the body to move or use arms. Muse boards are screens,
// speakers, mics and sensors; none of them can do this.
const MOVEMENT_KEYWORDS = [
  "move",
  "moves",
  "moving around",
  "moves around",
  "drive",
  "drives",
  "drives around",
  "driving around",
  "self-driving",
  "roams",
  "roaming",
  "wheels",
  "walk",
  "roll",
  "arm",
  "arms",
  "wave",
  "grab",
  "gripper",
  "servo",
  "servos",
  "motor",
  "motors",
  "motorized",
  "motorised",
  "robot that moves",
  "wheel",
  "wheels",
  "wheeled",
  "rover",
  "robot car",
  "rc car",
  "drone",
  "drones",
  "quadcopter",
  "fly",
  "flies",
  "flying",
  "mower",
  "lawnmower",
  "lawn mower",
  "mow",
  "robot vacuum",
  "robot vacuums",
  "robotic vacuum",
  "vacuum robot",
  "legs",
  "walking",
  "follows me",
  "follow me",
  "climbs stairs",
  "climb stairs",
  "climbing stairs",
  "stair-climbing",
  "stair climbing",
  "stair climber",
  "skateboard",
  "e-skateboard",
  "electric scooter",
  "animatronic",
  "animatronics",
];
const MOVEMENT_JA = /ドローン|芝刈り|車輪|ロボットカー|ラジコン|ロボット掃除機|自走|スケートボード|アニマトロニクス|階段を(?:上|登|昇)/g;
const MOVEMENT_ROBOT_JA = /動く|動き|走る|走り|歩く|移動/;
// "A robot that fetches me a beer": the verb alone is too broad, the robot isn't.
const ROBOT_ERRAND =
  /\brobots?\b[^.!?]*\b(?:fetch(?:es)?|brings?|carr(?:y|ies)|delivers?|serves?|picks?\s+up|cleans?|tidies|folds?)\b|\brobot(?:ic)?\s+(?:butler|waiter|maid|servant)s?\b/i;
const NOT_MOVEMENT = /\b(hard|flash|usb|thumb|google|external|network|disk|ssd|nas|shared)\s+drives?\b/gi;

export const MOVEMENT_WARNING =
  "These agent-gadget boards can't drive around or use arms; they're screens, speakers, mics and sensors (the M5Stack Stack-Chan's head only turns and nods). Hackshop has no board plan for a moving robot, but its build guides and community builds cover some: rovers, robot arms, robot cars, mowers and drones.";

interface ScopeLimit {
  id: Exclude<ScopeLimitId, "movement" | "device-reuse" | "offline" | "ai-accelerator">;
  keywords: string[];
  keywords_ja: string[];
  /** For wording a keyword list can't express; ignored when `unless` also matches. */
  pattern?: RegExp;
  unless?: RegExp;
  warning: string;
}

// Things the Muse / ESPHome boards can't do on their own. Each hit becomes a
// warning and keeps fit below "all".
const SCOPE_LIMITS: ScopeLimit[] = [
  {
    id: "3d-scanning",
    keywords: ["3d scanner", "3d scanners", "3d scan", "3d scanning", "3d-scan", "3d-scanner", "photogrammetry"],
    keywords_ja: ["3Dスキャ", "３Ｄスキャ"],
    warning:
      "These boards can't 3D-scan: a scanner needs a camera on a turntable or rotor, stepper motors and a computer for reconstruction. Hackshop's desktop 3D scanner build guide covers that build instead.",
  },
  {
    id: "actuation",
    keywords: [
      "watering", "water my plants", "water the plants", "irrigation", "pump", "pumps", "valve", "valves",
      "solenoid", "pet feeder", "pet feeders", "cat feeder", "dog feeder", "fish feeder", "automatic feeder",
      "auto feeder", "feed my cat", "feed the cat", "feed my dog", "feed the dog", "feed my pet", "feed my pets",
      "feed the fish", "dispense", "dispenses", "dispenser", "toss", "tosses", "tossing", "throws treats",
      "treat launcher", "door lock", "smart lock", "unlock", "blinds", "curtains", "actuator",
    ],
    keywords_ja: ["水やり", "給水", "ポンプ", "給餌", "餌やり"],
    warning:
      "These boards have no pump, valve, motor or solenoid outputs; they're screens, speakers, mics and sensors. Watering, feeding, locking or opening something needs extra driver hardware. Hackshop's build guides and community builds cover some of these, such as plant watering and pet feeders.",
  },
  {
    id: "mains-switching",
    keywords: [
      "garage door", "garage doors", "garage opener", "mains", "relay module", "relay modules", "relay board",
      "relay switch", "smart relay", "light switch", "wall switch", "power outlet", "smart plug",
      "110v", "120v", "220v", "230v", "240v", "high voltage",
    ],
    keywords_ja: [
      "ガレージのシャッター", "ガレージの扉", "ガレージのドア", "ガレージを開", "ガレージ開閉", "電動シャッター",
      "シャッター開閉", "シャッターの開閉", "シャッターを開", "シャッターを閉", "リレーモジュール", "リレー回路",
      "100V", "コンセント",
    ],
    warning:
      "Switching a garage door, a relay or mains power isn't something these boards do, and mains wiring is a shock and fire risk. Use a certified smart relay or opener, such as a Shelly or SONOFF relay with local firmware, and leave mains wiring to an electrician.",
  },
  {
    id: "mains-switching",
    keywords: [],
    keywords_ja: [],
    pattern:
      /\b(?:turn(?:s|ing)?|switch(?:es|ing)?)\s+(?:(?:on|off)\s+)?(?:[\w']+\s+){0,3}?(?:lamps?|fans?|heaters?|kettles?|coffee\s+(?:maker|machine)|appliances?|outlets?|sockets?)\b/i,
    unless: /\b(?:hue|lifx|wiz|smart\s+(?:bulb|plug|lamp)s?|usb|instead|into)\b/i,
    warning:
      "These boards can't cut or restore mains power themselves. To switch a lamp, fan or other appliance, use a certified smart plug or bulb that the board can control over your home network, and don't wire mains to the board.",
  },
  {
    id: "led-lighting",
    keywords: [
      "led strip", "led strips", "leds", "led wall", "led art", "led matrix", "led panel", "neopixel",
      "neopixels", "wled", "light strip", "addressable",
    ],
    keywords_ja: ["LEDテープ", "LEDマトリクス", "ネオピクセル"],
    warning:
      "These boards drive their own small screen, not LED strips or matrices. An LED wall needs an LED controller (for example WLED on an ESP32) and a power supply sized for the LEDs; Hackshop lists community LED builds for that.",
  },
  {
    id: "large-display",
    keywords: [
      "smart mirror", "magic mirror", "bathroom mirror", "mirror display", "two-way mirror", "tv-sized",
      "full-size monitor",
    ],
    keywords_ja: ["スマートミラー", "マジックミラー", "ミラーディスプレイ", "鏡に", "鏡の中", "鏡型", "洗面所の鏡"],
    warning:
      "A smart mirror needs a full-size monitor behind two-way glass; the biggest screens here are a few inches. The usual build is a monitor driven by a Raspberry Pi or an old tablet; Hackshop lists a community smart-mirror build.",
  },
  {
    id: "outdoor",
    keywords: [
      "outdoor", "outdoors", "balcony", "in the garden", "in my garden", "garden bed", "backyard", "back yard",
      "front yard", "in the yard", "patio", "porch", "weatherproof", "rain gauge", "mounted outside",
      "outside the house", "outside my house",
    ],
    keywords_ja: ["屋外", "野外", "ベランダ", "裏庭", "中庭", "お庭", "庭で", "庭に", "庭の", "庭先"],
    warning:
      "These boards are indoor devices with no weatherproof enclosure or outdoor-rated power. Outdoors, mount it in a sealed, ventilated enclosure, or keep it inside and read an outdoor sensor.",
  },
  {
    id: "gps-cellular",
    keywords: [
      "gps", "gnss", "gps tracker", "location tracker", "track my location", "live location", "cellular", "lte",
      "4g", "sim card",
    ],
    keywords_ja: ["位置情報", "現在地", "モバイル回線", "SIMカード"],
    warning:
      "These boards have no GPS or cellular radio; they work over Wi-Fi in range of your network. Tracking a bike, car or pet away from home needs a dedicated GPS tracker with its own cellular plan.",
  },
];

// "No cloud", "offline", "local LLM". Bare "local" is left out: "local weather" isn't an offline idea.
const OFFLINE_IDEA =
  /\b(?:offline|air[- ]gapped|(?:no|non|without(?:\s+(?:any|the|a))?)[- ]?\s*(?:cloud|internet)|(?:fully|completely|entirely|100%)\s+local(?:ly)?|local[- ]only|on[- ]device\s+(?:ai|llm|model)|(?:local|private|own)\s+(?:(?:ai|language)\s+)?(?:llms?|models?)|(?:llms?|models?)\s+(?:run(?:s|ning)?\s+)?locally|locally\s+run|run(?:s|ning)?\s+(?:\w+\s+){0,4}locally|ollama|llama\.cpp)\b/i;
const LOCAL_MODEL = /\b(?:llms?|language\s+models?|ollama|llama\.cpp)\b|LLM/i;
const OFFLINE_JA = /オフライン|クラウド(?:を使わ|なし|不要)|ローカル\s*(?:LLM|AI)|インターネット(?:なし|不要)/i;

export const OFFLINE_MUSE_WARNING =
  "Muse needs the internet and Meta's cloud, so the Muse boards below can't do this offline.";
export const OFFLINE_VOICE_WARNING =
  "To keep voice off the cloud, these picks use Home Assistant instead of Muse. The board only hears and speaks: speech recognition and the language model run on a computer you own, which must be fast enough for the model you choose.";
export const AI_BOARD_WARNING =
  "The planner only covers small boards for Muse and Home Assistant voice. Jetson, Hailo and Coral boards run AI models themselves and aren't among the picks; Hackshop lists the matching ones with prices on their own pages.";
export const AI_BOARD_HINT =
  "see_also.devices lists the local-AI boards this idea names or needs. Offer those pages before the picks; Hackshop has no step-by-step build plan for them.";

export function impliesOffline(idea: string): boolean {
  return OFFLINE_IDEA.test(idea) || OFFLINE_JA.test(idea);
}

export const DEVICE_REUSE_WARNING =
  "This idea reuses hardware you already have. The picks below are new boards; reusing or reflashing your own device is a separate path; Hackshop lists firmware playbooks and reverse-engineering examples for some devices.";

export const OWN_FIRMWARE_WARNING =
  "This project runs its own firmware, not Muse. The boards below are Muse gadgets and won't do it; use the project page for the right board and steps.";

export const UNKNOWN_IDEA_WARNING =
  "The idea didn't name a need the planner recognises (voice, screen, camera, sensors and so on), so the picks below are general-purpose boards, not a match.";

export const DEVICE_REUSE_HINT =
  "To reuse or reflash the human's own device, call find_firmware_playbooks and find_reverse_engineering_examples with the arguments in see_also.tools; check_firmware_compatibility must match exact identifiers before anything is flashed.";
export const DEVICE_REUSE_NOTHING_HINT =
  "find_firmware_playbooks and find_reverse_engineering_examples have nothing for this device yet, so don't promise a reflash path; offer see_also.build_guides if it lists anything.";
export const UNKNOWN_IDEA_HINT =
  "Before offering any pick, ask what the human wants their AI to do and where they'd use it, then the other `questions`, and call plan_gadget again with `use_case` and `answers`. If you do mention these picks, say they are a guess.";
export const OUT_OF_SCOPE_HINT =
  "Part of this idea is out of scope for these boards (see out_of_scope). Offer see_also.build_guides (Hackshop guides and community builds) and see_also.tools before any board pick.";

// Reuse needs a reuse verb or an "old <device>" next to a device noun: "spare
// bedroom" or "notifications from my phone" are not reuse ideas.
const REUSE_VERBS =
  /\b(?:reuse|re-use|reusing|repurpose|repurposing|reflash|re-flash|reflashing|recycle|revive|jailbreak|jailbroken|root(?:ed|ing)?\s+(?:my|the|an?)|hack\s+my|flash(?:ing)?\s+(?:custom|new|open|alternative|my)|custom\s+firmware|open\s+firmware)\b/i;
// The noun right after a reuse verb, for devices not in REUSE_DEVICES ("reflash my thermostat").
const REUSE_OBJECT =
  /\b(?:reuse|re-use|repurpose|reflash|re-flash|recycle|revive|jailbreak|hack)\s+(?:(?:my|an?|the|this|our|that|old|spare|unused|existing)\s+)*([a-z][a-z0-9-]{2,})/i;
const OLD_DEVICE_PREFIX = "\\b(?:old|spare|unused|existing|broken|retired)\\s+(?:[\\w-]+\\s+)?";
const TURN_INTO_PREFIX = "\\bturn(?:ing)?\\s+(?:[\\w'-]+\\s+){0,3}?";
const REUSE_JA = /再利用|古い|使わなくなった|余った|改造|ファームウェア|書き換え|脱獄/;
const NOT_DEVICE_OBJECTS = new Set(["it", "them", "this", "that", "these", "those", "something", "stuff", "things", "hardware", "device", "devices", "gadget", "gadgets"]);

// Existing devices people ask to reuse, with the query to search the firmware
// playbooks and reverse-engineering examples for. Most specific first.
const REUSE_DEVICES: Array<[RegExp, string]> = [
  [/\becho\s+dot\b/i, "echo dot"],
  [/\becho\s+show\b/i, "echo show"],
  [/\becho\s+spot\b/i, "echo spot"],
  [/\bkindle\b/i, "kindle"],
  [/\bandroid\b/i, "android"],
  [/\b(?:ipad|tablet)\b/i, "tablet"],
  [/\bphoto\s+frame\b/i, "photo frame"],
  [/\brouter\b/i, "router"],
  [/\broomba\b/i, "roomba"],
  [/\b(?:robot\s+)?vacuum\b/i, "vacuum"],
  [/\bsmart\s+clock\b/i, "smart clock"],
  [/\b(?:google\s+home|nest\s+hub|homepod|smart\s+speaker)\b/i, "speaker"],
  [/\b(?:wyze|security\s+cam|ip\s+camera)\b/i, "camera"],
  [/\b(?:alexa|echo)\b/i, "echo"],
  [/\b(?:phone|smartphone|iphone)\b/i, "phone"],
];
const REUSE_DEVICES_JA: Array<[RegExp, string]> = [
  [/キンドル|Kindle/i, "kindle"],
  [/エコー|アレクサ|Alexa/i, "echo"],
  [/スマホ|スマートフォン/, "phone"],
  [/タブレット/, "tablet"],
  [/ルーター/, "router"],
];

interface ScoredBoard {
  device: DeviceEntry;
  platform: Platform;
  board: PlatformBoard;
  tierLabel: string;
  score: number;
  satisfied: Need[];
  hardMet: number;
  gaps: string[];
  estTotalUsd: number | null;
  withinBudget: boolean | null;
  sizeFit: boolean | null;
  owned: boolean;
  /** False when the seller showed it sold out or end of life and the human doesn't own one. */
  available: boolean;
  /** The featured board of the use case the caller chose. */
  featured: boolean;
}

interface ResolvedRequest {
  idea: string;
  needs: Need[];
  hardNeeds: Need[];
  size: Size;
  budgetUsd: number | undefined;
  useCase: UseCaseEntry | undefined;
  /** "input": the caller chose the use case; "idea": the plan follows the one the idea describes. */
  useCaseFrom: "input" | "idea" | null;
}

export function planGadget(
  input: PlanGadgetInput,
  ctx: CoreContext,
): PlanGadgetOutput {
  const catalogById = new Map(ctx.catalog.map((device) => [device.id, device]));
  const request = resolveRequest(input);
  const { idea, needs, hardNeeds } = request;
  const inferredSize = request.size;
  const budgetUsd = request.budgetUsd;
  const inferredPreferences = inferPreferences(idea, inferredSize);
  const movement = impliesMovement(idea);
  const chosenUseCase = request.useCase;
  const reuse = detectReuse(idea) ?? chosenUseCase?.reuse_device ?? null;
  const limits = scopeLimits(idea);
  const offline = impliesOffline(idea) && !/\bmuse\b/i.test(idea);
  const wantsVoice = needs.includes("voice");
  const effectivePlatform = input.platform === "any" && (prefersEsphome(idea) || (offline && wantsVoice))
    ? "esphome-voice"
    : input.platform;
  const offlineVoice = offline && effectivePlatform === "esphome-voice";
  // An accelerator the idea names is what the person wants; one they merely own is worth a pointer.
  const namedAiBoards = aiBoardsInIdea(idea, ctx.catalog);
  const ownedAiBoards = aiBoardsIn(input.owned_device_ids ?? [], ctx.catalog);
  const outOfScope: ScopeLimitId[] = [...new Set<ScopeLimitId>([
    ...(movement ? ["movement" as const] : []),
    ...limits.map((limit) => limit.id),
    ...(reuse ? ["device-reuse" as const] : []),
    // A Home Assistant voice board works without the cloud, but it can't run the model itself.
    ...(offline && (!offlineVoice || LOCAL_MODEL.test(idea)) ? ["offline" as const] : []),
    ...(namedAiBoards.length > 0 ? ["ai-accelerator" as const] : []),
  ])];
  const warnings = [
    ...unknownOwnedDeviceWarnings(input.owned_device_ids ?? [], catalogById),
    // Reflashing your own Echo isn't asking for an Alexa speaker.
    ...(effectivePlatform === "esphome-voice" || reuse ? [] : nonMuseAssistantWarnings(idea)),
    ...(movement ? [MOVEMENT_WARNING] : []),
    ...limits.map((limit) => limit.warning),
    ...(reuse ? [DEVICE_REUSE_WARNING] : []),
    ...(offline ? [offlineVoice ? OFFLINE_VOICE_WARNING : OFFLINE_MUSE_WARNING] : []),
    ...(namedAiBoards.length > 0 || ownedAiBoards.length > 0 ? [AI_BOARD_WARNING] : []),
  ];
  const plannable = ctx.platforms.flatMap((platform) => platform.boards.map((board) => board.device_id));
  const plannerDevices = ctx.catalog.filter(device => plannable.includes(device.id));
  // A reference model can contain the whole name of another, supported board.
  // Preserve alternatives but never prepare that board as an exact handoff.
  const reference = directoryReference(idea, true);
  const pi = raspberryPiModel(idea);
  const mentioned = mentionedBoards(idea, plannerDevices, pi);
  const issue = !reference && pi && pi.status !== "supported" && !mentioned.ids.some(id => !id.startsWith("raspberry-pi-"))
    ? piNotice(pi, ctx.siteUrl) : undefined;
  const requested = reference || mentioned.uncertain || issue ? undefined : catalogById.get(mentioned.ids[0] ?? "");
  const owned = new Set([
    ...(input.owned_device_ids ?? []).filter((id) => catalogById.has(id)),
    ...(reference ? [] : namedOwnedBoards(idea, plannerDevices)),
  ]);
  // An idea that describes a use case leads with that project's board when the
  // board does everything the idea named, so the pick matches the linked page.
  // Only where the generic ranking picks a poor substitute (leads_from_idea).
  const hintedUseCase = chosenUseCase || input.use_case === SOMETHING_ELSE
    ? undefined
    : useCaseFor(inferUseCase(idea) ?? undefined);
  const candidates: ScoredBoard[] = [];
  const seenDevices = new Set<string>();

  for (const platform of ctx.platforms) {
    if (effectivePlatform !== "any" && platform.id !== effectivePlatform) continue;
    const tierLabels = new Map(platform.tiers.map((tier) => [tier.id, tier.label]));
    for (const board of platform.boards) {
      if (effectivePlatform === "any" && seenDevices.has(board.device_id)) continue;
      const device = catalogById.get(board.device_id);
      if (!device) continue;
      // Boards the planner doesn't offer still plan when the human owns one or picks their platform.
      if (board.planner === false && effectivePlatform === "any" && !owned.has(device.id)) continue;
      seenDevices.add(board.device_id);
      candidates.push(scoreBoard({
        device,
        platform,
        board,
        tierLabel: tierLabels.get(board.tier) ?? board.tier,
        needs,
        budgetUsd,
        owned: owned.has(device.id),
        featured: !requested && chosenUseCase?.featured_device_id === device.id,
        suggested: !requested && hintedUseCase?.leads_from_idea === true && hintedUseCase.featured_device_id === device.id,
        cheapPreference: inferredPreferences.includes("cheap"),
        size: inferredSize,
      }));
    }
  }

  const sort = candidateSort(budgetUsd, requested?.id);
  candidates.sort(sort);

  // "Workable" boards meet every hard need, or as many as any board can.
  const bestHard = Math.max(0, ...candidates.map((candidate) => candidate.hardMet));
  const workable = candidates.filter((candidate) => candidate.hardMet === bestHard);
  const budgeted = budgetUsd !== undefined;
  const anyWorkableWithinBudget = !budgeted ||
    workable.some((candidate) => candidate.withinBudget === true);
  const selected = issue ? [] : keepFeatured(ensureNeedCoverage(candidates, input.limit, needs, sort), workable);

  const picks = selected.map((candidate) => {
    const printables = ctx.printablesFor(candidate.device, ctx.siteUrl);
    const plan = buildPlan({
      device: candidate.device,
      platform: candidate.platform,
      board: candidate.board,
      printables,
      siteUrl: ctx.siteUrl,
    });
    const difficulty = difficultySummary(candidate.board.difficulty);

    return {
      device_id: candidate.device.id,
      name: candidate.device.name,
      platform_id: candidate.platform.id,
      platform_name: candidate.platform.name,
      support: candidate.board.support,
      tier: candidate.board.tier,
      tier_label: candidate.tierLabel,
      score: candidate.score,
      why: buildWhy(candidate, needs, inferredSize),
      gaps: candidate.gaps,
      needs_met: candidate.satisfied,
      est_total_usd: candidate.estTotalUsd,
      within_budget: candidate.withinBudget,
      fits_size: candidate.sizeFit,
      price_label: priceLabel(candidate.device),
      stock: candidate.device.stock ? { ...candidate.device.stock } : null,
      difficulty,
      build_page_url: plan.urls.build_page,
      build_page_url_ja: ctx.siteUrl.replace(/\/+$/, "") + "/ja/build/" + candidate.device.id,
      agent_brief_url: plan.urls.build_md,
      links: candidate.device.firmware_links,
      build_command: candidate.board.build,
      setup_steps: boardSetupSteps(candidate.platform, candidate.board),
      warnings: plan.warnings,
      caveats: plan.caveats,
      fabrication: {
        printables,
        note: fabricationNote(candidate.device, printables, candidate.board),
      },
    };
  });

  const notes = buildNotes({
    needs,
    candidates,
    workable,
    budgetUsd,
    anyWorkableWithinBudget,
    platformFilter: effectivePlatform,
  });
  warnings.push(...hardNeedWarnings({
    hardNeeds,
    candidates,
    top: selected[0],
    size: inferredSize,
  }));
  warnings.push(...refusedSensorWarnings(idea, selected[0]));
  if (input.budget_usd === undefined && input.answers?.budget === undefined && FOREIGN_BUDGET.test(idea)) {
    notes.push(FOREIGN_BUDGET_NOTE);
  }
  const top = selected[0];
  // Without the stock mark this board would lead, so say why it doesn't.
  const passedOver = needs.length > 0
    ? workable.map((candidate) => ({ candidate, ranked: { ...candidate, available: true } }))
      .sort((a, b) => sort(a.ranked, b.ranked))[0]?.candidate
    : undefined;
  if (passedOver && !passedOver.available && !selected.includes(passedOver)) {
    notes.push(
      `${passedOver.device.name} would come first, but the seller showed it ${passedOver.device.stock?.status === "end_of_life" ? "end of life and " : ""}out of stock on ${passedOver.device.stock?.checked}. If you already own one, say so and it leads the picks.`,
    );
  }
  if (top && !top.available) {
    const instead = selected.find((candidate) => candidate.available);
    warnings.push(
      `${top.device.name} matches best but may be hard to buy. ${boardStockNote(top.device)}${instead ? ` ${instead.device.name} is the next pick to buy new.` : ""}`,
    );
  }
  // A size or budget says where and how much, not what the gadget does: an
  // idea with no recognised need is never a match, whatever else is given.
  const unrecognised = !reference && !issue && idea.trim().length > 0 && needs.length === 0 && outOfScope.length === 0;
  if (issue) warnings.unshift(issue.warning);
  if (reference) warnings.unshift(referenceNotice(reference.id));
  if (unrecognised) warnings.push(UNKNOWN_IDEA_WARNING);
  // The project runs its own firmware: every pick here would install Muse instead.
  const ownFirmware = chosenUseCase?.own_firmware === true;
  // An idea that also names a need keeps its Muse picks, but still says so.
  const suggestedUseCase = chosenUseCase ? null : inferUseCase(idea);
  const resemblesOwnFirmware = suggestedUseCase !== null && useCaseFor(suggestedUseCase)?.own_firmware === true;
  if (ownFirmware || resemblesOwnFirmware) warnings.push(OWN_FIRMWARE_WARNING);
  if (chosenUseCase?.extras_note) warnings.push(chosenUseCase.extras_note);
  // Out of scope and the top pick meets none of the needs: nothing here does the job.
  const noneMet = Boolean(reference) || Boolean(issue) || ownFirmware || namedAiBoards.length > 0 || (outOfScope.length > 0 &&
    !needs.some((need) => selected[0]?.satisfied.includes(need)));
  const fit: PlanFit = unrecognised
    ? "unknown"
    : noneMet
      ? "none"
      : computeFit({
        needs,
        first: selected[0],
        budgetUsd,
        anyWorkableWithinBudget,
        outOfScope: outOfScope.length > 0 || resemblesOwnFirmware,
      });
  // GPS words would point at builds that merely contain a GPS (a robot mower), not at the idea.
  const guideLimits = limits.filter((limit) => limit.id !== "gps-cellular");
  const related = seeAlso({
    idea,
    needs,
    reuse,
    outOfScope,
    scopeWords: scopeKeywords(idea, guideLimits),
    aiBoards: [...new Set([...ownedAiBoards, ...namedAiBoards])],
    owned,
    ctx,
  });
  const reusePointers = related.tools.some((tool) => tool.tool !== "find_build_guides");
  const useCase = issue ? null : chosenUseCase
    ? useCaseSummary(chosenUseCase.slug, request.useCaseFrom ?? "input", ctx)
    : suggestedUseCase
      ? useCaseSummary(suggestedUseCase, "idea", ctx)
      : null;
  const agentHints = [
    ...(useCase
      ? [useCaseHint(
        useCase,
        picks.some((pick) => pick.device_id === useCase.featured.device_id),
        Boolean(chosenUseCase?.reuse_device),
        candidates.find((candidate) => candidate.device.id === useCase.featured.device_id && !candidate.available)?.device,
      )]
      : []),
    ...(input.use_case === SOMETHING_ELSE && !idea.trim() ? [SOMETHING_ELSE_HINT] : []),
    ...(outOfScope.length > 0 ? [OUT_OF_SCOPE_HINT] : []),
    ...(related.devices.length > 0 ? [AI_BOARD_HINT] : []),
    ...(reuse ? [reusePointers ? DEVICE_REUSE_HINT : DEVICE_REUSE_NOTHING_HINT] : []),
    ...(unrecognised ? [UNKNOWN_IDEA_HINT] : []),
  ];
  // A cheaper alternative can still be a full feature match. Let the person resolve
  // a model substitution or stock warning before proposing an exact tool call.
  const preview = picks[0];
  const selectedModel = requested?.id === preview?.device_id;
  const confirmModel = mentioned.uncertain || (!!requested && !selectedModel);
  // Keep the written instructions in step with the structured handoff. An
  // affordable substitute can still be the wrong model, and a feature match
  // may be too large, unavailable or priced in a currency we did not apply.
  const clarify: string[] = [];
  if (reference) clarify.push("Review " + reference.urls.profile + " with the person. The picks are alternatives. Confirm any change of device before starting a build.");
  if (issue) clarify.push(piGuidance(issue));
  if (confirmModel) {
    clarify.push("Confirm the exact board with the person before starting a build. Explain any differences in the available alternatives.");
  }
  if (!noneMet && !unrecognised) {
    if (!preview) {
      clarify.push("Ask which requirements can change. No supported board was found for this request.");
    } else {
      if (notes.includes(FOREIGN_BUDGET_NOTE)) {
        clarify.push("Ask for the budget in US dollars and rerun the planner. The original amount was not applied.");
      } else if (budgeted && preview.within_budget !== true) {
        clarify.push(preview.within_budget === false
          ? "Explain the estimated cost including parts. Ask whether to keep the budget and change the requirements or revise the budget, then rerun the planner."
          : "Confirm the total price including parts against the budget with the person first. The cost estimate is incomplete.");
      }
      if (preview.fits_size === false) {
        clarify.push("Check the dimensions and placement with the person. The first pick may not fit the requested size.");
      }
      if (preview.stock && !owned.has(preview.device_id)) {
        clarify.push("Check the dated stock warning with the person. Ask whether they already have the board or want an available alternative.");
      }
    }
  }
  if (selectedModel && requested && useCase && useCase.featured.device_id !== requested.id) {
    agentHints.unshift("The related use case has a different featured board. Keep its parts list separate from the requested board.");
  }
  agentHints.unshift(...clarify);
  const canPreview = fit === "all" && preview && !preview.stock && preview.fits_size !== false &&
    !clarify.length && preview.support === "official" && !warnings.length;
  const pickedPlatforms = new Map<string, Platform>();
  for (const pick of picks) {
    const platform = ctx.platforms.find((candidate) => candidate.id === pick.platform_id);
    if (platform) pickedPlatforms.set(platform.id, platform);
  }
  const intakeBase = intakeStatus(input);
  // An idea the planner can't read doesn't say what the gadget is for, so ask that
  // first. A person who already picked a use case or "something else" isn't asked again.
  if (unrecognised && !input.use_case && !suggestedUseCase && !intakeBase.missing.includes("use_case")) {
    intakeBase.missing.unshift("use_case");
    intakeBase.complete = false;
  }
  const remainingQuestions = INTAKE_FLOW
    .filter((question) => intakeBase.missing.includes(question.id))
    .map(cloneQuestion);

  return {
    ok: true,
    use_case: useCase,
    inferred_needs: needs,
    inferred_preferences: inferredPreferences,
    inferred_size: inferredSize,
    budget_usd: budgetUsd ?? null,
    fit,
    notes,
    warnings,
    agent_hints: agentHints,
    ...(issue && { raspberry_pi: issue }),
    ...(requested ? { requested_board: {
      device_id: requested.id, name: requested.name, selected: selectedModel, stock: requested.stock ?? null,
      build_page_url: ctx.siteUrl.replace(/\/+$/, "") + "/build/" + requested.id,
      build_page_url_ja: ctx.siteUrl.replace(/\/+$/, "") + "/ja/build/" + requested.id,
    } } : {}),
    ...(canPreview ? { next_call: { name: "get_build_plan" as const, arguments: { device_id: preview.device_id } } } : {}),
    out_of_scope: outOfScope,
    see_also: related,
    ...(movement ? { difficulty_note: MOVEMENT_DIFFICULTY_NOTE } : {}),
    intake: {
      ...intakeBase,
      remaining_questions: remainingQuestions,
    },
    questions: remainingQuestions,
    picks,
    terms: [...pickedPlatforms.values()].map((platform) => ({
      platform_id: platform.id,
      summary: platform.terms.summary,
      url: platform.terms.url,
      max_devices_per_token: platform.terms.max_devices_per_token,
      selling_allowed: platform.terms.selling_allowed,
    })),
    next_steps: reference || issue ? clarify
      : ownFirmware && useCase
      ? ownFirmwareSteps(useCase)
      : noneMet ? outOfScopeSteps(related)
      : clarify.length ? clarify
      : unrecognised ? ["Ask the person what their gadget should do before choosing a build. Show any named board as a reference only."]
      : nextSteps(picks),
  };
}

/** Next steps for a project with its own firmware: the use-case page, not a Muse build. */
function ownFirmwareSteps(useCase: UseCaseSummary): string[] {
  return [
    "Don't start a build from these picks: they install Muse, which doesn't do this project.",
    `Open ${useCase.page_url} (Japanese: ${useCase.page_url_ja}). It names the board to buy, the firmware, its limits and the build links; follow those with the human.`,
    "Offer the picks only if the human would rather have a Muse gadget instead.",
  ];
}

/** Next steps when no board does the core of the idea: point at see_also, not a build. */
function outOfScopeSteps(related: PlanSeeAlso): string[] {
  const steps = [
    "No board here does the core of this idea, so don't start a build from these picks. Offer see_also first.",
  ];
  if (related.devices.length > 0) {
    steps.push(`see_also.devices: ${related.devices.map((device) => `${device.name} (${device.url})`).join("; ")}.`);
  }
  if (related.build_guides.length > 0) {
    steps.push(
      `see_also.build_guides: ${related.build_guides.map((guide) => guide.title).join("; ")}. Say which are Hackshop's digital prototypes and which are community projects Hackshop hasn't built or tested.`,
    );
  }
  for (const tool of related.tools) {
    steps.push(`see_also.tools: call ${tool.tool} with ${JSON.stringify(tool.arguments)} (${tool.matching_ids.length} match${tool.matching_ids.length === 1 ? "" : "es"} today).`);
  }
  if (related.build_guides.length === 0 && related.tools.length === 0 && related.devices.length === 0) {
    steps.push("Nothing in Hackshop covers this yet; ask the human which part a screen, voice or sensor board should play.");
  }
  return steps;
}

function prefersEsphome(idea: string): boolean {
  return (
    /\b(esphome|assist\s+satellite|wyoming|open\s*wake\s*word|home\s+assistant\s+voice)\b/i.test(idea) &&
    !/\bmuse\b/i.test(idea)
  );
}

/**
 * Explicit inputs first, then intake answers, then the chosen use case's
 * defaults, then what the idea text implies.
 */
function resolveRequest(input: PlanGadgetInput): ResolvedRequest {
  const idea = input.idea ?? "";
  const mapped = mapAnswers(input.answers);
  const baseNeeds = input.needs ?? inferNeeds(scrubNegations(idea));
  const chosen = useCaseFor(input.use_case);
  const useCase = chosen ?? ideaUseCase(input, idea, [...baseNeeds, ...mapped.needs]);
  const seeded = mapAnswers(useCase ? { ...useCase.answers, ...stripUndefined(input.answers ?? {}) } : undefined);
  const needs = orderNeeds([...baseNeeds, ...mapped.needs, ...seeded.needs, ...(useCase?.needs ?? [])]);
  const size = input.size !== "any"
    ? input.size
    : mapped.size ?? seeded.size ?? inferSize(idea);
  const budgetUsd = input.budget_usd ?? mapped.budgetUsd ?? inferBudget(idea);
  return {
    idea,
    needs,
    hardNeeds: needs.filter((need) => HARD_NEEDS.has(need)),
    size,
    budgetUsd,
    useCase,
    useCaseFrom: chosen ? "input" : useCase ? "idea" : null,
  };
}

/**
 * An idea that names no hardware need but plainly describes a use case ("a
 * desk light that glows when my Claude needs me") is planned as that use case
 * instead of falling back to general-purpose boards. Ideas with a recognised
 * need keep their own plan; the use case is then only suggested.
 */
function ideaUseCase(input: PlanGadgetInput, idea: string, needs: Need[]): UseCaseEntry | undefined {
  if (input.use_case === SOMETHING_ELSE || input.needs !== undefined || needs.length > 0) return undefined;
  if (impliesMovement(idea) || scopeLimits(idea).length > 0 || detectReuse(idea)) return undefined;
  return useCaseFor(inferUseCase(idea) ?? undefined);
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as Partial<T>;
}

export const SOMETHING_ELSE_HINT =
  "The human chose something else: ask them to describe what they want their AI to do in their own words, then call plan_gadget again with that as `idea`.";

function useCaseHint(
  useCase: UseCaseSummary,
  featuredPicked: boolean,
  reusesDevice: boolean,
  soldOut: DeviceEntry | undefined,
): string {
  const board = useCase.featured.name ?? useCase.featured.device_id;
  if (useCase.matched_from === "idea") {
    return `This idea sounds like the "${useCase.label}" use case: offer ${useCase.page_url} (Japanese: ${useCase.page_url_ja}), which features the ${board}. If the human agrees, call plan_gadget again with use_case: "${useCase.slug}".`;
  }
  const lead = `Lead with the use-case page ${useCase.page_url} (Japanese: ${useCase.page_url_ja}): it explains what the human gets, the featured ${board}, its build steps and community builds credited to their makers.`;
  if (reusesDevice) {
    return `${lead} This use case reflashes the human's own ${board} instead of buying a board: confirm the exact model, then follow the firmware path in see_also.tools. The picks are new boards to offer only if they'd rather not reflash.`;
  }
  const useCaseEntry = useCaseFor(useCase.slug);
  if (useCaseEntry?.own_firmware) {
    return `${lead} ${useCaseEntry.planner_note} ${soldOut ? `The ${board} may be hard to buy: ${boardStockNote(soldOut)} ` : ""}The picks are Muse boards that don't do this; say so before showing them.`;
  }
  if (soldOut) return `${lead} Tell the human the ${board} may be hard to buy: ${boardStockNote(soldOut)} Offer the first available pick unless they already own one.`;
  if (featuredPicked) return lead;
  const note = useCaseEntry?.planner_note;
  return lead + (note
    ? ` The ${board} isn't among the picks. ${note} Say so before offering the picks.`
    : ` The ${board} isn't among the picks because another answer ruled it out; say so before offering the picks.`);
}

/** Map intake answers to needs, size and budget exactly as the options declare. */
export function mapAnswers(answers: IntakeAnswers | undefined): {
  needs: Need[];
  size: Size | undefined;
  budgetUsd: number | undefined;
} {
  const needs: Need[] = [];
  let size: Size | undefined;
  let budgetUsd: number | undefined;
  if (!answers) return { needs, size, budgetUsd };
  for (const question of INTAKE_QUESTIONS) {
    const value = question.id === "use_case" ? undefined : answers[question.id];
    if (value === undefined) continue;
    const option = question.options.find((candidate) => candidate.value === value);
    if (!option) continue;
    needs.push(...(option.needs ?? []));
    if (option.size) size = option.size;
    if (option.budget_usd !== undefined) budgetUsd = option.budget_usd;
  }
  return { needs, size, budgetUsd };
}

/**
 * Intake is complete once every question is answered, either in `answers` or
 * by an explicit `size`, `needs` or `budget_usd`. What the idea text implies
 * does not count: the human should still be asked.
 */
export function intakeStatus(
  input: Pick<PlanGadgetInput, "answers" | "size" | "needs" | "budget_usd"> & {
    idea?: string;
    use_case?: PlanGadgetInput["use_case"];
  },
): {
  complete: boolean;
  missing: IntakeStepId[];
} {
  const useCase = useCaseFor(input.use_case);
  const answers = { ...(useCase?.answers ?? {}), ...stripUndefined(input.answers ?? {}) };
  const explicitNeeds = input.needs;
  const answered: Record<IntakeQuestionId, boolean> = {
    size: answers.size !== undefined || (input.size !== undefined && input.size !== "any"),
    interaction: answers.interaction !== undefined ||
      (explicitNeeds ?? []).some((need) => ["voice", "touch", "screen", "home-tunnel"].includes(need)),
    sensing: answers.sensing !== undefined || explicitNeeds !== undefined,
    budget: answers.budget !== undefined || input.budget_usd !== undefined,
  };
  const hardwareMissing = INTAKE_QUESTION_IDS.filter((id) => !answered[id]);
  // What the AI should do: answered by a use case (or "something else"), the
  // idea in the human's words, or a full set of hardware answers.
  const goalAnswered = input.use_case !== undefined ||
    (input.idea ?? "").trim().length > 0 ||
    hardwareMissing.length === 0;
  const missing: IntakeStepId[] = [...(goalAnswered ? [] : ["use_case" as const]), ...hardwareMissing];
  return { complete: missing.length === 0, missing };
}

function cloneQuestion(question: PlanGadgetQuestion): PlanGadgetQuestion {
  return {
    ...question,
    options: question.options.map((option) => ({
      ...option,
      ...(option.needs ? { needs: [...option.needs] } : {}),
      ...(option.answers ? { answers: { ...option.answers } } : {}),
    })),
  };
}

export function impliesMovement(idea: string): boolean {
  const text = idea.replace(NOT_MOVEMENT, " ");
  if (MOVEMENT_KEYWORDS.some((keyword) => wordBoundaryMatch(text, keyword))) return true;
  if (ROBOT_ERRAND.test(text)) return true;
  return new RegExp(MOVEMENT_JA.source).test(idea) || (idea.includes("ロボット") && MOVEMENT_ROBOT_JA.test(idea));
}

/** The words that put the idea out of scope, used as a short find_build_guides query. */
function scopeKeywords(idea: string, limits: ScopeLimit[]): string[] {
  const text = idea.replace(NOT_MOVEMENT, " ").replace(NOT_SCOPE_JA, " ");
  const words = [
    ...MOVEMENT_KEYWORDS,
    ...limits.flatMap((limit) => [...limit.keywords, ...limit.keywords_ja]),
  ].filter((keyword) => wordBoundaryMatch(text, keyword));
  words.push(...(text.match(MOVEMENT_JA) ?? []));
  // Drop words contained in a longer matched phrase ("garage" in "garage door").
  return [...new Set(words)].filter((word) =>
    !words.some((other) => other !== word && other.includes(word))
  );
}

// Japanese words that contain a scope word without meaning it: 家庭 (home) has
// 庭 (garden), 眼鏡 (glasses) has 鏡 (mirror).
const NOT_SCOPE_JA = /家庭|眼鏡/g;

function scopeLimits(idea: string): ScopeLimit[] {
  const text = idea.replace(NOT_SCOPE_JA, " ");
  const matched = SCOPE_LIMITS.filter((limit) =>
    [...limit.keywords, ...limit.keywords_ja].some((keyword) => wordBoundaryMatch(text, keyword)) ||
    (limit.pattern?.test(text) === true && limit.unless?.test(text) !== true)
  );
  // Two rules can share an id (relays, then appliances): the first one's warning is enough.
  return matched.filter((limit, index) => matched.findIndex((other) => other.id === limit.id) === index);
}

/**
 * The device noun the idea wants to reuse ("kindle", "echo dot"), used as the
 * firmware and reverse-engineering query; null when it isn't a reuse idea.
 */
function detectReuse(idea: string): string | null {
  const known = REUSE_DEVICES.find(([pattern]) => pattern.test(idea));
  if (known) {
    const [pattern, device] = known;
    const nearOld = new RegExp(OLD_DEVICE_PREFIX + pattern.source, "i").test(idea);
    const turnedInto = new RegExp(`${TURN_INTO_PREFIX}${pattern.source}[\\s\\S]*\\binto\\b`, "i").test(idea);
    return REUSE_VERBS.test(idea) || nearOld || turnedInto ? device : null;
  }
  const knownJa = REUSE_DEVICES_JA.find(([pattern]) => pattern.test(idea));
  if (knownJa) return REUSE_JA.test(idea) ? knownJa[1] : null;
  if (!REUSE_VERBS.test(idea)) return null;
  const object = idea.match(REUSE_OBJECT)?.[1]?.toLowerCase();
  return object && !NOT_DEVICE_OBJECTS.has(object) ? object : null;
}

/** A single named model is a preference, not evidence of ownership. */
function namedPi(idea: string): string | undefined {
  const pi = raspberryPiModel(idea);
  if (pi?.status !== "supported" || /(?:\b(?:not|without|except|avoid)\b|以外|使わない|除く|不要)/i.test(idea)) return undefined;
  return pi.deviceId;
}

export function inferNeeds(idea: string): Need[] {
  const found = new Set<Need>();
  for (const need of NEED_ORDER) {
    const keywords = [...NEED_KEYWORDS[need], ...(NEED_KEYWORDS_JA[need] ?? [])];
    if (keywords.some((keyword) => wordBoundaryMatch(idea, keyword))) {
      found.add(need);
    }
  }
  if (namedPi(idea)) found.add("linux");
  return [...found];
}

function inferSize(idea: string): Size {
  for (const size of SIZE_ORDER) {
    const keywords = [...SIZE_KEYWORDS[size], ...SIZE_KEYWORDS_JA[size]];
    if (keywords.some((keyword) => wordBoundaryMatch(idea, keyword))) return size;
  }
  return "any";
}

// Budgets in other currencies are never read as dollars or converted.
const FOREIGN_BUDGET =
  /[¥￥€£]\s*\d|\d[\d,.]*\s*[万千]?\s*(?:円(?!形|型)|ユーロ|ポンド)|\d[\d,.]*\s*(?:euros?|eur|gbp|yen|jpy)\b/i;

export const FOREIGN_BUDGET_NOTE =
  "The budget isn't in US dollars, so it wasn't used. Give a US dollar amount to filter by price.";

export function inferBudget(idea: string): number | undefined {
  if (FOREIGN_BUDGET.test(idea)) return undefined;
  const patterns = [
    // Japanese: 予算50ドル, 50ドル以下, $50以内. Yen isn't converted.
    /予算\s*[:：は]?\s*\$?\s*(\d+(?:\.\d+)?)\s*(?:ドル|USD|usd|\$)/,
    /\$?\s*(\d+(?:\.\d+)?)\s*(?:ドル|USD|usd)?\s*(?:以下|以内|まで|未満)/,
    /\b(?:under|below|less\s+than|up\s+to|max(?:imum)?|at\s+most|within|around|about|budget(?:\s+of|\s+is|\s*[:=])?)\s*\$?\s*(\d+(?:\.\d+)?)\s*(?:usd|dollars?|bucks)?\b/i,
    /\$\s*(\d+(?:\.\d+)?)\s*(?:or\s+less|max(?:imum)?|budget|limit|cap)\b/i,
    /(?:^|\s)(?:for|<=|<)\s*\$\s*(\d+(?:\.\d+)?)\b/i,
  ];
  for (const pattern of patterns) {
    const match = idea.match(pattern);
    if (!match?.[1]) continue;
    const value = Number(match[1]);
    if (Number.isFinite(value) && value > 0 && value <= 100000) {
      return value;
    }
  }
  return undefined;
}

function inferPreferences(idea: string, size: Size): InferredPreference[] {
  const preferences: InferredPreference[] = [];
  const text = scrubNegations(idea);
  if (CHEAP_KEYWORDS.some((keyword) => wordBoundaryMatch(text, keyword))) {
    preferences.push("cheap");
  }
  if (size !== "any") preferences.push(size);
  return preferences;
}

function orderNeeds(needs: Need[]): Need[] {
  const given = new Set(needs);
  return NEED_ORDER.filter((need) => given.has(need));
}

function wordBoundaryMatch(text: string, keyword: string): boolean {
  return keywordMatch(text, keyword);
}

function scoreBoard(args: {
  device: DeviceEntry;
  platform: Platform;
  board: PlatformBoard;
  tierLabel: string;
  needs: Need[];
  budgetUsd?: number;
  owned: boolean;
  featured: boolean;
  /** Featured board of a use case the idea only resembles. */
  suggested: boolean;
  cheapPreference: boolean;
  size: Size;
}): ScoredBoard {
  let score = 0;
  const satisfied: Need[] = [];
  const gaps: string[] = [];

  for (const need of args.needs) {
    const result = satisfiesNeed(need, args.board, args.platform);
    if (result.satisfied) {
      score += 3;
      satisfied.push(need);
    } else {
      score += HARD_NEEDS.has(need) ? -4 : -1;
      gaps.push(result.gap);
    }
  }

  if (args.board.tier === "full-ui" || args.board.tier === "voice-ui") score += 1;
  if (args.board.support === "official") score += 1;
  if (args.board.eol) {
    score -= 2;
    gaps.push("End of life at the vendor");
  }
  if (args.owned) score += 5;
  // Owning one settles it; otherwise a board nobody can buy shouldn't lead.
  const available = args.owned || !args.device.stock;
  if (!available && args.device.stock?.status === "out_of_stock") {
    score -= 2;
    gaps.push(`out of stock when checked ${args.device.stock.checked}`);
  }

  if (args.cheapPreference) {
    const minPrice = args.device.est_used_price_usd_min;
    score -= minPrice === undefined ? 3 : Math.floor(minPrice / 20);
  }

  const estTotalUsd = totalFor(args.device, args.board);
  const withinBudget = args.budgetUsd === undefined
    ? null
    : estTotalUsd === null
      ? null
      : estTotalUsd <= args.budgetUsd;
  if (withinBudget === false) {
    score -= 3;
    const gap = args.budgetUsd === undefined || estTotalUsd === null
      ? null
      : Math.ceil(estTotalUsd - args.budgetUsd);
    gaps.push(gap === null ? "over budget" : `over budget by about ${formatUsd(gap)}`);
  }

  const sizeFit = args.size === "any" ? null : fitsSize(args.board, args.device, args.size);
  if (sizeFit !== null) {
    score += sizeFit ? 3 : -1;
  }

  const needsLinux = args.needs.includes("linux");
  if (args.platform.sdk_path === "linux") {
    if (!needsLinux && !args.owned) score -= 3;
    if (args.board.features.ble_builtin === false) score -= 1;
    if (args.board.features.ble_builtin === true) score += 1;
  }

  return {
    device: args.device,
    platform: args.platform,
    board: args.board,
    tierLabel: args.tierLabel,
    score,
    satisfied,
    hardMet: satisfied.filter((need) => HARD_NEEDS.has(need)).length,
    gaps,
    estTotalUsd,
    withinBudget,
    sizeFit,
    owned: args.owned,
    available,
    featured: args.featured || (args.suggested && args.needs.length > 0 && satisfied.length === args.needs.length),
  };
}

function satisfiesNeed(
  need: Need,
  board: PlatformBoard,
  platform: Platform,
): { satisfied: true } | { satisfied: false; gap: string } {
  switch (need) {
    case "voice": {
      const pushToTalk = board.features.push_to_talk;
      const audio = board.features.audio;
      if (pushToTalk === "voice" && audio === "speaker-mic") return { satisfied: true };
      if (pushToTalk === "text") {
        return { satisfied: false, gap: "voice: voice notes only, no PSRAM for its own voice session or spoken replies" };
      }
      if (audio === "buzzer-mic") {
        return { satisfied: false, gap: "voice: buzzer only, so no spoken replies" };
      }
      return { satisfied: false, gap: "voice: no push-to-talk mic and speaker" };
    }
    case "screen":
      return board.tier === "full-ui" || board.tier === "voice-ui" || ["status-screen", "e-paper", "ui"].includes(board.kind)
        ? { satisfied: true }
        : { satisfied: false, gap: "screen: no display UI" };
    case "images":
      return typeof board.features.images === "string" && board.features.images !== "none"
        ? { satisfied: true }
        : { satisfied: false, gap: "images: no image display" };
    case "touch":
      return board.features.touch === true
        ? { satisfied: true }
        : { satisfied: false, gap: "touch: no touch input" };
    case "camera":
      return board.features.camera === true
        ? { satisfied: true }
        : { satisfied: false, gap: "camera: no camera" };
    case "air-sensors":
      return board.features.air_sensors === true
        ? { satisfied: true }
        : { satisfied: false, gap: "air sensors: no air-quality sensors" };
    case "e-ink":
      return board.kind === "e-paper"
        ? { satisfied: true }
        : { satisfied: false, gap: "e-ink: not an e-paper board" };
    case "battery":
      return board.features.battery === "yes" || board.features.battery === "optional"
        ? { satisfied: true }
        : { satisfied: false, gap: "battery: no portable power option" };
    case "round":
      return board.features.round_display === true
        ? { satisfied: true }
        : { satisfied: false, gap: "round: not a round display" };
    case "home-tunnel":
      return board.features.home_tunnel === true
        ? { satisfied: true }
        : { satisfied: false, gap: "home network: no Muse home-network tunnel" };
    case "big-screen":
      return featureNumber(board, "display_in") >= 3.5
        ? { satisfied: true }
        : { satisfied: false, gap: "big screen: display under 3.5 inches" };
    case "compute":
      return ["standard", "desktop"].includes(featureString(board, "compute") ?? "")
        ? { satisfied: true }
        : { satisfied: false, gap: "compute: too light for server workloads" };
    case "linux":
      return platform.sdk_path === "linux"
        ? { satisfied: true }
        : { satisfied: false, gap: "linux: not a Linux gadget" };
  }
}

function featureNumber(board: PlatformBoard, key: string): number {
  const value = board.features[key];
  return typeof value === "number" ? value : Number.NEGATIVE_INFINITY;
}

function featureString(board: PlatformBoard, key: string): string | null {
  const value = board.features[key];
  return typeof value === "string" ? value : null;
}

/**
 * Ranking: boards that meet the hard needs (or as many as any board can)
 * first; then owned boards; then boards within budget; then boards that
 * weren't sold out or end of life when last checked; then official
 * support; then more of the other needs; then size fit and the cheaper
 * all-in total (price first when every option is over budget); then score.
 */
function candidateSort(budgetUsd?: number, preferredDevice?: string) {
  return (a: ScoredBoard, b: ScoredBoard): number => {
    if (b.hardMet !== a.hardMet) return b.hardMet - a.hardMet;
    if (a.owned !== b.owned) return a.owned ? -1 : 1;
    if (budgetUsd !== undefined) {
      const aWithin = a.withinBudget === true;
      const bWithin = b.withinBudget === true;
      if (aWithin !== bWithin) return aWithin ? -1 : 1;
    }
    if (a.available !== b.available) return a.available ? -1 : 1;
    // The chosen use case's featured board leads among boards that do as much.
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    if (a.board.support !== b.board.support) return a.board.support === "official" ? -1 : 1;
    if (b.satisfied.length !== a.satisfied.length) return b.satisfied.length - a.satisfied.length;
    if (preferredDevice && a.device.id !== b.device.id) {
      if (a.device.id === preferredDevice) return -1;
      if (b.device.id === preferredDevice) return 1;
    }
    const priceA = priceFor(a);
    const priceB = priceFor(b);
    const fitA = sizeFitRank(a.sizeFit);
    const fitB = sizeFitRank(b.sizeFit);
    // Both over budget: the cheaper board wins, then size fit.
    // Otherwise (both within budget, or no budget): the board that fits where
    // it will live wins, then the cheaper one.
    const bothOver = budgetUsd !== undefined && a.withinBudget !== true && b.withinBudget !== true;
    if (bothOver) {
      if (priceA !== priceB) return priceA - priceB;
      if (fitA !== fitB) return fitA - fitB;
    } else {
      if (fitA !== fitB) return fitA - fitB;
      if (priceA !== priceB) return priceA - priceB;
    }
    if (b.score !== a.score) return b.score - a.score;
    return a.device.id.localeCompare(b.device.id);
  };
}

function sizeFitRank(fit: boolean | null): number {
  if (fit === true) return 0;
  if (fit === null) return 1;
  return 2;
}

function ensureNeedCoverage(
  candidates: ScoredBoard[],
  limit: number,
  needs: Need[],
  sort: (a: ScoredBoard, b: ScoredBoard) => number,
): ScoredBoard[] {
  const picks = candidates.slice(0, limit);
  for (const need of needs) {
    if (picks.some((pick) => pick.satisfied.includes(need))) continue;
    const replacement = candidates.find((candidate) => candidate.satisfied.includes(need));
    if (!replacement || picks.includes(replacement)) continue;

    const replaceIndex = replacementIndexFor(picks, needs);
    if (replaceIndex >= 0) picks[replaceIndex] = replacement;
  }
  return picks.sort(sort);
}

/**
 * The chosen use case's page shows its featured board, so keep a sold-out one
 * in the list, last, rather than dropping it without a word.
 */
function keepFeatured(picks: ScoredBoard[], workable: ScoredBoard[]): ScoredBoard[] {
  const featured = workable.find((candidate) => candidate.featured && !candidate.available);
  if (!featured || featured.withinBudget === false || picks.length < 2 || picks.includes(featured)) return picks;
  return [...picks.slice(0, -1), featured];
}

function replacementIndexFor(picks: ScoredBoard[], needs: Need[]): number {
  const coverage = new Map<Need, number>();
  for (const need of needs) {
    coverage.set(need, picks.filter((pick) => pick.satisfied.includes(need)).length);
  }

  let chosen = -1;
  for (let index = picks.length - 1; index >= 0; index -= 1) {
    const pick = picks[index];
    if (!pick) continue;
    const contributesUnique = pick.satisfied.some((need) => coverage.get(need) === 1);
    if (!contributesUnique) {
      chosen = index;
      break;
    }
  }
  return chosen === -1 ? picks.length - 1 : chosen;
}

function computeFit(args: {
  needs: Need[];
  first: ScoredBoard | undefined;
  budgetUsd: number | undefined;
  anyWorkableWithinBudget: boolean;
  outOfScope: boolean;
}): PlanFit {
  if (!args.first) return "none";
  if (args.budgetUsd !== undefined && !args.anyWorkableWithinBudget) return "none";
  const meetsAllNeeds = args.needs.every((need) => args.first!.satisfied.includes(need));
  const meetsBudget = args.budgetUsd === undefined || args.first.withinBudget === true;
  // Nothing on the list can move, scan, pump or switch mains, so such an idea is at best partial.
  // A pocket camera does not fit the request if it has to sit on a desk.
  // With no placement preference, sizeFit is null.
  if (meetsAllNeeds && meetsBudget && args.first.sizeFit !== false && !args.outOfScope) return "all";
  return "partial";
}

function buildNotes(args: {
  needs: Need[];
  candidates: ScoredBoard[];
  workable: ScoredBoard[];
  budgetUsd?: number;
  anyWorkableWithinBudget: boolean;
  platformFilter?: PlanGadgetInput["platform"];
}): string[] {
  const notes: string[] = [];
  if (args.budgetUsd !== undefined && !args.anyWorkableWithinBudget) {
    // Name the cheapest workable board that covers the most stated needs.
    const bestCoverage = Math.max(0, ...args.workable.map((candidate) => candidate.satisfied.length));
    const covering = args.workable.filter((candidate) => candidate.satisfied.length === bestCoverage);
    const buyable = covering.filter((candidate) => candidate.available);
    const cheapest = [...(buyable.length > 0 ? buyable : covering)]
      .sort((a, b) => priceFor(a) - priceFor(b) || a.device.id.localeCompare(b.device.id))[0];
    if (cheapest) {
      const listLabel = args.platformFilter === "esphome-voice"
        ? "Home Assistant Voice & ESPHome"
        : "Muse";
      const what = args.needs.length === 0
        ? `runs ${listLabel}`
        : args.needs.every((need) => cheapest.satisfied.includes(need))
          ? "does what you asked"
          : "comes closest to what you asked";
      notes.push(
        `Nothing on the ${listLabel} list fits a ${formatUsd(args.budgetUsd)} budget. The cheapest board that ${what} is ${cheapest.device.name} at ${totalLabel(cheapest) ?? "an unknown price"} all-in.`,
      );
    }
  }

  if (
    args.needs.length > 1 &&
    args.candidates.length > 0 &&
    !args.candidates.some((candidate) => args.needs.every((need) => candidate.satisfied.includes(need)))
  ) {
    const clauses = args.needs
      .map((need) => {
        const best = args.candidates.find((candidate) => candidate.satisfied.includes(need));
        return best ? `${best.device.name} covers ${needLabel(need)}` : null;
      })
      .filter(Boolean);
    if (clauses.length > 0) {
      notes.push(`No single board has ${args.needs.map(needLabel).join(" and ")}. ${clauses.join("; ")}.`);
    }
  }

  return notes;
}

const CAN_PHRASE: Partial<Record<Need, string>> = {
  voice: "can talk",
  camera: "has a camera",
  "air-sensors": "has air sensors",
  "e-ink": "has an e-paper screen",
  linux: "runs Linux commands",
};
const CANT_PHRASE: Partial<Record<Need, string>> = {
  voice: "can't talk",
  camera: "has no camera",
  "air-sensors": "has no air sensors",
  "e-ink": "has no e-paper screen",
  linux: "doesn't run Linux commands",
};
const SIZE_PLACE: Record<FitSize, string> = {
  pocket: "a pocket",
  desk: "a desk",
  wall: "a wall",
  hidden: "out of sight",
};

/**
 * Warnings when a hard need can't be met: by the top pick at all, or by any
 * board that fits the requested size.
 */
function hardNeedWarnings(args: {
  hardNeeds: Need[];
  candidates: ScoredBoard[];
  top: ScoredBoard | undefined;
  size: Size;
}): string[] {
  const warnings: string[] = [];
  const { hardNeeds, candidates, top } = args;
  if (!top || hardNeeds.length === 0) return warnings;

  const missing = hardNeeds.filter((need) => !top.satisfied.includes(need));
  if (missing.length > 0) {
    const helper = candidates.find((candidate) =>
      missing.every((need) => candidate.satisfied.includes(need))
    ) ?? candidates.find((candidate) => missing.some((need) => candidate.satisfied.includes(need)));
    const fix = helper
      ? `pair it with ${helper.device.name} for ${needWords(missing)}, or drop ${needWords(missing)}.`
      : `drop ${needWords(missing)}, or try another platform.`;
    warnings.push(
      `${top.device.name} ${phraseList(missing, CANT_PHRASE)}. No single board here ${phraseList(hardNeeds, CAN_PHRASE)}; ${fix}`,
    );
    return warnings;
  }

  if (args.size !== "any") {
    const size = args.size;
    const fitsAndWorks = candidates.some((candidate) =>
      candidate.sizeFit === true && candidate.hardMet === hardNeeds.length
    );
    if (!fitsAndWorks) {
      const local = candidates
        .filter((candidate) => candidate.sizeFit === true)
        .sort((a, b) => b.hardMet - a.hardMet || b.satisfied.length - a.satisfied.length || priceFor(a) - priceFor(b))[0];
      const localMissing = local ? hardNeeds.filter((need) => !local.satisfied.includes(need)) : [];
      const detail = local
        ? ` ${local.device.name} fits ${SIZE_PLACE[size]} but ${phraseList(localMissing, CANT_PHRASE)}; pair it with ${top.device.name}, or drop ${needWords(localMissing)}.`
        : ` The picks below ${phraseList(hardNeeds, CAN_PHRASE)} but aren't made for ${SIZE_PLACE[size]}.`;
      warnings.push(`No ${size} board ${phraseList(hardNeeds, CAN_PHRASE)}.${detail}`);
    }
  }
  return warnings;
}

function phraseList(needs: Need[], phrases: Partial<Record<Need, string>>): string {
  return sentenceList(needs.map((need) => phrases[need] ?? needLabel(need)));
}

function needWords(needs: Need[]): string {
  return sentenceList(needs.map(needLabel));
}

function buildWhy(candidate: ScoredBoard, needs: Need[], size: Size): string {
  const fragments = candidate.satisfied.map((need) => satisfiedPhrase(need, candidate.board));
  const list = candidate.platform.id === "esphome-voice" ? "Home Assistant Voice & ESPHome" : "Muse";
  // Never claim a match that isn't there.
  const prefix = fragments.length > 0
    ? sentenceList(fragments)
    : needs.length === 0 && size !== "any" && candidate.sizeFit === true
      ? `Fits ${SIZE_PLACE[size]}; the request named no screen, voice, camera or sensor need`
      : needs.length === 0
      ? `General-purpose ${list} board; the request named no screen, voice, camera or sensor need, so this isn't a matched pick`
      : `Doesn't meet the stated needs (see gaps); listed as the closest ${list} option`;
  return `${capitalize(prefix)}. ${candidate.board.note}`;
}

function satisfiedPhrase(need: Need, board: PlatformBoard): string {
  switch (need) {
    case "voice":
      return "push-to-talk with a mic and speaker (replies show as text; add a text-to-speech service for spoken replies)";
    case "screen":
      return board.tier === "full-ui" ? "full UI display" : "status display";
    case "images":
      return "images from Muse";
    case "touch":
      return "touch input";
    case "camera":
      return "camera capture";
    case "air-sensors":
      return "air-sensor readings";
    case "e-ink":
      return "e-paper status display";
    case "battery":
      return "battery-capable hardware";
    case "round":
      return "round display";
    case "home-tunnel":
      return "home-network tunnel";
    case "big-screen":
      return "a large display";
    case "compute":
      return "enough compute for server workloads";
    case "linux":
      return "Linux shell and file commands";
  }
}

function needLabel(need: Need): string {
  switch (need) {
    case "air-sensors":
      return "air sensors";
    case "home-tunnel":
      return "a home-network tunnel";
    case "big-screen":
      return "a big screen";
    case "e-ink":
      return "e-ink";
    default:
      return need;
  }
}

function sentenceList(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

function capitalize(text: string): string {
  return text.length === 0 ? text : `${text[0]?.toUpperCase()}${text.slice(1)}`;
}

function priceLabel(device: DeviceEntry): string | null {
  const min = device.est_used_price_usd_min;
  const max = device.est_used_price_usd_max;
  if (min === undefined && max === undefined) return null;
  if (min !== undefined && max !== undefined && min !== max) return `${formatUsd(min)}-${formatUsd(max).slice(1)}`;
  return `~${formatUsd((min ?? max) as number)}`;
}

function totalLabel(candidate: ScoredBoard): string | null {
  return candidate.estTotalUsd === null ? priceLabel(candidate.device) : `~${formatUsd(candidate.estTotalUsd)}`;
}

function priceFor(candidate: ScoredBoard): number {
  return candidate.estTotalUsd ?? candidate.device.est_used_price_usd_min ?? Number.POSITIVE_INFINITY;
}

function totalFor(device: DeviceEntry, board: PlatformBoard): number | null {
  const boardPrice = device.est_used_price_usd_min;
  if (boardPrice === undefined) return null;
  return roundMoney(board.parts
    .filter((part) => part.required)
    .reduce((sum, part) => sum + (part.est_price_usd ?? 0) * part.qty, boardPrice));
}

function fitsSize(board: PlatformBoard, device: DeviceEntry, size: FitSize): boolean {
  if (board.fits) return board.fits.includes(size);
  if (size !== "pocket") return false;
  const longest = longestSide(device);
  return (
    (board.features.battery === "yes" || board.features.battery === "optional") &&
    longest !== null &&
    longest <= 70
  );
}

function fabricationNote(device: DeviceEntry, printables: Printable[], board: PlatformBoard): string {
  const physical = device.physical;
  if (printables.length > 0 && physical) {
    return `Print the stand: STL/STEP links above. Dimensions are from a ${physical.size_confidence} source; print once and check the fit.`;
  }
  if (board.stand_note) return board.stand_note;
  if (!physical) return "Use the vendor case.";

  const needsMeasure =
    physical.size_mm.t === null ||
    ["approximate", "conflicting"].includes(physical.size_confidence);
  if (needsMeasure) {
    const note = (physical.size_note ?? "the board's dimensions aren't verified").replace(/[.\s]+$/, "");
    return `No printable stand yet; ${note}. Measure the device before making a stand.`;
  }

  const mount = physical.mounting ?? "it ships in a finished case";
  return `No printed part needed: it ships with its own stand or mount (${mount}).`;
}

function nextSteps(picks: PlanGadgetOutput["picks"]): string[] {
  const first = picks[0];
  const steps = first
    ? [`Start a build at ${first.build_page_url} to save the parts list, checklist and agent brief to My builds.`]
    : ["Pick a supported board, then start a build to save the parts list, checklist and agent brief to My builds."];

  if (first?.platform_id === "esphome-voice") {
    for (const warning of first.warnings) steps.push(`Before flashing: ${warning}`);
    steps.push(
      `Flash or update firmware with \`${first.build_command}\` (Home Assistant Voice PE ships pre-flashed).`,
      "Join 2.4 GHz Wi-Fi and adopt the device in Home Assistant (Settings > Devices & Services > ESPHome), then pick an Assist voice pipeline.",
      "Open-source local-first firmware: runs on your own LAN with no device cap per account.",
    );
    return steps;
  }

  steps.push("Get a Muse SDK token from gadgets.muse.ai (keep it private).");
  for (const warning of first?.warnings ?? []) steps.push(`Before flashing: ${warning}`);
  if (first?.platform_id === "muse-linux") {
    steps.push(
      "Download and review install.sh on the Linux machine. Run `bash install.sh --run-as USER`, replacing USER with the name of an existing dedicated unprivileged account. Enter the token only at the masked local prompt.",
      "Pair from the Muse app within 10 minutes.",
    );
  } else if (first) {
    steps.push(
      `Build: \`${first.build_command}\`, set the token, build again, then flash with \`${flashCommandForBuild(first.build_command)}\`.`,
      "Pair it in the Muse app (Settings > Devices > Developer mode > Add Device).",
    );
  }

  if (first && first.fabrication.printables.length > 0) {
    steps.push("Print the desk stand (STL/STEP linked above) and check the fit.");
  }

  steps.push("Keep it personal and non-commercial: at most 50 devices per token, no selling.");
  return steps;
}

function unknownOwnedDeviceWarnings(
  ids: string[],
  catalogById: Map<string, DeviceEntry>,
): string[] {
  return ids
    .filter((id) => !catalogById.has(id))
    .map((id) => `Unknown device id "${id}" (not in the catalog); ignored.`);
}

function nonMuseAssistantWarnings(idea: string): string[] {
  const warnings: string[] = [];
  for (const [pattern, name] of NON_MUSE_ASSISTANTS) {
    if (pattern.test(idea)) {
      warnings.push(
        `These boards run Meta's Muse agent. They won't work as an ${name} speaker.`,
      );
    }
  }
  return warnings;
}

function longestSide(device: DeviceEntry): number | null {
  const size = device.physical?.size_mm;
  if (!size) return null;
  return Math.max(size.w, size.h, size.t ?? 0);
}

function boardSetupSteps(platform: Platform, board: PlatformBoard): string[] {
  const museBoard = board.build.match(/^tools\/muse\/board\.sh\s+build\s+(\S+)$/)?.[1];
  return platform.setup_steps.map((step) =>
    step
      .replace("<chip>", board.chip ?? "esp32s3")
      .replace("tools/muse/board.sh flash <board> PORT", flashCommandForBuild(board.build))
      .replace("<board>", museBoard ?? "<board>"),
  );
}

function seeAlso(args: {
  idea: string;
  needs: Need[];
  reuse: string | null;
  outOfScope: ScopeLimitId[];
  scopeWords: string[];
  aiBoards: DeviceEntry[];
  owned: Set<string>;
  ctx: CoreContext;
}): PlanSeeAlso {
  const { idea, needs, reuse, outOfScope, scopeWords, aiBoards, owned, ctx } = args;
  const buildGuides = matchBuildGuides(idea, ctx.buildGuides ?? [], { needs, limit: 3, siteUrl: ctx.siteUrl });
  const tools: PlanToolPointer[] = [];

  if (reuse !== null) {
    const playbookArgs = { query: reuse, limit: 3 };
    const playbooks = findFirmwarePlaybooks({ ...playbookArgs, risk_tolerance: "moderate" }, ctx);
    tools.push({
      tool: "find_firmware_playbooks",
      arguments: playbookArgs,
      why: "Curated owner-authorized firmware and local-control paths for hardware you already own; check_firmware_compatibility must match exact identifiers before anything is flashed.",
      matching_ids: playbooks.matches.map((match) => match.playbook_id),
    });
    const exampleArgs = { query: reuse, limit: 3 };
    const examples = findReverseEngineeringExamples(exampleArgs, ctx);
    tools.push({
      tool: "find_reverse_engineering_examples",
      arguments: exampleArgs,
      why: "Source-linked projects that repurposed or reverse-engineered similar devices, with evidence labels.",
      matching_ids: examples.matches.map((match) => match.id),
    });
  } else if (outOfScope.includes("mains-switching")) {
    // Relay playbooks touch mains wiring, so they only list at high risk tolerance.
    const playbookArgs = { query: "relay", risk_tolerance: "high" as const, limit: 3 };
    const playbooks = findFirmwarePlaybooks(playbookArgs, ctx);
    tools.push({
      tool: "find_firmware_playbooks",
      arguments: playbookArgs,
      why: "A certified smart relay with local firmware is the usual way to switch a door opener or mains load. These playbooks are high risk because of mains wiring: read their risks, and leave the wiring to an electrician.",
      matching_ids: playbooks.matches.map((match) => match.playbook_id),
    });
  }

  if (scopeWords.length > 0 && (ctx.buildGuides ?? []).length > 0) {
    const query = scopeWords.join(" ").slice(0, 200);
    const found = findBuildGuides({ query, limit: 5 }, ctx);
    tools.push({
      tool: "find_build_guides",
      arguments: { query },
      why: "Build guides beyond these boards: Hackshop's digital-prototype guides and community builds.",
      matching_ids: found.matches.map((match) => match.id),
    });
  }

  // A pointer that returns nothing isn't worth making.
  return {
    build_guides: buildGuides,
    tools: tools.filter((tool) => tool.matching_ids.length > 0),
    devices: aiBoards.slice(0, 5).map((device) => ({
      device_id: device.id,
      name: device.name,
      price_label: priceLabel(device),
      owned: owned.has(device.id),
      url: `${ctx.siteUrl.replace(/\/+$/, "")}/devices/${device.id}`,
      note: "Runs AI models on the board or computer itself. Device page only; Hackshop has no build plan for it.",
    })),
  };
}
