"use client";

import { useEffect, useRef, useState } from "react";
import { useTextCopy } from "./CopyButton";
import { track } from "@/lib/analytics";
import { chatUrl, type ChatTarget } from "@/lib/agent-prompts";
import styles from "./TellMyAgent.module.css";

export function TellMyAgent({
  prompt,
  chatPrompt = prompt,
  surface,
  variant = "button",
  locale = "en",
  title = "Or point your agent at hackshop.dev",
  blurb = "Paste this into Claude, ChatGPT or your coding agent. It starts with what you want your AI to do and where you'd use it, then suggests a use case and the board, makes the shopping list and walks you through the build.",
  label = "Ask my agent",
  badge = "Ask my agent",
  showPrompt = true,
  collapsePrompt = false,
  headingLevel = 2,
  className,
}: {
  prompt: string;
  /** For private drafts, the chat links use a public prompt. Only the explicit copy action includes the draft. */
  chatPrompt?: string;
  surface: string;
  variant?: "hero" | "button";
  locale?: "en" | "ja";
  title?: string;
  blurb?: string;
  label?: string;
  badge?: string;
  showPrompt?: boolean;
  /** Hero only: show the first lines of the prompt (three on phones) with a button for the rest. */
  collapsePrompt?: boolean;
  headingLevel?: 2 | 3;
  className?: string;
}) {
  const { copy, copied, pending, manual } = useTextCopy(prompt, () =>
    track("agent_prompt_copied", { surface, target: "clipboard" }));
  const [menuOpen, setMenuOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const close = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const onOpen = (target: ChatTarget) => {
    track("agent_prompt_opened", { surface, target });
    setMenuOpen(false);
  };

  const ja = locale === "ja";
  if (variant === "hero") {
    return (
      <section className={`${styles.hero} ${className ?? ""}`} aria-label={title}>
        <div className={styles.heroTop}>
          <span className={styles.badge}>{badge}</span>
          {headingLevel === 3 ? <h3>{title}</h3> : <h2>{title}</h2>}
          <p>{blurb}</p>
        </div>
        {showPrompt ? (
          <pre className={`${styles.prompt} ph-no-capture`} data-private="">
            <code className={collapsePrompt && !promptOpen ? styles.promptPreview : undefined}>{prompt}</code>
          </pre>
        ) : null}
        {showPrompt && collapsePrompt ? (
          <button type="button" className={styles.promptToggle} aria-expanded={promptOpen} onClick={() => setPromptOpen((open) => !open)}>
            {promptOpen ? (ja ? "依頼文をたたむ" : "Show less") : (ja ? "依頼文をすべて表示" : "Show the full prompt")}
          </button>
        ) : null}
        <div className={styles.heroActions}>
          <button type="button" className={styles.primary} data-agent-offer="prompt" aria-live="polite" aria-disabled={pending || undefined} onClick={copy}>
            {copied ? (ja ? "コピーしました" : "Copied. Paste it into your agent.") : (ja ? "依頼文をコピー" : "Copy prompt")}
          </button>
          {manual}
          <a
            className={styles.secondary}
            href={chatUrl("claude", chatPrompt)}
            target="_blank"
            rel="noreferrer"
            onClick={() => onOpen("claude")}
          >
            {ja ? "Claude で開く" : "Open in Claude"}
          </a>
          <a
            className={styles.secondary}
            href={chatUrl("chatgpt", chatPrompt)}
            target="_blank"
            rel="noreferrer"
            onClick={() => onOpen("chatgpt")}
          >
            {ja ? "ChatGPT で開く" : "Open in ChatGPT"}
          </a>
        </div>
        <a className={styles.mcpLink} href={ja ? "/ja#use-with-your-agent" : "/#use-with-your-agent"}>
          {ja ? "MCP で接続する →" : "Use the MCP connector instead →"}
        </a>
      </section>
    );
  }

  const copiedMessage = ja ? "コピーしました" : "Copied. Paste it into your agent.";
  return (
    <div className={`${styles.split} ${className ?? ""}`} ref={menuRef}>
      <button type="button" className={styles.splitMain} data-agent-offer="prompt" aria-live="polite" aria-disabled={pending || undefined} onClick={copy}>
        <AgentIcon />
        {copied ? copiedMessage : label}
      </button>
      <button
        type="button"
        ref={toggle}
        className={styles.splitCaret}
        aria-haspopup="menu"
        aria-label={ja ? "AIへの渡し方を選ぶ" : "More ways to tell your agent"}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      {manual}
      {menuOpen ? (
        <div className={styles.menu} role="menu"
          aria-label={ja ? "AIへの渡し方" : "Agent options"}
          onBlur={event => {
            if (event.relatedTarget && event.relatedTarget !== toggle.current && !event.currentTarget.contains(event.relatedTarget)) setMenuOpen(false);
          }}
          onKeyDown={event => {
            if (event.key === "Escape") {
              event.preventDefault();
              setMenuOpen(false);
              toggle.current?.focus();
              return;
            }
            const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
            const index = items.indexOf(document.activeElement as HTMLElement);
            const next = event.key === "ArrowDown" ? (index + 1) % items.length
              : event.key === "ArrowUp" ? (index + items.length - 1) % items.length
              : event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : null;
            if (next === null) return;
            event.preventDefault();
            items[next]?.focus();
          }}>
          <button type="button" role="menuitem" onClick={() => { toggle.current?.focus(); setMenuOpen(false); void copy(); }}>
            {chatPrompt !== prompt ? label : ja ? "指示をコピー" : "Copy prompt"}
          </button>
          <a
            role="menuitem"
            href={chatUrl("claude", chatPrompt)}
            target="_blank"
            rel="noreferrer"
            onClick={() => onOpen("claude")}
          >
            {ja ? "Claudeで開く" : "Open in Claude"}
          </a>
          <a
            role="menuitem"
            href={chatUrl("chatgpt", chatPrompt)}
            target="_blank"
            rel="noreferrer"
            onClick={() => onOpen("chatgpt")}
          >
            {ja ? "ChatGPTで開く" : "Open in ChatGPT"}
          </a>
          <a role="menuitem" href={ja ? "/ja#use-with-your-agent" : "/#use-with-your-agent"} onClick={() => setMenuOpen(false)}>
            {ja ? "MCP の接続方法" : "Use the MCP connector"}
          </a>
        </div>
      ) : null}
    </div>
  );
}

function AgentIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3v3M7 9h10a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-4a3 3 0 0 1 3-3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9.5" cy="14" r="1.2" fill="currentColor" />
      <circle cx="14.5" cy="14" r="1.2" fill="currentColor" />
    </svg>
  );
}
