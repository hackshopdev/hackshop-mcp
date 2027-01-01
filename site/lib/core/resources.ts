import { benchBrief, benchProjectForResource, benchProjects, benchResourceUri } from "./bench-projects.js";
import { buildUrls, formatUsd } from "../build-plan/index.js";
import { difficultySummary } from "./difficulty.js";
import { directoryMarkdown } from "./directory-markdown.js";
import { directoryReference, referenceNotice } from "./directory-reference.js";
import { directoryDetail, findDirectoryEntry } from "./directory-query.js";
import { planGadgetInput } from "./plan-gadget.js";
import { getBuildPlan } from "./tools.js";
import { findBuildGuides } from "./build-guides.js";
import type { CoreContext, DeviceEntry, Platform, PlatformBoard } from "./types.js";
import { getFirmwarePlaybook } from "./firmware-tools.js";
import { REVERSE_ENGINEERING_EVIDENCE_NOTE } from "./reverse-engineering.js";
import { reverseEngineeringExampleSummary } from "./reverse-engineering-tools.js";

export interface CoreResource {
  uri: string;
  name: string;
  title: string;
  description: string;
  mimeType: string;
}

export interface CoreResourceTemplate {
  uriTemplate: string;
  name: string;
  title: string;
  description: string;
  mimeType: string;
}

export interface CorePrompt {
  name: string;
  title: string;
  description: string;
  arguments: Array<{
    name: string;
    description: string;
    required: boolean;
  }>;
}

export const CORE_RESOURCES: CoreResource[] = [
  {
    uri: "hackshop://muse/boards",
    name: "muse-boards",
    title: "Muse boards",
    description: "Every hackshop Muse board with features, price, difficulty and build-page URL. For one board's full build plan, read hackshop://build/{device_id} (listed under resources/templates/list), e.g. hackshop://build/seeed-sensecap-watcher.",
    mimeType: "application/json",
  },
  {
    uri: "hackshop://muse/sdk-terms",
    name: "muse-sdk-terms",
    title: "Muse SDK terms",
    description: "Plain-English summary of the Muse SDK token terms. Build plans are at hackshop://build/{device_id} (see resources/templates/list).",
    mimeType: "text/plain",
  },
  {
    uri: "hackshop://catalog/tags",
    name: "catalog-tags",
    title: "Catalog tags",
    description: "The hackshop catalog tag list.",
    mimeType: "text/plain",
  },
  {
    uri: "hackshop://firmware/playbooks",
    name: "firmware-playbooks",
    title: "Firmware playbooks",
    description: "Curated firmware, local-protocol and cloud-replacement playbook index. Destructive actions are human-run only.",
    mimeType: "application/json",
  },
  {
    uri: "hackshop://reverse-engineering/examples",
    name: "reverse-engineering-examples",
    title: "Reverse-engineering examples",
    description: "Curated hardware reverse-engineering examples, repurposing projects, author demos and analysis methods with explicit evidence and reproducibility labels.",
    mimeType: "application/json",
  },
  {
    uri: "hackshop://guides",
    name: "build-guides",
    title: "Build guides",
    description: "Hackshop's build guides (digital prototypes: designed and simulated in 3D, not physically built) and any listed community builds (not tested by Hackshop), with URLs, summaries and the devices they use. Search them with find_build_guides.",
    mimeType: "application/json",
  },
  {
    uri: "hackshop://directory",
    name: "hardware-directory",
    title: "Hardware directory",
    description: "Index of boards, wearables and robots. Use search_hardware with has_lesson=true for English and Japanese practice, compare_hardware for parts and prices, or hackshop://directory/{id} for one exact model.",
    mimeType: "text/markdown",
  },
  ...benchProjects.map((project) => ({
    uri: benchResourceUri(project),
    name: `bench-${project.key}-brief`,
    title: project.title,
    description: project.summary,
    mimeType: "text/markdown",
  })),
];

