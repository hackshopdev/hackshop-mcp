import { originalTile } from "./tile-media";
import { formatUsd } from "./tools/sources";
import { buildGuide, buildGuideKind, guideEffort } from "./build-guide";
import type { BuildPlan, BuildPlanStep } from "./build-plan/types";
import type { MuseBoardRow } from "./muse-page";
import { DIFFICULTY_LEVELS, type Difficulty } from "./ui/difficulty";
import { plainTierLabel } from "./ui/labels";

export const SEO_SITE_URL = "https://www.hackshop.dev";
export const TITLE_SUFFIX = "· Hackshop";

export interface BoardFaqItem {
  question: string;
  answer: string;
}

export function jsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/**
 * Strip parenthetical qualifiers like "(round)" or "(7.5" e-paper)" so SEO
 * titles stay scannable without cutting mid-word.
 */
export function shortBoardName(name: string): string {
  return name
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s+with\s+XIAO\s+/i, " XIAO ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Hand-written search titles and descriptions for boards people look up by
 * name rather than for Muse. Other boards use the generated copy below.
 */
const BOARD_SEARCH_COPY: Record<string, { title: string; description: string }> = {
  "m5stack-sticks3": {
    title: "M5StickS3 (K150) for Muse · Specs and demo",
    description: "Try a short Muse reply in your browser. Check the M5StickS3 (K150) specs, compare it with StickC Plus2 and find the parts and setup steps for your board.",
  },
  "m5stack-stickc-plus2": {
    title: "M5StickC Plus2 (K016-P2) for Muse · Specs",
    description: "Have a StickC Plus2? Match the K016-P2 label to the right Muse setup, check the ESP32 specs and review the backup instructions before you start.",
  },
  "guition-jc3248w535": {
    title: 'Guition JC3248W535 3.5" Display: Specs & Setup',
    description:
      'ESP32-S3 board with a 3.5" 320x480 touch screen, 16 MB flash and a speaker amp, but no mic. Also sold as JC3248W535C_I_Y. Specs, limits and Muse setup.',
  },
};

/**
 * Board review & specs page title for `/muse/[slug]`, strictly <= 60 chars
 * with unified `· Hackshop` separator.
 */
export function museBoardTitle(name: string, deviceId?: string): string {
  const searchCopy = deviceId ? BOARD_SEARCH_COPY[deviceId] : undefined;
  if (searchCopy) return `${searchCopy.title} ${TITLE_SUFFIX}`;
  const short = shortBoardName(name);
  const candidates = [
    `${short} for Muse: Specs & Price ${TITLE_SUFFIX}`,
    `${short}: Muse Specs & Price ${TITLE_SUFFIX}`,
    `${short} for Muse: Specs ${TITLE_SUFFIX}`,
    `${short}: Muse Specs ${TITLE_SUFFIX}`,
    `${short} Specs ${TITLE_SUFFIX}`,
  ];
  for (const candidate of candidates) {
    if (candidate.length <= 60) return candidate;
  }
  const suffix = ` ${TITLE_SUFFIX}`;
  const maxNameLen = 60 - suffix.length;
  return `${truncateAtWord(short, maxNameLen)}${suffix}`;
}

/**
 * Differentiated meta description for `/muse/[slug]` as the board review &
 * specs page (distinct from the step-by-step build & flash guide).
 */
export function museBoardDescription(
  row: MuseBoardRow,
  difficulty?: Difficulty,
): string {
  const searchCopy = BOARD_SEARCH_COPY[row.device.id];
  if (searchCopy) return searchCopy.description;
  const short = shortBoardName(row.device.name);
  const price = row.priceLabel !== "Price unknown" ? ` (${row.priceLabel})` : "";
  const isLinux = row.board.features.compute !== undefined;
  const highlights: string[] = [];

  if (isLinux) {
    highlights.push("Linux SDK");
    highlights.push(
      row.board.features.ble_builtin === true ? "built-in BLE" : "USB BLE adapter",
    );
  } else {
    if (row.voiceLabel) highlights.push("voice input");
    if (row.imageLabel) highlights.push(`${row.imageLabel.toLowerCase()} display`);
    if (row.board.features.touch === true) highlights.push("touchscreen");
    if (row.board.features.camera === true) highlights.push("camera");
    if (row.board.features.air_sensors === true) highlights.push("air sensors");
    if (row.board.features.home_tunnel === true) highlights.push("home tunnel");
    if (highlights.length === 0) {
      highlights.push(plainTierLabel(row.tier)?.toLowerCase() ?? "status board");
    }
  }

  const diffTag = difficulty
    ? ` ${capitalize(DIFFICULTY_LEVELS[difficulty.level].label)} difficulty.`
    : "";
  const standTag = row.printables.length > 0 ? " Includes free 3D stand." : "";
  const base = `${short}${price} review & specs for Muse: ${highlights.slice(0, 3).join(", ")}.`;
  let out = base;
  if (diffTag && out.length + diffTag.length <= 155) out += diffTag;
  if (standTag && out.length + standTag.length <= 155) out += standTag;
  const tail = " Compare prices & limits.";
  if (out.length + tail.length <= 155) out += tail;
  return truncateSentence(out, 155);
}

/**
 * Board-specific FAQs grounded strictly in verified catalog/platform/build data.
 * Rendered visibly on `/muse/[slug]` and mirrored into FAQPage JSON-LD.
 */
export function museBoardFaqs(
  row: MuseBoardRow,
  plan: BuildPlan | null,
  difficulty?: Difficulty,
): BoardFaqItem[] {
  const name = row.device.name;
  const isLinux = row.board.features.compute !== undefined;
  const faqs: BoardFaqItem[] = [];

  // 1. Price & total build cost
  const totalUsd =
    typeof plan?.shopping_list.est_total_usd === "number" &&
    Number.isFinite(plan.shopping_list.est_total_usd)
      ? Math.round(plan.shopping_list.est_total_usd)
      : null;
  if (row.priceLabel !== "Price unknown") {
    const totalPart = totalUsd
      ? ` Plan on roughly ${formatUsd(totalUsd)} for the required parts.`
      : "";
    const notePart = row.board.price_note ? ` ${row.board.price_note}` : "";
    faqs.push({
      question: `How much does the ${name} cost for a Muse build?`,
      answer: `The ${name} board is listed around ${row.priceLabel} (checked against seller pages).${totalPart}${notePart} Hackshop links straight to sellers and never adds a markup or buys parts for you.`,
    });
  } else {
    faqs.push({
      question: `How much does the ${name} cost for a Muse build?`,
      answer: `Seller pricing for the ${name} is not currently verified on Hackshop. Check current availability on the Hackshop hardware store page or compare similar Muse-supported boards before ordering.`,
    });
  }

  // 2. Capabilities with Muse
  if (isLinux) {
    const bleText =
      row.board.features.ble_builtin === true
        ? "It has Bluetooth LE built in for pairing."
        : "It needs a USB Bluetooth LE adapter for pairing.";
    const computeText =
      typeof row.board.features.compute === "string"
        ? ` Compute tier: ${row.board.features.compute}.`
        : "";
    faqs.push({
      question: `What can the ${name} do with Muse?`,
      answer: `Running the Muse Linux SDK, the ${name} handles shell, file, and health commands and sends messages back to you. ${bleText}${computeText}`,
    });
  } else {
    const tier = plainTierLabel(row.tier) ?? row.tierLabel;
    const caps: string[] = [];
    if (row.voiceLabel) caps.push(row.voiceLabel.toLowerCase());
    if (row.imageLabel) caps.push(`${row.imageLabel.toLowerCase()} images`);
    if (row.board.features.touch === true) caps.push("touchscreen input");
    if (row.board.features.camera === true) caps.push("camera capture");
    if (row.board.features.air_sensors === true) caps.push("air quality sensors");
    if (row.board.features.home_tunnel === true) caps.push("home-network tunnel");
    if (row.board.features.battery === "yes") caps.push("built-in battery");
    else if (row.board.features.battery === "optional") caps.push("optional battery");
    if (row.board.features.ota === true) caps.push("over-the-air updates");

    const capsText =
      caps.length > 0
        ? `Verified features include ${joinList(caps)}.`
        : "It provides status indicator and button interaction with Muse.";
    const missingVoice =
      row.voiceLabel === null
        ? " It does not have microphone voice input."
        : "";
    faqs.push({
      question: `What can the ${name} do with Muse?`,
      answer: `The ${name} runs in the ${tier} tier on the Muse ESP32 SDK. ${capsText}${missingVoice}`,
    });
  }

  // 3. Setup difficulty & flashing warnings
  const diffLabel = difficulty ? DIFFICULTY_LEVELS[difficulty.level].text : null;
  const diffWhy = difficulty?.why ? ` ${difficulty.why}` : "";
  const timeText = plan ? `${guideEffort(plan)}.` : "Check the parts list for your exact model.";
  const flashWarn = plan?.warnings[0] ? ` ${plan.warnings[0]}` : "";
  faqs.push({
    question: isLinux
      ? `How hard is it to set up the ${name} for Muse?`
      : `How hard is it to flash and set up the ${name}?`,
    answer: `${diffLabel ? `Rated ${diffLabel}.${diffWhy} ` : ""}${timeText}${flashWarn}`.trim(),
  });

  // 4. Printable stand / enclosure OR end-of-life status
  if (row.printables.length > 0) {
    const stand = row.printables[0];
    const dims = [stand.bboxLabel, stand.estimatedMassLabel].filter(Boolean).join(", ");
    faqs.push({
      question: `Is there a 3D printable stand for the ${name}?`,
      answer: `Yes. Hackshop includes a free ${stand.title.toLowerCase()} package${dims ? ` (${dims})` : ""} with STL for 3D printing, STEP for CAD edits, and fab.json print settings.`,
    });
  } else if (row.board.eol) {
    faqs.push({
      question: `Is the ${name} still in production?`,
      answer: `The ${name} is marked end of life by its vendor. You may still find remaining stock or used units, or pick one of the active alternatives compared below.`,
    });
  } else {
    const answer =
      row.fabricationNote === "Use the vendor case."
        ? `No 3D-printed enclosure is required. Use a standard vendor or off-the-shelf case for the ${name}, or run it as-is on your desk.`
        : row.fabricationNote;
    faqs.push({
      question: `Do I need a 3D-printed case for the ${name}?`,
      answer,
    });
  }

  return faqs;
}

/**
 * Product + Offer/AggregateOffer + BreadcrumbList + FAQPage JSON-LD graph for `/muse/[slug]`.
 */
export function museBoardJsonLd(input: {
  slug: string;
  row: MuseBoardRow;
  description: string;
  faqs: BoardFaqItem[];
  hasPhoto: boolean;
  /** Site-relative path of the studio render, listed before the vendor photo. */
  renderImage?: string;
}): Record<string, unknown> {
  const { slug, row, description, faqs, hasPhoto, renderImage } = input;
  const pageUrl = `${SEO_SITE_URL}/muse/${slug}`;
  const isLinux = row.board.features.compute !== undefined;
  const brandName = inferBrandName(row.device.name);

  const product: Record<string, unknown> = {
    "@type": "Product",
    "@id": `${pageUrl}#product`,
    name: row.device.name,
    description,
    url: pageUrl,
    sku: row.device.id,
    brand: { "@type": "Brand", name: brandName },
    category: isLinux ? "Single-Board Computer" : "ESP32 Development Board",
  };

  const photo = hasPhoto ? `${SEO_SITE_URL}/api/img?slug=${row.device.id}` : null;
  if (renderImage) {
    product.image = [`${SEO_SITE_URL}${renderImage}`, ...(photo ? [photo] : [])];
  } else if (photo) {
    product.image = photo;
  }

  const offers = buildProductOffers(row, slug);
  if (offers) {
    product.offers = offers;
  }

  const breadcrumb = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SEO_SITE_URL },
      { "@type": "ListItem", position: 2, name: "Muse gadgets", item: `${SEO_SITE_URL}/muse` },
      { "@type": "ListItem", position: 3, name: row.device.name, item: pageUrl },
    ],
  };

  const faqPage = {
    "@type": "FAQPage",
    mainEntity: faqs.map((entry) => ({
      "@type": "Question",
      name: entry.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: entry.answer,
      },
    })),
  };

  return {
    "@context": "https://schema.org",
    "@graph": [product, breadcrumb, faqPage],
  };
}

