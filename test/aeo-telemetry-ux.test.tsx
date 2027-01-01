import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { listCoreResources } from "../src/core/resources.js";
import { PURCHASE_POLICY } from "../src/build-plan/index.js";
import { createTelemetry, KNOWN_TOOLS } from "../src/telemetry.js";
import { sanitizeGtagProperties, track } from "../site/lib/analytics";
import { GET as llmsFullTxt } from "../site/app/llms-full.txt/route";
import { POST as mcpTelemetryPost } from "../site/app/api/telemetry/mcp/route";
import {
  AgentConnect,
  CLAUDE_CODE_MCP_COMMAND,
  CURSOR_MCP_CONFIG_BASE64,
  CURSOR_MCP_DEEPLINK,
  MCP_URL,
  TEST_PROMPT,
} from "../site/components/AgentConnect";
import {
  AgentPageBar,
  buildDefaultAgentPagePrompt,
  resolvePageUrl,
} from "../site/components/AgentPageBar";

const root = process.cwd();
const read = (...parts: string[]) => readFileSync(join(root, ...parts), "utf8");

const ALL_TOOLS = [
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
  "propose_hardware",
  "simulate_assembly",
] as const;

describe("Item 3: GA4 analytics & telemetry fixes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete process.env.POSTHOG_PROJECT_TOKEN;
    delete process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
    delete process.env.GA_MEASUREMENT_PROTOCOL_API_SECRET;
  });

  it("never forwards raw `source` to gtag and maps it to `cta_surface`", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", { gtag });

    track("build_started", { device_id: "m5stack-sticks3", source: "muse_page" });

    expect(gtag).toHaveBeenCalledTimes(1);
    const [cmd, eventName, params] = gtag.mock.calls[0]!;
    expect(cmd).toBe("event");
    expect(eventName).toBe("build_started");
    expect(params).not.toHaveProperty("source");
    expect(params).toEqual({
      device_id: "m5stack-sticks3",
      cta_surface: "muse_page",
    });
  });

  it("keeps explicit cta_surface when both cta_surface and source are passed", () => {
    expect(
      sanitizeGtagProperties({
        device_id: "seeed-sensecap-watcher",
        cta_surface: "models_page",
        source: "legacy",
      }),
    ).toEqual({
      device_id: "seeed-sensecap-watcher",
      cta_surface: "models_page",
    });
  });

  it("keeps StartBuildButton prop named source while sending cta_surface to track()", () => {
    const src = read("site", "components", "StartBuildButton.tsx");
    expect(src).toContain("source: string;");
    expect(src).toContain('track("build_started", { device_id: deviceId, cta_surface: entrySurface ?? source })');
    expect(src.match(/cta_surface: entrySurface \?\? source/g)).toHaveLength(3);
    const elsewhere = read("site", "components", "BuildElsewhere.tsx");
    expect(elsewhere).toContain('entrySurface="reminder_email"');
    expect(elsewhere).toContain("source={board.source}");
    expect(src).not.toMatch(/track\([^)]*[{,]\s*source\s*[,:}]/);
  });

  it("accepts all MCP tools in src/telemetry.ts and maps unknown names to unknown", () => {
    for (const tool of ALL_TOOLS) {
      expect(KNOWN_TOOLS.has(tool), tool).toBe(true);
    }

    const dir = mkdtempSync(join(tmpdir(), "hackshop-telemetry-all-"));
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }));
    const telemetry = createTelemetry(
      "0.0.7",
      { XDG_CONFIG_HOME: dir, HACKSHOP_TELEMETRY_URL: "https://example.test/mcp" },
      () => {},
    );

    for (const tool of ALL_TOOLS) {
      telemetry.send({
        event: "mcp_tool_called",
        tool,
        success: true,
        duration_ms: 5,
      });
    }
    telemetry.send({
      event: "mcp_tool_called",
      tool: "not_a_real_tool",
      success: false,
      duration_ms: 1,
    });

    expect(fetchSpy).toHaveBeenCalledTimes(ALL_TOOLS.length + 1);
    ALL_TOOLS.forEach((tool, idx) => {
      const body = JSON.parse(String(fetchSpy.mock.calls[idx]![1]?.body));
      expect(body.tool).toBe(tool);
    });
    const lastBody = JSON.parse(
      String(fetchSpy.mock.calls[ALL_TOOLS.length]![1]?.body),
    );
    expect(lastBody.tool).toBe("unknown");
  });

  it("accepts all MCP tools plus unknown in POST /api/telemetry/mcp", async () => {
    for (const tool of [...ALL_TOOLS, "unknown"]) {
      const res = await mcpTelemetryPost(
        new Request("https://www.hackshop.dev/api/telemetry/mcp", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Forwarded-For": "198.51.100.77",
          },
          body: JSON.stringify({
            event: "mcp_tool_called",
            install_id: "11111111-1111-4111-8111-111111111111",
            mcp_version: "0.0.7",
            tool,
            success: true,
            duration_ms: 10,
          }),
        }),
      );
      expect(res.status, tool).toBe(204);
    }

    // An unrecognized tool name (say, from a newer npm client) is counted as
    // "unknown" instead of dropping the event; test/telemetry-tools.test.ts
    // checks that the forwarded name is "unknown".
    const unrecognized = await mcpTelemetryPost(
      new Request("https://www.hackshop.dev/api/telemetry/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Forwarded-For": "198.51.100.77",
        },
        body: JSON.stringify({
          event: "mcp_tool_called",
          install_id: "11111111-1111-4111-8111-111111111111",
          mcp_version: "0.0.7",
          tool: "bogus_tool",
          success: true,
          duration_ms: 10,
        }),
      }),
    );
    expect(unrecognized.status).toBe(204);
  });

  it("records caller_kind and client_family on plan_requested in /api/plan", async () => {
    process.env.POSTHOG_PROJECT_TOKEN = "phc_test_plan";
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const { POST } = await import("../site/app/api/plan/route");
    const res = await POST(
      new Request("https://www.hackshop.dev/api/plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "ClaudeBot/1.0",
          "X-Forwarded-For": "198.51.100.88",
        },
        body: JSON.stringify({
          idea: "desk voice assistant",
          answers: { size: "desk", interaction: "voice", sensing: "none", budget: "under-50" },
        }),
      }),
    );

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(String(fetchMock.mock.calls[0]![1]?.body));
    expect(payload.event).toBe("plan_requested");
    expect(payload.properties.caller_kind).toBe("direct");
    expect(payload.properties.client_family).toBe("anthropic");
  });
});

