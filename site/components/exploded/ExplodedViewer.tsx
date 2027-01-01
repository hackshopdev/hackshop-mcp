"use client";

import { assemblyLabel } from "./assembly-copy";
import { useJapaneseViewer } from "./viewer-locale";
import { modelPartName } from "./part-names";
import { BoardDrawingButton } from "./BoardDrawingButton";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  applyExplode,
  attachStlGeometry,
  boundsAt,
  buildBoard,
  disposeObject,
  setPartState,
  type BuiltBoard,
  type PartState,
} from "@/lib/models/build";
import { STUDIO_PRESETS, createStudio, type Studio } from "@/lib/models/studio";
import type { BoardModel, ModelPart, ModelStep } from "@/lib/models/types";
import { publicModelMetrics } from "@/lib/ui/directory-metrics";
import { allowViewerScroll, bindViewerKeys, viewerTap } from "../viewer-input";
import styles from "./exploded.module.css";
import { fitView, layoutLabels, partCorners, screenSpan, type StageLabelItem } from "./stage-layout";
import { JA_KIND_LABELS, JA_MODEL_NOTE, KIND_LABELS, MODEL_NOTE, formatOuter } from "./labels";

export interface ExplodedViewerProps {
  /** The board to show (from site/lib/models). */
  model: BoardModel;
  /** Assembly steps mapped to parts (site/lib/models/plan-steps on the server). */
  steps?: ModelStep[];
  /** Called when WebGL can't start, so the wrapper can show the static fallback. */
  onUnavailable?: (reason: string) => void;
  /** Recipe pages use a larger product-teardown stage and a horizontal parts bench. */
  variant?: "standard" | "recipe";
}

interface SceneContext {
  metrics: ReturnType<typeof publicModelMetrics>;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  board: BuiltBoard;
  studio: Studio;
  home: { position: THREE.Vector3; target: THREE.Vector3 };
  centers: Map<string, THREE.Vector3>;
  requestRender: () => void;
  /** Moves the camera to frame the board at an explode amount (0-1). */
  frameFor: (amount: number, direction?: THREE.Vector3) => void;
}

const OUTSIDE_KINDS = new Set<ModelPart["kind"]>([
  "shell-front",
  "shell-back",
  "glass",
  "button",
  "port",
  "cable",
  "stand",
]);

const RECIPE_LABEL_IDS = new Set([
  "glass",
  "amoled",
  "pcb",
  "battery",
  "case",
  "usb-c-data-cable",
  "printed-stand",
]);

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/** Touch-first devices: cheaper pixel ratio and glass, swipe-friendly hints. */
function hasCoarsePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true;
}

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const ZOOM_KEY = IS_MAC ? "⌘" : "Ctrl";

