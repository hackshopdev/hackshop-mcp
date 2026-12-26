"use client";

import Link from "next/link";
import { useState } from "react";
import { track } from "@/lib/analytics";
import type { UseSlug } from "@/lib/uses/data";
import useSlugs from "@/lib/uses/slugs.json";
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

// Both prompts start from what the person wants their AI to do, not from hardware.
export const TEST_PROMPT =
  "Use the hackshop tools. First ask me what I want my AI to do and where I'd use it, then suggest a use case and the board for it.";

export const GOAL_PROMPT =
  "Use the hackshop tools. First ask me what I want my AI to do and where I'd use it, and offer the use cases at https://www.hackshop.dev/uses as examples. " +
  "Suggest the use case and board that fit, then ask only what's left: how I'll talk to it, what it should sense and my budget. " +
  "Show me each part with its seller, price and the total, and don't buy anything without asking me.";

// Example answers to "What do you want your AI to do for you?", one per /uses page.
const USE_CASE_EXAMPLES: Record<UseSlug, string> = {
  "fridge-calendar": "A family calendar on the fridge",
  "desk-buddy": "A desk buddy",
  "ai-charm": "A keychain charm",
  "muse-stopwatch": "A Muse stopwatch in my pocket",
  "claude-lamp": "A desk signal that lights up when Claude needs me",
  "push-to-talk-remote": "A push-to-talk remote",
  "old-echo-muse-speaker": "My old Echo as a Muse speaker",
  "pocket-muse-phone": "A pocket Muse phone",
  "morning-printer": "A printer that prints my morning",
  "agent-status-board": "An LED status board for my agents",
  "plane-radar": "A radar of the planes overhead",
  "touchscreen-chess": "Chess on a cheap touch screen",
  "room-air-sensor": "A CO2 sensor for my room",
};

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
  /** Per-client "is it working?" instructions; `command` is rendered as inline code. */
  check: { before: string; command?: string; after: string };
};

const TABS: readonly TabConfig[] = [
  {
    id: "chatgpt",
    label: "ChatGPT / Claude",
    code: MCP_URL,
    steps: [
      "Claude: Settings → Connectors → Add custom connector, paste the URL.",
      "ChatGPT: open chatgpt.com/plugins, choose Add, then Add custom MCP server. Name it Hackshop, paste the URL and set Authentication to No authentication, then tick the box and choose Create as a plugin. Your plan or workspace admin may need to allow it.",
    ],
    check: {
      before: "After adding the connector, start a new chat and make sure the Hackshop connector is turned on for that chat.",
      after: "Then ask:",
    },
  },
  {
    id: "claude-code",
    label: "Claude Code",
    code: CLAUDE_CODE_MCP_COMMAND,
    steps: [
      "Run in your terminal, then paste the start prompt below.",
    ],
    check: {
      before: "Run",
      command: "claude mcp list",
      after: "and look for hackshop marked as connected. Then ask:",
    },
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
    check: {
      before: "Open Cursor’s MCP settings: hackshop should show as enabled with its tools listed. Then, in Agent mode, ask:",
      after: "",
    },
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
    check: {
      before: "Run",
      command: "codex mcp list",
      after: "and look for hackshop in the list. Then ask:",
    },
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
    check: {
      before: "In the Chat view, switch to Agent mode and open the tools picker: hackshop tools should be listed. Then ask:",
      after: "",
    },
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
    check: {
      before: "Restart the app after saving the config (needs Node.js 18+), then run the same check as the app you added it to. Then ask:",
      after: "",
    },
  },
];

const TOOLS: Array<{ name: string; note: string; npmOnly?: boolean }> = [
  { name: "intake_gadget", note: "Use-case-first intake: what your AI should do, then the hardware" },
  { name: "plan_gadget", note: "Pick boards for a gadget idea" },
  { name: "get_build_plan", note: "Parts, flash warnings, assembly checks" },
  { name: "assess_hackability", note: "Check a device you already own" },
  { name: "find_firmware_playbooks", note: "Exact-model firmware & local-control paths" },
  { name: "find_reverse_engineering_examples", note: "Source-linked hardware teardowns & guides" },
  { name: "find_build_guides", note: "Build guides and community projects for any idea" },
  { name: "propose_hardware", note: "Repurpose hardware ideas", npmOnly: true },
  { name: "simulate_assembly", note: "Physics check for robots", npmOnly: true },
];

export function AgentConnect({ initialTab = "chatgpt" }: { initialTab?: McpClientId } = {}) {
  const [tab, setTab] = useState<McpClientId>(initialTab);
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

        <details className={styles.more}>
          <summary>Example prompts, a connection check and the tool list</summary>
        <div className={styles.goal}>
          <h3 className={styles.checkTitle}>Start from what you want</h3>
          <p className={styles.checkText}>
            The agent asks first: <q>What do you want your AI to do for you?</q> Then where you’d use
            it, and only then which board. For example:
          </p>
          <ul className={styles.useCases}>
            {(useSlugs as UseSlug[]).map((slug) => (
              <li key={slug}>
                <Link href={`/uses/${slug}`}>{USE_CASE_EXAMPLES[slug]}</Link>
              </li>
            ))}
          </ul>
          <div className={styles.testPrompt}>
            <code>{GOAL_PROMPT}</code>
            <CopyButton
              className={styles.copy}
              text={GOAL_PROMPT}
              label="Copy start prompt"
              copiedLabel="Copied"
              onCopied={() => track("agent_prompt_copied", { surface: "agent_connect_goal", client: active.id })}
            />
          </div>
        </div>

        <div className={styles.check} data-testid="agent-check">
          <h3 className={styles.checkTitle}>Check it’s working</h3>
          <p className={styles.checkText}>
            {active.check.before}
            {active.check.command ? (
              <>
                {" "}
                <code>{active.check.command}</code>
              </>
            ) : null}
            {active.check.after ? ` ${active.check.after}` : ""}
          </p>
          <div className={styles.testPrompt}>
            <code>{TEST_PROMPT}</code>
            <CopyButton
              className={styles.copy}
              text={TEST_PROMPT}
              label="Copy test prompt"
              copiedLabel="Copied"
              onCopied={() => track("mcp_test_prompt_copied", { client: active.id })}
            />
          </div>
          <p className={styles.checkText}>
            <strong>A working answer:</strong> the agent calls <code>intake_gadget</code> (or{" "}
            <code>plan_gadget</code>) and asks what you want your AI to do, offering examples like a
            family calendar on the fridge or a desk buddy. After you answer, it links the matching
            use-case page and its board, then asks only what’s left: how you’ll talk to it, what it
            should sense and your budget.
          </p>
          <p className={styles.checkText}>
            <strong>Not working?</strong> If the agent answers from its own knowledge without
            mentioning hackshop tools, the connector isn’t on for that chat or the app needs a
            restart. You can also open <a className={styles.inlineLink} href={MCP_URL}>{MCP_URL}</a>{" "}
            in a browser to see that the server is up.
          </p>
        </div>
      <div className={styles.tools}>
        {TOOLS.map((tool) => (
          <span className={styles.tool} key={tool.name} title={tool.note}>
            <code>{tool.name}</code>
            {tool.npmOnly ? <em>npm only</em> : null}
          </span>
        ))}
      </div>
        </details>
      </div>
    </div>
  );
}