describe("Item 4: AEO .well-known discovery and /llms-full.txt", () => {
  const mcp = JSON.parse(read("site", "public", ".well-known", "mcp.json"));
  const expectedTools = mcp.tools.map((t: { name: string }) => t.name);

  it("syncs agent-card.json, ai-agent.json, agent.json and mcp/server-card.json with mcp.json", () => {
    const agentCard = JSON.parse(read("site", "public", ".well-known", "agent-card.json"));
    const aiAgent = JSON.parse(read("site", "public", ".well-known", "ai-agent.json"));
    const agentJson = JSON.parse(read("site", "public", ".well-known", "agent.json"));
    const serverCard = JSON.parse(
      read("site", "public", ".well-known", "mcp", "server-card.json"),
    );

    expect(expectedTools).toHaveLength(13);
    expect(mcp.resources).toEqual(listCoreResources().map(({ uri }) => uri));
    expect(mcp.resource_templates).toHaveLength(4);

    for (const [label, doc] of [
      ["agent-card.json", agentCard],
      ["ai-agent.json", aiAgent],
      ["agent.json", agentJson],
    ] as const) {
      expect(doc.mcp.tools, label).toEqual(expectedTools);
      expect(doc.mcp.resources, label).toEqual(mcp.resources);
      expect(doc.mcp.resource_templates, label).toEqual(mcp.resource_templates);
      expect(doc.links.firmware, label).toBe("https://www.hackshop.dev/firmware");
      expect(doc.links.reverse_engineering, label).toBe(
        "https://www.hackshop.dev/reverse-engineering",
      );
      expect(doc.links.displays, label).toBe("https://www.hackshop.dev/displays");
      expect(doc.links.llms_full_txt, label).toBe("https://www.hackshop.dev/llms-full.txt");
    }

    expect(serverCard.tools.map((t: { name: string }) => t.name)).toEqual(expectedTools);
    expect(serverCard.resources).toEqual(mcp.resources);
    expect(serverCard.resource_templates).toEqual(mcp.resource_templates);
    expect(serverCard.transport.endpoint).toBe("https://www.hackshop.dev/mcp");
  });

  it("provides valid glama.json and RFC 9116 security.txt", () => {
    const glama = JSON.parse(read("site", "public", ".well-known", "glama.json"));
    expect(glama.$schema).toContain("glama.ai");
    expect(glama.maintainers).toContain("hackshopdev");
    expect(glama.url).toBe("https://www.hackshop.dev/mcp");
    expect(glama.repository).toBe("https://github.com/hackshopdev/hackshop-mcp");

    const security = read("site", "public", ".well-known", "security.txt");
    expect(security).toContain("Contact: https://www.hackshop.dev/contact");
    expect(security).toContain("Policy: https://github.com/hackshopdev/hackshop-mcp/security/policy");
    expect(security).toContain("Canonical: https://www.hackshop.dev/.well-known/security.txt");
    expect(security).toMatch(/^Expires: \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/m);
  });

  it("serves a crisp, deterministic /llms-full.txt and tracks it in proxy.ts", async () => {
    const res1 = await llmsFullTxt();
    const res2 = await llmsFullTxt();
    expect(res1.status).toBe(200);
    expect(res1.headers.get("content-type")).toBe("text/plain; charset=utf-8");

    const text1 = await res1.text();
    const text2 = await res2.text();
    expect(text1).toBe(text2);

    expect(text1).toContain("https://www.hackshop.dev/mcp");
    expect(text1).toContain("## Agent Platforms & Board Matrix");
    expect(text1).toContain("seeed-sensecap-watcher");
    expect(text1).toContain("nvsfactory");
    expect(text1).toContain("## Firmware Playbooks Summary");
    expect(text1).toContain("techo5-echo-dot-2");
    expect(text1).toContain("## Reverse-Engineering Examples Summary");
    expect(text1).toContain("biuframe-synergy-10x1-dashboard");
    expect(text1).toContain("## Hardware Catalog Index");
    expect(text1).toContain(PURCHASE_POLICY);

    expect(read("site", "public", "llms.txt")).toContain("https://www.hackshop.dev/llms-full.txt");
    expect(read("site", "public", "agents.md")).toContain("/llms-full.txt");
    expect(read("site", "proxy.ts")).toContain('"/llms-full.txt"');
  });
});

