import { afterEach, describe, expect, it, vi } from "vitest";
import { planRecordFromCall } from "../site/lib/agent-plans/capture";
import { toAgentPlanRows } from "../site/lib/agent-plans/feed";
import { agentPlanSentence, planCountLabel, relativeDay } from "../site/lib/agent-plans/present";

const globals = globalThis as typeof globalThis & { __supabaseCreateClientMock?: unknown };
const SECRET_IDEA = "a pocket gizmo that whispers grandma Rosalind's secret pie recipe zq7x";
const ALLOWED_KEYS = ["budget", "device_id", "interaction", "sensing", "size", "tool", "use_slug"];
const HEADERS = { "content-type": "application/json", accept: "application/json, text/event-stream" };

afterEach(() => {
  vi.resetModules();
  vi.restoreAllMocks();
  delete process.env.SUPABASE_SECRET_KEY;
  delete globals.__supabaseCreateClientMock;
});

function captureInserts(options: { fail?: boolean } = {}) {
  const inserts: Array<{ table: string; row: unknown }> = [];
  const counts: Array<Record<string, unknown>> = [];
  const createClient = vi.fn(() => ({
    rpc: async (_name: string, params: Record<string, unknown>) => {
      counts.push(params);
      return { error: null };
    },
    from: (table: string) => ({
      insert: async (row: unknown) => {
        inserts.push({ table, row });
        if (options.fail) throw new Error("db down");
        return { error: null };
      },
    }),
  }));
  globals.__supabaseCreateClientMock = createClient;
  return { inserts, counts, createClient };
}

async function callTool(name: string, args: unknown, query = "", userAgent: string | null = "Claude-User") {
  const { POST } = await import("../site/app/mcp/route");
  const response = await POST(new Request(`https://www.hackshop.dev/mcp${query}`, {
    method: "POST",
    headers: userAgent === null ? HEADERS : { ...HEADERS, "user-agent": userAgent },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  }));
  const body = await response.json();
  await new Promise((resolve) => setTimeout(resolve, 10));
  return { status: response.status, body };
}

const isCatalog = (id: string) => ["m5stack-sticks3", "seeed-reterminal-e1001"].includes(id);

describe("planRecordFromCall", () => {
  it("keeps only enums and a catalog board, never free text", () => {
    const record = planRecordFromCall(
      "plan_gadget",
      { idea: SECRET_IDEA, answers: { size: "pocket", interaction: "voice", sensing: "none", budget: "under-50", note: SECRET_IDEA }, owned_device_ids: ["my-secret-box"] },
      { picks: [{ device_id: "m5stack-sticks3", why: SECRET_IDEA }], use_case: { slug: "push-to-talk-remote" }, inferred_size: "pocket", notes: [SECRET_IDEA] },
      isCatalog,
    );
    expect(record).toEqual({
      tool: "plan_gadget", device_id: "m5stack-sticks3", use_slug: "push-to-talk-remote",
      size: "pocket", interaction: "voice", sensing: "none", budget: "under-50",
    });
    expect(JSON.stringify(record)).not.toContain("zq7x");
  });

  it("drops values that aren't known enum values or catalog ids", () => {
    expect(planRecordFromCall("plan_gadget", {}, { picks: [{ device_id: "not-in-catalog" }] }, isCatalog)).toBeNull();
    expect(planRecordFromCall("plan_gadget", {}, { picks: [] }, isCatalog)).toBeNull();
    const record = planRecordFromCall(
      "plan_gadget",
      { answers: { size: SECRET_IDEA, interaction: "telepathy", budget: 12 } },
      { picks: [{ device_id: "m5stack-sticks3" }], use_case: { slug: SECRET_IDEA }, inferred_size: "any", budget_usd: 40 },
      isCatalog,
    );
    expect(record).toEqual({
      tool: "plan_gadget", device_id: "m5stack-sticks3", use_slug: null,
      size: null, interaction: null, sensing: null, budget: "under-50",
    });
  });

  it("records the board for get_build_plan and nothing for other tools", () => {
    expect(planRecordFromCall("get_build_plan", { device_id: "sticks3" }, { device_id: "m5stack-sticks3" }, isCatalog))
      .toMatchObject({ tool: "get_build_plan", device_id: "m5stack-sticks3", size: null });
    expect(planRecordFromCall("find_build_guides", { query: SECRET_IDEA }, { device_id: "m5stack-sticks3" }, isCatalog)).toBeNull();
  });
});