export const CORE_RESOURCE_TEMPLATES: CoreResourceTemplate[] = [
  {
    uriTemplate: "hackshop://build/{device_id}",
    name: "build-plan",
    title: "Build plan",
    description: "Build plan JSON for a hackshop catalog device id: difficulty, flash warnings, parts, shopping list, steps and assembly. Example: hackshop://build/seeed-sensecap-watcher.",
    mimeType: "application/json",
  },
  {
    uriTemplate: "hackshop://firmware/{playbook_id}",
    name: "firmware-playbook",
    title: "Firmware playbook",
    description: "One curated firmware playbook with compatibility targets, backup, recovery, risks, evidence and validation.",
    mimeType: "application/json",
  },
  {
    uriTemplate: "hackshop://reverse-engineering/{example_id}",
    name: "reverse-engineering-example",
    title: "Reverse-engineering example",
    description: "One complete curated reverse-engineering record with exact models, outcome, evidence level, warnings and checked sources.",
    mimeType: "application/json",
  },
  {
    uriTemplate: "hackshop://directory/{id}",
    name: "directory-entry",
    title: "Hardware directory profile",
    description: "English and Japanese summaries, first checks, linked sources and available models or plans for one exact directory ID.",
    mimeType: "application/json",
  },
];

export const CORE_PROMPTS: CorePrompt[] = [
  {
    name: "plan-muse-gadget",
    title: "Plan a Muse gadget",
    description:
      "Guide an agent through a use-case-first intake (what the AI should do, then where it lives), Muse gadget planning, shopping-list approval and assembly.",
    arguments: [
      {
        name: "idea",
        description: "What the human wants their AI to do, in their words. Optional: the agent asks first when it's missing.",
        required: false,
      },
      {
        name: "budget_usd",
        description: "Optional positive USD budget as a decimal string, for example 47.50.",
        required: false,
      },
    ],
  },
];

export function listCoreResources(): CoreResource[] {
  return CORE_RESOURCES;
}

export function listCoreResourceTemplates(): CoreResourceTemplate[] {
  return CORE_RESOURCE_TEMPLATES;
}

export function readCoreResource(
  uri: string,
  ctx: CoreContext,
): { uri: string; mimeType: string; text: string } | null {
  const bench = benchProjectForResource(uri);
  if (bench) return { uri, mimeType: "text/markdown", text: benchBrief(bench) };

  if (uri === "hackshop://directory") return { uri, mimeType: "text/markdown", text: directoryMarkdown() };
  if (uri.startsWith("hackshop://directory/")) {
    const entry = findDirectoryEntry(uri.slice("hackshop://directory/".length));
    if (!entry) return null;
    return { uri, mimeType: "application/json", text: JSON.stringify(directoryDetail(entry), null, 2) };
  }

  if (uri === "hackshop://reverse-engineering/examples") {
    return {
      uri,
      mimeType: "application/json",
      text: JSON.stringify({
        total: (ctx.reverseEngineeringExamples ?? []).length,
        examples: (ctx.reverseEngineeringExamples ?? [])
          .slice()
          .sort((a, b) => {
            if (a.published_at && b.published_at) {
              return b.published_at.localeCompare(a.published_at) || a.id.localeCompare(b.id);
            }
            if (a.published_at) return -1;
            if (b.published_at) return 1;
            return a.id.localeCompare(b.id);
          })
          .map(reverseEngineeringExampleSummary),
        evidence_note: REVERSE_ENGINEERING_EVIDENCE_NOTE,
      }, null, 2),
    };
  }

  const reverseEngineeringMatch = uri.match(/^hackshop:\/\/reverse-engineering\/([^/]+)$/);
  if (reverseEngineeringMatch?.[1]) {
    const id = decodeURIComponent(reverseEngineeringMatch[1]);
    const example = (ctx.reverseEngineeringExamples ?? []).find((candidate) => candidate.id === id);
    if (!example) return null;
    return { uri, mimeType: "application/json", text: JSON.stringify(example, null, 2) };
  }

  if (uri === "hackshop://guides") {
    return {
      uri,
      mimeType: "application/json",
      text: JSON.stringify(findBuildGuides({ query: "", limit: Math.max(1, (ctx.buildGuides ?? []).length) }, ctx), null, 2),
    };
  }

  if (uri === "hackshop://firmware/playbooks") {
    return {
      uri,
      mimeType: "application/json",
      text: JSON.stringify((ctx.firmwarePlaybooks ?? []).map((playbook) => ({
        id: playbook.id,
        device_id: playbook.device_id,
        family: playbook.family,
        title: playbook.title,
        intervention: playbook.intervention,
        compatibility: playbook.compatibility,
        last_verified: playbook.last_verified,
      })), null, 2),
    };
  }

  const firmwareMatch = uri.match(/^hackshop:\/\/firmware\/([^/]+)$/);
  if (firmwareMatch?.[1]) {
    const result = getFirmwarePlaybook(
      { playbook_id: decodeURIComponent(firmwareMatch[1]) },
      ctx,
    );
    if (!result.found) return null;
    return { uri, mimeType: "application/json", text: JSON.stringify(result.playbook, null, 2) };
  }

  const buildMatch = uri.match(/^hackshop:\/\/build\/([^/]+)$/);
  if (buildMatch?.[1]) {
    const plan = getBuildPlan({ device_id: decodeURIComponent(buildMatch[1]) }, ctx);
    if ("isError" in plan) return null;
    return {
      uri,
      mimeType: "application/json",
      text: JSON.stringify(plan, null, 2),
    };
  }

  if (uri === "hackshop://muse/boards") {
    return {
      uri,
      mimeType: "application/json",
      text: JSON.stringify(museBoards(ctx), null, 2),
    };
  }

  if (uri === "hackshop://muse/sdk-terms") {
    return {
      uri,
      mimeType: "text/plain",
      text: sdkTermsText(ctx.platforms),
    };
  }

  if (uri === "hackshop://catalog/tags") {
    return {
      uri,
      mimeType: "text/plain",
      text: ctx.tagsText ?? (ctx.tags ?? []).map((tag) => `- \`${tag}\``).join("\n"),
    };
  }

  return null;
}

