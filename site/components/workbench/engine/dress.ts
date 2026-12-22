import * as THREE from "three";

import type { Kit, Vec3 } from "@/lib/workbench/types";
import { boardFace, dcJack, diode, drawn, onFace, pinRow, qtSocket, splice, mxSwitch, usbAdapter, xiaoFace } from "./electronics";
import { tune } from "./materials";
import { phoneScreen, Screen } from "./screens";
import type { WireMesh } from "./wires";

type Finishes = Record<string, THREE.MeshPhysicalMaterial>;

export interface Dressing {
  /** Detail models, by the part they ride on. */
  details: { part: string; object: THREE.Object3D }[];
  /** Plain CAD blocks the details replace. */
  hide: string[];
  screens: { part: string; screen: Screen }[];
  /** Things on the bench beside the kit: supplies and splices. Shown with the wires. */
  bench: THREE.Object3D[];
}

const S = Math.sin(Math.PI / 18);
const C = Math.cos(Math.PI / 18);
const UP: Vec3 = [0, 1, 0];
const Z: Vec3 = [0, 0, 1];

const rounded = (w: number, h: number, r: number) => {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -h / 2);
  for (const [x, y, from] of [[w / 2 - r, -h / 2 + r, -0.5], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 0.5], [-w / 2 + r, -h / 2 + r, 1]]) shape.absarc(x, y, r, from * Math.PI, (from + 0.5) * Math.PI, false);
  return shape;
};

/** A flat pane with round corners, mapped edge to edge like a plane. */
function roundedPane(w: number, h: number, r: number) {
  const pane = new THREE.ShapeGeometry(rounded(w, h, r), 12);
  const at = pane.getAttribute("position");
  const uv = pane.getAttribute("uv");
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / w + 0.5, at.getY(i) / h + 0.5);
  return pane;
}

/** A thin band around an upright capsule-shaped case, standing proud by `out`. */
function capsuleBand(w: number, d: number, tall: number, out: number) {
  const band = new THREE.ExtrudeGeometry(rounded(w + 2 * out, d + 2 * out, d * 0.42), { depth: tall, bevelEnabled: false, curveSegments: 24 });
  return band.rotateX(-Math.PI / 2);
}