describe("hosted MCP capture", () => {
  it("stores one anonymous row per successful plan with only the allowed fields", async () => {
    process.env.SUPABASE_SECRET_KEY = "service-role-test";
    const { inserts, createClient } = captureInserts();
    const { body } = await callTool("plan_gadget", {
      idea: SECRET_IDEA,
      answers: { size: "pocket", interaction: "voice", sensing: "none", budget: "under-50" },
    });
    expect(body.result.isError).toBeFalsy();
    expect(inserts).toHaveLength(1);
    expect(inserts[0]!.table).toBe("agent_plans");
    const row = inserts[0]!.row as Record<string, unknown>;
    expect(Object.keys(row).sort()).toEqual(ALLOWED_KEYS);
    expect(row).toMatchObject({ tool: "plan_gadget", size: "pocket", interaction: "voice", sensing: "none", budget: "under-50" });
    expect(row.device_id).toBe(body.result.structuredContent.picks[0].device_id);
    expect(JSON.stringify(inserts)).not.toMatch(/zq7x|Rosalind|pie/);
    // The client gets the project URL and key only: nothing from the request.
    expect(JSON.stringify(createClient.mock.calls)).not.toMatch(/zq7x|user-agent|x-forwarded-for/i);
  });

  it("does not publish an alternative board for a rejected directory reference", async () => {
    process.env.SUPABASE_SECRET_KEY = "service-role-test";
    const { inserts } = captureInserts();
    const { body } = await callTool("plan_gadget", { idea: "voice assistant for rokid-glasses-2" });
    expect(body.result.structuredContent.fit).toBe("none");
    expect(body.result.structuredContent.picks.length).toBeGreaterThan(0);
    expect(inserts).toHaveLength(0);
  });

  it("records get_build_plan's resolved board", async () => {
    process.env.SUPABASE_SECRET_KEY = "service-role-test";
    const { inserts } = captureInserts();
    await callTool("get_build_plan", { device_id: "sticks3" });
    expect(inserts.map((i) => i.row)).toEqual([{
      tool: "get_build_plan", device_id: "m5stack-sticks3", use_slug: null,
      size: null, interaction: null, sensing: null, budget: null,
    }]);
  });

  it("skips QA traffic, known scanners, failed calls and other tools", async () => {
    process.env.SUPABASE_SECRET_KEY = "service-role-test";
    const { inserts } = captureInserts();
    await callTool("plan_gadget", { idea: SECRET_IDEA }, "?qa=1");
    await callTool("plan_gadget", { idea: SECRET_IDEA }, "?pb_traffic_type=qa");
    await callTool("__mcpcheckup_probe", {});
    await callTool("plan_gadget", { idea: 42 });
    await callTool("find_build_guides", { query: "lamp" });
    expect(inserts).toEqual([]);
  });

  it("leaves bots and unidentified clients out of the feed but still counts them", async () => {
    process.env.SUPABASE_SECRET_KEY = "service-role-test";
    const { inserts, counts } = captureInserts();
    const idea = { idea: "desk voice assistant under $50" };
    await callTool("plan_gadget", idea, "", "BrickBlueBot/0.1 (+https://brick.blue/bot?h=www.hackshop.dev; agentic-web registry)");
    await callTool("plan_gadget", idea, "", "node");
    await callTool("plan_gadget", idea, "", null);
    expect(inserts).toEqual([]);
    await callTool("plan_gadget", idea, "", "openai-mcp/1.0.0 (Codex)");
    expect(inserts).toHaveLength(1);
    await callTool("no_such_tool_zq7x", {}, "", "Cursor/3.1 (darwin arm64)");
    await callTool("plan_gadget", idea, "?qa=1");
    expect(counts.map((c) => [c.p_traffic_class, c.p_client, c.p_tool, c.p_ok])).toEqual([
      ["known_scanner", "bot", "plan_gadget", true],
      ["unidentified", "unknown", "plan_gadget", true],
      ["unidentified", "unknown", "plan_gadget", true],
      ["caller", "openai", "plan_gadget", true],
      ["caller", "cursor", "unknown", false],
      ["qa", "claude", "plan_gadget", true],
    ]);
    expect(JSON.stringify(counts)).not.toMatch(/zq7x|brick|desk voice/i);
  });

  it("is a no-op without the service-role key", async () => {
    const { inserts, createClient } = captureInserts();
    const { body } = await callTool("plan_gadget", { idea: SECRET_IDEA });
    expect(body.result.isError).toBeFalsy();
    expect(inserts).toEqual([]);
    expect(createClient).not.toHaveBeenCalled();
  });

  it("never lets a storage failure reach the tool response", async () => {
    process.env.SUPABASE_SECRET_KEY = "service-role-test";
    const { inserts } = captureInserts({ fail: true });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { status, body } = await callTool("plan_gadget", { idea: "an air quality monitor I can talk to" });
    expect(status).toBe(200);
    expect(body.result.isError).toBeFalsy();
    expect(body.result.structuredContent.picks.length).toBeGreaterThan(0);
    expect(inserts).toHaveLength(1);
  });
});

