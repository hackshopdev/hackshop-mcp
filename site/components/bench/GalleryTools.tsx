"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Box3, Object3D, PerspectiveCamera, WebGLRenderer } from "three";
import { track } from "@/lib/analytics";
import { galleryDetailNames, galleryGeometry } from "@/lib/gallery-geometry";
import { galleryLineArt } from "@/lib/gallery-line-art";
import styles from "./GalleryTools.module.css";

export type GallerySession = {
  model: Object3D;
  bounds: Box3;
  renderer: WebGLRenderer;
  camera: PerspectiveCamera;
  frame: (extent: Box3, mode: "space" | "focus" | "reset") => void;
  preview: (draw: (() => void) | null) => void;
  interact?: (event: Event) => void;
};

type Props = { session: GallerySession; deviceId: string; label: string; ja: boolean; privateView: boolean };
type Format = "svg" | "png";

export default function GalleryTools({ session, deviceId, label, ja, privateView }: Props) {
  const [geometry] = useState(() => galleryGeometry(session.model, session.bounds));
  const total = geometry.meshes.length;
  const [isolated, setIsolated] = useState(-1);
  const [percent, setPercent] = useState(0);
  const [lines, setLines] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [last, setLast] = useState<{ url: string; format: Format }>();
  const linePass = useRef<ReturnType<typeof galleryLineArt> | null>(null);
  const firstSpacing = useRef(true);
  const firstShape = useRef(true);
  const pending = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  const locale = ja ? "ja" : "en";
  const names = useMemo(() => galleryDetailNames(session.model, geometry.meshes, deviceId, locale),
    [session, geometry, deviceId, locale]);
  const detail = names?.[isolated];

  useLayoutEffect(() => () => {
    cancelAnimationFrame(pending.current);
    linePass.current?.dispose();
    linePass.current = null;
  }, []);
  useEffect(() => () => { if (last) URL.revokeObjectURL(last.url); }, [last]);

  const focus = useCallback((index: number) => {
    cancelAnimationFrame(pending.current);
    pending.current = 0;
    session.frame(geometry.pose(percent, index), "focus");
    setIsolated(index);
    if (!privateView && index >= 0 && firstShape.current) {
      firstShape.current = false;
      track("gallery_shape_inspected", { device_id: deviceId, locale });
    }
  }, [session, geometry, percent, deviceId, locale, privateView]);

  useEffect(() => {
    // Tap a shape, but never interpret an orbit or multi-touch pinch as a tap.
    const canvas = session.renderer.domElement;
    let start: PointerEvent | undefined;
    function down(e: PointerEvent) { start = e.isPrimary && e.button === 0 ? e : undefined; }
    function cancel() { start = undefined; }
    function move(e: PointerEvent) {
      if (start && Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 5) cancel();
    }
    function up(e: PointerEvent) {
      const began = start;
      cancel();
      if (!began || e.pointerId !== began.pointerId || e.timeStamp - began.timeStamp > 500) return;
      const rect = canvas.getBoundingClientRect();
      const x = 2 * (e.clientX - rect.left) / rect.width - 1;
      const y = 1 - 2 * (e.clientY - rect.top) / rect.height;
      const hit = isolated >= 0 ? -1 : geometry.pick(session.camera, x, y);
      if (hit !== isolated) {
        session.interact?.(e);
        focus(hit);
      }
    }
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", cancel);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
    };
  }, [session, geometry, isolated, focus]);

  function space(value: number) {
    setPercent(value);
    if (!privateView && firstSpacing.current && value > 0) {
      firstSpacing.current = false;
      track("gallery_geometry_separated", { device_id: deviceId, locale });
    }
    cancelAnimationFrame(pending.current);
    pending.current = requestAnimationFrame(() => {
      pending.current = 0;
      session.frame(geometry.pose(value, -1), "space");
    });
  }

  function drawing() {
    return linePass.current ??= galleryLineArt(session.renderer, session.camera, geometry.meshes);
  }
  function toggleLines(active: boolean) {
    setFailed(false);
    try {
      session.preview(active ? drawing().draw : null);
      setLines(active);
      if (!privateView && active) track("gallery_line_art_opened", { device_id: deviceId, locale });
    } catch {
      session.preview(null);
      setLines(false);
      setFailed(true);
      if (!privateView) track("gallery_drawing_failed", { device_id: deviceId, locale, format: "preview" });
    }
  }
  function reset() {
    cancelAnimationFrame(pending.current);
    pending.current = 0;
    setFailed(false);
    setIsolated(-1);
    setPercent(0);
    session.frame(geometry.pose(0, -1), "reset");
    if (lines) toggleLines(false);
  }
  async function save(format: Format) {
    setBusy(true);
    setFailed(false);
    setLast(undefined);
    const meta = { device_id: deviceId, locale, format, isolated: isolated >= 0, separated: percent > 0 };
    try {
      if (pending.current) {
        cancelAnimationFrame(pending.current);
        pending.current = 0;
        session.frame(geometry.pose(percent, isolated), "space");
      }
      // Snapshot now. The user may rotate, change the shape or leave while
      // the vectoriser loads or the PNG encoder is running.
      const frame = drawing().capture();
      const { galleryDrawing, lineFile } = await import("@/lib/gallery-line-download");
      if (!panel.current) return;
      const svg = galleryDrawing(frame, { deviceId, label, ja, percent, isolated, total, detail });
      const file = await lineFile(svg, format);
      if (!panel.current) return;
      const url = URL.createObjectURL(file);
      setLast({ url, format });
      const link = document.createElement("a");
      link.href = url;
      link.download = deviceId + "-hackshop." + format;
      link.click();
      if (!privateView) track("gallery_drawing_prepared", meta);
    } catch {
      if (panel.current) {
        setFailed(true);
        if (!privateView) track("gallery_drawing_failed", meta);
      }
    } finally {
      if (panel.current) setBusy(false);
    }
  }

  const hint = isolated < 0
    ? names
      ? (ja ? "細部をタップすると名前と形状が表示されます。" : "Tap a detail to see its name and shape.")
      : (ja ? "形状をタップすると単独で表示します。" : "Tap a shape to view it alone.")
    : (ja ? "もう一度タップすると全体に戻ります。" : "Tap again to show all shapes.");
  return <div ref={panel} className={styles.tools}
    onChangeCapture={e => session.interact?.(e.nativeEvent)}
    onClickCapture={e => { if (e.target instanceof Element && e.target.closest("button")) session.interact?.(e.nativeEvent); }}>
    <div className={styles.row}>
      <button type="button" aria-pressed={lines} onClick={() => toggleLines(!lines)}>
        {ja ? "線画" : "Line art"}
      </button>
      <select aria-label={names ? (ja ? "イラストの細部を選ぶ" : "Inspect illustration detail") : (ja ? "表示する形状" : "Inspect shape")} value={isolated} onChange={e => focus(Number(e.target.value))}>
        <option value={-1}>{names ? (ja ? "全体を表示" : "Whole model") : (ja ? `すべて（${total}）` : `All ${total} shapes`)}</option>
        {geometry.meshes.map((_, i) => <option key={i} value={i}>
          {names?.[i] ?? (ja ? "形状 " : "Shape ") + (i + 1)}
        </option>)}
      </select>
      <button type="button" onClick={reset}>{ja ? "リセット" : "Reset"}</button>
      <div className={styles.download}>
        <span>{ja ? "線画を保存" : "Save line art"}</span>
        {(["svg", "png"] as const).map(format =>
          <button key={format} disabled={busy} type="button"
            aria-label={ja ? `現在の向きの線画を${format.toUpperCase()}で保存` : `Save line art of this view as ${format.toUpperCase()}`}
            onClick={() => void save(format)}>{format.toUpperCase()} ↓</button>)}
      </div>
    </div>
    {isolated < 0 ? <label className={styles.range}>
      {ja ? "形状を離す" : "Separate geometry"}
      <input type="range" min="0" max="100" step="1" value={percent} aria-valuetext={percent + "%"}
        onChange={e => space(e.target.valueAsNumber)} />
      <span aria-hidden="true">{percent}%</span>
    </label> : <div className={styles.focus}>
      {detail && <strong aria-live="polite">{detail}</strong>}
      <button type="button" className={styles.back} onClick={() => focus(-1)}>
        ← {ja ? "全体を表示" : detail ? "Show whole model" : "Show all shapes"}
      </button>
    </div>}
    <p>{hint} {ja ? "イラスト上の形状で、実機の分解手順ではありません。" : "Illustration only. Do not use for disassembly."}</p>
    <div role="status">
      {busy && (ja ? "線画を準備中…" : "Preparing line art…")}
      {failed && (ja ? "線画を作成できませんでした。表示をリセットして、もう一度お試しください。" : "Couldn’t draw this view. Reset and try again.")}
      {last && <a href={last.url} target="_blank" rel="noopener">
        {ja ? "直前の線画を開く" : "Open last drawing"} ({last.format.toUpperCase()}) ↗
      </a>}
    </div>
  </div>;
}
