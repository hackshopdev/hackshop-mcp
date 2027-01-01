import * as THREE from "three";
import type { ScreenContent } from "./types";

// Canvas artwork for the board models: device screens, circuit boards and the
// markings on them. Everything is drawn in code, so no images are downloaded.

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Colours used on device screens, shared by every viewer. */
export const SCREEN_COLORS = {
  teal: "#12323a",
  tealDeep: "#0a2026",
  tealLift: "#1d4a53",
  mint: "#9ad7bd",
  white: "#f4efe6",
  coral: "#ee8b73",
  amber: "#e9b872",
} as const;

const FONT = 'system-ui, -apple-system, "Segoe UI", "Hiragino Sans", sans-serif';

function context(canvas: AnyCanvas): Ctx | null {
  return canvas.getContext("2d") as Ctx | null;
}

function finishTexture(canvas: AnyCanvas, repeatMm?: number): THREE.Texture {
  const texture = new THREE.CanvasTexture(canvas as HTMLCanvasElement);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeatMm) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / repeatMm, 1 / repeatMm);
  }
  return texture;
}

/** Small deterministic random source, so a board looks the same on every visit. */
export function seededRandom(seed: number): () => number {
  let state = Math.max(1, Math.floor(seed) % 2147483647);
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Circuit boards

/** Side of the square circuit-board tile, in millimetres. */
export const PCB_TILE_MM = 30;
/** Pixels of the circuit-board tile. */
export const PCB_TILE_PX = 1024;

/**
 * One seamless tile of solder mask: a copper pour with routed buses, vias and
 * stitching. Copper under the mask is lighter than the bare gaps beside it,
 * which is what makes a real board read as routed instead of scribbled.
 */
export function drawPcb(canvas: AnyCanvas, color: string): THREE.Texture | null {
  const ctx = context(canvas);
  if (!ctx) return null;
  const size = canvas.width;
  const mm = size / PCB_TILE_MM;
  const rand = seededRandom(7);

  const mask = new THREE.Color(color);
  const dark = mask.getHSL({ h: 0, s: 0, l: 0 }).l < 0.2;
  const pour = mask.clone().lerp(new THREE.Color("#ffffff"), dark ? 0.035 : 0.05).getStyle();
  const gap = mask.clone().multiplyScalar(dark ? 0.45 : 0.6).getStyle();
  const track = mask.clone().lerp(new THREE.Color("#ffffff"), dark ? 0.1 : 0.17).getStyle();
  const ring = "#c8a65a";

  ctx.fillStyle = pour;
  ctx.fillRect(0, 0, size, size);

  // Draw everything on the nine neighbouring tiles so the edges meet.
  const tiled = (draw: () => void) => {
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        ctx.save();
        ctx.translate(dx, dy);
        draw();
        ctx.restore();
      }
    }
  };

  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // Buses: a few parallel tracks that run straight, jog at 45 degrees, and
  // end in vias.
  const grid = 0.5 * mm;
  for (let b = 0; b < 30; b += 1) {
    const lanes = 1 + Math.floor(rand() * 5);
    const width = (lanes === 1 && rand() < 0.4 ? 0.5 : 0.16) * mm;
    const pitch = Math.max(0.42 * mm, width * 2);
    const horizontal = rand() < 0.5;
    const startA = Math.round((rand() * size) / grid) * grid;
    const startB = Math.round((rand() * size) / grid) * grid;
    const run1 = (3 + rand() * 7) * mm;
    const jog = (rand() < 0.5 ? -1 : 1) * (1 + rand() * 4) * mm;
    const run2 = (2 + rand() * 8) * mm;
    const point = (a: number, c: number): [number, number] => (horizontal ? [a, c] : [c, a]);
    const paths: Array<Array<[number, number]>> = [];
    for (let l = 0; l < lanes; l += 1) {
      const c = startB + l * pitch;
      // Lanes shift along the run so the 45 degree section keeps its pitch.
      const k = (jog > 0 ? -1 : 1) * l * pitch * 0.414;
      paths.push([
        point(startA, c),
        point(startA + run1 + k, c),
        point(startA + run1 + k + Math.abs(jog), c + jog),
        point(startA + run1 + Math.abs(jog) + run2, c + jog),
      ]);
    }
    tiled(() => {
      for (const [stroke, w] of [
        [gap, width + 0.24 * mm],
        [track, width],
      ] as const) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = w;
        for (const path of paths) {
          ctx.beginPath();
          path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.stroke();
        }
      }
      for (const path of paths) {
        for (const [x, y] of [path[0]!, path[3]!]) via(ctx, x, y, 0.3 * mm, gap, ring);
      }
    });
  }

  // Ground stitching vias on a loose grid.
  for (let i = 0; i < 46; i += 1) {
    const x = Math.round((rand() * size) / (mm * 1.27)) * mm * 1.27;
    const y = Math.round((rand() * size) / (mm * 1.27)) * mm * 1.27;
    tiled(() => via(ctx, x, y, 0.22 * mm, gap, track));
  }
  return finishTexture(canvas, PCB_TILE_MM);
}

