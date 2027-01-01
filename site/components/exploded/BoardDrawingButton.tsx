"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import type { BoardModel } from "@/lib/models/types";
import type { DrawingPose } from "@/lib/models/drawing";
import type { BoardDrawingDialog } from "./BoardDrawingDialog";
import styles from "./drawing.module.css";

type Dialog = typeof BoardDrawingDialog;

export function BoardDrawingButton({
  model,
  ja,
  className,
  snapshot,
}: {
  model: BoardModel;
  ja: boolean;
  className?: string;
  snapshot?: () => DrawingPose | undefined;
}) {
  const [open, setOpen] = useState<{ Dialog: Dialog; pose?: DrawingPose }>();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const locale = ja ? "ja" : "en";
  const show = useCallback(async (viaLink: boolean, pose?: DrawingPose) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setFailed(false);
    const metadata = { device_id: model.deviceId, locale, entry: viaLink ? "link" : "button" };
    try {
      const { BoardDrawingDialog } = await import("./BoardDrawingDialog");
      if (!trigger.current) return;
      setOpen({ Dialog: BoardDrawingDialog, pose });
      track("board_drawing_opened", metadata);
    } catch {
      busy.current = false;
      setFailed(true);
      track("board_drawing_open_failed", { ...metadata, reason: "load" });
    } finally {
      setLoading(false);
    }
  }, [model.deviceId, locale]);

  useEffect(() => {
    const isDetail = window.location.pathname.replace(/\/$/, "") === `${ja ? "/ja" : ""}/models/${model.deviceId}`;
    if (!isDetail) return;
    const onHash = () => {
      if (window.location.hash === "#drawing") void show(true);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [model.deviceId, ja, show]);

  const close = () => {
    if (window.location.hash === "#drawing") {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    busy.current = false;
    setOpen(undefined);
    trigger.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <button
        type="button"
        ref={trigger}
        className={className ?? styles.button}
        data-testid="board-drawing-open"
        aria-haspopup="dialog"
        disabled={loading}
        onClick={() => void show(false, snapshot?.())}
      >
        {ja
          ? (loading ? "線画を準備中" : failed ? "線画を再読み込み" : "線画（SVG・PNG）")
          : loading ? "Opening drawing…" : failed ? "Retry line drawing" : "Line drawing (SVG, PNG)"}
      </button>
      {open && <open.Dialog model={model} ja={ja} initial={open.pose} onClose={close} />}
    </>
  );
}