function buildProductOffers(
  row: MuseBoardRow,
  slug: string,
): Record<string, unknown> | null {
  const min = row.device.est_used_price_usd_min;
  const max = row.device.est_used_price_usd_max;
  if (min === undefined && max === undefined) return null;

  const url = row.device.buy_url ?? `${SEO_SITE_URL}/store#${slug}`;
  const availability = row.board.eol
    ? "https://schema.org/Discontinued"
    : row.device.stock
      ? "https://schema.org/OutOfStock"
      : "https://schema.org/InStock";
  const isUsed =
    row.board.features.compute !== undefined && row.board.support === "possible";
  const itemCondition = isUsed
    ? "https://schema.org/UsedCondition"
    : "https://schema.org/NewCondition";

  if (min !== undefined && max !== undefined && min !== max) {
    return {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: min,
      highPrice: max,
      offerCount: 1,
      url,
      availability,
      itemCondition,
    };
  }

  return {
    "@type": "Offer",
    price: min ?? max,
    priceCurrency: "USD",
    url,
    availability,
    itemCondition,
  };
}

/**
 * Keep /build titles distinct from board reviews and device profiles.
 */
export function buildGuideTitle(plan: BuildPlan): string {
  const kind = buildGuideKind(plan);
  if (kind === "research") return `Build with ${plan.name} ${TITLE_SUFFIX}`;
  const verb = kind === "flash" ? "Build & Flash" : "Build & Set Up";
  const full = `How to ${verb} ${plan.name} ${TITLE_SUFFIX}`;
  if (full.length <= 68) return full;
  const short = shortBoardName(plan.name);
  return `How to ${verb} ${short} ${TITLE_SUFFIX}`;
}

