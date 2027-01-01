"use client";

import { usePathname, useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./ResumeBuild.module.css";
import { track } from "@/lib/analytics";
import { createProjectFromPlan, startBuildRecovery, type StartBuildFailure } from "@/lib/projects/build";

export function StartBuildButton({
  deviceId,
  idea,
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
  projectName?: string;
  source: string;
  /** A visitor can save the same project directly from another surface. */
  entrySurface?: "reminder_email" | "muse_example";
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
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<StartBuildFailure | null>(null);
  const recovery = failure && startBuildRecovery(failure, deviceId, japanese);

  const language = japanese ? "ja" : "en";
  const checklist = source === "device_page" || source === "build_page" || source === "ja_build";
  const [existing, setExisting] = useState<{ href: string; step: number | null } | null>(null);

  async function start(separate: boolean) {
    setBusy(true);
    setFailure(null);
    let reason: StartBuildFailure = "load_error";
    try {
      // Loaded on click so pages with this button don't ship the catalog up front.
      const [{ buildPlanForProject }, { saveProjectFor, isSignedInNow }, { listLocalProjects }, { matchingBuild }] =
        await Promise.all([
          import("@/lib/build-plan-data"),
          import("@/lib/ui/project-sync"),
          import("@/lib/projects/local"),
          import("@/lib/ui/project-summary"),
        ]);
      const plan = buildPlanForProject(deviceId, source, language);
      if (!plan) {
        reason = "missing_plan";
        throw new Error(reason);
      }
      // Check only after an explicit start. Don't load personal content onto public pages.
      if (!separate && !isSignedInNow()) {
        const match = matchingBuild(listLocalProjects(), { plan, source, idea });
        if (match) {
          setExisting(match);
          setBusy(false);
          track("build_resume_offered", { locale: language });
          return;
        }
      }
      track("build_started", { device_id: deviceId, cta_surface: entrySurface ?? source });
      const project = createProjectFromPlan({ plan, idea, source });
      if (japanese && !plan.useCase) project.title = `製作：${projectName ?? plan.name}`.slice(0, 120);
      reason = "storage_unavailable";
      const result = await saveProjectFor(project, isSignedInNow());
      if (!result.persisted) throw new Error("storage_unavailable");
      track("project_saved", { synced: result.synced, device_id: deviceId, cta_surface: entrySurface ?? source });
      router.push(`${japanese ? "/ja" : ""}/projects/${result.project.id}`);
    } catch {
      track("project_save_failed", { cta_surface: entrySurface ?? source, reason });
      setBusy(false);
      setFailure(reason);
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
        disabled={busy}
        aria-label={busy ? undefined : accessibleLabel}
        onClick={() => void start(false)}
      >
        {busy ? busyLabel : label}
      </button>
      {existing && createPortal(
        <ResumeChoice ja={japanese} step={existing.step}
          cancel={() => {
            setExisting(null);
            startButton.current?.focus({ preventScroll: true });
          }}
          resume={() => {
            track("build_resume_selected", { locale: language });
            setExisting(null);
            router.push((japanese ? "/ja" : "") + existing.href, { scroll: false });
          }}
          separate={() => {
            track("build_separate_selected", { locale: language });
            setExisting(null);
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
