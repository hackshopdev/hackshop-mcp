"use client";

import { useEffect, useRef, useState } from "react";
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

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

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
  const [copiedKind, setCopiedKind] = useState<"prompt" | "url" | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, []);

  const absoluteUrl = resolvePageUrl(pageUrl);
  const resolvedPrompt =
    prompt && prompt.trim().length > 0
      ? prompt
      : buildDefaultAgentPagePrompt({ title, pageUrl: absoluteUrl, mcpHint });

  const markCopied = (kind: "prompt" | "url") => {
    setCopiedKind(kind);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopiedKind(null), 2200);
  };

  const onCopyPrompt = async () => {
    const ok = await copyText(resolvedPrompt);
    if (!ok) return;
    markCopied("prompt");
    track("agent_prompt_copied", { surface, target: "clipboard" });
  };

  const onCopyUrl = async () => {
    const ok = await copyText(absoluteUrl);
    if (!ok) return;
    markCopied("url");
    track("agent_page_url_copied", { surface });
  };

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

      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={onCopyPrompt}>
          {copiedKind === "prompt" ? (ja ? "コピーしました" : "Prompt copied") : (ja ? "依頼文をコピー" : "Copy prompt")}
        </button>
        <button type="button" className={styles.secondary} onClick={onCopyUrl}>
          {copiedKind === "url" ? (ja ? "URLをコピーしました" : "URL copied") : (ja ? "URLをコピー" : "Copy URL")}
        </button>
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
