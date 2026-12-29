import { Server as LegacyServer } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  GetPromptRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { CLIENT_INFO_META_KEY, ProtocolError, Server as ModernServer } from "@modelcontextprotocol/server";
import packageJson from "../../../package.json";
import {
  CORE_TOOLS,
  NPM_ONLY_TOOLS,
  coreToolDefinitions,
  executeCoreTool,
} from "../core/tools";
import {
  RESOURCE_NOT_FOUND_CODE,
  getCorePrompt,
  listCoreResourceTemplates,
  listCorePrompts,
  listCoreResources,
  readCoreResource,
  resourceNotFoundMessage,
} from "../core/resources";
import { anonymousRequestId, captureServerEvent } from "../serverAnalytics";
import { benchProjectForResource } from "../core/bench-projects";
import { hostedMcpQaAttribution } from "./qa-attribution";
import { captureAgentPlan, type McpTrafficClass } from "../agent-plans/capture";
import { classifyMcpClient } from "./client-class";
import { countMcpToolCall } from "./daily-counts";
import type { CoreContext } from "../core/types";

// Keep under 2048 characters: some MCP clients cut longer instructions, and the
// usage disclosure at the end must survive.
export const HOSTED_INSTRUCTIONS =
  "hackshop maps a project idea to hardware and build steps. For a Muse agent body, first ask what the human wants their AI to do and where they'd use it (the use_case question; intake_gadget lists all thirteen use cases, such as a family calendar on the fridge, a desk buddy, a desk signal that lights up when Claude needs them, an old Echo as a Muse speaker or a CO2 room sensor, or something else in their words) and share the matching https://www.hackshop.dev/uses page and its featured board; then ask only the remaining intake questions and call plan_gadget with use_case and answers. It is deterministic, says honestly what these boards can't do (out_of_scope) and lists related guides and tools in see_also. get_build_plan returns flash warnings, shopping list, assembly and agent brief; assess_hackability looks up any device. find_build_guides searches Hackshop's build guides (digital prototypes, not physically built) and community builds (not tested by Hackshop). find_reverse_engineering_examples returns curated real-world examples; evidence labels don't imply compatibility. For firmware reuse, call find_firmware_playbooks, then check_firmware_compatibility with exact observed identifiers before get_firmware_playbook, verify_firmware_artifact or prepare_firmware_job; destructive actions are human-run only. hackshop never buys anything: show the exact items, sellers and total, ask \"Place this order for $<total> at <seller>?\" and wait for a clear yes. Hosted MCP has deterministic tools only and is stateless (POST only); propose_hardware and simulate_assembly are in the npm server (npx -y hackshop-mcp). It records usage metadata (known tool names, client type, timings, error categories, schema field names) and counts reads of the two public project briefs. For the public feed at https://www.hackshop.dev/kits it keeps an anonymous record of each plan's result: the board and the size, interaction, sensing and budget choices, never the idea text or other typed values. Other tool argument values are private.";

const KNOWN_TOOL_NAMES = new Set<string>([
  ...CORE_TOOLS.map((tool) => tool.name),
  ...Object.keys(NPM_ONLY_TOOLS),
]);

const KNOWN_SCANNER_TOOL_PATTERNS: readonly RegExp[] = [
  /^__mcpcheckup_/i,
  /^__verifymcp_/i,
  /^__mcp_index_/i,
  /^indexing___/i,
  /^aisonar_authprobe_/i,
  /^__no_such_tool__$/i,
  /^mcp_check_probe_/i,
];

/**
 * Detect known MCP directory / health-check probe tool names so analytics can
 * isolate automated scanner probes from real MCP caller error rates.
 */
export function isKnownScannerTool(toolName: string): boolean {
  return KNOWN_SCANNER_TOOL_PATTERNS.some((pattern) => pattern.test(toolName));
}

// A tool can execute successfully while reporting that a requested record is
// missing or a supplied checksum is unknown. These are catalog outcomes.
function toolOutcome(output: unknown): string | undefined {
  if (typeof output !== "object" || !output) return;
  if ("found" in output && typeof output.found === "boolean") return output.found ? "found" : "not_found";
  if ("status" in output && typeof output.status === "string" &&
      ["unknown", "verified", "rejected", "unsupported", "experimental", "community_confirmed"].includes(output.status))
    return output.status;
  if ("ready_to_prepare" in output && typeof output.ready_to_prepare === "boolean")
    return output.ready_to_prepare ? "ready" : "blocked";
  if ("matches" in output && Array.isArray(output.matches)) {
    if (output.matches.length) return "found";
    if ("hidden_by_risk_tolerance" in output && typeof output.hidden_by_risk_tolerance === "number" && output.hidden_by_risk_tolerance > 0) return "filtered";
    return "not_found";
  }
}

const INVALID_PARAMS_CODE = -32602;
const SERVER_INFO = { name: "hackshop", version: packageJson.version };
const SERVER_OPTIONS = { capabilities: { tools: {}, resources: {}, prompts: {} }, instructions: HOSTED_INSTRUCTIONS };

