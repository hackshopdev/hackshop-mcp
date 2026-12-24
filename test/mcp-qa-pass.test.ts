import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { POST } from "../site/app/mcp/route";
import { loadBuildGuides } from "../src/build-guides/load.js";
import { loadCatalog } from "../src/catalog/load.js";
import { findFirmwarePlaybooks } from "../src/core/firmware-tools.js";
import { MOVEMENT_WARNING, planGadget, planGadgetInput } from "../src/core/plan-gadget.js";
import { findReverseEngineeringExamples } from "../src/core/reverse-engineering-tools.js";
import { CORE_TOOLS } from "../src/core/tools.js";
import type { CoreContext } from "../src/core/types.js";
import { loadFirmwarePlaybooks } from "../src/firmware/load.js";
import { Platforms } from "../src/platforms/schema.js";
import { loadReverseEngineeringExamples } from "../src/reverse-engineering/load.js";
import { STDIO_INSTRUCTIONS, createToolRunner } from "../src/server.js";

// Findings from the hosted + stdio QA pass (2026-12-21).

const { devices } = loadCatalog();
const platforms = Platforms.parse(
  JSON.parse(readFileSync(join(process.cwd(), "platforms.json"), "utf8")),
);
const ctx: CoreContext = {
  catalog: devices,
  buildGuides: loadBuildGuides(),
  firmwarePlaybooks: loadFirmwarePlaybooks(),
  reverseEngineeringExamples: loadReverseEngineeringExamples(),
  platforms,
  printablesFor: () => [],
  siteUrl: "https://www.hackshop.dev",
};
const plan = (input: Record<string, unknown>) => planGadget(planGadgetInput.parse(input), ctx);

async function rpc(method: string, params?: unknown) {
  const response = await POST(new Request("https://www.hackshop.dev/mcp", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }));
  return response.json();
}

// Some MCP clients cut server instructions at 2048 characters; the usage
// disclosure and the purchase rule sit near the end and must survive.
const CLIENT_INSTRUCTION_LIMIT = 2048;

describe("server instructions", () => {
  it("hosted: fits the client limit, keeps the usage disclosure and names every hosted tool", async () => {
    const init = await rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "vitest", version: "0" },
    });
    const text: string = init.result.instructions;
    expect(text.length).toBeLessThanOrEqual(CLIENT_INSTRUCTION_LIMIT);
    expect(text).toContain("Other tool argument values are private.");
    expect(text).toContain("never the idea text");
    for (const tool of CORE_TOOLS) expect(text, tool.name).toContain(tool.name);
    expect(text).toMatch(/propose_hardware and simulate_assembly are in the npm server/);
  });

  it("stdio: fits the client limit and names every stdio tool", () => {
    expect(STDIO_INSTRUCTIONS.length).toBeLessThanOrEqual(CLIENT_INSTRUCTION_LIMIT);
    for (const name of [...CORE_TOOLS.map((tool) => tool.name), "propose_hardware", "simulate_assembly"]) {
      expect(STDIO_INSTRUCTIONS, name).toContain(name);
    }
    expect(STDIO_INSTRUCTIONS).toContain("HACKSHOP_TELEMETRY=0");
  });
});

describe("stdio tool runner", () => {
  const runTool = createToolRunner({ devices, platforms });

  it("answers an unknown tool with a tool error, not a JSON-RPC internal error", async () => {
    const result = await runTool("no_such_tool", {});
    expect(result.isError).toBe(true);
    expect(result.errorKind).toBe("unknown_tool");
    expect(result.out).toMatchObject({ error_kind: "unknown_tool" });
    expect(result.text).toContain("propose_hardware");
    expect(result.text).toContain("plan_gadget");
  });
});

describe("hosted MCP: unknown prompt", () => {
  it("is invalid params (-32602), not an internal error", async () => {
    const body = await rpc("prompts/get", { name: "nope", arguments: {} });
    expect(body.error.code).toBe(-32602);
    expect(body.error.message).toContain("plan-muse-gadget");
  });
});

describe("find_reverse_engineering_examples: non-Latin queries", () => {
  it("doesn't treat a Japanese query as empty and return every example", () => {
    const all = findReverseEngineeringExamples({ query: "", limit: 50 }, ctx);
    const ja = findReverseEngineeringExamples({ query: "冷蔵庫に貼る家族カレンダー", limit: 50 }, ctx);
    expect(all.total).toBeGreaterThan(0);
    // カレンダー is searched as "calendar": some examples, never the whole library.
    expect(ja.total).toBeGreaterThan(0);
    expect(ja.total).toBeLessThan(all.total);
    // ASCII queries behave as before.
    expect(findReverseEngineeringExamples({ query: "echo", limit: 50 }, ctx).total).toBeGreaterThan(0);
  });
});

describe("find_firmware_playbooks: risk filter", () => {
  it("says when the risk tolerance hid a matching playbook", () => {
    const hidden = findFirmwarePlaybooks(
      { query: "tasmota", device_id: "shelly-1", risk_tolerance: "moderate", limit: 3 },
      ctx,
    );
    expect(hidden.matches).toEqual([]);
    expect(hidden.hidden_by_risk_tolerance).toBe(1);
    expect(hidden.note).toMatch(/risk_tolerance "moderate"/);

    const high = findFirmwarePlaybooks(
      { query: "tasmota", device_id: "shelly-1", risk_tolerance: "high", limit: 3 },
      ctx,
    );
    expect(high.matches.map((match) => match.playbook_id)).toEqual(["tasmota-shelly-1"]);
    expect(high).not.toHaveProperty("note");
  });
});

describe("plan_gadget honesty", () => {
  it.each([
    "a robot that drives around the house with motors",
    "a motorized turntable that rotates my plant",
  ])("flags movement for inflected words: %s", (idea) => {
    const out = plan({ idea });
    expect(out.out_of_scope).toContain("movement");
    expect(out.warnings).toContain(MOVEMENT_WARNING);
    expect(out.fit).not.toBe("all");
  });

  it("still ignores hard drives", () => {
    expect(plan({ idea: "back up my hard drives to the NAS" }).out_of_scope).not.toContain("movement");
  });

  it("flags GPS and cellular, alone or next to a need the boards meet", () => {
    const tracker = plan({ idea: "a GPS tracker for my bike" });
    expect(tracker.out_of_scope).toEqual(["gps-cellular"]);
    expect(tracker.fit).toBe("none");
    const mixed = plan({ idea: "a voice assistant on my bike with GPS navigation" });
    expect(mixed.out_of_scope).toContain("gps-cellular");
    expect(mixed.fit).toBe("partial");
    // A robot mower merely has GPS; it isn't a pointer for this idea.
    expect(JSON.stringify(mixed.see_also.tools)).not.toContain("openmower");
    expect(plan({ idea: "自転車の位置情報を知りたい" }).out_of_scope).toContain("gps-cellular");
  });

  it("does not flag in-scope ideas", () => {
    for (const idea of ["a desk buddy I can talk to", "a family calendar on the fridge", "a CO2 sensor for my room"]) {
      expect(plan({ idea }).out_of_scope, idea).toEqual([]);
    }
  });

  it("reads `query` as the idea instead of planning an empty request", () => {
    const out = plan({ query: "a desk signal that lights up when Claude needs me" });
    expect(out.use_case?.slug).toBe("claude-lamp");
    expect(plan({ idea: "a desk buddy", query: "ignored" }).use_case?.slug).toBe("desk-buddy");
  });
});
