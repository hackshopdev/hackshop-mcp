import { createRequire } from "node:module";
import * as T from "three";
import type { BoardModel, ModelPart, Vec3 } from "../../site/lib/models/types";
import { Drawing, keyShape, tau, type XY } from "./from-studies-geometry.js";

const require = createRequire(import.meta.url);
const { keyCenters }: typeof import("../../site/lib/models/keypad") = require("../../site/lib/models/keypad.ts");
const { partMarking }: typeof import("../../site/lib/models/textures") = require("../../site/lib/models/textures.ts");

type Axis = "x" | "y" | "z";
type Sign = -1 | 1;
type Label = [string, string];
export type AddDetail = (name: Label, geometry: T.BufferGeometry, material: T.MeshStandardMaterial,
  at?: Vec3, rotation?: Vec3) => void;
const dark = "#080d14", light = "#e2ecf4", mint = "#45e6c6", sky = "#418aff";
const amber = "#ffad37", gold = "#dbad56", nickel = "#a9b4bd";

function material(color: string, roughness = .4, metalness = .1) {
  return new T.MeshStandardMaterial({ color, roughness, metalness });
}

function facing(axis: Axis, sign: Sign): Vec3 {
  if (axis === "x") return [0, sign * Math.PI / 2, 0];
  if (axis === "y") return [-sign * Math.PI / 2, 0, 0];
  return [0, sign < 0 ? Math.PI : 0, 0];
}

function outward(part: ModelPart, { w, h, t }: BoardModel["outer"]): Axis {
  if (part.opens) return part.opens;
  if (part.axis) return part.axis;
  const gaps = [w, h, t].map((length, i) => (length - part.size[i]!) / 2 - Math.abs(part.position[i]!));
  const low = Math.min(...gaps);
  const choices = [0, 1, 2].filter(i => gaps[i]! < low + .25);
  choices.sort((a, b) => part.size[b]! - part.size[a]!);
  return "xyz"[choices[0]!] as Axis;
}

// Tiny, intentionally abstract interface studies. Native dimensions come from
// the screen record. Nothing here represents a real reading or firmware UI.
function interfaceInk(part: ModelPart) {
  const [w, h] = part.size;
  const art = new Drawing();
  const circular = part.shape === "cylinder";
  const m = Math.min(w, h);
  const onPaper = part.finish === "epaper" || part.display?.startsWith("epaper");
  const kind = part.display;
  if (onPaper) {
    const rule = kind === "epaper-color" ? "#cc3625" : dark;
    const tint = kind === "epaper-color" ? "#ebba27" : "#8d9494";
    const width = circular ? m * .63 : w * .79;
    const height = circular ? m * .62 : h * .73;
    art.rect(rule, -width * .31, height * .44, width * .38, height * .073);
    art.rect(dark, width * .42, height * .44, width * .16, height * .043);
    art.rect(dark, 0, height * .31, width, height * .014);
    for (let row = 0; row < 4; row++) {
      const y = height * (.16 - .19 * row);
      art.rect(row === 1 ? rule : dark, -width * .42, y, width * .16, height * .079);
      art.rect(tint, -width * .23, y, width * .023, height * .093);
      const len = width * [.54, .33, .63, .42][row]!;
      art.rect(dark, -width * .15 + len * .5, y, len, height * .048);
    }
  } else if (kind === "counter" || kind === "keypad") {
    const width = (circular ? m : w) * .67;
    if (kind === "counter") {
      art.text("000", light, 0, h * .03, width, h * .54);
      art.rect(mint, 0, -h * .31, width * .82, h * .024);
    } else {
      for (let k = 0; k < 9; k++) {
        const x = (k % 3 - 1) * width / 3, y = (1 - Math.floor(k / 3)) * h * .2;
        art.rect(k === 4 ? sky : "#253745", x, y, width * .28, h * .17, 0, m * .025);
        art.text(String(k + 1), light, x, y, width * .18, h * .1, .012);
      }
    }
  } else if (kind === "avatar" || kind === "robot") {
    const r = m * .34;
    art.dot("#112a38", 0, 0, r * 1.09);
    for (let i = 0; i < 28; i++) {
      const a = tau * i / 28;
      const at = (length: number): XY => [Math.sin(a) * r * length, Math.cos(a) * r * length];
      art.line(i < 7 ? mint : sky, at(.89), at(1.05), r * .065, .014);
    }
    [2, 5, 3, 8, 5, 6, 2].forEach((value, i) =>
      art.rect(i === 3 ? mint : light, (i - 3) * .16 * r, 0, .09 * r, value * r * .13, .02, r * .04));
  } else if (circular || (h >= w * .98 && h <= w * 1.5)) {
    for (let i = 0; i < 36; i++) {
      const a = tau * i / 36;
      const at = (r: number): XY => [Math.sin(a) * r * m, Math.cos(a) * r * m];
      art.line(i <= 21 ? mint : "#244054", at(.333), at(i % 3 ? .37 : .396), m * .018);
    }
    art.line(light, [0, 0], [-.13 * m, .095 * m], .032 * m);
    art.line(sky, [0, 0], [.135 * m, .176 * m], .021 * m, .01);
    art.dot(amber, 0, 0, .034 * m, .02);
    art.rect(mint, 0, -.16 * m, m * .16, m * .026);
  } else {
    art.rect(light, -w * .235, h * .32, w * .31, h * .059);
    art.dot(mint, .35 * w, .32 * h, m * .045);
    art.rect("#315165", 0, -.28 * h, .78 * w, h * .014);
    [2, 3, 2, 5, 8, 4, 6, 7, 4, 5, 3, 4].forEach((v, i) =>
      art.rect(i === 4 ? amber : i > 5 ? sky : mint, (i - 5.5) * w * .065, (v * .028 - .25) * h,
        .043 * w, .056 * v * h));
  }
  return art;
}