export const EXAMPLE_BUILD_URI = "hackshop://build/seeed-sensecap-watcher";

/** A helpful message for a resources/read that can't be resolved. */
export function resourceNotFoundMessage(uri: string, ctx: CoreContext): string {
  if (uri.startsWith("hackshop://directory/")) {
    return "Use an exact directory ID from search_hardware or hackshop://directory. Example: hackshop://directory/m5stack-sticks3.";
  }
  if (uri.includes("{") || uri.includes("}")) {
    if (uri.startsWith("hackshop://reverse-engineering/")) {
      return `${uri} is a URI template, not a resource. Replace {example_id} with a curated id from hackshop://reverse-engineering/examples.`;
    }
    if (uri.startsWith("hackshop://firmware/")) {
      return `${uri} is a URI template, not a resource. Replace {playbook_id} with a curated id from hackshop://firmware/playbooks.`;
    }
    return `${uri} is a URI template, not a resource. Replace {device_id} with a catalog device id, for example ${EXAMPLE_BUILD_URI}. resources/templates/list lists the template; hackshop://muse/boards lists the board ids.`;
  }
  const buildMatch = uri.match(/^hackshop:\/\/build\/([^/]*)$/);
  if (buildMatch) {
    const id = decodeURIComponent(buildMatch[1] ?? "");
    const reference = directoryReference(id);
    if (reference) return referenceNotice(reference.id);
    const known = ctx.platforms.flatMap((platform) => platform.boards.map((board) => board.device_id));
    return `Unknown device_id "${id}" in ${uri}. Try ${EXAMPLE_BUILD_URI}, or read hackshop://muse/boards for every id${known.length > 0 ? ` (e.g. ${known.slice(0, 3).join(", ")})` : ""}.`;
  }
  const firmwareMatch = uri.match(/^hackshop:\/\/firmware\/([^/]*)$/);
  if (firmwareMatch) {
    return `Unknown firmware playbook "${decodeURIComponent(firmwareMatch[1] ?? "")}". Read hackshop://firmware/playbooks for curated ids.`;
  }
  const reverseEngineeringMatch = uri.match(/^hackshop:\/\/reverse-engineering\/([^/]*)$/);
  if (reverseEngineeringMatch) {
    return `Unknown reverse-engineering example "${decodeURIComponent(reverseEngineeringMatch[1] ?? "")}". Read hackshop://reverse-engineering/examples for curated ids.`;
  }
  return `Unknown resource: ${uri}. Available: ${CORE_RESOURCES.map((resource) => resource.uri).join(", ")}, plus hackshop://directory/{id}, hackshop://build/{device_id}, hackshop://firmware/{playbook_id} and hackshop://reverse-engineering/{example_id}.`;
}

/** JSON-RPC code MCP uses for "resource not found". */
export const RESOURCE_NOT_FOUND_CODE = -32002;

export function listCorePrompts(): CorePrompt[] {
  return CORE_PROMPTS;
}

