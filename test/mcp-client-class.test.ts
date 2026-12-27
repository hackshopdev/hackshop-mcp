import { describe, expect, it } from "vitest";
import { classifyMcpClient } from "../site/lib/mcp/client-class";

describe("classifyMcpClient", () => {
  it.each([
    ["Claude-User", "claude"],
    ["claude-code/2.1.358 (remote_projects)", "claude"],
    ["Claude-User (claude-code/2.1.358; +https://support.anthropic.com/)", "claude"],
    ["openai-mcp/1.0.0", "openai"],
    ["openai-mcp/1.0.0 (Codex)", "openai"],
    ["codex_cli_rs/0.98.0 (Mac OS 26.1; arm64)", "openai"],
    ["Cursor/3.1.0 (darwin arm64)", "cursor"],
    ["Visual Studio Code/1.108.0", "vscode"],
    ["GitHubCopilotChat/0.40", "copilot"],
  ])("recognizes %s", (userAgent, client) => {
    expect(classifyMcpClient(userAgent)).toBe(client);
  });

  // Seen on hackshop.dev/mcp between Dec 18 and 27, 2026.
  it.each([
    "BrickBlueBot/0.1 (+https://brick.blue/bot?h=www.hackshop.dev; agentic-web registry)",
    "kitscout-free-test/1 (MCP client; +https://kitscout.dev)",
    "KitScout-LiveCheck/0.1 (+https://kitscout.dev; MCP registry health check)",
    "Toolhub-Crawler/1.0 (+https://toolrator.org)",
    "yozorai-check/0.3 (+https://yozorai.com/bot)",
    "mcp-auth-probe/0.2",
    "MCPYP-Incremental/1.0 (+https://mcpyp.com)",
    "mcp4copilot-probe/0.1 (+https://mcp4copilot.dev/about/probe)",
    "Toolpulse/1.0 (avanciq.com/toolpulse)",
    "lowdown-scanner/0.6.5",
    "mcp-check",
    "Enerlio GmbH FACTANKER marc@enerlio.de",
    // Borrows Claude's name from a hosted script.
    "Claude-Desktop/1.0.4 (darwin) (variant; SupabaseEdgeRuntime/1.79.1-patch.1; ref=eqzghgbfmajzwtxildqu)",
  ])("treats %s as a bot", (userAgent) => {
    expect(classifyMcpClient(userAgent)).toBe("bot");
  });

  it.each(["node", "undici", "python-httpx/0.28.1", "curl/8.5.0", "Go-http-client/2.0", "Bun/1.3.13", "", null])(
    "does not guess from %s",
    (userAgent) => { expect(classifyMcpClient(userAgent)).toBe("unknown"); },
  );

  it("uses the protocol's client name when the user agent says nothing", () => {
    expect(classifyMcpClient("node", "cursor-vscode")).toBe("cursor");
    expect(classifyMcpClient("node", "mcp-registry-prober")).toBe("bot");
    expect(classifyMcpClient("node", { name: "claude" })).toBe("unknown");
    expect(classifyMcpClient("SomeBot/1.0", "claude")).toBe("bot");
  });
});
