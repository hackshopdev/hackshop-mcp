// Parser and validator for hackshop-kit/1 (public/kits/format.md). Client
// safe: the /kits/new form runs it live, and the API runs it again before
// storing anything. Errors name the field and say what to change.

import { parseDocument } from "yaml";
import { z } from "zod";
import { lintKitText } from "./lint";
import {
  KIT_CATEGORIES,
  KIT_DIFFICULTIES,
  KIT_FORMAT,
  KIT_LIMITS as L,
  KIT_SECTIONS,
  KIT_STATUSES,
  type Kit,
  type KitHeader,
  type KitIssue,
  type KitParseResult,
  type KitSection,
} from "./types";

const PART_ID = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const FREE_NODE = /^[A-Za-z0-9][A-Za-z0-9 .&+'()-]*$/;

const text = (min: number, max: number, what: string) =>
  z.string({
    required_error: `Add ${what}.`,
    invalid_type_error: `Write ${what} as text.`,
  })
    .trim()
    .min(min, min <= 1 ? `Add ${what}.` : `Make ${what} at least ${min} characters.`)
    .max(max, `Keep ${what} to ${max} characters or fewer.`)
    .refine((value) => !/[\r\n]/.test(value), `Keep ${what} on one line.`);

export function isKitWebLink(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const httpUrl = (what: string) =>
  z.string({ invalid_type_error: `Write ${what} as a web address.` })
    .trim()
    .max(L.urlMax, `Keep ${what} to ${L.urlMax} characters or fewer.`)
    .refine(isKitWebLink, `Make ${what} a full web address that starts with https:// (or http://).`);

const money = (what: string) =>
  z.number({
    required_error: `Add ${what}.`,
    invalid_type_error: `Write ${what} as a number of US dollars, like 25 (no $ sign).`,
  })
    .finite()
    .min(0, `${what} can't be negative.`)
    .max(L.priceMax, `${what} looks too high.`);

const enumOf = <T extends readonly [string, ...string[]]>(values: T, what: string) =>
  z.enum(values, {
    errorMap: () => ({ message: `Set ${what} to one of: ${values.join(", ")}.` }),
  });

const PartSchema = z.object({
  id: z.string({ required_error: "Add an id, a short slug like \"projector\"." })
    .trim()
    .max(L.partIdMax, `Keep the id to ${L.partIdMax} characters or fewer.`)
    .regex(PART_ID, "Use only lowercase letters, numbers and dashes in the id, like \"usb-cable\"."),
  name: text(2, L.nameMax, "the part name"),
  qty: z.number({
    required_error: "Add qty, how many to buy.",
    invalid_type_error: "Write qty as a whole number, like 1.",
  }).int("Write qty as a whole number, like 1.").min(1, "qty must be at least 1.").max(L.qtyMax, "qty looks too high."),
  price_usd: money("price_usd").optional(),
  url: httpUrl("the part url").optional(),
  role: text(3, L.textMax, "the part's role (what it does in this kit)"),
  optional: z.boolean({ invalid_type_error: "Set optional to true or false." }).default(false),
}).strip();

const AccountSchema = z.object({
  name: text(2, L.nameMax, "the account name"),
  cost: text(1, L.accountCostMax, "what the account costs (for example \"Free\" or \"Pay as you go\")"),
  purpose: text(3, L.textMax, "what the account is for"),
  url: httpUrl("the account url").optional(),
}).strip();

const SoftwareSchema = z.object({
  name: text(2, L.nameMax, "the software name"),
  url: httpUrl("the software url").optional(),
}).strip();

const ConnectionSchema = z.object({
  from: text(1, L.partIdMax, "where the connection starts (a part id)"),
  to: text(1, L.partIdMax, "where the connection ends (a part id)"),
  via: text(1, L.viaMax, "how they connect (for example \"USB-C\")").optional(),
}).strip();

export const KitHeaderSchema = z.object({
  format: z.literal(KIT_FORMAT, {
    errorMap: () => ({ message: `Set format to ${KIT_FORMAT}.` }),
  }),
  title: text(L.titleMin, L.titleMax, "the title"),
  summary: text(L.summaryMin, L.summaryMax, "the summary"),
  category: enumOf(KIT_CATEGORIES, "category"),
  difficulty: enumOf(KIT_DIFFICULTIES, "difficulty"),
  build_time: text(1, L.buildTimeMax, "build_time (for example \"1 weekend\")"),
  status: enumOf(KIT_STATUSES, "status"),
  made_by: text(1, L.madeByMax, "made_by").optional(),
  cost_usd: z.object({
    min: money("cost_usd.min"),
    max: money("cost_usd.max"),
  }, {
    required_error: "Add cost_usd, like { min: 50, max: 80 }.",
    invalid_type_error: "Write cost_usd like { min: 50, max: 80 }.",
  }).strip().refine((cost) => cost.min <= cost.max, {
    message: "cost_usd.min must not be more than cost_usd.max.",
    path: ["max"],
  }),
  source_url: httpUrl("source_url").optional(),
  parts: z.array(PartSchema, {
    required_error: "Add parts: at least one physical thing to buy.",
    invalid_type_error: "Write parts as a list (each item starts with \"- id:\").",
  })
    .min(L.partsMin, "Add at least one part.")
    .max(L.partsMax, `Keep parts to ${L.partsMax} items or fewer.`),
  accounts: z.array(AccountSchema, { invalid_type_error: "Write accounts as a list." })
    .max(L.accountsMax, `Keep accounts to ${L.accountsMax} or fewer.`)
    .default([]),
  software: z.array(SoftwareSchema, { invalid_type_error: "Write software as a list." })
    .max(L.softwareMax, `Keep software to ${L.softwareMax} items or fewer.`)
    .default([]),
  connections: z.array(ConnectionSchema, { invalid_type_error: "Write connections as a list." })
    .max(L.connectionsMax, `Keep connections to ${L.connectionsMax} or fewer.`)
    .default([]),
}).strip();

function pathLabel(path: ReadonlyArray<string | number>): string {
  let out = "";
  for (const key of path) {
    out += typeof key === "number" ? `[${key}]` : out ? `.${key}` : key;
  }
  return out || "header";
}

/** Strip a ``` fence wrapped around the whole paste (agents reply in one code block). */
export function unwrapKitPaste(raw: string): string {
  let textIn = raw.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const trimmed = textIn.trim();
  const fenced = /^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n\1\s*$/.exec(trimmed);
  if (fenced && fenced[2]?.trimStart().startsWith("---")) textIn = fenced[2];
  return textIn.trim() + "\n";
}

interface Split {
  header: string;
  body: string;
  bodyStartLine: number;
}

function splitFrontMatter(textIn: string): Split | KitIssue {
  const lines = textIn.split("\n");
  if (lines[0]?.trim() !== "---") {
    return { field: "header", line: 1, message: "Start the kit with a line of three dashes (---), then the YAML header." };
  }
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end < 0) {
    return { field: "header", message: "Close the YAML header with a second line of three dashes (---)." };
  }
  return {
    header: lines.slice(1, end).join("\n"),
    body: lines.slice(end + 1).join("\n"),
    bodyStartLine: end + 2,
  };
}

/** `key:` with nothing after it is YAML null; treat it as "not given". */
function dropNullFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropNullFields);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([, entry]) => entry !== null)
      .map(([key, entry]) => [key, dropNullFields(entry)]),
  );
}

