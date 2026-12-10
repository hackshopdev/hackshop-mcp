import { describe, expect, it, vi } from "vitest";
import { CORE_TOOLS, NPM_ONLY_TOOLS } from "../src/core/tools.js";
import { createTelemetry, TELEMETRY_TOOL_NAMES } from "../src/telemetry.js";

// Telemetry must count every tool the npm server lists, not report most of
// them as "unknown"; the site route that receives the pings must accept the
// same names.

const captureServerEvent = vi.hoisted(() => vi.fn());
vi.mock("../site/lib/serverAnalytics", () => ({ captureServerEvent }));
// The root next/server test fixture has no `after`; run the callback inline.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  after: (fn: () => unknown) => void fn(),
}));

const REGISTRY_NAMES = [...CORE_TOOLS.map((tool) => tool.name), ...Object.keys(NPM_ONLY_TOOLS)];

describe("telemetry tool list", () => {
  it("equals the canonical tool registry", () => {
    expect([...TELEMETRY_TOOL_NAMES].sort()).toEqual([...REGISTRY_NAMES].sort());
    expect(TELEMETRY_TOOL_NAMES).toContain("get_build_plan");
    expect(TELEMETRY_TOOL_NAMES).toContain("propose_hardware");
    expect(TELEMETRY_TOOL_NAMES).toContain("simulate_assembly");
  });

  it("sends registry tool names as-is and anything else as unknown", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null));
    const t = createTelemetry("0.0.0", { XDG_CONFIG_HOME: "/nonexistent-hackshop-test" }, () => {});
    for (const tool of REGISTRY_NAMES) {
      t.send({ event: "mcp_tool_called", tool, success: true, duration_ms: 1 });
    }
    t.send({ event: "mcp_tool_called", tool: "my secret idea", success: true, duration_ms: 1 });
    const sent = fetchSpy.mock.calls.map((call) => JSON.parse(String(call[1]?.body)).tool);
    expect(sent).toEqual([...REGISTRY_NAMES, "unknown"]);
    fetchSpy.mockRestore();
  });

  it("is accepted by the site's /api/telemetry/mcp route for every registry tool", async () => {
    const { POST } = await import("../site/app/api/telemetry/mcp/route");
    const ping = (tool: string) =>
      POST(
        new Request("http://x/api/telemetry/mcp", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9" },
          body: JSON.stringify({
            event: "mcp_tool_called",
            install_id: "123e4567-e89b-42d3-a456-426614174000",
            mcp_version: "0.0.0",
            tool,
            success: true,
            duration_ms: 5,
          }),
        }),
      );
    for (const tool of [...REGISTRY_NAMES, "unknown", "a-tool-from-a-newer-client"]) {
      expect((await ping(tool)).status, tool).toBe(204);
    }
    const forwarded = captureServerEvent.mock.calls.map(
      ([arg]) => (arg as { properties: { tool?: string } }).properties.tool,
    );
    expect(forwarded).toEqual([...REGISTRY_NAMES, "unknown", "unknown"]);
  });
});
