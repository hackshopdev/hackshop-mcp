import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { loadCoreContext } from "../../lib/mcp/context";
import {
  checkAndConsumeMcpCredits,
  clientIpFromRequest,
  creditGateErrorResponse,
  creditHeaders,
  DEFAULT_FREE_DAILY_CALLS,
  inspectRpcBody,
} from "../../lib/mcp/credits";
import { createHostedMcpServer } from "../../lib/mcp/server";
import {
  anonymousRequestId,
  captureServerEvent,
  classifyUserAgent,
} from "../../lib/serverAnalytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const FREE_MAX_REQUESTS = 300;
const PRO_MAX_REQUESTS = 600;
const hits = new Map<string, { count: number; resetAt: number }>();

// The hosted MCP is stateless JSON-RPC over POST. It never issues an
// mcp-session-id, so there is no SSE stream to GET and no session to DELETE.
const ALLOW = "POST, OPTIONS";

// Public endpoint for browser-based agents: any origin may call it.
const CORS_HEADERS: Readonly<Record<string, string>> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, accept, mcp-session-id, mcp-protocol-version, authorization",
  "Access-Control-Expose-Headers": "mcp-session-id",
  "Access-Control-Max-Age": "86400",
};

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: { ...CORS_HEADERS, Allow: ALLOW, "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  let rawBody = "";
  try {
    rawBody = await request.text();
  } catch {
    rawBody = "";
  }

  let parsedBody: unknown = null;
  try {
    parsedBody = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    // Let the transport return standard JSON-RPC parse errors.
  }

  const creditCheck = checkAndConsumeMcpCredits(request, parsedBody);
  if (!allowRequest(request, creditCheck.tier !== "free")) {
    return rateLimitResponse();
  }

  if (!creditCheck.allowed) {
    const { rpcId } = inspectRpcBody(parsedBody);
    await captureServerEvent({
      event: "mcp_credit_gate_triggered",
      distinctId: anonymousRequestId(request),
      properties: {
        tier: creditCheck.tier,
        limit: creditCheck.limit,
        tool_count: creditCheck.cost,
        client_family: classifyUserAgent(request.headers.get("user-agent")),
        simulated: creditCheck.simulatedExhaustion,
      },
    });
    return creditGateErrorResponse(rpcId, creditCheck, CORS_HEADERS);
  }

  const forwardedRequest = new Request(request.url, {
    method: request.method,
    headers: request.headers,
    body: rawBody,
  });

  const server = createHostedMcpServer(loadCoreContext(), forwardedRequest);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return withHeaders(
    await transport.handleRequest(forwardedRequest),
    creditHeaders(creditCheck),
  );
}

export async function DELETE() {
  return methodNotAllowed(
    "DELETE is not supported: this MCP server is stateless and has no sessions to end. Use POST.",
  );
}

export async function GET(request: Request) {
  const accept = request.headers.get("accept") ?? "";
  if (accept.includes("text/html")) {
    return new Response(
      `<!doctype html><html><head><title>hackshop MCP</title></head><body><main><h1>hackshop MCP</h1><p>Add this connector at <code>https://www.hackshop.dev/mcp</code>. It is stateless: send JSON-RPC with POST. Start with <code>intake_gadget</code>, then <code>plan_gadget</code> for Muse agent bodies and <code>get_build_plan</code> for shopping, assembly, flashing and pairing. hackshop never buys anything; your agent asks before every order.</p><p>Free tier includes ${DEFAULT_FREE_DAILY_CALLS} hosted tool calls/day. <a href="/pro">Hosted MCP Pro &amp; API keys</a> · <a href="/#use-with-your-agent">Use with your agent</a></p></main></body></html>`,
      {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    );
  }

  return methodNotAllowed(
    "GET is not supported: this MCP server is stateless JSON-RPC with no SSE stream. Use POST.",
  );
}

function methodNotAllowed(message: string): Response {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32000, message },
    }),
    {
      status: 405,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        Allow: ALLOW,
      },
    },
  );
}

function withHeaders(
  response: Response,
  extraHeaders: Record<string, string> = {},
): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  for (const [name, value] of Object.entries(CORS_HEADERS)) headers.set(name, value);
  for (const [name, value] of Object.entries(extraHeaders)) headers.set(name, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function rateLimitResponse(): Response {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: null,
      error: { code: -32000, message: "Rate limit exceeded. Try again later." },
    }),
    {
      status: 429,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
}

function allowRequest(request: Request, isPro: boolean): boolean {
  const now = Date.now();
  const key = `${isPro ? "pro" : "free"}:${clientIpFromRequest(request)}`;
  const max = isPro ? PRO_MAX_REQUESTS : FREE_MAX_REQUESTS;
  const current = hits.get(key);
  if (!current || current.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  if (current.count >= max) return false;
  current.count += 1;
  return true;
}