/** Adds the electronics the CAD only blocks out. Every size here is the real part's; exact chip layout is drawn from photos. */
export function dress(kit: Kit, finishes: Finishes, wires: WireMesh[]): Dressing {
  const out: Dressing = { details: [], hide: [], screens: [], bench: [] };
  const black = { base: "#14181b", copper: "#1d2428" };
  if (kit.slug === "kippo-a03") {
    out.hide.push("E_xiao_usb", "E_xiao_can");
    out.details.push({ part: "E_xiao", object: xiaoFace("S3", onFace([0, 6, 16], [-1, 0, 0], UP), finishes) });
    out.details.push({ part: "E_oled_pcb", object: boardFace(onFace([0, 89.5, 28.38], UP, [0, 0, -1]), 42.6, 37.2, { base: "#123c86", copper: "#1a4b9d", seed: 7 }, "1.54inch OLED", ["128x64  SSD1309", "SPI  3.3V"]) });
    out.details.push({ part: "E_oled_pcb", object: pinRow(onFace([0, 74, 28.38], UP, [0, 0, -1]), 7, 2.54, ["RST", "DC", "CS", "CLK", "DIN", "GND", "VCC"], finishes) });
    out.screens.push({ part: "E_oled_glass", screen: new Screen("eyes", 35, onFace([0, 90.6, 31.76], UP, Z)) });
    out.bench.push(dcJack(finishes), splice([13, 8, -19], "#c7382e"), splice([-13, 8, -19], "#26292b"));
    const logic = wires.find((item) => item.wire.inline);
    if (logic) {
      const at = new THREE.Vector3(...logic.wire.inline!.at);
      let best = 0;
      for (let i = 0; i <= 100; i++) if (logic.curve.getPointAt(i / 100).distanceTo(at) < logic.curve.getPointAt(best).distanceTo(at)) best = i / 100;
      out.bench.push(diode(logic.curve.getPointAt(best), logic.curve.getTangentAt(best), finishes));
    }
  }
  if (kit.slug === "co2-pod") {
    const lean: Vec3 = [0, S, C];
    const back: Vec3 = [0, -S, -C];
    const tall: Vec3 = [0, C, -S];
    out.hide.push("E_xiao_usb", "E_xiao_can");
    out.details.push({ part: "E_xiao_pcb", object: xiaoFace("C3", onFace([0, 7.5, -10.35], [0, -S, -C], [0, C, -S]), finishes) });
    out.details.push({ part: "E_oled_pcb", object: boardFace(onFace([0, 42.1, 8.3], tall, back), 26, 27, { ...black, seed: 23 }, "0.96\" OLED", ["128x64", "I2C 0x3D"]) });
    for (const side of [-1, 1] as const) out.details.push({ part: "E_oled_pcb", object: qtSocket(onFace([side * 11.6, 42.1, 8.3], tall, back), side === 1 ? -1 : 1, finishes) });
    out.details.push({ part: "E_scd_pcb", object: qtSocket(onFace([10.4, 37.5, -23.2], tall, back), -1, finishes) });
    out.details.push({ part: "E_scd_pcb", object: qtSocket(onFace([-10.4, 37.5, -23.2], tall, back), 1, finishes) });
    out.screens.push({ part: "E_oled_glass", screen: new Screen("gauge", 21.7, onFace([0, 44.3, 11.5], tall, lean)) });
  }
  if (kit.slug === "macro-pad") {
    out.hide.push("E_xiao_usb", "E_xiao_can");
    out.details.push({ part: "E_xiao_pcb", object: xiaoFace("C3", onFace([0, 5.2, -26.25], [0, 0, -1], UP), finishes) });
    for (let n = 0; n < 4; n++) {
      const legs = kit.modules.find((module) => module.id === `sw${n + 1}`)!.pins.map((pin) => pin.at);
      out.hide.push(`E_switch${n}`);
      out.details.push({ part: `E_switch${n}`, object: mxSwitch(n % 2 ? 9.5 : -9.5, n < 2 ? 20.6 : 1.6, legs, finishes) });
    }
  }
  if (kit.slug === "voice-assistant") {
    const silk = drawn(83.6, 34, 24, (g) => {
      g.strokeStyle = g.fillStyle = "#f1f4f0";
      g.font = "700 3.9px 'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";
      g.fillText("reSpeaker Lite", -15.4, 2.6);
      g.font = "500 2px ui-monospace, Menlo, 'DejaVu Sans Mono', monospace";
      g.fillText("XMOS XU316  +  XIAO ESP32S3", -14, 6.2);
      g.fillText("MIC 1", -35, 5.2);
      g.fillText("MIC 2", 35, 5.2);
      g.lineWidth = 0.3;
      for (const x of [-35, 35]) { g.beginPath(); g.arc(x, 0, 3.1, 0, 7); g.stroke(); }
      g.strokeRect(-40.6, -15.8, 81.2, 31.6);
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(83.6, 34), tune(new THREE.MeshPhysicalMaterial({ map: silk, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1 })));
    face.applyMatrix4(onFace([0, 92.54, 0], [0, 0, -1], UP));
    face.receiveShadow = true;
    out.details.push({ part: "board", object: face });
  }
  if (kit.slug === "magsafe-dock") {
    const ports = kit.modules.find((module) => module.id === "adapter")!.pins.map((pin) => pin.at);
    out.bench.push(usbAdapter(ports, finishes));
    const s = Math.sin(Math.PI / 10);
    const c = Math.cos(Math.PI / 10);
    const face = new THREE.Mesh(
      roundedPane(67.6, 145.6, 9.5),
      new THREE.MeshPhysicalMaterial({ color: "#000", roughness: 0.08, clearcoat: 1, emissive: "#fff", emissiveIntensity: 0.85, emissiveMap: phoneScreen(67.6, 145.6), alphaMap: null }),
    );
    face.applyMatrix4(onFace([0, 0, 0], [0, c, -s], [0, s, c]));
    face.name = "phone-face";
    out.details.push({ part: "X_phone", object: face });
    // The earbuds case: a lid seam all the way round and a charging light.
    const seam = new THREE.Mesh(capsuleBand(60.6, 21.6, 0.45, 0.07), finishes.ink);
    seam.position.set(0, 36.4, 40);
    const light = new THREE.Mesh(new THREE.CircleGeometry(0.75, 20), new THREE.MeshBasicMaterial({ color: "#7df29b" }));
    light.position.set(0, 31.2, 50.86);
    for (const object of [seam, light]) { object.name = "case-detail"; out.details.push({ part: "X_airpods", object }); }
  }
  return out;
}