function parseHeader(source: string, issues: KitIssue[]): KitHeader | null {
  if (source.length > L.headerChars) {
    issues.push({ field: "header", message: `Keep the YAML header under ${L.headerChars.toLocaleString("en-US")} characters.` });
    return null;
  }
  const doc = parseDocument(source, { schema: "core", uniqueKeys: true, prettyErrors: false });
  if (doc.errors.length > 0) {
    for (const error of doc.errors.slice(0, 5)) {
      const line = error.linePos?.[0]?.line;
      issues.push({
        field: "header",
        ...(line ? { line: line + 1 } : {}),
        message: `The YAML header doesn't parse${line ? ` near line ${line + 1}` : ""}: ${error.message.split("\n")[0]}`,
      });
    }
    return null;
  }
  const value = doc.toJS({ maxAliasCount: 20 }) as unknown;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    issues.push({ field: "header", message: "The YAML header must be a list of fields like \"title: ...\"." });
    return null;
  }
  const parsed = KitHeaderSchema.safeParse(dropNullFields(value));
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      issues.push({ field: pathLabel(issue.path), message: issue.message });
    }
    return null;
  }
  const header = parsed.data as KitHeader;
  checkHeaderRefs(header, issues);
  return header;
}

function checkHeaderRefs(header: KitHeader, issues: KitIssue[]) {
  const ids = new Map<string, number>();
  header.parts.forEach((part, index) => {
    const first = ids.get(part.id);
    if (first !== undefined) {
      issues.push({
        field: `parts[${index}].id`,
        message: `The id "${part.id}" is already used by parts[${first}]. Give each part its own id.`,
      });
    } else {
      ids.set(part.id, index);
    }
  });
  header.connections.forEach((connection, index) => {
    for (const end of ["from", "to"] as const) {
      const value = connection[end];
      if (ids.has(value)) continue;
      if (value.length > L.freeNodeMax || !FREE_NODE.test(value) || /:\/\/|www\./i.test(value)) {
        issues.push({
          field: `connections[${index}].${end}`,
          message: `"${value.slice(0, 40)}" isn't a part id. Use a part id from parts, or a short name (up to ${L.freeNodeMax} letters) for something outside the kit, like wifi or phone.`,
        });
      }
    }
    if (connection.from === connection.to) {
      issues.push({ field: `connections[${index}]`, message: "A connection needs two different ends." });
    }
  });
}

