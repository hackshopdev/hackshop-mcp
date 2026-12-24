// Builds the /workbench 3D kits and their data files.
//
//   node scripts/workbench/build-assets.mjs <conjure-anything checkout>
//
// Four kits come from the Conjure Anything Foundry (CadQuery solids, exported as
// GLB with named parts). The voice assistant is Hackshop's own guide scene, whose
// microphone board is Seeed's v1.1 STEP. Everything ends up in one format: one
// node per part and material, metres, Y up, quantised, with label, kind, step,
// bom and explode in the node's extras. The area and volume of each printed part
// are measured here, so the cost calculator works from the real geometry.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const foundry = process.argv[2];
if (!foundry) throw new Error("Pass the path of a Conjure Anything checkout");
const site = path.resolve(import.meta.dirname, "../..");
const outData = path.join(site, "lib/workbench/data");
fs.mkdirSync(outData, { recursive: true });

const lean = (deg) => [0, Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180)];
const UP = [0, 1, 0];

/** The direction each printed part grows on the print bed, in model space. */
const PRINT_AXIS = {
  "kippo-a03": { P1_cup: UP, P2_deck: UP, P3_head: UP, P4_bezel: [0, 0, 1], P5_lid: UP },
  "co2-pod": { P1_body: lean(10), P2_back: lean(10), P3_wedge: UP },
  "macro-pad": { P1_tray: UP, P2_plate: UP },
  "magsafe-dock": { P1_base: UP, P2_arm: UP, P3_cover: UP },
  "voice-assistant": { plinth: UP },
};

/** Joins the shop list to the model: which BOM line each part code belongs to. */
const BOM_CODES = {
  "Seeed 113991114": ["XIAO-S3"], "Seeed 113991054": ["XIAO-C3"], "Pololu 2818": ["FS90"], "Waveshare 25512": ["OLED-154"],
  "Adafruit 326": ["OLED-096"], "Adafruit 5190": ["SCD-41"], "Adafruit 1128": ["FOIL"], "Adafruit 4953": ["MX"], "Adafruit 4997": ["DSA"],
  "Apple MGD74LL/A": ["PUCK"], "Pololu 1077": ["M3x25"], "Pololu 2695": ["M3x10"], "Pololu 1069": ["NUT"], "Pololu 1076": ["M3x8"],
  "Bolt Depot 22189": ["M2x10"], "Bolt Depot 22188": ["M2x8"], "Bolt Depot 22990": ["M2NUT"], "Bolt Depot 23036": ["WASHER2"],
  "Adafruit 5019": ["FOAM"], "Adafruit 550": ["FEET"], "CNC Kitchen M3 standard": ["INSERT"],
};

/** The CO2 pod opens at the back, so its insides need more room than the source film gives them. Millimetres along z. */
const back = (z) => () => [0, 0, z];
const SPREAD = {
  "co2-pod": [[/^E_oled/, back(-80)], [/^M2NUT_oled/, back(-90)], [/^(E_xiao|C_foam)/, back(-106)], [/^M2NUT_scd/, back(-122)], [/^E_scd/, back(-128)], [/^P2_back/, back(-148)], [/^M2x10_scd/, back(-170)], [/^M3x8_back/, back(-174)]],
  // The controller rises clear of the cup, and everything above it moves up to make room.
  "kippo-a03": [[/^(?!E_xiao|C_foam)/, ([x, y, z]) => [x, y > 0 ? y + 26 : y, z]], [/^E_xiao/, () => [0, 62, 0]], [/^C_foam/, () => [0, 48, 0]]],
};

function readGlb(file) {
  const b = fs.readFileSync(file);
  const n = b.readUInt32LE(12);
  const g = JSON.parse(b.subarray(20, 20 + n));
  const bin = b.subarray(28 + n);
  const sizes = { SCALAR: 1, VEC3: 3 };
  const types = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array };
  const accessor = (i) => {
    const a = g.accessors[i];
    const v = g.bufferViews[a.bufferView];
    const T = types[a.componentType];
    const at = bin.byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return new T(bin.buffer.slice(at, at + a.count * sizes[a.type] * T.BYTES_PER_ELEMENT));
  };
  return g.nodes.filter((node) => node.mesh !== undefined).map((node) => {
    const prim = g.meshes[node.mesh].primitives[0];
    return {
      id: node.name, ...node.extras, material: g.materials[prim.material].name,
      position: accessor(prim.attributes.POSITION), normal: accessor(prim.attributes.NORMAL), index: accessor(prim.indices),
    };
  });
}

