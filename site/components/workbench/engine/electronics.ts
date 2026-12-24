import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import type { Vec3 } from "@/lib/workbench/types";
import { tune } from "./materials";

type Finishes = Record<string, THREE.MeshPhysicalMaterial>;

/** Places something modelled flat (x right, y up, z out of the face) on a board. */
export function onFace(centre: Vec3, up: Vec3, face: Vec3): THREE.Matrix4 {
  const y = new THREE.Vector3(...up).normalize();
  const z = new THREE.Vector3(...face).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...centre);
}

function placed(matrix: THREE.Matrix4): THREE.Group {
  const group = new THREE.Group();
  group.applyMatrix4(matrix);
  return group;
}

function add(group: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, cast = true) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function drawn(w: number, h: number, scale: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const g = canvas.getContext("2d")!;
  g.scale(scale, scale);
  g.translate(w / 2, h / 2);
  g.textAlign = "center";
  g.textBaseline = "middle";
  draw(g);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const MONO = "ui-monospace, Menlo, 'DejaVu Sans Mono', monospace";
const SANS = "'Helvetica Neue', Arial, 'Liberation Sans', sans-serif";

/** Solder mask with the copper showing through as a slightly lighter shade. */
function mask(g: CanvasRenderingContext2D, w: number, h: number, base: string, copper: string, seed: number) {
  g.fillStyle = base;
  g.fillRect(-w / 2, -h / 2, w, h);
  let state = seed;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  g.strokeStyle = g.fillStyle = copper;
  g.lineCap = g.lineJoin = "round";
  for (let i = 0; i < 26; i++) {
    let x = (random() - 0.5) * w * 0.9;
    let y = (random() - 0.5) * h * 0.9;
    g.lineWidth = random() > 0.8 ? 0.5 : 0.2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 3; k++) {
      const run = (random() - 0.5) * w * 0.5;
      if (k % 2) { x += run; } else { const d = run * 0.35; x += d; y += Math.abs(d) * Math.sign(random() - 0.5) + (k ? 0 : run * 0.6); }
      g.lineTo(x, y);
    }
    g.stroke();
    g.beginPath();
    g.arc(x, y, 0.32, 0, 7);
    g.fill();
  }
}

// Use the same artwork for the relief and colour so even very fine tracks
// catch a moving strip light without adding a mesh per conductor.
function lacquer(map: THREE.CanvasTexture) {
  return tune(new THREE.MeshPhysicalMaterial({
    map, bumpMap: map, bumpScale: 0.045, roughness: 0.34, clearcoat: 0.65, clearcoatRoughness: 0.18,
  }));
}

/** A USB-C socket: rolled steel shell, dark cavity and the contact tongue. Opens towards +y. */
export function usbSocket(finishes: Finishes): THREE.Group {
  const group = new THREE.Group();
  const outline = (w: number, h: number) => {
    const r = h / 2;
    const shape = new THREE.Shape();
    shape.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
    shape.absarc(-w / 2 + r, 0, r, Math.PI / 2, 1.5 * Math.PI, false);
    return shape;
  };
  const shell = outline(8.94, 3.2);
  shell.holes.push(outline(8.34, 2.6));
  const wall = new THREE.ExtrudeGeometry(shell, { depth: 7.3, bevelEnabled: false, curveSegments: 14 });
  const back = new THREE.ExtrudeGeometry(outline(8.5, 2.8), { depth: 1, bevelEnabled: false, curveSegments: 14 });
  for (const geometry of [wall, back]) geometry.rotateX(-Math.PI / 2);
  add(group, wall, finishes.steel, 0, -3.65, 0);
  add(group, back, finishes.ink, 0, -3.5, 0);
  add(group, new THREE.BoxGeometry(6.7, 5, 0.7), finishes.ink, 0, 0.6, 0);
  for (let i = 0; i < 12; i++) add(group, new THREE.BoxGeometry(0.25, 3.4, 0.06), finishes.gold, (i - 5.5) * 0.5, 1.2, 0.37, false);
  return group;
}

