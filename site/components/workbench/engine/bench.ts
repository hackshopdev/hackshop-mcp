import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { modelUrl } from "@/lib/workbench/links";
import { groundLift, partProgress } from "@/lib/workbench/explode";
import { connection, nearestPin } from "@/lib/workbench/pins";
import type { Kit, Pin, PinRole, Vec3 } from "@/lib/workbench/types";
import { dress } from "./dress";
import { COLORWAYS, type Colorway } from "../colorways";
import { createFinishes, filament, ghostMaterial } from "./materials";
import type { Screen } from "./screens";
import { createBench, studioEnvironment } from "./studio";
import { WireMesh } from "./wires";

export type Mode = "assembly" | "wiring" | "cost";

interface Part {
  id: string;
  kind: string;
  step: number;
  bom: string;
  explode: THREE.Vector3;
  offset: THREE.Vector3;
  box: THREE.Box3;
  root: THREE.Group;
  over: THREE.Group;
  /** Meshes that turn to glass in wiring mode. */
  shells: { mesh: THREE.Mesh; own: THREE.Material; edges: THREE.LineSegments | null }[];
  hideInWiring: boolean;
}

export interface BenchOptions {
  kit: Kit;
  reducedMotion: boolean;
  /** Starting direction: yaw and pitch in degrees. */
  yaw?: number;
  pitch?: number;
  /** How far the camera swings round as the kit comes apart, in degrees. */
  turn?: number;
  /** Called whenever anything moved, so labels can follow. */
  onMove?: () => void;
  /** Called once the picture has settled. */
  onSettle?: () => void;
  onExplode?: (t: number) => void;
}

const PAGE = new THREE.Color("#0b0e0c");
/** Details drawn on a payload: gone when it turns to glass. */
const SKIN = new Set(["phone-face", "case-detail"]);
const SOLID = 0;
const GLASS = 1;
const ROLE_COLOR: Record<PinRole, string> = { power: "#ff5a4d", ground: "#e2e8e3", signal: "#ffb347", data: "#5aa2ff", free: "#8d978f" };
const QUAD_VERTEX = "varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";

const halton = (index: number, base: number) => {
  let f = 1;
  let r = 0;
  for (let i = index; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); }
  return r;
};

/**
 * The live 3D workbench. While you move, it draws one antialiased frame at a time.
 * When you stop, it keeps adding frames with the lamps and the camera nudged a
 * little, and averages them: that gives soft shadows, contact shading and clean
 * edges that a single WebGL frame can't.
 */
