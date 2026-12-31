"use client";

import { CopyButton } from "@/components/CopyButton";
import { track } from "@/lib/analytics";
import { config, configJa } from "@/lib/sticky-calendar";
import s from "../kitchen-calendar/calendar.module.css";

type Locale = "ja" | "en";

export function StickyPrompt({ locale, prompt }: { locale: Locale; prompt: string }) {
  return <CopyButton text={prompt} className={s.copy}
    label={locale === "ja" ? "依頼文をコピー" : "Copy build prompt"}
    copiedLabel={locale === "ja" ? "コピーしました" : "Copied"}
    onCopied={() => track("sticky_prompt_copied", { locale })} />;
}

export function SettingsFile({ locale, placement }: { locale: Locale; placement: "config" | "sources" }) {
  return <a href={locale === "ja" ? configJa : config} download="config.txt"
    onClick={() => track("sticky_template_clicked", { locale, placement })}>
    {locale === "ja" ? "設定テンプレート" : "Settings template"} · TXT ↓
  </a>;
}