const HTML_TAG = /<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>|<!--|<!\[CDATA\[|<\?/;

/** Body text with code blocks and inline code blanked out (same line count). */
function withoutCode(body: string): string {
  return body
    .replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, (block) => block.replace(/[^\n]/g, " "))
    .replace(/`[^`\n]*`/g, (span) => " ".repeat(span.length));
}

function checkBodyMarkup(body: string, bodyStartLine: number, issues: KitIssue[]) {
  const plain = withoutCode(body).split("\n");
  plain.forEach((line, index) => {
    const lineNo = bodyStartLine + index;
    if (HTML_TAG.test(line)) {
      issues.push({ field: "body", line: lineNo, message: `Line ${lineNo}: Use plain Markdown. HTML tags aren't allowed in a kit.` });
    }
    if (/!\[[^\]]*\]\(/.test(line)) {
      issues.push({ field: "body", line: lineNo, message: `Line ${lineNo}: Remove the image. Kits are text only.` });
    }
    for (const match of line.matchAll(/\]\(\s*<?([^)\s>]+)/g)) {
      const target = match[1] ?? "";
      if (target.startsWith("#")) continue;
      if (!/^https?:\/\//i.test(target)) {
        issues.push({ field: "body", line: lineNo, message: `Line ${lineNo}: Links must start with https:// (or http://).` });
      }
    }
    if (/\b(?:javascript|vbscript|data):/i.test(line)) {
      issues.push({ field: "body", line: lineNo, message: `Line ${lineNo}: Remove the script link. Kits are plain Markdown.` });
    }
  });
}

function normalizeHeading(heading: string): string {
  return heading.replace(/[*_`]/g, "").replace(/\s+/g, " ").replace(/[:.]$/, "").trim().toLowerCase();
}

function splitSections(body: string, bodyStartLine: number, issues: KitIssue[]): KitSection[] {
  const lines = body.split("\n");
  const sections: Array<KitSection & { line: number }> = [];
  let current: { heading: string; line: number; lines: string[] } | null = null;
  let inFence: string | null = null;
  lines.forEach((line, index) => {
    const fence = /^(`{3,}|~{3,})/.exec(line.trim());
    if (fence) {
      if (!inFence) inFence = fence[1]!.slice(0, 3);
      else if (line.trim().startsWith(inFence)) inFence = null;
    }
    const heading = !inFence && /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading && !line.startsWith("###")) {
      if (current) sections.push({ heading: current.heading, markdown: current.lines.join("\n").trim(), line: current.line });
      current = { heading: heading[1]!.trim(), line: bodyStartLine + index, lines: [] };
      return;
    }
    if (current) {
      current.lines.push(line);
    } else if (line.trim() && !/^#\s+\S/.test(line)) {
      issues.push({
        field: "body",
        line: bodyStartLine + index,
        message: `Line ${bodyStartLine + index}: Put this text under a ## section. The body starts with "## What it does".`,
      });
    }
  });
  if (current) {
    const last = current as { heading: string; line: number; lines: string[] };
    sections.push({ heading: last.heading, markdown: last.lines.join("\n").trim(), line: last.line });
  }

  const known = KIT_SECTIONS.map((section) => normalizeHeading(section.heading));
  let lastIndex = -1;
  const seen = new Set<number>();
  for (const section of sections) {
    const index = known.indexOf(normalizeHeading(section.heading));
    if (index < 0) {
      issues.push({
        field: section.heading,
        line: section.line,
        message: `Line ${section.line}: "## ${section.heading}" isn't a kit section. Use: ${KIT_SECTIONS.map((s) => s.heading).join(", ")}. Put other notes under ### inside one of them.`,
      });
      continue;
    }
    if (seen.has(index)) {
      issues.push({ field: section.heading, line: section.line, message: `Line ${section.line}: "## ${section.heading}" appears twice. Merge them.` });
      continue;
    }
    if (index < lastIndex) {
      issues.push({
        field: section.heading,
        line: section.line,
        message: `Line ${section.line}: Move "## ${section.heading}" before "## ${KIT_SECTIONS[lastIndex]!.heading}". Sections go in this order: ${KIT_SECTIONS.map((s) => s.heading).join(", ")}.`,
      });
    }
    seen.add(index);
    lastIndex = Math.max(lastIndex, index);
    section.heading = KIT_SECTIONS[index]!.heading;
    if (!section.markdown) {
      issues.push({ field: section.heading, line: section.line, message: `Line ${section.line}: "## ${section.heading}" is empty. Add its text.` });
    }
  }
  KIT_SECTIONS.forEach((section, index) => {
    if (section.required && !seen.has(index)) {
      issues.push({ field: section.heading, message: `Add a "## ${section.heading}" section.` });
    }
  });
  return sections.map(({ heading, markdown }) => ({ heading, markdown }));
}

