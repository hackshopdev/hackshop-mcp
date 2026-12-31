"use client";

import { useMemo, useState } from "react";
import type { ProjectBuildPlan as BuildPlan } from "@/lib/uses/build";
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
    { id: "brief", label: "Copy brief" },
    { id: "chat", label: "Claude / ChatGPT" },
    { id: "mcp", label: "Claude Code / Codex / Cursor" },
    { id: "muse", label: "Muse Code", hidden: plan.platform_id !== "muse-esp32" },
  ];

  return (
    <section id="agent-handoff" className={styles.panel} aria-labelledby="agent-handoff-title">
      <h2 id="agent-handoff-title">Hand it to your agent</h2>
      <div className={styles.tabs}>
        <div className={styles.tabList} role="tablist" aria-label="Agent handoff options">
          {tabs
            .filter((candidate) => !candidate.hidden)
            .map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                role="tab"
                aria-selected={tab === candidate.id}
                className={`${styles.tabButton} ${
                  tab === candidate.id ? styles.tabButtonActive : ""
                }`}
                onClick={() => setTab(candidate.id)}
              >
                {candidate.label}
              </button>
            ))}
        </div>

        {tab === "brief" ? (
          <div>
            <pre className={styles.codePreview}>
              <code>{preview}</code>
            </pre>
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
          </div>
        ) : null}

        {tab === "chat" ? <ChatPanel plan={plan} /> : null}
        {tab === "mcp" ? <McpPanel plan={plan} resource={mcpResource} /> : null}
        {tab === "muse" ? <MuseCodePanel plan={plan} /> : null}
      </div>
    </section>
  );
}

function ChatPanel({ plan }: { plan: BuildPlan }) {
  return (
    <div className={styles.actions}>
      <a
        className={styles.primaryButton}
        href={buildChatHandoffUrl("claude", plan)}
        target="_blank"
        rel="noreferrer"
      >
        Open in Claude
      </a>
      <a
        className={styles.secondaryButton}
        href={buildChatHandoffUrl("chatgpt", plan)}
        target="_blank"
        rel="noreferrer"
      >
        Open in ChatGPT
      </a>
    </div>
  );
}

function McpPanel({ plan, resource }: { plan: BuildPlan; resource?: string }) {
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
      <p className={styles.muted}>
        Then ask: <code>{plan.useCase && plan.useCase.brief + "\n"}{resource ? `Read ${resource} and the linked project brief. Walk me through its acceptance check.` : `Use hackshop get_build_plan for ${plan.device_id} and walk me through it.`}</code>
      </p>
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
