import { z } from "zod";
import { CARDPUTER_IDS, cardputerFamily, decimalModels, isLaterRg35xx, lessonOrderLabel } from "./directory-terms.js";
import { directoryReference, referenceNotice } from "./directory-reference.js";
import { directoryEntries } from "./directory.js";
import {
  BOARD_SLUGS,
  EBAY_QUERIES,
  amazonQueryFor,
  boardSlug,
  deviceIdForSlug,
} from "../build-plan/buy-links.js";
import { buildUrls } from "../build-plan/index.js";
import { aiBoardsInIdea, DEVICE_NICKNAMES, piGuidance, piNotice, raspberryPiModel, type UnresolvedPi } from "./device-names.js";
import { buildLinks } from "./links.js";
import { applyBrickRiskSafety } from "./safety.js";
import type {
  AgentPlatform,
  CoreContext,
  DeviceEntry,
  DeviceLinks,
  Platform,
  PlatformBoard,
  Printable,
} from "./types.js";

export const assessHackabilityInput = z.preprocess(
  (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
    const obj = raw as Record<string, unknown>;
    if (typeof obj.device_name === "string" && obj.device_name.trim().length > 0) return obj;
    const fallback = obj.device_id ?? obj.device ?? obj.board ?? obj.slug ?? obj.name ?? obj.query;
    if (typeof fallback === "string" && fallback.trim().length > 0) {
      return { ...obj, device_name: fallback };
    }
    return obj;
  },
  z.object({
    device_name: z.string().trim().min(1).max(200),
  }),
);

export type AssessInput = z.infer<typeof assessHackabilityInput>;

export interface DeviceSuggestion {
  device_id: string;
  name: string;
  slug?: string;
}

type RevisionHint = { text: string; try_instead: string };
export type DeviceResolution =
  | {
    status: "matched";
    device: DeviceEntry;
    matched_by: "id" | "slug" | "name" | "substring" | "fuzzy";
  }
  | {
    status: "ambiguous";
    revision?: RevisionHint;
    candidates: DeviceSuggestion[];
    pi?: UnresolvedPi;
  }
  | {
    status: "not_found";
    revision?: RevisionHint;
    reference_id?: string;
    candidates: DeviceSuggestion[];
    pi?: UnresolvedPi;
  };

export interface AssessOutput {
  found: boolean;
  device?: {
    id: string;
    name: string;
    category: string;
    hackable: boolean;
    hack_difficulty: number;
    brick_risk: number | null;
    brick_risk_label: string;
    brick_risk_disclaimer: string | null;
    firmware_links: string[];
    firmware_playbooks: Array<{
      id: string;
      title: string;
      intervention: string;
      compatibility: string;
      last_verified: string;
    }>;
    community_size: string;
    last_verified: string;
    notes: string;
    links: DeviceLinks;
    build_page_url: string;
    agent_platforms: AgentPlatform[];
    physical: DeviceEntry["physical"] | null;
    printables: Printable[];
    next_steps: string[];
  };
  did_you_mean?: DeviceSuggestion[];
  /** Reverse-engineering examples that name the device when the catalog doesn't have it. */
  related_examples?: Array<{ id: string; title: string }>;
  message?: string;
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 0);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const curr = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (curr[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    prev = curr;
  }
  return prev[b.length] ?? Math.max(a.length, b.length);
}

function toSuggestion(device: Pick<DeviceEntry, "id" | "name">): DeviceSuggestion {
  const slug = boardSlug(device.id);
  return {
    device_id: device.id,
    name: device.name,
    ...(slug && slug !== device.id ? { slug } : {}),
  };
}

function deviceKeys(device: DeviceEntry): string[] {
  const keys = [device.id, device.name];
  const slug = BOARD_SLUGS[device.id];
  if (slug) keys.push(slug);
  // Seller searches contain negative terms such as "-v1.1" and "-Plus".
  // Only use the positive model label for resolution.
  if (EBAY_QUERIES[device.id]) keys.push(amazonQueryFor(device.id, device.name));
  keys.push(...(DEVICE_NICKNAMES[device.id] ?? []));
  return keys;
}

