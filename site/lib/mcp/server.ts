import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import {
  CallToolRequestSchema,
  GetPromptRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListPromptsRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  McpError,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import packageJson from "../../../package.json";
import {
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
import { hostedMcpQaAttribution } from "./qa-attribution";
import type { CoreContext } from "../core/types";

const HOSTED_INSTRUCTIONS =
  "hackshop maps a project idea to hardware and build steps. Use find_reverse_engineering_examples for curated real-world examples and research methods; evidence labels distinguish repeatable work from author demos and do not imply compatibility. For firmware reuse, call find_firmware_playbooks, then check_firmware_compatibility with exact observed identifiers; destructive actions are human-run only. For a Muse agent body, ask the human the intake questions from intake_gadget, then call plan_gadget with their answers; it is deterministic, instant and key-free. Use get_build_plan for the flash warnings, shopping list, machine-readable assembly and the agent brief. hackshop never buys anything: show the exact items, sellers and total, ask \"Place this order for $<total> at <seller>?\" and wait for a clear yes. Hosted MCP exposes deterministic tools only and is stateless (POST only); propose_hardware and simulate_assembly are in the npm server (npx -y hackshop-mcp) because they can cost money or need external workers. Hosted MCP logs tool names and timings only.";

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

export function createHostedMcpServer(ctx: CoreContext, request: Request): Server {
  const server = new Server(
    { name: "hackshop", version: packageJson.version },
    {
      capabilities: { tools: {}, resources: {}, prompts: {} },
      instructions: HOSTED_INSTRUCTIONS,
    },
  );
  const distinctId = anonymousRequestId(request);

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: coreToolDefinitions(),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (toolRequest) => {
    const startedAt = Date.now();
    const result = executeCoreTool(
      toolRequest.params.name,
      toolRequest.params.arguments,
      ctx,
    );
    const ok = !result.isError;
    const qaAttribution = hostedMcpQaAttribution(request);
    const knownScanner = isKnownScannerTool(toolRequest.params.name);
    await captureServerEvent({
      event: "mcp_tool_called",
      distinctId,
      properties: {
        tool: toolRequest.params.name,
        duration_ms: Date.now() - startedAt,
        ok,
        error: !ok,
        transport: "http",
        ...qaAttribution,
        is_known_scanner: knownScanner,
        mcp_traffic_class: knownScanner
          ? "known_scanner"
          : qaAttribution.qa_traffic
            ? "qa"
            : "caller",
      },
    });

    if (result.isError) {
      const structured: Record<string, unknown> = {};
      if (result.try_instead) structured.try_instead = result.try_instead;
      if (result.did_you_mean) structured.did_you_mean = result.did_you_mean;
      return {
        isError: true,
        content: [{ type: "text" as const, text: result.text }],
        ...(Object.keys(structured).length > 0
          ? { structuredContent: { error: result.text, ...structured } }
          : {}),
      };
    }

    return {
      content: [{ type: "text" as const, text: JSON.stringify(result.output, null, 2) }],
      structuredContent: result.output as Record<string, unknown>,
    };
  });

  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: listCoreResources(),
  }));

  server.setRequestHandler(ListResourceTemplatesRequestSchema, async () => ({
    resourceTemplates: listCoreResourceTemplates(),
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (resourceRequest) => {
    const resource = readCoreResource(resourceRequest.params.uri, ctx);
    if (!resource) {
      throw new McpError(
        RESOURCE_NOT_FOUND_CODE,
        resourceNotFoundMessage(resourceRequest.params.uri, ctx),
      );
    }
    return { contents: [resource] };
  });

  server.setRequestHandler(ListPromptsRequestSchema, async () => ({
    prompts: listCorePrompts(),
  }));

  server.setRequestHandler(GetPromptRequestSchema, async (promptRequest) => {
    const prompt = getCorePrompt(
      promptRequest.params.name,
      promptRequest.params.arguments,
    );
    if (!prompt) throw new Error(`Unknown prompt: ${promptRequest.params.name}`);
    return prompt;
  });

  return server;
}