export class Bench {
  readonly kit: Kit;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly overlay = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 20, 6000);
  private readonly eye = new THREE.PerspectiveCamera(24, 1, 20, 6000);
  private readonly key = new THREE.DirectionalLight("#fff6ea", 1);
  private readonly dome = new THREE.DirectionalLight("#eaf2ff", 1);
  private readonly fill = new THREE.DirectionalLight("#eef4ff", 0.5);
  private readonly finishes = createFinishes();
  private readonly ghost = ghostMaterial();
  private readonly edgeInk = new THREE.LineBasicMaterial({ color: "#91d5cc", transparent: true, opacity: 0.26, depthWrite: false });
  private readonly depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  private readonly prints: { material: THREE.MeshPhysicalMaterial; slot: keyof Colorway }[] = [];
  private readonly parts = new Map<string, Part>();
  private readonly wires: WireMesh[] = [];
  private readonly rig = new THREE.Group();
  private readonly screens: Screen[] = [];
  private readonly pins: { key: string; pin: Pin; at: THREE.Vector3 }[] = [];
  private readonly dots: THREE.Points;
  private readonly highlights = new THREE.Group();
  private readonly highlightInk: THREE.ShaderMaterial;
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly blend: THREE.ShaderMaterial;
  private readonly present: THREE.ShaderMaterial;
  private readonly frameTarget: THREE.WebGLRenderTarget;
  private readonly sumTarget: THREE.WebGLRenderTarget;
  private readonly clock = new THREE.Timer();

  private mode: Mode = "assembly";
  private steps = 1;
  private samples = 0;
  private maxSamples = 72;
  private scale = 1;
  private slowFrames = 0;
  private raf = 0;
  private alive = true;
  private shown = true;
  private settled = false;
  private ready = false;
  private width = 1;
  private height = 1;
  private margin = 0;
  private viewOffsetY = 0;
  private night = 0;
  private lift = 0;

  private explodeNow = 0;
  private explodeGoal = 0;
  private yaw: number;
  private pitch: number;
  private yawGoal: number;
  private pitchGoal: number;
  private readonly home: [number, number];
  private readonly turn: number;
  private zoom = 1;
  private zoomGoal = 1;
  private distance = 700;
  private readonly target = new THREE.Vector3(0, 50, 0);
  private focusBox: (() => THREE.Box3) | null = null;
  private hovered: string | null = null;
  private litPins = new Set<string>();

  constructor(private readonly canvas: HTMLCanvasElement, private readonly options: BenchOptions) {
    this.kit = options.kit;
    this.home = [THREE.MathUtils.degToRad(options.yaw ?? -32), THREE.MathUtils.degToRad(options.pitch ?? 20)];
    this.turn = THREE.MathUtils.degToRad(options.turn ?? 0);
    [this.yaw, this.pitch] = this.home;
    [this.yawGoal, this.pitchGoal] = this.home;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    // Without a graphics chip the browser draws in software. Skip what averaging can do on its own.
    const info = this.renderer.getContext().getExtension("WEBGL_debug_renderer_info");
    const software = info !== null && /swiftshader|llvmpipe|software/i.test(String(this.renderer.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)));
    if (software) this.maxSamples = 32;
    this.scene.background = PAGE;
    this.scene.environment = studioEnvironment(this.renderer);
    this.camera.layers.enable(GLASS);
    this.eye.layers.enable(GLASS);

    const target = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
    this.frameTarget = new THREE.WebGLRenderTarget(4, 4, { ...target, samples: software ? 0 : 4 });
    this.sumTarget = new THREE.WebGLRenderTarget(4, 4, { ...target, depthBuffer: false });
    this.blend = new THREE.ShaderMaterial({
      uniforms: { uFrame: { value: this.frameTarget.texture }, uShare: { value: 1 } }, vertexShader: QUAD_VERTEX,
      fragmentShader: "uniform sampler2D uFrame; uniform float uShare; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(uFrame, vUv).rgb, vec3(10.0)), uShare); }",
      transparent: true, depthTest: false, depthWrite: false,
    });
    this.present = new THREE.ShaderMaterial({
      uniforms: { uSum: { value: this.sumTarget.texture } }, vertexShader: QUAD_VERTEX, depthTest: false, depthWrite: false,
      // Highlights roll off, midtones and blacks stay exactly where they were lit.
      fragmentShader: `
        uniform sampler2D uSum; varying vec2 vUv;
        vec3 roll(vec3 c) {
          float peak = max(c.r, max(c.g, c.b)); if (peak < 0.72) return c;
          float d = 0.28; float next = 1.0 - d * d / (peak + d - 0.72); c *= next / peak;
          return mix(c, vec3(next), 1.0 - 1.0 / (0.07 * (peak - next) + 1.0));
        }
        float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
        void main() {
          vec3 c = roll(texture2D(uSum, vUv).rgb);
          c = mix(12.92 * c, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
          gl_FragColor = vec4(c + (grain(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
        }`,
    });
    this.quad.frustumCulled = false;

    for (const light of [this.key, this.dome]) {
      light.castShadow = true;
      light.shadow.bias = -0.0006;
      light.shadow.normalBias = 0.12;
      this.scene.add(light, light.target);
    }
    this.key.shadow.mapSize.setScalar(software ? 1024 : 2048);
    this.dome.shadow.mapSize.setScalar(software ? 512 : 1024);
    this.key.shadow.radius = 1.5;
    this.dome.shadow.radius = 2.5;
    this.scene.add(createBench(PAGE), this.rig, this.fill, this.fill.target);

    this.highlightInk = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color("#ff8a2a").convertLinearToSRGB() } },
      vertexShader: "varying vec3 vN; varying vec3 vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
      fragmentShader: "uniform vec3 uColor; varying vec3 vN; varying vec3 vV; void main() { float f = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), 1.6); gl_FragColor = vec4(uColor * (0.12 + 0.75 * f), 1.0); }",
    });
    this.dots = this.createDots();
    this.overlay.add(this.highlights, this.dots);
    this.clock.connect(document);
  }

  async load(): Promise<void> {
    const gltf = await new GLTFLoader().loadAsync(modelUrl(this.kit));
    if (!this.alive) return;
    const axes = new Map(this.kit.printed.map((part) => [part.id, new THREE.Vector3(...part.axis)]));
    const moduleParts = new Set(this.kit.modules.flatMap((module) => module.parts));
    gltf.scene.updateMatrixWorld(true);
    const nodes: THREE.Mesh[] = [];
    gltf.scene.traverse((node) => { if (node instanceof THREE.Mesh) nodes.push(node); });
    for (const node of nodes) {
      const info = node.userData as { part: string; kind: string; step: number; bom: string; explode: number[]; finish: string };
      const geometry = this.toMillimetres(node);
      let part = this.parts.get(info.part);
      if (!part) {
        part = {
          id: info.part, kind: info.kind, step: info.step, bom: info.bom, explode: new THREE.Vector3(...info.explode).multiplyScalar(1000), offset: new THREE.Vector3(),
          box: new THREE.Box3(), root: new THREE.Group(), over: new THREE.Group(), shells: [], hideInWiring: false,
        };
        this.parts.set(info.part, part);
        this.scene.add(part.root);
        this.overlay.add(part.over);
      }
      part.box.union(geometry.boundingBox!);
      this.steps = Math.max(this.steps, info.step);
      const material = this.material(info, axes.get(info.part));
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = node.name;
      const clear = info.finish === "acrylic";
      mesh.castShadow = !clear;
      mesh.receiveShadow = true;
      if (clear) mesh.layers.set(GLASS);
      part.root.add(mesh);
      // Keycaps go to glass with the case, so the switches and board under them show.
      if (info.kind !== "bought" || clear || info.part.startsWith("E_cap")) {
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 32), this.edgeInk);
        lines.layers.set(GLASS);
        lines.visible = false;
        part.root.add(lines);
        part.shells.push({ mesh, own: material, edges: lines });
      } else if (!moduleParts.has(info.part)) part.hideInWiring = true;
    }

    for (const wire of this.kit.wires) {
      const { from, to } = connection(this.kit, wire);
      const mesh = new WireMesh(wire, from.pin.at, to.pin.at);
      mesh.shape(new THREE.Vector3(), new THREE.Vector3());
      this.wires.push(mesh);
      this.rig.add(mesh.solid);
      this.overlay.add(mesh.light);
    }
    const dressing = dress(this.kit, this.finishes, this.wires);
    for (const id of dressing.hide) for (const child of this.parts.get(id)!.root.children) child.visible = false;
    for (const { part, object } of dressing.details) {
      const own = this.parts.get(part)!;
      if (object.name === "phone-face") this.seatPhoneFace(own, object as THREE.Mesh);
      own.root.add(object);
      if (SKIN.has(object.name)) own.shells.push({ mesh: object as THREE.Mesh, own: (object as THREE.Mesh).material as THREE.Material, edges: null });
    }
    for (const { part, screen } of dressing.screens) { this.parts.get(part)!.over.add(screen.group); this.screens.push(screen); }
    for (const object of dressing.bench) this.rig.add(object);

    for (const board of this.kit.modules) for (const pin of board.pins) this.pins.push({ key: `${board.id}.${pin.id}`, pin, at: new THREE.Vector3() });
    const count = this.pins.length;
    const geometry = this.dots.geometry;
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute("tint", new THREE.BufferAttribute(new Float32Array(this.pins.flatMap(({ pin }) => new THREE.Color(ROLE_COLOR[pin.role]).convertLinearToSRGB().toArray())), 3));
    geometry.setAttribute("state", new THREE.BufferAttribute(new Float32Array(count), 1));

    this.ready = true;
    this.arrange();
    this.fit(1);
    this.wake(true);
  }

  // ---- What the page can ask for ----

  resize(width: number, height: number, margin: number) {
    if (width < 2 || height < 2) return;
    this.width = width;
    this.height = height;
    this.margin = margin;
    this.renderer.setSize(width, height, false);
    this.sizeTargets();
    this.camera.aspect = this.eye.aspect = width / height;
    // Leave 64 px above the subject for touch controls, 14 px below it.
    // Shift the projection, so ray tests and pin labels use the same framing.
    this.viewOffsetY = width < 720 ? -25 : 0;
    this.eye.setViewOffset(width, height, 0, this.viewOffsetY, width, height);
    if (this.ready) this.fit(1);
    this.wake(true);
  }

  setMode(mode: Mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.focusBox = null;
    if (this.ready) this.arrange();
    this.wake(true);
  }

  explode(t: number, now = false) {
    this.explodeGoal = t;
    if (now) this.explodeNow = t;
    this.wake(now);
    if (now && this.ready) { this.arrange(); this.fit(1); }
  }

  /** Lights these leads and their pins, and dims the rest. */
  light(ids: readonly string[]) {
    const lit = new Set(ids);
    this.litPins.clear();
    for (const mesh of this.wires) {
      mesh.lit = lit.has(mesh.wire.id) && this.mode === "wiring";
      mesh.dim(this.mode === "wiring" && lit.size > 0 && !mesh.lit);
      if (mesh.lit) { this.litPins.add(mesh.wire.from); this.litPins.add(mesh.wire.to); }
    }
    this.wake(true);
  }

  hover(pin: string | null) {
    if (pin === this.hovered) return;
    this.hovered = pin;
    this.wake();
  }

  /** Moves the camera to a module or a lead, or back to the whole kit. */
  focus(on: { module?: string; wire?: string } | null) {
    this.focusBox = null;
    this.zoomGoal = 1;
    if (on?.module) {
      const board = this.kit.modules.find((item) => item.id === on.module);
      if (board) {
        [this.yawGoal, this.pitchGoal] = this.angles(new THREE.Vector3(...board.look));
        this.focusBox = () => {
          const box = new THREE.Box3();
          for (const id of board.parts) { const part = this.parts.get(id); if (part) box.union(part.box.clone().translate(part.offset)); }
          for (const item of this.pins) if (item.key.startsWith(board.id + ".")) box.expandByPoint(item.at);
          return box.expandByScalar(9);
        };
      }
    }
    if (on?.wire) {
      const mesh = this.wires.find((item) => item.wire.id === on.wire);
      if (mesh) this.focusBox = () => mesh.bounds.clone().expandByScalar(16);
    }
    this.wake();
  }

  /** Glows parts by part id or shop-list code. */
  highlight(match: { parts?: readonly string[]; codes?: readonly string[] } | null) {
    this.highlights.clear();
    if (match) for (const part of this.parts.values()) {
      if (!match.parts?.includes(part.id) && !match.codes?.includes(part.bom)) continue;
      const group = new THREE.Group();
      group.position.copy(part.offset);
      part.root.traverse((node) => {
        if (node instanceof THREE.Mesh && node.name && node.geometry) { const copy = new THREE.Mesh(node.geometry, this.highlightInk); copy.applyMatrix4(node.matrix); group.add(copy); }
      });
      this.highlights.add(group);
    }
    this.wake();
  }

  colorway(id: string) {
    const set = COLORWAYS.find((item) => item.id === id) ?? COLORWAYS[0];
    for (const { material, slot } of this.prints) material.color.set(set[slot]);
    this.wake(true);
  }

  rotate(dx: number, dy: number) {
    this.yawGoal -= dx;
    this.pitchGoal = THREE.MathUtils.clamp(this.pitchGoal + dy, -0.12, 1.45);
    this.wake();
  }

  zoomBy(factor: number) {
    this.zoomGoal = THREE.MathUtils.clamp(this.zoomGoal * factor, 0.28, 1.7);
    this.wake();
  }

  resetView() {
    const turn = Math.round((this.yawGoal - this.home[0]) / (2 * Math.PI)) * 2 * Math.PI;
    this.yawGoal = this.home[0] + turn;
    this.pitchGoal = this.home[1];
    this.zoomGoal = 1;
    this.focusBox = null;
    this.wake();
  }

  /** The pin under the pointer, as "module.pin". */
  pinAt(x: number, y: number, radius: number): string | null {
    if (this.mode !== "wiring") return null;
    return nearestPin(this.pins.map(({ key, at }) => ({ id: key, ...this.toScreen(at) })), x, y, radius);
  }

  pinScreen(key: string) {
    const item = this.pins.find((pin) => pin.key === key);
    return item ? this.toScreen(item.at) : null;
  }

  /** Where a part's label should point, and whether you can see that spot. */
  partScreen(id: string, look: boolean, anchor?: Vec3): { x: number; y: number; depth: number; visible: boolean | null } | null {
    const part = this.parts.get(id);
    if (!part) return null;
    const box = part.box.clone().translate(part.offset);
    const at = box.getCenter(new THREE.Vector3());
    // Wide shells are hollow, so point at the skin that faces the camera.
    const towards = this.eye.position.clone().sub(at);
    if (anchor) at.set(...anchor).add(part.offset);
    else if (part.kind === "printed") {
      const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      const reach = Math.min(...(["x", "y", "z"] as const).map((k) => Math.abs(half[k] / (towards[k] || 1e-6))));
      at.addScaledVector(towards, reach * 0.96);
    }
    return { ...this.toScreen(at), visible: look ? this.canSee(part, at) : null };
  }

  get progress() { return this.explodeNow; }

  setShown(shown: boolean) { this.shown = shown; if (shown) this.wake(); }

  /** Offline capture uses the same materials, poses, screen updates and pin projections as the live stage.
   * Call setShown(false) before loading so the real-time loop cannot race the frame clock. */
  renderStill(time: number, pose: { yaw: number; pitch: number; zoom: number; apart: number; samples?: number; target?: Vec3 }) {
    if (this.shown || !this.ready) throw new Error("Capture requires a loaded, paused bench");
    this.yaw = THREE.MathUtils.degToRad(pose.yaw);
    this.pitch = THREE.MathUtils.degToRad(pose.pitch);
    this.zoom = pose.zoom;
    this.night = this.mode === "wiring" ? 1 : 0;
    if (pose.apart !== this.explodeNow) {
      this.explodeNow = pose.apart;
      this.arrange();
    }
    this.fit(1);
    if (pose.target) {
      this.target.set(...pose.target);
      this.place();
    }
    this.samples = 0;
    for (let i = 0; i < (pose.samples ?? 1); i++) this.sample();
    this.presentFrame(time);
  }

  dispose() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    const seen = new Set<{ dispose(): void }>();
    for (const root of [this.scene, this.overlay]) root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.geometry) seen.add(mesh.geometry);
      for (const material of [mesh.material].flat()) if (material) seen.add(material);
    });
    for (const item of seen) item.dispose();
    for (const mesh of this.wires) mesh.dispose();
    this.scene.environment?.dispose();
    for (const item of [this.frameTarget, this.sumTarget, this.blend, this.present, this.depthOnly, this.ghost, this.clock]) item.dispose();
    this.renderer.dispose();
  }

  // ---- Building ----

  private toMillimetres(node: THREE.Mesh): THREE.BufferGeometry {
    const source = node.geometry as THREE.BufferGeometry;
    const position = source.getAttribute("position");
    const normal = source.getAttribute("normal");
    const p = new Float32Array(position.count * 3);
    const n = new Float32Array(position.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(node.matrixWorld).multiplyScalar(1000).toArray(p, i * 3);
      v.fromBufferAttribute(normal, i).normalize().toArray(n, i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(p, 3));
    geometry.setAttribute("normal", new THREE.BufferAttribute(n, 3));
    geometry.setIndex(source.index);
    geometry.computeBoundingBox();
    return geometry;
  }

  private material(info: { kind: string; finish: string }, axis?: THREE.Vector3): THREE.Material {
    if (info.kind !== "printed" || !axis) return this.finishes[info.finish] ?? this.finishes.ink;
    const slot = (info.finish === "orange" ? "accent" : info.finish) as "shell" | "accent" | "ink" | "sage";
    const material = filament(COLORWAYS[0][slot], axis);
    this.prints.push({ material, slot });
    return material;
  }

  private seatPhoneFace(part: Part, face: THREE.Mesh) {
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(face.matrix);
    const body = part.root.children[0] as THREE.Mesh;
    const position = body.geometry.getAttribute("position");
    const v = new THREE.Vector3();
    let front = -Infinity;
    for (let i = 0; i < position.count; i++) front = Math.max(front, v.fromBufferAttribute(position, i).dot(normal));
    const centre = part.box.getCenter(new THREE.Vector3());
    face.position.copy(centre.addScaledVector(normal, front - centre.dot(normal) + 0.08));
    face.updateMatrix();
  }

  private createDots(): THREE.Points {
    const points = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uRatio: { value: this.renderer.getPixelRatio() } },
      vertexShader: `
        attribute vec3 tint; attribute float state; varying vec3 vTint; varying float vState; uniform float uRatio;
        void main() { vTint = tint; vState = state; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = (state > 0.5 ? 26.0 : 9.0) * uRatio; }`,
      fragmentShader: `
        varying vec3 vTint; varying float vState;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0; float w = fwidth(r);
          if (vState > 0.5) {
            float ring = smoothstep(0.48, 0.48 + w, r) * (1.0 - smoothstep(0.80 - w, 0.80, r));
            float core = 1.0 - smoothstep(0.30 - w, 0.30, r);
            vec3 ink = mix(vec3(0.025), mix(vTint, vec3(1.0), 0.25), ring);
            gl_FragColor = vec4(mix(ink, vec3(1.0), core), 1.0 - smoothstep(0.92 - w, 0.92, r));
          } else {
            float disc = 1.0 - smoothstep(0.9 - w, 0.9, r); float rim = smoothstep(0.55, 0.6, r);
            gl_FragColor = vec4(mix(vTint, vec3(0.02, 0.03, 0.025), rim), disc * (vState < -0.5 ? 0.35 : 0.95));
          }
        }`,
    }));
    points.frustumCulled = false;
    points.renderOrder = 10;
    points.visible = false;
    return points;
  }

  // ---- Posing ----

  /** Puts every part, lead and pin where the scrubber and the mode say. */
  private arrange() {
    const wiring = this.mode === "wiring";
    const lowest: { bottom: number; dy: number }[] = [];
    for (const part of this.parts.values()) {
      const k = partProgress(this.explodeNow, part.step, this.steps);
      part.offset.copy(part.explode).multiplyScalar(k);
      lowest.push({ bottom: part.box.min.y, dy: part.offset.y });
    }
    this.lift = groundLift(lowest);
    for (const part of this.parts.values()) {
      part.offset.y += this.lift;
      part.root.position.copy(part.offset);
      part.over.position.copy(part.offset);
      part.root.visible = !(wiring && part.hideInWiring);
      for (const { mesh, own, edges } of part.shells) {
        mesh.material = wiring ? this.ghost : own;
        mesh.castShadow = !wiring && !(own as THREE.Material).transparent;
        mesh.layers.set(wiring || own.transparent ? GLASS : SOLID);
        if (SKIN.has(mesh.name)) mesh.visible = !wiring;
        if (edges) edges.visible = wiring || own.transparent;
      }
    }
    this.rig.visible = wiring || this.explodeNow < 0.02;
    const offsets = new Map<string, THREE.Vector3>();
    for (const item of this.pins) {
      const offset = item.pin.part ? this.parts.get(item.pin.part)!.offset : new THREE.Vector3();
      offsets.set(item.key, offset);
      item.at.set(...item.pin.at).add(offset);
    }
    if (this.rig.visible) for (const mesh of this.wires) mesh.shape(offsets.get(mesh.wire.from)!, offsets.get(mesh.wire.to)!);
    this.dots.visible = wiring;
    if (this.pins.length) {
      const position = this.dots.geometry.getAttribute("position") as THREE.BufferAttribute;
      this.pins.forEach((item, i) => position.setXYZ(i, item.at.x, item.at.y, item.at.z));
      position.needsUpdate = true;
    }
    if (this.highlights.children.length) this.highlights.clear();
  }

  private bounds(): THREE.Box3 {
    if (this.focusBox) return this.focusBox();
    const box = new THREE.Box3();
    for (const part of this.parts.values()) if (part.root.visible) box.union(part.box.clone().translate(part.offset));
    if (this.mode === "wiring") for (const item of this.pins) box.expandByPoint(item.at);
    return box;
  }

  /** Where the camera stands now, including the swing. */
  private get heading() { return this.yaw + this.turn * this.explodeNow; }

  private direction(yaw: number, pitch: number) {
    return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  }

  private angles(look: THREE.Vector3): [number, number] {
    const d = look.clone().normalize();
    const yaw = Math.atan2(d.x, d.z) - this.turn * this.explodeGoal;
    return [yaw + Math.round((this.yaw - yaw) / (2 * Math.PI)) * 2 * Math.PI, Math.asin(d.y)];
  }

  /** Eases the camera so the subject fills the frame. blend = 1 jumps there. Returns how far it still has to go. */
  private fit(blend: number): number {
    const box = this.bounds();
    if (box.isEmpty()) return 0;
    const centre = box.getCenter(new THREE.Vector3());
    const towards = this.direction(this.heading, this.pitch);
    const right = new THREE.Vector3(0, 1, 0).cross(towards).normalize();
    const up = towards.clone().cross(right);
    const tanY = Math.tan(THREE.MathUtils.degToRad(this.eye.fov / 2));
    // Reserve the side gutters only while the corresponding callout cards are visible.
    const gutters = this.mode === "assembly" ? THREE.MathUtils.smoothstep(this.explodeNow, 0.04, 0.24) : 0;
    const roomX = tanY * this.eye.aspect * Math.max(0.3, 1 - (2 * this.margin * gutters) / this.width) * 0.91;
    const roomY = tanY * (this.viewOffsetY ? Math.min(0.86, Math.max(0.5, 1 - 78 / this.height)) : 0.86);
    let distance = 0;
    const corner = new THREE.Vector3();
    // Project individual part boxes. The corners of the combined exploded box are mostly empty.
    const include = (point: THREE.Vector3) => {
      corner.copy(point).sub(centre);
      const depth = corner.dot(towards);
      distance = Math.max(distance, Math.abs(corner.dot(right)) / roomX + depth, Math.abs(corner.dot(up)) / roomY + depth);
    };
    const vertex = new THREE.Vector3();
    const includeBox = (bounds: THREE.Box3, offset?: THREE.Vector3) => {
      for (let i = 0; i < 8; i++) {
        vertex.set(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z);
        if (offset) vertex.add(offset);
        include(vertex);
      }
    };
    if (this.focusBox) includeBox(box);
    else {
      for (const part of this.parts.values()) if (part.root.visible) includeBox(part.box, part.offset);
      if (this.mode === "wiring") for (const item of this.pins) include(item.at);
    }
    const goal = Math.max(95, distance) * this.zoom;
    const gap = Math.abs(goal - this.distance) / goal + this.target.distanceTo(centre) / goal;
    this.distance += (goal - this.distance) * blend;
    this.target.lerp(centre, blend);
    this.place();
    return gap;
  }

  private place() {
    const towards = this.direction(this.heading, this.pitch);
    this.eye.position.copy(this.target).addScaledVector(towards, this.distance);
    if (this.eye.position.y < 6) this.eye.position.y = 6;
    this.eye.lookAt(this.target);
    this.eye.updateMatrixWorld();
  }

  private toScreen(at: THREE.Vector3) {
    const p = at.clone().project(this.eye);
    return { x: (p.x * 0.5 + 0.5) * this.width, y: (0.5 - p.y * 0.5) * this.height, depth: at.distanceTo(this.eye.position) };
  }

  private readonly ray = new THREE.Raycaster();
  private canSee(part: Part, at: THREE.Vector3): boolean {
    const away = at.clone().sub(this.eye.position);
    const far = away.length();
    this.ray.set(this.eye.position, away.divideScalar(far));
    this.ray.far = far - 1.5;
    this.ray.layers.set(SOLID);
    for (const other of this.parts.values()) {
      if (other === part || !other.root.visible) continue;
      const box = other.box.clone().translate(other.offset);
      if (!this.ray.ray.intersectsBox(box)) continue;
      if (this.ray.intersectObjects(other.root.children.filter((child) => child instanceof THREE.Mesh), false).length) return false;
    }
    return true;
  }

  // ---- Drawing ----

  private sizeTargets() {
    const ratio = this.renderer.getPixelRatio() * this.scale;
    const w = Math.max(4, Math.round(this.width * ratio));
    const h = Math.max(4, Math.round(this.height * ratio));
    this.frameTarget.setSize(w, h);
    this.sumTarget.setSize(w, h);
  }

  private wake(redraw = false) {
    if (redraw) this.samples = 0;
    this.settled = false;
    if (!this.raf && this.alive && this.ready && this.shown) { this.clock.update(); this.raf = requestAnimationFrame(this.frame); }
  }

  private readonly frame = (now: number) => {
    this.raf = 0;
    if (!this.alive || !this.shown) return;
    this.clock.update(now);
    const dt = Math.min(0.05, this.clock.getDelta());
    const time = this.options.reducedMotion ? 0 : this.clock.getElapsed();
    const moving = this.animate(dt);
    if (moving) this.samples = 0;
    else if (this.scale < 1) {
      // Downsample only in motion. Never accumulate a soft frame into the final still.
      this.scale = 1;
      this.samples = 0;
      this.slowFrames = 0;
      this.sizeTargets();
    }
    const began = performance.now();
    if (this.samples < this.maxSamples) this.sample();
    this.presentFrame(time);
    if (moving) this.pace(performance.now() - began);
    if (moving || this.samples <= 2) this.options.onMove?.();
    this.canvas.dataset.samples = String(this.samples);
    if (this.samples >= this.maxSamples && !this.settled) { this.settled = true; this.options.onSettle?.(); }
    const alive = !this.options.reducedMotion && (this.screens.length > 0 || this.wires.some((mesh) => mesh.lit));
    if (moving || this.samples < this.maxSamples || alive) this.raf = requestAnimationFrame(this.frame);
  };

  /** Slow graphics chips get a smaller picture and fewer passes. */
  private pace(ms: number) {
    this.slowFrames = ms > 34 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 1);
    if (this.slowFrames > 12 && this.scale === 1 && this.renderer.getPixelRatio() > 1) {
      this.scale = 0.66;
      this.maxSamples = 28;
      this.slowFrames = 0;
      this.sizeTargets();
    }
  }

  private animate(dt: number): boolean {
    const ease = this.options.reducedMotion ? 1 : 1 - Math.exp(-dt * 9);
    let moving = false;
    const step = (now: number, goal: number, epsilon: number) => {
      if (Math.abs(goal - now) < epsilon) return goal;
      moving = true;
      return now + (goal - now) * ease;
    };
    const before = this.explodeNow;
    this.explodeNow = step(this.explodeNow, this.explodeGoal, 0.0008);
    const night = this.night;
    this.night = step(this.night, this.mode === "wiring" ? 1 : 0, 0.004);
    if (before !== this.explodeNow) { this.arrange(); this.options.onExplode?.(this.explodeNow); }
    this.yaw = step(this.yaw, this.yawGoal, 0.0008);
    this.pitch = step(this.pitch, this.pitchGoal, 0.0008);
    this.zoom = step(this.zoom, this.zoomGoal, 0.001);
    if (this.fit(ease) > 0.0015) moving = true;
    return moving || night !== this.night || before !== this.explodeNow;
  }

  /** One lit frame, added to the running average. */
  private sample() {
    const n = this.samples;
    const box = this.bounds();
    const centre = box.getCenter(new THREE.Vector3());
    const reach = Math.max(150, box.getSize(new THREE.Vector3()).length() * 0.62);
    const day = 1 - this.night;
    this.key.intensity = 0.98 + 1.76 * day;
    this.dome.intensity = 0.47 + 0.56 * day;
    this.scene.environmentIntensity = 0.48 + 0.35 * day;

    // A weak fill from the other side of the camera keeps the shaded faces readable.
    this.fill.intensity = 0.2 + 0.27 * day;
    this.fill.target.position.copy(centre);
    this.fill.position.copy(centre).addScaledVector(this.direction(this.heading + 0.55, 0.28), 1000);

    // The key light is a softbox, so sample points across its face. It follows the camera's side of the bench.
    const side = this.heading - 0.82;
    const spread = n ? 0.21 : 0;
    const angle = 2 * Math.PI * halton(n, 3);
    const radius = Math.sqrt(halton(n, 2)) * spread;
    const lamp = new THREE.Vector3(Math.sin(side) * 0.62, 0.92, Math.cos(side) * 0.62).normalize();
    const across = new THREE.Vector3(0, 1, 0).cross(lamp).normalize();
    lamp.addScaledVector(across, Math.cos(angle) * radius).addScaledVector(lamp.clone().cross(across), Math.sin(angle) * radius);
    this.aim(this.key, lamp, centre, reach);
    // The dome stands in for light from the whole room.
    const height = n ? 0.22 + 0.78 * halton(n, 5) : 0.9;
    const turn = n ? 2 * Math.PI * halton(n, 7) : 0.6;
    const flat = Math.sqrt(1 - height * height);
    this.aim(this.dome, new THREE.Vector3(Math.cos(turn) * flat, height, Math.sin(turn) * flat), centre, reach);

    this.camera.copy(this.eye, false);
    this.camera.layers.enable(GLASS);
    if (n) {
      // Projection offsets use CSS pixels. Jitter within a single render-target texel.
      const dx = (halton(n, 2) - 0.5) * this.width / this.frameTarget.width;
      const dy = (halton(n, 3) - 0.5) * this.height / this.frameTarget.height;
      this.camera.setViewOffset(this.width, this.height, dx, this.viewOffsetY + dy, this.width, this.height);
    }
    this.camera.updateMatrixWorld();

    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setRenderTarget(this.frameTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.blend.uniforms.uShare.value = 1 / (n + 1);
    this.quad.material = this.blend;
    this.renderer.setRenderTarget(this.sumTarget);
    this.renderer.render(this.quad, this.quadCamera);
    this.renderer.setRenderTarget(null);
    this.samples = n + 1;
  }

  private aim(light: THREE.DirectionalLight, from: THREE.Vector3, centre: THREE.Vector3, reach: number) {
    light.target.position.copy(centre);
    light.position.copy(centre).addScaledVector(from.normalize(), reach * 2.4);
    light.target.updateMatrixWorld();
    const view = light.shadow.camera;
    if (view.right !== reach) {
      view.left = view.bottom = -reach;
      view.right = view.top = reach;
      view.near = reach * 0.4;
      view.far = reach * 5;
      view.updateProjectionMatrix();
    }
  }

  /** Puts the averaged picture on screen, then draws the live layer over it. */
  private presentFrame(time: number) {
    for (const screen of this.screens) screen.draw(time);
    for (const mesh of this.wires) if (mesh.lit) mesh.tick(time);
    this.show();
  }

  private show() {
    const state = this.dots.geometry.getAttribute("state") as THREE.BufferAttribute | undefined;
    if (state && this.dots.visible) {
      this.pins.forEach(({ key }, i) => state.setX(i, key === this.hovered || this.litPins.has(key) ? 1 : this.litPins.size ? -1 : 0));
      state.needsUpdate = true;
    }
    this.quad.material = this.present;
    this.renderer.setRenderTarget(null);
    this.renderer.clear();
    this.renderer.render(this.quad, this.quadCamera);
    this.renderer.clearDepth();
    // Solid parts write depth only, so live things hide behind them properly.
    const { background } = this.scene;
    this.scene.background = null;
    this.scene.overrideMaterial = this.depthOnly;
    this.eye.layers.set(SOLID);
    this.renderer.render(this.scene, this.eye);
    this.scene.overrideMaterial = null;
    this.scene.background = background;
    this.renderer.render(this.overlay, this.eye);
  }
}
