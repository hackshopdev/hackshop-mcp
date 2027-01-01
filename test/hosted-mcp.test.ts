import { describe, expect, it, vi } from "vitest";
import { POST } from "../site/app/mcp/route";

const HEADERS = {
  "content-type": "application/json",
  accept: "application/json, text/event-stream",
};

async function rpc(method: string, params?: unknown) {
  const response = await POST(new Request("https://www.hackshop.dev/mcp", {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }));
  expect(response.status).toBeLessThan(500);
  return response.json();
}

describe("hosted MCP route", () => {
  it("declares deterministic tool effects and task-focused descriptions for directory clients", async () => {
    const { result } = await rpc("tools/list");
    for (const tool of result.tools) {
      expect(tool.annotations).toEqual({
        title: tool.title,
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      });
      expect(tool.description).not.toMatch(/ask the human|ask the intake|then call|call check_firmware_compatibility/i);
    }
    const { result: build } = await rpc("tools/call", {
      name: "get_build_plan", arguments: { device_id: "m5stack-sticks3" },
    });
    expect(JSON.stringify(build.structuredContent)).not.toMatch(/[?&](?:tag|campid|affiliate_id)=/i);
  });

  it("handles initialize, deterministic tools and resources", async () => {
    const init = await rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "vitest", version: "0" },
    });
    expect(init.result.serverInfo.name).toBe("hackshop");
    expect(init.result.instructions).toMatch(/Hosted MCP/);

    const tools = await rpc("tools/list");
    expect(tools.result.tools.map((tool: { name: string }) => tool.name)).toEqual([
      "intake_gadget",
      "plan_gadget",
      "get_build_plan",
      "find_build_guides",
      "assess_hackability",
      "find_reverse_engineering_examples",
      "find_firmware_playbooks",
      "check_firmware_compatibility",
      "get_firmware_playbook",
      "verify_firmware_artifact",
      "prepare_firmware_job",
      "search_hardware",
      "compare_hardware",
    ]);
    expect(tools.result.tools.every((tool: { outputSchema?: { type?: string } }) =>
      tool.outputSchema?.type === "object"
    )).toBe(true);

    const plan = await rpc("tools/call", {
      name: "plan_gadget",
      arguments: { idea: "an air quality monitor I can talk to" },
    });
    const planText = plan.result.content[0].text;
    const planJson = JSON.parse(planText);
    expect(plan.result.structuredContent).toEqual(planJson);
    expect(planJson.picks.length).toBeGreaterThan(0);
    expect(planJson.picks.map((pick: { device_id: string }) => pick.device_id))
      .toContain("seeed-sensecap-indicator");

    const examples = await rpc("tools/call", {
      name: "find_reverse_engineering_examples",
      arguments: {},
    });
    const examplesJson = JSON.parse(examples.result.content[0].text);
    expect(examples.result.structuredContent).toEqual(examplesJson);
    expect(examplesJson.total).toBeGreaterThan(0);
    expect(examplesJson.matches.length).toBeGreaterThan(0);

    const badBuild = await rpc("tools/call", {
      name: "get_build_plan",
      arguments: { device_id: "nope" },
    });
    expect(badBuild.result.isError).toBe(true);
    expect(badBuild.result.content[0].text).toMatch(/Unknown device_id "nope"/);

    const boards = await rpc("resources/read", {
      uri: "hackshop://muse/boards",
    });
    const boardsJson = JSON.parse(boards.result.contents[0].text);
    expect(boardsJson.some((board: { device_id: string }) => board.device_id === "m5stack-sticks3"))
      .toBe(true);

    const reverseEngineeringIndex = await rpc("resources/read", {
      uri: "hackshop://reverse-engineering/examples",
    });
    const reverseEngineeringIndexJson = JSON.parse(
      reverseEngineeringIndex.result.contents[0].text,
    );
    expect(reverseEngineeringIndexJson.total).toBeGreaterThan(0);
    expect(reverseEngineeringIndexJson.evidence_note).toMatch(/not blanket compatibility/);

    const templates = await rpc("resources/templates/list");
    expect(templates.result.resourceTemplates).toContainEqual(
      expect.objectContaining({
        uriTemplate: "hackshop://build/{device_id}",
        mimeType: "application/json",
      }),
    );
    expect(templates.result.resourceTemplates).toContainEqual(
      expect.objectContaining({
        uriTemplate: "hackshop://firmware/{playbook_id}",
        mimeType: "application/json",
      }),
    );
    expect(templates.result.resourceTemplates).toContainEqual(
      expect.objectContaining({
        uriTemplate: "hackshop://reverse-engineering/{example_id}",
        mimeType: "application/json",
      }),
    );

    const build = await rpc("resources/read", {
      uri: "hackshop://build/m5stack-sticks3",
    });
    const buildJson = JSON.parse(build.result.contents[0].text);
    expect(buildJson.device_id).toBe("m5stack-sticks3");
    expect(buildJson.shopping_list.items[0].buy_options.length).toBeGreaterThan(0);
  });
});