function via(ctx: Ctx, x: number, y: number, r: number, gap: string, ring: string): void {
  ctx.fillStyle = gap;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0c0f0e";
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

/** The part number inside a part name ("Broadcom BCM2712 processor" -> "BCM2712"), if it has one. */
export function partMarking(name: string): string | null {
  const match = /\b(?=[A-Z0-9-]*\d)[A-Z]{2,}[A-Z0-9]*(?:-[A-Z0-9]+)*\b/.exec(name);
  if (!match || /^(LPDDR|USB|HY|HDMI|CO2)/.test(match[0])) return null;
  return match[0];
}

/** Transparent marking (laser etching or silkscreen) with one line of text, filling the canvas. */
export function drawMarking(canvas: AnyCanvas, text: string, ink: string, dot = false): THREE.Texture | null {
  const ctx = context(canvas);
  if (!ctx) return null;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let px = h * 0.72;
  ctx.font = `600 ${px}px ${FONT}`;
  const fit = (w * 0.94) / Math.max(1, ctx.measureText(text).width);
  if (fit < 1) px *= fit;
  ctx.font = `600 ${px}px ${FONT}`;
  ctx.fillText(text, w / 2, h / 2);
  if (dot) {
    ctx.beginPath();
    ctx.arc(h * 0.12, h * 0.12, h * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  return finishTexture(canvas);
}

// ---------------------------------------------------------------------------
// Screens

interface FaceInk {
  eye: string;
  pupil: string | null;
  mouth: string;
}

/** The Muse face: two rounded eyes and a small smile. `r` is half the face width. */
export function drawMuseFace(ctx: Ctx, cx: number, cy: number, r: number, ink: FaceInk): void {
  const eyeW = r * 0.4;
  const eyeH = r * 0.68;
  for (const side of [-1, 1]) {
    const x = cx + side * r * 0.5;
    ctx.fillStyle = ink.eye;
    roundRect(ctx, x - eyeW / 2, cy - r * 0.5, eyeW, eyeH, eyeW / 2);
    ctx.fill();
    if (ink.pupil) {
      ctx.fillStyle = ink.pupil;
      ctx.beginPath();
      ctx.arc(x + eyeW * 0.14, cy - r * 0.5 + eyeH * 0.34, eyeW * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = ink.mouth;
  ctx.lineCap = "round";
  ctx.lineWidth = r * 0.095;
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.24, r * 0.27, Math.PI * 0.14, Math.PI * 0.86);
  ctx.stroke();
}

function drawMicIcon(ctx: Ctx, cx: number, cy: number, size: number, color: string): void {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = size * 0.11;
  roundRect(ctx, cx - size * 0.16, cy - size * 0.5, size * 0.32, size * 0.56, size * 0.16);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.08, size * 0.32, Math.PI * 0.06, Math.PI * 0.94);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.26);
  ctx.lineTo(cx, cy + size * 0.46);
  ctx.stroke();
}

function tealBackground(ctx: Ctx, w: number, h: number, cy: number): void {
  const reach = Math.hypot(w, h) * 0.62;
  const bg = ctx.createRadialGradient(w / 2, cy, 0, w / 2, cy, reach);
  bg.addColorStop(0, SCREEN_COLORS.tealLift);
  bg.addColorStop(0.55, SCREEN_COLORS.teal);
  bg.addColorStop(1, SCREEN_COLORS.tealDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
}

/** Pill with a microphone and "Hold to talk", centred on cx, cy. */
function drawTalkPill(ctx: Ctx, cx: number, cy: number, fontPx: number, maxWidth: number): void {
  const label = "Hold to talk";
  let px = fontPx;
  ctx.font = `650 ${px}px ${FONT}`;
  const wide = ctx.measureText(label).width + px * 3;
  if (wide > maxWidth) {
    px *= maxWidth / wide;
    ctx.font = `650 ${px}px ${FONT}`;
  }
  const text = ctx.measureText(label).width;
  const width = text + px * 3;
  const height = px * 2.1;
  ctx.fillStyle = SCREEN_COLORS.mint;
  roundRect(ctx, cx - width / 2, cy - height / 2, width, height, height / 2);
  ctx.fill();
  drawMicIcon(ctx, cx - width / 2 + px * 1.2, cy, px * 1.05, SCREEN_COLORS.teal);
  ctx.fillStyle = SCREEN_COLORS.teal;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, cx - width / 2 + px * 1.95, cy + px * 0.04);
}

function drawAvatar(ctx: Ctx, w: number, h: number, round: boolean): void {
  const s = Math.min(w, h);
  const tall = h / w > 1.35;
  const cy = round ? h * 0.44 : tall ? h * 0.42 : h * 0.44;
  tealBackground(ctx, w, h, cy);
  drawMuseFace(ctx, w / 2, cy, s * (round ? 0.29 : 0.33), {
    eye: SCREEN_COLORS.mint,
    pupil: SCREEN_COLORS.tealDeep,
    mouth: SCREEN_COLORS.mint,
  });
  if (round) {
    ctx.strokeStyle = "rgba(154, 215, 189, 0.22)";
    ctx.lineWidth = s * 0.012;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, s * 0.465, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = SCREEN_COLORS.mint;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, s * 0.465, Math.PI * 0.32, Math.PI * 0.68);
    ctx.stroke();
  }
  drawTalkPill(ctx, w / 2, h * (round ? 0.795 : tall ? 0.85 : 0.86), s * (round ? 0.062 : tall ? 0.09 : 0.07), w * 0.86);
}

function drawStatus(ctx: Ctx, w: number, h: number): void {
  const s = Math.min(w, h);
  const pad = s * 0.07;
  const px = s * 0.07;
  tealBackground(ctx, w, h, h * 0.4);

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `650 ${px}px ${FONT}`;
  ctx.fillStyle = SCREEN_COLORS.white;
  ctx.fillText("Muse gadget", pad, pad + px * 0.5);

  const cardH = px * 2.7;
  const cardY = h - pad - cardH;
  drawMuseFace(ctx, w / 2, (pad + px + cardY) / 2, Math.min(s * 0.29, (cardY - pad - px) * 0.42), {
    eye: SCREEN_COLORS.mint,
    pupil: SCREEN_COLORS.tealDeep,
    mouth: SCREEN_COLORS.mint,
  });

  ctx.fillStyle = "rgba(244, 239, 230, 0.1)";
  roundRect(ctx, pad, cardY, w - pad * 2, cardH, px * 0.7);
  ctx.fill();
  const dotX = pad + px * 1.35;
  const dotY = cardY + cardH / 2;
  ctx.fillStyle = SCREEN_COLORS.mint;
  ctx.beginPath();
  ctx.arc(dotX, dotY, px * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = SCREEN_COLORS.teal;
  ctx.lineWidth = px * 0.17;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(dotX - px * 0.26, dotY + px * 0.02);
  ctx.lineTo(dotX - px * 0.06, dotY + px * 0.22);
  ctx.lineTo(dotX + px * 0.28, dotY - px * 0.2);
  ctx.stroke();
  ctx.fillStyle = SCREEN_COLORS.white;
  ctx.font = `650 ${px * 1.02}px ${FONT}`;
  ctx.fillText("Connected", dotX + px * 1.05, dotY + px * 0.04);
}

/** Electronic paper: flat inks only, no gradients and no glow. */
function drawPaper(ctx: Ctx, w: number, h: number, colorInk: boolean): void {
  const black = "#1c1d1c";
  const paper = "#e9e6dc";
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  const m = h * 0.09;
  const tileW = Math.min(w * 0.42, h - m * 2);
  const tileH = h - m * 2;

  ctx.save();
  roundRect(ctx, m, m, tileW, tileH, h * 0.05);
  ctx.clip();
  if (colorInk) {
    ctx.fillStyle = "#d9ae2c";
    ctx.fillRect(m, m, tileW, tileH);
    ctx.fillStyle = "#b9392f";
    ctx.beginPath();
    ctx.arc(m + tileW * 0.5, m + tileH * 0.42, tileW * 0.36, 0, Math.PI * 2);
    ctx.fill();
    const hill = (color: string, y: number, bend: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(m, m + tileH);
      ctx.lineTo(m, m + tileH * y);
      ctx.quadraticCurveTo(m + tileW * 0.45, m + tileH * (y - bend), m + tileW, m + tileH * (y + bend * 0.35));
      ctx.lineTo(m + tileW, m + tileH);
      ctx.closePath();
      ctx.fill();
    };
    hill("#2f5fa8", 0.78, 0.12);
    hill("#33754a", 0.92, 0.14);
  } else {
    ctx.fillStyle = black;
    ctx.fillRect(m, m, tileW, tileH);
  }
  drawMuseFace(ctx, m + tileW / 2, m + tileH * (colorInk ? 0.4 : 0.5), tileW * (colorInk ? 0.22 : 0.3), {
    eye: paper,
    pupil: null,
    mouth: paper,
  });
  ctx.restore();

  const left = m + tileW + h * 0.1;
  const right = w - m;
  ctx.fillStyle = black;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 ${h * 0.2}px ${FONT}`;
  ctx.fillText("Ready", left - h * 0.01, m + h * 0.2);

  const row = (label: string, value: string, y: number) => {
    ctx.fillRect(left, y, right - left, Math.max(2, h * 0.006));
    ctx.font = `500 ${h * 0.062}px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillText(label, left, y + h * 0.105);
    ctx.font = `700 ${h * 0.062}px ${FONT}`;
    ctx.textAlign = "right";
    ctx.fillText(value, right, y + h * 0.105);
  };
  row("Status", "connected", h * 0.6);
  row("Last update", "09:41", h * 0.76);
}

/** Illustrative screens for the anatomy models, independent of installed firmware. */
function drawExampleScreen(ctx: Ctx, w: number, h: number, content: "robot" | "counter" | "keypad") {
  ctx.fillStyle = "#0a1321";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#f7fafb";
  if (content === "robot") {
    for (const x of [0.28, 0.72]) {
      ctx.beginPath();
      ctx.arc(w * x, h * 0.48, h * 0.042, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillRect(w * 0.39, h * 0.62, w * 0.22, h * 0.025);
    return;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold ${h * 0.3}px monospace`;
  ctx.fillText(content === "counter" ? "012" : ">_ 42", w / 2, h * 0.52);
  ctx.fillStyle = "#ff8e3e";
  if (content === "counter") {
    ctx.lineWidth = h * 0.04;
    ctx.strokeStyle = "#ff8e3e";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, h * 0.42, Math.PI * 0.65, Math.PI * 2.2);
    ctx.stroke();
  } else {
    ctx.fillRect(w * 0.08, h * 0.8, w * 0.84, h * 0.055);
  }
}

export function drawScreen(canvas: AnyCanvas, content: ScreenContent, round: boolean): THREE.Texture | null {
  const ctx = context(canvas);
  if (!ctx) return null;
  const { width: w, height: h } = canvas;
  if (content === "avatar") drawAvatar(ctx, w, h, round);
  else if (content === "status") drawStatus(ctx, w, h);
  else if (content === "robot" || content === "counter" || content === "keypad") drawExampleScreen(ctx, w, h, content);
  else drawPaper(ctx, w, h, content === "epaper-color");

  if (round) {
    // Keep the corners outside the round panel black. destination-in keeps
    // the existing pixels scaled by the fill's alpha, so the fill must be
    // opaque.
    ctx.globalCompositeOperation = "destination-in";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  return finishTexture(canvas);
}
