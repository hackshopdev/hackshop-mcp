"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { MAX_PHOTOS } from "@/lib/device-builds/validation";
import styles from "../device-feedback/devices.module.css";

const AllPreviewsReady = createContext(false);
type Source = string | null;

export function previewState(sources: Source[], loads: ReadonlyMap<string, boolean>) {
  if (!sources.length || sources.length > MAX_PHOTOS ||
    sources.some(src => !src || loads.get(src) === false)) return "unavailable";
  return sources.every(src => src && loads.get(src) === true) ? "ready" : "loading";
}

function Preview({ src, number, onResult }: {
  src: string; number: number; onResult: (src: string, success: boolean) => void;
}) {
  // The image may have completed between server rendering and hydration.
  const inspect = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete) onResult(src, img.naturalWidth > 0 && img.naturalHeight > 0);
  }, [src, onResult]);
  return <a href={src} target="_blank" rel="noreferrer">
    <img ref={inspect} src={src} alt={"Photo " + number} loading="lazy" referrerPolicy="no-referrer"
      onLoad={event => inspect(event.currentTarget)} onError={() => onResult(src, false)}
      style={{ height: 220, maxWidth: "100%", objectFit: "contain", borderRadius: 10 }} />
    Photo {number}</a>;
}

/** A failed or expired preview must leave decline and takedown usable.
 * The server checks the actual objects again before any publication. */
export function ReviewPreviews({ sources, pending, children }: {
  sources: Source[]; pending: boolean; children: ReactNode;
}) {
  const [loads, setLoads] = useState(() => new Map<string, boolean>());
  const onResult = useCallback((src: string, success: boolean) => {
    setLoads(prior => prior.get(src) === success ? prior : new Map(prior).set(src, success));
  }, []);
  const state = previewState(sources, loads);
  return <AllPreviewsReady.Provider value={state === "ready"}>
    <div className={styles.actions} data-photo-previews={state}>
      {sources.map((src, i) => src
        ? <Preview key={i} src={src} number={i + 1} onResult={onResult} />
        : <span key={i}>Photo {i + 1} is missing</span>)}
    </div>
    {pending && state !== "ready" && <p role="status">{state === "loading"
      ? "Waiting for all photo previews to load."
      : "A photo preview is unavailable. Reload the queue to retry. Publication is disabled."}</p>}
    {children}
  </AllPreviewsReady.Provider>;
}

export function PublishBuild({ blocked }: { blocked: boolean }) {
  const ready = useContext(AllPreviewsReady);
  return <button name="action" value="publish-build" disabled={blocked || !ready}>Publish</button>;
}
