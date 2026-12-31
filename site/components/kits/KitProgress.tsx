"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { keepKitAnchorVisible } from "@/lib/kits/anchor";
import type { KitEntry } from "@/lib/kits/types";
import styles from "./kits.module.css";

type Progress = { ja: boolean; checked: number[]; ready: boolean; toggle: (step: number, checked: boolean) => void };
const Checks = createContext<Progress | null>(null);

/** Only public kit pages mount this checklist. User-authored previews stay separate. */
export function KitProgress({ storageKey, source, count, children, ja = false }: {
  storageKey: string;
  source: KitEntry["source"];
  count: number;
  children: ReactNode;
  ja?: boolean;
}) {
  const [checked, setChecked] = useState<number[]>([]);
  const [storage, setStorage] = useState<"loading" | "local" | "memory">("loading");
  const completed = useRef(false);

  useEffect(keepKitAnchorVisible, [storageKey]);

  useEffect(() => {
    function load() {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
        const steps = Array.isArray(saved)
          ? Array.from(new Set<number>(saved.filter(n => Number.isInteger(n) && n > 0 && n <= count)))
          : [];
        setChecked(steps);
        if (steps.length === count) completed.current = true;
        setStorage("local");
      } catch {
        setStorage("memory");
      }
    }
    function sync(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) load();
    }
    load();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey, count]);

  function toggle(step: number, done: boolean) {
    const next = done ? [...checked, step] : checked.filter(n => n !== step);
    setChecked(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setStorage("local");
    } catch {
      setStorage("memory");
    }
    const fields = { locale: ja ? "ja" : "en", kit_source: source, step_count: count, checked_count: next.length };
    track("kit_step_toggled", { ...fields, step, checked: done });
    if (next.length === count && !completed.current) {
      completed.current = true;
      track("kit_checklist_completed", { ...fields, self_reported: true });
    }
  }

  return (
    <Checks.Provider value={{ ja, checked, ready: storage !== "loading", toggle }}>
      <div className={styles.progress}>
        <strong role="status">{ja
          ? `${count} ステップ中 ${checked.length} ステップ確認済み`
          : `${checked.length} of ${count} steps checked`}</strong>
        <progress max={count} value={checked.length} aria-label={ja ? "確認済みの手順" : "Steps checked"} />
        {ja ? <p>
          先に<a href="#kit-safety">安全とプライバシー</a>をお読みください。
          {storage === "memory"
            ? "進み具合を保存できません。ページを離れるとチェックが消えます。"
            : "進み具合はこのブラウザーにだけ保存されます。"}
        </p> : <p>
          Read <a href="#kit-safety">safety and privacy</a> first.{" "}
          {storage === "memory"
            ? "Storage is unavailable. Your checks last until you leave this page."
            : "Your checklist is saved only in this browser."}
        </p>}
      </div>
      {children}
    </Checks.Provider>
  );
}

export function KitStepToggle({ step }: { step: number }) {
  const progress = useContext(Checks);
  if (!progress) return null;
  const checked = progress.checked.includes(step);
  return (
    <label className={styles.stepCheck}>
      <input type="checkbox" aria-label={progress.ja ? `手順 ${step} を確認済みにする` : `Mark step ${step} checked`} checked={checked}
        disabled={!progress.ready} onChange={event => progress.toggle(step, event.currentTarget.checked)} />
      {progress.ja ? (checked ? "確認済み" : "確認済みにする") : (checked ? "Checked" : "Mark checked")}
    </label>
  );
}
