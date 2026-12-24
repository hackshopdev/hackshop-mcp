import * as THREE from "three";

import { drawn } from "./electronics";

export type ScreenKind = "eyes" | "gauge";
const W = 128;
const H = 64;

function eyes(g: CanvasRenderingContext2D, time: number) {
  const beat = time % 5.2;
  const blink = beat > 4.9 ? Math.abs(Math.cos(((beat - 4.9) / 0.3) * Math.PI)) : 1;
  const look = Math.sin(time * 0.55);
  const glance = 7 * (THREE.MathUtils.smoothstep(look, 0.46, 0.64) - THREE.MathUtils.smoothstep(-look, 0.66, 0.84));
  // Negative capture times lead into the awake pose at zero.
  const h = Math.max(3, 34 * blink * THREE.MathUtils.smoothstep(time, -0.42, 0));
  g.fillStyle = "#fff";
  for (const x of [38, 90]) {
    g.beginPath();
    g.roundRect(x - 13 + glance, 32 - h / 2, 26, h, Math.min(10, h / 2));
    g.fill();
  }
  if (h > 20) {
    g.fillStyle = "#000";
    for (const x of [38, 90]) { g.beginPath(); g.arc(x + 5 + glance * 1.3, 25, 4 * THREE.MathUtils.smoothstep(h, 20, 29), 0, 7); g.fill(); }
  }
}

function gauge(g: CanvasRenderingContext2D, time: number) {
  const ppm = 612 + Math.round(Math.sin(time * 0.35) * 4);
  // The glass sits behind a 4 mm face, so keep clear of the edges: from the side the window hides them.
  const left = 20;
  const span = 92;
  const along = (value: number) => Math.round(((value - 400) / 1600) * span);
  g.fillStyle = "#fff";
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  g.font = "700 32px 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";
  g.fillText(String(ppm), left - 1, 33);
  g.font = "700 11px 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";
  g.fillText("ppm", 80, 20);
  g.fillText("CO2", 80, 33);
  g.strokeStyle = "#fff";
  g.lineWidth = 1;
  g.strokeRect(left + 0.5, 40.5, span + 5, 9);
  g.fillRect(left + 3, 43, along(ppm), 5);
  for (const mark of [800, 1200]) g.fillRect(left + 3 + along(mark), 52, 1, 4);
}

/** A 128 x 64 OLED: real pixels with real gaps, plus the glow they throw on the glass. */
export class Screen {
  readonly group = new THREE.Group();
  private readonly canvas = document.createElement("canvas");
  private readonly texture: THREE.CanvasTexture;
  private readonly halo: THREE.CanvasTexture;
  private readonly soft = document.createElement("canvas");
  private last = Number.NaN;

  constructor(private readonly kind: ScreenKind, width: number, matrix: THREE.Matrix4) {
    this.canvas.width = W;
    this.canvas.height = H;
    this.soft.width = W;
    this.soft.height = H;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.halo = new THREE.CanvasTexture(this.soft);
    const vertexShader = "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uMap: { value: this.texture } }, vertexShader,
      fragmentShader: `
        uniform sampler2D uMap; varying vec2 vUv;
        void main() {
          vec2 p = vUv * vec2(${W}.0, ${H}.0); vec2 cell = abs(fract(p) - 0.5);
          float fine = 1.0 - smoothstep(0.2, 0.6, max(fwidth(p.x), fwidth(p.y)));
          float sharp = texture2D(uMap, (floor(p) + 0.5) / vec2(${W}.0, ${H}.0)).r;
          float on = mix(texture2D(uMap, vUv).r, sharp * (1.0 - smoothstep(0.36, 0.48, max(cell.x, cell.y))), fine);
          gl_FragColor = vec4(vec3(0.86, 0.95, 1.0), on);
        }`,
    }));
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.35, width * 0.85), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uMap: { value: this.halo } }, vertexShader,
      fragmentShader: "uniform sampler2D uMap; varying vec2 vUv; void main() { gl_FragColor = vec4(vec3(0.5, 0.72, 1.0) * texture2D(uMap, vUv).r * 0.61, 1.0); }",
    }));
    glow.position.z = 0.02;
    this.group.add(panel, glow);
    this.group.applyMatrix4(matrix);
    this.draw(0);
  }

  /** Smooth eyelid motion without constantly uploading a static gauge. */
  draw(time: number) {
    const frame = Math.floor(time * (this.kind === "eyes" ? 60 : 12));
    if (frame === this.last) return;
    this.last = frame;
    const g = this.canvas.getContext("2d")!;
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, H);
    (this.kind === "eyes" ? eyes : gauge)(g, time);
    const s = this.soft.getContext("2d")!;
    s.fillStyle = "#000";
    s.fillRect(0, 0, W, H);
    s.filter = "blur(7px)";
    s.drawImage(this.canvas, W * 0.13, H * 0.205, W * 0.74, H * 0.59);
    s.filter = "none";
    this.texture.needsUpdate = true;
    this.halo.needsUpdate = true;
  }
}

/** Lock screen for the phone on the dock: big clock, charging ring. */
export function phoneScreen(w: number, h: number): THREE.CanvasTexture {
  return drawn(w, h, 14, (g) => {
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, 9.5);
    g.clip();
    const sky = g.createLinearGradient(0, -h / 2, 0, h / 2);
    sky.addColorStop(0, "#0d1720"); sky.addColorStop(0.5, "#16402f"); sky.addColorStop(0.78, "#c4510a"); sky.addColorStop(1, "#ffb066");
    g.fillStyle = sky;
    g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = "#04080a";
    g.beginPath(); g.roundRect(-9.5, -h / 2 + 3.4, 19, 5.6, 2.8); g.fill();
    g.fillStyle = "#ffffff";
    g.font = "500 4px 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";
    g.fillText("Tuesday, December 22", 0, -h / 2 + 18);
    g.font = "600 21px 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";
    g.fillText("9:41", 0, -h / 2 + 32);
    g.lineCap = "round";
    g.lineWidth = 2.2;
    g.strokeStyle = "rgba(255,255,255,.22)";
    g.beginPath(); g.arc(0, 14, 15, 0, 7); g.stroke();
    g.strokeStyle = "#7df29b";
    g.beginPath(); g.arc(0, 14, 15, -Math.PI / 2, Math.PI * 0.96); g.stroke();
    g.font = "600 7px 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";
    g.fillText("74%", 0, 14.4);
    g.font = "500 3.4px 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";
    g.fillText("Charging", 0, 36);
    g.fillRect(-12, h / 2 - 4, 24, 0.9);
  });
}
