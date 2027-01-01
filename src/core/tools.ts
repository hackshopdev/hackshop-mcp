import { z } from "zod";
import { boardSlug } from "../build-plan/buy-links.js";
import { buildPlan } from "../build-plan/index.js";
import type { BuildPlan } from "../build-plan/types.js";
import {
  assessHackability,
  assessHackabilityInput,
  resolveDevice,
  type AssessOutput,
  type DeviceSuggestion,
} from "./assess.js";
import {
  describeInputError,
  INPUT_KEY_ALIASES,
  type CoreErrorKind,
  type InputIssueCode,
  type ToolInputShape,
} from "./errors.js";
import {
  INTAKE_FLOW,
  INTAKE_QUESTIONS,
  NEED_VALUES,
  planGadget,
  planGadgetInput,
  type PlanGadgetOutput,
  type PlanGadgetQuestion,
} from "./plan-gadget.js";
import { DIFFICULTY_LEVELS } from "./difficulty.js";
import { referenceNotice } from "./directory-reference.js";
import { compareHardware, compareHardwareQuery, compareHardwareSchema } from "./directory-compare.js";
import { directoryInputSchema, directoryQuery, searchDirectory } from "./directory-query.js";
import { piGuidance, piNotice } from "./device-names.js";
import { USE_CASE_SLUGS, USE_CASE_VALUES, useCaseSummary, type UseCaseSummary } from "./use-cases.js";
import {
  findBuildGuides,
  findBuildGuidesInput,
  type FindBuildGuidesOutput,
} from "./build-guides.js";
import {
  checkFirmwareCompatibility,
  checkFirmwareCompatibilityInput,
  findFirmwarePlaybooks,
  findFirmwarePlaybooksInput,
  getFirmwarePlaybook,
  getFirmwarePlaybookInput,
  prepareFirmwareJob,
  prepareFirmwareJobInput,
  verifyFirmwareArtifact,
  verifyFirmwareArtifactInput,
} from "./firmware-tools.js";
import {
  findReverseEngineeringExamples,
  findReverseEngineeringExamplesInput,
} from "./reverse-engineering-tools.js";
import type { CoreContext, DeviceEntry, Platform, PlatformBoard } from "./types.js";

export const getBuildPlanInput = z.preprocess(
  (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
    const obj = raw as Record<string, unknown>;
    if (typeof obj.device_id === "string" && obj.device_id.trim().length > 0) return obj;
    const fallback = obj.device ?? obj.board ?? obj.slug ?? obj.device_name ?? obj.id;
    if (typeof fallback === "string" && fallback.trim().length > 0) {
      return { ...obj, device_id: fallback };
    }
    return obj;
  },
  z.object({
    device_id: z.string().trim().min(1).max(200),
    platform: z.enum(["muse-esp32", "muse-linux", "esphome-voice", "muse-beken", "muse-zephyr"]).optional(),
  }),
);

export type GetBuildPlanInput = z.infer<typeof getBuildPlanInput>;

export const intakeGadgetInput = z.object({});

export type IntakeGadgetInput = z.infer<typeof intakeGadgetInput>;

export interface IntakeGadgetOutput {
  instruction: string;
  /** In the order to ask them: use_case first, then size, interaction, sensing, budget. */
  questions: PlanGadgetQuestion[];
  /** Each use case with its /uses page (English and Japanese) and featured board. */
  use_cases: Array<Omit<UseCaseSummary, "matched_from">>;
  answers_shape: Record<string, string[]>;
  mapping: string;
  example: { tool: "plan_gadget"; arguments: Record<string, unknown> };
  difficulty_levels: typeof DIFFICULTY_LEVELS;
}

/** Tools that only the npm server has; the hosted MCP points callers there. */
export const NPM_ONLY_TOOLS: Readonly<Record<string, string>> = {
  propose_hardware: "broad hardware ideas and repurposing",
  simulate_assembly: "physics simulation of a wheeled robot",
};

type JsonSchema = { type: "object" } & Record<string, unknown>;

const OBJECT_OUTPUT_SCHEMA = {
  type: "object" as const,
  properties: {},
};

export interface CoreTool<Input, Output> {
  name:
    | "intake_gadget"
    | "plan_gadget"
    | "get_build_plan"
    | "find_build_guides"
    | "search_hardware"
    | "compare_hardware"
    | "assess_hackability"
    | "find_reverse_engineering_examples"
    | "find_firmware_playbooks"
    | "check_firmware_compatibility"
    | "get_firmware_playbook"
    | "verify_firmware_artifact"
    | "prepare_firmware_job";
  title: string;
  description: string;
  inputSchema: JsonSchema;
  outputSchema: { type: "object"; properties?: Record<string, object>; required?: string[] };
  zodSchema: z.ZodTypeAny;
  run(input: Input, ctx: CoreContext): Output | CoreToolError;
}

