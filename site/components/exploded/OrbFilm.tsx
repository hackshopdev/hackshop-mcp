"use client";

import { assemblyLabel } from "./assembly-copy";
import { useJapaneseViewer } from "./viewer-locale";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { FIDELITY_LABELS, PHYSICAL_LABELS } from "@/lib/models/assembly-experience";
import { sampleChoreography, type AssemblyPackage } from "@/lib/models/assembly-package";
import {
  applyExplode,
  applyPartExplode,
  attachStlGeometry,
  boundsAt,
  buildBoard,
  disposeObject,
} from "@/lib/models/build";
import { STUDIO_PRESETS, createStudio } from "@/lib/models/studio";
import type { BoardModel } from "@/lib/models/types";
import styles from "./orb-film.module.css";

const DURATION_SECONDS = 12.4;
export type BuildFilmVariant = "orb" | "voice-node";

declare global {
  interface Window {
    __hackshopFilmReady?: boolean;
    __hackshopFilmSetTime?: (seconds: number) => void;
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function ease(value: number): number {
  const t = clamp01(value);
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
}

function fadeIn(seconds: number, start: number, end: number): number {
  return ease((seconds - start) / (end - start));
}

function fadeOut(seconds: number, start: number, end: number): number {
  return 1 - fadeIn(seconds, start, end);
}

function windowed(seconds: number, enter: [number, number], exit: [number, number]): number {
  return fadeIn(seconds, ...enter) * fadeOut(seconds, ...exit);
}

function railLabel(component: AssemblyPackage["components"][number]): string {
  if (component.handling === "sealed") return `${component.name} · sealed`;
  const fidelity = FIDELITY_LABELS[component.fidelity];
  return `${component.name} · ${fidelity[0]!.toLowerCase()}${fidelity.slice(1)}`;
}

export function OrbFilm({
  model,
  variant = "orb",
  assembly,
}: {
  model: BoardModel;
  variant?: BuildFilmVariant;
  /** When set, explode choreography and copy come from the assembly package. */
  assembly?: AssemblyPackage;
}) {
  const ja = useJapaneseViewer();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const filmRef = useRef<HTMLElement | null>(null);
  const timelineStart = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const film = filmRef.current;
    if (!canvas || !film) return;

    const search = new URLSearchParams(window.location.search);
    const fixedTimeline = search.has("render");
    const requestedTime = Number(search.get("time") ?? "0");
    const initialSeconds = Number.isFinite(requestedTime) ? requestedTime : 0;
    window.__hackshopFilmReady = false;

    let renderer: THREE.WebGLRenderer;
    const scene = new THREE.Scene();
    try {
      // Transparent: the pale sweep is the page's CSS backdrop, as in the viewers.
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const board = buildBoard(model, {
      createCanvas: (width, height) => {
        const textureCanvas = document.createElement("canvas");
        textureCanvas.width = width;
        textureCanvas.height = height;
        return textureCanvas;
      },
    });
    scene.add(board.group);

    // The subject rests on its printed stand when it has one.
    const stage = () => {
      const all = boundsAt(board, 0).union(boundsAt(board, 1));
      const box = boundsAt(board, 0);
      const stand = variant === "orb"
        ? [...board.parts.values()].find((built) => built.part.kind === "stand" && built.part.stl)
        : undefined;
      if (stand) {
        applyExplode(board, 0);
        box.setFromObject(stand.mesh, true);
      }
      return {
        center: all.getCenter(new THREE.Vector3()),
        radius: Math.max(all.getSize(new THREE.Vector3()).length() / 2, 10),
        floorY: box.min.y,
      };
    };
    const studio = createStudio(renderer, scene, {
      ...STUDIO_PRESETS.recipe,
      ...stage(),
      subject: board.group,
    });
    studio.lights.key.shadow.mapSize.set(2048, 2048);

    const camera = new THREE.PerspectiveCamera(31, 16 / 9, 20, 3000);
    const target = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const partComponent = new Map(
      assembly?.components.flatMap((component) => component.partIds.map((id) => [id, component.id] as const)) ?? [],
    );
    const buttonMaterials = board.parts.get("pwr-button")?.materials ?? [];
    const screenMaterials = (board.parts.get("amoled")?.materials ?? [])
      .filter((material) => material.emissiveMap)
      .map((material) => ({ material, base: material.emissiveIntensity }));

    let frame = 0;
    let disposed = false;
    let currentSeconds = initialSeconds;
    let width = 1920;
    let height = 1080;

    const renderAt = (inputSeconds: number) => {
      if (disposed) return;
      currentSeconds = inputSeconds;
      const seconds = ((inputSeconds % DURATION_SECONDS) + DURATION_SECONDS) % DURATION_SECONDS;
      const voice = variant === "voice-node";
      const lerp = THREE.MathUtils.lerp;

      // `side` is where the subject sits in the frame: -1 left edge, 1 right.
      const near = voice ? 312 : 318;
      const far = voice ? 455 : 366;
      // The voice node turns the other way, so the end with the XIAO stays in view.
      const yaws = voice ? [0.75, 0.42, 0.5, 0.86, 0.52, 0.4] : [0.62, 0.3, -0.28, -0.76, -0.2, -0.34];
      let amount = 0;
      let yaw: number;
      let distance: number;
      let side: number;
      if (seconds < 3.15) {
        const t = ease(seconds / 3.15);
        yaw = lerp(yaws[0]!, yaws[1]!, t);
        distance = lerp(near * 1.14, near, t);
        side = lerp(-0.34, -0.4, t);
      } else if (seconds < 4.45) {
        const t = ease((seconds - 3.15) / 1.3);
        amount = 0.86 * t;
        yaw = lerp(yaws[1]!, yaws[2]!, t);
        distance = lerp(near, far, t);
        side = lerp(-0.4, 0.38, t);
      } else if (seconds < 8.85) {
        const t = ease((seconds - 4.45) / 4.4);
        amount = 0.86;
        yaw = lerp(yaws[2]!, yaws[3]!, t);
        distance = lerp(far, far * 1.03, t);
        side = 0.38;
      } else if (seconds < 10.15) {
        const t = ease((seconds - 8.85) / 1.3);
        amount = 0.86 * (1 - t);
        yaw = lerp(yaws[3]!, yaws[4]!, t);
        distance = lerp(far * 1.03, near, t);
        side = 0.38;
      } else {
        const t = ease((seconds - 10.15) / 2.25);
        yaw = lerp(yaws[4]!, yaws[5]!, t);
        distance = lerp(near, near * 0.94, t);
        side = 0.38;
      }
      const lift = amount / 0.86;
      const targetY = voice ? lerp(2, 58, lift) : lerp(-25, -18, lift);

      if (assembly) {
        const sample = sampleChoreography(assembly, inputSeconds);
        applyPartExplode(board, (id) => sample.amounts[partComponent.get(id) ?? ""] ?? 0);
        amount = Math.max(0, ...Object.values(sample.amounts));
        // Parts that leave downwards lift the rest, so nothing sinks into the bench.
        let sunk = 0;
        for (const { mesh, base } of board.parts.values()) sunk = Math.max(sunk, base.z - mesh.position.z);
        if (model.orientation === "flat") board.group.position.y = sunk;
        film.dataset.filmState = sample.stateId;
      } else {
        applyExplode(board, amount);
      }
      target.set(0, targetY, 0);
      direction.set(Math.sin(yaw) * 0.95, voice ? lerp(0.55, 0.12, lift) : 0.4, Math.cos(yaw) * 1.42).normalize();
      // Narrow windows stack the copy under the subject instead of beside it.
      const aspect = width / height;
      const stacked = aspect < 1.1;
      const fit = stacked ? Math.max(1, (voice ? 1.12 : 0.8) / aspect) : Math.max(1, 1.6 / aspect);
      // On /ja the site header covers the top of the film: the tall stack moves down and back.
      const headroom = ja && voice && !stacked ? lift : 0;
      camera.aspect = aspect;
      camera.position.copy(target).addScaledVector(direction, distance * fit * (1 + 0.2 * headroom));
      camera.lookAt(target);
      camera.setViewOffset(
        width,
        height,
        stacked ? 0 : (-side * width) / 2,
        stacked ? height * 0.14 : -0.06 * height * headroom,
        width,
        height,
      );

      const success = fadeIn(seconds, 10.15, 10.85);
      const pulse = success * (0.55 + Math.sin((seconds - 10.15) * Math.PI * 2.1) * 0.22);
      for (const material of buttonMaterials) {
        material.emissive.set("#ee8b73");
        material.emissiveIntensity = pulse;
      }
      for (const { material, base } of screenMaterials) material.emissiveIntensity = base * (1 + success * 0.12);

      const heroOpacity = windowed(seconds, [0.12, 0.62], [2.65, 3.3]);
      const anatomyOpacity = windowed(seconds, voice ? [3.95, 4.55] : [3.35, 4.05], [8.45, 9.25]);
      const successOpacity = fadeIn(seconds, 9.7, 10.35);
      film.style.setProperty("--hero-opacity", heroOpacity.toFixed(4));
      film.style.setProperty("--anatomy-opacity", anatomyOpacity.toFixed(4));
      film.style.setProperty("--success-opacity", successOpacity.toFixed(4));
      film.style.setProperty("--timeline", (seconds / DURATION_SECONDS).toFixed(4));
      film.style.setProperty("--anatomy-shift", `${Math.round((1 - anatomyOpacity) * 18)}px`);
      film.style.setProperty("--success-shift", `${Math.round((1 - successOpacity) * 20)}px`);

      studio.beforeRender();
      renderer.render(scene, camera);
    };

    const resize = () => {
      width = Math.max(1, film.clientWidth);
      height = Math.max(1, film.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      renderAt(currentSeconds);
    };
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;

    timelineStart.current = performance.now();
    const animate = (now: number) => {
      renderAt((now - timelineStart.current) / 1000);
      frame = requestAnimationFrame(animate);
    };

    window.__hackshopFilmSetTime = renderAt;
    resize();
    observer?.observe(film);
    if (!fixedTimeline) frame = requestAnimationFrame(animate);

    const stlParts = model.parts.filter((part) => part.stl && part.stlMatrix);
    const stlReady = Promise.all(
      stlParts.map((part) =>
        new STLLoader()
          .loadAsync(part.stl!)
          .then((geometry) => {
            if (disposed) return geometry.dispose();
            attachStlGeometry(board, part.id, geometry);
            geometry.dispose();
            studio.frame(stage());
            renderAt(currentSeconds);
          })
          .catch(() => undefined),
      ),
    );
    stlReady.finally(() => {
      if (!disposed) window.__hackshopFilmReady = true;
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      delete window.__hackshopFilmSetTime;
      delete window.__hackshopFilmReady;
      observer?.disconnect();
      studio.dispose();
      disposeObject(scene);
      renderer.dispose();
    };
  }, [assembly, ja, model, variant]);

  const Container = ja ? "section" : "main";
  // On /ja the film sits inside a page with its own h1.
  const Title = ja ? "h2" : "h1";
  return (
    <Container
      lang={ja ? "ja" : undefined}
      ref={filmRef}
      className={styles.film}
      data-film-state={assembly ? sampleChoreography(assembly, 0).stateId : undefined}
    >
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        aria-label={
          ja ? (variant === "voice-node" ? "Muse reSpeaker Voice Node の3D組立アニメーション" : "Muse Desk Orb の3D組立アニメーション") : variant === "voice-node"
            ? "Cinematic 3D assembly of the Muse reSpeaker Voice Node"
            : "Cinematic 3D teardown of the Muse Desk Orb"
        }
      />

      <div className={styles.identity}>
        <span className={styles.buildNumber}>{variant === "voice-node" ? "002" : "001"}</span>
        <span>{ja ? "hackshop / Muse のハードウェア" : "hackshop / Muse body"}</span>
      </div>

      <section className={`${styles.sceneCopy} ${styles.heroCopy}`}>
        <p>{variant === "voice-node" ? (ja ? "Muse に話しかけるための音声端末。" : "Build Muse a voice of its own.") : (ja ? "デスクに置いて使う Muse。" : "Give Muse a place on your desk.")}</p>
        <Title>{variant === "voice-node" ? "Muse Voice Node" : "Muse Desk Orb"}</Title>
        <span>{variant === "voice-node" ? (ja ? "聞く・押す・つなぐ" : "Hear · press · connect") : (ja ? "聞く・触れる・表示する" : "Hear · touch · show")}</span>
      </section>

      <section className={`${styles.sceneCopy} ${styles.anatomyCopy}`}>
        <p>{variant === "voice-node" ? (ja ? "Seeed の図面の順に組み立て" : "Built in the order of Seeed's drawing.") : (ja ? "3つの構成ユニット" : "Three physical assemblies.")}</p>
        <h2>{variant === "voice-node" ? (ja ? "公式 CAD で見る基板の形" : "Real CAD where it matters.") : (ja ? "本体・台座・ケーブルの配置" : "Built to fit, not to pretend.")}</h2>
        <div className={styles.partRail}>
          {variant === "voice-node" ? (
            <>
              <span>{ja ? "公式の基板 CAD" : "Official board CAD"}</span>
              <span>{ja ? "基板の裏側に XIAO" : "XIAO under the board"}</span>
              <span>{ja ? "ケース内の 5 W スピーカー" : "5 W speaker in the case"}</span>
              <span>{ja ? "組立式アクリルケース" : "Self-assembled acrylic"}</span>
              <span>{ja ? "USB-C は XIAO に接続" : "USB-C into the XIAO"}</span>
            </>
          ) : assembly ? (
            assembly.components.map((component) => (
              <span key={component.id} data-film-component={component.id}>
                {ja ? `${assemblyLabel(component.name, true)} · ${component.handling === "sealed" ? "完成品" : assemblyLabel(FIDELITY_LABELS[component.fidelity], true)}` : railLabel(component)}
              </span>
            ))
          ) : (
            <>
              <span>{ja ? "直径 55 mm の Orb 本体" : "Purchased 55 mm Orb"}</span>
              <span>{ja ? "生成したスタンド CAD" : "Generated stand CAD"}</span>
              <span>{ja ? "USB-C のデータ経路" : "USB-C data path"}</span>
              <span>{ja ? "ボタン周辺の空間" : "Buttons stay clear"}</span>
            </>
          )}
        </div>
      </section>

      <section className={`${styles.sceneCopy} ${styles.successCopy}`}>
        <p>{ja ? "最初の動作確認項目" : "The first proof"}</p>
        <h2>{variant === "voice-node" ? (ja ? "押して質問し、返答を読む" : "Hold. Ask. Read the reply.") : (ja ? "押して質問し、画面で確認する" : "Hold. Ask. See the answer.")}</h2>
        <span>{ja ? "まずは質問から返答までの動作を確認します。" : "One working loop before any extras."}</span>
      </section>

      <div className={styles.truth}>
        {ja ? `設計イメージ · ${assembly ? assemblyLabel(PHYSICAL_LABELS[assembly.evidence.physical], true) : "実機未検証"}` : assembly
          ? `Concept render · ${PHYSICAL_LABELS[assembly.evidence.physical]}`
          : "Concept render · physical build not yet verified"}
      </div>
      {ja && (
        <a className={styles.backLink} href={variant === "voice-node" ? "/ja/builds/muse-respeaker-voice-node" : "/ja/builds/muse-desk-orb"}>
          組立ガイドに戻る
        </a>
      )}
      <div className={styles.progress} aria-hidden="true"><span /></div>
    </Container>
  );
}
