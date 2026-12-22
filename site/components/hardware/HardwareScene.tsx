"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { buildHardwareScene, disposeHardwareScene, type HardwareSceneKind } from "@/lib/hardware-preview";
import { STUDIO_PRESETS, createStudio } from "@/lib/models/studio";
import styles from "./hardware-media.module.css";

type SceneApi = { rotate: (angle: number) => void; zoom: (factor: number) => void; reset: () => void; toggle: (active: boolean) => void };

function addSampleCalendar(model: THREE.Group) {
  const surface = model.getObjectByName("dashboard-surface") as THREE.Mesh | undefined;
  if (!surface) return;
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1164;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const sans = "system-ui, -apple-system, sans-serif";
  const text = (value: string, x: number, y: number, font: string, color: string) => {
    ctx.font = `${font} ${sans}`;
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  ctx.fillStyle = "#f4efe6";
  ctx.fillRect(0, 0, 1920, 1164);
  // Left panel: the date. Right: the day's plan on a time rail.
  ctx.fillStyle = "#12323a";
  ctx.fillRect(0, 0, 640, 1164);
  text("Thursday", 88, 200, "500 64px", "#9ad7bd");
  text("Your day", 88, 306, "700 104px", "#f4efe6");
  text("Sample calendar", 88, 384, "400 42px", "#c9d9d3");
  text("Illustrative data", 88, 1014, "400 36px", "#c9d9d3");
  text("Not connected", 88, 1066, "400 36px", "#c9d9d3");
  const events = [
    ["09:00", "Coffee + planning", "#9ad7bd"],
    ["14:30", "Project time", "#e9b872"],
    ["18:00", "Dinner with friends", "#ee8b73"],
  ] as const;
  events.forEach(([time, title, color], i) => {
    const y = 112 + i * 324;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(728, y, 1104, 288, 36);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(728, y, 24, 288, [36, 0, 0, 36]);
    ctx.fill();
    text(time, 808, y + 112, "600 52px", "#4b625c");
    text(title, 808, y + 206, "650 76px", "#12323a");
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  (surface.material as THREE.MeshStandardMaterial).map = texture;
}

export default function HardwareScene({ kind }: { kind: HardwareSceneKind }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const api = useRef<SceneApi | null>(null);
  const [available, setAvailable] = useState(true);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
    catch { setAvailable(false); return; }
    let disposed = false;
    let frame = 0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    const initial = kind === "home" ? new THREE.Vector3(9, 8, 11) : new THREE.Vector3(7, 5.5, 12);
    // Wide stages have room to spare: start closer.
    if (stage.clientWidth > stage.clientHeight * 1.2) initial.multiplyScalar(0.74);
    camera.position.copy(initial);
    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, kind === "home" ? 0.8 : 2.3, 0);
    controls.enablePan = false;
    controls.minDistance = 5; controls.maxDistance = 25;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.update();
    let model = buildHardwareScene(kind, true);
    if (kind === "frame") addSampleCalendar(model);
    scene.add(model);
    const bounds = new THREE.Box3().setFromObject(model);
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const studio = createStudio(renderer, scene, {
      ...STUDIO_PRESETS.recipe,
      center: sphere.center,
      radius: sphere.radius,
      floorY: bounds.min.y,
    });
    const render = () => {
      if (disposed) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { if (disposed) return; studio.beforeRender(); renderer.render(scene, camera); });
    };
    const resize = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height; camera.updateProjectionMatrix();
      renderer.setSize(width, height, false); render();
    };
    const observer = new ResizeObserver(resize); observer.observe(stage);
    controls.addEventListener("change", render);
    const rotate = (angle: number) => {
      camera.position.sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), angle).add(controls.target);
      controls.update(); render();
    };
    const zoom = (factor: number) => {
      const delta = camera.position.clone().sub(controls.target);
      delta.setLength(THREE.MathUtils.clamp(delta.length() * factor, controls.minDistance, controls.maxDistance));
      camera.position.copy(controls.target).add(delta); controls.update(); render();
    };
    api.current = {
      rotate, zoom,
      reset: () => { camera.position.copy(initial); controls.update(); render(); },
      toggle: (value) => {
        scene.remove(model); disposeHardwareScene(model);
        model = buildHardwareScene(kind, value);
        if (kind === "frame") addSampleCalendar(model);
        scene.add(model); studio.invalidate(); render();
      },
    };
    const lost = (event: Event) => { event.preventDefault(); setAvailable(false); };
    canvas.addEventListener("webglcontextlost", lost);
    resize(); setReady(true);
    return () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      controls.dispose(); studio.dispose(); disposeHardwareScene(scene); renderer.dispose(); api.current = null;
    };
  }, [kind]);

  if (!available) return <p role="status">WebGL is unavailable on this browser. The reference photos and planning diagram below remain available; no hardware is connected.</p>;
  const action = kind === "home" ? "Simulate lamp" : kind === "frame" ? "Sample calendar" : "Simulate button event";
  return (
    <div>
      <div ref={stageRef} className={styles.stage}>
        <canvas ref={canvasRef} aria-label={`${kind} illustrative 3D render. Drag to rotate. Use the buttons below, or arrow keys to rotate and plus/minus to zoom.`} tabIndex={0} onKeyDown={(event) => {
          if (["ArrowLeft", "ArrowRight", "+", "=", "-", "Home"].includes(event.key)) event.preventDefault();
          if (event.key === "ArrowLeft") api.current?.rotate(-0.2);
          if (event.key === "ArrowRight") api.current?.rotate(0.2);
          if (event.key === "+" || event.key === "=") api.current?.zoom(0.85);
          if (event.key === "-") api.current?.zoom(1.15);
          if (event.key === "Home") api.current?.reset();
        }} />
        <span className={styles.stageLabel}>Render · simulated</span>
      </div>
      {!ready && <p role="status">Preparing the render…</p>}
      <div className={styles.controls} aria-label="Render controls">
        <button type="button" onClick={() => api.current?.rotate(-0.3)}>Rotate left</button>
        <button type="button" onClick={() => api.current?.rotate(0.3)}>Rotate right</button>
        <button type="button" onClick={() => api.current?.zoom(0.85)}>Zoom in</button>
        <button type="button" onClick={() => api.current?.zoom(1.15)}>Zoom out</button>
        <button type="button" onClick={() => api.current?.reset()}>Reset view</button>
        <button type="button" aria-pressed={active} onClick={() => { api.current?.toggle(!active); setActive(!active); }}>{action}: {active ? "on" : "off"}</button>
      </div>
      <p className={styles.hint}>Drag or use the rotate buttons. Pinch to zoom. Keyboard: left/right, +/−, Home to reset. No automatic motion.</p>
    </div>
  );
}
