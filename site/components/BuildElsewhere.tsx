"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StartBuildButton } from "@/components/StartBuildButton";
import { track } from "@/lib/analytics";
import { buildPlanForDevice } from "@/lib/build-plan-data";

/**
 * A reminder email opened on another device: the checklist lives in the browser
 * where it began. `?board=` in the link lets this page offer the same guide.
 */
export function BuildElsewhere({ locale, buttonClass }: { locale: "en" | "ja"; buttonClass?: string }) {
  const [board, setBoard] = useState<{ id: string; name: string } | null>(null);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("board") ?? "";
    const plan = id ? buildPlanForDevice(id) : null;
    if (!plan) return;
    setBoard({ id, name: plan.name });
    track("build_reminder_opened", { locale, found: false });
  }, [locale]);
  if (!board) return null;
  const ja = locale === "ja";
  return (
    <div data-testid="build-elsewhere">
      <p>{ja
        ? `「${board.name}」のチェックリストは、製作を始めたブラウザーに保存されています。そのブラウザーで開くか、この端末で手順をご覧ください。`
        : `Your ${board.name} checklist is in the browser where you started it. Open the link there, or carry on here.`}</p>
      <p style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
        <Link className={buttonClass} href={`${ja ? "/ja" : ""}/build/${board.id}`}>{ja ? "手順を見る" : "Open the guide"}</Link>
        <StartBuildButton className={buttonClass} deviceId={board.id} source="reminder_email" locale={locale}
          label={ja ? "この端末で新しい記録を作る" : "Start a checklist here"} busyLabel={ja ? "作成中…" : "Starting…"} />
      </p>
    </div>
  );
}