export interface CoreToolError {
  isError: true;
  text: string;
  /** Machine-readable reason. Set on every error path. */
  error_kind: CoreErrorKind;
  /** invalid_input only: offending top-level fields of this tool, or "input". */
  invalid_fields?: string[];
  /** invalid_input only: fixed codes, one per kind of problem. */
  issue_codes?: InputIssueCode[];
  /** invalid_input only: sent keys that are another tool's field or a common alias. */
  misnamed_keys?: string[];
  /** invalid_input only: the tool's required fields ([] when all are optional). */
  required?: string[];
  /** invalid_input only: one working set of arguments. */
  example?: Record<string, unknown>;
  try_instead?: string;
  did_you_mean?: DeviceSuggestion[];
}

export interface CoreToolSuccess {
  isError?: false;
  output: unknown;
}

export type CoreToolResult = CoreToolSuccess | CoreToolError;

const ANSWER_PROPERTIES = Object.fromEntries(
  INTAKE_QUESTIONS.map((question) => [
    question.id,
    {
      type: "string",
      enum: question.options.map((option) => option.value),
      description: `${question.question} ${question.options.map((option) => `${option.value} = ${option.label}`).join("; ")}.`,
    },
  ]),
);

export const CORE_TOOLS = [
  {
    name: "intake_gadget",
    title: "Get the intake questions",
    description:
      "Return the intake questions in the order to ask them. First: what the person wants their AI to do, with the thirteen use cases from hackshop.dev/uses (family calendar on the fridge, desk buddy, keychain charm, Muse stopwatch in your pocket, a desk signal that lights up when Claude needs you, push-to-talk remote, old Echo as a Muse speaker, pocket Muse phone, morning receipt printer, LED status board for agents, plane radar, touchscreen chess, CO2 room sensor) plus something else; each use case lists its page, featured board and the answers it settles. Then placement, interaction, room sensing and budget, with answer options and their planning meanings. No input.",
    inputSchema: {
      type: "object",
      properties: {},
      examples: [{}],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: intakeGadgetInput,
    run: intakeGadget,
  } satisfies CoreTool<IntakeGadgetInput, IntakeGadgetOutput>,
  {
    name: "plan_gadget",
    title: "Plan an AI agent gadget",
    description:
      "Deterministically plan a physical body for an AI agent using Meta Muse (ESP32/Linux) or local-first Home Assistant Voice & ESPHome boards. All inputs are optional: calling with {} or a free-text `idea` (such as \"desk voice assistant under $50\") infers partial needs, placement and budget, and returns preliminary picks plus remaining intake questions. Inputs: `idea` 3-2000 chars (optional); `use_case` one of " +
      `${USE_CASE_VALUES.join(", ")} ` +
      "(the answer to the first intake question; it adds the use case's needs and placement, ranks its featured board first when it fits, and returns use_case with the /uses page); `answers` {size, interaction, sensing, budget} using the intake option values; `platform` one of muse-esp32, muse-linux, esphome-voice, muse-beken, muse-zephyr, any (default any; the Beken and Zephyr boards are experimental Bluetooth gadgets the planner only offers when you pick their platform or own one); `budget_usd` number greater than 0, up to 100000; `owned_device_ids` up to 50 catalog ids; `needs` values: " +
      `${NEED_VALUES.join(", ")}; ` +
      "`size` one of pocket, desk, wall, hidden, any (default any); `limit` 1-5 (default 3). Boards that meet the hard needs and the budget rank first, then boards not sold out when last checked, cheapest first. Returns ok, requested_board (a single named model, with selected=false for an alternative that needs confirmation), use_case (the /uses page and featured board when a use case was chosen or the idea matches one), fit (all, partial, none or unknown; none if no workable board fits the budget or the project is out of scope with no needs met. Follow next_steps to clarify constraints or offer see_also before setup), notes, warnings (plain language for the human), agent_hints (instructions for you), out_of_scope (what these boards can't do, such as movement, 3D scanning, pumps, mains switching, working offline or running AI models), see_also (matching build guides, other hackshop tools to call, and Jetson, Hailo or Coral device pages), intake status with remaining_questions, picks with difficulty, build_page_url_ja and stock (mention any stock warning), terms and next steps. When present, next_call is a read-only get_build_plan preview with the exact device_id. Confirm the choice before taking action.",
    inputSchema: {
      type: "object",
      properties: {
        idea: {
          type: "string",
          minLength: 3,
          maxLength: 2000,
          description:
            "Free-text gadget idea or use case (3-2000 characters). Optional — placement, interaction, and budgets like 'under $50' are inferred automatically.",
          examples: [
            "desk voice assistant under $50",
            "round orb on my desk that I can talk to",
            "local ESPHome voice assistant",
          ],
        },
        use_case: {
          type: "string",
          enum: [...USE_CASE_VALUES],
          description:
            "Optional answer to the first intake question, \"What do you want your AI to do for you?\": a use-case slug from https://www.hackshop.dev/uses, or something-else (then pass the person's words as `idea`). Also accepted inside `answers`.",
          examples: ["fridge-calendar", "desk-buddy", "muse-stopwatch"],
        },
        answers: {
          type: "object",
          properties: ANSWER_PROPERTIES,
          additionalProperties: false,
          description:
            "Optional structured intake answers keyed by question id (size, interaction, sensing, budget) using option values from intake_gadget.",
          examples: [
            { size: "desk", interaction: "voice", sensing: "none", budget: "under-50" },
          ],
        },
        platform: {
          type: "string",
          enum: ["muse-esp32", "muse-linux", "esphome-voice", "muse-beken", "muse-zephyr", "any"],
          default: "any",
          description:
            "Platform filter: muse-esp32, muse-linux, esphome-voice (local-first Home Assistant Voice & ESPHome), or any. Default any.",
        },
        budget_usd: {
          type: "number",
          exclusiveMinimum: 0,
          maximum: 100000,
          description: "Optional hardware budget in USD. Must be greater than 0, max 100000.",
          examples: [25, 50, 100],
        },
        owned_device_ids: {
          type: "array",
          items: { type: "string" },
          maxItems: 50,
          description: "Catalog device ids the user already owns. Max 50.",
          examples: [["dell-wyse-5070"], ["m5stack-sticks3"]],
        },
        needs: {
          type: "array",
          items: { type: "string", enum: [...NEED_VALUES] },
          description: `Optional explicit needs. Allowed: ${NEED_VALUES.join(", ")}.`,
          examples: [["voice"], ["voice", "camera"], ["air-sensors"]],
        },
        size: {
          type: "string",
          enum: ["pocket", "desk", "wall", "hidden", "any"],
          default: "any",
          description: "Preferred size or placement: pocket, desk, wall, hidden, any. Default any.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 5,
          default: 3,
          description: "Number of picks to return: 1-5, default 3.",
        },
      },
      examples: [
        {},
        { idea: "desk voice assistant under $50" },
        { answers: { size: "desk", interaction: "voice", sensing: "none", budget: "under-50" } },
        { use_case: "desk-buddy", answers: { sensing: "none", budget: "under-100" } },
        { platform: "esphome-voice", idea: "local voice satellite" },
      ],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: planGadgetInput,
    run: planGadget,
  } satisfies CoreTool<z.infer<typeof planGadgetInput>, PlanGadgetOutput>,
  {
    name: "get_build_plan",
    title: "Get a build plan",
    description:
      "Return the complete deterministic build plan, including any exact-model browser lesson and its evidence, for a hardware board: difficulty, board-specific flash warnings, parts, shopping list with buy_options, prices checked date and purchase policy, steps, machine-readable assembly with verify checks, commands, links, caveats and an agent-ready brief. Input: `device_id` (1-200 chars) accepts canonical catalog ids, board slugs (e.g. sensecap-watcher, waveshare-amoled-1-75c, sticks3), display names, or close fuzzy matches; optional `platform` selects between muse-esp32, muse-linux, esphome-voice, muse-beken or muse-zephyr when a board supports multiple platforms.",
    inputSchema: {
      type: "object",
      properties: {
        device_id: {
          type: "string",
          minLength: 1,
          maxLength: 200,
          description:
            "Catalog device id, board slug, or display name (1-200 characters). Accepts canonical ids (e.g. seeed-sensecap-watcher, m5stack-sticks3), short board slugs (e.g. sensecap-watcher, waveshare-amoled-1-75c, sticks3), or display names (e.g. M5Stack StickS3).",
          examples: [
            "m5stack-sticks3",
            "seeed-sensecap-watcher",
            "sensecap-watcher",
            "waveshare-amoled-1-75c",
            "sticks3",
            "home-assistant-voice-pe",
          ],
        },
        platform: {
          type: "string",
          enum: ["muse-esp32", "muse-linux", "esphome-voice", "muse-beken", "muse-zephyr"],
          description:
            "Optional platform id when a board supports multiple platforms (e.g. esphome-voice for Home Assistant Voice PE or ESP32-S3-BOX-3).",
        },
      },
      required: ["device_id"],
      examples: [
        { device_id: "m5stack-sticks3" },
        { device_id: "sensecap-watcher" },
        { device_id: "home-assistant-voice-pe", platform: "esphome-voice" },
      ],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: getBuildPlanInput,
    run: getBuildPlan,
  } satisfies CoreTool<GetBuildPlanInput, BuildPlan>,
  {
    name: "find_build_guides",
    title: "Find build guides",
    description:
      "Search Hackshop guides and open-source community builds, including robots, cameras, displays and voice assistants. Hackshop guides are digital prototypes. Hackshop has not physically tested these builds. Each match includes its URL, summary, kind, status note and device IDs. Supported guides include 3D assembly simulations at studio_url and studio_url_ja. Without a kind filter, questions about calendar displays, printing a daily agenda, reusing an Echo or choosing a device for Muse can also return comparisons with page_url, sample_url and markdown_url plus their Japanese _ja editions. For an interactive example, share the sample_url with its fragment. Let the person play any test tone. These articles are separate from matches and totals. An empty query lists builds with Hackshop guides first. The limit defaults to 10, up to 50. The hackshop://guides resource lists all builds.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          maxLength: 2000,
          default: "",
          description: "Optional idea or keywords, English or Japanese (e.g. \"3d scanner\", \"water my plants\", \"robot arm\", \"水やり\"). Empty lists entries from the start, up to `limit`.",
        },
        kind: {
          type: "string",
          enum: ["hackshop_guide", "community_build"],
          description: "Optional filter: hackshop_guide (Hackshop's digital-prototype guides) or community_build (third-party projects, not tested by Hackshop).",
        },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 10 },
      },
      examples: [
        {},
        { query: "desktop 3d scanner" },
        { query: "automatic plant watering", limit: 3 },
        { query: "Which devices can display a family calendar?" },
        { query: "朝の予定を印刷したい" },
        { query: "Muse対応機器の選び方" },
      ],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: findBuildGuidesInput,
    run: findBuildGuides,
  } satisfies CoreTool<z.infer<typeof findBuildGuidesInput>, FindBuildGuidesOutput>,
  {
    name: "assess_hackability",
    title: "Assess hackability",
    description:
      "Look up a device by catalog id, board slug, display name, substring, or close fuzzy match and return hackability, brick risk, firmware links, curated firmware playbooks, community size, build page and agent platform support. Returns structured did_you_mean candidates when ambiguous or unknown. Input: `device_name` 1-200 chars.",
    inputSchema: {
      type: "object",
      properties: {
        device_name: {
          type: "string",
          minLength: 1,
          maxLength: 200,
          description:
            "Device display name, board slug, or catalog id (1-200 characters). Examples: 'SenseCAP Watcher', 'sensecap-watcher', 'sticks3', 'waveshare-amoled-1-75c', 'Home Assistant Voice PE', 'Echo Dot 2'.",
          examples: [
            "SenseCAP Watcher",
            "sensecap-watcher",
            "sticks3",
            "waveshare-amoled-1-75c",
            "Home Assistant Voice PE",
            "Echo Dot 2",
          ],
        },
      },
      required: ["device_name"],
      examples: [
        { device_name: "SenseCAP Watcher" },
        { device_name: "sticks3" },
        { device_name: "Echo Dot 2" },
      ],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: assessHackabilityInput,
    run: assessHackability,
  } satisfies CoreTool<z.infer<typeof assessHackabilityInput>, AssessOutput>,
  {
    name: "find_reverse_engineering_examples",
    title: "Find reverse-engineering examples",
    description:
      "Search Hackshop's curated hardware reverse-engineering examples and research methods. With no query, returns the newest dated examples first. Evidence labels distinguish reproduced work, documented implementations, author demos and analysis methods; they do not imply compatibility with similar-looking hardware.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          maxLength: 2000,
          default: "",
          description: "Optional case-insensitive search across title, device, exact models, summary, outcome and tags. Empty returns the latest examples.",
        },
        category: {
          type: "string",
          enum: ["display", "speaker", "input", "sensor", "bulb", "sbc", "handheld", "mini-pc", "wearable", "router", "other"],
        },
        evidence: {
          type: "string",
          enum: ["reproduced", "documented", "author_demo", "analysis_method"],
        },
        method: {
          type: "string",
          enum: ["root", "firmware", "protocol", "app_api", "hardware_bus", "repurpose", "analysis_tool"],
        },
        use_case: {
          type: "string",
          enum: ["calendar", "ai_interface", "info_panel", "smart_home", "art"],
          description: "Filter source-backed design starters by intended use.",
        },
        max_device_price_usd: {
          type: "number",
          exclusiveMinimum: 0,
          description: "Maximum lowest-listed device price in USD; unknown prices excluded. Accessories, host, shipping and tax are extra; availability is returned separately.",
        },
        limit: {
          type: "integer",
          minimum: 1,
          maximum: 50,
          default: 20,
        },
      },
      examples: [
        {},
        { query: "echo", limit: 5 },
        { category: "router", evidence: "documented" },
      ],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: findReverseEngineeringExamplesInput,
    run: findReverseEngineeringExamples,
  } satisfies CoreTool<z.infer<typeof findReverseEngineeringExamplesInput>, unknown>,
  {
    name: "find_firmware_playbooks",
    title: "Find firmware playbooks",
    description:
      "Find curated owner-authorized firmware, local-protocol and cloud-replacement playbooks. Results rank less-invasive paths first and contain research guidance rather than device compatibility approval.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, maxLength: 2000 },
        device_id: { type: "string", minLength: 1, maxLength: 200 },
        intervention: {
          type: "string",
          enum: ["official_local_api", "protocol_replacement", "cloud_replacement", "stock_firmware_overlay", "custom_userspace", "full_replacement", "research_only"],
        },
        risk_tolerance: { type: "string", enum: ["low", "moderate", "high"], default: "moderate" },
        limit: { type: "integer", minimum: 1, maximum: 10, default: 5 },
      },
      required: ["query"],
      examples: [
        { query: "openwrt travel router" },
        { query: "tasmota", device_id: "shelly-1", limit: 3 },
      ],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: findFirmwarePlaybooksInput,
    run: findFirmwarePlaybooks,
  } satisfies CoreTool<z.infer<typeof findFirmwarePlaybooksInput>, unknown>,
  {
    name: "check_firmware_compatibility",
    title: "Check firmware compatibility",
    description:
      "Fail-closed compatibility check for one firmware playbook. Required model, codename, revision, SoC or firmware identifiers must exactly match a curated target; missing facts return unknown and mismatches return unsupported.",
    inputSchema: {
      type: "object",
      properties: {
        playbook_id: { type: "string", minLength: 1, maxLength: 200 },
        observed: {
          type: "object",
          properties: observedDeviceProperties(),
          additionalProperties: false,
        },
      },
      required: ["playbook_id", "observed"],
      examples: [
        { playbook_id: "openwrt-gl-mt3000", observed: { model_number: "GL-MT3000" } },
      ],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: checkFirmwareCompatibilityInput,
    run: checkFirmwareCompatibility,
  } satisfies CoreTool<z.infer<typeof checkFirmwareCompatibilityInput>, unknown>,
  {
    name: "get_firmware_playbook",
    title: "Get a firmware playbook",
    description:
      "Return a curated firmware playbook with exact targets, prerequisites, backups, recovery, independent risk axes, sources, validation checks and the human-only destructive-action boundary.",
    inputSchema: {
      type: "object",
      properties: { playbook_id: { type: "string", minLength: 1, maxLength: 200 } },
      required: ["playbook_id"],
      examples: [{ playbook_id: "openwrt-gl-mt3000" }],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: getFirmwarePlaybookInput,
    run: getFirmwarePlaybook,
  } satisfies CoreTool<z.infer<typeof getFirmwarePlaybookInput>, unknown>,
  {
    name: "verify_firmware_artifact",
    title: "Verify firmware artifact metadata",
    description:
      "Compare a caller-supplied filename, source URL and SHA-256 with Hackshop's curated metadata. Hackshop does not fetch, upload or redistribute the artifact; absent hashes return unknown.",
    inputSchema: {
      type: "object",
      properties: {
        playbook_id: { type: "string", minLength: 1, maxLength: 200 },
        filename: { type: "string", minLength: 1, maxLength: 500 },
        sha256: { type: "string", pattern: "^[a-fA-F0-9]{64}$", description: "Compute this SHA-256 from your local file. The example contains a placeholder digest." },
        source_url: { type: "string", format: "uri", description: "Exact upstream download URL for the file." },
      },
      required: ["playbook_id", "filename", "sha256", "source_url"],
      examples: [
        {
          playbook_id: "openwrt-gl-mt3000",
          filename: "openwrt-25.12.7-mediatek-filogic-glinet_gl-mt3000-squashfs-sysupgrade.bin",
          sha256: "0000000000000000000000000000000000000000000000000000000000000000",
          source_url: "https://downloads.openwrt.org/releases/25.12.7/targets/mediatek/filogic/openwrt-25.12.7-mediatek-filogic-glinet_gl-mt3000-squashfs-sysupgrade.bin",
        },
      ],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: verifyFirmwareArtifactInput,
    run: verifyFirmwareArtifact,
  } satisfies CoreTool<z.infer<typeof verifyFirmwareArtifactInput>, unknown>,
  {
    name: "prepare_firmware_job",
    title: "Prepare a firmware job manifest",
    description:
      "Prepare a non-executing firmware manifest after owner authorization and an exact compatibility match. Returns backup, recovery, sources, validation and stop points; never returns a flash command.",
    inputSchema: {
      type: "object",
      properties: {
        playbook_id: { type: "string", minLength: 1, maxLength: 200 },
        owner_authorized: {
          type: "boolean",
          description: "true only after the device's owner has confirmed they own it and authorize the change.",
        },
        observed: {
          type: "object",
          properties: observedDeviceProperties(),
          additionalProperties: false,
        },
      },
      required: ["playbook_id", "owner_authorized", "observed"],
      // The example keeps owner_authorized false so nobody copies a "yes" the owner never gave.
      examples: [
        { playbook_id: "openwrt-gl-mt3000", owner_authorized: false, observed: { model_number: "GL-MT3000" } },
      ],
    },
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: prepareFirmwareJobInput,
    run: prepareFirmwareJob,
  } satisfies CoreTool<z.infer<typeof prepareFirmwareJobInput>, unknown>,
  {
    name: "search_hardware",
    title: "Search the hardware directory",
    description:
      "Search boards, robots, glasses and wearables in English or Japanese. Combine keywords, brand, chip, form, features, starting price, repository, build plan and 3D view filters. Use has_lesson=true to find practice in English and Japanese. Check has_build separately. Halo has only a simulated notice and a reference profile. An exact id returns lesson steps, sources, first checks and available assets. Where present, first_example has English and Japanese links to try the idea. For has_exploded=true it includes numbered diagram.parts and sourced dimensions. For has_rotation=true see urls.rotation on the exact record for a silent MP4 render. Reference entries have no build plan.",
    inputSchema: directoryInputSchema,
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: directoryQuery,
    run: (input) => searchDirectory(input),
  } satisfies CoreTool<z.infer<typeof directoryQuery>, ReturnType<typeof searchDirectory>>,
  {
    name: "compare_hardware",
    title: "Compare hardware and missing parts",
    description:
      "Compare one to three exact IDs from search_hardware. See the model check, required and optional parts, price sources and dates, USD estimates, Japanese offers, and any matching lessons. Give owned only with exact ownership_key values for parts in hand. It changes this calculation only. Null totals are incomplete. Reference profiles have no plan. No purchases or account access.",
    inputSchema: compareHardwareSchema,
    outputSchema: OBJECT_OUTPUT_SCHEMA,
    zodSchema: compareHardwareQuery,
    run: (input, ctx) => compareHardware(input, (device_id) => {
      const result = getBuildPlan({ device_id }, ctx);
      return "isError" in result ? null : result;
    }),
  } satisfies CoreTool<z.infer<typeof compareHardwareQuery>, ReturnType<typeof compareHardware>>,
] as const;

function observedDeviceProperties() {
  const property = { type: "string", minLength: 1, maxLength: 200 };
  return {
    model_number: { ...property, description: "Model number from the physical label, not the retail family name." },
    codename: { ...property, description: "Documented hardware codename, when available." },
    hardware_revision: { ...property, description: "Exact hardware or PCB revision." },
    soc: { ...property, description: "Confirmed SoC or module identifier." },
    sensor: { ...property, description: "Confirmed image sensor or other sensor identifier." },
    wifi_module: { ...property, description: "Confirmed Wi-Fi or radio module identifier." },
    firmware_version: { ...property, description: "Installed vendor firmware version." },
  };
}

export type CoreToolName = (typeof CORE_TOOLS)[number]["name"];

export function coreToolDefinitions() {
  return CORE_TOOLS.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    outputSchema: tool.outputSchema,
    annotations: {
      title: tool.title,
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  }));
}

