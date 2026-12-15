// Offline export step. Preserve the meshopt geometry and prop metadata verbatim.
// Run from site with node studio/optimize-room.mjs /path/to/The-Hack-Shop-V2/public/Room.glb
import assert from "node:assert/strict";
import fs from "node:fs";
import sharp from "sharp";

const src = fs.readFileSync(process.argv[2]);
assert.equal(src.toString("ascii", 0, 4), "glTF");
const end = 20 + src.readUInt32LE(12);
const doc = JSON.parse(src.toString("utf8", 20, end));
const bin = src.subarray(end + 8);
const align = (n) => (n + 3) & ~3;
const pieces = [];
let before = 0, after = 0;
for (const img of doc.images) {
  const view = doc.bufferViews[img.bufferView];
  assert.equal(view.buffer, 0);
  assert.equal(view.byteOffset, before, "Expected a contiguous texture block");
  let bytes = bin.subarray(before, before + view.byteLength);
  before += align(view.byteLength);
  if (/Diffuse|Rough|nor_gl/.test(img.name)) {
    const smaller = await sharp(bytes).resize({width:1024, withoutEnlargement:true})
      .jpeg({quality:86, chromaSubsampling:"4:4:4", mozjpeg:true}).toBuffer();
    if (smaller.length < bytes.length) {
      bytes = smaller;
      img.mimeType = "image/jpeg";
    }
  }
  view.byteOffset = after;
  view.byteLength = bytes.length;
  pieces.push(bytes, Buffer.alloc(align(bytes.length) - bytes.length));
  after += align(bytes.length);
}
const shift = (v) => {
  if (v?.buffer === 0) {
    assert(v.byteOffset >= before);
    v.byteOffset += after - before;
  }
};
const textures = new Set(doc.images.map(i => i.bufferView));
doc.bufferViews.forEach((v, i) => {
  if (!textures.has(i)) shift(v);
  shift(v.extensions?.EXT_meshopt_compression);
});
doc.buffers[0].byteLength += after - before;
const raw = Buffer.from(JSON.stringify(doc));
const json = Buffer.concat([raw,Buffer.alloc(align(raw.length)-raw.length,32)]);
const header = Buffer.from(src.subarray(0,20));
const chunk = Buffer.from(src.subarray(end,end+8));
const payload = Buffer.concat([...pieces,bin.subarray(before)]);
header.writeUInt32LE(28+json.length+payload.length,8);
header.writeUInt32LE(json.length,12);
chunk.writeUInt32LE(payload.length,0);
fs.writeFileSync("public/studio-assets/room.glb",Buffer.concat([header,json,chunk,payload]));
console.log("Room GLB",src.length,"=>",header.readUInt32LE(8));