function sortBySpecificity(devices: DeviceEntry[]): DeviceEntry[] {
  return [...devices].sort((a, b) => {
    const la = norm(a.name).length;
    const lb = norm(b.name).length;
    if (la !== lb) return la - lb;
    if (a.name !== b.name) return a.name.localeCompare(b.name);
    return a.id.localeCompare(b.id);
  });
}

const COMMON_NAME_WORDS = new Set([
  "google", "amazon", "apple", "samsung", "philips", "seeed", "espressif", "waveshare", "m5stack", "raspberry",
  "home", "mini", "zero", "plus", "pro", "max", "nano", "smart", "gen", "generation", "board", "kit", "device",
  "esp32", "display", "touch", "wifi", "the", "with",
]);

function tokenMatches(queryToken: string, candidateTokens: string[]): boolean {
  return candidateTokens.some((candidate) =>
    candidate === queryToken || (queryToken.length >= 3 && candidate.includes(queryToken))
  );
}

/**
 * Resolve a user/LLM-supplied device identifier (canonical id, board slug,
 * display name, unambiguous substring/token set, or close fuzzy match) to a
 * catalog device, or return structured `did_you_mean` candidates.
 */
export function resolveDevice(
  query: string,
  catalog: DeviceEntry[],
): DeviceResolution {
  const trimmed = query.normalize("NFKC").trim().replace(/^(?:ラズベリーパイ|ラズパイ)/, "raspberry pi ");
  const lower = trimmed.toLowerCase();
  const reference = directoryReference(query);
  if (reference) return { status: "not_found", reference_id: reference.id, candidates: [] };
  // 1. Exact canonical device_id (case-insensitive).
  const exactId = catalog.find((device) => device.id.toLowerCase() === lower);
  if (exactId) return { status: "matched", device: exactId, matched_by: "id" };

  if (cardputerFamily(trimmed)) {
    return {
      status: "ambiguous", candidates: [],
      revision: {
        text: "Check the Cardputer order label. Only K132-ADV has a Hackshop plan. K132-V11 is a reference profile and uses its own target. Do not assume compatibility with other revisions.",
        try_instead: "compare_hardware " + JSON.stringify({ ids: CARDPUTER_IDS }),
      },
    };
  }
  const requested = lessonOrderLabel(trimmed);
  if (requested === null) {
    return {
      status: "not_found", candidates: [],
      revision: {
        text: "No exact match for this order label. Check the complete model and suffix before selecting firmware. Do not substitute a similar board.",
        try_instead: 'search_hardware {"brand":"M5Stack"}',
      },
    };
  }
  if (requested !== undefined) {
    const device = catalog.find(entry => entry.id === requested);
    if (device) return { status: "matched", device, matched_by: "name" };
    const record = directoryEntries().find(entry => entry.id === requested && entry.support === "reference");
    return { status: "not_found", ...(record ? { reference_id: record.id } : {}), candidates: [] };
  }
  const target = norm(trimmed);
  if (trimmed.length === 0 || target.length === 0) {
    return { status: "not_found", candidates: [] };
  }

  if (isLaterRg35xx(lower)) return { status: "not_found", candidates: [] };

  const pi = raspberryPiModel(trimmed);
  if (pi && pi.status !== "supported") {
    return { status: pi.status === "ambiguous" ? "ambiguous" : "not_found", candidates: [], pi };
  }
  if (pi) {
    const device = catalog.find(entry => entry.id === pi.deviceId);
    const accessories = aiBoardsInIdea(trimmed, catalog);
    if (device && accessories.length) {
      return { status: "ambiguous", candidates: [device, ...accessories].map(toSuggestion) };
    }
    return device ? { status: "matched", device, matched_by: "name" } : { status: "not_found", candidates: [] };
  }

  // 2. Exact board slug (e.g. sensecap-watcher, waveshare-amoled-1-75c, sticks3)
  //    or normalized slug match (e.g. "SenseCAP Watcher", "waveshare amoled 1.75c").
  const slugDeviceId = deviceIdForSlug(lower);
  if (slugDeviceId) {
    const bySlug = catalog.find((device) => device.id === slugDeviceId);
    if (bySlug) return { status: "matched", device: bySlug, matched_by: "slug" };
  }
  const decimals = decimalModels(trimmed);
  const matchesRevision = (device: { name: string }) => {
    const labels = decimalModels(device.name);
    return decimals.every(label => labels.includes(label));
  };
  if (decimals.length) catalog = catalog.filter(matchesRevision);
  const normSlugMatches = catalog.filter((device) => {
    const slug = BOARD_SLUGS[device.id];
    return slug !== undefined && norm(slug) === target;
  });
  if (normSlugMatches.length === 1) {
    return { status: "matched", device: normSlugMatches[0]!, matched_by: "slug" };
  }

  // 3. Exact normalized id, display name, or known short alias.
  const exactNameMatches = catalog.filter((device) =>
    deviceKeys(device).some((key) => norm(key) === target)
  );
  if (exactNameMatches.length === 1) {
    return { status: "matched", device: exactNameMatches[0]!, matched_by: "name" };
  }
  if (exactNameMatches.length > 1) {
    return {
      status: "ambiguous",
      candidates: sortBySpecificity(exactNameMatches).slice(0, 5).map(toSuggestion),
    };
  }

  // 4. Substring or all-tokens match across id, slug, display name, and alias.
  const queryTokens = tokenize(trimmed);
  if (target.length >= 2) {
    const matchesKeys = (keys: string[]) => {
      if (keys.some((key) => norm(key).includes(target))) return true;
      if (queryTokens.length >= 2) {
        const candidateTokens = [...new Set(keys.flatMap((key) => tokenize(key)))];
        return queryTokens.every((token) => tokenMatches(token, candidateTokens));
      }
      return false;
    };
    const substringCandidates = catalog.filter(device => matchesKeys(deviceKeys(device)));
    if (decimals.length) {
      // Both an S3 and a C6 board match "Waveshare 1.8". Only the C6
      // has a plan, so checking the build catalog alone would select it.
      const references = directoryEntries().filter(entry =>
        entry.support === "reference" && matchesRevision(entry) && matchesKeys([entry.id, entry.name]));
      if (references.length === 1 && substringCandidates.length === 0) {
        return { status: "not_found", reference_id: references[0]!.id, candidates: [] };
      }
      if (references.length) {
        return { status: "ambiguous", candidates: [...substringCandidates, ...references].slice(0, 5).map(toSuggestion) };
      }
    }
    if (substringCandidates.length === 1) {
      return { status: "matched", device: substringCandidates[0]!, matched_by: "substring" };
    }
    if (substringCandidates.length > 1) {
      return {
        status: "ambiguous",
        candidates: sortBySpecificity(substringCandidates).slice(0, 5).map(toSuggestion),
      };
    }
  }

  // 5. Close fuzzy match (bounded Levenshtein + token similarity).
  if (target.length < 4 || decimals.length) {
    return { status: "not_found", candidates: [] };
  }

  const scored = catalog
    .map((device) => {
      const keys = deviceKeys(device);
      let bestSim = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      let bestKeyLen = Number.POSITIVE_INFINITY;
      for (const key of keys) {
        const normKey = norm(key);
        if (normKey.length === 0) continue;
        const dist = levenshtein(target, normKey);
        const maxLen = Math.max(target.length, normKey.length);
        const sim = 1 - dist / maxLen;
        if (sim > bestSim || (sim === bestSim && dist < bestDist)) {
          bestSim = sim;
          bestDist = dist;
          bestKeyLen = normKey.length;
        }
      }

      // Multi-word fuzzy token alignment (e.g. "sensecap wacher" -> "sensecap watcher").
      if (queryTokens.length >= 2) {
        const candidateTokens = [...new Set(keys.flatMap((key) => tokenize(key)))];
        let tokenSum = 0;
        let matchedTokens = 0;
        for (const qt of queryTokens) {
          let bestTokenSim = 0;
          for (const ct of candidateTokens) {
            const dist = levenshtein(qt, ct);
            const sim = 1 - dist / Math.max(qt.length, ct.length);
            if (sim > bestTokenSim) bestTokenSim = sim;
          }
          tokenSum += bestTokenSim;
          if (bestTokenSim >= 0.7) matchedTokens += 1;
        }
        const avgTokenSim = tokenSum / queryTokens.length;
        if (matchedTokens === queryTokens.length && avgTokenSim > bestSim) {
          bestSim = avgTokenSim;
        } else if (matchedTokens > 0 && avgTokenSim * 0.85 > bestSim) {
          bestSim = avgTokenSim * 0.85;
        }
      }

      return { device, score: bestSim, dist: bestDist, keyLen: bestKeyLen };
    })
    .sort((a, b) =>
      b.score - a.score ||
      a.dist - b.dist ||
      a.keyLen - b.keyLen ||
      a.device.id.localeCompare(b.device.id)
    );

  const top = scored[0];
  const second = scored[1];
  const isStrongFuzzy =
    top !== undefined &&
    (top.score >= 0.80 || (top.dist <= 2 && target.length >= 6 && top.score >= 0.72));
  const isClearlyAhead =
    second === undefined ||
    top!.score - second.score >= 0.06 ||
    (top!.dist <= 1 && second.dist >= 3);

  if (isStrongFuzzy && isClearlyAhead) {
    return { status: "matched", device: top.device, matched_by: "fuzzy" };
  }

  // "Google Home Mini" is as close to "Google Pixel 3a" as spelling goes: a
  // suggestion must be a near miss or share a word that isn't just a brand.
  const telling = queryTokens.filter((token) => token.length >= 3 && !COMMON_NAME_WORDS.has(token));
  const close = scored
    .filter((entry) =>
      entry.score >= 0.7 ||
      (entry.score >= 0.5 && telling.some((token) => tokenMatches(token, deviceKeys(entry.device).flatMap(tokenize))))
    )
    .slice(0, 5)
    .map((entry) => toSuggestion(entry.device));

  if (isStrongFuzzy && close.length > 1) {
    return { status: "ambiguous", candidates: close };
  }

  return { status: "not_found", candidates: close };
}