function measure({ position: p, index }) {
  let area = 0;
  let volume = 0;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((i) => p[3 * index[t + k] + i] * 1000));
    const u = b.map((x, i) => x - a[i]);
    const w = c.map((x, i) => x - a[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    area += Math.hypot(...n) / 2;
    volume += (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6;
  }
  return { area_mm2: Math.round(area), volume_mm3: Math.round(volume) };
}

function writeGlb(file, title, parts) {
  const chunks = [];
  let length = 0;
  const views = [];
  const accessors = [];
  const view = (typed, target, stride) => {
    const raw = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (raw.length % 4)) % 4;
    views.push({ buffer: 0, byteOffset: length, byteLength: raw.length, target, ...(stride ? { byteStride: stride } : {}) });
    chunks.push(raw, Buffer.alloc(pad));
    length += raw.length + pad;
    return views.length - 1;
  };
  const materials = [...new Set(parts.map((part) => part.material))];
  const nodes = parts.map((part, i) => {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    const count = part.position.length / 3;
    for (let v = 0; v < count; v++) for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], part.position[3 * v + k]);
      hi[k] = Math.max(hi[k], part.position[3 * v + k]);
    }
    const mid = lo.map((x, k) => (x + hi[k]) / 2);
    const half = Math.max(...lo.map((x, k) => (hi[k] - x) / 2)) || 1e-6;
    const pos = new Int16Array(count * 4);
    const nor = new Int8Array(count * 4);
    for (let v = 0; v < count; v++) for (let k = 0; k < 3; k++) {
      pos[4 * v + k] = Math.round(((part.position[3 * v + k] - mid[k]) / half) * 32767);
      nor[4 * v + k] = Math.round(part.normal[3 * v + k] * 127);
    }
    const index = count < 65536 ? Uint16Array.from(part.index) : Uint32Array.from(part.index);
    accessors.push({ bufferView: view(pos, 34962, 8), componentType: 5122, normalized: true, count, type: "VEC3",
      min: lo.map((x, k) => Math.round(((x - mid[k]) / half) * 32767)), max: hi.map((x, k) => Math.round(((x - mid[k]) / half) * 32767)) });
    accessors.push({ bufferView: view(nor, 34962, 4), componentType: 5120, normalized: true, count, type: "VEC3" });
    accessors.push({ bufferView: view(index, 34963), componentType: count < 65536 ? 5123 : 5125, count: index.length, type: "SCALAR" });
    const extras = { id: part.id, part: part.part ?? part.id, label: part.label, kind: part.kind, step: part.step, bom: part.bom, explode: part.explode, finish: part.material };
    return { name: part.id, mesh: i, translation: mid, scale: [half, half, half], extras };
  });
  const json = {
    asset: { version: "2.0", generator: "hackshop workbench" }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i), extras: { title, units: "metre" } }], nodes,
    extensionsUsed: ["KHR_mesh_quantization"], extensionsRequired: ["KHR_mesh_quantization"],
    meshes: parts.map((part, i) => ({ primitives: [{ attributes: { POSITION: 3 * i, NORMAL: 3 * i + 1 }, indices: 3 * i + 2, material: materials.indexOf(part.material) }] })),
    materials: materials.map((name) => ({ name })), accessors, bufferViews: views, buffers: [{ byteLength: length }],
  };
  let head = Buffer.from(JSON.stringify(json));
  head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 0x20)]);
  const top = Buffer.alloc(20);
  top.write("glTF", 0);
  top.writeUInt32LE(2, 4);
  top.writeUInt32LE(28 + head.length + length, 8);
  top.writeUInt32LE(head.length, 12);
  top.write("JSON", 16);
  const mid = Buffer.alloc(8);
  mid.writeUInt32LE(length, 0);
  mid.write("BIN\0", 4);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat([top, head, mid, ...chunks]));
  return fs.statSync(file).size;
}

