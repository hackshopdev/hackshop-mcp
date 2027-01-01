/**
 * Static gallery exports from the annotated board studies.
 * Run with node --import tsx scripts/directory-models/from-studies.ts.
 * Writing requires --out=<directory>. --check verifies deployed files offline.
 */
import { strict as assert } from "node:assert";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import * as T from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Study } from "../../site/lib/models/studies/study";
import type { ModelPart } from "../../site/lib/models/types";
import { details } from "./from-studies-details.js";
import { prepare, solid, surface } from "./from-studies-geometry.js";

const require = createRequire(import.meta.url);
const { studyModel }: typeof import("../../site/lib/models/studies/study") =
  require("../../site/lib/models/studies/study.ts");

if (!globalThis.FileReader) Object.defineProperty(globalThis, "FileReader", {
  value: class {
    result?: ArrayBuffer;
    onloadend?: () => void;
    readAsArrayBuffer(blob: Blob) {
      blob.arrayBuffer().then(bytes => { this.result = bytes; this.onloadend?.(); });
    }
  },
});

// The hand-authored models managed by build.mjs have their own poses and
// details. Never discover exports by scanning the entire study directory.
const batches = {
  atoms: "atomStudies", lily: "lilyStudies", vision: "visionStudies",
  sensing: "sensingStudies", desk: "deskStudies", interfaces: "interfaceStudies",
};
const args = process.argv.slice(2);
const check = args.includes("--check");
const sample = args.includes("--sample");
const batch = args.find(a => a.startsWith("--batch="))?.slice(8);
const only = args.find(a => a.startsWith("--id="))?.slice(5);
const out = args.find(a => a.startsWith("--out="))?.slice(6);
const library = fileURLToPath(new URL("../../site/public/directory-models", import.meta.url));
assert(args.every(a => /^(--check|--sample|--batch=[a-z]+|--id=[a-z0-9-]+|--out=.+)$/.test(a)), "Unknown argument");
assert(out || (check && !sample), "Use --out=<directory> or --check. --sample requires a separate --out directory.");
assert(!batch || (!sample && Object.hasOwn(batches, batch)), "Unknown batch or incompatible --sample option");
const destination = resolve(out || library);
if (sample) assert(destination !== resolve(library), "Keep samples separate from the published models");

function studies() {
  const modules = sample ? { featured: "studies" } : batches;
  const all: Study[] = [];
  for (const [file, key] of Object.entries(modules)) {
    if (batch && file !== batch) continue;
    const source = require("../../site/lib/models/studies/" + file + ".ts");
    const list = source[key] ?? source.studies;
    assert(Array.isArray(list) && list.length, file + ".ts is missing " + key);
    all.push(...list);
  }
  const eligible = all.filter(item => item.deviceId !== "flipper-zero");
  assert.equal(new Set(eligible.map(s => s.deviceId)).size, eligible.length, "Duplicate study IDs");
  const selected = eligible.filter(item => !only || item.deviceId === only);
  assert(selected.length, "Unknown or excluded study " + only);
  return selected;
}

const kana = /[ぁ-んァ-ヶ一-龯]/;

function vocabulary() {
  const used = new Set<string>();
  return (name: string, extra = "") => {
    const suffix = extra ? " · " + extra : "";
    let number = "";
    let text: string;
    for (let i = 1; ; i++) {
      number = i === 1 ? "" : " " + i;
      const n = 64 - number.length - suffix.length;
      text = (name.length <= n ? name : name.slice(0, n - 1) + "…") + suffix + number;
      if (!used.has(text)) break;
    }
    used.add(text);
    return text;
  };
}

function illustration(study: Study) {
  const model = studyModel(study);
  const scene = new T.Scene();
  const root = new T.Group();
  root.name = study.deviceId;
  root.scale.setScalar(.001);
  if (model.orientation === "flat") root.rotation.x = -Math.PI / 2;
  root.userData = {
    creator: "Hackshop", illustration: true, labelVersion: 1, deviceId: study.deviceId,
    studyDerived: true, scaleVerified: false, envelopeMm: model.outer,
    estimatedDimensions: model.estimatedDimensions, sources: model.sources,
  };
  scene.name = "Hackshop " + study.deviceId;
  scene.add(root);
  const en = vocabulary(), ja = vocabulary();
  const cache = new Map<T.BufferGeometry, T.BufferGeometry>();
  function layer(part: ModelPart) {
    const group = new T.Group();
    group.name = "assembly-" + part.id;
    group.position.set(...part.position);
    group.rotation.z = T.MathUtils.degToRad(part.rotationZ ?? 0);
    root.add(group);
    const name = part.name.trim();
    const translated = part.nameJa!.trim();
    const nameJa = kana.test(translated) ? translated : translated + " 部品";
    assert(name && translated, "Missing bilingual name " + part.id);
    const add: Parameters<typeof details>[2] = ([english, japanese], input, material, at, rotation) => {
      if (!cache.has(input)) cache.set(input, prepare(input));
      const mesh = new T.Mesh(cache.get(input)!, material);
      const key = group.children.length;
      mesh.name = "shape-" + root.children.length + "-" + key;
      if (at) mesh.position.set(...at);
      if (rotation) mesh.rotation.set(...rotation);
      mesh.userData = {
        partId: part.id, kind: part.kind, approximate: true, decoration: key > 0,
        illustrationDetail: { en: en(name, english), ja: ja(nameJa, japanese) },
      };
      group.add(mesh);
    };
    add(["", ""], solid(part), surface(part));
    details(part, model, add);
  }
  for (const part of model.parts) {
    assert(part.position.every(Number.isFinite) && part.size.every(n => n > 0 && Number.isFinite(n)));
    assert(!part.stl, "External stand meshes are outside this illustration");
    try { layer(part); } catch (error) {
      throw new Error(study.deviceId + " / " + part.id, { cause: error });
    }
  }
  return scene;
}