export function buildGuideDescription(plan: BuildPlan): string {
  const kind = buildGuideKind(plan);
  if (kind === "research") {
    const firstCheck = plan.steps.find(step => step.id === "try")?.body_md.split(/(?<=[.!?])\s+/)[0];
    const summary = firstCheck && `First test for ${plan.name}. ${firstCheck}`;
    if (summary && summary.length <= 158) return summary;
    return truncateSentence(`Check the exact model of ${plan.name}. Review the references and try one reversible test.`, 158);
  }
  const action = kind === "flash" ? "build & flash" : "setup";
  const time = plan.est_time_label;
  const total =
    typeof plan.shopping_list.est_total_usd === "number" &&
    Number.isFinite(plan.shopping_list.est_total_usd)
      ? `~$${Math.round(plan.shopping_list.est_total_usd)} total`
      : plan.est_cost_label
        ? `board ${plan.est_cost_label}`
        : null;
  const stats = [time, total].filter(Boolean).join(", ");
  const short = shortBoardName(plan.name);
  const prefix = `Step-by-step ${action} guide for ${short}${stats ? ` (${stats})` : ""}.`;
  const warning = plan.warnings[0]?.trim();
  if (warning) {
    const cleanWarn = warning
      .replace(/`+/g, "")
      .replace(/\s*\([^)]*\)/g, "")
      .replace(new RegExp(`^(?:Seeed\\s+|M5Stack\\s+|Espressif\\s+|Waveshare\\s+)?${escapeRegex(short)}\\s*:\\s*`, "i"), "")
      .replace(/^[^:]{3,36}:\s+/, (match) =>
        short.toLowerCase().includes(match.slice(0, -2).trim().toLowerCase()) ? "" : match,
      )
      .replace(/\s+/g, " ")
      .trim();
    const firstSentence = cleanWarn.split(/(?<=[.!?])\s+/)[0] ?? cleanWarn;
    // Some devices list backup, port and install instructions in one sentence.
    const backup = firstSentence.match(/^back up .+? before the first flash(?=,)/i)?.[0];
    const note = backup ? `${backup}.` : firstSentence;
    const withStats = `${prefix} Note: ${note}`;
    if (withStats.length <= 158) return withStats;
    const concise = `${short} ${action} guide. ${note}`;
    if (concise.length <= 158) return concise;
    return truncateSentence(`${prefix} Review the warnings before you start.`, 158);
  }
  const commands = plan.steps.some(step => step.commands.length > 0) ? "commands, " : "";
  return truncateSentence(
    `${prefix} ${plan.steps.length} steps, parts list, ${commands}and agent handoff.`,
    158,
  );
}

/** Only plans with an actual setup procedure are how-to guides. */
export function buildGuideJsonLd(input: {
  plan: BuildPlan;
  boardHref: string | null;
  description: string;
}): Record<string, unknown> {
  const { plan, boardHref, description } = input;
  const pageUrl = `${SEO_SITE_URL}/build/${plan.device_id}`;
  const guide = buildGuide(plan, boardHref);
  const hardwareUrl = `${SEO_SITE_URL}${guide.hardwareHref}`;
  const article: Record<string, unknown> = {
    "@type": guide.research ? "TechArticle" : "HowTo",
    "@id": `${pageUrl}#${guide.research ? "guide" : "howto"}`,
    name: guide.heading,
    description,
    url: pageUrl,
  };
  const picture = originalTile(plan.device_id);
  if (picture) article.image = `${SEO_SITE_URL}${picture.src}`;

  if (guide.research) {
    article.headline = guide.heading;
    article.about = { "@type": "Thing", name: plan.name, url: hardwareUrl };
    article.citation = plan.steps.find(step => step.id === "research")?.links.map(link => link.url);
  } else {
    Object.assign(article, howToDetails(plan, pageUrl));
  }

  const breadcrumbItems = [
    { "@type": "ListItem", position: 1, name: "Home", item: SEO_SITE_URL },
    { "@type": "ListItem", position: 2, name: guide.directory.name, item: `${SEO_SITE_URL}${guide.directory.href}` },
    { "@type": "ListItem", position: 3, name: plan.name, item: hardwareUrl },
    { "@type": "ListItem", position: 4, name: guide.label, item: pageUrl },
  ];

  return {
    "@context": "https://schema.org",
    "@graph": [article, { "@type": "BreadcrumbList", itemListElement: breadcrumbItems }],
  };
}

function howToDetails(plan: BuildPlan, pageUrl: string) {
  const totalTime = isoDurationForPlan(plan);
  const totalCost =
    typeof plan.shopping_list.est_total_usd === "number" &&
    Number.isFinite(plan.shopping_list.est_total_usd)
      ? Math.round(plan.shopping_list.est_total_usd)
      : null;

  const howTo: Record<string, unknown> = {
    supply: plan.parts.map((part) => {
      const supply: Record<string, unknown> = {
        "@type": "HowToSupply",
        name: part.qty > 1 ? `${part.qty} x ${part.name}` : part.name,
      };
      const url = part.buy_url ?? part.search_url;
      if (url) supply.url = url;
      return supply;
    }),
    step: plan.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.title,
      text: stepPlainText(step),
      url: `${pageUrl}#step-${step.id}`,
    })),
  };

  if (totalTime) {
    howTo.totalTime = totalTime;
  }
  if (totalCost !== null) {
    howTo.estimatedCost = {
      "@type": "MonetaryAmount",
      currency: "USD",
      value: totalCost,
    };
  }

  return howTo;
}

