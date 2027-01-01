import { storyUpdated } from "./use-cases/story-trials";
import examplesJson from "../reverse-engineering-examples.json";
import playbooksJson from "../firmware-playbooks.json";
import { cleanForSearch } from "./links";
import { FirmwarePlaybookCatalog, type FirmwarePlaybook } from "./core/firmware";
import {
  REVERSE_ENGINEERING_EVIDENCE_NOTE,
  ReverseEngineeringExampleCatalog,
  type ReverseEngineeringCategory,
  type ReverseEngineeringEvidence,
  type ReverseEngineeringExample,
  type ReverseEngineeringMethod,
  type ReverseEngineeringReproducibility,
  type ReverseEngineeringSource,
} from "./core/reverse-engineering";

export const SITE_URL = "https://www.hackshop.dev";
export const SITE_NAME_SUFFIX = " · Hackshop";
export const MAX_SEO_TITLE_LENGTH = 60;
export const MAX_SEO_DESCRIPTION_LENGTH = 155;

export interface SeoFaqItem {
  q: string;
  a: string;
}

const examples = ReverseEngineeringExampleCatalog.parse(examplesJson);
const playbooks = FirmwarePlaybookCatalog.parse(playbooksJson);

export const evidenceLabels: Record<ReverseEngineeringEvidence, string> = {
  reproduced: "Independently reproduced",
  documented: "Documented build",
  author_demo: "Author demo",
  analysis_method: "Analysis method",
};

export const evidenceBoundarySummary: Record<ReverseEngineeringEvidence, string> = {
  reproduced:
    "An independent reproduction is cited alongside the primary write-up, but hardware revisions under the same retail listing can still differ.",
  documented:
    "An inspectable public implementation or guide exists, but independent reproduction is not established here—verify exact hardware before modifying anything.",
  author_demo:
    "This is an author-reported demonstration on real hardware, not a repeatable compatibility guide or independent reproduction.",
  analysis_method:
    "This record documents saved firmware or signal-analysis evidence and methods; it does not claim physical acquisition, flashing, or runtime proof.",
};

export const methodLabels: Record<ReverseEngineeringMethod, string> = {
  root: "Root access",
  firmware: "Firmware",
  protocol: "Local protocol",
  app_api: "App / cloud API",
  hardware_bus: "Hardware bus",
  repurpose: "Repurpose",
  analysis_tool: "Analysis tool",
};

export const reproducibilityLabels: Record<ReverseEngineeringReproducibility, string> = {
  repeatable: "Repeatable",
  limited: "Limited repeatability",
  demo_only: "Demo only",
  method_only: "Method / dataset only",
};

export const categoryLabels: Record<ReverseEngineeringCategory, string> = {
  display: "Display",
  speaker: "Speaker",
  input: "Input device",
  sensor: "Sensor",
  bulb: "Lighting",
  sbc: "Single-board computer",
  handheld: "Handheld",
  "mini-pc": "Mini PC",
  wearable: "Wearable",
  router: "Router / hub",
  other: "Appliance / other",
};

export const sourceKindLabels: Record<ReverseEngineeringSource["kind"], string> = {
  repo: "Repository",
  guide: "Guide",
  social_post: "Post",
  video: "Video",
  primary_docs: "Primary docs",
  dataset: "Dataset",
};

export const availabilityLabels = {
  in_stock: "In stock when checked",
  out_of_stock: "Out of stock when checked",
  unknown: "Stock not confirmed",
} as const;

export const useCaseLabels = {
  calendar: "Calendar",
  ai_interface: "AI interface",
  info_panel: "Info panel",
  smart_home: "Smart home",
  art: "Art",
} as const;

export { REVERSE_ENGINEERING_EVIDENCE_NOTE };

function newestFirst(left: ReverseEngineeringExample, right: ReverseEngineeringExample): number {
  return (
    (right.published_at ?? "").localeCompare(left.published_at ?? "") ||
    left.title.localeCompare(right.title)
  );
}

const sortedExamples = [...examples].sort(newestFirst);
const exampleById = new Map(sortedExamples.map((example) => [example.id, example]));

