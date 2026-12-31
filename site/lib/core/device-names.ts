import type { DeviceEntry } from "./types.js";

type RaspberryPiModel =
  | { status: "supported"; deviceId: string }
  | { status: "unlisted"; model: string }
  | { status: "ambiguous" };

/** A model number is part of the product identity. Fuzzy search must never
 * turn a Pi 2 into a Zero 2 W or a 3B+ into a 4B. Leave generic Pi and HAT
 * searches to the usual catalog search. */
export function raspberryPiModel(text: string): RaspberryPiModel | undefined {
  const normal = text.normalize("NFKC").toLowerCase()
    .replace(/ラズベリーパイ|ラズパイ/g, " raspberry pi ")
    .replace(/ゼロ/g, "zero").replace(/モデル/g, "model").replace(/プラス/g, "+")
    .replace(/[\s‐‑–—-]+/g, " ").trim()
    .replace(/(3 ?(?:model ?)?b) ?(?:plus|\+)(?![a-z0-9])/g, "$1+")
    .replace(/^zero ?(?:2 ?)?wh?(?![a-z0-9])|^zero(?: ?2)?$/, "pi $&");
  const pattern = /\b(?:raspberry ?pi|r?pi) ?(zero(?: ?(?:2(?: ?wh?)?|wh?|(?:v|rev)? ?1(?:\.\d+)?))?|pico(?: ?2)?(?: ?w)?|\d{1,4}(?:[ab]| b| ?model ?[ab])?\+?)(?![a-z0-9]|\.\d| ?(?:inch(?:es)?\b|インチ|["″]))/g;
  const matches = [...normal.matchAll(pattern)];
  const first = matches[0];
  if (!first) return undefined;
  const models = matches.map(match => match[1]!.replace(/ |model/g, ""));
  const model = models[0]!;
  // A second model may omit the family name, e.g. "Pi 5 vs 4".
  const suffix = normal.slice(first.index + first[0].length).trimStart();
  if (new Set(models).size > 1 || /^(?:(?:vs\.?|versus|or|and) |[と、/] ?|または ?)(?:zero2?w?h?|[1-5][abw]?)(?![a-z0-9])/.test(suffix)) {
    return { status: "ambiguous" };
  }
  if (model === "5") return { status: "supported", deviceId: "raspberry-pi-5" };
  if (model === "4" || model === "4b") return { status: "supported", deviceId: "raspberry-pi-4b" };
  if (model === "zero2w") return { status: "supported", deviceId: "raspberry-pi-zero-2w" };
  // Ask for the same W suffix and word order as the compatibility checker.
  if (model === "zero2" || (model === "zerow" && suffix === "2")) return { status: "ambiguous" };
  if (model === "zero" && !/\boriginal\b|初代/.test(normal)) return { status: "ambiguous" };
  const label = model.toUpperCase().replace(/^ZERO/, "Zero ").replace(/^PICO/, "Pico ").trim();
  return { status: "unlisted", model: "Raspberry Pi " + label };
}

export type UnresolvedPi = Exclude<RaspberryPiModel, { status: "supported" }>;
export type PiNotice = UnresolvedPi & { warning: string; page_url?: string; page_url_ja?: string };

/** The Linux SDK documents these boards even though the catalog has no
 * individual plan for either. Do not extend that claim to nearby variants. */
export function piNotice(pi: UnresolvedPi, siteUrl: string): PiNotice {
  if (pi.status === "ambiguous") {
    return { ...pi, warning: "Confirm one exact Raspberry Pi model, including the revision and any W or + suffix." };
  }
  const warning = "Hackshop has no build plan for " + pi.model + ".";
  if (pi.model !== "Raspberry Pi Zero W" && pi.model !== "Raspberry Pi 3B+") {
    return { ...pi, warning: warning + " Check the model printed on the board before choosing a setup." };
  }
  const site = siteUrl.replace(/\/+$/, "");
  const path = "/resources/muse-on-a-raspberry-pi#setup";
  return {
    ...pi, warning: warning + " The Muse Linux SDK lists this model.",
    page_url: site + path, page_url_ja: site + "/ja" + path,
  };
}

export function piGuidance(notice: PiNotice): string {
  return notice.page_url
    ? notice.warning + " See the Linux setup guide in English (" + notice.page_url + ") or Japanese (" + notice.page_url_ja + ")."
    : notice.warning;
}

// How people actually refer to devices: nicknames the catalog names don't
// contain, "the Pi 4 I have in a drawer", and the local-AI boards that sit
// outside the planner's platforms.

/** Nicknames that no id, slug or catalog name contains. */
export const DEVICE_NICKNAMES: Record<string, readonly string[]> = {
  "sunton-esp32-2432s028r": ["cyd", "cheap yellow display", "esp32 cyd", "2432s028"],
  "home-assistant-voice-pe": ["ha voice pe", "ha voice", "voice pe", "hass voice"],
  "raspberry-pi-5": ["rpi 5", "rpi5", "pi 5", "pi5"],
  "raspberry-pi-4b": ["rpi 4", "rpi4", "pi 4", "pi4", "raspberry pi 4", "raspberry pi 4b"],
  "raspberry-pi-zero-2w": ["rpi zero 2", "pi zero 2", "pi zero 2 w", "pi zero 2w", "raspberry pi zero 2"],
  "waveshare-esp32-s3-touch-amoled-1-75c": ["muse orb", "waveshare 1.75c"],
  "ulanzi-tc001-awtrix-ng": ["awtrix clock", "ulanzi clock", "ulanzi tc001"],
};

/** Local-AI boards by the family word people use for them. */
const AI_BOARD_FAMILIES: Array<{ pattern: RegExp; ids: string[] }> = [
  { pattern: /\bjetson\s+(?:agx\s+)?thor\b/i, ids: ["nvidia-jetson-agx-thor-devkit"] },
  { pattern: /\bagx\s+orin\b/i, ids: ["nvidia-jetson-agx-orin-64gb-devkit"] },
  { pattern: /\borin\s+nano\b/i, ids: ["nvidia-jetson-orin-nano-super-devkit"] },
  { pattern: /\bjetson\s+nano\b/i, ids: ["nvidia-jetson-nano-4gb-devkit", "nvidia-jetson-orin-nano-super-devkit"] },
  { pattern: /\brecomputer\b|\borin\s+nx\b/i, ids: ["seeed-recomputer-super-j4012"] },
  { pattern: /\bhailo\b/i, ids: ["raspberry-pi-ai-hat-plus", "raspberry-pi-ai-hat-plus-2", "waveshare-hailo-8-m2"] },
  { pattern: /\b(?:raspberry\s+)?pi\s+ai\s+hat\b|\bai\s+hat\b/i, ids: ["raspberry-pi-ai-hat-plus", "raspberry-pi-ai-hat-plus-2"] },
  { pattern: /\bcoral\s*board\b|\bcoral\s+(?:usb|tpu|dev|accelerator|npu|edge)\b|\bgoogle\s+coral\b|\bedge\s*tpu\b/i, ids: ["synaptics-coralboard-sl"] },
];
/** Any other Jetson: the ones a newcomer would weigh up, cheapest supported first. */
const ANY_JETSON = {
  pattern: /\bjetsons?\b/i,
  ids: [
    "nvidia-jetson-orin-nano-super-devkit", "seeed-recomputer-super-j4012", "nvidia-jetson-agx-orin-64gb-devkit",
    "nvidia-jetson-agx-thor-devkit",
  ],
};
const JETSON_IDS = new Set([...ANY_JETSON.ids, "nvidia-jetson-nano-4gb-devkit"]);
const AI_BOARD_IDS = new Set([...AI_BOARD_FAMILIES, ANY_JETSON].flatMap((family) => family.ids));

function devicesFor(ids: string[], catalog: DeviceEntry[]): DeviceEntry[] {
  return [...new Set(ids)].flatMap((id) => catalog.find((device) => device.id === id) ?? []);
}

/** The Jetson, Hailo and Coral boards an idea names. */
export function aiBoardsInIdea(idea: string, catalog: DeviceEntry[]): DeviceEntry[] {
  const families = AI_BOARD_FAMILIES.filter((family) => family.pattern.test(idea));
  if (!families.some((family) => family.ids.some((id) => JETSON_IDS.has(id))) && ANY_JETSON.pattern.test(idea)) {
    families.push(ANY_JETSON);
  }
  return devicesFor(families.flatMap((family) => family.ids), catalog);
}

/** The local-AI boards among a list of device ids. */
export function aiBoardsIn(ids: string[], catalog: DeviceEntry[]): DeviceEntry[] {
  return devicesFor(ids.filter((id) => AI_BOARD_IDS.has(id)), catalog);
}

// "I have a Pi 4", "my old StickS3", "a spare BOX-3". The name must follow within a few words.
const OWNING_WORDS = /\b(?:i\s+(?:already\s+|still\s+)?(?:have|own|got)|i've\s+(?:already\s+)?got|my|spare|unused|leftover)\s+((?:[\w.+'-]+\s*){1,9})/gi;
const NOT_OWNED = /\b(?:don't|do not|didn't|no longer)\s+(?:have|own)\b/i;

function plain(text: string): string {
  return ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}

/** Names specific enough to identify a board: they carry a number, so "Raspberry Pi" alone never counts. */
function specificNames(device: DeviceEntry): string[] {
  const full = device.name.replace(/\([^)]*\)/g, " ");
  const withoutBrand = full.trim().split(/\s+/).slice(1).join(" ");
  return [full, withoutBrand, ...(DEVICE_NICKNAMES[device.id] ?? [])]
    .map(plain)
    .filter((name) => /\d/.test(name) && name.trim().length >= 4);
}

