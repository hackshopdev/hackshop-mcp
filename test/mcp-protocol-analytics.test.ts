import { afterEach, expect, it, vi } from "vitest";
import { POST } from "../site/app/mcp/route";

const headers = { accept: "application/json, text/event-stream", "content-type": "application/json" };

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function capture() {
  const events: { event: string; properties: Record<string, unknown> }[] = [];
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_test");
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    events.push(JSON.parse(String(init.body)));
    return Response.json({});
  });
  return events;
}

async function post(body: string, extraHeaders: Record<string, string> = {}) {
  return POST(new Request("https://www.hackshop.dev/mcp?qa=1", {
    method: "POST", headers: { ...headers, ...extraHeaders }, body,
  }));
}

it("classifies transport rejections with bounded method and client metadata", async () => {
  const events = capture();
  vi.stubEnv("VERCEL_GIT_COMMIT_SHA", "123456789abcdef0123456789abcdef012345678");
  const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  const response = await post(body, { "mcp-protocol-version": "2000-01-01", "user-agent": "Claude-User/private-value" });
  expect(response.status).toBe(400);
  expect((await response.json()).error.code).toBe(-32000);
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({ event: "mcp_transport_rejected", properties: {
    status: 400, reason: "unsupported_protocol_version", rpc_method: "tools/list",
    rpc_code: -32000, release: "123456789abc",
    client_family: "anthropic", qa_traffic: true,
  } });
  expect(JSON.stringify(events)).not.toContain("private-value");
});

it("preserves parse, header and oversized-body behavior and omits unknown method names", async () => {
  const events = capture();
  expect((await post("{")).status).toBe(400);
  expect((await post(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }), { accept: "application/json" })).status).toBe(406);
  expect((await post(JSON.stringify({ method: "private-call" }))).status).toBe(400);
  const long = JSON.stringify({ id: 1, jsonrpc: "2.0", method: "tools/list", params: { label: "A".repeat(10000) } });
  expect((await post(long, { "mcp-protocol-version": "later" })).status).toBe(400);
  expect((await post(long)).status).toBe(200);
  expect(events.map(x => x.properties.reason)).toEqual(["invalid_json", "accept_header", "invalid_rpc_envelope", "missing_rpc_envelope"]);
  expect(events.at(-1)?.properties.rpc_method).toBe("unavailable");
  expect(JSON.stringify(events)).not.toMatch(/private-call|AAAAAA/);
});

it("keeps a completed lookup distinct from a found or verified result", async () => {
  const events = capture();
  const call = (name: string, args: object) => post(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }));
  await call("get_firmware_playbook", { playbook_id: "missing-playbook" });
  await call("assess_hackability", { device_name: "zzqqq-nothing-like-anything" });
  await call("verify_firmware_artifact", { playbook_id: "openwrt-gl-mt3000", filename: "test.bin", source_url: "https://example.com/test.bin", sha256: "0".repeat(64) });
  expect(events.map(x => x.properties.tool_outcome)).toEqual(["not_found", "not_found", "unknown"]);
  expect(events.every(x => x.properties.ok === true)).toBe(true);
});

it("does not count risk-filtered results as a missing catalog entry or log the search", async () => {
  const events = capture();
  const search = (args: object) => post(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "find_firmware_playbooks", arguments: args } }));
  await search({ query: "zzqqlocalprivate" });
  await search({ query: "tasmota", device_id: "shelly-1", risk_tolerance: "moderate" });
  await search({ query: "ＳｏｕｎｄＴｏｕｃｈ　１０" });
  expect(events.map(x => x.properties.tool_outcome)).toEqual(["not_found", "filtered", "found"]);
  expect(events.every(x => x.properties.ok)).toBe(true);
  expect(JSON.stringify(events)).not.toMatch(/zzqqlocalprivate|shelly-1|tasmota|Ｓｏｕｎｄ/);
});
