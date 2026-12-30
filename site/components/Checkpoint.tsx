"use client";

import { track } from "@/lib/analytics";
import type { BuildPlan } from "@/lib/build-plan/types";
import { buildCheckpoint } from "@/lib/projects/checkpoint";
import type { Project } from "@/lib/projects/types";
import type { SummaryStep } from "@/lib/ui/project-summary";
import { CopyButton } from "./CopyButton";
import styles from "./Checkpoint.module.css";

/** Local text only. Manual selection stays usable in restrictive webviews. */
export function Checkpoint({ plan, steps, project, locale }: {
  plan: BuildPlan;
  steps: SummaryStep[];
  project: Pick<Project, "checklist" | "status">;
  locale: "ja" | "en";
}) {
  const ja = locale === "ja";
  const text = buildCheckpoint(plan, steps, project, locale);
  const label = ja ? "別の端末やAIに手順を渡す" : "Take this checklist to another device or agent";
  function download() {
    try {
      const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "hackshop-checklist.md";
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      link.click();
      track("build_checklist_download_clicked", { locale });
    } catch {
      track("build_checklist_download_failed", { locale });
    }
  }
  return (
    <details className={styles.wrap} data-checkpoint="" onToggle={e => {
      if (e.currentTarget.open) track("build_handoff_opened", { locale });
    }}>
      <summary>{label}</summary>
      <p>{ja ? "公開ガイドとチェック状況を保存できます。工作名、アイデア、作業メモ、手持ちの部品は含みません。"
        : "Keep the public guide and checked steps. Your project title, idea, notes and inventory stay out of this copy."}</p>
      <textarea aria-label={ja ? "引き継ぐ内容" : "Checklist to copy"} readOnly rows={5}
        value={text} onFocus={e => e.currentTarget.select()} />
      <div>
        <CopyButton text={text} label={ja ? "手順をコピー" : "Copy checklist"} copiedLabel={ja ? "コピーしました" : "Copied"}
          onCopied={() => track("build_checklist_copied", { locale })} />
        <button type="button" onClick={download}>{ja ? "Markdownで保存" : "Save Markdown"}</button>
      </div>
      <p>{ja ? "保存できない場合は上の文章を選択してコピーしてください。別の端末には自動で同期されません。"
        : "If saving is blocked, select the text above and copy it. This snapshot won’t sync changes."}</p>
    </details>
  );
}