export function allReverseEngineeringExamples(): ReverseEngineeringExample[] {
  return sortedExamples;
}

export function allReverseEngineeringSlugs(): string[] {
  return sortedExamples.map((example) => example.id);
}

export function getReverseEngineeringExample(slug: string): ReverseEngineeringExample | undefined {
  return exampleById.get(slug);
}

export function formatIsoDate(value?: string): string {
  if (!value) return "Date not published";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export function formatDollars(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDevicePrice(price: ReverseEngineeringExample["price"]): string {
  if (!price) return "Not verified";
  return price.min_usd === price.max_usd
    ? formatDollars(price.min_usd)
    : `${formatDollars(price.min_usd)}–${formatDollars(price.max_usd)}`;
}

const DANGLING_WORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "by",
  "for",
  "from",
  "in",
  "into",
  "of",
  "on",
  "or",
  "over",
  "the",
  "through",
  "to",
  "with",
  "without",
]);

// Editorial short titles for entries whose full headline exceeds 49 chars
// (so "<title> · Hackshop" stays <= 60 chars without losing key device/protocol nouns).
const SHORT_SEO_TITLES: Partial<Record<string, string>> = {
  "aimor-pf1007l-photo-frame": "Allwinner PF1007L Android & Linux dashboard",
  "echo-dot-and-echo-2-local-assist": "Echo Dot Assist model guide for Home Assistant",
  "lenovo-smart-clock-2-helios": "Lenovo Smart Clock 2 temporary root & Helios",
  "roborock-s8-local-server": "Roborock S8 local cloud server (no root)",
  "lg-thinq-rethink-local-cloud": "LG ThinQ local cloud emulator (MQTT)",
  "rainy75-pro-zmk": "Rainy 75 Pro keyboard ZMK firmware guide",
  "airpods-pro-2-librepods": "AirPods Pro 2 without Apple software (LibrePods)",
  "sengled-z01-z02-hub-reclaim": "Reclaim a Sengled hub as a Zigbee coordinator",
  "geekmagic-open-firmware": "Open firmware for GeekMagic pixel displays",
  "xiaomi-xiaoai-lx06-patch": "Patch Xiaomi LX06 speaker for local audio",
  "aciq-k18w-uart-local-control": "Replace ACiQ mini-split Wi-Fi with ESPHome",
  "orbit-bhyve-local-ble": "Control Orbit B-Hyve water timers over BLE",
  "microair-398ulbt-local-ble": "Read & control Micro-Air EasyStart over BLE",
  "rea-saved-hardware-analysis": "Analyze firmware & signal captures with REA",
  "ilter-della-ac-control-demo": "Reverse-engineer an AC to menu-bar & glasses UI",
  "apartment-iot-3d-menu-demo": "3D home control with Hue & Home Assistant",
  "hue-lca003-openhue-ble-schedules": "Control Hue bulbs & schedules over Bluetooth",
  "hue-bridge-v2-local-api": "Calendar & AI lighting via Hue Bridge API",
  "ulanzi-tc001-awtrix-ng-designs": "Reflash Ulanzi TC001 into an AWTRIX ticker",
  "sunton-cyd-native-panel": "Native touchscreen UI on a Cheap Yellow Display",
  "sonoff-nspanel-original-local-dashboard": "Turn an original NSPanel into a local panel",
  "solum-st-gr29000-openepaperlink": "Reclaim an e-ink shelf label as a status display",
  "alexa-jukebox-personal-music-radio": "Jukebox for Alexa: MP3s & internet radio",
};

function trimAtWordBoundary(text: string, maxLen: number, addEllipsis = false): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const budget = addEllipsis ? maxLen - 1 : maxLen;
  let slice = clean.slice(0, budget);
  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace > Math.floor(budget * 0.55)) {
    slice = slice.slice(0, lastSpace);
  }
  slice = slice.replace(/[,:;—–-]+$/g, "").trim();
  const words = slice.split(" ");
  while (words.length > 2 && DANGLING_WORDS.has(words[words.length - 1].toLowerCase())) {
    words.pop();
  }
  const result = words.join(" ").replace(/[,:;—–-]+$/g, "").trim();
  return addEllipsis ? `${result}…` : result;
}

