"use client";

import { CopyButton } from "./CopyButton";
import { track } from "@/lib/analytics";
import { chatUrl, SITE_URL, type ChatTarget } from "@/lib/agent-prompts";
import styles from "./AgentPageBar.module.css";

export type AgentPageBarProps = {
  title: string;
  pageUrl: string;
  mcpHint?: string;
  prompt?: string;
  surface: string;
  className?: string;
  locale?: "en" | "ja";
};

export function resolvePageUrl(pageUrl: string): string {
  if (/^https?:\/\//i.test(pageUrl)) return pageUrl;
  const path = pageUrl.startsWith("/") ? pageUrl : `/${pageUrl}`;
  return `${SITE_URL}${path}`;
}

export function buildDefaultAgentPagePrompt(input: {
  title: string;
  pageUrl: string;
  mcpHint?: string;
}): string {
  const url = resolvePageUrl(input.pageUrl);
  const mcpClause = input.mcpHint
    ? ` (or call ${input.mcpHint} via ${SITE_URL}/mcp)`
    : "";
  return (
    `Read ${url} for "${input.title}"${mcpClause} and help me evaluate it step by step. ` +
    `Follow ${SITE_URL}/agents.md: flag any flash warnings or exact-model checks, ` +
    `list required parts with prices, and never buy anything without my explicit confirmation.`
  );
}

export function AgentPageBar({
  title,
  pageUrl,
  mcpHint,
  prompt,
  surface,
  className,
  locale = "en",
}: AgentPageBarProps) {
  const ja = locale === "ja";
  const absoluteUrl = resolvePageUrl(pageUrl);
  const resolvedPrompt =
    prompt && prompt.trim().length > 0
      ? prompt
      : buildDefaultAgentPagePrompt({ title, pageUrl: absoluteUrl, mcpHint });

  const onOpen = (target: ChatTarget) => {
    track("agent_prompt_opened", { surface, target });
  };

  return (
    <aside
      className={`${styles.bar} ${className ?? ""}`.trim()}
      aria-label={ja ? `${title}をAIエージェントに渡す` : `Give ${title} to your agent`}
    >
      <div className={styles.info}>
        <span className={styles.badge}>{ja ? "AIに渡す" : "Agent handoff"}</span>
        <span className={styles.heading}>{ja ? "このページをAIエージェントに渡す" : "Give this page to your agent"}</span>
        {mcpHint ? (
          <code className={styles.mcpHint} title={ja ? "MCPツールのヒント" : "MCP tool or resource hint"}>
            {mcpHint}
          </code>
        ) : null}
      </div>

      <div className={styles.actions} data-agent-offer="links">
        <CopyButton
          className={styles.primary} text={resolvedPrompt}
          label={ja ? "依頼文をコピー" : "Copy prompt"}
          copiedLabel={ja ? "コピーしました" : "Prompt copied"}
          onCopied={() => track("agent_prompt_copied", { surface, target: "clipboard" })}
        />
        <CopyButton
          className={styles.secondary} text={absoluteUrl}
          label={ja ? "URLをコピー" : "Copy URL"}
          copiedLabel={ja ? "URLをコピーしました" : "URL copied"}
          onCopied={() => track("agent_page_url_copied", { surface })}
        />
        <a
          className={styles.secondary}
          href={chatUrl("claude", resolvedPrompt)}
          target="_blank"
          rel="noreferrer"
          onClick={() => onOpen("claude")}
        >
          Claude
        </a>
        <a
          className={styles.secondary}
          href={chatUrl("chatgpt", resolvedPrompt)}
          target="_blank"
          rel="noreferrer"
          onClick={() => onOpen("chatgpt")}
        >
          ChatGPT
        </a>
        <a className={styles.mcpLink} href={ja ? "/ja#use-with-your-agent" : "/#use-with-your-agent"}>
          MCP →
        </a>
      </div>
    </aside>
  );
}