export function assessHackability(
  input: AssessInput,
  ctx: CoreContext,
): AssessOutput {
  const resolution = resolveDevice(input.device_name, ctx.catalog);

  if (resolution.status !== "matched" && resolution.revision) {
    return { found: false, message: resolution.revision.text + " Try " + resolution.revision.try_instead + "." };
  }
  if (resolution.status !== "matched" && resolution.pi) {
    return { found: false, message: piGuidance(piNotice(resolution.pi, ctx.siteUrl)) };
  }

  if (resolution.status === "ambiguous") {
    const list = resolution.candidates
      .map((candidate) =>
        candidate.slug
          ? `${candidate.device_id} (${candidate.name}, slug: ${candidate.slug})`
          : `${candidate.device_id} (${candidate.name})`
      )
      .join(", ");
    return {
      found: false,
      did_you_mean: resolution.candidates,
      message: `"${input.device_name}" matches multiple devices in the catalog. Did you mean one of: ${list}?`,
    };
  }

  if (resolution.status === "not_found") {
    if (resolution.reference_id) return { found: false, message: referenceNotice(resolution.reference_id) };
    const suggestions = resolution.candidates;
    const words = tokenize(input.device_name).filter((token) => !COMMON_NAME_WORDS.has(token));
    const numbers = (tokens: string[]) => tokens.map((token) => token.replace(/^(\d+)(?:st|nd|rd|th)$/, "$1"));
    const examples = words.length === 0 ? [] : (ctx.reverseEngineeringExamples ?? [])
      .filter((example) => {
        const named = numbers(tokenize([example.title, example.device_name, ...example.exact_models].join(" ")));
        return numbers(words).every((word) => named.includes(word));
      })
      .slice(0, 3)
      .map((example) => ({ id: example.id, title: example.title }));
    const exampleHint = examples.length > 0
      ? ` Reverse-engineering examples cover it: ${examples.map((example) => `${example.title} (${example.id})`).join("; ")}. Look them up with find_reverse_engineering_examples.`
      : "";
    const hint = suggestions.length > 0
      ? ` Did you mean: ${suggestions.map((candidate) => `${candidate.device_id} (${candidate.name})`).join(", ")}?`
      : " Try a more specific name, or check the firmware links section of similar devices.";
    return {
      found: false,
      ...(suggestions.length > 0 ? { did_you_mean: suggestions } : {}),
      ...(examples.length > 0 ? { related_examples: examples } : {}),
      message: `"${input.device_name}" is not in the catalog. Cannot assess hackability without verification.${hint}${exampleHint}`,
    };
  }

  const match = resolution.device;
  const safety = applyBrickRiskSafety(match);
  const links = buildLinks(match);
  const agentPlatforms = agentPlatformsFor(match.id, ctx.platforms);
  const hackable = match.firmware_links.length > 0 || match.hack_difficulty <= 4;
  const urls = buildUrls(match.id, ctx.siteUrl, agentPlatforms.length > 0);
  const firmwarePlaybooks = (ctx.firmwarePlaybooks ?? [])
    .filter((playbook) => playbook.device_id === match.id)
    .map((playbook) => ({
      id: playbook.id,
      title: playbook.title,
      intervention: playbook.intervention,
      compatibility: playbook.compatibility,
      last_verified: playbook.last_verified,
    }));
  const nextSteps = agentPlatforms.length > 0
    ? [
      `Start a build at ${urls.build_page} to save the parts list, checklist and agent brief to My builds.`,
    ]
    : [];

  return {
    found: true,
    device: {
      id: match.id,
      name: match.name,
      category: match.category,
      hackable,
      hack_difficulty: match.hack_difficulty,
      brick_risk: safety.brick_risk,
      brick_risk_label: safety.brick_risk_label,
      brick_risk_disclaimer: safety.brick_risk_disclaimer,
      firmware_links: match.firmware_links,
      firmware_playbooks: firmwarePlaybooks,
      community_size: match.community_size_bucket,
      last_verified: match.last_verified,
      notes: match.notes,
      links,
      build_page_url: urls.build_page,
      agent_platforms: agentPlatforms,
      physical: match.physical ?? null,
      printables: ctx.printablesFor(match, ctx.siteUrl),
      next_steps: nextSteps,
    },
  };
}

export function agentPlatformsFor(
  deviceId: string,
  platforms: Platform[],
): AgentPlatform[] {
  const matches: AgentPlatform[] = [];
  for (const platform of platforms) {
    const tierLabels = new Map(platform.tiers.map((tier) => [tier.id, tier.label]));
    for (const board of platform.boards) {
      if (board.device_id !== deviceId) continue;
      matches.push(toAgentPlatform(platform, board, tierLabels));
    }
  }
  return matches;
}

function toAgentPlatform(
  platform: Platform,
  board: PlatformBoard,
  tierLabels: Map<string, string>,
): AgentPlatform {
  return {
    platform_id: platform.id,
    platform_name: platform.name,
    support: board.support,
    tier: board.tier,
    tier_label: tierLabels.get(board.tier) ?? board.tier,
    kind: board.kind,
    build: board.build,
    ...(board.eol ? { eol: board.eol } : {}),
    features: board.features,
    note: board.note,
  };
}
