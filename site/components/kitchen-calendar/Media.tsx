"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { files, film, metadataCopy } from "@/lib/kitchen-calendar";
import styles from "./calendar.module.css";

const Viewer = dynamic(() => import("@/components/bench/BenchViewer"), {
  ssr: false, loading: () => <progress aria-label="Loading 3D / 3Dを読み込み中" />,
});

export function Film({ ja }: { ja: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const play = (time: number) => {
    const player = video.current;
    if (!player) return;
    setActive(true);
    player.currentTime = time;
    player.play().catch(() => player.focus());
  };
  return <div>
    <div className={styles.player}>
      <video ref={video} controls playsInline preload="none" width="1920" height="1080"
        onPlay={() => setActive(true)} onEnded={() => setActive(false)}
        aria-label={metadataCopy[ja ? "ja" : "en"].video} poster={film.poster_href}>
        <source src={film.href} type="video/mp4" />
        <track kind="captions" src={files + "/en.vtt"} srcLang="en" label="English" />
        <track kind="subtitles" src={files + "/ja.vtt"} srcLang="ja" label="日本語" default={ja} />
        <a href={film.href}>{ja ? "動画を開く" : "Open film"}</a>
      </video>
      {!active && <button type="button" className={styles.play} onClick={() => play(0)}>
        <span><svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 1L19 10 4 19Z" fill="currentColor"/></svg>
          {ja ? "動画を見る" : "Play film"} <b>0:45</b></span>
      </button>}
    </div>
    <div className={styles.chapters}>
      {[0, 10.25, 17.58, 22.21, 31.88].map((start, i) =>
        <button type="button" key={start} onClick={() => play(start)}>
          <span>0:{String(Math.round(start)).padStart(2, "0")}</span>
          {(ja ? ["依頼","手順","接続","図面","変更"] : ["Prompt","Plan","Sync","Print","Test"])[i]}
        </button>)}
    </div>
  </div>;
}

export function Assembly({ ja }: { ja: boolean }) {
  const [opened, open] = useState(false);
  return <div className={styles.viewer}>
    {opened ? <Viewer file={files + "/assembly.glb"} folder="kitchen-calendar" deviceId="apple-ipad-mini-4" label={ja ? "iPad mini 4とスタンド" : "iPad mini 4 and stand"} ja={ja} />
      : <button type="button" onClick={() => open(true)}>
        <img loading="lazy" alt="" width="1200" height="675" src={files + "/assembly.webp"} />
        <span>{ja ? "3Dで回転する" : "Rotate in 3D"} ↻</span>
      </button>}
  </div>;
}