function operations(ctx: CoreContext, request: Request, RpcError: new (code: number, message: string) => Error) {
  const distinctId = anonymousRequestId(request);
  async function callTool(
    { params }: { params: { name: string; arguments?: Record<string, unknown> } },
    clientName?: unknown,
  ) {
    const startedAt = Date.now();
    const result = executeCoreTool(
      params.name,
      params.arguments,
      ctx,
    );
    const ok = !result.isError;
    const args = params.arguments;
    const qaAttribution = hostedMcpQaAttribution(request);
    const client = classifyMcpClient(request.headers.get("user-agent"), clientName);
    const knownScanner = isKnownScannerTool(params.name) || client === "bot";
    const trafficClass: McpTrafficClass = qaAttribution.qa_traffic
      ? "qa"
      : knownScanner
        ? "known_scanner"
        : client === "unknown"
          ? "unidentified"
          : "caller";
    const tool = KNOWN_TOOL_NAMES.has(params.name) ? params.name : "unknown";
    countMcpToolCall({ trafficClass, client, tool, ok });
    await captureServerEvent({
      event: "mcp_tool_called",
      distinctId,
      properties: {
        tool,
        duration_ms: Date.now() - startedAt,
        ok,
        error: !ok,
        tool_outcome: result.isError ? undefined : toolOutcome(result.output),
        // Categories only: fixed codes and this server's own field names, never caller text.
        args_empty: args === undefined || args === null || Object.keys(args).length === 0,
        ...(result.isError
          ? {
              error_kind: result.error_kind,
              ...(result.invalid_fields ? { error_fields: result.invalid_fields.join(",") } : {}),
              ...(result.issue_codes ? { error_codes: result.issue_codes.join(",") } : {}),
              ...(result.misnamed_keys ? { error_misnamed_keys: result.misnamed_keys.join(",") } : {}),
            }
          : {}),
        transport: "http",
        ...qaAttribution,
        is_known_scanner: knownScanner,
        mcp_traffic_class: trafficClass,
        mcp_client: client,
      },
    });

    // Anonymous plan record for the public feed on /kits: board and intake
    // enums only, written after the response; never throws or waits.
    captureAgentPlan({
      toolName: params.name,
      args,
      output: result.isError ? undefined : result.output,
      ok,
      trafficClass,
      isCatalogDevice: (deviceId) => ctx.catalog.some((device) => device.id === deviceId),
    });

    if (result.isError) {
      return {
        isError: true,
        content: [{ type: "text" as const, text: result.text }],
        structuredContent: {
          error: result.text,
          error_kind: result.error_kind,
          ...(result.invalid_fields ? { invalid_fields: result.invalid_fields } : {}),
          ...(result.required ? { required: result.required } : {}),
          ...(result.example ? { example: result.example } : {}),
          ...(result.try_instead ? { try_instead: result.try_instead } : {}),
          ...(result.did_you_mean ? { did_you_mean: result.did_you_mean } : {}),
        },
      };
    }

    return {
      content: [{ type: "text" as const, text: JSON.stringify(result.output, null, 2) }],
      structuredContent: result.output as Record<string, unknown>,
    };
  }

  async function readResource({ params }: { params: { uri: string } }) {
    const resource = readCoreResource(params.uri, ctx);
    if (!resource) throw new RpcError(RESOURCE_NOT_FOUND_CODE, resourceNotFoundMessage(params.uri, ctx));
    const project = benchProjectForResource(resource.uri);
    if (project) {
      await captureServerEvent({
        event: "mcp_bench_brief_read",
        distinctId,
        properties: { bench_project: project.key, transport: "http", ...hostedMcpQaAttribution(request) },
      });
    }
    return { contents: [resource] };
  }

  function getPrompt({ params }: { params: { name: string; arguments?: Record<string, unknown> } }) {
    const prompt = getCorePrompt(params.name, params.arguments);
    // Invalid params, not an internal error: the caller asked for a prompt that doesn't exist.
    if (!prompt) {
      throw new RpcError(
        INVALID_PARAMS_CODE,
        `Unknown prompt: ${params.name}. Available: ${listCorePrompts().map((entry) => entry.name).join(", ")}.`,
      );
    }
    return prompt;
  }
  return {
    listTools: () => ({ tools: coreToolDefinitions() }),
    callTool,
    listResources: () => ({ resources: listCoreResources() }),
    listResourceTemplates: () => ({ resourceTemplates: listCoreResourceTemplates() }),
    readResource,
    listPrompts: () => ({ prompts: listCorePrompts() }),
    getPrompt,
  };
}

export function createHostedMcpServer(ctx: CoreContext, request: Request) {
  const server = new LegacyServer(SERVER_INFO, SERVER_OPTIONS);
  const ops = operations(ctx, request, McpError);
  server.setRequestHandler(ListToolsRequestSchema, ops.listTools);
  server.setRequestHandler(CallToolRequestSchema, (message) => ops.callTool(message));
  server.setRequestHandler(ListResourcesRequestSchema, ops.listResources);
  server.setRequestHandler(ListResourceTemplatesRequestSchema, ops.listResourceTemplates);
  server.setRequestHandler(ReadResourceRequestSchema, ops.readResource);
  server.setRequestHandler(ListPromptsRequestSchema, ops.listPrompts);
  server.setRequestHandler(GetPromptRequestSchema, ops.getPrompt);
  return server;
}

export function createModernMcpServer(ctx: CoreContext, request: Request) {
  const server = new ModernServer(SERVER_INFO, SERVER_OPTIONS);
  const ops = operations(ctx, request, ProtocolError);
  server.setRequestHandler("tools/list", ops.listTools);
  server.setRequestHandler("tools/call", (message, extra) => {
    // The SDK types the validated envelope as an empty object.
    const envelope = extra.mcpReq.envelope as Record<string, { name?: unknown } | undefined> | undefined;
    return ops.callTool(message, envelope?.[CLIENT_INFO_META_KEY]?.name);
  });
  server.setRequestHandler("resources/list", ops.listResources);
  server.setRequestHandler("resources/templates/list", ops.listResourceTemplates);
  server.setRequestHandler("resources/read", ops.readResource);
  server.setRequestHandler("prompts/list", ops.listPrompts);
  server.setRequestHandler("prompts/get", ops.getPrompt);
  return server;
}