const INPUT_VOCABULARY: ReadonlySet<string> = new Set([
  ...CORE_TOOLS.flatMap((tool) => {
    const fields = schemaProperties(tool.inputSchema);
    return [
      ...Object.keys(fields),
      ...Object.values(fields).flatMap((field) => Object.keys(schemaProperties(field))),
    ];
  }),
  ...INPUT_KEY_ALIASES,
]);

function schemaProperties(schema: unknown): Record<string, unknown> {
  if (!schema || typeof schema !== "object") return {};
  const properties = (schema as { properties?: unknown }).properties;
  return properties && typeof properties === "object" ? (properties as Record<string, unknown>) : {};
}

/** Field names, required fields and a working example for a core tool, read from its JSON schema. */
export function coreToolInputShape(toolName: CoreToolName): ToolInputShape {
  const tool = CORE_TOOLS.find((candidate) => candidate.name === toolName)!;
  const schema = tool.inputSchema as { required?: readonly string[]; examples?: readonly unknown[] };
  const fields = schemaProperties(schema);
  const required = [...(schema.required ?? [])];
  const examples = (schema.examples ?? []).filter(
    (example): example is Record<string, unknown> =>
      Boolean(example) && typeof example === "object" && !Array.isArray(example),
  );
  // Prefer an example that shows something: every required field, and not just {}.
  const complete = examples.filter((example) => required.every((field) => field in example));
  const example = complete.find((candidate) => Object.keys(candidate).length > 0) ?? complete[0];
  return {
    name: tool.name,
    properties: Object.keys(fields),
    nested: Object.fromEntries(
      Object.entries(fields)
        .map(([field, fieldSchema]) => [field, Object.keys(schemaProperties(fieldSchema))] as const)
        .filter(([, names]) => names.length > 0),
    ),
    required,
    ...(example ? { example } : {}),
    vocabulary: INPUT_VOCABULARY,
  };
}