/** Boards the idea says the person already has. */
export function namedOwnedBoards(idea: string, boards: DeviceEntry[]): string[] {
  if (NOT_OWNED.test(idea)) return [];
  const phrases = [...idea.matchAll(OWNING_WORDS)].map((match) => plain(match[1] ?? ""));
  if (phrases.length === 0) return [];
  const hits = boards.flatMap((device) =>
    specificNames(device)
      .filter((name) => phrases.some((phrase) => phrase.includes(name)))
      .map((name) => ({ id: device.id, name }))
  );
  // A longer match wins: "AMOLED-1.75C" isn't also the plain AMOLED-1.75.
  return [...new Set(hits
    .filter((hit) => !hits.some((other) => other.id !== hit.id && other.name.length > hit.name.length && other.name.includes(hit.name)))
    .map((hit) => hit.id))];
}

/** A model named in a question is useful context even when it isn't owned.
 * Only match whole identifiers from the platform catalog. Device ids and
 * distinctive punctuation-free forms catch both search queries and MCP ids. */
export function mentionedBoards(idea: string, boards: DeviceEntry[], pi = raspberryPiModel(idea)): { ids: string[]; uncertain: boolean } {
  if (!idea.trim()) return { ids: [], uncertain: false };
  const normal = idea.normalize("NFKC");
  const text = plain(normal.replace(/ラズパイ|ラズベリーパイ/g, " raspberry pi ")
    .replace(/スタックチャン/g, " stackchan ").replace(/ストップウォッチ/g, " stopwatch "));
  const hits = boards.flatMap(device => {
    if (device.id.startsWith("raspberry-pi-")) {
      return pi?.status === "supported" && pi.deviceId === device.id ? [{ id: device.id, name: device.id }] : [];
    }
    const names = [...specificNames(device), plain(device.id)];
    if (device.id === "m5stack-stackchan") names.push(" stack chan ", " stackchan ", " k151 ");
    if (device.id === "m5stack-stopwatch") names.push(" m5stack stop watch ", " m5stack c152 ");
    return names.filter(name => text.includes(name)).map(name => ({ id: device.id, name }));
  });
  const ids = [...new Set(hits
    .filter(hit => !hits.some(other => other.id !== hit.id && other.name.length > hit.name.length && other.name.includes(hit.name)))
    .map(hit => hit.id))];
  // A comparison, refusal or stylistic reference isn't a single board choice.
  const uncertain = ids.length > 1 || (ids.length === 1 && (
    /\b(?:not|without|except|avoid|versus|vs|instead of|alternative to|like|style|similar to)\b|以外|使わない|除く|不要|みたい|風の|のような/i.test(normal)
  ));
  return { ids, uncertain };
}