describe("Item 10: AgentConnect and AgentPageBar UX", () => {
  it("builds a valid Cursor 1-click MCP deeplink and renders multi-client install UI", () => {
    expect(
      Buffer.from(CURSOR_MCP_CONFIG_BASE64, "base64").toString("utf8"),
    ).toBe(JSON.stringify({ url: MCP_URL }));
    expect(CURSOR_MCP_DEEPLINK).toMatch(
      /^cursor:\/\/anysphere\.cursor-deeplink\/mcp\/install\?name=hackshop&config=/,
    );
    expect(CLAUDE_CODE_MCP_COMMAND).toBe(
      "claude mcp add --transport http hackshop https://www.hackshop.dev/mcp",
    );

    const html = renderToStaticMarkup(createElement(AgentConnect));
    expect(html).toContain("Add to Cursor");
    expect(html).toContain("Copy Claude Code CLI");
    expect(html).toContain("ChatGPT / Claude");
    expect(html).toContain("Claude Code");
    expect(html).toContain("Cursor");
    expect(html).toContain("Codex");
    expect(html).toContain("VS Code");
    expect(html).toContain("Local (npx)");
    expect(html).toContain(CURSOR_MCP_DEEPLINK.replace(/&/g, "&amp;"));
  });

  it("shows a per-client 'Check it's working' step with a copyable test prompt on every tab", () => {
    const expected: Record<string, string[]> = {
      chatgpt: ["start a new chat", "turned on for that chat"],
      "claude-code": ["claude mcp list", "marked as connected"],
      cursor: ["MCP settings", "Agent mode"],
      codex: ["codex mcp list", "hackshop in the list"],
      vscode: ["Agent mode", "tools picker"],
      npx: ["Restart the app", "Node.js 18+"],
    };
    expect(TEST_PROMPT).toBe(
      "Use the hackshop tools. First ask me what I want my AI to do and where I'd use it, then suggest a use case and the board for it.",
    );
    for (const [id, phrases] of Object.entries(expected)) {
      const html = renderToStaticMarkup(createElement(AgentConnect, { initialTab: id as never }));
      expect(html, id).toContain("Check it’s working");
      for (const phrase of phrases) expect(html, `${id}: ${phrase}`).toContain(phrase);
      expect(html, id).toContain("Copy test prompt");
      expect(html, id).toContain("Use the hackshop tools. First ask me what I want my AI to do and where I&#x27;d use it");
      expect(html, id).toContain("plan_gadget");
      expect(html, id).toContain("Not working?");
    }
    expect(read("site", "components", "AgentConnect.tsx")).toMatch(
      /label="Copy test prompt"/,
    );
    expect(read("site", "components", "AgentConnect.tsx")).toMatch(/text=\{TEST_PROMPT\}/);
  });

  it("renders AgentPageBar as a compact handoff strip for leaf pages", () => {
    expect(resolvePageUrl("/muse/watcher")).toBe("https://www.hackshop.dev/muse/watcher");
    expect(resolvePageUrl("https://www.hackshop.dev/firmware/techo5-echo-dot-2")).toBe(
      "https://www.hackshop.dev/firmware/techo5-echo-dot-2",
    );

    const fallbackPrompt = buildDefaultAgentPagePrompt({
      title: "Seeed SenseCAP Watcher",
      pageUrl: "/muse/watcher",
      mcpHint: 'get_build_plan({ device_id: "seeed-sensecap-watcher" })',
    });
    expect(fallbackPrompt).toContain("https://www.hackshop.dev/muse/watcher");
    expect(fallbackPrompt).toContain('get_build_plan({ device_id: "seeed-sensecap-watcher" })');

    const html = renderToStaticMarkup(
      createElement(AgentPageBar, {
        title: "Seeed SenseCAP Watcher",
        pageUrl: "/muse/watcher",
        mcpHint: 'get_build_plan({ device_id: "seeed-sensecap-watcher" })',
        prompt: "Read https://www.hackshop.dev/muse/watcher and help me build it.",
        surface: "muse_board",
      }),
    );

    expect(html).toContain("Give this page to your agent");
    expect(html).toContain("Copy prompt");
    expect(html).toContain("Copy URL");
    expect(html).toContain("https://claude.ai/new?q=");
    expect(html).toContain("https://chatgpt.com/?q=");
    expect(html).toContain('href="/#use-with-your-agent"');
    expect(html).toContain("get_build_plan");
  });
});
