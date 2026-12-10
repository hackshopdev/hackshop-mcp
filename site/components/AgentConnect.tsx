"use client";

import Link from "next/link";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { CopyButton } from "./CopyButton";
import styles from "./AgentConnect.module.css";

export const MCP_URL = "https://www.hackshop.dev/mcp";

// Base64 of {"url":"https://www.hackshop.dev/mcp"} (UTF-8)
export const CURSOR_MCP_CONFIG_BASE64 =
  "eyJ1cmwiOiJodHRwczovL3d3dy5oYWNrc2hvcC5kZXYvbWNwIn0=";

export const CURSOR_MCP_DEEPLINK =
  `cursor://anysphere.cursor-deeplink/mcp/install?name=hackshop&config=${encodeURIComponent(CURSOR_MCP_CONFIG_BASE64)}`;

export const CLAUDE_CODE_MCP_COMMAND = `claude mcp add --transport http hackshop ${MCP_URL}`;

export const CODEX_MCP_COMMAND = `codex mcp add hackshop --url ${MCP_URL}`;

export type McpClientId =
  | "cursor"
  | "claude-code"
  | "codex"
  | "vscode"
  | "chatgpt"
  | "npx";

type TabConfig = {
  id: McpClientId;
  label: string;
  code: string;
  steps: readonly string[];
};

const TABS: readonly TabConfig[] = [
  {
    id: "chatgpt",
    label: "ChatGPT / Claude",
    code: MCP_URL,
    steps: [
      "Claude: Settings → Connectors → Add custom connector, paste the URL.",
      "ChatGPT: Settings → Connectors → Advanced → Developer mode → Create, paste the URL.",
    ],
  },
  {
    id: "claude-code",
    label: "Claude Code",
    code: CLAUDE_CODE_MCP_COMMAND,
    steps: [
      "Run in your terminal, then ask: “plan a Muse gadget I can talk to”.",
    ],
  },
  {
    id: "cursor",
    label: "Cursor",
    code: `{
  "mcpServers": {
    "hackshop": {
      "url": "${MCP_URL}"
    }
  }
}`,
    steps: [
      "Click “Add to Cursor” above for 1-click install, or paste this into ~/.cursor/mcp.json.",
    ],
  },
  {
    id: "codex",
    label: "Codex",
    code: `${CODEX_MCP_COMMAND}

# Or in ~/.codex/config.toml:
[mcp_servers.hackshop]
url = "${MCP_URL}"`,
    steps: [
      "Run the CLI command or add the [mcp_servers.hackshop] block to ~/.codex/config.toml.",
    ],
  },
  {
    id: "vscode",
    label: "VS Code",
    code: `{
  "servers": {
    "hackshop": {
      "type": "http",
      "url": "${MCP_URL}"
    }
  }
}`,
    steps: [
      "Add to .vscode/mcp.json in your workspace (or VS Code User MCP settings).",
    ],
  },
  {
    id: "npx",
    label: "Local (npx)",
    code: `{
  "mcpServers": {
    "hackshop": {
      "command": "npx",
      "args": ["-y", "hackshop-mcp@latest"]
    }
  }
}`,
    steps: [
      "Runs locally over stdio for Claude Desktop, Cursor, or Codex. ANTHROPIC_API_KEY is optional; it only adds AI reasoning to propose_hardware when your host cannot sample.",
    ],
  },
];

const TOOLS: Array<{ name: string; note: string; npmOnly?: boolean }> = [
  { name: "intake_gadget", note: "4-question Muse gadget intake" },
  { name: "plan_gadget", note: "Pick boards for a gadget idea" },
  { name: "get_build_plan", note: "Parts, flash warnings, assembly checks" },
  { name: "assess_hackability", note: "Check a device you already own" },
  { name: "find_firmware_playbooks", note: "Exact-model firmware & local-control paths" },
  { name: "find_reverse_engineering_examples", note: "Source-linked hardware teardowns & guides" },
  { name: "propose_hardware", note: "Repurpose hardware ideas", npmOnly: true },
  { name: "simulate_assembly", note: "Physics check for robots", npmOnly: true },
];

export function AgentConnect() {
  const [tab, setTab] = useState<McpClientId>("chatgpt");
  const active = TABS.find((candidate) => candidate.id === tab) ?? TABS[0];

  return (
    <div className={styles.box}>
      <div className={styles.quickBar} aria-label="One-click MCP install">
        <a
          className={styles.cursorBtn}
          href={CURSOR_MCP_DEEPLINK}
          onClick={() => track("mcp_snippet_copied", { client: "cursor" })}
        >
          Add to Cursor
        </a>
        <CopyButton
          className={styles.quickCopy}
          text={CLAUDE_CODE_MCP_COMMAND}
          label="Copy Claude Code CLI"
          copiedLabel="Copied Claude Code CLI"
          onCopied={() => track("mcp_snippet_copied", { client: "claude-code" })}
        />
        <CopyButton
          className={styles.quickCopy}
          text={MCP_URL}
          label="Copy MCP URL"
          copiedLabel="Copied URL"
          onCopied={() => track("mcp_snippet_copied", { client: "chatgpt" })}
        />
      </div>

      <div className={styles.tabs} role="tablist" aria-label="Ways to connect">
        {TABS.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            role="tab"
            aria-selected={tab === candidate.id}
            className={tab === candidate.id ? styles.tabActive : styles.tab}
            onClick={() => setTab(candidate.id)}
          >
            {candidate.label}
          </button>
        ))}
      </div>

      <div className={styles.body} role="tabpanel">
        <pre className={styles.code}>
          <code>{active.code}</code>
        </pre>
        <div className={styles.actions}>
          <CopyButton
            className={styles.copy}
            text={active.code}
            label="Copy config"
            copiedLabel="Copied"
            onCopied={() => track("mcp_snippet_copied", { client: active.id })}
          />
          {active.id === "cursor" ? (
            <a
              className={styles.inlineLink}
              href={CURSOR_MCP_DEEPLINK}
              onClick={() => track("mcp_snippet_copied", { client: "cursor" })}
            >
              Open in Cursor →
            </a>
          ) : null}
        </div>
        <ul className={styles.steps}>
          {active.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
      </div>

      <div className={styles.tools}>
        {TOOLS.map((tool) => (
          <span className={styles.tool} key={tool.name} title={tool.note}>
            <code>{tool.name}</code>
            {tool.npmOnly ? <em>npm only</em> : null}
          </span>
        ))}
      </div>

      <div className={styles.tierBar} data-testid="mcp-tier-bar">
        <span className={styles.tierSummary}>
          <strong>Hosted MCP:</strong> 25 free tool calls/day · Pro ($19/mo) unlocks 2,500 credits/mo &amp; Bearer API keys
        </span>
        <Link
          className={styles.tierLink}
          href="/pro"
          onClick={() => track("mcp_pro_cta_clicked", { cta_surface: "agent_connect" })}
        >
          MCP Pro &amp; Credits →
        </Link>
      </div>
    </div>
  );
}
