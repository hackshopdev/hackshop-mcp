"use client";

import { useJapaneseViewer } from "./viewer-locale";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BoardModel, ModelStep } from "@/lib/models/types";
import posterStyles from "@/components/renders/renders.module.css";
import styles from "./exploded.module.css";
import { ModelFallback } from "./ModelFallback";

/** Studio render still shown in place of the 3D viewer until it mounts. */
export interface ViewerPoster {
  src: string;
  width: number;
  height: number;
  alt: string;
}

function ViewerSkeleton() {
  const ja = useJapaneseViewer();
  return (
    <div className={styles.skeleton} aria-busy="true">
      {ja ? "3Dモデルを読み込み中" : "Loading 3D model"}
    </div>
  );
}

const loadViewer = () => import("./ExplodedViewer").then((mod) => mod.ExplodedViewer);

const ExplodedViewer = dynamic(loadViewer, {
  ssr: false,
  loading: () => <ViewerSkeleton />,
});

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

function isCoarsePointer(): boolean {
  try {
    return typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

/**
 * Client-only exploded board viewer, loaded on demand. Pass the board model
 * from site/lib/models (getBoardModel) and, optionally, the build steps from
 * modelStepsForDevice (site/lib/models/plan-steps, server side).
 *
 * With a `poster` (a studio render), the render stands in for the viewer until
 * it mounts and doubles as the no-WebGL image. On touch screens the viewer then
 * waits for a tap, so three.js and the gesture-capturing canvas only load on
 * request.
 */
export function ExplodedViewerLazy({
  model,
  steps,
  variant = "standard",
  poster,
}: {
  model: BoardModel;
  steps?: ModelStep[];
  variant?: "standard" | "recipe";
  poster?: ViewerPoster;
}) {
  const ja = useJapaneseViewer();
  const [support, setSupport] = useState<"checking" | "yes" | "no">("checking");
  const [reason, setReason] = useState<string | undefined>();
  const [needsTap, setNeedsTap] = useState(false);
  const [loading, setLoading] = useState(false);
  const holder = useRef<HTMLDivElement | null>(null);
  const hasPoster = Boolean(poster);

  const activate = useCallback(() => {
    if (!hasWebGL()) {
      setSupport("no");
      return;
    }
    if (!hasPoster) {
      setSupport("yes");
      return;
    }
    // Keep the poster up while the viewer chunk downloads, then swap.
    setNeedsTap(false);
    setLoading(true);
    loadViewer().then(
      () => setSupport("yes"),
      () => setSupport("yes"),
    );
  }, [hasPoster]);

  // Load three.js only when the viewer scrolls near the screen (or, with a
  // poster on a touch screen, when the reader taps it).
  useEffect(() => {
    if (hasPoster && isCoarsePointer()) {
      setNeedsTap(true);
      return;
    }
    const node = holder.current;
    if (!node || typeof IntersectionObserver === "undefined" || /^#drawing(?:=[a-z0-9-]+)?$/.test(window.location.hash)) {
      activate();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          activate();
        }
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [activate, hasPoster]);

  if (support === "no") {
    return (
      <ModelFallback
        ja={ja}
        model={model}
        allowDrawing={variant === "standard"}
        reason={reason}
        image={poster ? { src: poster.src, width: poster.width, height: poster.height, alt: poster.alt } : undefined}
      />
    );
  }
  if (support === "checking") {
    if (poster) {
      return (
        <div
          lang={ja ? "ja" : undefined}
          ref={holder}
          className={`${posterStyles.poster} ${variant === "recipe" ? posterStyles.posterRecipe : ""}`}
          data-testid="viewer-poster"
          aria-busy={loading}
        >
          <img
            className={posterStyles.posterImg}
            src={poster.src}
            alt={poster.alt}
            width={poster.width}
            height={poster.height}
            loading="lazy"
            decoding="async"
          />
          {needsTap ? (
            <button
              type="button"
              className={posterStyles.tapButton}
              onClick={activate}
              aria-label={ja ? `${model.name} の3Dモデルを開く` : `Tap to explore the ${model.name} in 3D`}
            >
              <span>{ja ? "タップして3Dモデルを開く" : "Tap to explore in 3D"}</span>
            </button>
          ) : loading ? (
            <span className={posterStyles.posterStatus}>{ja ? "3Dモデルを読み込み中" : "Loading 3D model"}</span>
          ) : null}
        </div>
      );
    }
    return (
      <div lang={ja ? "ja" : undefined} ref={holder}>
        <ViewerSkeleton />
      </div>
    );
  }
  return (
    <ExplodedViewer
      model={model}
      steps={steps}
      variant={variant}
      onUnavailable={(message) => {
        setReason(message);
        setSupport("no");
      }}
    />
  );
}
