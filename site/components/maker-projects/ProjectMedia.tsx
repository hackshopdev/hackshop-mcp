"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { track } from "@/lib/analytics";
import type { MakerLocale } from "@/lib/maker-projects/types";
import styles from "./maker-projects.module.css";

const Viewer = dynamic(() => import("@/components/bench/BenchViewer"), {
  ssr: false,
  loading: () => <progress aria-label="Loading 3D / 3Dを読み込み中" />,
});

export function ProjectMedia({ deviceId, slug, locale, title }: {
  deviceId: string; slug: string; locale: MakerLocale; title: string;
}) {
  const [mode, setMode] = useState<"video" | "model">("video");
  const ja = locale === "ja";
  const base = "/renders/" + deviceId;
  const demo = base + "/demo-" + locale;
  const fields = { device_id: deviceId, cta_surface: slug, locale };
  return <div className={styles.media} id="assembly">
    <div className={styles.bar} role="group" aria-label={ja ? "表示方法" : "Project media"}>
      <button type="button" aria-pressed={mode === "video"} onClick={() => setMode("video")}>
        {ja ? "デモ動画" : "Watch demo"}
      </button>
      <button type="button" aria-pressed={mode === "model"} onClick={() => {
        setMode("model");
        track("bench_model_opened", fields);
      }}>{ja ? "3Dで見る" : "Inspect in 3D"}</button>
      <a href={base + "/model.glb"} download onClick={() => track("project_model_downloaded", fields)}>{ja ? "GLBを保存" : "Download GLB"} ↓</a>
    </div>
    <div className={styles.stage}>
      {mode === "model" ? <Viewer file={base + "/model.glb"} folder={deviceId} deviceId={deviceId} label={title} ja={ja} /> :
        <video controls playsInline preload="none" poster={base + "/hero.webp"}
          aria-label={ja ? title + "の操作デモ" : title + " walkthrough"}
          onPlay={() => track("bench_demo_played", fields)}>
          <source src={demo + ".mp4"} type="video/mp4" />
          <track kind="captions" src={demo + ".vtt"} srcLang={locale} label={ja ? "日本語" : "English"} />
          <a href={demo + ".mp4"}>{ja ? "動画ファイルを開く" : "Open video file"}</a>
        </video>}
    </div>
  </div>;
}