export function executeCoreTool(
  toolName: string,
  args: unknown,
  ctx: CoreContext,
): CoreToolResult {
  const tool = CORE_TOOLS.find((candidate) => candidate.name === toolName);
  if (!tool) {
    const npmOnly = Object.hasOwn(NPM_ONLY_TOOLS, toolName) ? NPM_ONLY_TOOLS[toolName] : undefined;
    if (npmOnly) {
      const tryInstead = "available in the npm server: npx -y hackshop-mcp";
      return {
        isError: true,
        text: `${toolName} (${npmOnly}) isn't on the hosted MCP. It is ${tryInstead}. For Muse boards, use plan_gadget here.`,
        error_kind: "npm_only_tool",
        try_instead: tryInstead,
      };
    }
    return {
      isError: true,
      text: `Unknown tool: ${toolName}. Available: ${CORE_TOOLS.map((candidate) => candidate.name).join(", ")}.`,
      error_kind: "unknown_tool",
    };
  }

  // MCP makes `arguments` optional, so a call without it means "no arguments".
  const input = args === undefined ? {} : args;
  const parsed = tool.zodSchema.safeParse(input);
  if (!parsed.success) {
    return {
      isError: true,
      error_kind: "invalid_input",
      ...describeInputError(coreToolInputShape(tool.name), parsed.error, input),
    };
  }

  const result = tool.run(parsed.data as never, ctx);
  if (isCoreToolError(result)) return result;
  return { output: result };
}

