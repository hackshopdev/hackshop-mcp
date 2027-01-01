"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import styles from "./copy-button.module.css";

export async function copyText(text: string, current = () => true): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some webviews still allow the legacy command on a user gesture.
  }
  // A denied permission prompt may return after someone edited or left the page.
  if (!current() || typeof document === "undefined") return false;
  const previous = document.activeElement as HTMLElement | null;
  const area = document.createElement("textarea");
  try {
    area.className = "ph-no-capture";
    area.setAttribute("data-private", "");
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    area.value = text;
    document.body.appendChild(area);
    area.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
    previous?.focus?.({ preventScroll: true });
  }
}

type Feedback = { text: string; state: "pending" | "copied" | "manual"; ja: boolean };

export function useTextCopy(text: string, onCopied?: () => void) {
  const [feedback, setFeedback] = useState<Feedback>();
  const attempt = useRef(0);
  // Reset on input changes, even when the same draft is restored before a write settles.
  if (feedback && feedback.text !== text) setFeedback(undefined);
  const result = feedback?.text === text ? feedback : undefined;
  useEffect(() => () => { attempt.current++; }, [text]);
  useEffect(() => {
    if (result?.state !== "copied") return;
    const timer = window.setTimeout(() => setFeedback(undefined), 1800);
    return () => window.clearTimeout(timer);
  }, [result]);

  async function copy() {
    if (result?.state === "pending") return;
    const id = ++attempt.current;
    const ja = document.documentElement.lang.startsWith("ja");
    setFeedback({ text, state: "pending", ja });
    const ok = await copyText(text, () => id === attempt.current);
    if (id !== attempt.current) return;
    setFeedback({ text, state: ok ? "copied" : "manual", ja });
    if (ok) onCopied?.();
    else track("copy_manual_offered", { locale: ja ? "ja" : "en" });
  }
  const manual = result?.state === "manual" && (
    <span className={styles.manual}>
      <span role="status">{result.ja
        ? "自動でコピーできませんでした。下のテキストを選択してコピーしてください。"
        : "Copy was blocked. Select the text below and copy it manually."}</span>
      <textarea
        className="ph-no-capture" data-private=""
        aria-label={result.ja ? "手動でコピーするテキスト" : "Text to copy manually"}
        readOnly autoFocus value={text}
        onFocus={event => event.currentTarget.select()}
      />
    </span>
  );
  return { copy, copied: result?.state === "copied", pending: result?.state === "pending", manual };
}

export function CopyButton({
  text,
  label = "Copy",
  copiedLabel = "Copied",
  className,
  onCopied,
}: {
  text: string;
  label?: string;
  copiedLabel?: string;
  className?: string;
  onCopied?: () => void;
}) {
  const { copy, copied, pending, manual } = useTextCopy(text, onCopied);
  return (
    <>
      <button type="button" className={className} aria-live="polite"
        aria-disabled={pending || undefined} onClick={copy}>
        {copied ? copiedLabel : label}
      </button>
      {manual}
    </>
  );
}
