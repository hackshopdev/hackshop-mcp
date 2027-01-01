import { strict as assert } from "node:assert";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Box3, Scene, Sphere, Vector3 } from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { qwenClip, charm, flipper } from "./pocket.mjs";
import { xiaomi, qwenGlasses } from "./eyewear.mjs";
import { bittle } from "./bittle.mjs";
import { waveS3, trmnl, waveC6, note, core2 } from "./displays.mjs";
import { labelDetails } from "./labels.mjs";
import { reachy, duck } from "./robots.mjs";
import { clip, halo, omi } from "./wearables.mjs";

// GLTFExporter's binary path expects the browser's FileReader callbacks.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(bytes => {
      this.result = bytes;
      this.onloadend?.({ target: this });
    });
  }
};

const check = process.argv.includes("--check");
const only = process.argv.find(arg => arg.startsWith("--id="))?.slice(5);
let count = 0;
const selected = [
  reachy, duck, halo, omi, clip, waveS3, trmnl, waveC6, note, core2,
  bittle, xiaomi, qwenGlasses, qwenClip, charm, flipper,
];
assert(only !== "", "Pass a device ID to --id");
for (const author of selected) {
  const root = author();
  const id = root.name;
  if (only && id !== only) continue;
  const out = new URL("../../site/public/directory-models/" + id + "/", import.meta.url);
  const file = new URL("model.glb", out);
  if (!root.userData.labelVersion) labelDetails(root);
  const scene = new Scene();
  scene.name = "Hackshop " + id;
  scene.add(root);
  const binary = await new GLTFExporter().parseAsync(scene, { binary: true, trs: true });
  const bytes = Buffer.from(binary);
  assert.equal(bytes.toString("ascii",0,4),"glTF");
  assert.equal(bytes.readUInt32LE(4),2);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  assert.equal(bytes.toString("ascii",16,20),"JSON");
  const gltf = JSON.parse(bytes.toString("utf8",20,20+bytes.readUInt32LE(12)));
  assert.equal(gltf.buffers.length,1);
  assert(!gltf.buffers[0].uri && !gltf.images && !gltf.textures);
  assert(gltf.nodes.some(n => n.extras?.illustration && n.extras.deviceId === id && n.extras.labelVersion === 1));
  assert(gltf.materials.length >= 5);
  const loaded = await new GLTFLoader().parseAsync(binary, "");
  const names = new Set(), english = new Set(), japanese = new Set();
  const limits = new Box3().setFromObject(loaded.scene,true);
  const center = limits.getCenter(new Vector3());
  const spread = new Box3();
  const extent = limits.getSize(new Vector3());
  const radius = limits.getBoundingSphere(new Sphere()).radius;
  assert(extent.toArray().every(n => n > .007 && n < .35));
  let triangles = 0;
  loaded.scene.traverse(item => {
    if (!item.isMesh) return;
    assert(item.name && !names.has(item.name),id + " non-unique shape " + item.name);
    names.add(item.name);
    const { en, ja } = item.userData.illustrationDetail;
    assert(en && ja && en !== ja && !english.has(en) && !japanese.has(ja));
    assert(en.length <= 64 && ja.length <= 64, id + " detail exceeds gallery limit");
    english.add(en);
    japanese.add(ja);
    assert.equal(item.children.length,0);
    const { position, normal } = item.geometry.attributes;
    assert(normal?.count === position.count);
    for (const array of [position.array,normal.array]) assert(array.every(Number.isFinite));
    const index = item.geometry.index;
    const count = index ? index.count : position.count;
    assert.equal(count % 3,0);
    assert(!index || index.array.every(i => i < position.count));
    const a = new Vector3(), b = new Vector3(), c = new Vector3();
    for (let i=0; i<normal.count; i++) {
      assert(Math.abs(a.fromBufferAttribute(normal,i).lengthSq()-1)<.002, item.name + " invalid normal");
    }
    const vertex = (target, i) => target.fromBufferAttribute(position,index ? index.getX(i) : i);
    for (let i=0; i<count; i+=3) {
      vertex(a,i);
      vertex(b,i+1).sub(a);
      vertex(c,i+2).sub(a);
      assert(b.cross(c).lengthSq() > 1e-15, item.name + " degenerate triangle");
    }
    triangles += count / 3;
    const box = new Box3().setFromObject(item);
    assert(box.getSize(new Vector3()).length() > 0);
    const move = box.getCenter(new Vector3()).sub(center).divide(extent).multiplyScalar(1.45*radius);
    spread.union(box.translate(move));
  });
  assert(names.size >= 10 && names.size <= 255);
  assert(spread.getBoundingSphere(new Sphere()).radius > radius*1.05);
  assert(triangles <= 48000 && bytes.length < 1500000);
  if (check) {
    assert(bytes.equals(await readFile(file)), "Regenerate " + fileURLToPath(file));
  } else {
    await mkdir(out,{recursive:true});
    await writeFile(file,bytes);
  }
  console.log(id, names.size, "shapes,", gltf.materials.length, "materials,", triangles, "triangles,", bytes.length, "bytes");
  count++;
}
assert.equal(count,only ? 1 : selected.length);