/** The face of a Seeed XIAO: solder mask, silkscreen, plated pads, shield, buttons and USB-C. */
export function xiaoFace(chip: "S3" | "C3", matrix: THREE.Matrix4, finishes: Finishes, halfWidth = 7.62): THREE.Group {
  const group = placed(matrix);
  const left = ["D0", "D1", "D2", "D3", "D4", "D5", "D6"];
  const right = ["5V", "GND", "3V3", "D10", "D9", "D8", "D7"];
  const texture = drawn(17.6, 20.8, 48, (g) => {
    mask(g, 17.6, 20.8, "#0c191c", "#39504a", chip === "S3" ? 41 : 97);
    g.fillStyle = "#eef2ee";
    g.font = `600 1.05px ${MONO}`;
    for (let i = 0; i < 7; i++) {
      const y = -7.62 + i * 2.54;
      g.textAlign = "left";
      g.fillText(left[i], -6.35, y);
      g.textAlign = "right";
      g.fillText(right[i], 6.35, y);
    }
  });
  add(group, new THREE.PlaneGeometry(17.6, 20.8), lacquer(texture), 0, 0, 0.03, false);
  const pad = new THREE.CylinderGeometry(0.88, 0.88, 0.1, 24).rotateX(Math.PI / 2);
  const hole = new THREE.CircleGeometry(0.45, 20);
  const edge = new THREE.BoxGeometry(0.9, 1.5, 0.1);
  for (let i = 0; i < 7; i++) for (const side of [-1, 1]) {
    const y = 7.62 - i * 2.54;
    add(group, pad, finishes.gold, side * halfWidth, y, 0.06, false);
    if (halfWidth < 8) add(group, edge, finishes.gold, side * 8.42, y, 0.06, false);
    add(group, hole, finishes.ink, side * halfWidth, y, 0.12, false);
  }
  const marking = drawn(12, 10, 40, (g) => {
    const metal = g.createLinearGradient(-6, -5, 6, 5);
    metal.addColorStop(0, "#cfd4d6"); metal.addColorStop(1, "#b9bfc2");
    g.fillStyle = metal;
    g.fillRect(-6, -5, 12, 10);
    g.strokeStyle = "#959c9f"; g.lineWidth = 0.12; g.strokeRect(-5.6, -4.6, 11.2, 9.2);
    g.fillStyle = "#3f474a";
    g.font = `700 1.9px ${SANS}`; g.fillText("XIAO", 0, -1.9);
    g.font = `600 1.25px ${SANS}`; g.fillText(chip === "S3" ? "ESP32S3" : "ESP32C3", 0, 0.2);
    g.font = `500 0.8px ${MONO}`; g.fillText("Wi-Fi  Bluetooth", 0, 2.4);
  });
  add(group, new RoundedBoxGeometry(12.1, 10.1, 1.9, 3, 0.35), finishes.steel, 0, -3.6, 1.02);
  add(group, new THREE.PlaneGeometry(11.3, 9.3), tune(new THREE.MeshPhysicalMaterial({ map: marking, roughness: 0.27, metalness: 0.88 })), 0, -3.6, 1.985, false);
  const cap = new THREE.BoxGeometry(1, 0.5, 0.45);
  for (const [x, y] of [[-2.2, 3.4], [-0.6, 3.4], [1.1, 3.4], [2.6, 3.4], [-3.2, 2.5], [3.3, 2.5]]) add(group, cap, finishes.sand, x, y, 0.25);
  for (const x of [-5.6, 5.6]) {
    add(group, new RoundedBoxGeometry(1.7, 2.6, 0.7, 2, 0.12), finishes.steel, x, 4.5 + 4.6, 0.38);
    add(group, new THREE.CylinderGeometry(0.42, 0.42, 0.35, 20).rotateX(Math.PI / 2), finishes.white, x, 9.1, 0.85);
  }
  add(group, new THREE.BoxGeometry(0.9, 0.5, 0.4), finishes.cyan, 4.4, 6.4, 0.22, false);
  const usb = usbSocket(finishes);
  usb.position.set(0, 8.1, 1.68);
  group.add(usb);
  return group;
}

