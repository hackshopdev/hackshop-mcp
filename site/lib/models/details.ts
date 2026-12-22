import * as THREE from "three";
import { insideLoop, outlinePoints } from "./outline";
import { partMarking, seededRandom } from "./textures";
import type { BoardModel, ModelPart } from "./types";

// Small things that make a circuit board read as a real one: rows of chip
// resistors and capacitors, the board name in silkscreen and part numbers on
// the chips. They are children of the part they sit on, so they move, dim and
// select with it. They never sit under or inside another part of the model.

type MakeMarking = (text: string, ink: string, dot?: boolean) => THREE.Texture | null;

interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Width over height of a marking with this text, for the canvas and the plane alike. */
export function markingAspect(text: string): number {
  return Math.max(1.2, 0.3 + text.length * 0.56);
}

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** Footprints of everything that is close to one face of the board. */
function blockedOn(pcb: ModelPart, model: BoardModel, side: 1 | -1, clearance: number): Rect[] {
  const surface = pcb.position[2] + (side * pcb.size[2]) / 2;
  const rects: Rect[] = [];
  for (const part of model.parts) {
    if (part === pcb || part.external || part.stl || part.kind === "cable") continue;
    // Hollow case halves surround the board rather than sit on it.
    if (part.hollow) continue;
    const near = (part.position[2] - surface) * side - part.size[2] / 2;
    const far = near + part.size[2];
    if (near > clearance || far < 0.05) continue;
    const x = part.position[0] - pcb.position[0];
    const y = part.position[1] - pcb.position[1];
    const gap = 0.7;
    rects.push({
      x0: x - part.size[0] / 2 - gap,
      x1: x + part.size[0] / 2 + gap,
      y0: y - part.size[1] / 2 - gap,
      y1: y + part.size[1] / 2 + gap,
    });
  }
  for (const cutout of pcb.cutouts ?? []) {
    const [ox, oy] = cutout.offset ?? [0, 0];
    const half = cutout.size[0] / 2 + 1.6;
    rects.push({ x0: ox - half, x1: ox + half, y0: oy - half, y1: oy + half });
  }
  return rects;
}

function insideBoard(pcb: ModelPart, rect: Rect, margin: number): boolean {
  if (pcb.outline) {
    const loop = outlinePoints(pcb, pcb.radius ?? 0.6, margin);
    return [rect.x0, rect.x1].every((x) => [rect.y0, rect.y1].every((y) => insideLoop(loop, x, y)));
  }
  const hw = pcb.size[0] / 2 - margin;
  const hh = pcb.size[1] / 2 - margin;
  if (pcb.shape === "cylinder") {
    const x = Math.max(Math.abs(rect.x0), Math.abs(rect.x1));
    const y = Math.max(Math.abs(rect.y0), Math.abs(rect.y1));
    return Math.hypot(x, y) < Math.min(hw, hh);
  }
  if (rect.x0 < -hw || rect.x1 > hw || rect.y0 < -hh || rect.y1 > hh) return false;
  // Stay out of rounded corners.
  const r = Math.max(0, (pcb.radius ?? 0.6) - margin);
  const x = Math.max(Math.abs(rect.x0), Math.abs(rect.x1)) - (hw - r);
  const y = Math.max(Math.abs(rect.y0), Math.abs(rect.y1)) - (hh - r);
  return x <= 0 || y <= 0 || Math.hypot(x, y) <= r;
}

/** Finds room for the board name on bare solder mask, largest size first. */
function placeLabel(pcb: ModelPart, text: string, blocked: Rect[]): { rect: Rect; height: number } | null {
  const aspect = markingAspect(text);
  // Prefer open areas; only crowd the neighbours when the board is full.
  for (const [height, air] of [[4.2, 3], [3.4, 2.4], [3.4, 1.2], [2.7, 0.8], [2.1, 0.2]] as const) {
    const width = height * aspect;
    for (let y = -pcb.size[1] / 2 + 2; y + height < pcb.size[1] / 2 - 1.5; y += 0.75) {
      for (let x = -pcb.size[0] / 2 + 2; x + width < pcb.size[0] / 2 - 1.5; x += 0.75) {
        const rect = { x0: x, y0: y, x1: x + width, y1: y + height };
        const roomy = { x0: rect.x0 - air, x1: rect.x1 + air, y0: rect.y0 - air, y1: rect.y1 + air };
        if (insideBoard(pcb, rect, 1.2) && !blocked.some((other) => overlaps(roomy, other))) return { rect, height };
      }
    }
  }
  return null;
}

