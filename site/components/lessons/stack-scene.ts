import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createStudio, STUDIO_PRESETS, type Studio } from "@/lib/models/studio";
import { HOME, stackId, type Pose } from "./stack-motion";

// The Blender export is in metres and has the same 12° presentation turn
// baked into every part. Remove it before nesting the head inside the yoke.
// The horizontal shaft runs through the centre of the circular recess in
// sc-servo. The pan ring is directly below it. These are model coordinates.
export function articulate(model: THREE.Group) {
  const base = model.getObjectByName("sc-base");
  if (!base || !model.getObjectByName("sc-servo") || !model.getObjectByName("cores3-screen")) {
    throw new Error("Missing StackChan assembly");
  }
  const neutral = base.quaternion.clone().invert();
  const pan = new THREE.Group();
  const tilt = new THREE.Group();
  pan.position.set(0, 0.0432, -0.00255);
  for (const part of [...model.children]) {
    part.position.applyQuaternion(neutral);
    part.quaternion.premultiply(neutral);
    if (["sc-base", "sc-usb", "sc-usb-tongue"].includes(part.name)) continue;
    part.position.sub(pan.position);
    (part.name === "sc-servo" || part.name === "sc-status" ? pan : tilt).add(part);
  }
  pan.add(tilt);
  model.add(pan);
  model.traverse(part => {
    if (part instanceof THREE.Mesh) part.castShadow = part.receiveShadow = true;
  });

  return (pose: Pose) => {
    pan.rotation.y = THREE.MathUtils.degToRad(pose.pan);
    tilt.rotation.x = -THREE.MathUtils.degToRad(pose.tilt);
  };
}

function disposeModel(model: THREE.Group) {
  const materials = new Set<THREE.Material>();
  model.traverse(part => {
    if (!(part instanceof THREE.Mesh)) return;
    part.geometry.dispose();
    for (const m of [part.material].flat()) materials.add(m);
  });
  for (const m of materials) {
    for (const value of Object.values(m)) if (value instanceof THREE.Texture) {
      value.source.data?.close?.();
      value.dispose();
    }
    m.dispose();
  }
}

export type StackView = { setPose(pose: Pose): void; dispose(): void };

export function createStackView(canvas: HTMLCanvasElement, ready: (ok: boolean) => void): StackView {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!gl) throw new Error("WebGL unavailable");
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 1);
  const center = new THREE.Vector3(0, 0.037, 0);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const abort = new AbortController();
  let model: THREE.Group | undefined;
  let studio: Studio | undefined;
  let steer: ReturnType<typeof articulate> | undefined;
  let frame = 0;
  let target = HOME;
  let actual = HOME;
  let last = 0;
  let closed = false;

  // Settle after the last move. No idle animation loop or time-based
  // telemetry. A tab coming back from the background can draw the final pose.
  function draw(now: number) {
    frame = 0;
    if (closed || !studio || !steer || renderer.getContext().isContextLost()) return;
    const dt = (now - last) / 1000;
    last = now;
    const settle = (from: number, to: number) =>
      reduced.matches || Math.abs(from - to) < 0.1 ? to : THREE.MathUtils.damp(from, to, 16, dt);
    actual = { pan: settle(actual.pan, target.pan), tilt: settle(actual.tilt, target.tilt) };
    steer(actual);
    studio.beforeRender();
    renderer.render(scene, camera);
    if (actual.pan !== target.pan || actual.tilt !== target.tilt) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (closed || !studio || !w || !h) return;
    camera.aspect = w / h;
    camera.position.set(-0.31, 0.27, 1).setLength(0.218 * Math.max(1, 1.1 / camera.aspect)).add(center);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    if (!frame) draw(performance.now());
  }

  const observer = new ResizeObserver(resize);
  const timeout = window.setTimeout(lost, 20_000);
  function dispose() {
    if (closed) return;
    closed = true;
    window.clearTimeout(timeout);
    abort.abort();
    cancelAnimationFrame(frame);
    observer.disconnect();
    canvas.removeEventListener("webglcontextlost", lost);
    studio?.dispose();
    if (model) disposeModel(model);
    renderer.dispose();
  }
  function lost() {
    if (closed) return;
    dispose();
    ready(false);
  }
  canvas.addEventListener("webglcontextlost", lost);

  async function load() {
    const response = await fetch("/renders/" + stackId + "/model.glb", { signal: abort.signal });
    if (!response.ok) throw new Error("StackChan unavailable");
    const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), "");
    if (closed) return disposeModel(gltf.scene);
    model = gltf.scene;
    const face = model.getObjectByName("cores3-screen");
    if (!(face instanceof THREE.Mesh) || !face.material.emissiveMap) throw new Error("Missing face texture");
    steer = articulate(model);
    scene.add(model);
    studio = createStudio(renderer, scene, {
      ...STUDIO_PRESETS.recipe, center, radius: 0.058, floorY: 0, contactShadow: { resolution: 256 },
    });
    studio.lights.key.shadow.mapSize.set(512, 512);
    actual = target;
    resize();
    window.clearTimeout(timeout);
    observer.observe(canvas);
    ready(true);
  }
  void load().catch(lost);
  return {
    setPose(pose) {
      target = pose;
      if (closed || !steer || frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    },
    dispose,
  };
}