/** Silkscreened rear or front of a breakout board. */
export function boardFace(matrix: THREE.Matrix4, w: number, h: number, mask_: { base: string; copper: string; seed: number }, title: string, lines: string[]): THREE.Group {
  const group = placed(matrix);
  const texture = drawn(w, h, 28, (g) => {
    mask(g, w, h, mask_.base, mask_.copper, mask_.seed);
    g.fillStyle = "#eef2ee";
    g.font = `700 ${Math.min(2.4, w / 12)}px ${SANS}`;
    g.fillText(title, 0, -h * 0.12);
    g.font = `500 ${Math.min(1.5, w / 19)}px ${MONO}`;
    lines.forEach((line, i) => g.fillText(line, 0, h * 0.06 + i * 2.2));
  });
  add(group, new THREE.PlaneGeometry(w, h), lacquer(texture), 0, 0, 0.04, false);
  return group;
}

/** A row of soldered header pins along x. */
export function pinRow(matrix: THREE.Matrix4, count: number, pitch: number, labels: readonly string[], finishes: Finishes): THREE.Group {
  const group = placed(matrix);
  add(group, new RoundedBoxGeometry(count * pitch, 2.4, 1.4, 2, 0.15), finishes.ink, 0, 0, 0.7);
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * pitch;
    add(group, new THREE.BoxGeometry(0.64, 0.64, 3.2), finishes.gold, x, 0, 1.7);
  }
  const strip = drawn(count * pitch, 2, 40, (g) => {
    g.fillStyle = "#eef2ee";
    g.font = `600 1.15px ${MONO}`;
    labels.forEach((label, i) => g.fillText(label, (i - (count - 1) / 2) * pitch, 0));
  });
  add(group, new THREE.PlaneGeometry(count * pitch, 2), tune(new THREE.MeshPhysicalMaterial({ map: strip, transparent: true, roughness: 0.5 })), 0, 2.5, 0.07, false);
  return group;
}

/** A 4-pin JST-SH (STEMMA QT) socket. `out` is +1 or -1: which way along x the cable leaves. */
export function qtSocket(matrix: THREE.Matrix4, out: 1 | -1, finishes: Finishes): THREE.Group {
  const group = placed(matrix);
  add(group, new RoundedBoxGeometry(4.25, 6, 2.9, 2, 0.2), finishes.ink, -out * 1.2, 0, 1.45);
  add(group, new RoundedBoxGeometry(3.4, 4.6, 1.9, 2, 0.15), finishes.cream, out * 0.9, 0, 1.5);
  for (let i = 0; i < 4; i++) add(group, new THREE.BoxGeometry(0.9, 0.35, 0.2), finishes.steel, -out * 3.6, i - 1.5, 0.12, false);
  return group;
}

/** An MX-style key switch: clip-in lower housing, flange, tapered top, cross stem and two copper legs. */
export function mxSwitch(x: number, z: number, legs: Vec3[], finishes: Finishes): THREE.Group {
  const group = new THREE.Group();
  add(group, new RoundedBoxGeometry(13.9, 5, 13.9, 3, 0.5), finishes.graphite, x, 20.5, z);
  add(group, new RoundedBoxGeometry(15.6, 1.1, 15.6, 3, 0.4), finishes.ink, x, 23.5, z);
  const taper = new THREE.CylinderGeometry(7.55, 9.9, 5, 4, 1).rotateY(Math.PI / 4).toNonIndexed();
  taper.computeVertexNormals();
  add(group, taper, finishes.ink, x, 26.4, z);
  add(group, new RoundedBoxGeometry(7.2, 0.9, 5.6, 3, 0.3), finishes.graphite, x, 29.1, z);
  add(group, new THREE.BoxGeometry(4, 3.6, 1.2), finishes.servo, x, 30.4, z);
  add(group, new THREE.BoxGeometry(1.2, 3.6, 4), finishes.servo, x, 30.4, z);
  add(group, new THREE.CylinderGeometry(1.9, 1.9, 3, 24), finishes.graphite, x, 16.6, z);
  for (const [px, py, pz] of legs) add(group, new THREE.BoxGeometry(1.1, 3.6, 0.3), finishes.copper, px, py + 1.7, pz);
  return group;
}

