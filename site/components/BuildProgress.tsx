"use client";

import { useEffect } from "react";
import type { BenchProject } from "@/lib/bench-projects";
import { SavedBenchLink } from "./bench/SavedBenchLink";
import { PiStartup } from "./PiStartup";
import { WavesharePartsCheck } from "./WaveshareModelCheck";
import { track } from "@/lib/analytics";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import type { PartStatus, Project } from "@/lib/projects/types";
import { reviewParts, type ReviewPart } from "@/lib/projects/parts-review";
import { PART_STATUS_LABELS, PART_STATUS_LABELS_JA } from "@/lib/ui/labels";
import { restoreBuildAnchor, summarizeProject, type SummaryStep } from "@/lib/ui/project-summary";
import styles from "./BuildProgress.module.css";

type Locale = "en" | "ja";

export function stepName(step: SummaryStep, locale: Locale) {
  return locale === "ja" ? step.title_ja ?? hardwareSteps[step.id]?.[0] ?? step.title : step.title;
}

/** Render the real parts task once, at the top. Never infer readiness from an order or a save. */
export function BuildProgress({ project, steps, locale, localizedTitles = false, onPartsReady, parts, onPartStatus, firstBench }: {
  project: Project;
  steps: SummaryStep[];
  locale: Locale;
  /** Project-specific titles have already been translated by the project page. */
  localizedTitles?: boolean;
  firstBench?: { project: BenchProject; onCheck: (checked: boolean) => void };
  onPartsReady: (ready: boolean) => void;
  parts?: readonly ReviewPart[];
  onPartStatus?: (id: string, status: PartStatus) => void;
}) {
  const ja = locale === "ja";
  const { nextStep, stepsDone, stepsTotal, done } = summarizeProject(project, steps);
  const startsWithParts = steps[0]?.id === "parts";
  const exercise = firstBench?.project.steps[0];
  const firstStepShown = exercise && nextStep?.number === 1;
  const reviewingParts = startsWithParts && nextStep?.number === 1;
  // Research plans can be started from documentation before owning a device.
  const researchStep = steps.findIndex(step => step.id === "research") + 1;
  const research = researchStep > 0;
  const checkModel = reviewingParts && research;
  const bootStep = steps.findIndex(step => step.id === "sd-card") + 1;
  const inventory = reviewParts(reviewingParts && parts ? parts : [], project.parts);
  const { board, required, have, ordered } = inventory;
  const status = board ? project.parts[board.id] ?? "need" : undefined;

  // The inline controls edit the same part IDs as the full list. Keep the
  // order stable as items arrive so keyboard focus stays on the edited row.
  const extras = !research && board && status === "have"
    ? parts?.filter(part => part.required && part.id !== board.id) ?? [] : [];
  const labels = ja ? PART_STATUS_LABELS_JA : PART_STATUS_LABELS;
  const ready = !research && required > 0 && have === required;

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
            {research
              ? (ja ? "1. 型番と手元にあるものを確認した" : "1. I checked the model and what I have")
              : (ja ? "1. 必要な部品がすべて手元にある" : "1. I have the required parts")}
          </label>
          {reviewingParts && board && onPartStatus && (
            <div className={styles.board} data-board-status={status}>
              <div>
                <strong>{board.name}</strong>
                {project.device_ids.length === 1 && (
                  <WavesharePartsCheck deviceId={project.device_ids[0]} locale={locale} />
                )}
                <p aria-live="polite">
                  {ja ? `必須部品のうち手元にあるもの ${have} / ${required} 個` : `${have} of ${required} required parts in hand`}
                  {ordered > 0 && (ja ? `・注文済み ${ordered} 個` : ` · ${ordered} ordered`)}
                </p>
              </div>
              {status === "have"
                ? <span>{research ? (ja ? "手元にあり" : "In hand") : (ja ? "ボードあり" : "Board in hand")} ✓</span>
                : <button type="button" onClick={() => onPartStatus(board.id, "have")}>
                    {research ? (ja ? "この機器を持っている" : "I have this device")
                      : status === "ordered" ? (ja ? "ボードを受け取った" : "I received this board")
                      : (ja ? "このボードを持っている" : "I have this board")}
                  </button>}
            </div>
          )}
          {extras.length > 0 && onPartStatus && (
            <div className={`${styles.extras} ph-no-capture ph-mask`} data-private data-part-review>
              {extras.map(part => (
                <label key={part.id}>
                  <span>{part.qty} × {part.name}</span>
                  <select data-project-select="" value={project.parts[part.id] ?? "need"}
                    onChange={e => onPartStatus(part.id, e.target.value as PartStatus)}>
                    {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
              ))}
            </div>
          )}
          {ready && <p className={styles.ready} data-confirm-parts role="status">
            {ja ? "必須部品がそろいました。型番と数量が合っていれば、上の工程1にチェックを入れてください。"
              : "All required items are listed as in hand. If the model and quantities match, check step 1 above."}
          </p>}
          {reviewingParts && !ready && <p>{research
            ? (ja ? "本体のラベルか説明書で、型番とリビジョンを確認します。購入前でも始められます。" : "Find the model and revision on the label or in the manual. You can start before buying anything.")
            : (ja ? "部品表と型番・数量を照らし合わせてからチェックしてください。" : "Check the model and quantity against the list before ticking this box.")}</p>}
        </div>
      )}
      {bootStep > 0 && nextStep && !project.checklist["sd-card"] &&
        <PiStartup locale={locale} surface="project" step={bootStep} />}
      {exercise && firstBench && (
        <div className={styles.task} id="step-1">
          <span id="step-bench-1" />
          <label>
            <input type="checkbox" data-build-task="" checked={project.checklist["bench-1"] === true}
              onChange={event => firstBench.onCheck(event.target.checked)}
              aria-describedby="bench-instructions" />
            1. {exercise.title}
          </label>
          <p id="bench-instructions">{exercise.text}</p>
          <SavedBenchLink project={firstBench.project} index={0} locale={locale} />
        </div>
      )}
      {nextStep ? !firstStepShown && (
        <a href={checkModel ? `#step-${researchStep}` : reviewingParts ? "#parts" : `#step-${nextStep.number}`}
          onClick={() => track("build_next_step_clicked", { locale, cta_surface: "project", destination: reviewingParts && !research ? "parts" : "step" })}>
          {checkModel ? (ja ? "型番別の参考資料を見る" : "Check model references") : reviewingParts
            ? (ja ? "部品表を確認する" : "Check my parts")
            : `${ja ? "次の工程" : "Next step"} ${nextStep.number} · ${localizedTitles ? nextStep.title : stepName(steps[nextStep.number - 1], locale)}`} ↓
        </a>
      ) : done ? project.device_ids.length === 1 && (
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
