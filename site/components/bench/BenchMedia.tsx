"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { track } from "@/lib/analytics";
import styles from "./bench.module.css";

const Viewer = dynamic(() => import("./BenchViewer"), { ssr: false, loading: () => <p className={styles.notice}>Loading the model…</p> });

export function BenchMedia({ folder, title, device, slug, locale = "en" }: { folder: string; title: string; device: string; slug: string; locale?: "en" | "ja" }) {
  const ja = locale === "ja";
  const [model, setModel] = useState(false);
  const base = `/bench/${folder}`;
  function selectModel() {
    setModel(true);
    track("bench_model_opened", { device_id: device, cta_surface: slug });
  }
  return (
    <div id="assembly" className={styles.media}>
      <div className={styles.mediaPanel}>
        {model ? <Viewer file={`${base}/model.glb`} folder={folder} deviceId={device} label={title} ja={ja} /> : (
          <video controls loop muted playsInline preload="none" poster={`${base}/poster.webp`} aria-label={ja ? `${title} の設計アニメーション` : `${title} concept animation`}
            onPlay={() => track("bench_demo_played", { device_id: device, cta_surface: slug })}>
            <source src={`${base}/demo.mp4`} type="video/mp4" />
            <a href={`${base}/demo.mp4`}>{ja ? "動画をダウンロード" : "Download the video"}</a>
          </video>
        )}
      </div>
      <div className={styles.switcher} aria-label={ja ? "作例の動画とモデル" : "Project media"}>
        <button type="button" aria-pressed={!model} onClick={() => setModel(false)}>{ja ? "デモ動画" : "Demo video"}</button>
        <button type="button" aria-pressed={model} onClick={selectModel}>{ja ? "3Dで見る" : "Inspect in 3D"}</button>
        <a href={`${base}/model.glb`} download>{ja ? "3Dモデルをダウンロード" : "Download model"}</a>
      </div>
    </div>
  );
}

export function BenchPartLink({ href, device, slug, label, kind }: { href: string; device: string; slug: string; label: string; kind?: "board" | "part" }) {
  const offer = kind ?? (label === "Check seller" ? "board" : "part");
  return <a href={href} data-shop-device={device} data-shop-kind={offer} target="_blank" rel="noreferrer"
    onClick={() => track("part_link_clicked", { device_id: device, cta_surface: slug, kind: offer })}>{label} ↗</a>;
}

export function BenchDownload({ href, label, device, project, locale, className }: {
  href: string; label: string; device: string; project: string; locale: "en" | "ja"; className: string;
}) {
  return <a href={href} download className={className}
    onClick={() => track("project_download_clicked", { project, locale, device_id: device, cta_surface: "bench_guide" })}>
    {label} ↓
  </a>;
}
