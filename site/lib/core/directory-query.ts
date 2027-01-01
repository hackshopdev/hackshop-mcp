import { z } from "zod";
import { boardSlug } from "../build-plan/buy-links.js";
import { lessonEvidence } from "./lesson-evidence.js";
import { lessonForDevice, lessonPath } from "./hardware-lessons.js";
import { directoryModelCheck } from "./directory-models.js";
import { checkExample, examples, exampleNote } from "./first-examples.js";
import { raspberryPiModel } from "./device-names.js";
import { featureTerms } from "./directory-labels.js";
import { aliasIds, decimalModels, earlierStickC, formKeywords, isLaterRg35xx, lessonSearchIds, modelAliases } from "./directory-terms.js";
import { directoryEntries, type DirectoryEntry } from "./directory.js";

export const DIRECTORY_ORIGIN = "https://www.hackshop.dev";
const orders = ["name", "price_asc", "price_desc"] as const;
const keywords = z.string().trim().max(200);
const label = z.string().trim().min(1).max(120);
const price = z.number().finite().nonnegative();
const toggle = z.boolean().optional();
const exact = { type: "string", minLength: 1, maxLength: 120 };
const flag = { type: "boolean" };
const usd = { type: "number", minimum: 0 };
const text = { type: "string", maxLength: 200 };

// Both transports use the same validator. In particular, neither a misspelled
// parameter nor an empty feature should silently broaden a caller's shortlist.
export const directoryQuery = z.object({
  q: keywords.optional(),
  query: keywords.optional(),
  id: label.optional(),
  brand: label.optional(),
  chip: label.optional(),
  category: label.optional(),
  form: label.optional(),
  feature: keywords.refine((value) => value.split(",").every((part) => featureTerm(part).length > 0),
    "Use one or more feature names separated by commas").optional(),
  has_repo: toggle,
  has_repository: toggle,
  has_build: toggle,
  has_model: toggle,
  has_exploded: toggle,
  has_rotation: toggle,
  has_lesson: toggle,
  currency: z.literal("USD").optional(),
  price_min: price.optional(),
  price_max: price.optional(),
  sort: z.enum(orders).default("name"),
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0),
}).strict().superRefine((input, ctx) => {
  if (input.price_min !== undefined && input.price_max !== undefined && input.price_max < input.price_min) {
    ctx.addIssue({ path: ["price_max"], code: "custom", message: "Must be at least price_min" });
  }
  if (input.has_repo !== undefined && input.has_repository !== undefined) {
    ctx.addIssue({ path: ["has_repository"], code: "custom", message: "Use only one repository filter" });
  }
  if (input.q !== undefined && input.query !== undefined) {
    ctx.addIssue({ path: ["query"], code: "custom", message: "Use only one keyword filter" });
  }
});

export type DirectoryQuery = z.infer<typeof directoryQuery>;
export const directoryInputSchema = {
  type: "object" as const,
  additionalProperties: false,
  properties: {
    q: { ...text, description: "All keywords must match. Search English or Japanese names, chips, features and descriptions." },
    query: { ...text, description: "Alias for q. Supply only one." },
    id: { ...exact, description: "Exact directory ID. Returns the full matching record." },
    brand: { ...exact, description: "Exact brand, case insensitive." },
    chip: { ...exact, description: "Chip or module substring. ESP32-S3 also matches ESP32S3." },
    category: { ...exact, description: "Exact category from the directory." },
    form: { ...exact, description: "Physical form, for example glasses, desktop or ring." },
    feature: { ...text, minLength: 1, description: "Comma-separated features, all required. Example: camera,microphone." },
    has_repo: { ...flag, description: "At least one linked repository. This does not establish an open-source license." },
    has_repository: { ...flag, description: "Alias for has_repo. Supply only one." },
    has_build: { ...flag, description: "Hackshop build plan available. Physical validation is a separate question." },
    has_model: { ...flag, description: "Interactive exterior model available." },
    has_exploded: { ...flag, description: "Annotated exploded view available." },
    has_rotation: { ...flag, description: "Silent MP4 rotation of the rendered device available." },
    has_lesson: { ...flag, description: "Interactive English and Japanese browser lesson for this exact model. Check has_build separately, including for reference-only Halo." },
    currency: { type: "string", enum: ["USD"], description: "Only USD is available. No currency conversion." },
    price_min: { ...usd, description: "Inclusive minimum starting price in USD. Excludes unknown prices." },
    price_max: { ...usd, description: "Inclusive maximum starting price in USD. Excludes unknown prices." },
    sort: { type: "string", enum: [...orders], default: "name", description: "Sort by name or starting price. Unknown prices sort last." },
    limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
    offset: { type: "integer", minimum: 0, maximum: Number.MAX_SAFE_INTEGER, default: 0 },
  } satisfies Record<keyof DirectoryQuery, object>,
  examples: [{ q: "ESP32", has_repo: true, limit: 3 }, { id: "m5stack-sticks3" }, { has_lesson: true }, { has_lesson: true, has_build: false }],
};

