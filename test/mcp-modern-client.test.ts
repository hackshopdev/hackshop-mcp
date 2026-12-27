import { expect, it, vi } from "vitest";
import { OPTIONS, POST } from "../site/app/mcp/route";

async function call(method: string, params: Record<string, unknown> = {}, name?: string, clientName = "hackshop-sdk-qa") {
  const body = { jsonrpc: "2.0", id: 1, method, params: { ...params, _meta: {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientInfo": { name: clientName, version: "1" },
    "io.modelcontextprotocol/clientCapabilities": {},
  } } };
  const response = await POST(new Request("https://www.hackshop.dev/mcp?qa=1", {
    method: "POST", body: JSON.stringify(body), headers: {
      accept: "application/json, text/event-stream", "content-type": "application/json",
      "mcp-method": method, "mcp-protocol-version": "2026-07-28", ...(name ? { "mcp-name": name } : {}),
    },
  }));
  expect(response.status).toBe(200);
  return (await response.json()).result;
}

it("serves the current MCP discovery, listing, and build without a legacy handshake", async () => {
  const discover = await call("server/discover");
  expect(discover.supportedVersions).toContain("2026-07-28");
  expect(discover._meta["io.modelcontextprotocol/serverInfo"].name).toBe("hackshop");
  expect((await call("tools/list")).tools).toHaveLength(11);
  const build = await call("tools/call", { name: "get_build_plan", arguments: { device_id: "m5stack-sticks3" } }, "get_build_plan");
  expect(build.structuredContent.device_id).toBe("m5stack-sticks3");
  const preflight = await OPTIONS();
  for (const header of ["mcp-method", "mcp-name", "mcp-protocol-version"]) {
    expect(preflight.headers.get("access-control-allow-headers")).toContain(header);
  }
});

it("records discovery with fixed client metadata", async () => {
  const events: { event: string; properties: Record<string, unknown> }[] = [];
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test");
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    events.push(JSON.parse(String(init.body)));
    return Response.json({});
  });
  try {
    await call("server/discover");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ event: "mcp_protocol_discovered", properties: {
      protocol_version: "2026-07-28", qa_traffic: true,
    } });
    expect(JSON.stringify(events)).not.toContain("hackshop-sdk-qa");
  } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
});


it("returns the full Markdown Signal brief and marks its hosted read as QA", async () => {
  const events: { event: string; properties: Record<string, unknown> }[] = [];
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test");
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    events.push(JSON.parse(String(init.body)));
    return Response.json({});
  });
  try {
    const uri = "hackshop://bench/signal/brief";
    const content = (await call("resources/read", { uri }, uri)).contents[0];
    expect(content).toMatchObject({ uri, mimeType: "text/markdown" });
    expect(content.text).toContain("## Acceptance check");
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ event: "mcp_bench_brief_read", properties: { bench_project: "signal", qa_traffic: true } });
  } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
});

it("labels a tool call by the client name sent with the request, never storing the name", async () => {
  const events: { event: string; properties: Record<string, unknown> }[] = [];
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test");
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    events.push(JSON.parse(String(init.body)));
    return Response.json({});
  });
  try {
    await call("tools/call", { name: "get_build_plan", arguments: { device_id: "m5stack-sticks3" } }, "get_build_plan", "cursor-vscode");
    await call("tools/call", { name: "get_build_plan", arguments: { device_id: "m5stack-sticks3" } }, "get_build_plan", "registry-prober-zq7x");
    expect(events.map((event) => [event.properties.mcp_client, event.properties.is_known_scanner])).toEqual([
      ["cursor", false], ["bot", true],
    ]);
    expect(JSON.stringify(events)).not.toMatch(/zq7x|cursor-vscode/);
  } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
});
