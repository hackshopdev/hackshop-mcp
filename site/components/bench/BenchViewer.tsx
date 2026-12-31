"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { STUDIO_PRESETS, createStudio, type Studio } from "@/lib/models/studio";
import { frameFor, refitOffset } from "@/lib/models/fit-viewer";
import styles from "./bench.module.css";

export default function BenchViewer({ file, folder, label, ja = false, gallery = false }: { file: string; folder: string; label: string; ja?: boolean; gallery?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState(ja ? "モデルを読み込み中…" : "Loading assembly…");
  useEffect(() => {
    const host = container.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { setMessage(ja ? "このブラウザーは3D表示に対応していません。動画を再生するか、モデルをダウンロードしてください。" : "3D is unavailable in this browser. Use the video or download the model."); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 1000);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    let studio: Studio | null = null;
    let radius = 1;
    let fit: ((aspect: number) => number) | undefined;
    let previousFit = 1;
    let disposed = false;
    function draw() { studio?.beforeRender(); renderer.render(scene, camera); }
    function resize() {
      if (!host || !fit || disposed) return;
      const { width, height } = host.getBoundingClientRect();
      if (width < 1 || height < 1) return;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const nextFit = fit(camera.aspect);
      const offset = camera.position.clone().sub(controls.target);
      camera.position.copy(controls.target).add(refitOffset(offset, previousFit, nextFit, radius));
      previousFit = nextFit;
      // A changed orbit already draws through the controls' change listener.
      if (!controls.update()) draw();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    controls.addEventListener("change", draw);
    function onKey(e: KeyboardEvent) {
      if (!["ArrowLeft", "ArrowRight", "+", "=", "-"].includes(e.key)) return;
      e.preventDefault();
      const offset = camera.position.clone().sub(controls.target);
      if (e.key.startsWith("Arrow")) offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), e.key === "ArrowLeft" ? -.2 : .2);
      else offset.setLength(THREE.MathUtils.clamp(offset.length() * (e.key === "-" ? 1.12 : .89), radius * 1.25, radius * 8));
      camera.position.copy(controls.target).add(offset);
      controls.update();
    }
    host.addEventListener("keydown", onKey);
    const release = (model: THREE.Object3D) => model.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.dispose();
      for (const mat of ([] as THREE.Material[]).concat(obj.material)) {
        for (const prop of Object.values(mat)) if (prop instanceof THREE.Texture) prop.dispose();
        mat.dispose();
      }
    });
    new GLTFLoader().load(file, ({ scene: model }) => {
      if (disposed) { release(model); return; }
      model.traverse((obj) => { if (obj instanceof THREE.Mesh) { obj.castShadow = true; obj.receiveShadow = true; } });
      scene.add(model);
      // Exact, from the vertices: the box around a tilted part reaches below it, which left the model floating above its shadow.
      const bounds = new THREE.Box3().setFromObject(model, true);
      const sphere = bounds.getBoundingSphere(new THREE.Sphere());
      radius = sphere.radius;
      studio = createStudio(renderer, scene, { ...STUDIO_PRESETS.recipe, center: sphere.center, radius, floorY: bounds.min.y, subject: model });
      controls.target.copy(sphere.center);
      const direction = folder === "counter" ? new THREE.Vector3(-.19, .32, 1) : new THREE.Vector3(.68, .38, 1);
      const size = bounds.getSize(new THREE.Vector3());
      if (gallery && size.y < .3 * Math.max(size.x, size.z)) direction.set(.55, 1.15, .85);
      camera.near = radius / 100;
      camera.far = radius * 60;
      controls.minDistance = radius * 1.25;
      controls.maxDistance = radius * 8;
      // The calendar has a small cable extending beyond the tablet on the right.
      if (folder === "kitchen-calendar") direction.set(.38, .24, 1);
      // Keep the hand-composed bench views. Gallery subjects vary from flat
      // boards to tall displays, so fit their projected bounds at each aspect.
      const home = radius * (folder === "kitchen-calendar" ? 2.65 : 3.35);
      fit = gallery ? frameFor(size, direction, camera.fov, home) : aspect => home * Math.max(1, 1.15 / aspect);
      previousFit = home;
      camera.position.copy(sphere.center).addScaledVector(direction.normalize(), home);
      resize();
      setMessage("");
    }, undefined, () => { if (!disposed) setMessage(ja ? "3Dモデルを読み込めませんでした。動画を再生するか、モデルをダウンロードしてください。" : "The model could not load. Use the video or download the model."); });
    return () => {
      disposed = true;
      observer.disconnect();
      host.removeEventListener("keydown", onKey);
      controls.dispose();
      studio?.dispose();
      release(scene);
      renderer.dispose();
      // This viewer owns its canvas. Releasing buffers alone leaves a live
      // context until GC, so browsing several models can evict another view.
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [file, folder, ja, gallery]);
  return <>
    <div ref={container} className={styles.viewer} tabIndex={0} aria-label={ja ? `${label}の3Dモデル。ドラッグか矢印キーで回転、プラスとマイナスで拡大縮小できます。` : `${label} 3D model. Drag to rotate, use arrow keys to turn and plus or minus to zoom.`} />
    {message && <span role="status" className={styles.notice}>{message}</span>}
  </>;
}