function parse(bytes: Buffer) {
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  assert.equal(bytes.toString("ascii", 16, 20), "JSON");
  return JSON.parse(bytes.toString("utf8", 20, 20 + bytes.readUInt32LE(12))) as {
    nodes: { extras?: { deviceId?: string; studyDerived?: boolean; labelVersion?: number } }[];
    buffers: { uri?: string }[]; materials: unknown[]; textures?: unknown; images?: unknown;
  };
}

async function validate(study: Study, binary: ArrayBuffer) {
  const bytes = Buffer.from(binary);
  const gltf = parse(bytes);
  assert.equal(gltf.buffers.length, 1);
  assert(!gltf.buffers[0]!.uri && !gltf.images && !gltf.textures);
  assert(gltf.nodes.some(n => n.extras?.studyDerived && n.extras.deviceId === study.deviceId && n.extras.labelVersion === 1));
  const { scene } = await new GLTFLoader().parseAsync(binary, "");
  const seen = new Set<string>(), en = new Set<string>(), ja = new Set<string>(), main = new Set<string>();
  const bounds = new T.Box3().setFromObject(scene, true);
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  const radius = size.length() / 2;
  const spread = new T.Box3();
  assert(size.toArray().every(n => n > 0 && Number.isFinite(n)), "Invalid bounds");
  let triangles = 0;
  scene.traverse(node => {
    const mesh = node as T.Mesh;
    if (!mesh.isMesh) return;
    assert(!mesh.children.length && mesh.name && !seen.has(mesh.name));
    seen.add(mesh.name);
    const { illustrationDetail: label, partId, decoration } = mesh.userData;
    assert(label.en && label.ja && label.en !== label.ja && !en.has(label.en) && !ja.has(label.ja));
    assert(kana.test(label.ja) && label.en.length <= 64 && label.ja.length <= 64);
    en.add(label.en);
    ja.add(label.ja);
    if (!decoration) main.add(partId);
    const box = new T.Box3().setFromObject(mesh);
    assert(box.getSize(new T.Vector3()).length() > 0);
    spread.union(box.translate(box.getCenter(new T.Vector3()).sub(center).divide(size).multiplyScalar(1.45 * radius)));
    const { position, normal } = mesh.geometry.attributes;
    assert(normal && position && normal.count === position.count);
    assert(position.array.every(Number.isFinite));
    const index = mesh.geometry.index;
    assert(index && !(index.count % 3) && index.array.every(i => i < position.count));
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < normal.count; i++)
      assert(Math.abs(a.fromBufferAttribute(normal, i).lengthSq() - 1) < .002, partId + " invalid normal");
    for (let i = 0; i < index.count; i += 3) {
      a.fromBufferAttribute(position, index.getX(i));
      b.fromBufferAttribute(position, index.getX(i + 1)).sub(a);
      c.fromBufferAttribute(position, index.getX(i + 2)).sub(a);
      assert(b.cross(c).lengthSq() > 1e-15, partId + " degenerate triangle");
    }
    triangles += index.count / 3;
  });
  const id = study.deviceId;
  assert.equal(main.size, study.parts.length, id + " missing study parts");
  assert(gltf.materials.length >= 5 && seen.size > 10 && seen.size <= 255, id + " shape count " + seen.size);
  assert(spread.getSize(new T.Vector3()).length() > 2.1 * radius, id + " insufficient separation");
  assert(triangles <= 48000 && bytes.length < 1500000, id + " exceeds mobile budget");
  return { bytes, triangles, count: seen.size };
}

async function existing(path: string) {
  try { return await readFile(path); }
  catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err;
    return null;
  }
}

const started = performance.now();
const generated: { dir: string; path: string; bytes: Buffer }[] = [];
let shapes = 0, length = 0, max = 0;
const selected = studies();
for (const study of selected) {
  const id = study.deviceId;
  assert(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id), "Invalid identifier " + id);
  const binary = await new GLTFExporter().parseAsync(illustration(study), { binary: true, trs: true });
  assert(binary instanceof ArrayBuffer);
  const { bytes, count, triangles } = await validate(study, binary);
  const dir = join(destination, id), path = join(dir, "model.glb");
  const prior = await existing(path);
  if (check) assert(prior && prior.equals(bytes), "Regenerate " + path);
  else if (!prior?.equals(bytes)) {
    if (prior) assert(parse(prior).nodes.some(n => n.extras?.studyDerived && n.extras.deviceId === id),
      "Refusing to replace a hand-authored model at " + path);
    generated.push({ dir, path, bytes });
  }
  shapes += count;
  length += bytes.length;
  max = Math.max(max, bytes.length);
  console.log(id, count, "shapes,", triangles, "triangles,", bytes.length, "bytes");
}

// No writes until every selected study has passed validation.
if (!check && generated.length) {
  await mkdir(destination, { recursive: true });
  const base = await realpath(destination);
  for (const { dir } of generated) {
    await mkdir(dir, { recursive: true });
    assert((await realpath(dir)).startsWith(base + sep), "Unexpected directory link " + dir);
  }
  for (const { path, bytes } of generated) await writeFile(path, bytes);
}
console.log(selected.length, "models,", shapes, "shapes,", length, "bytes, largest", max,
  "bytes,", generated.length, "changed in", Math.round(performance.now() - started), "ms");