/**
 * CollectionPage + ItemList + BreadcrumbList JSON-LD graph for listing pages
 * like `/displays` and `/community`.
 */
export function collectionPageJsonLd(input: {
  path: string;
  pageName: string;
  description: string;
  breadcrumbName: string;
  listName: string;
  items: Array<{ name: string; url: string; description?: string }>;
}): Record<string, unknown> {
  const pageUrl = `${SEO_SITE_URL}${input.path}`;
  const listId = `${pageUrl}#item-list`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#webpage`,
        name: input.pageName,
        description: input.description,
        url: pageUrl,
        mainEntity: { "@id": listId },
      },
      {
        "@type": "ItemList",
        "@id": listId,
        name: input.listName,
        numberOfItems: input.items.length,
        itemListElement: input.items.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          url: item.url.startsWith("http") ? item.url : `${SEO_SITE_URL}${item.url}`,
          ...(item.description ? { description: item.description } : {}),
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SEO_SITE_URL },
          { "@type": "ListItem", position: 2, name: input.breadcrumbName, item: pageUrl },
        ],
      },
    ],
  };
}

function inferBrandName(deviceName: string): string {
  const lower = deviceName.toLowerCase();
  if (lower.startsWith("m5stack")) return "M5Stack";
  if (lower.startsWith("seeed")) return "Seeed Studio";
  if (lower.startsWith("waveshare")) return "Waveshare";
  if (lower.startsWith("espressif")) return "Espressif";
  if (lower.startsWith("raspberry pi")) return "Raspberry Pi";
  if (lower.startsWith("home assistant")) return "Nabu Casa";
  if (lower.startsWith("freenove")) return "Freenove";
  if (lower.startsWith("guition")) return "Guition";
  if (lower.startsWith("ideaspark")) return "ideaspark";
  if (lower.startsWith("aipi")) return "AIPI";
  if (lower.startsWith("dell")) return "Dell";
  if (lower.startsWith("hp ")) return "HP";
  if (lower.startsWith("intel")) return "Intel";
  if (lower.startsWith("lenovo")) return "Lenovo";
  return deviceName.split(/\s+/)[0] ?? "Hackshop";
}

