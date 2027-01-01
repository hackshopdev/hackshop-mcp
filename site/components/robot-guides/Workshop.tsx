"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { watchViewerFrame, type GuideLocale } from "@/lib/guide-analytics";
import styles from "./guides.module.css";
import { useGuideTracking } from "./useGuideTracking";

export function Workshop({
  viewer,
  label,
  guide,
  locale,
  children,
}: {
  viewer: string;
  label: string;
  guide: string;
  locale: GuideLocale;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const frames = useRef<ReturnType<typeof watchViewerFrame> | null>(null);
  const tracker = useGuideTracking(page, guide, locale);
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
    // The viewer is a same-origin static page, so its first use and its download
    // links can be observed from here without changing the viewer files.
    const watcher = watchViewerFrame({
      onInteract: () => tracker.current?.viewerInteracted(),
      onDownload: (href) => tracker.current?.fileDownloaded(href, "guide_viewer"),
    });
    frames.current = watcher;
    watcher.attach(dialog.querySelector("iframe")?.contentWindow);
    return () => {
      watcher.dispose();
      frames.current = null;
      dialog.close();
      document.documentElement.style.overflow = previous;
    };
  }, [url, tracker]);
  return (
    <div
      ref={page}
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
          tracker.current?.viewerOpened(target);
          setUrl(target);
        }
      }}
    >
      {children}
      <dialog className={styles.workshop} ref={ref} aria-label={label} onClose={() => setUrl("")}>
        <button type="button" onClick={() => ref.current?.close()}>
          ← {label}
        </button>
        {url && (
          <iframe
            src={url}
            title={locale === "ja" ? "Hackshop 3D製作ガイド" : "Hackshop 3D workshop"}
            allow="fullscreen"
            onLoad={(e) => frames.current?.attach(e.currentTarget.contentWindow)}
          />
        )}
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
  offer?: { "data-shop-part"?: string; "data-shop-device"?: string; "data-shop-kind": string };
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
                    const checked = required.filter((i) => next.includes(i.id)).length;
                    const progress = { guide: name.toLowerCase(), locale: ja ? "ja" : "en",
                      required_count: required.length, checked_count: checked, self_reported: true };
                    track("guide_supply_toggled", { ...progress, checked: e.currentTarget.checked, optional: item.optional });
                    if (checked === required.length && count < required.length) track("guide_supplies_ready", progress);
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
                    <a href={item.link} {...item.offer} target="_blank" rel="noopener noreferrer">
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

export function StudioView({
  viewer,
  poster,
  detail,
  alt,
  ja,
}: {
  viewer: string;
  poster: string;
  detail: string;
  alt: string;
  ja: boolean;
}) {
  const [close, setClose] = useState(false);
  const labels = ja ? ["全体", "拡大"] : ["Full build", "Close-up"];
  return (
    <div className={styles.studio}>
      <a className={styles.visual} href={viewer}>
        <img
          src={close ? detail : poster}
          width={close ? 1664 : 2048}
          height={close ? 936 : 1152}
          fetchPriority="high"
          alt={close ? labels[1] + " · " + alt : alt}
        />
        <span>{ja ? "モデルを見る" : "Explore model"} ↗</span>
      </a>
      <div role="group" aria-label={ja ? "レンダー表示" : "Render views"}>
        {labels.map((label, i) => (
          <button
            type="button"
            key={label}
            aria-pressed={close === Boolean(i)}
            onClick={() => setClose(Boolean(i))}
          >
            {label}
          </button>
        ))}
        <a href={close ? detail : poster}>{ja ? "原寸画像" : "Full resolution"} ↗</a>
      </div>
    </div>
  );
}
