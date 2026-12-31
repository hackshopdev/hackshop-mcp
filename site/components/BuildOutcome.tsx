"use client";

import Link from "next/link";
import { track } from "@/lib/analytics";
import type { BuildPlan } from "@/lib/build-plan/types";
import type { Project } from "@/lib/projects/types";
import styles from "./BuildOutcome.module.css";

type OutcomeProps = {
  project: Pick<Project, "checklist" | "status" | "device_ids">;
  plan: Pick<BuildPlan, "steps" | "device_id"> | null;
  locale: "en" | "ja";
  onDone: () => void;
};

export function BuildOutcome({ project, plan, locale, onDone }: OutcomeProps) {
  // A completed checklist can still describe an unsuccessful test. Only the
  // maker can change the status, and only an unambiguous model gets a photo link.
  if (!plan?.steps.length || project.device_ids.length !== 1 || project.device_ids[0] !== plan.device_id) return null;
  const done = project.status === "done";
  if (!done && !plan.steps.every(step => project.checklist[step.id] === true)) return null;
  const ja = locale === "ja";
  const research = plan.steps.some(step => step.id === "research");
  const prompt = done
    ? (ja ? "進行状況は「完成」です。実際に作った作品の写真を投稿できます。" : "Marked as done. You can share a photo of your finished build.")
    : research
      ? (ja ? "実機で動作を確認できましたか？ 未確認なら、下の作業メモに理由を残しましょう。"
        : "Did the test work on your device? If you’re blocked, record what happened in the notes below.")
      : (ja ? "すべての工程をチェックしました。実機で動作を確認できましたか？"
        : "All steps checked. Did it work on your device?");
  function follow(destination: "status" | "show_build") {
    track("build_next_step_clicked", { locale, cta_surface: "project_checklist", destination });
  }
  return (
    <div className={styles.outcome} data-build-outcome="" tabIndex={-1}>
      <p id="build-outcome-note" role="status">{prompt}</p>
      {done ? (
        <Link href={`${ja ? "/ja" : ""}/devices/${plan.device_id}#built-this`} prefetch={false}
          aria-describedby="build-outcome-note" onClick={() => follow("show_build")}>
          {ja ? "完成写真を投稿する" : "Submit a photo for review"} →
        </Link>
      ) : (
        <button type="button" aria-describedby="build-outcome-note" onClick={event => {
          // The button disappears. Keep the next Tab in this part of the checklist.
          event.currentTarget.parentElement?.focus({ preventScroll: true });
          onDone();
          follow("status");
        }}>
          {ja ? "「完成」にする" : "Mark as done"}
        </button>
      )}
    </div>
  );
}
