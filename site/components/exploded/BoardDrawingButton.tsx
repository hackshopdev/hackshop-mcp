"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import type { BoardModel } from "@/lib/models/types";
import { DEFAULT_DRAWING, drawingParts, type DrawingPose } from "@/lib/models/drawing";
import type { BoardDrawingDialog } from "./BoardDrawingDialog";
import styles from "./drawing.module.css";

type Dialog = typeof BoardDrawingDialog;
const drawingHash = /^#drawing(?:=([a-z0-9-]+))?$/;

function fragment(selectedId?: string | null) {
  return selectedId ? "#drawing=" + selectedId : "#drawing";
}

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
  const [open, setOpen] = useState<{ Dialog: Dialog; pose?: DrawingPose; revision: number }>();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const locale = ja ? "ja" : "en";
  const detailPath = (ja ? "/ja" : "") + "/models/" + model.deviceId;
  const show = useCallback(async (viaLink: boolean, pose?: DrawingPose) => {
    const revision = ++request.current;
    setLoading(true);
    setFailed(false);
    const metadata = { device_id: model.deviceId, locale, entry: viaLink ? "link" : "button" };
    try {
      const { BoardDrawingDialog } = await import("./BoardDrawingDialog");
      if (!trigger.current || request.current !== revision) return;
      const { location, history } = window;
      // Push once for a user-opened sheet. Subsequent part changes replace
      // that entry, so a single Back always closes it. Embedded viewers and
      // unrelated anchors keep their host page's navigation.
      if (!viaLink && location.pathname.replace(/\/$/, "") === detailPath && !location.hash) {
        history.pushState({ ...history.state, hackshopDrawing: model.deviceId }, "",
          location.pathname + location.search + fragment(pose?.selectedId));
      }
      setOpen({ Dialog: BoardDrawingDialog, pose, revision });
      track("board_drawing_opened", metadata);
    } catch {
      if (request.current !== revision) return;
      setFailed(true);
      track("board_drawing_open_failed", { ...metadata, reason: "load" });
    } finally {
      if (request.current === revision) setLoading(false);
    }
  }, [model.deviceId, locale, detailPath]);

  useEffect(() => {
    if (window.location.pathname.replace(/\/$/, "") !== detailPath) return;
    const onHash = () => {
      const hash = window.location.hash;
      if (hash === "#drawing") return void show(true);
      const id = drawingHash.exec(hash)?.[1];
      if (id && drawingParts(model).some(part => part.id === id)) {
        return void show(true, { ...DEFAULT_DRAWING, selectedId: id });
      }
      // A Back or new anchor can arrive before the dialog's chunk finishes.
      request.current++;
      setOpen(undefined);
      setLoading(false);
      setFailed(false);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      request.current++;
    };
  }, [model, detailPath, show]);

  function ownsHash() {
    return window.location.pathname.replace(/\/$/, "") === detailPath && drawingHash.test(window.location.hash);
  }

  function highlight(selectedId: string | null) {
    if (!ownsHash() || (selectedId && !drawingParts(model).some(p => p.id === selectedId))) return;
    const { location, history } = window;
    history.replaceState(history.state, "", location.pathname + location.search + fragment(selectedId));
  }

  const close = () => {
    if (ownsHash()) {
      const { location, history } = window;
      if (history.state?.hackshopDrawing === model.deviceId) history.back();
      else history.replaceState(history.state, "", location.pathname + location.search);
    }
    request.current++;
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
      {open && <open.Dialog key={open.revision} model={model} ja={ja} initial={open.pose} onHighlight={highlight} onClose={close} />}
    </>
  );
}