export function isKitStepLine(line: string): boolean {
  return /^\d{1,3}[.)]\s+/.test(line);
}

function checkSteps(sections: KitSection[], issues: KitIssue[]) {
  const steps = sections.find((section) => section.heading === "Steps");
  if (!steps || !steps.markdown) return;
  const items: string[] = [];
  for (const line of steps.markdown.split("\n")) {
    if (isKitStepLine(line)) items.push(line);
    else if (items.length > 0) items[items.length - 1] += `\n${line}`;
  }
  if (items.length === 0) {
    issues.push({ field: "Steps", message: "Write the steps as a numbered list: 1. **Name** what to do. Check: how to know it worked." });
    return;
  }
  items.forEach((item, index) => {
    const content = item.replace(/^\d{1,3}[.)]\s+/, "");
    if (!/^(\*\*|__)[^*_\n]{1,80}\1/.test(content.trim())) {
      issues.push({ field: "Steps", message: `Step ${index + 1}: Start with a bold short name, like **Flash the board**.` });
    }
    if (!/(^|\n|\s)(\*\*|_)?Check(\*\*|_)?:/.test(item)) {
      issues.push({ field: "Steps", message: `Step ${index + 1}: End with a line "Check: …" that says how to know it worked.` });
    }
  });
}

/** Parse and validate a pasted kit.md. Never throws. */
export function parseKit(raw: string): KitParseResult {
  if (typeof raw !== "string" || !raw.trim()) {
    return { ok: false, errors: [{ field: "kit", message: "Paste your kit.md first." }] };
  }
  const source = unwrapKitPaste(raw);
  if (source.length > L.kitChars) {
    return {
      ok: false,
      errors: [{ field: "kit", message: `Keep kit.md under ${L.kitChars.toLocaleString("en-US")} characters (this one has ${source.length.toLocaleString("en-US")}).` }],
    };
  }

  const issues: KitIssue[] = [];
  const split = splitFrontMatter(source);
  if ("message" in split) return { ok: false, errors: [split, ...lintKitText(source)] };

  const header = parseHeader(split.header, issues);
  checkBodyMarkup(split.body, split.bodyStartLine, issues);
  const sections = splitSections(split.body, split.bodyStartLine, issues);
  checkSteps(sections, issues);
  // Line numbers from the lint are positions in the unwrapped text.
  issues.push(...lintKitText(source));

  if (issues.length > 0 || !header) {
    return { ok: false, errors: issues.length > 0 ? issues : [{ field: "header", message: "Check the YAML header." }] };
  }
  const kit: Kit = { header, body: split.body.trim(), sections };
  return { ok: true, kit };
}

/** Sum of qty × price for the parts that list a price. */
export function partsTotal(kit: Pick<Kit, "header">): { required: number; optional: number; unpriced: number } {
  let required = 0;
  let optional = 0;
  let unpriced = 0;
  for (const part of kit.header.parts) {
    if (part.price_usd === undefined) {
      unpriced += 1;
      continue;
    }
    const line = part.price_usd * part.qty;
    if (part.optional) optional += line;
    else required += line;
  }
  return { required: Math.round(required * 100) / 100, optional: Math.round(optional * 100) / 100, unpriced };
}

export function kitSection(kit: Kit, heading: string): KitSection | null {
  return kit.sections.find((section) => section.heading === heading) ?? null;
}

/** URL slug from a title: lowercase words joined by dashes, max 60 chars. */
export function slugifyTitle(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  return slug || "kit";
}

export const KIT_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;

type KitFileResult =
  | { ok: true; text: string }
  | { ok: false; error: "format" | "empty" | "too_large" | "read" };

/** A local alternative to paste. Decode only a bounded UTF-8 Markdown document. */
export async function readKitFile(file: File): Promise<KitFileResult> {
  if (!/\.(?:md|markdown)$/i.test(file.name)) return { ok: false, error: "format" };
  if (file.size > L.kitChars * 4) return { ok: false, error: "too_large" };
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    return { ok: false, error: "read" };
  }
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (text.includes("\u0000")) return { ok: false, error: "format" };
    if (!text.trim()) return { ok: false, error: "empty" };
    if (text.length > L.kitChars) return { ok: false, error: "too_large" };
    return { ok: true, text };
  } catch {
    return { ok: false, error: "format" };
  }
}
