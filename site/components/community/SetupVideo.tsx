"use client";

import { useState } from "react";
import type { Locale } from "@/lib/ui/nav";
import { normalizeVideoUrl } from "@/lib/community/contracts";
import styles from "./setup.module.css";

const COPY = {
  en: { play: "Play here", note: "Loads the player from YouTube" },
  ja: { play: "ここで再生", note: "YouTube のプレーヤーを読み込みます" },
};

/** Loads nothing from YouTube until the reader asks for it. */
export function SetupVideo({ url, title, locale }: { url: string; title: string; locale: Locale }) {
  const [loaded, setLoaded] = useState(false);
  const video = normalizeVideoUrl(url);
  if (!video) return null;
  const t = COPY[locale];
  return loaded ? (
    <iframe
      className={styles.player}
      src={video.embedHref}
      title={title}
      allow="encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-presentation"
    />
  ) : (
    <p className={styles.play}>
      <button type="button" onClick={() => setLoaded(true)} aria-label={`${t.play}: ${title}`}>▶ {t.play}</button>
      <span>{t.note}</span>
    </p>
  );
}
