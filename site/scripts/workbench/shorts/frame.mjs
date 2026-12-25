import { Bench } from "../../../components/workbench/engine/bench";
import { kitBySlug } from "../../../lib/workbench";
import { PRINTERS, buildCost, formatMinutes, usd } from "../../../lib/workbench/cost";
import { findPin } from "../../../lib/workbench/pins";
import { fps, seconds, starts } from "./stories.mjs";

const W = 1080, H = 1920, top = 353, height = 1110;
const output = document.createElement("canvas");
output.width = W;
output.height = H;
const g = output.getContext("2d", { alpha: false });
const rgb = "#f5f5ee", base = "#0b0e0c", muted = "#bfcec5";
const mono = 'Consolas, "Liberation Mono", monospace';
const sans = 'Arial, sans-serif';
const bold = '"Arial Black", Arial, sans-serif';
const clamp = t => Math.max(0, Math.min(t, 1));
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
const mix = (a, b, u) => a + (b - a) * u;
const number = i => String(i).padStart(2, "0");

function text(value, x, y, size, color, family = mono, max = 896, weight = 700) {
  g.font = weight + " " + size + "px " + family;
  const measured = g.measureText(value).width;
  if (measured > max) g.font = weight + " " + (size * max / measured).toFixed(1) + "px " + family;
  g.fillStyle = color;
  g.fillText(value, x, y);
}
function rect(x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}
function fade(y, h, reverse) {
  const gradient = g.createLinearGradient(0, y, 0, y + h);
  gradient.addColorStop(reverse ? 1 : 0, base);
  gradient.addColorStop(reverse ? 0 : 1, "#0b0e0c00");
  rect(0, y, W, h, gradient);
}

let scene, kit, story, bench, values, active;
window.prepare = async (spec) => {
  story = spec;
  kit = kitBySlug(story.slug);
  const cost = buildCost(kit, { infill: 20, perKg: 28, printer: PRINTERS[0], owned: new Set() });
  values = { used: usd(cost.used), checkout: usd(cost.checkout), noSpool: usd(cost.checkout - cost.filament.checkout),
    grams: Math.round(cost.print.grams) + " G", time: formatMinutes(cost.print.minutes).toUpperCase() };
  scene = document.createElement("canvas");
  bench = new Bench(scene, { kit, reducedMotion: true });
  bench.setShown(false);
  bench.resize(W, height, 0);
  await bench.load();
  bench.colorway(story.color);
  active = -1;
  const gl = scene.getContext("webgl2");
  const gpu = gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL);
  if (/swiftshader|llvmpipe|software/i.test(gpu)) throw Error("Hardware WebGL required");
  return { gpu, kit: kit.name, values, pricesChecked: [...new Set(kit.bom.map(line => line.checked))] };
};

function pinLabel(key) {
  const { module, pin } = findPin(kit, key);
  return (module.short + " " + pin.id).toUpperCase();
}

function draw(frame) {
  const t = frame / fps;
  const i = starts.findLastIndex(start => start <= t);
  const elapsed = t - starts[i], p = elapsed / ((starts[i + 1] ?? seconds) - starts[i]);
  const { title, detail, value, camera, apart, wire } = story.shots[i];
  const [a, b, c, d, e, f] = camera;
  const u = .55 * p + .45 * smooth(p);
  const opening = mix(...apart, smooth((p - .03) / (i === 5 ? .38 : .84)));
  const lead = wire && kit.wires.find(item => item.id === wire);
  if (wire && !lead) throw Error("Unknown connection " + wire);
  if (i !== active) {
    bench.setMode(wire ? "wiring" : "assembly");
    bench.light(wire ? [wire] : []);
    bench.focus(wire ? { wire } : null);
    active = i;
  }
  bench.renderStill(t, { yaw: mix(a, d, u), pitch: mix(b, e, u), zoom: mix(c, f, u), apart: opening });
  rect(0, 0, W, H, base);
  g.drawImage(scene, 0, top);
  fade(top, 155, false);
  fade(top + height - 195, 195, true);

  const accent = story.accent;
  // A cut mark, registration ticks and chapter counter frame the moving CAD.
  const x = 74;
  for (const offset of [0, 17, 34]) {
    g.save();
    g.translate(x + offset, 127);
    g.transform(1, 0, -.3, 1, 0, 0);
    rect(0, 0, 10, 32, accent);
    g.restore();
  }
  text("HACKSHOP", x + 62, 157, 38, rgb, bold);
  text(" / " + kit.short.toUpperCase(), x + 313, 156, 32, muted, mono, 427);
  text(number(i + 1) + " / 06", 815, 156, 33, accent);
  const [first, last] = title.split("|");
  const inY = 20 * (1 - smooth(elapsed * 6));
  text(first, x - 5, 279 + inY, 102, rgb, bold, 888, 900);
  text(last, x - 5, 387 + inY, 107, accent, bold, 893, 900);

  if (lead) {
    for (const key of [lead.from, lead.to]) {
      const at = bench.pinScreen(key);
      const radius = 21 + 8 * (.5 + .5 * Math.cos(t * Math.PI * 3));
      g.beginPath();
      g.arc(at.x, top + at.y, radius, 0, 2 * Math.PI);
      g.strokeStyle = "#000a"; g.lineWidth = 7; g.stroke();
      g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke();
    }
  }
  const caption = lead ? pinLabel(lead.from) + ({ forward: "  →  ", both: "  ↔  ", back: "  ←  " })[lead.flow] + pinLabel(lead.to) :
    value.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  const isEnd = i === starts.length - 1;
  const descriptor = lead ? lead.name.toUpperCase() + "  /  " + (lead.id === "phone-lead" ? "USB-C" : lead.volts.toUpperCase()) :
    isEnd ? "OPEN THE 3D WORKBENCH" : opening < .005 ? "FULLY ASSEMBLED" : "ASSEMBLY   " + Math.round(100 * opening) + "% APART";
  text(descriptor, x, 1424, 31, muted, mono, 863);
  rect(x, 1450, 8, 56, accent);
  text(caption, x + 28, 1496, isEnd ? 66 : 52, isEnd ? rgb : accent, isEnd ? sans : mono, 848);
  text(detail, x, 1575, 43, rgb, sans, 872, 600);
  for (let k = 0; k < starts.length; k++) {
    const left = x + k * 146;
    rect(left, 1620, 135, 6, "#36443b");
    rect(left, 1620, 135 * (i > k ? 1 : k === i ? p : 0), 6, accent);
  }
  text("3D CONCEPT  /  NOT YET BUILT", x, 1682, 29, muted);
  return output;
}

window.still = frame => draw(frame).toDataURL("image/jpeg", .97).split(",")[1];
window.stream = async (token) => {
  let previous;
  for (let frame = 0; frame < seconds * fps; frame++) {
    const canvas = draw(frame);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", .97));
    await previous;
    previous = fetch("/" + token + "/" + frame, { method: "POST", body: blob }).then(res => {
      if (!res.ok) throw Error("Frame rejected " + frame);
    });
  }
  await previous;
};