export function buildReverseEngineeringTitle(example: ReverseEngineeringExample): string {
  const maxPrefix = MAX_SEO_TITLE_LENGTH - SITE_NAME_SUFFIX.length;
  const preferred = SHORT_SEO_TITLES[example.id] ?? example.title.trim();
  if (preferred.length <= maxPrefix) {
    return `${preferred}${SITE_NAME_SUFFIX}`;
  }
  return `${trimAtWordBoundary(preferred, maxPrefix, false)}${SITE_NAME_SUFFIX}`;
}

export function buildReverseEngineeringDescription(example: ReverseEngineeringExample): string {
  const firstSentenceMatch = example.summary.match(/^[^.!?]+[.!?]/);
  const firstSentence = firstSentenceMatch ? firstSentenceMatch[0].trim() : example.summary.trim();
  const modelHint =
    example.exact_models.length > 0
      ? ` Targets: ${example.exact_models.slice(0, 2).join(", ")}.`
      : "";
  const combined = `${firstSentence}${modelHint}`;
  if (combined.length <= MAX_SEO_DESCRIPTION_LENGTH) return combined;
  if (firstSentence.length <= MAX_SEO_DESCRIPTION_LENGTH) return firstSentence;
  return trimAtWordBoundary(example.summary, MAX_SEO_DESCRIPTION_LENGTH, true);
}

export function buildReverseEngineeringFaqs(example: ReverseEngineeringExample): SeoFaqItem[] {
  const faqs: SeoFaqItem[] = [];

  faqs.push({
    q: `Which exact hardware models or revisions does this ${example.device_name} entry cover?`,
    a:
      example.exact_models.length > 0
        ? `This entry specifically documents ${example.exact_models.join("; ")}. Match the exact board, chip, or firmware revision on your physical unit before following any linked procedure.`
        : `Exact model or revision identifiers were not published in the linked source for ${example.device_name}. Verify hardware identity against the primary sources before attempting any changes.`,
  });

  faqs.push({
    q: `What is the evidence level and repeatability for ${example.title}?`,
    a: `Evidence is classified as "${evidenceLabels[example.evidence]}" with "${reproducibilityLabels[example.reproducibility]}" repeatability (last verified ${formatIsoDate(example.last_verified)}). ${evidenceBoundarySummary[example.evidence]}`,
  });

  faqs.push({
    q: `What backup, safety, or compatibility warnings apply to ${example.device_name}?`,
    a:
      example.warnings.length > 0
        ? `Risk level is rated ${example.risk_level}. Key warnings: ${example.warnings.slice(0, 3).join(" ")}`
        : `Risk level is rated ${example.risk_level}. Verify exact hardware identity, take verifiable backups where applicable, and follow every warning in the primary sources before writing to the device.`,
  });

  if (example.price) {
    faqs.push({
      q: `What was the checked device-only price for ${example.device_name}?`,
      a: `Checked ${formatIsoDate(example.price.checked_at)}, the device-only price was ${formatDevicePrice(example.price)} (${example.price.condition}, ${availabilityLabels[example.price.availability].toLowerCase()}). ${example.price.note}`,
    });
  } else {
    const sourceNames = example.sources.slice(0, 3).map((source) => source.label).join(", ");
    faqs.push({
      q: `Where are the primary sources for this ${example.device_name} project?`,
      a: `Primary checked sources (${formatIsoDate(example.last_verified)}) include ${sourceNames}. You can also inspect this record via the Hackshop MCP tool find_reverse_engineering_examples or resource hackshop://reverse-engineering/${example.id}.`,
    });
  }

  return faqs;
}