export function intakeGadget(
  _input: IntakeGadgetInput = {},
  ctx?: Pick<CoreContext, "catalog" | "siteUrl">,
): IntakeGadgetOutput {
  return {
    instruction:
      "Start with what the human wants their AI to do for them and where they'd use it (the use_case question), not with hardware. Offer the use cases as examples, or let them describe something else in their own words. Once a use case fits, share its page (use_cases[].page_url, or page_url_ja in Japanese) and featured board. Then ask only the hardware questions it doesn't already settle (each use-case option lists its `answers`), one short message is fine, and skip any they already answered. Then call plan_gadget with `use_case`, `answers` set to the option values they chose, and their idea in their own words if they gave one. Hardware answers alone still work.",
    questions: INTAKE_FLOW.map((question) => ({
      ...question,
      options: question.options.map((option) => ({
        ...option,
        ...(option.answers ? { answers: { ...option.answers } } : {}),
      })),
    })),
    use_cases: USE_CASE_SLUGS.map((slug) => {
      const { matched_from: _matched, ...summary } = useCaseSummary(slug, "input", ctx);
      return summary;
    }),
    answers_shape: Object.fromEntries(
      INTAKE_FLOW.map((question) => [question.id, question.options.map((option) => option.value)]),
    ),
    mapping:
      "Each option lists what plan_gadget applies for it: `needs` are added to the needs from the idea, `size` sets the placement and `budget_usd` sets the budget. A `use_case` adds its needs and placement and ranks its featured board first when that board does what was asked; later `answers` override what a use case implies. An explicit `size` or `budget_usd` in the plan_gadget call wins over an answer. Pass the use case as top-level `use_case` (it is also accepted inside `answers`).",
    example: {
      tool: "plan_gadget",
      arguments: {
        idea: "a desk buddy I can talk to",
        use_case: "desk-buddy",
        answers: { sensing: "none", budget: "under-100" },
      },
    },
    difficulty_levels: DIFFICULTY_LEVELS,
  };
}