/** Bench-side parts that aren't in the printed kit. */
export function dcJack(finishes: Finishes): THREE.Group {
  const group = new THREE.Group();
  const green = tune(new THREE.MeshPhysicalMaterial({ color: "#1c7f4b", roughness: 0.45 }));
  add(group, new RoundedBoxGeometry(14, 11, 10, 3, 0.6), green, 0, 5.5, -66);
  add(group, new RoundedBoxGeometry(14, 11.5, 11, 3, 0.8), finishes.ink, 0, 5.75, -76);
  add(group, new THREE.CylinderGeometry(4.4, 4.4, 5, 36, 1, true).rotateX(Math.PI / 2), finishes.steel, 0, 6, -83);
  add(group, new THREE.CylinderGeometry(1.05, 1.05, 6, 20).rotateX(Math.PI / 2), finishes.steel, 0, 6, -82);
  for (const x of [-3.4, 3.4]) {
    add(group, new THREE.CylinderGeometry(1.9, 1.9, 0.7, 28), finishes.steel, x, 11.1, -66);
    add(group, new THREE.BoxGeometry(3, 0.2, 0.55), finishes.ink, x, 11.42, -66, false).rotation.y = 0.5;
    add(group, new THREE.BoxGeometry(3.6, 3.4, 0.3), finishes.ink, x, 5.4, -60.9, false);
  }
  const marks = drawn(14, 4, 40, (g) => { g.fillStyle = "#f4f7f4"; g.font = `700 3.2px ${SANS}`; g.fillText("−", -3.4, 0); g.fillText("+", 3.4, 0); });
  add(group, new THREE.PlaneGeometry(14, 4).rotateX(-Math.PI / 2), tune(new THREE.MeshPhysicalMaterial({ map: marks, transparent: true })), 0, 11.06, -62.9, false);
  return group;
}

export function splice(centre: Vec3, color: string): THREE.Group {
  const group = new THREE.Group();
  const sleeve = tune(new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.4 }));
  add(group, new THREE.CapsuleGeometry(2.3, 6.4, 6, 20).rotateX(Math.PI / 2), sleeve, ...centre);
  return group;
}

export function diode(centre: THREE.Vector3, along: THREE.Vector3, finishes: Finishes): THREE.Group {
  const group = new THREE.Group();
  group.position.copy(centre);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along);
  add(group, new THREE.CylinderGeometry(1.35, 1.35, 4.6, 24), finishes.ink, 0, 0, 0);
  add(group, new THREE.CylinderGeometry(1.4, 1.4, 0.8, 24), finishes.steel, 0, 1.4, 0);
  return group;
}

export function usbAdapter(ports: Vec3[], finishes: Finishes): THREE.Group {
  const group = new THREE.Group();
  const [x, y, z] = [0, ports[0][1], ports[0][2] - 27];
  add(group, new RoundedBoxGeometry(44, 28, 40, 6, 5), finishes.white, x, 14, z);
  add(group, new RoundedBoxGeometry(34, 15, 1, 3, 0.4), finishes.ink, x, y, z + 20);
  for (const port of ports) {
    add(group, new RoundedBoxGeometry(11.6, 6, 13, 4, 2.4), finishes.white, port[0], port[1], port[2] + 1);
    add(group, new RoundedBoxGeometry(8.3, 2.5, 7, 3, 1.1), finishes.steel, port[0], port[1], port[2] - 6);
  }
  return group;
}
