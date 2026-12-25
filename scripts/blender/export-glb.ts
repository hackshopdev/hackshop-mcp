// Exports hackshop's procedural three.js gadget models to binary glTF (.glb)
// so Blender (scripts/blender/render_product.py) can make product renders.
//
// Usage (repo root; scripts/blender/render.sh does all of this for you):
//   esbuild scripts/blender/export-glb.ts --bundle --platform=node --format=esm \
//     --external:@napi-rs/canvas --outfile=$TMPDIR/export-glb.mjs
//   node $TMPDIR/export-glb.mjs [--out DIR] [--model board|orb|boards|all|<deviceId>,...] [--texture-scale N]
//   ("boards" = every model in site/lib/models/boards/index.ts; "all" = 1.75C board + orb)
//
// Why bundle instead of `npx tsx`: the repo root is "type": "module" but
// site/ is not, so tsx loads site/lib/models/*.ts as CommonJS and they get
// three's CJS build while this script gets the ESM build (two THREE copies,
// plus require(esm) link errors on three/examples). Bundling gives one copy.
// render.sh installs three/esbuild/@napi-rs/canvas into a scratch dir
// ($HACKSHOP_RENDER_DEPS, default $TMPDIR), so package.json is never touched.
//
// What it does:
// - builds the Waveshare ESP32-S3-Touch-AMOLED-1.75C board model ("board")
//   and/or the Muse Desk Orb recipe assembly ("orb") with the site's own
//   buildBoard(), swaps the printed-stand placeholder for the real desk-stand
//   STL, scales millimetres to metres and sets the ground at y = 0;
// - keeps every object named by its part id (case, glass, amoled,
//   amoled-face, printed-stand, usb-c-data-cable, ...) and writes kind/shape/
//   finish/source/approx as glTF extras, which Blender imports as custom properties;
// - names each material "<partId>__<finish>" so the Blender side can upgrade
//   materials without guessing from colours;
// - draws the AMOLED avatar UI and PCB textures with @napi-rs/canvas when it
//   can be imported, embedding them in the GLB. Without it the screen gets no
//   texture and render_product.py substitutes a procedural emissive glow.

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";

const HERE = dirname(fileURLToPath(import.meta.url));
// When bundled, HERE is the bundle's directory, so also try env and cwd.
const ROOT =
  [process.env.HACKSHOP_ROOT, resolve(HERE, "../.."), process.cwd(), resolve(process.cwd(), "..")]
    .filter((dir): dir is string => Boolean(dir))
    .find((dir) => existsSync(join(dir, "site/lib/models/build.ts"))) ?? process.cwd();
const DEVICE_ID = "waveshare-esp32-s3-touch-amoled-1-75c";

// ---------------------------------------------------------------------------
// CLI

function argValue(name: string, fallback: string): string {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1]! : fallback;
}

const OUT_DIR = resolve(argValue("out", join(process.env.TMPDIR ?? "/tmp", "hackshop-blender-out")));
const WHICH = argValue("model", "all");
const TEXTURE_SCALE = Math.max(1, Number(argValue("texture-scale", "2")));

// ---------------------------------------------------------------------------
// Node polyfills for GLTFExporter (binary path uses FileReader + Blob, and
// canvas textures go through OffscreenCanvas.convertToBlob).

class FileReaderShim {
  result: ArrayBuffer | string | null = null;
  error: unknown = null;
  onload: ((event: { target: FileReaderShim }) => void) | null = null;
  onloadend: ((event: { target: FileReaderShim }) => void) | null = null;
  onerror: ((event: { target: FileReaderShim }) => void) | null = null;

  private finish(promise: Promise<ArrayBuffer | string>): void {
    promise.then(
      (value) => {
        this.result = value;
        this.onload?.({ target: this });
        this.onloadend?.({ target: this });
      },
      (error) => {
        this.error = error;
        this.onerror?.({ target: this });
        this.onloadend?.({ target: this });
      },
    );
  }

  readAsArrayBuffer(blob: Blob): void {
    this.finish(blob.arrayBuffer());
  }

  readAsDataURL(blob: Blob): void {
    this.finish(
      blob
        .arrayBuffer()
        .then((buf) => `data:${blob.type || "application/octet-stream"};base64,${Buffer.from(buf).toString("base64")}`),
    );
  }
}

const g = globalThis as Record<string, unknown>;
if (typeof g.FileReader === "undefined") g.FileReader = FileReaderShim;

type CanvasFactory = (width: number, height: number) => OffscreenCanvas | null;