/** Chip resistors and capacitors in short rows, plus the board name where there is room. */
export function boardDetails(part: ModelPart, model: BoardModel, marking: MakeMarking): THREE.Mesh[] {
  if (part.kind !== "pcb" || part.stl || (part.shape !== "roundedBox" && part.shape !== "cylinder" && part.shape !== "box")) return [];
  if (part.size[2] > 3 || Math.min(part.size[0], part.size[1]) < 14) return [];
  const meshes: THREE.Mesh[] = [];

  interface Placed {
    x: number;
    y: number;
    side: 1 | -1;
    turn: boolean;
    big: boolean;
    capacitor: boolean;
  }
  const placed: Placed[] = [];
  const rand = seededRandom(model.deviceId.length * 977 + Math.round(part.size[0] * 31));

  for (const side of [1, -1] as const) {
    const blocked = blockedOn(part, model, side, 0.75);
    if (side === 1 && model.orientation === "flat") {
      const label = placeLabel(part, model.name, blocked);
      const texture = label ? marking(model.name, "rgba(244, 242, 232, 0.92)") : null;
      if (label && texture) {
        const { rect } = label;
        blocked.push({ x0: rect.x0 - 0.8, x1: rect.x1 + 0.8, y0: rect.y0 - 0.5, y1: rect.y1 + 0.5 });
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(rect.x1 - rect.x0, rect.y1 - rect.y0),
          new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.7, depthWrite: false }),
        );
        mesh.position.set((rect.x0 + rect.x1) / 2, (rect.y0 + rect.y1) / 2, part.size[2] / 2 + 0.03);
        mesh.name = `${part.id}-silkscreen`;
        meshes.push(mesh);
      }
    }
    const wanted = Math.min(170, Math.round(part.size[0] * part.size[1] * 0.045));
    let count = 0;
    for (let tries = 0; tries < 900 && count < wanted; tries += 1) {
      const big = rand() < 0.22;
      const turn = rand() < 0.5;
      const capacitor = rand() < 0.62;
      const length = big ? 1.6 : 1;
      const width = big ? 0.8 : 0.5;
      const pitch = width + 0.55;
      const row = 1 + Math.floor(rand() * 5);
      const x = Math.round((rand() - 0.5) * part.size[0] * 4) / 4;
      const y = Math.round((rand() - 0.5) * part.size[1] * 4) / 4;
      const w = turn ? row * pitch : length;
      const h = turn ? length : row * pitch;
      const rect = { x0: x - w / 2 - 0.25, x1: x + w / 2 + 0.25, y0: y - h / 2 - 0.25, y1: y + h / 2 + 0.25 };
      if (!insideBoard(part, rect, 0.8) || blocked.some((other) => overlaps(rect, other))) continue;
      blocked.push(rect);
      for (let i = 0; i < row; i += 1) {
        const step = (i - (row - 1) / 2) * pitch;
        placed.push({ x: x + (turn ? step : 0), y: y + (turn ? 0 : step), side, turn, big, capacitor });
        count += 1;
      }
    }
  }
  if (placed.length === 0) return meshes;

  const box = new THREE.BoxGeometry(1, 1, 1);
  const bodies = new THREE.InstancedMesh(
    box,
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, metalness: 0 }),
    placed.length,
  );
  bodies.name = `${part.id}-passives`;
  const ends = new THREE.InstancedMesh(
    box.clone(),
    new THREE.MeshStandardMaterial({ color: "#c9ccc8", roughness: 0.32, metalness: 0.9 }),
    placed.length,
  );
  ends.name = `${part.id}-passive-ends`;
  const matrix = new THREE.Matrix4();
  const turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const straight = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const resistor = new THREE.Color("#232625");
  const capacitor = new THREE.Color("#a98a63");
  placed.forEach((item, i) => {
    const length = item.big ? 1.6 : 1;
    const width = item.big ? 0.8 : 0.5;
    const height = item.capacitor ? width : width * 0.62;
    const rotation = item.turn ? turned : straight;
    at.set(item.x, item.y, item.side * (part.size[2] / 2 + height / 2));
    bodies.setMatrixAt(i, matrix.compose(at, rotation, scale.set(length * 0.56, width, height)));
    ends.setMatrixAt(i, matrix.compose(at, rotation, scale.set(length, width * 0.97, height * 0.96)));
    bodies.setColorAt(i, item.capacitor ? capacitor : resistor);
  });
  // The end caps are one full-length bar; the body is a slightly larger sleeve over its middle.
  meshes.push(bodies, ends);
  return meshes;
}

/** Part number on top of a chip, when its name has one. */
export function markingMesh(part: ModelPart, model: BoardModel, marking: MakeMarking): THREE.Mesh | null {
  if (part.kind !== "chip" && part.kind !== "sensor") return null;
  if (part.shape === "cylinder" || part.shape === "tube") return null;
  const text = partMarking(part.name);
  if (!text) return null;
  const [sx, sy, sz] = part.size;
  if (Math.min(sx, sy) < 2) return null;
  const light = new THREE.Color(part.color).getHSL({ h: 0, s: 0, l: 0 }).l > 0.45;
  const texture = marking(text, light ? "rgba(38, 44, 42, 0.86)" : "rgba(214, 218, 212, 0.78)");
  if (!texture) return null;
  const turn = sy > sx * 1.25;
  const long = (turn ? sy : sx) * 0.78;
  const short = (turn ? sx : sy) * 0.5;
  const aspect = markingAspect(text);
  const height = Math.min(short, long / aspect);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(height * aspect, height),
    new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: 0.6, depthWrite: false }),
  );
  mesh.name = `${part.id}-marking`;
  // Chips under the board show their top on the back.
  const pcb = model.parts.find((other) => other.kind === "pcb");
  const back = pcb ? part.position[2] < pcb.position[2] : false;
  if (turn) mesh.rotation.z = Math.PI / 2;
  if (back) {
    mesh.rotation.set(0, Math.PI, turn ? Math.PI / 2 : 0);
  }
  mesh.position.z = (back ? -1 : 1) * (sz / 2 + 0.03);
  return mesh;
}