export function getRelatedReverseEngineeringExamples(
  example: ReverseEngineeringExample,
  limit = 4,
): ReverseEngineeringExample[] {
  const tagSet = new Set(example.tags);
  const catalogSet = new Set(example.catalog_device_ids);

  return sortedExamples
    .filter((candidate) => candidate.id !== example.id)
    .map((candidate) => {
      let score = 0;
      for (const deviceId of candidate.catalog_device_ids) {
        if (catalogSet.has(deviceId)) score += 5;
      }
      for (const tag of candidate.tags) {
        if (tagSet.has(tag)) score += 2;
      }
      if (candidate.category === example.category) score += 2;
      if (candidate.method === example.method) score += 1;
      if (candidate.evidence === "reproduced" || candidate.evidence === "documented") {
        score += 0.5;
      }
      return { candidate, score };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        newestFirst(left.candidate, right.candidate),
    )
    .slice(0, limit)
    .map((entry) => entry.candidate);
}

export function getRelatedFirmwarePlaybooksForExample(
  example: ReverseEngineeringExample,
): FirmwarePlaybook[] {
  if (example.catalog_device_ids.length === 0) return [];
  const ids = new Set(example.catalog_device_ids);
  return playbooks.filter((playbook) => ids.has(playbook.device_id));
}

/**
 * Used-part searches for entries whose device name finds the wrong model, a
 * whole product family or nothing. null: there is no one device to buy.
 */
const SEARCH_QUERIES: Readonly<Record<string, string | null>> = {
  "biuframe-synergy-10x1-dashboard": "BIUFRAME digital photo frame 10.1",
  "skylight-calendar-15-local-dashboard": "Skylight Calendar 150-CAL",
  "aimor-pf1007l-photo-frame": "PF1007L digital photo frame",
  "echo-show-5-2nd-gen-hey-muse": "Echo Show 5 2nd generation C76N8S",
  "echo-dot-and-echo-2-local-assist": "Echo Dot 2nd generation RS03QR",
  "lg-thinq-rethink-local-cloud": "LG LW1822HRSM",
  "haier-hs25vrb03-local-control": "Haier HS-25VRB03",
  "sengled-z01-z02-hub-reclaim": "Sengled Element Hub Z02-HUB",
  "geekmagic-open-firmware": "GeekMagic SmallTV Ultra",
  "anycubic-kobra-3-rinkhals": "Anycubic Kobra 3",
  "xiaomi-xiaoai-lx06-patch": "Xiaomi XiaoAI Speaker Pro LX06",
  "ulanzi-tc002-custom-runtime": "Ulanzi TC002",
  "aciq-k18w-uart-local-control": "ACIQ-K18W-W-32-HP2300",
  "orbit-bhyve-local-ble": "Orbit B-hyve hose timer HT25",
  "quietcool-it-af-smt-esphome": "QuietCool IT-AF-SMT",
  "lifebreath-rnc6-es-proxy": "Lifebreath RNC6-ES",
  "microair-398ulbt-local-ble": "Micro-Air EasyStart Flex 398ULBT",
  "govee-h7172-local-ble": "Govee H7172",
  "ilter-della-ac-control-demo": null,
  "apartment-iot-3d-menu-demo": null,
  "blue-star-ac-mcp-demo": null,
  "hue-lca003-openhue-ble-schedules": "Philips Hue LCA003",
  "hue-lca006-hueble-local-control": "Philips Hue LCA006 9290024688",
  "hue-bulbs-zigbee2mqtt-direct-control": "Philips Hue LCA001",
  "hue-bridge-v2-local-api": "Philips Hue Bridge V2 square",
  "lilygo-t5-epaper-s3-designs": "LILYGO T5 4.7 e-paper S3",
  "sunton-cyd-native-panel": "ESP32-2432S028R",
  "sonoff-nspanel-original-local-dashboard": "SONOFF NSPanel -Pro",
  "onn-7-2024-stock-kiosk": "onn 7 tablet 2024 32GB",
  "solum-st-gr29000-openepaperlink": "SOLUM ST-GR29000",
  "alexa-jukebox-personal-music-radio": null,
  "siri-remote-a1962-linux-events": "Apple Siri Remote A1962",
  "ipad-mini-4-browser-dashboard": "Apple iPad mini 4 A1538",
  "echo-dot-3rd-gen-localdot-board": "Echo Dot 3rd generation",
  "m5stack-stackchan-muse-body": "M5Stack StackChan K151",
  "waveshare-esp32-s3-rlcd-4-2-muse-display": "ESP32-S3-RLCD-4.2",
  "colorlight-5a-75b-led-stock-ticker": "Colorlight 5A-75B",
  "openhaystack-esp32-find-my-tag": "ESP32-WROOM-32 development board",
};

export function buildReverseEngineeringSearchLinks(example: ReverseEngineeringExample): Array<{
  label: string;
  url: string;
  note: string;
}> {
  if (example.evidence === "analysis_method" && example.category === "other") {
    return [];
  }
  const override = SEARCH_QUERIES[example.id];
  if (override === null) return [];
  const query = override ?? cleanForSearch(example.device_name);
  if (!query) return [];
  return [
    {
      label: `Search used ${query} on eBay`,
      url: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}&_sop=12&LH_BIN=1&LH_ItemCondition=3000%7C2000`,
      note: "Always confirm exact model/board revision with the seller before buying.",
    },
    {
      label: `Search Hackaday for ${query}`,
      url: `https://hackaday.com/?s=${encodeURIComponent(query)}`,
      note: "Community teardowns and follow-up hardware notes.",
    },
  ];
}