async function canvasFactory(): Promise<{ create: CanvasFactory | undefined; note: string }> {
  try {
    const napi = (await import("@napi-rs/canvas")) as typeof import("@napi-rs/canvas");
    // napi canvases already implement convertToBlob(); GLTFExporter creates its
    // scratch canvas through OffscreenCanvas when there is no document.
    if (typeof g.OffscreenCanvas === "undefined") g.OffscreenCanvas = napi.Canvas;
    if (typeof g.ImageData === "undefined") g.ImageData = napi.ImageData;
    const create: CanvasFactory = (width, height) =>
      new napi.Canvas(Math.round(width * TEXTURE_SCALE), Math.round(height * TEXTURE_SCALE)) as unknown as OffscreenCanvas;
    return { create, note: `canvas textures drawn with @napi-rs/canvas at ${TEXTURE_SCALE}x` };
  } catch {
    return {
      create: undefined,
      note: "@napi-rs/canvas not available: screen/PCB canvas textures skipped (Blender substitutes an emissive screen)",
    };
  }
}

/**
 * napi canvases expose a data() method, so GLTFExporter mistakes them for
 * DataTexture images and writes all-zero PNGs. Swap each canvas for real RGBA
 * pixels instead. The DataTexture path ignores flipY (putImageData skips the
 * flip transform), so rows are flipped here to match what drawImage would do.
 */
function canvasTexturesToPixels(root: THREE.Object3D): number {
  const done = new Set<THREE.Texture>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      for (const value of Object.values(material)) {
        // Duck-typed: a second copy of three in a bundle breaks instanceof.
        if (!(value as THREE.Texture | null)?.isTexture || done.has(value as THREE.Texture)) continue;
        const texture = value as THREE.Texture;
        const image = texture.image as { width: number; height: number; getContext?: (k: "2d") => CanvasRenderingContext2D };
        if (!image?.getContext) continue;
        const { width, height } = image;
        const src = image.getContext("2d").getImageData(0, 0, width, height).data;
        const data = new Uint8ClampedArray(src.length);
        const row = width * 4;
        for (let y = 0; y < height; y += 1) {
          const from = texture.flipY ? (height - 1 - y) * row : y * row;
          data.set(src.subarray(from, from + row), y * row);
        }
        texture.image = { data, width, height };
        done.add(texture);
      }
    }
  });
  return done.size;
}

// ---------------------------------------------------------------------------
// Model loading

interface Target {
  slug: string;
  label: string;
  load: () => Promise<import("../../site/lib/models/types").BoardModel>;
}

const BOARD_TARGET = (deviceId: string): Target => ({
  slug: deviceId,
  label: `${deviceId} board model`,
  load: async () => {
    const { getBoardModel } = await import("../../site/lib/models/boards");
    const model = getBoardModel(deviceId);
    if (!model) throw new Error(`No board model for ${deviceId}`);
    return model;
  },
});

const TARGETS: Record<string, Target> = {
  board: { ...BOARD_TARGET(DEVICE_ID), label: "Waveshare ESP32-S3-Touch-AMOLED-1.75C board model (with printed stand and cable)" },
  orb: {
    slug: "muse-desk-orb",
    label: "Muse Desk Orb assembly (sealed purchased orb + printed stand + data cable)",
    load: async () => (await import("../../site/lib/models/assemblies/muse-desk-orb")).MUSE_DESK_ORB_PACKAGE.model,
  },
};

/** --model board | orb | boards | all | <deviceId>[,<deviceId>...] */
async function resolveTargets(which: string): Promise<Target[]> {
  const { MODEL_DEVICE_IDS } = await import("../../site/lib/models/boards");
  const out: Target[] = [];
  for (const key of which.split(",").map((k) => k.trim()).filter(Boolean)) {
    if (key === "all") out.push(TARGETS.board!, TARGETS.orb!);
    else if (key === "boards") out.push(...MODEL_DEVICE_IDS.map(BOARD_TARGET));
    else if (TARGETS[key]) out.push(TARGETS[key]!);
    else if (MODEL_DEVICE_IDS.includes(key)) out.push(BOARD_TARGET(key));
    else throw new Error(`Unknown --model ${key}; use board, orb, boards, all or a device id`);
  }
  return out.filter((t, i) => out.findIndex((o) => o.slug === t.slug) === i);
}

async function loadStandStl(publicUrl: string): Promise<THREE.BufferGeometry> {
  // part.stl is a site URL such as /cad/<device-id>/desk-stand.stl.
  const file = join(ROOT, "site/public", publicUrl.replace(/^\/+/, ""));
  const bytes = await readFile(file);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new STLLoader().parse(buffer);
}

interface PartRecord {
  id: string;
  name: string;
  kind: string;
  shape: string;
  finish: string;
  approx: boolean;
  external: boolean;
  source: "procedural" | "stl";
  sizeMm: number[];
  positionMm: number[];
}

