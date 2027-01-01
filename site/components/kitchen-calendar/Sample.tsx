"use client";

import { useEffect, useRef } from "react";
import { observeGuide } from "@/components/use-cases/GuideTracking";
import { CopyButton } from "@/components/CopyButton";
import { track } from "@/lib/analytics";
import { files, kit } from "@/lib/kitchen-calendar";
import s from "./calendar.module.css";

type Locale = "en" | "ja";

// This iframe only presents the hardcoded demo. A sandbox without allow-same-origin
// reports "null", so also require the exact child window and one of four actions.
export function sampleAction(event: MessageEvent, child: Window | null) {
  if (!child || event.source !== child || event.origin !== "null" ||
      event.data?.type !== "hackshop-calendar-preview") return null;
  switch (event.data.scenario) {
    case "day": return "day";
    case "move": return "move";
    case "empty": return "empty";
    case "long": return "long";
    default: return null;
  }
}

export function Sample({ locale, placement = "display" }: {
  locale: Locale;
  placement?: "display" | "comparison";
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const stop = observeGuide(ref.current, () => track("calendar_sample_viewed", { locale, placement }));
    function receive(event: MessageEvent) {
      const scenario = sampleAction(event, ref.current?.contentWindow ?? null);
      if (scenario) track("calendar_sample_changed", { locale, scenario, placement });
    }
    window.addEventListener("message", receive);
    return () => {
      stop?.();
      window.removeEventListener("message", receive);
    };
  }, [locale, placement]);
  return <iframe loading="lazy" ref={ref} sandbox="allow-scripts" className={s.sample}
    title={locale === "ja" ? "架空の予定で試す家族用カレンダー" : "Interactive family calendar with fictional events"}
    src={files + (locale === "ja" ? "/sample.ja.html" : "/sample.html")} />;
}

export function DownloadKit({ locale, placement }: { locale: Locale; placement: "hero" | "files" }) {
  return <a className={s.primary} href={kit} download
    onClick={() => track("calendar_kit_download_clicked", { locale, placement })}>
    {locale === "ja" ? "キットを保存" : placement === "hero" ? "Download kit" : "Download the full kit"} ↓
  </a>;
}

export function CopyBrief({ locale, prompt }: { locale: Locale; prompt: string }) {
  return <CopyButton className={s.copy} text={prompt}
    label={locale === "ja" ? "依頼文をコピー" : "Copy build prompt"}
    copiedLabel={locale === "ja" ? "コピーしました" : "Copied"}
    onCopied={() => track("calendar_prompt_copied", { locale })} />;
}