export function details(part: ModelPart, model: BoardModel, add: AddDetail) {
  const [w, h, t] = part.size;
  const m = Math.min(w, h);
  const firstBoard = model.parts.find(p => p.kind === "pcb");
  const face: Sign = part.facing === "back" || (!part.facing && firstBoard
    && ["chip", "sensor", "mic"].includes(part.kind) && part.position[2] < firstBoard.position[2]) ? -1 : 1;
  const annotate = (name: Label, draw: Drawing, side: Sign = face, axis: Axis = "z", metalness = .1) => {
    const i = "xyz".indexOf(axis);
    const center: Vec3 = [0, 0, 0];
    center[i] = side * (part.size[i]! / 2 + .025);
    add(name, draw.geometry(), new T.MeshStandardMaterial({
      vertexColors: true, roughness: part.kind === "screen" && part.finish !== "epaper" ? .28 : .47,
      metalness, side: T.DoubleSide,
    }), center, facing(axis, side));
  };
  if (part.windows?.length) {
    // Some keyboard records define a non-uniform set of visible keys instead
    // of a regular grid. Keep the space bar, individual offsets and colours.
    if (!part.keypad && /keyboard|keypad/.test(part.id) && part.windows.length >= 6) {
      const depth = Math.min(.45, t * .23);
      const shapes = new Map<string, T.BufferGeometry>();
      const colours = new Map<string, T.MeshStandardMaterial>();
      part.windows.forEach(({ size, offset: [x, y], color }, i) => {
        const key = size.join(",");
        if (!shapes.has(key)) shapes.set(key, keyShape([...size, depth]));
        if (!colours.has(color)) colours.set(color, material(color, .54));
        add(["Keycap " + (i + 1), "キートップ " + (i + 1)], shapes.get(key)!, colours.get(color)!,
          [x, y, t / 2 + depth * .42]);
      });
      return;
    }
    const windows = new Drawing();
    // Nested highlights and rings must sit above the marks underneath them.
    part.windows.forEach(({ size, offset, color }, i) =>
      windows.rect(color, ...offset, ...size, .04 * i / part.windows!.length, Math.min(...size) * .49));
    annotate(["Window marks", "窓の印"], windows, 1);
  }
  if (part.keypad) {
    const cap = keyShape(part.keypad.keySize);
    const finish = material("#232731", .71);
    const centers = keyCenters(part.keypad);
    centers.forEach(([x, y], i) => add(
      ["Keycap " + (i + 1), "キートップ " + (i + 1)], cap, finish, [x, y, (part.keypad!.keySize[2] + t) / 2],
    ));
    return;
  }
  if (part.kind === "screen") {
    annotate(["Illustrated display", "画面のイメージ"], interfaceInk(part));
    return;
  }
  if (part.kind === "pcb") {
    // Follow the real holes only. The rings describe their edges, not pin assignments.
    const holes = part.cutouts?.filter(p => p.shape === "circle") ?? [];
    if (holes.length) {
      const rings = new Drawing();
      for (const { size: [d], offset } of holes) {
        const [x, y] = offset ?? [0, 0];
        const radius = d / 2 + Math.min(.16, .071 * d);
        for (let i = 0; i < 20; i++) {
          const at = (n: number): XY => [x + radius * Math.cos(n * tau / 20), y + radius * Math.sin(n * tau / 20)];
          rings.line(nickel, at(i), at(i + 1), Math.min(.26, .117 * d));
        }
      }
      annotate(["Hole edges", "穴の縁"], rings, 1, "z", .51);
    }
    return;
  }
  if (part.cutouts?.length || part.hollow || part.shape === "tube") return;
  if (part.kind === "port") {
    const axis = outward(part, model.outer);
    const i = "xyz".indexOf(axis);
    const sign = part.position[i]! < 0 ? -1 : 1;
    const width = axis === "x" ? t : w, height = axis === "y" ? t : h;
    const short = Math.min(width, height);
    const name = part.id + " " + part.name;
    const usb = /usb/i.test(name);
    const opening = new Drawing();
    if (!usb && /header|pads|gpio|pogo|contact|pins?\b/i.test(name)) {
      const contact = /\b(\d+)[ -]?(?:pins?|pads?|contacts?)\b/i.exec(part.name);
      const n = Number(contact?.[1]);
      if (!n || n > 64) return;
      const across = width >= height;
      const rows = n > 8 && !(n % 2) && Math.max(width, height) / short < n * .58 ? 2 : 1;
      const step = Math.max(width, height) * .93 / (n / rows);
      const r = Math.min(step, short / rows) * .29;
      for (let k = 0; k < n; k++) {
        const u = (Math.floor(k / rows) - (n / rows - 1) / 2) * step;
        const v = (k % rows - (rows - 1) / 2) * short / rows;
        opening.dot(gold, across ? u : v, across ? v : u, r);
      }
      annotate(["Contact faces", "接点の表面"], opening, sign, axis, .6);
      return;
    }
    if (!usb && !part.opens && !/grove|jack|power|sd|hdmi|socket|ethernet|qwiic|jst/i.test(name)) return;
    opening.rect(dark, 0, 0, width * .8, height * .8, 0, short * (usb ? .37 : .1));
    if (usb) opening.rect(nickel, 0, 0, width * (width < height ? .16 : .55),
      height * (width < height ? .55 : .16), .021, short * .074);
    annotate(["Socket face", "端子の開口部"], opening, sign, axis);
    return;
  }
  if (part.kind === "camera") {
    const r = m * .34;
    const rim = new T.TorusGeometry(r, .075 * r, 7, 30);
    add(["Lens ring", "レンズの縁"], rim, material("#56616a", .21, .66), [0, 0, face * t / 2]);
    const lens = new Drawing();
    lens.dot(dark, 0, 0, r);
    lens.dot("#28556b", 0, 0, r * .7, .016);
    lens.dot("#0b1728", 0, 0, r * .52, .032);
    lens.dot("#86bdc8", -r * .29, r * .24, r * .133, .05);
    annotate(["Optical surface", "レンズ面"], lens);
    return;
  }
  if (["mic", "speaker", "motor"].includes(part.kind) && (!part.axis || part.axis === "z")) {
    const inset = new Drawing();
    if (part.kind === "mic") inset.dot(dark, 0, 0, m * .135);
    else {
      inset.dot("#101622", 0, 0, m * .435);
      inset.dot("#3e4650", 0, 0, m * .35, .017);
      inset.dot(part.kind === "motor" ? nickel : "#1b232c", 0, 0, m * .17, .034);
    }
    annotate(part.kind === "mic" ? ["Mic opening", "マイクの穴"] : ["Centre detail", "中央部"], inset);
    return;
  }
  if ((part.kind === "chip" || part.kind === "sensor") && part.shape !== "cylinder" && m > 1.1 && !part.windows?.length) {
    const ink = new Drawing();
    const mark = partMarking(part.name);
    const color = new T.Color(part.color).getHSL({ h: 0, s: 0, l: 0 }).l < .5 ? "#cad5d8" : "#333c47";
    if (mark) ink.text(mark, color, 0, 0, w * .77, h * .43);
    else for (const i of [-1, 1]) ink.rect(color, 0, i * m * .07, w * (i < 0 ? .31 : .52), m * .042);
    ink.dot(color, -w * .3, h * .3, m * .043);
    annotate(mark ? ["Part marking", "型番の表示"] : ["Surface marks", "表面の印"], ink);
    return;
  }
  if (part.kind === "button" && !part.windows?.length) {
    const axis = part.axis ?? (part.rotationZ ? "z" : outward(part, model.outer));
    const sign = part.position["xyz".indexOf(axis)]! < 0 ? -1 : 1;
    const extent = Math.min(axis === "x" ? t : w, axis === "y" ? t : h);
    const mark = new Drawing();
    const color = new T.Color(part.color).getHSL({ h: 0, s: 0, l: 0 }).l < .5 ? light : "#3d4148";
    const name = part.id.toLowerCase();
    const glyph = /^(up|plus)$/.test(name) ? "+" : /^(down|minus)$/.test(name) ? "-" :
      /reset/.test(name) ? "R" : /boot/.test(name) ? "B" : /ok|confirm/.test(name) ? "OK" : "";
    if (glyph) mark.text(glyph, color, 0, 0, extent * .58, extent * .53);
    else mark.rect(color, 0, 0, extent * .32, extent * .065, 0, extent * .03);
    annotate(["Key mark", "キーの印"], mark, sign, axis);
  }
}
