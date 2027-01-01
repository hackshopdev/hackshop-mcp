"use client";

import { useMemo, useState } from "react";
import type { ProjectBuildPlan as BuildPlan } from "@/lib/uses/build";
import { SITE_URL, buildPlanToolHint } from "@/lib/agent-prompts";
import { track } from "@/lib/analytics";
import { buildChatHandoffUrl } from "@/lib/projects/build";
import { musePreflight } from "@/lib/projects/checkpoint";
import { CopyButton } from "./CopyButton";
import styles from "./build.module.css";

type Tab = "brief" | "chat" | "mcp" | "muse";

export function AgentHandoff({
  plan,
  brief,
  mcpResource,
}: {
  plan: BuildPlan;
  brief?: string;
  mcpResource?: string;
}) {
  const [tab, setTab] = useState<Tab>("brief");
  const effectiveBrief = brief ?? plan.agent_brief_md;
  const preview = effectiveBrief.split("\n").slice(0, 12).join("\n");
  const tabs: Array<{ id: Tab; label: string; hidden?: boolean }> = [
    { id: "brief", label: "Build brief" },
    { id: "chat", label: "Chat apps" },
    { id: "mcp", label: "MCP setup" },
    { id: "muse", label: "Muse Code", hidden: plan.platform_id !== "muse-esp32" },
  ];
  const visibleTabs = tabs.filter(candidate => !candidate.hidden);
  function choose(option: Tab) {
    if (tab === option) return;
    setTab(option);
    track("agent_handoff_tab_selected", { option, surface: brief == null ? "build" : "saved", locale: "en" });
  }

  return (
    <section id="agent-handoff" className={styles.panel} aria-labelledby="agent-handoff-title">
      <h2 id="agent-handoff-title">Hand it to your agent</h2>
      <div className={styles.tabs}>
        <div className={styles.tabList} role="tablist" data-agent-offer="tabs" aria-label="Agent handoff options">
          {visibleTabs.map((candidate, index) => (
            <button
              key={candidate.id}
              type="button"
              role="tab"
              id={`agent-tab-${candidate.id}`}
              aria-controls="agent-handoff-panel"
              tabIndex={tab === candidate.id ? 0 : -1}
              onKeyDown={event => {
                const count = visibleTabs.length;
                const next = event.key === "ArrowRight" ? (index + 1) % count
                  : event.key === "ArrowLeft" ? (index + count - 1) % count
                  : event.key === "Home" ? 0
                  : event.key === "End" ? count - 1
                  : null;
                if (next === null) return;
                event.preventDefault();
                choose(visibleTabs[next].id);
                event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
              }}
              aria-selected={tab === candidate.id}
              className={`${styles.tabButton} ${
                tab === candidate.id ? styles.tabButtonActive : ""
              }`}
              onClick={() => choose(candidate.id)}
            >
              {candidate.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" id="agent-handoff-panel" aria-labelledby={`agent-tab-${tab}`} tabIndex={0}>
          {tab === "brief" ? (
            <div>
              <div className={styles.actions}>
                <CopyButton
                  className={styles.copyButton}
                  text={effectiveBrief}
                  label={effectiveBrief !== plan.agent_brief_md ? "Copy brief with idea and notes" : "Copy brief"}
                  onCopied={() =>
                    track("agent_brief_copied", {
                      device_id: plan.device_id,
                      target: "brief",
                    })
                  }
                />
                <a className={styles.secondaryButton} href={plan.urls.build_md}>
                  Download public guide
                </a>
              </div>
              <pre className={`${styles.codePreview} ph-no-capture`} data-private="">
                <code>{preview}</code>
              </pre>
            </div>
          ) : null}

          {tab === "chat" ? <ChatPanel plan={plan} /> : null}
          {tab === "mcp" ? <McpPanel plan={plan} resource={mcpResource} /> : null}
          {tab === "muse" ? <MuseCodePanel plan={plan} /> : null}
        </div>
      </div>
    </section>
  );
}

function ChatPanel({ plan }: { plan: BuildPlan }) {
  return (
    <div className={styles.actions}>
      <p className={styles.muted}>Chat links use the public guide. Your personal idea and notes stay here.</p>
      <a
        className={styles.primaryButton}
        href={buildChatHandoffUrl("claude", plan)}
        onClick={() => track("agent_prompt_opened", { surface: "build_tabs", target: "claude" })}
        target="_blank"
        rel="noreferrer"
      >
        Open in Claude
      </a>
      <a
        className={styles.secondaryButton}
        href={buildChatHandoffUrl("chatgpt", plan)}
        onClick={() => track("agent_prompt_opened", { surface: "build_tabs", target: "chatgpt" })}
        target="_blank"
        rel="noreferrer"
      >
        Open in ChatGPT
      </a>
    </div>
  );
}

function McpPanel({ plan, resource }: { plan: BuildPlan; resource?: string }) {
  const hosted = `${SITE_URL}/mcp`;
  const ask = (plan.useCase ? plan.useCase.brief + "\n" : "") +
    (resource ? `Read ${resource} and the linked project brief. Walk me through its acceptance check.`
      : `Use hackshop ${buildPlanToolHint(plan.device_id)}. Help me check the exact model and try the first step. Ask before any purchase or firmware change.`);
  const snippets = useMemo(
    () => [
      {
        host: "claude-code",
        title: "Claude Code",
        code: "claude mcp add hackshop -- npx -y hackshop-mcp@latest",
      },
      {
        host: "codex",
        title: "Codex ~/.codex/config.toml",
        code: `[mcp_servers.hackshop]\ncommand = "npx"\nargs = ["-y", "hackshop-mcp@latest"]`,
      },
      {
        host: "cursor",
        title: "Cursor mcp.json",
        code: `{\n  "mcpServers": {\n    "hackshop": {\n      "command": "npx",\n      "args": ["-y", "hackshop-mcp@latest"]\n    }\n  }\n}`,
      },
      {
        host: "claude-desktop",
        title: "Claude Desktop JSON",
        code: `{\n  "mcpServers": {\n    "hackshop": {\n      "command": "npx",\n      "args": ["-y", "hackshop-mcp@latest"]\n    }\n  }\n}`,
      },
    ],
    [],
  );

  return (
    <div className={styles.stepStack}>
      <div className={styles.codeBlock}>
        <strong>Connect Claude Code, Codex or Cursor</strong>
        <p>Use this hosted MCP server in your client’s settings.</p>
        <code>{hosted}</code>
        <div className={styles.actions}>
          <CopyButton className={styles.copyButton} text={hosted} label="Copy MCP URL"
            onCopied={() => track("mcp_snippet_copied", { host: "hosted", surface: "build" })} />
          <a href="/#use-with-your-agent">Setup instructions →</a>
        </div>
      </div>
      <div className={styles.codeBlock}>
        <strong>Then ask your agent</strong>
        <p>{ask}</p>
        <CopyButton className={styles.copyButton} text={ask} label="Copy request"
          onCopied={() => track("agent_prompt_copied", { surface: "build_mcp", target: "clipboard" })} />
      </div>
      <details className={styles.localSetup}>
        <summary>Run locally with Node.js</summary>
        {snippets.map((snippet) => (
          <div className={styles.codeBlock} key={snippet.host}>
            <strong>{snippet.title}</strong>
            <pre>
              <code>{snippet.code}</code>
            </pre>
            <CopyButton
              className={styles.copyButton}
              text={snippet.code}
              label="Copy snippet"
              onCopied={() => track("mcp_snippet_copied", { host: snippet.host })}
            />
          </div>
        ))}
      </details>
    </div>
  );
}

function MuseCodePanel({ plan }: { plan: BuildPlan }) {
  const prompt = musePreflight(plan);

  return (
    <div className={styles.codeBlock}>
      <p>
        <a href="https://github.com/meta/muse-gadget-sdk/blob/main/esp32/README.md#get-going-with-muse-code"
          target="_blank" rel="noreferrer">Read Meta’s Muse Code setup guide ↗</a>
      </p>
      <p className={styles.muted}>
        The setup guide requests access to USB and tool downloads. Review those permissions first.
        Paste this message into Muse Code when you’re ready to check your board.
      </p>
      <p>{prompt}</p>
      <CopyButton className={styles.copyButton} text={prompt} label="Copy board check"
        onCopied={() => track("agent_prompt_copied", { cta_surface: "muse_code", locale: "en" })} />
    </div>
  );
}