function isoDurationForPlan(plan: BuildPlan): string | null {
  const label = plan.est_time_label;
  if (!label) return null;
  const minMatch = label.match(/(\d+)\s*(?:-\s*(\d+)\s*)?min/i);
  if (minMatch) {
    const mins = Number(minMatch[2] ?? minMatch[1]);
    if (Number.isFinite(mins) && mins > 0) return `PT${mins}M`;
  }
  const hourMatch = label.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?)\s*)?(?:hr|hour)/i);
  if (hourMatch) {
    const hours = Number(hourMatch[2] ?? hourMatch[1]);
    if (Number.isFinite(hours) && hours > 0) {
      const mins = Math.round(hours * 60);
      return mins % 60 === 0 ? `PT${mins / 60}H` : `PT${mins}M`;
    }
  }
  return null;
}

function stepPlainText(step: BuildPlanStep): string {
  const stripped = step.body_md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_`>#-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const combined = stripped ? `${step.why} ${stripped}` : step.why;
  return truncateSentence(combined.trim(), 320);
}

function truncateAtWord(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen).trimEnd();
  const lastSpace = sliced.lastIndexOf(" ");
  return lastSpace > Math.floor(maxLen * 0.5) ? sliced.slice(0, lastSpace) : sliced;
}

function truncateSentence(text: string, maxLen: number): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLen) return normalized;
  let sliced = truncateAtWord(normalized, maxLen - 1)
    .replace(/[\s,;:\-–—&(]+$/, "")
    .trimEnd();
  // Drop a trailing unclosed parenthesis clause cleanly.
  if (sliced.lastIndexOf("(") > sliced.lastIndexOf(")")) {
    sliced = sliced.slice(0, sliced.lastIndexOf("(")).replace(/[\s,;:\-–—&]+$/, "").trimEnd();
  }
  // If truncation cut right after a comma leaving a short fragment (e.g. ", use the"), trim at the comma.
  const lastComma = sliced.lastIndexOf(",");
  if (lastComma > Math.floor(maxLen * 0.65) && sliced.length - lastComma < 24) {
    sliced = sliced.slice(0, lastComma).trimEnd();
  }
  // Drop trailing dangling function words (the, a, an, to, of, for, with, and, or, in, on).
  sliced = sliced.replace(/\s+(?:the|a|an|to|of|for|with|and|or|in|on|by|at|use)$/i, "").replace(/[\s,;:\-–—&]+$/, "").trimEnd();
  return sliced.endsWith(".") ? sliced : `${sliced}.`;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}