export function ExplodedViewer({ model, steps = [], onUnavailable, variant = "standard" }: ExplodedViewerProps) {
  const ja = useJapaneseViewer();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const ctxRef = useRef<SceneContext | null>(null);
  const explodeRef = useRef(0);
  const animRef = useRef(0);
  const labelEls = useRef(new Map<string, HTMLDivElement>());
  const [tap] = useState(viewerTap);
  const autoFrame = useRef(true);
  const touches = useRef(new Set<number>());
  const hoverFrame = useRef(0);

  const [ready, setReady] = useState(false);
  // The first drawing opens separated. An explicit collapse is a real 0% pose.
  const [spacing, setExplode] = useState<number>();
  const explode = spacing ?? 0;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ id: string; x: number; y: number; fromList?: boolean } | null>(null);
  const [activeStepId, setActiveStepId] = useState<string | null>(null);
  const [labelsOn, setLabelsOn] = useState(false);
  const [tab, setTab] = useState<"parts" | "steps">("parts");
  const [exporting, setExporting] = useState(false);
  const [exportFailed, setExportFailed] = useState(false);
  const [cad, setCad] = useState<"pending" | "ready" | "failed">("pending");
  const retryCad = useRef<(() => void) | null>(null);
  const [touring, setTouring] = useState(false);
  // The viewer is client-only (dynamic, ssr: false), so this is safe at init.
  const [coarse] = useState(hasCoarsePointer);
  const [wheelHint, setWheelHint] = useState(false);
  const wheelHintTimer = useRef(0);

  const partsById = useMemo(() => new Map(model.parts.map((part) => [part.id, part])), [model]);
  const selected = selectedId ? partsById.get(selectedId) ?? null : null;
  const activeStep = steps.find((step) => step.id === activeStepId) ?? null;
  const kinds = ja ? JA_KIND_LABELS : KIND_LABELS;
  const dims = formatOuter(model, ja);

  const labelIds = useMemo(() => {
    const ids = new Set<string>();
    if (labelsOn) {
      for (const part of model.parts) {
        if (variant !== "recipe" || RECIPE_LABEL_IDS.has(part.id)) ids.add(part.id);
      }
    }
    if (activeStep) for (const id of activeStep.partIds) ids.add(id);
    if (selectedId) ids.add(selectedId);
    return [...ids];
  }, [activeStep, labelsOn, model.parts, selectedId, variant]);
  const labelIdsRef = useRef<string[]>([]);
  labelIdsRef.current = labelIds;

  // --- three.js scene -------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch (error) {
      onUnavailable?.(error instanceof Error ? error.message : "WebGL is not available");
      return;
    }
    let disposed = false;

    // Cap the pixel ratio harder on touch devices: phones report 3x and the
    // fill cost of PBR + shadows at 3x is what makes them run hot.
    const coarsePointer = hasCoarsePointer();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarsePointer ? 1.5 : 2));

    const scene = new THREE.Scene();

    const board = buildBoard(model, {
      // Alpha-blended glass: transmission can't see the CSS backdrop behind a
      // transparent canvas (it would refract plain white), and costs a pass.
      glass: "transparent",
      createCanvas: (width, height) => {
        const c = document.createElement("canvas");
        c.width = width;
        c.height = height;
        return c;
      },
    });
    for (const built of board.parts.values()) {
      if (built.part.stl) built.mesh.visible = false;
    }
    scene.add(board.group);
    applyExplode(board, explodeRef.current / 100);

    // Frame the fully exploded model so nothing leaves the view when exploding.
    const collapsed = new THREE.Box3();
    const all = new THREE.Box3();
    const center = new THREE.Vector3();
    let collapsedCorners: THREE.Vector3[] = [];
    let allCorners: THREE.Vector3[] = [];
    let radius = 10;
    let floorY = 0;
    const measure = () => {
      collapsed.copy(boundsAt(board, 0));
      all.copy(collapsed).union(boundsAt(board, 1));
      all.getCenter(center);
      applyExplode(board, 1);
      allCorners = partCorners(board);
      // The subject stands on its printed stand when it has one; a loose cable
      // may hang lower than that.
      const stand = [...board.parts.values()].find((built) => built.part.kind === "stand" && built.part.stl);
      applyExplode(board, 0);
      collapsedCorners = partCorners(board);
      allCorners.push(...collapsedCorners);
      floorY = stand ? new THREE.Box3().setFromObject(stand.mesh, true).min.y : collapsed.min.y;
      applyExplode(board, explodeRef.current / 100);
      radius = Math.max(all.getSize(new THREE.Vector3()).length() / 2, 10);
    };
    measure();

    // Softbox studio: PMREM environment, key/rim/fill lights, Neutral tone
    // mapping and a soft contact shadow under the assembled board (exploded
    // parts may pass below it).
    const studio = createStudio(renderer, scene, {
      ...STUDIO_PRESETS[variant],
      center,
      radius,
      floorY,
      subject: board.group,
    });

    const camera = new THREE.PerspectiveCamera(30, 1, Math.max(0.5, radius / 50), radius * 40);
    const direction =
      model.orientation === "flat"
        ? new THREE.Vector3(0.42, 0.95, 0.9).normalize()
        : variant === "recipe"
          ? new THREE.Vector3(0.62, 0.3, 1.48).normalize()
          : new THREE.Vector3(0.8, 0.36, 1).normalize();
    const controls = new OrbitControls(camera, canvas);
    const metrics = publicModelMetrics(canvas, model.deviceId, ja ? "ja" : "en");
    const stopKeys = bindViewerKeys(canvas, camera, controls, (event, zoom) => {
      if (zoom) autoFrame.current = false;
      metrics?.interact(event);
    });
    controls.enableDamping = true;
    controls.dampingFactor = 0.09;
    controls.minDistance = radius * 0.6;
    controls.maxDistance = radius * 6;
    controls.target.copy(center);

    const centers = new Map<string, THREE.Vector3>();
    const computeCenters = () => {
      for (const [id, built] of board.parts) {
        built.mesh.geometry.computeBoundingBox();
        const box = built.mesh.geometry.boundingBox;
        centers.set(id, box ? box.getCenter(new THREE.Vector3()) : new THREE.Vector3());
      }
    };
    computeCenters();

    // Frame the assembled board tightly and ease out to the exploded parts
    // as it comes apart, keeping whatever angle the viewer has orbited to.
    const fill = { x: 0.84, y: 0.8 };
    const frameFor = (amount: number, dirOverride?: THREE.Vector3) => {
      const dir = (dirOverride ?? camera.position.clone().sub(controls.target)).normalize();
      const t = Math.min(1, Math.max(0, amount));
      const near = fitView(collapsedCorners, dir, camera, fill);
      const far = fitView(allCorners, dir, camera, fill);
      const target = near.target.lerp(far.target, t);
      const distance = THREE.MathUtils.lerp(near.distance, Math.max(near.distance, far.distance), t);
      controls.target.copy(target);
      camera.position.copy(target).addScaledVector(dir, Math.max(distance, radius * 0.3));
      controls.update();
    };

    const tmp = new THREE.Vector3();
    const updateLabels = () => {
      const ids = labelIdsRef.current;
      if (ids.length === 0) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const items: StageLabelItem[] = [];
      for (const id of ids) {
        const el = labelEls.current.get(id);
        const built = board.parts.get(id);
        const local = centers.get(id);
        if (!el || !built || !local) continue;
        tmp.copy(local);
        built.mesh.localToWorld(tmp);
        tmp.project(camera);
        const visible = built.mesh.visible && tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1;
        el.style.opacity = visible ? "1" : "0";
        if (visible) items.push({ el, x: ((tmp.x + 1) / 2) * width, y: ((1 - tmp.y) / 2) * height });
      }
      layoutLabels(items, { width, height, top: 48, bottom: 44 }, screenSpan(partCorners(board), camera, width));
    };

    let frame = 0;
    let contextLost = false;
    const renderNow = () => {
      frame = 0;
      if (disposed || contextLost) return;
      const moving = controls.update();
      studio.beforeRender();
      renderer.render(scene, camera);
      if (board.parts.size && renderer.info.render.triangles > 0) metrics?.drawn();
      updateLabels();
      if (moving) requestRender();
    };
    const requestRender = () => {
      if (!frame && !disposed && !contextLost) frame = requestAnimationFrame(renderNow);
    };
    controls.addEventListener("change", requestRender);

    // GPU resets (driver updates, too many contexts, backgrounded tabs on
    // mobile): stop drawing, let the browser restore the context, then
    // regenerate what only lived on the GPU. three.js re-uploads geometry and
    // textures itself.
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const onContextRestored = () => {
      contextLost = false;
      studio.rebuild();
      requestRender();
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    const stopScroll = allowViewerScroll(stage, canvas, () => {
      setWheelHint(true);
      window.clearTimeout(wheelHintTimer.current);
      wheelHintTimer.current = window.setTimeout(() => setWheelHint(false), 1400);
    });

    let sized = false;
    const resize = () => {
      const width = Math.max(1, stage.clientWidth);
      const height = Math.max(1, stage.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (sized && autoFrame.current) frameFor(explodeRef.current / 100);
      sized = true;
      requestRender();
    };
    resize();
    camera.position.copy(center).add(direction);
    frameFor(explodeRef.current / 100, direction);
    const home = { position: direction.clone(), target: controls.target.clone() };

    const stopAutoFrame = () => {
      autoFrame.current = false;
    };
    canvas.addEventListener("wheel", stopAutoFrame, { passive: true });

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(stage);

    ctxRef.current = { renderer, scene, camera, controls, board, studio, home, centers, requestRender, frameFor, metrics };
    setReady(true);
    requestRender();

    // A model can be inspected while its CAD files arrive, but exporting a
    // hidden part would silently leave it out. Retry only the missing files.
    const missing = new Set(model.parts.filter(part => part.stl));
    const loadCad = async () => {
      setCad("pending");
      try {
        const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
        if (disposed) return;
        const loader = new STLLoader();
        await Promise.allSettled([...missing].map(async part => {
          if (!part.stlMatrix) return;
          const geometry = await loader.loadAsync(part.stl!);
          try {
            if (disposed || !geometry.getAttribute("position")?.count) return;
            attachStlGeometry(board, part.id, geometry);
            board.parts.get(part.id)!.mesh.visible = true;
            missing.delete(part);
            computeCenters();
            // Settle the floor and framing on the real shape.
            measure();
            studio.frame({ center, radius, floorY });
            if (autoFrame.current) frameFor(explodeRef.current / 100);
            requestRender();
          } finally {
            geometry.dispose();
          }
        }));
      } catch {
        // A loader chunk failure leaves the same files available to retry.
      }
      if (!disposed) setCad(missing.size ? "failed" : "ready");
    };
    if (missing.size) {
      retryCad.current = loadCad;
      void loadCad();
    } else setCad("ready");

    return () => {
      disposed = true;
      retryCad.current = null;
      metrics?.dispose();
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.clearTimeout(wheelHintTimer.current);
      canvas.removeEventListener("wheel", stopAutoFrame);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);
      stopScroll();
      stopKeys();
      controls.removeEventListener("change", requestRender);
      controls.dispose();
      studio.dispose();
      disposeObject(scene);
      renderer.dispose();
      ctxRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, variant, ja]);

  // --- explode --------------------------------------------------------------
  useEffect(() => {
    explodeRef.current = explode;
    const ctx = ctxRef.current;
    if (!ctx) return;
    applyExplode(ctx.board, explode / 100);
    if (autoFrame.current) ctx.frameFor(explode / 100);
    ctx.requestRender();
  }, [explode, ready]);

  useEffect(() => () => cancelAnimationFrame(animRef.current), []);

  const animateTo = useCallback((target: number) => {
    cancelAnimationFrame(animRef.current);
    if (prefersReducedMotion()) {
      setExplode(target);
      return;
    }
    const from = explodeRef.current;
    const start = performance.now();
    const duration = 750;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setExplode(from + (target - from) * easeInOutCubic(t));
      if (t < 1) animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
  }, []);

  const playTour = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx || touring) return;
    cancelAnimationFrame(animRef.current);
    autoFrame.current = true;
    if (prefersReducedMotion()) {
      setExplode(explodeRef.current >= 50 ? 0 : 100);
      return;
    }
    setTouring(true);
    const started = performance.now();
    const duration = 9000;
    const tick = (now: number) => {
      const t = Math.min(1, (now - started) / duration);
      let amount = 0;
      if (t >= 0.2 && t < 0.58) amount = easeInOutCubic((t - 0.2) / 0.38);
      else if (t >= 0.58 && t < 0.76) amount = 1;
      else if (t >= 0.76) amount = 1 - easeInOutCubic((t - 0.76) / 0.24);
      const angle = THREE.MathUtils.lerp(-0.22, 0.68, easeInOutCubic(t));
      const direction = new THREE.Vector3(Math.sin(angle) * 0.95, 0.3, Math.cos(angle) * 1.45).normalize();
      explodeRef.current = amount * 100;
      setExplode(amount * 100);
      applyExplode(ctx.board, amount);
      ctx.frameFor(amount, direction);
      ctx.requestRender();
      if (t < 1) animRef.current = requestAnimationFrame(tick);
      else {
        setTouring(false);
        setExplode(0);
      }
    };
    animRef.current = requestAnimationFrame(tick);
  }, [touring]);

  // --- highlight ------------------------------------------------------------
  const applyHighlights = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const related = activeStep ? new Set(activeStep.partIds) : null;
    for (const [id, built] of ctx.board.parts) {
      let state: PartState = "normal";
      if (related) state = related.has(id) ? "related" : "dimmed";
      if (hover?.id === id && state !== "dimmed") state = "hover";
      if (selectedId === id) state = "selected";
      setPartState(built, state);
    }
    ctx.requestRender();
  }, [activeStep, hover?.id, selectedId]);

  useEffect(() => {
    applyHighlights();
  }, [applyHighlights, ready]);

  useEffect(() => {
    ctxRef.current?.requestRender();
  }, [labelIds]);

  // --- picking --------------------------------------------------------------
  const pick = useCallback((clientX: number, clientY: number): string | null => {
    const ctx = ctxRef.current;
    const canvas = canvasRef.current;
    if (!ctx || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, ctx.camera);
    const hits = raycaster.intersectObject(ctx.board.group, true);
    for (const hit of hits) {
      let object: THREE.Object3D | null = hit.object;
      while (object && !object.userData.partId) object = object.parent;
      const id = object?.userData.partId as string | undefined;
      if (!id || !object?.visible) continue;
      const built = ctx.board.parts.get(id);
      if (built?.state === "dimmed") continue;
      return id;
    }
    return null;
  }, []);

  const selectPart = useCallback(
    (id: string | null, fromList = false) => {
      setSelectedId((current) => (current === id ? null : id));
      if (!id || !fromList) return;
      const part = partsById.get(id);
      if (part && !OUTSIDE_KINDS.has(part.kind) && explodeRef.current < 30) animateTo(65);
    },
    [animateTo, partsById],
  );

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    tap.down(event);
    if (event.pointerType === "touch") touches.current.add(event.pointerId);
    // Pinch-zoom and panning take over the framing from the auto camera.
    if (touches.current.size > 1 || event.button === 2 || event.ctrlKey || event.metaKey || event.shiftKey) {
      autoFrame.current = false;
    }
  };

  const onPointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    touches.current.delete(event.pointerId);
    if (!tap.up(event)) return;
    const id = pick(event.clientX, event.clientY);
    if (id) {
      ctxRef.current?.metrics?.interact(event.nativeEvent);
      setTab("parts");
      selectPart(id);
    } else {
      setSelectedId(null);
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    tap.move(event);
    if (event.pointerType !== "mouse" || event.buttons !== 0) return;
    const { clientX, clientY } = event;
    const canvas = canvasRef.current;
    cancelAnimationFrame(hoverFrame.current);
    hoverFrame.current = requestAnimationFrame(() => {
      const id = pick(clientX, clientY);
      if (!id || !canvas) {
        setHover(null);
        return;
      }
      const rect = canvas.getBoundingClientRect();
      setHover({ id, x: clientX - rect.left, y: clientY - rect.top });
    });
  };

  useEffect(() => () => cancelAnimationFrame(hoverFrame.current), []);

  // --- toolbar actions ------------------------------------------------------
  const resetView = () => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    autoFrame.current = true;
    ctx.frameFor(explodeRef.current / 100, ctx.home.position.clone());
    ctx.requestRender();
  };

  const downloadGlb = async () => {
    const ctx = ctxRef.current;
    if (!ctx || exporting || cad !== "ready") return;
    setExportFailed(false);
    setExporting(true);
    try {
      const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
      if (ctxRef.current !== ctx) return;
      for (const built of ctx.board.parts.values()) setPartState(built, "normal");
      const result = await new GLTFExporter().parseAsync(ctx.board.group, { binary: true, onlyVisible: true });
      if (ctxRef.current !== ctx) return;
      const blob = new Blob([result as ArrayBuffer], { type: "model/gltf-binary" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${model.deviceId}.glb`;
      document.body.appendChild(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    } catch {
      if (ctxRef.current === ctx) setExportFailed(true);
    } finally {
      applyHighlights();
      setExporting(false);
    }
  };

  const chooseStep = (step: ModelStep) => {
    const next = activeStepId === step.id ? null : step.id;
    setActiveStepId(next);
    setSelectedId(null);
    if (next && explodeRef.current < 40) animateTo(70);
  };

  const exploded = explode >= 50;
  const hoverPart = hover ? partsById.get(hover.id) : null;
  const assemblyCount = new Set(model.parts.map((part) => part.explode.join(","))).size;

  return (
    <div
      className={`${styles.viewer} ${variant === "recipe" ? styles.viewerRecipe : ""}`}
      lang={ja ? "ja" : undefined}
      data-testid="exploded-viewer"
      onClickCapture={event => {
        const target = event.target;
        if (target instanceof Element && target.closest("button") && !target.closest("dialog")) {
          ctxRef.current?.metrics?.interact(event.nativeEvent);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setSelectedId(null);
          setActiveStepId(null);
        }
      }}
    >
      <div className={styles.main}>
        <div className={styles.stage} ref={stageRef}>
          <canvas
            ref={canvasRef}
            className={styles.canvas}
            tabIndex={0}
            data-testid="model-canvas"
            aria-label={ja ? `${model.name} の3Dモデル。ドラッグか矢印キーで回転、ピンチか＋／−キーで拡大縮小。一覧から部品を選ぶと説明が表示されます。` : `Interactive 3D model of the ${model.name}. Drag or use the arrow keys to orbit. Pinch or use plus and minus to zoom. Choose a part from the list to learn what it does.`}
            role="img"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
            onPointerCancel={(event) => { tap.cancel(); touches.current.delete(event.pointerId); }}
          />
          <div className={styles.hint} aria-hidden="true">
            {ja ? (coarse ? "左右にスワイプで回転・ピンチで拡大縮小・タップで部品を選択" : `ドラッグで回転・${ZOOM_KEY}＋スクロールで拡大縮小・クリックで部品を選択`) : coarse
              ? "Swipe sideways to orbit · Pinch to zoom · Tap a part"
              : `Drag to orbit · ${ZOOM_KEY} + scroll to zoom · Click a part`}
          </div>
          {wheelHint ? (
            <div
              aria-hidden="true"
              data-testid="wheel-zoom-hint"
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: "translate(-50%, -50%)",
                padding: "8px 12px",
                borderRadius: 10,
                background: "#13231d",
                color: "#ffffff",
                fontSize: 13,
                pointerEvents: "none",
                whiteSpace: "nowrap",
              }}
            >
              {ja ? `${ZOOM_KEY}＋スクロールで拡大・縮小` : `Use ${ZOOM_KEY} + scroll to zoom`}
            </div>
          ) : null}
          {variant === "recipe" ? (
            <div className={styles.stageTitle} aria-hidden="true">
              <strong>{ja ? "Desk Orb の組立図" : "Complete desk build"}</strong>
              <span>{ja ? `構成ユニット ${assemblyCount} 個・選択できる面 ${model.parts.length} か所` : `${assemblyCount} physical assemblies · ${model.parts.length} inspectable surfaces`}</span>
            </div>
          ) : null}
          <div className={styles.dims} aria-hidden="true">
            {dims}
          </div>
          <div className={styles.labels} aria-hidden="true">
            {labelIds.map((id) => {
              const part = partsById.get(id);
              if (!part) return null;
              return (
                <div
                  key={id}
                  className={`${styles.label} ${id === selectedId ? styles.labelActive : ""}`}
                  ref={(el) => {
                    if (el) labelEls.current.set(id, el);
                    else labelEls.current.delete(id);
                  }}
                >
                  <span className={styles.labelLine} />
                  <span className={styles.labelDot} />
                  <span className={styles.labelText}>{modelPartName(part, ja)}</span>
                </div>
              );
            })}
          </div>
          {hoverPart && hover && !hover.fromList && hover.id !== selectedId ? (
            <div className={styles.tooltip} style={{ transform: `translate(${hover.x + 14}px, ${hover.y + 12}px)` }}>
              <strong>{modelPartName(hoverPart, ja)}</strong>
              <span>{kinds[hoverPart.kind]}</span>
            </div>
          ) : null}
          {!ready ? <div className={styles.loading}>{ja ? "3Dモデルを読み込み中" : "Loading 3D model"}</div> : null}
        </div>

        <div className={styles.toolbar}>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnAccent}`}
            aria-pressed={exploded}
            onClick={() => animateTo(exploded ? 0 : 100)}
            data-testid="explode-toggle"
          >
            {ja ? (exploded ? "元に戻す" : "分解表示") : exploded ? "Collapse" : "Explode"}
          </button>
          <label className={styles.slider}>
            <span>{ja ? "分解の度合い" : "Explode"}</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(explode)}
              aria-valuetext={ja ? `分解度 ${Math.round(explode)}%` : `${Math.round(explode)}% exploded`}
              data-testid="explode-slider"
              onChange={(event) => {
                ctxRef.current?.metrics?.interact(event.nativeEvent);
                cancelAnimationFrame(animRef.current);
                setExplode(Number(event.target.value));
              }}
            />
            <output aria-live="off">{Math.round(explode)}%</output>
          </label>
          <div className={styles.toolGroup}>
            {variant === "recipe" ? (
              <button type="button" className={styles.btn} onClick={playTour} disabled={!ready || touring}>
                {ja ? (touring ? "再生中" : "9秒の分解アニメーションを再生") : touring ? "Playing tour" : "Play 9s teardown"}
              </button>
            ) : null}
            <button type="button" className={styles.btn} onClick={resetView}>
              {ja ? "視点をリセット" : "Reset view"}
            </button>
            <button
              type="button"
              className={styles.btn}
              aria-pressed={labelsOn}
              onClick={() => setLabelsOn((value) => !value)}
            >
              {ja ? (labelsOn ? "ラベルを隠す" : variant === "recipe" ? "主要部品のラベルを表示" : "ラベルを表示") : labelsOn ? "Hide labels" : variant === "recipe" ? "Show key labels" : "Show labels"}
            </button>
            {variant === "standard" && (
              <BoardDrawingButton
                model={model}
                ja={ja}
                className={styles.btn}
                snapshot={() => {
                  const ctx = ctxRef.current;
                  if (!ctx) return;
                  ctx.camera.updateMatrixWorld();
                  ctx.board.group.updateWorldMatrix(true, false);
                  const camera = new THREE.Matrix4().multiplyMatrices(
                    ctx.camera.matrixWorldInverse,
                    ctx.board.group.matrixWorld,
                  ).toArray();
                  return {
                    camera, turn: 0, spacing: Math.round(spacing ?? 100),
                    selectedId: selected?.external || selected?.stl ? null : selectedId,
                  };
                }}
              />
            )}
            <button type="button" className={styles.btn} onClick={downloadGlb} disabled={!ready || exporting || cad !== "ready"}>
              {ja ? (exporting ? ".glb を準備中" : "3Dモデルをダウンロード (.glb)") : exporting ? "Preparing .glb" : "Download 3D model (.glb)"}
            </button>
            {cad === "failed" && (
              <button type="button" className={styles.btn} onClick={() => retryCad.current?.()}>
                {ja ? "部品を再読み込み" : "Retry loading parts"}
              </button>
            )}
          </div>
        </div>
        {ready && (cad !== "ready" || exportFailed) && (
          <p className={styles.note} role="status">
            {cad === "pending"
              ? (ja ? "3Dモデルの書き出しに必要な部品を読み込んでいます。" : "Loading the remaining parts for the GLB download.")
              : cad === "failed"
                ? (ja ? "一部の部品を読み込めませんでした。すべての部品が揃うと書き出せます。" : "Some parts failed to load. Retry to download the complete model.")
                : (ja ? "GLBを作成できませんでした。もう一度お試しください。" : "Couldn’t prepare the GLB. Try downloading again.")}
          </p>
        )}
        <p className={styles.note}>
          {variant === "recipe"
            ? (ja ? "外観の組立モデルです。Orb 本体は公表寸法、スタンドは生成した CAD に基づきます。配線は模式図です。" : "Exterior assembly model. Orb envelope uses published dimensions; stand is generated CAD; cable routing is schematic.")
            : (ja ? JA_MODEL_NOTE : MODEL_NOTE)}
        </p>
      </div>

      <aside className={styles.side} aria-label={ja ? `${model.name} の部品` : `${model.name} parts`}>
        <div className={styles.lessonCard} aria-live="polite" data-testid="part-lesson">
          {selected ? (
            <>
              <p className={styles.kicker}>{kinds[selected.kind]}</p>
              <h3 className={styles.lessonTitle}>{modelPartName(selected, ja)}</h3>
              <p className={styles.lessonText} lang={ja && !selected.lessonJa ? "en" : undefined}>
                {ja && selected.lessonJa ? selected.lessonJa : selected.lesson}
              </p>
              <div className={styles.tags}>
                {selected.optional ? <span className={styles.tag}>{ja ? "任意" : "Optional"}</span> : null}
                {selected.approx ? <span className={styles.tag}>{ja ? "位置は概略です" : "Position is approximate"}</span> : null}
              </div>
            </>
          ) : activeStep ? (
            <>
              <p className={styles.kicker}>
                {ja ? `手順 ${activeStep.order}　` : `Step ${activeStep.order}: `}{assemblyLabel(activeStep.label, ja)}
              </p>
              <p className={styles.lessonText} lang={ja ? "en" : undefined}>{activeStep.instruction}</p>
              <p className={styles.muted}>{ja ? "強調表示中の部品：" : "Highlighted: "}{activeStep.partIds.map((id) => partsById.get(id)).filter((part): part is ModelPart => Boolean(part)).map((part) => modelPartName(part, ja)).join(ja ? "、" : ", ")}</p>
            </>
          ) : (
            <>
              <p className={styles.kicker}>{ja ? (variant === "recipe" ? "組み立て方" : "部品の構成") : variant === "recipe" ? "How it goes together" : "What's inside"}</p>
              <p className={styles.lessonText}>
                {variant === "recipe"
                  ? (ja ? "部品をタップするか、組立手順を選んでください。「分解表示」で Orb 本体、スタンド、データケーブルの配置を確認できます。" : "Tap a surface or choose a build step. Explode separates the purchased Orb, printable stand and data cable.")
                  : (ja ? "モデルまたは一覧から部品を選ぶと、その役割が表示されます。「分解表示」で各層を離して見ることができます。" : "Tap a part on the model or in the list to see what it does. Press Explode to pull the layers apart.")}
              </p>
            </>
          )}
        </div>

        <div className={styles.tabs} role="tablist" aria-label={ja ? "表示パネル" : "Viewer panels"}>
          <button
            type="button"
            role="tab"
            id="tab-parts"
            aria-selected={tab === "parts"}
            aria-controls="panel-parts"
            className={styles.tab}
            onClick={() => setTab("parts")}
          >
            {ja ? "部品 (" : "Parts ("}{model.parts.length})
          </button>
          <button
            type="button"
            role="tab"
            id="tab-steps"
            aria-selected={tab === "steps"}
            aria-controls="panel-steps"
            className={styles.tab}
            onClick={() => setTab("steps")}
          >
            {ja ? "組立手順 (" : "Build steps ("}{steps.length})
          </button>
        </div>

        {tab === "parts" ? (
          <ul className={styles.partList} id="panel-parts" role="tabpanel" aria-labelledby="tab-parts">
            {model.parts.map((part) => (
              <li key={part.id}>
                <button
                  type="button"
                  className={styles.partButton}
                  aria-pressed={selectedId === part.id}
                  data-part-id={part.id}
                  onClick={() => selectPart(part.id, true)}
                  onMouseEnter={() => setHover({ id: part.id, x: 0, y: 0, fromList: true })}
                  onMouseLeave={() => setHover(null)}
                >
                  <span className={styles.swatch} style={{ background: part.color }} aria-hidden="true" />
                  <span className={styles.partName}>{modelPartName(part, ja)}</span>
                  <span className={styles.partKind}>{kinds[part.kind]}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div id="panel-steps" role="tabpanel" aria-labelledby="tab-steps" className={styles.stepsPanel}>
            <p className={styles.stepsNote}>
              <span className={styles.soon}>{ja ? "解説は準備中" : "Lessons coming soon"}</span>{ja ? " 手順を選ぶと、その工程に関係する部品が強調表示されます。" : " Pick a step to see the parts it touches.\n              Animated step-by-step lessons are next."}
            </p>
            {steps.length === 0 ? (
              <p className={styles.muted}>{ja ? "この機種の組立手順はまだ掲載されていません。" : "No assembly steps for this board yet."}</p>
            ) : (
              <ol className={styles.stepList}>
                {steps.map((step) => (
                  <li key={step.id}>
                    <button
                      type="button"
                      className={styles.stepButton}
                      aria-pressed={activeStepId === step.id}
                      onClick={() => chooseStep(step)}
                    >
                      <span className={styles.stepNum}>{step.order}</span>
                      <span>
                        <strong>
                          {assemblyLabel(step.label, ja)}
                          {step.optional ? <em>{ja ? "（任意）" : " (optional)"}</em> : null}
                        </strong>
                        <span className={styles.stepText} lang={ja ? "en" : undefined}>{step.instruction}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
        {ja && model.deviceId === "waveshare-esp32-s3-touch-amoled-1-75c" && (
          <p><a href="/ja/builds/muse-desk-orb#interactive-build">スタンドと組み合わせた Muse Desk Orb を見る</a></p>
        )}
      </aside>
    </div>
  );
}