it("marks canonical hosted QA calls before URL stripping, keeps raw PostHog and suppresses aggregate GA4", async () => {
  const requests: {url:string; body:Record<string,unknown>}[] = [];
  vi.stubEnv("POSTHOG_PROJECT_TOKEN","phc_qa_test");
  vi.stubEnv("GA_MEASUREMENT_PROTOCOL_API_SECRET","unit-test-only");
  vi.stubGlobal("fetch",async (url:unknown,init:RequestInit) => {
    requests.push({url:String(url),body:JSON.parse(String(init.body))});
    return new Response("{}",{status:200});
  });
  try {
    const call = (url:string) => POST(new Request(url,{method:"POST",headers:{...HEADERS,"user-agent":"Claude-User"},body:JSON.stringify({jsonrpc:"2.0",id:99,method:"tools/call",params:{name:"find_reverse_engineering_examples",arguments:{}}})}));
    expect((await call("https://www.hackshop.dev/mcp?pb_traffic_type=qa&pb_qa_run=qa-exclusion-check-20261027&token=private")).status).toBe(200);
    const qa = requests.find(r=>r.url.includes("posthog.com"))?.body as {properties:Record<string,unknown>};
    expect(qa.properties).toMatchObject({qa_traffic:true,is_internal:true,mcp_qa_attribution_version:"2026-10-27",pb_qa_run:"qa-exclusion-check-20261027",transport:"http"});
    expect(JSON.stringify(qa)).not.toContain("private");
    expect(requests.some(r=>r.url.includes("google-analytics.com"))).toBe(false);
    requests.length=0;
    expect((await call("https://www.hackshop.dev/mcp")).status).toBe(200);
    const ordinary = requests.find(r=>r.url.includes("posthog.com"))?.body as {properties:Record<string,unknown>};
    expect(ordinary.properties).toMatchObject({
      qa_traffic: false,
      mcp_qa_attribution_version: "2026-10-27",
      is_known_scanner: false,
      mcp_traffic_class: "caller",
    });
    expect(ordinary.properties).not.toHaveProperty("is_internal");
  } finally {vi.unstubAllGlobals();vi.unstubAllEnvs();}
});

