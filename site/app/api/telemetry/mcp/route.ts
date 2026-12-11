import { after } from "next/server";
import { z } from "zod";
import { captureServerEvent } from "@/lib/serverAnalytics";
import { CORE_ERROR_KINDS } from "@/lib/core/errors";
import { CORE_TOOLS, NPM_ONLY_TOOLS } from "@/lib/core/tools";

export const runtime = "nodejs";

// Receives anonymous usage pings from the hackshop-mcp npm package
// (src/telemetry.ts). The MCP server runs on users' machines over stdio, so
// this is the only way to see it being used. Payload is metadata only: tool
// name, timing, success, an error category, versions. Never idea text or tool
// arguments.

const shortText = z.string().trim().max(80);

// Tool names the npm server can report, derived from the canonical registry
// (site/lib/core/tools.ts mirrors src/core/tools.ts) so new tools are counted
// instead of collapsing into "unknown". Must match TELEMETRY_TOOL_NAMES in
// src/telemetry.ts; test/telemetry-tools.test.ts checks both.
const KNOWN_TELEMETRY_TOOLS: ReadonlySet<string> = new Set([
  ...CORE_TOOLS.map((tool) => tool.name),
  ...Object.keys(NPM_ONLY_TOOLS),
]);

// Error categories the npm server can report: the core tool error kinds plus
// its buckets for thrown errors. Must match TELEMETRY_ERROR_KINDS in
// src/telemetry.ts. Anything else (a newer client's category, or free text)
// is stored as "other", so the event still counts and no text gets through.
const KNOWN_ERROR_KINDS: ReadonlySet<string> = new Set([
  ...CORE_ERROR_KINDS,
  "tool_error",
  "timeout",
  "error",
]);

const telemetryEvent = z.object({
  event: z.enum(["mcp_server_started", "mcp_tool_called"]),
  install_id: z.string().uuid(),
  mcp_version: shortText,
  client_name: shortText.optional(),
  client_version: shortText.optional(),
  client_sampling: z.boolean().optional(),
  // A newer npm client may report a tool this deployment does not know yet:
  // count it as "unknown" rather than dropping the whole event.
  tool: shortText
    .transform((tool) => (KNOWN_TELEMETRY_TOOLS.has(tool) ? tool : "unknown"))
    .optional(),
  success: z.boolean().optional(),
  degraded: z.boolean().optional(),
  error_kind: z
    .unknown()
    .transform((kind) => (typeof kind === "string" && KNOWN_ERROR_KINDS.has(kind) ? kind : "other"))
    .optional(),
  duration_ms: z.number().int().min(0).max(600_000).optional(),
  platform: shortText.optional(),
  node_version: shortText.optional(),
});

const RATE_LIMIT = 600;
const RATE_WINDOW_MS = 60 * 60 * 1000;
const MAX_BUCKETS = 10_000;
const buckets = new Map<string, { count: number; resetAt: number }>();

function allow(ip: string): boolean {
  const now = Date.now();
  if (buckets.size >= MAX_BUCKETS) {
    for (const [key, b] of buckets) if (b.resetAt < now) buckets.delete(key);
  }
  const b = buckets.get(ip);
  if (!b || b.resetAt < now) {
    buckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  b.count += 1;
  return b.count <= RATE_LIMIT;
}

export async function POST(req: Request): Promise<Response> {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";
  if (!allow(ip)) return new Response(null, { status: 429 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = telemetryEvent.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 400 });

  const { event, install_id, ...properties } = parsed.data;
  after(() =>
    captureServerEvent({
      event,
      distinctId: `mcp_${install_id}`,
      properties: { ...properties, surface: "mcp" },
    }),
  );
  return new Response(null, { status: 204 });
}
