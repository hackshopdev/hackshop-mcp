"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import {
  emptySetupProgress, readSetupProgress, saveSetupProgress, setupKey, setupPaths, setupPlan, type SetupProgress,
} from "@/lib/community/setup-progress";
import type { Locale } from "@/lib/ui/nav";
import styles from "./setup.module.css";

const COPY = {
  en: {
    choose: "Choose one setup to start the checklist", other: "This step belongs to another setup.",
    before: "Review the precautions", progress: "Steps checked", done: "All steps checked",
    next: (n: number) => `Go to step ${n}`, step: (n: number) => `Step ${n}`,
    source: "Source", reference: (n: number) => `Source for step ${n}`,
    privacy: "Your checklist stays in this browser until you clear site data. We count checklist activity when analytics are enabled.",
    unavailable: "This browser couldn’t load or save your progress. You can still check steps on this page.",
  },
  ja: {
    choose: "使いたい構成を1つ選ぶと、手順にチェックを付けられます", other: "この手順は別の構成用です。",
    before: "注意点を確認する", progress: "確認済みの手順", done: "すべての手順を確認しました",
    next: (n: number) => `手順${n}へ`, step: (n: number) => `手順${n}`,
    source: "出典", reference: (n: number) => `手順${n}の出典`,
    privacy: "チェックリストはサイトデータを消去するまでこのブラウザに保存されます。アクセス解析が有効な場合は、チェックリストの利用状況を集計します。",
    unavailable: "進み具合を読み込めないか、保存できません。このページでは引き続きチェックを付けられます。",
  },
};

type Guide = { id: string; locale: Locale };

export function SetupDeviceLinks({ id, locale, devices }: Guide & { devices: { id: string; name: string }[] }) {
  return (
    <ul className={styles.devices}>
      {devices.map((device) => (
        <li key={device.id}>
          <Link href={`${locale === "ja" ? "/ja" : ""}/devices/${device.id}`}
            onClick={() => track("setup_device_clicked", { setup_slug: id, locale, device_id: device.id })}>
            {device.name} <span aria-hidden="true">→</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function SetupChecklist({ id, locale, steps }: Guide & { steps: { text: string; source_url: string }[] }) {
  const t = COPY[locale];
  const paths = setupPaths[id];
  const [progress, setProgress] = useState(() => emptySetupProgress(id));
  const [unavailable, setUnavailable] = useState(false);
  const [ready, setReady] = useState(false);
  const total = steps.length;
  useEffect(() => {
    function restore(event?: StorageEvent) {
      if (event && event.key !== null && event.key !== setupKey(id)) return;
      const saved = readSetupProgress(id, total);
      setProgress(saved.progress);
      setUnavailable(saved.unavailable);
      setReady(true);
    }
    restore();
    window.addEventListener("storage", restore);
    return () => window.removeEventListener("storage", restore);
  }, [id, total]);

  const plan = setupPlan(id, total, progress);
  const event = { setup_slug: id, locale };
  function update(value: SetupProgress) {
    setProgress(value);
    setUnavailable(!saveSetupProgress(id, value));
  }

  function toggle(n: number, checked: boolean) {
    const done = checked ? [...plan.done, n] : plan.done.filter((step) => step !== n);
    update({ path: progress.path, checks: { ...progress.checks, [progress.path]: done } });
    const counts = { ...event, checked_count: done.length, step_count: plan.steps.length };
    track("setup_step_changed", { ...counts, checked });
    if (checked && done.length === 1) track("setup_checklist_started", counts);
    if (checked && done.length === plan.steps.length) track("setup_checklist_completed", counts);
  }

  return (
    <div className={styles.checklist}>
      <p className={styles.privacy}>{t.privacy} <a href="#safety">{t.before}</a></p>
      {unavailable && <p role="status" className={styles.unavailable}>{t.unavailable}</p>}
      {paths && (
        <fieldset className={styles.options} disabled={!ready}>
          <legend>{t.choose}</legend>
          {paths.map((path) => (
            <label key={path.id}>
              <input type="radio" name="setup-path" value={path.id} checked={progress.path === path.id}
                onChange={() => {
                  update({ ...progress, path: path.id });
                  track("setup_path_selected", event);
                }} />
              {path[locale]}
            </label>
          ))}
        </fieldset>
      )}
      {progress.path && (
        <div className={styles.progress}>
          <progress aria-label={t.progress} value={plan.done.length} max={plan.steps.length} />
          <span role="status">{plan.next ? `${plan.done.length} / ${plan.steps.length}` : t.done}</span>
          {plan.next && <a href={`#step-${plan.next}`} onClick={() => track("setup_next_clicked", event)}>{t.next(plan.next)} ↓</a>}
        </div>
      )}
      <ol className={styles.steps}>
        {steps.map((step, index) => {
          const n = index + 1;
          const anchor = `step-${n}`;
          const excluded = !!progress.path && !plan.steps.includes(n);
          return (
            <li key={anchor} id={anchor} tabIndex={-1} className={excluded ? styles.excluded : undefined}>
              {excluded && <a href="#steps">{t.other} {t.choose}</a>}
              <div className={styles.stepLinks}>
                <a href={`#${anchor}`}>{t.step(n)}</a>
                <a href={step.source_url} rel="noopener" aria-label={t.reference(n)}
                  onClick={() => track("setup_step_source_clicked", event)}>{t.source} <span aria-hidden="true">↗</span></a>
              </div>
              <label htmlFor={`check-${anchor}`}>
                <input type="checkbox" id={`check-${anchor}`} checked={plan.done.includes(n)}
                  disabled={!ready || !progress.path || excluded} onChange={(e) => toggle(n, e.currentTarget.checked)} />
                <span>{step.text}</span>
              </label>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
