"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import type { PartStatus, Project } from "@/lib/projects/types";
import { reviewParts, type ReviewPart } from "@/lib/projects/parts-review";
import { restoreBuildAnchor, summarizeProject, type SummaryStep } from "@/lib/ui/project-summary";
import styles from "./BuildProgress.module.css";

type Locale = "en" | "ja";

export function stepName(step: SummaryStep, locale: Locale) {
  return locale === "ja" ? hardwareSteps[step.id]?.[0] ?? step.title : step.title;
}

/** Render the real parts task once, at the top. Never infer readiness from an order or a save. */
export function BuildProgress({ project, steps, locale, localizedTitles = false, onPartsReady, parts, onPartStatus }: {
  project: Project;
  steps: SummaryStep[];
  locale: Locale;
  /** Project-specific titles have already been translated by the project page. */
  localizedTitles?: boolean;
  onPartsReady: (ready: boolean) => void;
  parts?: readonly ReviewPart[];
  onPartStatus?: (id: string, status: PartStatus) => void;
}) {
  const ja = locale === "ja";
  const { nextStep, stepsDone, stepsTotal, done } = summarizeProject(project, steps);
  const startsWithParts = steps[0]?.id === "parts";
  const reviewingParts = startsWithParts && nextStep?.number === 1;
  const inventory = reviewParts(reviewingParts && parts ? parts : [], project.parts);
  const { board, required, have, ordered } = inventory;
  const status = board ? project.parts[board.id] ?? "need" : undefined;

  useEffect(() => {
    // Project data arrives after navigation. Let saved links land on the
    // correct task once, without moving focus after subsequent edits.
    const cancelRestore = restoreBuildAnchor();
    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(entries => {
        if (!entries.some(item => item.isIntersecting && item.intersectionRatio >= 0.5)) return;
        observer?.disconnect();
        track("build_checklist_viewed", { locale });
      }, { threshold: 0.5 });
      document.querySelectorAll("[data-build-task]").forEach(input => observer?.observe(input));
    }
    return () => {
      cancelRestore();
      observer?.disconnect();
    };
  }, [project.id, locale]);

  if (!steps.length) return null;
  return (
    <section className={styles.panel} aria-label={ja ? "製作の進み具合" : "Build progress"}>
      <div className={styles.count} aria-live="polite">
        <span>{ja ? `完了した工程 ${stepsDone} / ${stepsTotal}` : `${stepsDone} of ${stepsTotal} steps checked`}</span>
        <progress aria-hidden="true" max={stepsTotal} value={stepsDone} />
      </div>
      {startsWithParts && (
        <div id="step-1" className={styles.task}>
          <span id="step-parts" />
          <label>
            <input type="checkbox" data-build-task="" checked={project.checklist.parts === true}
              onChange={event => onPartsReady(event.target.checked)} />
            {ja ? "1. 必要な部品がすべて手元にある" : "1. I have the required parts"}
          </label>
          {reviewingParts && board && onPartStatus && (
            <div className={styles.board} data-board-status={status}>
              <div>
                <strong>{board.name}</strong>
                <p aria-live="polite">
                  {ja ? `必須部品のうち手元にあるもの ${have} / ${required} 個` : `${have} of ${required} required parts in hand`}
                  {ordered > 0 && (ja ? `・注文済み ${ordered} 個` : ` · ${ordered} ordered`)}
                </p>
              </div>
              {status === "have"
                ? <span>{ja ? "ボードあり" : "Board in hand"} ✓</span>
                : <button type="button" onClick={() => onPartStatus(board.id, "have")}>
                    {status === "ordered" ? (ja ? "ボードを受け取った" : "I received this board")
                      : (ja ? "このボードを持っている" : "I have this board")}
                  </button>}
            </div>
          )}
          {reviewingParts && <p>{ja ? "部品表と型番・数量を照らし合わせてからチェックしてください。" : "Check the model and quantity against the list before ticking this box."}</p>}
        </div>
      )}
      {nextStep ? (
        <a href={reviewingParts ? "#parts" : `#step-${nextStep.number}`}
          onClick={() => track("build_next_step_clicked", { locale, cta_surface: "project", destination: reviewingParts ? "parts" : "step" })}>
          {reviewingParts
            ? (ja ? "部品表を確認する" : "Check my parts")
            : `${ja ? "次の工程" : "Next step"} ${nextStep.number} · ${localizedTitles ? nextStep.title : stepName(steps[nextStep.number - 1], locale)}`} ↓
        </a>
      ) : done ? project.device_ids[0] && (
        <a href={`${ja ? "/ja" : ""}/devices/${project.device_ids[0]}#built-this`}
          onClick={() => track("build_next_step_clicked", { locale, cta_surface: "project", destination: "show_build" })}>
          {ja ? "完成した作品を写真で見せる" : "It works? Show your build with a photo"} →
        </a>
      ) : (
        <a href="#build-status" onClick={() => track("build_next_step_clicked", { locale, cta_surface: "project", destination: "status" })}>
          {ja ? "動作を確認できたら進行状況を「完成」に変更する" : "If the build works, update its status to Done"} ↓
        </a>
      )}
    </section>
  );
}