function fold(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase();
}

function compact(value: string): string {
  return fold(value).replace(/[\s()_.‐‑–-]+/gu, "");
}

const aliases = new Map(featureTerms().map(([term, key]) => [compact(term), compact(key)]));
aliases.set("タッチ", "touch");
aliases.set("タッチパネル", "touchscreen");

function featureTerm(value: string): string {
  const key = compact(value);
  return aliases.get(key) ?? key;
}

function priceOrder(a: DirectoryEntry, b: DirectoryEntry, sort: DirectoryQuery["sort"]) {
  if (sort === "name" || a.priceUsd === b.priceUsd) return 0;
  if (a.priceUsd === null) return 1;
  if (b.priceUsd === null) return -1;
  return (a.priceUsd - b.priceUsd) * (sort === "price_desc" ? -1 : 1);
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

function byName(a: DirectoryEntry, b: DirectoryEntry): number {
  return collator.compare(a.name, b.name) || a.id.localeCompare(b.id, "en");
}

function directorySummary(entry: DirectoryEntry) {
  const base = DIRECTORY_ORIGIN + "/api/directory/" + encodeURIComponent(entry.id);
  // A local illustration can offer practice even without a supported build.
  const activity = lessonForDevice(entry.id);
  return {
    id: entry.id, name: entry.name, brand: entry.brand, category: entry.category, form: entry.form,
    chip: entry.chip, features: entry.features,
    price_usd: entry.priceUsd, price_max_usd: entry.priceMaxUsd, price_kind: entry.priceKind,
    checked: entry.checked, support: entry.support,
    has_repo: entry.repos.length > 0, has_build: entry.support === "build",
    has_model: entry.hasModel, has_exploded: entry.hasExploded,
    has_rotation: !!entry.urls.rotation, has_lesson: !!activity,
    urls: {
      profile: entry.urls.profile, profile_ja: entry.urls.profileJa,
      lesson: activity?.page_url ?? null, lesson_ja: activity?.page_url_ja ?? null,
      comparison: DIRECTORY_ORIGIN + "/api/directory/compare?ids=" + encodeURIComponent(entry.id),
      json: base + ".json", markdown: base + ".md", resource: "hackshop://directory/" + entry.id,
    },
  };
}

const EVIDENCE_NOTE = "A repository link does not verify license or device compatibility. Models and build plans are not physical test evidence. Check exact revisions, warnings and backup instructions before any hardware changes.";
export const DIRECTORY_NOTE = "Reference entries have no Hackshop build plan. " + EVIDENCE_NOTE;
const evidenceNote = (entry: DirectoryEntry) => entry.support === "reference" ? DIRECTORY_NOTE : EVIDENCE_NOTE;

function directoryExample(entry: DirectoryEntry) {
  if (entry.support !== "build") return null;
  const id = checkExample(entry.id);
  if (!id) return null;
  const { en, ja, kind, href } = examples[id];
  const note = exampleNote(id);
  return {
    id, kind, label: { en, ja }, ...(note ? { note } : {}),
    page_url: DIRECTORY_ORIGIN + href,
    page_url_ja: DIRECTORY_ORIGIN + "/ja" + href,
  };
}

export function directoryDetail(entry: DirectoryEntry) {
  const summary = directorySummary(entry);
  return {
    ...summary, summary: entry.summary, first_step: entry.firstStep,
    model_check: directoryModelCheck(entry, findDirectoryEntry),
    first_example: directoryExample(entry),
    lesson: summary.has_lesson ? lessonForDevice(entry.id) : null,
    lesson_evidence: summary.has_lesson ? lessonEvidence(entry.id) ?? null : null,
    model_credit: entry.modelCredit ?? null,
    diagram: entry.diagram ? {
      ...entry.diagram,
      usage: "Illustration only. Numbers match the drawing key. They do not indicate disassembly order. Never use this drawing for fabrication.",
      parts: entry.diagram.parts.map(part => ({
        ...part, drawing: entry.urls.drawing + "=" + part.id,
        drawing_ja: DIRECTORY_ORIGIN + "/ja/models/" + entry.id + "#drawing=" + part.id,
      })),
    } : null,
    official: entry.official, docs: entry.docs, repos: entry.repos, price_source: entry.priceSource,
    urls: {
      ...summary.urls,
      image: DIRECTORY_ORIGIN + (entry.support === "build"
        ? "/renders/" + entry.id + "/poster.webp" : "/directory-art/" + entry.id + ".svg"),
      gallery: entry.urls.gallery, model: entry.urls.model, exploded: entry.urls.exploded,
      rotation: entry.urls.rotation,
      drawing: entry.urls.drawing, build: entry.urls.build, plan: entry.urls.plan,
    },
    evidence_note: evidenceNote(entry),
  };
}

export function findDirectoryEntry(id: string): DirectoryEntry | undefined {
  return directoryEntries().find((entry) => entry.id === id);
}

export function searchDirectory(input: DirectoryQuery, entries = directoryEntries()) {
  const { brand, form, category, chip, feature, price_min, price_max, sort, limit, offset } = input;
  const hasRepo = input.has_repo ?? input.has_repository;
  const required = feature?.split(",").map(featureTerm) ?? [];
  const query = fold(input.q ?? input.query ?? "")
    .replace(/ラズベリーパイ|ラズパイ|\brpi(?=\b|\d|zero)/g, "raspberry pi")
    .replace(/ゼロ/g, "zero").replace(/モデル/g, "model")
    .replace(/\bhat\+\s+2\b/g, "hat+2");
  // Keep a bare "Zero" useful for other makers. Explicit Pi models must
  // match the same board as setup, even if other devices mention the host.
  const pi = query === "zero" ? undefined : raspberryPiModel(query);
  const orderIds = lessonSearchIds(query);
  const aliasId = aliasIds.get(query);
  const previous = earlierStickC(query);
  const terms = query.split(/\s+/u).filter(Boolean);
  const decimals = decimalModels(query);
  const filtered = previous ? [] : entries.filter((entry) => {
    if (input.id !== undefined && entry.id !== input.id) return false;
    // A complete product name such as "myCobot 280 Pi 2023" takes priority.
    if (pi && (pi.status !== "supported" || pi.deviceId !== entry.id) && fold(entry.name) !== query && entry.id !== query) return false;
    if (entry.id === "anbernic-rg35xx" && isLaterRg35xx(query)) return false;
    if (orderIds && !orderIds.includes(entry.id)) return false;
    if (aliasId && entry.id !== aliasId) return false;
    if (brand && fold(brand) !== fold(entry.brand)) return false;
    if (category && fold(category) !== fold(entry.category)) return false;
    if (form && fold(form) !== fold(entry.form)) return false;
    if (chip && (!entry.chip || !compact(chip) || !compact(entry.chip).includes(compact(chip)))) return false;
    if (hasRepo !== undefined && (entry.repos.length > 0) !== hasRepo) return false;
    if (input.has_build !== undefined && (entry.support === "build") !== input.has_build) return false;
    if (input.has_model !== undefined && entry.hasModel !== input.has_model) return false;
    if (input.has_exploded !== undefined && entry.hasExploded !== input.has_exploded) return false;
    if (input.has_rotation !== undefined && !!entry.urls.rotation !== input.has_rotation) return false;
    if (input.has_lesson !== undefined && !!lessonPath(entry.id, "en") !== input.has_lesson) return false;
    if (price_min !== undefined && (entry.priceUsd === null || entry.priceUsd < price_min)) return false;
    if (price_max !== undefined && (entry.priceUsd === null || entry.priceUsd > price_max)) return false;
    if (!required.length && !terms.length) return true;
    const keys = new Set(entry.features.map(featureTerm));
    if (!required.every((key) => keys.has(key))) return false;
    if (!terms.length || orderIds) return true;
    const fields = [
      entry.id, entry.name, entry.brand, entry.form, formKeywords[entry.form], entry.category, entry.chip ?? "",
      boardSlug(entry.id) ? "muse" : "", ...(modelAliases[entry.id] ?? []), ...entry.features, entry.summary.en, entry.summary.ja,
    ];
    if (decimals.length) {
      const labels = fields.flatMap(decimalModels);
      if (!decimals.every(label => labels.includes(label))) return false;
    }
    const haystack = fields.map(compact).join("\n");
    return terms.every((term) => keys.has(featureTerm(term)) || haystack.includes(compact(term) || term));
  });
  filtered.sort((a, b) => priceOrder(a, b, sort) || byName(a, b));
  const matches = filtered.slice(offset, offset + limit).map(input.id ? directoryDetail : directorySummary);
  return {
    total: filtered.length, offset, limit, next_offset: offset + limit < filtered.length ? offset + limit : null,
    currency: "USD", matches,
    evidence_note: previous
      ? `${previous.model} (${previous.code}) has no Hackshop plan. Do not use Plus2 settings. M5Stack · ${previous.en} · 日本語 ${previous.ja}`
      : input.id && filtered[0] ? evidenceNote(filtered[0]) : DIRECTORY_NOTE,
  };
}