async function exportTarget(target: Target, createCanvas: CanvasFactory | undefined): Promise<void> {
  const buildModule = await import("../../site/lib/models/build");
  const { buildBoard, attachStlGeometry } = buildModule;
  // finishFor() (when the builder has it) resolves kind defaults and the
  // printed-plastic override; fall back to the declared finish.
  const finishOf = (part: import("../../site/lib/models/types").ModelPart): string =>
    (buildModule as { finishFor?: (p: typeof part) => string }).finishFor?.(part) ?? part.finish ?? "default";
  const model = await target.load();
  const board = buildBoard(model, { createCanvas: createCanvas as never });

  const records: PartRecord[] = [];
  for (const part of model.parts) {
    let source: PartRecord["source"] = "procedural";
    if (part.stl && part.stlMatrix) {
      attachStlGeometry(board, part.id, await loadStandStl(part.stl));
      source = "stl";
    }
    const finish = finishOf(part);
    records.push({
      id: part.id,
      name: part.name,
      kind: part.kind,
      shape: part.shape,
      finish,
      approx: Boolean(part.approx),
      external: Boolean(part.external),
      source,
      sizeMm: [...part.size],
      positionMm: [...part.position],
    });
  }

  // Strip editor-only helpers and tag everything for the Blender side.
  const outlines: THREE.Object3D[] = [];
  board.group.traverse((object) => {
    if ((object as THREE.LineSegments).isLineSegments) outlines.push(object);
  });
  for (const line of outlines) line.removeFromParent();

  for (const [id, built] of board.parts) {
    const finish = finishOf(built.part);
    built.mesh.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      const isDetail = mesh !== built.mesh;
      const p = built.part;
      mesh.userData = {
        partId: id,
        kind: p.kind,
        shape: p.shape,
        source: p.stl ? "stl" : "procedural",
        finish,
        partName: p.name,
        approx: Boolean(p.approx),
        detail: isDetail,
        external: Boolean(p.external),
        // Geometry hints for scripts/blender/detail.py (millimetres, board frame).
        sizeMm: p.size,
        axis: p.axis ?? "z",
        radiusMm: p.radius ?? 0,
        thicknessMm: p.thickness ?? 0,
        hollow: Boolean(p.hollow),
        wallMm: p.hollow?.wall ?? 0,
        cutouts: p.cutouts?.length ?? 0,
        color: p.color,
      };
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        material.name = `${mesh.name || id}__${isDetail ? "detail" : finish}`;
        // memo holds THREE.Color objects; keep extras JSON-clean.
        material.userData = {};
      }
    });
  }

  const converted = canvasTexturesToPixels(board.group);
  if (converted) process.stdout.write(`${target.slug}: ${converted} canvas texture(s) converted to RGBA pixels\n`);

  // Millimetres -> metres, and rest the lowest point on the ground plane.
  const root = new THREE.Group();
  root.name = target.slug;
  board.group.name = `${target.slug}-model`;
  root.add(board.group);
  root.scale.setScalar(0.001);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true);
  root.position.y = -box.min.y;
  root.position.x = -(box.min.x + box.max.x) / 2;
  root.position.z = -(box.min.z + box.max.z) / 2;
  root.updateMatrixWorld(true);

  const scene = new THREE.Scene();
  scene.name = target.slug;
  scene.add(root);

  const exporter = new GLTFExporter();
  const glb = (await exporter.parseAsync(scene, { binary: true, onlyVisible: true, maxTextureSize: 2048 })) as ArrayBuffer;

  await mkdir(OUT_DIR, { recursive: true });
  const glbPath = join(OUT_DIR, `${target.slug}.glb`);
  await writeFile(glbPath, Buffer.from(glb));
  const finalBox = new THREE.Box3().setFromObject(root, true);
  const size = finalBox.getSize(new THREE.Vector3());
  await writeFile(
    join(OUT_DIR, `${target.slug}.parts.json`),
    `${JSON.stringify(
      {
        slug: target.slug,
        label: target.label,
        deviceId: model.deviceId,
        name: model.name,
        orientation: model.orientation,
        outerMm: model.outer,
        unit: "metre (glTF, Y-up)",
        sizeMm: [size.x, size.y, size.z].map((n) => Math.round(n * 10000) / 10),
        parts: records,
      },
      null,
      2,
    )}\n`,
  );
  process.stdout.write(
    `wrote ${glbPath} (${(glb.byteLength / 1024).toFixed(1)} KiB, ${records.length} parts, ` +
      `${size.x * 1000 | 0}x${size.y * 1000 | 0}x${size.z * 1000 | 0} mm)\n`,
  );
}

const { create, note } = await canvasFactory();
process.stdout.write(`${note}\n`);
for (const target of await resolveTargets(WHICH)) {
  await exportTarget(target, create);
}