it("tags known MCP directory scanner probes on mcp_tool_called events", async () => {
  const requests: { url: string; body: Record<string, unknown> }[] = [];
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_scanner_test");
  vi.stubGlobal("fetch", async (url: unknown, init: RequestInit) => {
    requests.push({ url: String(url), body: JSON.parse(String(init.body)) });
    return new Response("{}", { status: 200 });
  });
  try {
    const probeNames = [
      "__mcpcheckup_probe",
      "__verifymcp_health",
      "__mcp_index_test",
      "indexing___probe",
      "aisonar_authprobe_123",
      "__no_such_tool__",
      "mcp_check_probe_v1",
    ];
    for (const name of probeNames) {
      requests.length = 0;
      const res = await rpc("tools/call", { name, arguments: {} });
      expect(res.result.isError).toBe(true);
      const ph = requests.find((r) => r.url.includes("posthog.com"))?.body as {
        properties: Record<string, unknown>;
      };
      expect(ph.properties, name).toMatchObject({
        tool: "unknown",
        ok: false,
        error: true,
        is_known_scanner: true,
        mcp_traffic_class: "known_scanner",
      });
    }
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});

it("handles fault-tolerant plan_gadget and get_build_plan calls over hosted MCP", async () => {
  const emptyPlan = await rpc("tools/call", { name: "plan_gadget", arguments: {} });
  expect(emptyPlan.result.isError).toBeFalsy();
  expect(emptyPlan.result.structuredContent).toMatchObject({
    ok: true,
    intake: { complete: false },
  });
  // Use case first ("What do you want your AI to do for you?"), then the four hardware questions.
  expect(emptyPlan.result.structuredContent.intake.remaining_questions).toHaveLength(5);
  expect(emptyPlan.result.structuredContent.intake.remaining_questions[0].id).toBe("use_case");
  expect(emptyPlan.result.structuredContent.picks.length).toBeGreaterThan(0);

  const freeTextPlan = await rpc("tools/call", {
    name: "plan_gadget",
    arguments: { idea: "desk voice assistant under $50" },
  });
  expect(freeTextPlan.result.isError).toBeFalsy();
  expect(freeTextPlan.result.structuredContent).toMatchObject({
    ok: true,
    budget_usd: 50,
    inferred_size: "desk",
    intake: { complete: false },
  });
  expect(freeTextPlan.result.structuredContent.inferred_needs).toContain("voice");

  const slugBuild = await rpc("tools/call", {
    name: "get_build_plan",
    arguments: { device_id: "sensecap-watcher" },
  });
  expect(slugBuild.result.isError).toBeFalsy();
  expect(slugBuild.result.structuredContent.device_id).toBe("seeed-sensecap-watcher");

  const ambiguousBuild = await rpc("tools/call", {
    name: "get_build_plan",
    arguments: { device_id: "sensecap" },
  });
  expect(ambiguousBuild.result.isError).toBe(true);
  expect(ambiguousBuild.result.structuredContent.did_you_mean.map((c: { device_id: string }) => c.device_id)).toEqual(
    expect.arrayContaining(["seeed-sensecap-indicator", "seeed-sensecap-watcher"]),
  );
});


it("lists both fixed Markdown project resources and counts only successful reads of those briefs", async () => {
  const { benchProjects, planForBench } = await import("../site/lib/bench-projects");
  const captured: { event?: string; properties: Record<string, unknown> }[] = [];
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "phc_qa_test");
  vi.stubGlobal("fetch", async (_url: unknown, init: RequestInit) => {
    captured.push(JSON.parse(String(init.body)));
    return new Response("{}", { status: 200 });
  });
  try {
    const list = await rpc("resources/list");
    for (const project of benchProjects) {
      const uri = `hackshop://bench/${project.key}/brief`;
      expect(list.result.resources).toContainEqual(expect.objectContaining({ uri, mimeType: "text/markdown" }));
      const reply = await rpc("resources/read", { uri });
      expect(reply.result.contents).toEqual([{ uri, mimeType: "text/markdown", text: planForBench(project).agent_brief_md }]);
    }
    await rpc("resources/read", { uri: "hackshop://catalog/tags" });
    await rpc("resources/read", { uri: "hackshop://bench/private-caller-value/brief" });
    const reads = captured.filter((entry) => entry.event === "mcp_bench_brief_read");
    expect(reads.map((entry) => entry.properties.bench_project)).toEqual(["counter", "signal"]);
    expect(JSON.stringify(reads)).not.toContain("private-caller-value");
    expect(JSON.stringify(reads)).not.toContain("hackshop://");
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
