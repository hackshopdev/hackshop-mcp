import * as THREE from "three";

import type { Vec3, Wire } from "@/lib/workbench/types";
import { tune } from "./materials";

const RADIUS = { track: 0.2, thin: 0.6, thick: 0.95, cord: 1.6 };

export function wireRadius(wire: Wire): number {
  if (wire.kind === "track") return RADIUS.track;
  if (wire.signal === "USB-C") return RADIUS.cord;
  return wire.gauge === "20 AWG" ? RADIUS.thick : RADIUS.thin;
}

const VERTEX = `
  uniform float uInflate; varying float vU; varying vec3 vN; varying vec3 vV;
  void main() {
    vec4 p = modelViewMatrix * vec4(position + normal * uInflate, 1.0);
    vU = uv.x; vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p;
  }`;

// Tube UVs follow arc length. A soft, asymmetric pulse crosses the UV seam
// continuously, with a longer tail behind the bright leading edge.
const PULSE = `
  uniform vec3 uGlow; uniform float uTime; uniform float uLength; uniform float uDirection; uniform float uAlpha;
  varying float vU; varying vec3 vN; varying vec3 vV;
  float pulse(float dir) {
    float cycles = clamp(uLength / 46.0, 1.0, 4.0);
    float phase = fract(dir * vU * cycles - uTime * 0.74 + 0.5) - 0.5;
    float width = phase < 0.0 ? 0.17 : 0.064;
    float r = phase / width;
    return exp(-r * r);
  }
  float signalLevel() {
    return uDirection == 0.0 ? max(pulse(1.0), pulse(-1.0)) : pulse(uDirection);
  }
  float facing() { return abs(dot(normalize(vN), normalize(vV))); }
`;
const CORE = PULSE + `
  void main() {
    float b = signalLevel();
    vec3 body = uGlow * (0.72 + 0.26 * facing());
    gl_FragColor = vec4(mix(body, vec3(1.0), b * 0.96), uAlpha * (0.92 + 0.08 * b));
  }`;
const HALO = PULSE + `
  void main() {
    float f = pow(facing(), 3.5);
    gl_FragColor = vec4(uGlow * f * (0.14 + 0.66 * signalLevel()) * uAlpha, 1.0);
  }`;

export class WireMesh {
  readonly solid: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  /** Drawn after the scene, over the top: lit core, halo, and a faint copy that shows through parts. */
  readonly light = new THREE.Group();
  readonly bounds = new THREE.Box3();
  curve = new THREE.CatmullRomCurve3();
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly color: THREE.Color;

  constructor(readonly wire: Wire, private readonly from: Vec3, private readonly to: Vec3) {
    this.color = new THREE.Color(wire.color);
    this.solid = new THREE.Mesh(new THREE.BufferGeometry(), tune(new THREE.MeshPhysicalMaterial({
      color: this.color, roughness: wire.kind === "track" ? 0.2 : 0.4, metalness: wire.kind === "track" ? 0.82 : 0, clearcoat: 0.42, clearcoatRoughness: 0.24,
    })));
    this.solid.castShadow = this.solid.receiveShadow = wire.kind !== "track";
    this.uniforms = {
      uGlow: { value: new THREE.Color(wire.glow ?? wire.color).convertLinearToSRGB() },
      uTime: { value: 0 }, uLength: { value: 100 }, uDirection: { value: { forward: 1, back: -1, both: 0 }[wire.flow] },
    };
    const radius = wireRadius(wire);
    const layer = (fragmentShader: string, inflate: number, alpha: number, depthTest: boolean, additive: boolean, order: number) => {
      const mesh = new THREE.Mesh(this.solid.geometry, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader: VERTEX, fragmentShader, uniforms: { ...this.uniforms, uInflate: { value: inflate }, uAlpha: { value: alpha } },
      }));
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      this.light.add(mesh);
    };
    const core = wire.kind === "track" ? 0.28 : 0.18;
    layer(HALO, wire.kind === "track" ? 1.1 : Math.max(3.1, radius * 2.6), 0.8, false, true, 1);
    layer(CORE, core, 0.68, false, false, 2);
    layer(CORE, core, 1, true, false, 3);
    this.light.visible = false;
  }

  /** Redraws the lead between where its two ends are now. */
  shape(fromOffset: THREE.Vector3, toOffset: THREE.Vector3) {
    const points = [this.from, ...this.wire.via, this.to].map((p, i, all) => {
      const u = i / (all.length - 1);
      return new THREE.Vector3(...p).add(fromOffset.clone().lerp(toOffset, u));
    });
    this.curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
    const length = this.curve.getLength();
    const geometry = new THREE.TubeGeometry(this.curve, Math.min(260, Math.max(48, Math.round(length * 1.1))), wireRadius(this.wire), 10, false);
    this.solid.geometry.dispose();
    this.solid.geometry = geometry;
    for (const mesh of this.light.children) (mesh as THREE.Mesh).geometry = geometry;
    this.uniforms.uLength.value = length;
    this.bounds.setFromPoints(points);
  }

  set lit(on: boolean) { this.light.visible = on; }
  get lit() { return this.light.visible; }

  /** Unselected leads step back while one is lit. */
  dim(on: boolean) { this.solid.material.color.copy(this.color).multiplyScalar(on ? 0.3 : 1); }

  tick(time: number) { this.uniforms.uTime.value = time; }

  dispose() {
    this.solid.geometry.dispose();
    this.solid.material.dispose();
    for (const mesh of this.light.children) ((mesh as THREE.Mesh).material as THREE.Material).dispose();
  }
}
