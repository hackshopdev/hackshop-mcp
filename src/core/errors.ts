import { z } from "zod";
import { NEED_VALUES } from "./types.js";

const FIELD_LABELS: Record<string, string> = {
  idea: "`idea`",
  limit: "`limit`",
  needs: "`needs`",
  platform: "`platform`",
  budget_usd: "`budget_usd`",
  owned_device_ids: "`owned_device_ids`",
  device_id: "`device_id`",
  device_name: "`device_name`",
  size: "`size`",
  answers: "`answers`",
  use_case: "`use_case`",
};

/** Machine-readable reason attached to every core tool error. */
export const CORE_ERROR_KINDS = [
  "unknown_tool",
  "npm_only_tool",
  "invalid_input",
  "ambiguous_device",
  "unknown_device",
] as const;

export type CoreErrorKind = (typeof CORE_ERROR_KINDS)[number];

/** Short stable code per input problem. Safe to log: never holds caller text. */
export const INPUT_ISSUE_CODES = [
  "missing",
  "null_value",
  "wrong_type",
  "bad_enum",
  "bad_format",
  "too_short",
  "too_long",
  "too_small",
  "too_big",
  "unknown_key",
  "near_miss_key",
  "other",
] as const;

export type InputIssueCode = (typeof INPUT_ISSUE_CODES)[number];

/**
 * Generic key names callers often send instead of a tool's real field. Together
 * with the field names of the core tools, this is the only vocabulary that may
 * appear in `misnamed_keys`.
 */
export const INPUT_KEY_ALIASES: readonly string[] = ["device", "name", "id", "query", "board", "model"];

/** Keys that mean the same kind of thing; used to point a wrong key at the right field. */
const KEY_FAMILIES: readonly (readonly string[])[] = [
  ["device_id", "device_name", "device", "board", "model", "name", "id"],
  ["playbook_id", "id", "name"],
  ["idea", "query"],
];

const MAX_REPORTED_FIELDS = 8;

/** What an input error needs to know about a tool; built from its JSON schema. */
export interface ToolInputShape {
  name: string;
  /** Top-level field names. */
  properties: readonly string[];
  /** Field names inside each object-typed top-level field. */
  nested: Readonly<Record<string, readonly string[]>>;
  required: readonly string[];
  example?: Record<string, unknown>;
  /** Field names of every core tool plus INPUT_KEY_ALIASES. */
  vocabulary: ReadonlySet<string>;
}

export interface InputErrorDetails {
  text: string;
  invalid_fields: string[];
  issue_codes: InputIssueCode[];
  misnamed_keys?: string[];
  required: string[];
  example?: Record<string, unknown>;
}

export function formatInputError(toolName: string, zodError: z.ZodError): string {
  return zodError.issues
    .map((issue) => formatIssue(issue))
    .join(" ");
}

/**
 * Explain a failed input parse: the per-issue sentences, what the tool needs
 * and one working example. The structured parts hold only names from the
 * tool schemas and fixed codes, so they are safe to log.
 */