export function getBuildPlan(
  input: GetBuildPlanInput,
  ctx: CoreContext,
): BuildPlan | CoreToolError {
  const resolution = resolveDevice(input.device_id, ctx.catalog);
  if (resolution.status !== "matched" && resolution.revision) {
    return {
      isError: true,
      error_kind: resolution.status === "ambiguous" ? "ambiguous_device" : "unknown_device",
      ...resolution.revision,
    };
  }
  if (resolution.status !== "matched" && resolution.pi) {
    return {
      isError: true,
      error_kind: resolution.status === "ambiguous" ? "ambiguous_device" : "unknown_device",
      text: piGuidance(piNotice(resolution.pi, ctx.siteUrl)),
    };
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
      isError: true,
      text: `Ambiguous device_id "${input.device_id}". Did you mean one of: ${list}? Pass the exact device_id.`,
      error_kind: "ambiguous_device",
      did_you_mean: resolution.candidates,
    };
  }

  if (resolution.status === "not_found") {
    if (resolution.reference_id) {
      return {
        isError: true, error_kind: "unknown_device",
        text: referenceNotice(resolution.reference_id),
        try_instead: "search_hardware " + JSON.stringify({ id: resolution.reference_id }),
      };
    }
    // Suggest supported agent-gadget boards first; they are what people ask for.
    const boardIds = [...new Set(
      ctx.platforms.flatMap((platform) =>
        platform.boards.filter((board) => board.support === "official").map((board) => board.device_id),
      ),
    )];
    const defaultIds = (boardIds.length > 0 ? boardIds : ctx.catalog.map((candidate) => candidate.id))
      .slice(0, 4);
    const examples = defaultIds.join(", ");
    const catalogById = new Map(ctx.catalog.map((candidate) => [candidate.id, candidate]));
    const fallbackSuggestions: DeviceSuggestion[] = defaultIds
      .map((id) => catalogById.get(id))
      .filter((device): device is DeviceEntry => device !== undefined)
      .map((device) => {
        const slug = boardSlug(device.id);
        return {
          device_id: device.id,
          name: device.name,
          ...(slug && slug !== device.id ? { slug } : {}),
        };
      });
    const suggestions = resolution.candidates.length > 0 ? resolution.candidates : fallbackSuggestions;
    const didYouMeanText = resolution.candidates.length > 0
      ? ` Did you mean: ${resolution.candidates.map((candidate) => candidate.device_id).join(", ")}?`
      : " It isn't in the hackshop catalog.";
    return {
      isError: true,
      text: `Unknown device_id "${input.device_id}".${didYouMeanText} Try one of: ${examples}, or call plan_gadget to find a board for an idea.`,
      error_kind: "unknown_device",
      did_you_mean: suggestions,
    };
  }

  const device = resolution.device;
  const { platform, board } = platformAndBoardFor(device.id, ctx.platforms, input.platform);
  return buildPlan({
    device,
    platform,
    board,
    printables: ctx.printablesFor(device, ctx.siteUrl),
    siteUrl: ctx.siteUrl,
    playbooks: ctx.firmwarePlaybooks,
  });
}

function platformAndBoardFor(
  deviceId: string,
  platforms: Platform[],
  preferredPlatformId?: string,
): { platform: Platform | null; board: PlatformBoard | null } {
  if (preferredPlatformId) {
    const preferred = platforms.find((candidate) => candidate.id === preferredPlatformId);
    const preferredBoard = preferred?.boards.find((candidate) => candidate.device_id === deviceId);
    if (preferred && preferredBoard) return { platform: preferred, board: preferredBoard };
  }
  for (const platform of platforms) {
    const board = platform.boards.find((candidate) => candidate.device_id === deviceId);
    if (board) return { platform, board };
  }
  return { platform: null, board: null };
}

function isCoreToolError(value: unknown): value is CoreToolError {
  return Boolean(value && typeof value === "object" && "isError" in value);
}