function promptBudget(raw: unknown): string {
  // MCP prompt arguments are strings. Direct callers can also supply numbers.
  const input = typeof raw === "string" ? raw.trim() : raw;
  const budget_usd = typeof input === "string" && /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(input)
    ? Number(input)
    : input;
  const parsed = planGadgetInput.safeParse({ budget_usd });
  if (!parsed.success || parsed.data.budget_usd === undefined) return "";
  const amount = parsed.data.budget_usd;
  // Do not silently raise a fractional-cent ceiling or switch it to scientific notation.
  const price = Number(amount.toFixed(2)) === amount
    ? formatUsd(amount)
    : amount.toLocaleString("en-US", {
        style: "currency", currency: "USD", useGrouping: false, maximumSignificantDigits: 21,
      });
  return ` My hardware budget is ${price}. Pass it as \`budget_usd\`.`;
}

export function getCorePrompt(
  name: string,
  args: Record<string, unknown> | undefined,
): { description: string; messages: Array<{ role: "user"; content: { type: "text"; text: string } }> } | null {
  if (name !== "plan-muse-gadget") return null;
  const idea = typeof args?.idea === "string" && args.idea.trim().length > 0
    ? args.idea.trim()
    : "";
  const budget = promptBudget(args?.budget_usd);

  return {
    description: "Plan and build a Muse gadget body; the human approves every order.",
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text:
            `Help me put my AI on something. What I want it to do: ${idea || "<ask me first>"}.${budget}\n\n` +
            "Unless I've already said, ask \"What do you want your AI to do for you?\" and where I'd use it, offering the use cases from `intake_gadget` as examples (family calendar on the fridge, desk buddy, keychain charm, Muse stopwatch in your pocket, a desk signal that lights up when Claude needs you, push-to-talk remote, old Echo as a Muse speaker, pocket Muse phone, morning receipt printer, LED status board for agents, plane radar, touchscreen chess, CO2 room sensor) or something else in my words. When one fits, share its page under https://www.hackshop.dev/uses and its featured board." +
            " Ask only unanswered questions about location, interaction, sensing and budget. Call `plan_gadget` with `use_case` and `answers` (or POST /api/plan). Explain fit and difficulty before I choose. Read `get_build_plan` and its `warnings` for the chosen device." +
            " Show me where to save a checklist on the build page using “Start this build” or “製作記録を作成する” in Japanese." +
            " Show the exact items, sellers and total, then ask \"Place this order for $<total> at <seller>?\" and wait for a clear yes. Give me links where automated checkout is unavailable or disallowed, including Amazon and eBay." +
            " Purchase approval covers that order only. Ask separately for setup permission before installation, firmware changes or pairing. For Linux, follow the plan’s installation instructions on a compatible OS. For firmware changes, review `flash`, backup and recovery first. Leave destructive steps to the human. Keep SDK tokens local and out of chat and tool inputs." +
            " Follow the approved plan’s `assembly` steps and `verify` checks.",
        },
      },
    ],
  };
}

function museBoards(ctx: CoreContext) {
  const catalogById = new Map(ctx.catalog.map((device) => [device.id, device]));
  return ctx.platforms.flatMap((platform) =>
    platform.boards.flatMap((board) => {
      const device = catalogById.get(board.device_id);
      if (!device) return [];
      return [{
        device_id: device.id,
        name: device.name,
        platform: platform.id,
        platform_name: platform.name,
        tier: board.tier,
        support: board.support,
        price: {
          min_usd: device.est_used_price_usd_min ?? null,
          max_usd: device.est_used_price_usd_max ?? null,
          label: priceLabel(device),
        },
        features: board.features,
        difficulty: difficultySummary(board.difficulty),
        flash_warning: board.flash?.warning ?? null,
        build_command: board.build,
        build_page_url: buildUrls(device.id, ctx.siteUrl, true).build_page,
      }];
    }),
  );
}

function sdkTermsText(platforms: Platform[]): string {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const platform of platforms) {
    const key = `${platform.terms.summary}|${platform.terms.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(`${platform.name}: ${platform.terms.summary}`);
    lines.push(`Terms URL: ${platform.terms.url}`);
  }
  return lines.join("\n\n");
}

function priceLabel(device: DeviceEntry): string | null {
  const min = device.est_used_price_usd_min;
  const max = device.est_used_price_usd_max;
  if (min === undefined && max === undefined) return null;
  if (min !== undefined && max !== undefined && min !== max) return `${formatUsd(min)}-${formatUsd(max).slice(1)}`;
  return `~${formatUsd((min ?? max) as number)}`;
}
