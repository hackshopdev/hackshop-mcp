"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { track } from "@/lib/analytics";
import styles from "./bench.module.css";

const Viewer = dynamic(() => import("./BenchViewer"), { ssr: false, loading: () => <p className={styles.notice}>Loading the model…</p> });

export function BenchMedia({ folder, title, device, slug }: { folder: string; title: string; device: string; slug: string }) {
  const [model, setModel] = useState(false);
  const base = `/bench/${folder}`;
  function selectModel() {
    setModel(true);
    track("bench_model_opened", { device_id: device, cta_surface: slug });
  }
  return (
    <div id="assembly" className={styles.media}>
      <div className={styles.mediaPanel}>
        {model ? <Viewer file={`${base}/model.glb`} folder={folder} label={title} /> : (
          <video controls playsInline preload="none" poster={`${base}/poster.webp`} aria-label={`${title} concept animation`}
            onPlay={() => track("bench_demo_played", { device_id: device, cta_surface: slug })}>
            <source src={`${base}/demo.mp4`} type="video/mp4" />
            <a href={`${base}/demo.mp4`}>Download the video</a>
          </video>
        )}
      </div>
      <div className={styles.switcher} aria-label="Project media">
        <button type="button" aria-pressed={!model} onClick={() => setModel(false)}>Demo video</button>
        <button type="button" aria-pressed={model} onClick={selectModel}>Inspect in 3D</button>
        <a href={`${base}/model.glb`} download>Download model</a>
      </div>
    </div>
  );
}

export function BenchPartLink({ href, device, slug, label }: { href: string; device: string; slug: string; label: string }) {
  return <a href={href} target="_blank" rel="noreferrer" onClick={() => track("part_link_clicked", { device_id: device, cta_surface: slug, kind: label === "Check seller" ? "board" : "part" })}>{label} ↗</a>;
}
