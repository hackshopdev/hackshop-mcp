"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { nextStep, readProgress, saveProgress, shelfKey } from "../../studio/guide-progress.mjs";
import s from "./guides.module.css";

type State = {
  ja: boolean;
  total: number;
  guide: string;
  next: number | null;
  resume: (destination: "studio" | "article" | "simulation") => void;
  checked: number[];
  temporary: boolean;
  change: (step: number, checked: boolean) => void;
};
const Guide = createContext<State | null>(null);

export function AssemblyProgress({ guide, ja, total, children }: {
  guide: string;
  ja: boolean;
  total: number;
  children: ReactNode;
}) {
  const [last, setLast] = useState(0);
  const [checked, setChecked] = useState<number[]>([]);
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    function refresh() {
      const saved = readProgress(guide, [], total);
      setLast(saved.last);
      setChecked(saved.checkedSteps);
    }
    function load(e: StorageEvent) {
      if (e.key === shelfKey || e.key === null) refresh();
    }
    refresh();
    window.addEventListener("storage", load);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener("pageshow", refresh);
    };
  }, [guide, total]);

  function change(step: number, value: boolean) {
    const next = checked.filter(n => n !== step);
    if (value) next.push(step);
    setChecked(next);
    setLast(step - 1);
    setTemporary(!saveProgress(guide, { checkedSteps: next, last: step - 1 }));
    const info = { guide, locale: ja ? "ja" : "en", step, checked_count: next.length, self_reported: true };
    track("guide_step_toggled", { ...info, checked: value });
    if (value && next.length === total) track("guide_checklist_completed", info);
  }

  const next = checked.length ? nextStep(checked, total) : last > 0 ? last + 1 : null;
  function resume(destination: "studio" | "article" | "simulation") {
    track("guide_resume_clicked", {
      guide, locale: ja ? "ja" : "en", step: next, checked_count: checked.length, destination,
    });
  }

  return (
    <Guide.Provider value={{ guide, ja, total, checked, temporary, change, next, resume }}>
      {children}
    </Guide.Provider>
  );
}

export function OpenStudio({ href }: { href: string }) {
  const { guide, ja, next, resume } = useContext(Guide)!;
  return (
    <a
      className={ja ? s.primary : s.secondary}
      href={next ? `${ja ? "/ja" : ""}/studio#${guide}/${next}` : href}
      onClick={() => { if (next) resume("studio"); }}
    >
      {next
        ? ja ? `Studioで工程${next}から続ける` : `Open step ${next} in Studio`
        : ja ? "日本語で組み立てる" : "Open in Studio"} →
    </a>
  );
}

export function ContinueAssembly() {
  const { ja, total, checked, temporary, next, resume } = useContext(Guide)!;
  if (!checked.length && !next) return null;
  return (
    <a
      className={s.resume}
      data-guide-resume
      href={next ? "#step-" + next : "#simulation"}
      onClick={() => resume(next ? "article" : "simulation")}
    >
      <span>{next ? ja ? `ガイドで工程${next}へ` : `Continue at step ${next}` : ja ? "動作試験を見る" : "See the test"}</span>
      <span>{checked.length} / {total} {ja ? "確認済み" : "checked"}{temporary && (ja ? " · このタブのみ" : " · This tab only")} →</span>
    </a>
  );
}

export function StepAction({ step }: { step: number }) {
  const { checked, total, ja, change, temporary } = useContext(Guide)!;
  const done = checked.includes(step);
  return (
    <div className={s.stepAction}>
      <label>
        <input type="checkbox" data-guide-check={step} checked={done}
          aria-label={ja ? `工程${step}の確認を記録` : `Check step ${step}`}
          onChange={e => change(step, e.currentTarget.checked)} />
        {done ? ja ? "確認済み" : "Checked" : ja ? "確認済みにする" : "Check step"}
      </label>
      <a href={step === total ? "#simulation" : "#step-" + (step + 1)}>
        {step === total ? ja ? "動作試験へ" : "See the test" : ja ? `次の工程 ${step + 1}` : `Next step · ${step + 1}`} →
      </a>
      <small>{checked.length} / {total} {ja ? "確認済み" : "checked"} · {temporary
        ? ja ? "保存できないため、このタブ内のみ有効です" : "Storage unavailable. Saved in this tab only."
        : ja ? "このブラウザ内のみ" : "This browser only"}</small>
    </div>
  );
}
