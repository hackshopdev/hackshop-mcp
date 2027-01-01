"use client";

import { useLayoutEffect, useRef } from "react";
import styles from "./build.module.css";

export function titleValue(value: string) {
  return value.replace(/[\r\n]+/g, " ").slice(0, 120);
}

/** Let a long project name wrap on a phone while keeping the one-line save format. */
export function ProjectTitle({ value, locale, onChange }: {
  value: string;
  locale: "en" | "ja";
  onChange: (title: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const node = field.current;
    if (!node) return;
    let width = node.clientWidth;
    function fit(target: HTMLTextAreaElement) {
      const border = target.offsetHeight - target.clientHeight;
      target.style.height = "auto";
      target.style.height = (target.scrollHeight + border) + "px";
    }
    fit(node);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (width === node.clientWidth) return;
      width = node.clientWidth;
      fit(node);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [value]);
  return <textarea data-private="" ref={field} required rows={1} maxLength={120}
    aria-label={locale === "ja" ? "工作名" : "Project title"}
    className={styles.input + " " + styles.projectName + " ph-no-capture ph-mask"}
    value={value} onChange={event => onChange(titleValue(event.target.value))}
    onKeyDown={event => {
      if (event.key === "Enter" && !event.nativeEvent.isComposing && event.keyCode !== 229) {
        event.preventDefault();
        event.currentTarget.blur();
      }
    }} />;
}