export function buildReverseEngineeringAgentPrompt(example: ReverseEngineeringExample): string {
  const models =
    example.exact_models.length > 0
      ? ` Exact documented targets: ${example.exact_models.join(", ")}.`
      : "";
  return (
    `Use the Hackshop MCP server (https://www.hackshop.dev/mcp) to inspect reverse-engineering record "${example.id}" ` +
    `(resource hackshop://reverse-engineering/${example.id} or tool find_reverse_engineering_examples) ` +
    `or read ${SITE_URL}/reverse-engineering/${example.id}.` +
    `${models} ` +
    `Help me verify whether my exact ${example.device_name} hardware matches, summarize every backup, recovery, and safety warning first, ` +
    `and do not run any destructive flashing commands or buy anything without my explicit confirmation.`
  );
}

export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function buildReverseEngineeringHubJsonLd(entries: ReverseEngineeringExample[]) {
  const canonical = `${SITE_URL}/reverse-engineering`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${canonical}#collection`,
        url: canonical,
        name: "Hardware teardowns & reverse engineering library | Hackshop",
        description:
          "A source-linked library of hardware reverse-engineering projects, exact device targets, recovery warnings, author demos and reusable analysis methods.",
        isPartOf: { "@id": `${SITE_URL}/#site` },
        mainEntity: { "@id": `${canonical}#items` },
      },
      {
        "@type": "ItemList",
        "@id": `${canonical}#items`,
        name: "Curated hardware reverse-engineering examples",
        numberOfItems: entries.length,
        itemListElement: entries.map((example, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: example.title,
          url: `${SITE_URL}/reverse-engineering/${example.id}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Hackshop", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Teardowns & hacks",
            item: canonical,
          },
        ],
      },
    ],
  };
}

export function buildReverseEngineeringDetailJsonLd(
  example: ReverseEngineeringExample,
  faqs: SeoFaqItem[],
) {
  const canonical = `${SITE_URL}/reverse-engineering/${example.id}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: example.title,
        description: buildReverseEngineeringDescription(example),
        url: canonical,
        mainEntityOfPage: canonical,
        datePublished: example.published_at ?? example.last_verified,
        dateModified: storyUpdated(example.id, "teardown", example.last_verified),
        proficiencyLevel:
          example.risk_level === "high"
            ? "Expert"
            : example.risk_level === "medium"
              ? "Intermediate"
              : "Beginner",
        keywords: example.tags.join(", "),
        about: {
          "@type": "Thing",
          name: example.device_name,
        },
        author: { "@type": "Organization", name: "Hackshop", url: SITE_URL },
        publisher: { "@type": "Organization", name: "Hackshop", url: SITE_URL },
        citation: example.sources.map((source) => source.url),
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.a,
          },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Hackshop", item: SITE_URL },
          {
            "@type": "ListItem",
            position: 2,
            name: "Teardowns & hacks",
            item: `${SITE_URL}/reverse-engineering`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: example.title,
            item: canonical,
          },
        ],
      },
    ],
  };
}