const save = (slug, data) => fs.writeFileSync(path.join(outData, slug + ".json"), JSON.stringify(data, null, 1) + "\n");
const report = (slug, bytes, parts) => console.log(slug.padEnd(16), (bytes / 1024).toFixed(0) + " KB", parts.length + " nodes", parts.reduce((n, p) => n + p.index.length / 3, 0) + " triangles");

for (const slug of ["kippo-a03", "co2-pod", "macro-pad", "magsafe-dock"]) {
  const kit = JSON.parse(fs.readFileSync(path.join(foundry, "data/foundry", slug + ".json"), "utf8"));
  const parts = readGlb(path.join(foundry, "public/foundry", slug, slug + ".glb"));
  for (const [match, to] of SPREAD[slug] ?? []) for (const part of parts) if (match.test(part.id)) part.explode = to((part.explode ?? [0, 0, 0]).map((v) => v * 1000)).map((v) => v / 1000);
  report(slug, writeGlb(path.join(site, "public/workbench", slug, "kit.glb"), kit.name, parts), parts);
  const info = new Map(kit.parts.map((part) => [part.id, part]));
  save(slug, {
    slug, revision: kit.revision, facts: kit.facts, limits: kit.limits, print_notes: kit.print_notes, steps: kit.steps,
    printed: parts.filter((part) => part.kind === "printed").map((part) => ({
      id: part.id, name: part.label, ...measure(part), bed_mm: info.get(part.id).bed_mm, supports: info.get(part.id).supports, axis: PRINT_AXIS[slug][part.id].map((x) => +x.toFixed(4)),
    })),
    bom: kit.bom.filter((line) => !/PLA, 1 kg/.test(line.name)).map((line) => ({
      sku: line.sku, name: line.name, use: line.use, need: line.need, pack: line.pack, price: line.price, url: line.url, checked: line.checked, codes: BOM_CODES[line.sku] ?? [],
    })),
    checks: { pairs_tested: kit.checks.pairs_tested, min_wall_mm: kit.checks.min_wall_mm, tip_deg: kit.checks.tip_deg },
  });
}

