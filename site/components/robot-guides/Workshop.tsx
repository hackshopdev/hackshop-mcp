"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./guides.module.css";

export function Workshop({
  viewer,
  label,
  children,
}: {
  viewer: string;
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  useEffect(() => {
    function revealStep() {
      const step = document.getElementById(location.hash.slice(1));
      if (step instanceof HTMLDetailsElement) step.open = true;
    }
    revealStep();
    window.addEventListener("hashchange", revealStep);
    return () => window.removeEventListener("hashchange", revealStep);
  }, []);
  useEffect(() => {
    if (!url) return;
    const dialog = ref.current!;
    dialog.showModal();
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.documentElement.style.overflow = previous;
    };
  }, [url]);
  return (
    <div
      onClick={(e) => {
        if (
          e.button !== 0 ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          !(e.target instanceof Element)
        )
          return;
        const target = e.target.closest("a")?.getAttribute("href");
        if (target === viewer || target?.startsWith(viewer + "#")) {
          e.preventDefault();
          setUrl(target);
        }
      }}
    >
      {children}
      <dialog className={styles.workshop} ref={ref} aria-label={label} onClose={() => setUrl("")}>
        <button type="button" onClick={() => ref.current?.close()}>
          ← {label}
        </button>
        {url && <iframe src={url} title="Hackshop 3D workshop" allow="fullscreen" />}
      </dialog>
    </div>
  );
}

type Item = {
  id: string;
  label: string;
  description: string;
  amount?: string;
  link?: string;
  optional: boolean;
};
export function Checklist({
  name,
  groups,
  ja,
}: {
  name: string;
  groups: { title: string; rows: Item[] }[];
  ja: boolean;
}) {
  const key = "hackshop-guide-01-" + name;
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => {
    function load() {
      try {
        const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
        if (Array.isArray(saved)) setItems(saved);
      } catch {
        /* The checklist also works for this visit without storage. */
      }
    }
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, [key]);
  const required = groups.flatMap((g) => g.rows).filter((i) => !i.optional);
  const count = required.filter((i) => items.includes(i.id)).length;
  return (
    <>
      <div className={styles.progress}>
        <progress value={count} max={required.length} aria-label={ja ? "準備状況" : "Essentials checked"} />
        <span aria-live="polite">
          {count} / {required.length} {ja ? "必須品を確認" : "essentials checked"}
        </span>
      </div>
      <div className={styles.checks}>
        {groups.map((group) => (
          <div key={group.title}>
            <h3>{group.title}</h3>
            {group.rows.map((item) => (
              <div className={styles.row} id={"item-" + item.id} key={item.id}>
                <input
                  type="checkbox"
                  id={"check-" + item.id}
                  checked={items.includes(item.id)}
                  onChange={(e) => {
                    const next = e.currentTarget.checked
                      ? [...items, item.id]
                      : items.filter((k) => k !== item.id);
                    setItems(next);
                    try {
                      localStorage.setItem(key, JSON.stringify(next));
                    } catch {
                      /* Session only. */
                    }
                  }}
                />
                <div>
                  <label htmlFor={"check-" + item.id}>
                    {item.label} {item.amount && <small> · {item.amount}</small>}
                    {item.optional && !item.amount && <small> · {ja ? "任意" : "Optional"}</small>}
                  </label>
                  <p>{item.description}</p>
                  {item.link && (
                    <a href={item.link} target="_blank" rel="noopener noreferrer">
                      {ja ? "製品・資料を見る" : "See " + item.label} ↗
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