describe("agent plans feed", () => {
  it("parses rows from recent_agent_plans and drops anything malformed", () => {
    const rows = toAgentPlanRows([
      { last_at: "2026-12-14T10:00:00Z", tool: "plan_gadget", device_id: "m5stack-sticks3", use_slug: null, size: "pocket", interaction: "voice", sensing: null, budget: "under-50", plan_count: "2" },
      { last_at: "2026-12-14T10:00:00Z", tool: "plan_gadget", device_id: "m5stack-sticks3", use_slug: null, size: "huge", interaction: null, sensing: null, budget: null, plan_count: 1 },
      { last_at: "2026-12-14T10:00:00Z", tool: "propose_hardware", device_id: "x", use_slug: null, size: null, interaction: null, sensing: null, budget: null, plan_count: 1 },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.plan_count).toBe(2);
    expect(toAgentPlanRows(null)).toEqual([]);
  });

  it("describes plans in plain words", () => {
    const base = { tool: "plan_gadget" as const, device_id: "m5stack-sticks3", use_slug: null, size: null, interaction: null, sensing: null, budget: null };
    expect(agentPlanSentence({ ...base, size: "pocket", interaction: "voice", budget: "under-50" })).toBe("An agent planned a pocket-sized voice gadget, up to $50");
    expect(agentPlanSentence({ ...base, interaction: "touch", sensing: "air-quality" })).toBe("An agent planned a touchscreen gadget that senses air quality");
    expect(agentPlanSentence({ ...base, use_slug: "desk-buddy", budget: "no-limit" })).toBe("An agent planned a desk buddy to talk to");
    expect(agentPlanSentence(base)).toBe("An agent planned a gadget");
    expect(agentPlanSentence({ ...base, tool: "get_build_plan" })).toBe("An agent pulled up the build plan");
    expect(planCountLabel(1)).toBeNull();
    expect(planCountLabel(3)).toBe("planned 3 times");
  });

  it("uses relative days, never exact times", () => {
    const now = new Date("2026-12-15T08:00:00Z");
    expect(relativeDay("2026-12-15T01:00:00Z", now)).toBe("today");
    expect(relativeDay("2026-12-14T23:30:00Z", now)).toBe("yesterday");
    expect(relativeDay("2026-12-12T12:00:00Z", now)).toBe("3 days ago");
    expect(relativeDay("2026-11-20T12:00:00Z", now)).toBe("3 weeks ago");
    expect(relativeDay("garbage", now)).toBe("recently");
  });
});