export function describeInputError(
  shape: ToolInputShape,
  zodError: z.ZodError,
  args: unknown,
): InputErrorDetails {
  const invalidFields = unique(
    zodError.issues.map((issue) => {
      const first = issue.path[0];
      return typeof first === "string" && shape.properties.includes(first) ? first : "input";
    }),
  ).slice(0, MAX_REPORTED_FIELDS);

  const codes: InputIssueCode[] = zodError.issues.map(issueCode);
  const sentKeys = isPlainObject(args) ? Object.keys(args) : [];
  const unknownKeys = sentKeys.filter((key) => !shape.properties.includes(key));
  if (unknownKeys.length > 0) codes.push("unknown_key");

  const missing = (field: string) => !sentKeys.includes(field);
  const hints: string[] = [];
  const misnamed: string[] = [];
  let nearMiss = false;

  for (const key of unknownKeys) {
    const nearField = shape.properties.find(
      (field) => missing(field) && squash(field) === squash(key),
    );
    if (nearField) {
      // The sent key is caller text, so name only the field it should have been.
      nearMiss = true;
      hints.push(`Did you mean \`${nearField}\`?`);
      continue;
    }
    if (!shape.vocabulary.has(key)) continue;
    misnamed.push(key);
    const parent = Object.keys(shape.nested).find((field) => shape.nested[field]?.includes(key));
    if (parent) {
      hints.push(`\`${key}\` belongs inside \`${parent}\`.`);
      continue;
    }
    const target = familyTarget(shape, key, missing);
    if (target) hints.push(`Did you mean \`${target}\` instead of \`${key}\`?`);
  }
  if (nearMiss) codes.push("near_miss_key");

  const sentences = [formatInputError(shape.name, zodError), ...unique(hints).slice(0, 3)];
  // "`x` is required." already names a field; list the required set only when that leaves a gap.
  const reportedMissing = new Set(
    zodError.issues
      .filter((issue) => issue.path.length === 1 && issueCode(issue) === "missing")
      .map((issue) => String(issue.path[0])),
  );
  if (shape.properties.length === 0) {
    sentences.push(`${shape.name} takes no input.`);
  } else if (shape.required.length === 0) {
    sentences.push(`All ${shape.name} fields are optional.`);
  } else if (!shape.required.every((field) => reportedMissing.has(field))) {
    sentences.push(`${shape.name} requires ${shape.required.map((field) => `\`${field}\``).join(", ")}.`);
  }
  if (shape.example) sentences.push(`Example arguments: ${JSON.stringify(shape.example)}`);

  const misnamedKeys = unique(misnamed).sort().slice(0, MAX_REPORTED_FIELDS);
  return {
    text: sentences.join(" "),
    invalid_fields: invalidFields,
    // Listed order, so the same set of problems always reads the same.
    issue_codes: INPUT_ISSUE_CODES.filter((code) => codes.includes(code)),
    ...(misnamedKeys.length > 0 ? { misnamed_keys: misnamedKeys } : {}),
    required: [...shape.required],
    ...(shape.example ? { example: shape.example } : {}),
  };
}

function issueCode(issue: z.ZodIssue): InputIssueCode {
  if (issue.code === "invalid_type") {
    if (issue.received === "undefined") return "missing";
    if (issue.received === "null") return "null_value";
    return "wrong_type";
  }
  if (issue.code === "invalid_enum_value" || issue.code === "invalid_literal") return "bad_enum";
  if (issue.code === "invalid_string" || issue.code === "invalid_date") return "bad_format";
  if (issue.code === "too_small") return issue.type === "number" || issue.type === "bigint" ? "too_small" : "too_short";
  if (issue.code === "too_big") return issue.type === "number" || issue.type === "bigint" ? "too_big" : "too_long";
  if (issue.code === "unrecognized_keys") return "unknown_key";
  return "other";
}

/** The tool's own field a wrong-but-recognizable key most likely stands for. */
function familyTarget(
  shape: ToolInputShape,
  key: string,
  missing: (field: string) => boolean,
): string | undefined {
  const related = unique(
    KEY_FAMILIES.filter((family) => family.includes(key)).flat(),
  ).filter((field) => field !== key && shape.properties.includes(field) && missing(field));
  // Only an unsent required field is an obvious target, unless nothing is required.
  const candidates = shape.required.length > 0
    ? related.filter((field) => shape.required.includes(field))
    : related;
  return candidates.length === 1 ? candidates[0] : undefined;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function squash(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function formatIssue(issue: z.ZodIssue): string {
  const path = issue.path.map(String);
  const field = fieldLabel(path);

  if (issue.code === "invalid_enum_value") {
    const options = issue.options.map(String);
    return `${field} must be one of: ${options.join(", ")} (got ${JSON.stringify(issue.received)}).`;
  }

  if (issue.code === "too_small") {
    if (issue.type === "string") {
      return `${field} must be at least ${issue.minimum} characters.`;
    }
    if (issue.type === "number") {
      return issue.inclusive
        ? `${field} must be at least ${issue.minimum}.`
        : `${field} must be greater than ${issue.minimum}.`;
    }
    if (issue.type === "array") {
      return `${field} must include at least ${issue.minimum} item${issue.minimum === 1 ? "" : "s"}.`;
    }
  }

  if (issue.code === "too_big") {
    if (issue.type === "string") {
      return `${field} must be at most ${issue.maximum} characters.`;
    }
    if (issue.type === "number") {
      return issue.inclusive
        ? `${field} must be at most ${issue.maximum}.`
        : `${field} must be less than ${issue.maximum}.`;
    }
    if (issue.type === "array") {
      return `${field} must include at most ${issue.maximum} items.`;
    }
  }

  if (issue.code === "invalid_type") {
    if (issue.received === "undefined") return `${field} is required.`;
    return `${field} must be ${issue.expected}.`;
  }

  if (issue.code === "unrecognized_keys") {
    return `${field} has unknown key${issue.keys.length === 1 ? "" : "s"}: ${issue.keys.join(", ")}.`;
  }

  if (issue.code === "invalid_union") {
    return `${field} doesn't match any allowed shape.`;
  }

  if (issue.code === "custom") {
    return `${field} ${issue.message}.`;
  }

  if (path[0] === "needs") {
    return `${field} must be one of: ${NEED_VALUES.join(", ")}.`;
  }

  return `${field} is invalid: ${issue.message}.`;
}

function fieldLabel(path: string[]): string {
  if (path.length === 0) return "input";
  const [first, ...rest] = path;
  if (!first) return "input";
  const base = FIELD_LABELS[first] ?? `\`${first}\``;
  if (rest.length === 0) return base;
  return `\`${[first, ...rest].join(".").replace(/\.(\d+)/g, "[$1]")}\``;
}