// The voice assistant: blender coordinates in millimetres, Z up, speaker facing -Y.
const scene = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(site, "public/robot-guides/voice-assistant/model.bin"))));
const toModel = ([x, y, z]) => [x / 1000, z / 1000, -y / 1000];
// group: [part, label, step, bom, explode in scene millimetres]
const GROUPS = {
  plinth: ["plinth", "Wide plinth", 1, "", [0, 0, 0]],
  feet: ["feet", "Silicone feet", 2, "CASE", [0, 0, 18]],
  bottom: ["bottom", "Bottom plate", 2, "CASE", [0, 0, 26]],
  pads: ["pads", "Foam pads", 2, "CASE", [0, 0, 26]],
  "m3-studs": ["studs", "M3 x 60 studs", 2, "CASE", [0, 0, 26]],
  driver: ["speaker", "4 ohm, 5 W speaker", 3, "SPEAKER", [0, 0, 26]],
  lead: ["lead", "Speaker plug", 3, "SPEAKER", [0, 0, 96]],
  "wall-front": ["wall-front", "Tabbed wall", 4, "CASE", [0, -34, 26]],
  "wall-back": ["wall-back", "Tabbed wall", 4, "CASE", [0, 34, 26]],
  "wall-left": ["wall-left", "Tabbed wall", 4, "CASE", [-30, 0, 26]],
  "wall-right": ["wall-right", "Tabbed wall", 4, "CASE", [30, 0, 26]],
  "panel-front": ["panel-front", "Speaker panel", 5, "CASE", [0, -62, 26]],
  "panel-back": ["panel-back", "Vented panel", 5, "CASE", [0, 62, 26]],
  "panel-left": ["panel-left", "Side panel", 5, "CASE", [-54, 0, 26]],
  "panel-right": ["panel-right", "Side panel", 5, "CASE", [54, 0, 26]],
  top: ["top", "Top plate", 6, "CASE", [0, 0, 62]],
  blocks: ["blocks", "Foam blocks", 7, "CASE", [0, 0, 78]],
  "small-plate": ["small-plate", "Small plate", 7, "CASE", [0, 0, 92]],
  "antenna-seated": ["antenna", "2.4 GHz antenna", 8, "BOARD", [0, 0, 108]],
  antenna: ["antenna", "Antenna plug", 8, "BOARD", [0, 0, 122]],
  board: ["board", "reSpeaker Lite board", 9, "BOARD", [0, 0, 136]],
  xiao: ["xiao", "XIAO ESP32S3", 9, "BOARD", [0, 0, 122]],
  screws: ["board-screws", "M2 x 6 screws", 9, "CASE", [0, 0, 158]],
};
const merged = new Map();
for (const [name, material, group, , , vertices, faces] of scene) {
  const spec = GROUPS[group];
  if (!spec) continue; // the loose antenna, the USB cable and the print-bed copy of the plinth
  if (name === "speaker-lead" || name === "xiao-pad" || name === "antenna-lead") continue; // drawn by the wiring tracer
  if (name === "print-plinth" && merged.has("plinth:orange")) continue;
  const screw = name === "m3-screw";
  const [part, label, step, bom, explode] = screw ? ["top-screws", "M3 x 6 screws", 6, "CASE", [0, 0, 76]] : spec;
  const key = part + ":" + material;
  if (!merged.has(key)) merged.set(key, { id: part + "__" + material, part, label, kind: part === "plinth" ? "printed" : "bought", step, bom, material, explode: [explode[0] / 1000, explode[2] / 1000, -explode[1] / 1000], corners: [] });
  const corners = merged.get(key).corners;
  const points = vertices.map(toModel);
  // Smooth shading up to 35 degrees, so cylinders are round and plates stay crisp.
  const normals = faces.map(([a, b, c]) => {
    const u = points[b].map((x, i) => x - points[a][i]);
    const w = points[c].map((x, i) => x - points[a][i]);
    return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  });
  const place = points.map((p) => p.map((x) => Math.round(x * 1e6)).join());
  const around = new Map();
  faces.forEach((face, f) => face.forEach((v) => { const k = place[v]; if (!around.has(k)) around.set(k, new Set()); around.get(k).add(f); }));
  const limit = Math.cos((35 * Math.PI) / 180);
  faces.forEach((face, f) => {
    const own = normals[f];
    const ownLength = Math.hypot(...own);
    if (!ownLength) return;
    for (const v of face) {
      const sum = [0, 0, 0];
      for (const other of around.get(place[v])) {
        const n = normals[other];
        const l = Math.hypot(...n);
        if (l && (n[0] * own[0] + n[1] * own[1] + n[2] * own[2]) / (l * ownLength) > limit) for (let k = 0; k < 3; k++) sum[k] += n[k];
      }
      const l = Math.hypot(...sum) || 1;
      corners.push([...points[v], sum[0] / l, sum[1] / l, sum[2] / l]);
    }
  });
}
const voice = [...merged.values()].map(({ corners, ...part }) => {
  const seen = new Map();
  const position = [];
  const normal = [];
  const index = corners.map((c) => {
    const key = c.map((x, i) => Math.round(x * (i < 3 ? 1e6 : 60))).join();
    if (!seen.has(key)) { seen.set(key, seen.size); position.push(...c.slice(0, 3)); normal.push(...c.slice(3)); }
    return seen.get(key);
  });
  return { ...part, position: Float32Array.from(position), normal: Float32Array.from(normal), index: Uint32Array.from(index) };
});
report("voice-assistant", writeGlb(path.join(site, "public/workbench/voice-assistant/kit.glb"), "Desktop voice assistant", voice), voice);
const slicer = JSON.parse(fs.readFileSync(path.join(site, "public/robot-guides/voice-assistant/print.json"), "utf8")).parts[0];
save("voice-assistant", {
  slug: "voice-assistant",
  printed: voice.filter((part) => part.kind === "printed").map((part) => ({
    id: part.part, name: part.label, ...measure(part), bed_mm: slicer.bounds, supports: "none", axis: UP, slicer_grams: slicer.grams,
  })),
});
