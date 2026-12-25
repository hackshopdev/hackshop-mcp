import { Bench } from "../../../components/workbench/engine/bench";
import { kitBySlug } from "../../../lib/workbench";
import { findPin } from "../../../lib/workbench/pins";
import { fps, pose } from "./edit.mjs";

const ink = "#0b0e0c", paper = "#f7f5ec", accent = "#ff8428", mint = "#79efcf";
const mono = 'Consolas, "Liberation Mono", monospace';
const display = '"Segoe UI Black", "Arial Black", Arial, sans-serif';
const output = document.createElement("canvas");
const g = output.getContext("2d", { alpha: false });
const scenes = new Map();
let w, h, x0, y0, sw, sh, vertical, shots, frames, active;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const two = n => String(n).padStart(2, "0");

function rect(x, y, width, height, fill) {
  g.fillStyle = fill;
  g.fillRect(x, y, width, height);
}

function label(value, x, y, size, max, color = paper, font = mono, align = "left") {
  g.font = "700 " + size + "px " + font;
  const width = g.measureText(value).width;
  if (width > max) g.font = "700 " + (size * max / width) + "px " + font;
  g.fillStyle = color;
  g.textAlign = align;
  g.fillText(value, x, y);
}

function fade(x, y, dx, dy) {
  const paint = g.createLinearGradient(x, y, x + dx, y + dy);
  paint.addColorStop(0, ink);
  paint.addColorStop(1, ink + "00");
  rect(x, y, dx || w, dy || h, paint);
}

window.prepare = async spec => {
  ({ width: w, height: h, vertical, shots, frames } = spec);
  output.width = w;
  output.height = h;
  sw = vertical ? w : 1360;
  sh = vertical ? 1152 : h;
  x0 = w - sw;
  y0 = vertical ? 360 : 0;
  for (const slug of new Set(shots.map(s => s.kit))) {
    const kit = kitBySlug(slug);
    const canvas = document.createElement("canvas");
    const bench = new Bench(canvas, { kit, reducedMotion: true });
    bench.setShown(false);
    bench.resize(sw, sh, 0);
    await bench.load();
    scenes.set(slug, { kit, canvas, bench });
  }
  const gl = scenes.values().next().value.canvas.getContext("webgl2");
  const gpu = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  if (/swiftshader|llvmpipe|software/i.test(gpu)) throw Error("Hardware WebGL required");
  return gpu;
};

function ruler(apart, x, y, len) {
  const bar = g.createLinearGradient(x, y, x, y + 62);
  for (const [p, c] of [[0, "#f6faf9"], [.48, "#a8b2b4"], [.52, "#dbe1e0"], [1, "#adb6b9"]]) bar.addColorStop(p, c);
  g.beginPath();
  g.roundRect(x, y, len, 62, 6);
  g.fillStyle = bar;
  g.fill();
  for (let k = 0; k <= 50; k++) rect(x + 12 + k * (len - 24) / 50, y, 2, k % 5 ? 13 : 25, "#18201c");
  for (let i = 0; i <= 10; i++) label(String(i * 10), x + 14 + i * (len - 28) / 10, y + 51, 20, 42, ink, mono, "center");
  const at = x + 12 + apart * (len - 24);
  rect(at - 11, y - 10, 22, 82, "#101413");
  rect(at - 8, y - 8, 16, 78, accent);
  rect(at - 1, y - 8, 2, 78, ink);
}

// Outboard labels leave the actual pin and the luminous wire unobstructed.
function marker(point, name, side, color, time) {
  const x = point.x + x0, y = point.y + y0;
  const width = Math.max(118, name.length * 18 + 40);
  const left = side < 0;
  const lo = vertical ? 54 : 780;
  const tx = clamp(x + side * 92 - (left ? width : 0), lo, w - width - (vertical ? 110 : 56));
  const ty = clamp(y + (y < y0 + sh * .5 ? -86 : 86), y0 + 118, y0 + sh - 117);
  const end = left ? tx + width : tx;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(end, ty);
  g.strokeStyle = "#000c";
  g.lineWidth = 7;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  g.arc(x, y, 17 + 3 * Math.sin(time * 5), 0, 2 * Math.PI);
  g.stroke();
  g.beginPath();
  g.arc(x, y, 9, 0, 2 * Math.PI);
  g.fillStyle = paper;
  g.fill();
  rect(tx, ty - 26, width, 52, ink + "f2");
  rect(left ? tx + width - 4 : tx, ty - 26, 4, 52, color);
  label(name, tx + width / 2, ty + 10, 29, width - 25, paper, mono, "center");
}

