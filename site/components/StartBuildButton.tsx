"use client";

import { usePathname, useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styles from "./ResumeBuild.module.css";
import { track } from "@/lib/analytics";
import { createProjectFromPlan, startBuildRecovery, type StartBuildFailure } from "@/lib/projects/build";
import { listLocalProjects } from "@/lib/projects/local";
import { useProjectSave } from "@/lib/ui/use-project-save";

export function StartBuildButton({
  deviceId,
  idea,
  templateTranslation,
  projectName,
  source,
  entrySurface,
  className,
  style,
  label = "Start this build",
  accessibleLabel,
  locale = "en",
  busyLabel = "Starting…",
}: {
  deviceId: string;
  idea?: string;
  /** The other locale's preset for the same template, never a visitor's own draft. */
  templateTranslation?: string;
  projectName?: string;
  source: string;
  /** A visitor can save the same project directly from another surface. */
  entrySurface?: "reminder_email" | "muse_example" | "hardware_lesson" | "planner_named_board";
  className?: string;
  style?: CSSProperties;
  label?: string;
  /** Fuller name for screen readers when several short buttons sit together. */
  accessibleLabel?: string;
  locale?: "en" | "ja";
  busyLabel?: string;
}) {
  const router = useRouter();
  const startButton = useRef<HTMLButtonElement>(null);
  const onJapanesePage = /^\/ja(?:\/|$)/.test(usePathname() ?? "");
  const japanese = locale === "ja" || onJapanesePage;
  const { ready, signedIn, status, setStatus, current, save } =
    useProjectSave<StartBuildFailure | { href: string; step: number | null }>();
  const busy = status === "saving";
  const existing = typeof status === "object" ? status : null;
  const failure = typeof status === "string" && status !== "idle" && status !== "saving" ? status : null;
  const recovery = failure && startBuildRecovery(failure, deviceId, japanese);

  const language = japanese ? "ja" : "en";
  const checklist = entrySurface !== "hardware_lesson" && (source === "device_page" || source === "build_page" || source === "ja_build");

  async function start(separate: boolean) {
    if (busy || !current()) return;
    setStatus("saving");
    let reason: StartBuildFailure = "load_error";
    try {
      // Loaded on click so pages with this button don't ship the catalog up front.
      const [{ buildPlanForProject }, { matchingBuild }] =
        await Promise.all([
          import("@/lib/build-plan-data"),
          import("@/lib/ui/project-summary"),
        ]);
      if (!current()) return;
      const plan = buildPlanForProject(deviceId, source, language);
      if (!plan) {
        reason = "missing_plan";
        throw new Error(reason);
      }
      // Check only after an explicit start. Don't load personal content onto public pages.
      if (!separate && !signedIn) {
        const match = matchingBuild(listLocalProjects(null), { plan, source, idea, templateTranslation });
        if (match) {
          setStatus(match);
          track("build_resume_offered", { locale: language });
          return;
        }
      }
      track("build_started", { device_id: deviceId, cta_surface: entrySurface ?? source });
      const project = createProjectFromPlan({ plan, idea, source });
      if (!japanese && !plan.useCase && projectName && (source === "template" || source === "muse_template")) {
        project.title = projectName.slice(0, 120);
      }
      if (japanese && !plan.useCase) project.title = `製作：${projectName ?? plan.name}`.slice(0, 120);
      reason = "storage_unavailable";
      const result = await save(project);
      if (!result || !current()) return;
      if (!result.persisted) throw new Error("storage_unavailable");
      track("project_saved", { synced: result.synced, device_id: deviceId, cta_surface: entrySurface ?? source });
      router.push(`${japanese ? "/ja" : ""}/projects/${result.project.id}`);
    } catch {
      if (!current()) return;
      track("project_save_failed", { cta_surface: entrySurface ?? source, reason });
      setStatus(reason);
    }
  }

  return (
    <>
      <button
        ref={startButton}
        data-checklist-offer={checklist ? source : undefined}
        data-checklist-device={checklist ? deviceId : undefined}
        type="button"
        className={className}
        style={style}
        disabled={!ready || busy}
        aria-label={busy ? undefined : accessibleLabel}
        onClick={() => void start(false)}
      >
        {busy ? busyLabel : label}
      </button>
      {existing && createPortal(
        <ResumeChoice ja={japanese} step={existing.step}
          cancel={() => {
            setStatus("idle");
            startButton.current?.focus({ preventScroll: true });
          }}
          resume={() => {
            if (!current()) return;
            track("build_resume_selected", { locale: language });
            setStatus("idle");
            router.push((japanese ? "/ja" : "") + existing.href, { scroll: false });
          }}
          separate={() => {
            if (!current()) return;
            track("build_separate_selected", { locale: language });
            void start(true);
          }}
        />, document.body,
      )}
      {recovery && (
        <span role="alert">
          {recovery.message}
          <a href={recovery.href}>{recovery.label}</a>
        </span>
      )}
    </>
  );
}

function ResumeChoice({ ja, step, resume, separate, cancel }: {
  ja: boolean;
  step: number | null;
  resume: () => void;
  separate: () => void;
  cancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  function dismiss() {
    // Close the modal before moving focus back outside its inert subtree.
    dialog.current?.close?.();
    cancel();
  }
  useEffect(() => {
    const element = dialog.current!;
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    return () => element.close?.();
  }, []);
  const heading = ja ? "保存した工作の続きを始めますか？" : "Continue your saved build?";
  return (
    <dialog className={styles.dialog} ref={dialog} aria-label={heading} onCancel={dismiss}>
      <h2>{heading}</h2>
      <p>{ja ? "このブラウザーに同じ工作の記録があります。続きから始めるか、別の記録を作成できます。" : "This browser has a checklist for this project. You can pick up where you left off or keep a separate checklist."}</p>
      <div className={styles.choices}>
        <button type="button" onClick={resume}>
          {step === null ? (ja ? "進行状況を確認する" : "Review build status")
            : ja ? `工程${step}から続ける` : `Continue at step ${step}`}
        </button>
        <button type="button" onClick={separate}>{ja ? "新しい記録を作る" : "Start a separate build"}</button>
        <button type="button" onClick={dismiss}>{ja ? "キャンセル" : "Cancel"}</button>
      </div>
    </dialog>
  );
}
