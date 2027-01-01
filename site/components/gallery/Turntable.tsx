"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { startRotation, type RotationPhase } from "./rotation-playback";
import styles from "./Turntable.module.css";

type Props = {
  deviceId: string;
  name: string;
  locale: "en" | "ja";
  surface: "directory_sheet" | "gallery_inspector";
  clip?: string;
  poster: string;
  model: boolean;
  privateView?: boolean;
  children: ReactNode;
};

/** Keep the inspector mounted so a selected shape or camera angle survives playback. */
export function Turntable({ children, clip, model, ...props }: Props) {
  const [watching, setWatching] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const previous = useRef(false);
  // Switching from the taller inspector can clamp the dialog's scroll position.
  // Measure the actual toolbar after the swap and leave the page behind it alone.
  useLayoutEffect(() => {
    if (watching === previous.current) return;
    previous.current = watching;
    const target = stage.current;
    const dialog = target?.closest("dialog");
    if (!dialog || !target) return;
    const viewport = dialog.getBoundingClientRect();
    const bar = dialog.querySelector("[data-directory-toolbar]");
    const top = (bar?.getBoundingClientRect().bottom ?? viewport.top) + 6;
    const bounds = target.getBoundingClientRect();
    if (bounds.top < top || bounds.bottom > viewport.bottom) dialog.scrollTop += bounds.top - top;
  }, [watching]);
  if (!clip) return <>{children}</>;
  const ja = props.locale === "ja";
  const back = model ? (ja ? "3Dに戻る" : "Back to 3D") : (ja ? "画像に戻る" : "Back to image");
  const download = ja ? "回転動画を保存（MP4）" : "Download rotation video (MP4)";
  return <div ref={stage} className={styles.group} data-rotation-stage={props.surface}>
    <div hidden={watching}>{children}</div>
    {watching && <RotationVideo {...props} clip={clip}/>}
    <div className={styles.bar}>
      <button type="button" data-play-rotation="" onClick={() => setWatching(!watching)}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          {watching ? <path d="M7 2 1 8l6 6M1 8h14" stroke="currentColor" strokeWidth="1.6" fill="none"/>
            : <path fill="currentColor" d="M3 1.8 14 8 3 14.2z"/>}
        </svg>
        {watching ? back : (ja ? "回転動画を再生" : "Play rotation")}
      </button>
      <a href={clip} download={"hackshop-" + props.deviceId + "-rotation.mp4"} aria-label={download} title={download}>MP4 ↓</a>
    </div>
  </div>;
}

function RotationVideo({ deviceId, name, locale, surface, privateView, clip, poster }:
  Omit<Props, "children" | "model"> & { clip: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<RotationPhase>("starting");
  const action = useRef<HTMLButtonElement>(null);
  const sent = useRef(new Set<string>());
  const ja = locale === "ja";
  const label = ja ? name + "の3D回転動画（無音）" : "Silent 3D rotation of " + name;
  function record(event: "rotation_played" | "rotation_ended" | "rotation_failed") {
    if (privateView || sent.current.has(event)) return;
    sent.current.add(event);
    track(event, { device_id: deviceId, locale, cta_surface: surface });
  }
  // Start in the same interaction as the tap. Retry replaces only the media
  // element, keeping the device, the selected part and the camera in place.
  useLayoutEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.focus({ preventScroll: true });
    return startRotation(video, setPhase);
  }, [attempt]);
  useLayoutEffect(() => {
    if (document.activeElement === ref.current) action.current?.focus({ preventScroll: true });
  }, [phase]);
  const blocked = phase === "blocked";
  const message = phase === "failed"
    ? (ja ? "動画を再生できません。MP4も保存できます。" : "Video unavailable. You can still save the MP4.")
    : phase === "slow"
      ? (ja ? "読み込みに時間がかかっています。" : "The video is taking a while to load.")
      : blocked ? (ja ? "タップして再生してください。" : "Tap to start the video.")
        : (ja ? "動画を読み込み中…" : "Loading rotation…");
  return <div className={styles.player}>
    <video className={styles.video} ref={ref} key={attempt} controls playsInline muted preload="none"
      src={clip} poster={poster} aria-label={label}
      onPlaying={() => record("rotation_played")} onEnded={() => record("rotation_ended")}
      onError={() => record("rotation_failed")}/>
    {phase !== "ready" && <div className={styles.feedback} data-rotation-feedback="" role="status">
      <img className={styles.video} src={poster} alt={name}/>
      <div className={styles.notice}>
        <span>{message}</span>
        {phase !== "starting" && <button type="button" ref={action} data-rotation-retry=""
          onClick={() => { setPhase("starting"); setAttempt(n => n + 1); }}>
          {blocked ? (ja ? "再生" : "Play") : (ja ? "再試行" : "Retry")}
        </button>}
      </div>
    </div>}
  </div>;
}
