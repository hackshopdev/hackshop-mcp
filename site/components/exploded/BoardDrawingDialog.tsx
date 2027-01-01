"use client";

import { useEffect, useId, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { DEFAULT_DRAWING, drawingParts, type DrawingPose } from "@/lib/models/drawing";
import type { BoardModel } from "@/lib/models/types";
import { modelPartName } from "./part-names";
import { SharePublic } from "../SharePublic";
import { LanguageSwitchLink } from "../lang/LanguageSwitchLink";
import { BoardDrawingSheet } from "./BoardDrawingSheet";
import styles from "./drawing.module.css";

type Format = "svg" | "png";

function vector(sheet: SVGSVGElement) {
  const clone = sheet.cloneNode(true) as SVGSVGElement;
  // XMLSerializer inserts its own namespace declaration.
  clone.removeAttribute("xmlns");
  return new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" });
}

async function raster(svg: Blob) {
  const url = URL.createObjectURL(svg);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 2160;
    canvas.height = 1536;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Empty export")), "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function BoardDrawingDialog({
  model, ja, initial = DEFAULT_DRAWING, onClose, onHighlight,
}: {
  model: BoardModel;
  ja: boolean;
  initial?: DrawingPose;
  onClose: () => void;
  onHighlight?: (id: string | null) => void;
}) {
  const parts = drawingParts(model);
  const [pose, setPose] = useState<DrawingPose>(initial);
  const selected = parts.find(part => part.id === pose.selectedId);
  const drawing = "/models/" + model.deviceId + "#drawing" + (selected ? "=" + selected.id : "");
  const path = (ja ? "/ja" : "") + drawing;
  const [busy, setBusy] = useState<Format>();
  const [status, setStatus] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const sheet = useRef<SVGSVGElement>(null);
  const title = useId();
  const locale = ja ? "ja" : "en";

  useEffect(() => {
    const node = dialog.current!;
    const previousOverflow = document.documentElement.style.overflow;
    node.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      node.close();
      document.documentElement.style.overflow = previousOverflow;
    };
  }, []);

  function update(change: Partial<DrawingPose>) {
    if (change.selectedId !== undefined) onHighlight?.(change.selectedId);
    setStatus("");
    setPose((current) => ({ ...current, ...change }));
  }

  async function download(format: Format) {
    if (!sheet.current || busy) return;
    setBusy(format);
    setStatus("");
    const metadata = { device_id: model.deviceId, locale, format, has_selection: Boolean(pose.selectedId) };
    let reason = "svg";
    try {
      const svg = vector(sheet.current);
      reason = "png";
      const blob = format === "png" ? await raster(svg) : svg;
      if (!dialog.current?.open) return;
      reason = "download";
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `hackshop-${model.deviceId}-${locale}.${format}`;
      dialog.current.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      }
      // Browser download acceptance and disk writes are not observable.
      track("board_drawing_export_prepared", metadata);
      setStatus(ja ? `${format.toUpperCase()} を準備しました。` : `${format.toUpperCase()} ready. Check your downloads.`);
    } catch {
      track("board_drawing_export_failed", { ...metadata, reason });
      setStatus(ja
        ? "書き出せませんでした。再試行するか、別の形式をお試しください。"
        : "Couldn’t export. Retry or use the other format.");
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <dialog
      ref={dialog}
      lang={locale}
      className={styles.dialog}
      aria-labelledby={title}
      data-testid="board-drawing-dialog"
      onKeyDown={(event) => event.stopPropagation()}
      onClose={(event) => { if (!event.currentTarget.open) onClose(); }}
    >
      <div className={styles.top}>
        <h2 id={title}>{ja ? `${model.name} の線画` : `${model.name} line drawing`}</h2>
        <LanguageSwitchLink className={styles.language} to={ja ? "en" : "ja"} href={(ja ? "" : "/ja") + drawing}>
          {ja ? "EN" : "日本語"}
        </LanguageSwitchLink>
        <div className={styles.sharing}><SharePublic path={path} label={ja ? "共有" : "Share"} /></div>
        <button className={styles.button} type="button" onClick={() => dialog.current?.close()}>
          {ja ? "閉じる" : "Close"}
        </button>
      </div>

      <div
        className={styles.sheet}
        onClick={(event) => {
          const id = (event.target as Element).closest("[data-part]")?.getAttribute("data-part");
          if (id) update({ selectedId: id === pose.selectedId ? null : id });
        }}
      >
        <BoardDrawingSheet model={model} pose={pose} ja={ja} sheetRef={sheet} />
      </div>

      <div className={styles.controls}>
        <label>
          <span>{ja ? "強調する部品" : "Highlight a part"}</span>
          <select
            data-testid="board-drawing-part"
            value={pose.selectedId ?? ""}
            onChange={(event) => update({ selectedId: event.target.value || null })}
          >
            <option value="">{ja ? `すべての部品（${parts.length} 点）` : `All ${parts.length} parts`}</option>
            {parts.map((part, i) => (
              <option key={part.id} value={part.id}>
                {String(i + 1).padStart(2, "0")}  {modelPartName(part, ja)}{part.approx ? " *" : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>{ja ? "回転" : "Rotate"} <output>{pose.turn}°</output></span>
          <input type="range" min="-180" max="180" step="1" value={pose.turn}
            aria-label={ja ? "回転" : "Rotate"} aria-valuetext={`${pose.turn}°`}
            data-testid="board-drawing-turn" onChange={(event) => update({ turn: Number(event.target.value) })} />
        </label>
        <label>
          <span>{ja ? "分解度" : "Spacing"} <output>{pose.spacing}%</output></span>
          <input type="range" min="0" max="140" step="1" value={pose.spacing}
            aria-label={ja ? "分解度" : "Spacing"} aria-valuetext={`${pose.spacing}%`}
            data-testid="board-drawing-spacing" onChange={(event) => update({ spacing: Number(event.target.value) })} />
        </label>
        <button className={styles.button} type="button" onClick={() => {
          setPose(initial);
          onHighlight?.(initial.selectedId);
          setStatus("");
        }}>
          {ja ? "リセット" : "Reset"}
        </button>
      </div>
      <div className={styles.bottom}>
        <p>
          {selected ? <span aria-live="polite"><strong>{modelPartName(selected, ja)}</strong>{" "}
            {ja && selected.lessonJa ? selected.lessonJa : selected.lesson}
            {" "}{ja ? "＊は推定値。製作・分解には使えません。" : "* Estimated. Illustration only."}</span> :
            ja ? "部品をタップすると解説を表示します。保存した図には番号付きの部品一覧が入ります。＊は推定値。製作・分解には使えません。"
            : "Tap a part to see its role. Both files include a numbered key. * Estimated size or position. For illustration only."}
        </p>
        <div className={styles.downloads}>
          {(["svg", "png"] as const).map((format) => (
            <button
              key={format}
              className={styles.button}
              type="button"
              disabled={Boolean(busy)}
              onClick={() => void download(format)}
              data-testid={`board-drawing-${format}`}
            >
              {busy === format ? (ja ? "準備中…" : "Preparing…") :
                ja ? `${format.toUpperCase()} を保存` : `Save ${format.toUpperCase()}`}
            </button>
          ))}
        </div>
      </div>
      <div role="status" className={styles.status}>{status}</div>
    </dialog>
  );
}
