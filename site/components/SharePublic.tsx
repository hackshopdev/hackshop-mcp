"use client";

import { useEffect, useState } from "react";
import { publicShareTarget, sharePublicPage, type ShareOutcome } from "@/lib/public-share";
import styles from "./share-public.module.css";

export function SharePublic({ path, label, className }: { path: string; label?: string; className?: string }) {
  const [state, setState] = useState<{ path: string; result: ShareOutcome | "pending" }>();
  useEffect(() => {
    if (state?.result !== "copied") return;
    const timeout = window.setTimeout(() => {
      setState(current => current === state ? undefined : current);
    }, 4000);
    return () => window.clearTimeout(timeout);
  }, [state]);
  const target = publicShareTarget(path);
  if (!target) return null;
  const ja = target.locale === "ja";
  const result = state?.path === path ? state.result : undefined;
  const copied = ja ? "リンクをコピーしました" : "Link copied";
  const action = label ?? (ja ? "共有" : "Share");
  return (
    <span className={styles.group}>
      <button
        className={className ?? styles.button}
        data-public-share={target.surface}
        data-copied={result === "copied" || undefined}
        type="button"
        disabled={result === "pending"}
        onClick={async () => {
          setState({ path, result: "pending" });
          setState({ path, result: await sharePublicPage(path, navigator) });
        }}
      >
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2" />
        </svg>
        <span role="status">{result === "copied" ? copied : action}</span>
      </button>
      {result === "manual" && (
        <input className="ph-no-capture" aria-label={ja ? "共有用リンク" : "Share link"} readOnly
          autoFocus value={target.url} onFocus={event => event.currentTarget.select()} />
      )}
    </span>
  );
}