function draw(frame) {
  const index = shots.findIndex(s => frame < s.end);
  const shot = shots[index], { kit, canvas, bench } = scenes.get(shot.kit);
  const t = frame / fps, age = (frame - shot.start) / fps;
  const wire = shot.wire && kit.wires.find(w => w.id === shot.wire);
  if (shot.wire && !wire) throw Error("Unknown lead " + shot.wire);
  if (active !== shot) {
    bench.setMode(wire ? "wiring" : "assembly");
    bench.light(wire ? [wire.id] : []);
    bench.focus(wire ? { wire: wire.id } : null);
    active = shot;
  }
  const camera = pose(shot, frame);
  if (vertical && !wire) camera.zoom *= 1.045;
  bench.renderStill(t - .64, camera);
  rect(0, 0, w, h, ink);
  g.drawImage(canvas, x0, y0);
  if (vertical) {
    rect(0, y0, w, 40, ink);
    fade(0, y0 + 40, 0, 105);
    fade(0, y0 + sh, 0, -167);
  } else {
    // Keep the copy legible even when a close-up fills the full stage.
    rect(x0, 0, 155, h, ink);
    fade(x0 + 155, 0, 255, 0);
    const shade = g.createRadialGradient(w - 123, 65, 30, w - 123, 65, 202);
    shade.addColorStop(0, "#080d0ad9");
    shade.addColorStop(1, "#080d0a00");
    rect(w - 340, 0, 340, 280, shade);
    fade(0, h, 0, -132);
  }

  const left = vertical ? 68 : 86;
  const top = vertical ? 138 : 93;
  const width = vertical ? 874 : 663;
  const color = wire ? mint : accent;
  const cta = shot.id === "cta";
  const slug = kit.short.toUpperCase();
  const heading = wire ? "X-RAY" : shot.ruler || shot.part ? "TEARDOWN" : "3D WORKBENCH";
  g.beginPath();
  g.roundRect(left, top - 28, 25, 25, 7);
  g.fillStyle = accent;
  g.fill();
  label("hackshop", left + 40, top, 43, 211, paper, display);
  label("/  " + heading, left + 274, top - 2, 26, 355, "#c3d0c8");
  label(two(index + 1) + " / " + two(shots.length), vertical ? 949 : 1828, top - 2, 27, 154, color, mono, "right");

  const intro = 1 - Math.min(1, age * 6);
  const y = (vertical ? 274 : 393) + intro ** 2 * 13;
  const size = vertical ? 113 : 105;
  label(shot.title[0], left - 6, y, size, width, paper, display);
  label(shot.title[1], left - 6, y + size * 1.04, size, width, color, display);
  const bottom = vertical ? 1476 : 705;
  if (wire) {
    const pins = [wire.from, wire.to].map(key => ({ point: bench.pinScreen(key), ...findPin(kit, key) }));
    const side = pins[0].point.x < pins[1].point.x ? -1 : 1;
    pins.forEach(({ point, pin }, i) => marker(point, pin.id === "A" ? pin.label.toUpperCase() : pin.id, i ? -side : side, color, t));
    label(slug + "   /   " + shot.detail.toUpperCase(), left, bottom, 30, width, color);
    const ends = pins.map(({ module, pin }) => module.short.replace(/ ESP32.*/, "") + (pin.id === "A" ? " · " + pin.label : " " + pin.id));
    label(ends.join("  →  "), left, bottom + 76, vertical ? 53 : 43, width, paper, "Arial");
  } else if (shot.ruler) {
    label(kit.name.toUpperCase(), left, bottom - 5, 30, width - 228);
    label(Math.round(camera.apart * 100) + "% APART", left + width, bottom - 5, 33, 228, accent, mono, "right");
    ruler(camera.apart, left, bottom + 25, width);
  } else if (cta) {
    g.beginPath();
    g.roundRect(left, bottom - 30, width, 105, 15);
    g.fillStyle = accent;
    g.fill();
    label(shot.detail, left + width / 2, bottom + 40, 74, width - 52, ink, "Arial", "center");
  } else {
    if (shot.part) marker(bench.partScreen(shot.part, false), shot.label, 1, accent, t);
    label(slug + "   /   " + (shot.part ? "100% APART" : "DIGITAL PROTOTYPE"), left, bottom - 5, 30, width, "#c3d0c8");
    label(shot.detail, left, bottom + 69, vertical ? 62 : 53, width, paper, "Arial");
  }
  const foot = vertical ? 1667 : 1001;
  const gap = 6, unit = (width + gap) / shots.length;
  shots.forEach((s, i) => {
    rect(left + i * unit, foot - 55, unit - gap, 5, "#39453f");
    rect(left + i * unit, foot - 55, (unit - gap) * clamp((frame - s.start + 1) / (s.end - s.start), 0, 1), 5, color);
  });
  label("3D CONCEPT  /  NOT YET BUILT", left, foot, vertical ? 28 : 24, width, "#bbcac2");
  return output;
}

window.preview = frame => draw(frame).toDataURL("image/png").split(",")[1];
window.stream = async token => {
  let pending;
  for (let frame = 0; frame < frames; frame++) {
    const canvas = draw(frame);
    const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", 1));
    await pending;
    pending = fetch("/" + token + "/" + frame, { method: "POST", body: blob }).then(r => {
      if (!r.ok) throw Error("Capture failed at frame " + frame);
    });
  }
  await pending;
};
