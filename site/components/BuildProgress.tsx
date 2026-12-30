"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { hardwareSteps } from "@/lib/japanese/HardwareSteps";
import type { Project } from "@/lib/projects/types";
import { buildAnchor, summarizeProject, type SummaryStep } from "@/lib/ui/project-summary";
import styles from "./BuildProgress.module.css";

type Locale = "en" | "ja";

export function stepName(step: SummaryStep, locale: Locale) {
  return locale === "ja" ? hardwareSteps[step.id]?.[0] ?? step.title : step.title;
}

/** Render the real parts task once, at the top. Never infer readiness from an order or a save. */
export function BuildProgress({ project, steps, locale, onPartsReady }: {
  project: Project;
  steps: SummaryStep[];
  locale: Locale;
  onPartsReady: (ready: boolean) => void;
}) {
  const ja = locale === "ja";
  const { nextStep, stepsDone, stepsTotal, done } = summarizeProject(project, steps);
  const startsWithParts = steps[0]?.id === "parts";
  const reviewParts = startsWithParts && nextStep?.number === 1;

  useEffect(() => {
    // Project data arrives after navigation. Let saved links land on the
    // correct task once, without moving focus after subsequent edits.
    // Read the URL after the router commits. WebKit may restore its scroll
    // position while the short loading view is being replaced by the plan.
    const restore = () => {
      const id = buildAnchor(window.location.hash);
      const target = id && document.getElementById(id);
      if (!target) return;
      if (window.location.hash !== "#" + id) {
        window.history.replaceState(window.history.state, "", "#" + id);
      }
      target.scrollIntoView({ block: "start", behavior: "instant" });
    };
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(restore); });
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
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [project.id, locale]);

  if (!steps.length) return null;
  return (
    <section className={styles.panel} aria-label={ja ? "製作の進み具合" : "Build progress"}>
      <div className={styles.count} aria-live="polite">
        <span>{ja ? `${stepsTotal}工程のうち${stepsDone}件完了` : `${stepsDone} of ${stepsTotal} steps checked`}</span>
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
          {reviewParts && <p>{ja ? "部品表と型番・数量を照らし合わせてからチェックしてください。" : "Check the model and quantity against the list before ticking this box."}</p>}
        </div>
      )}
      {nextStep ? (
        <a href={reviewParts ? "#parts" : `#step-${nextStep.number}`}
          onClick={() => track("build_next_step_clicked", { locale, cta_surface: "project", destination: reviewParts ? "parts" : "step" })}>
          {reviewParts
            ? (ja ? "部品表を確認する" : "Check my parts")
            : `${ja ? "次の工程" : "Next step"} ${nextStep.number} · ${stepName(steps[nextStep.number - 1], locale)}`} ↓
        </a>
      ) : !done && (
        <a href="#build-status" onClick={() => track("build_next_step_clicked", { locale, cta_surface: "project", destination: "status" })}>
          {ja ? "動作を確認できたら進行状況を「完成」に変更する" : "If the build works, update its status to Done"} ↓
        </a>
      )}
    </section>
  );
}
