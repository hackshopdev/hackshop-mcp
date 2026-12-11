import { openSync, readSync, closeSync, readFileSync, statSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import published from "../site/lib/catalog-render-sources.json";

type Reference = { source: string; detail: string; detailJa: string };

function header(path: string) {
  const fd = openSync(path, "r");
  try {
    const bytes = Buffer.alloc(24);
    expect(readSync(fd, bytes, 0, bytes.length, 0)).toBe(bytes.length);
    return bytes;
  } finally {
    closeSync(fd);
  }
}

test("the gallery publishes the same bilingual reference notes as the Blender models", () => {
  const directory = "scripts/blender/catalog";
  const entries = readdirSync(directory).filter(file => file.endsWith(".json")).flatMap(file =>
    Object.entries(JSON.parse(readFileSync(join(directory, file), "utf8")) as Record<string, Reference>));
  expect(new Set(entries.map(([id]) => id)).size).toBe(entries.length);
  expect(Object.fromEntries(entries)).toEqual(published);
  for (const [id, ref] of entries) {
    expect(new URL(ref.source).protocol, id).toBe("https:");
    expect(ref.detail.trim(), id).toBeTruthy();
    expect(ref.detailJa, id).toMatch(/[ぁ-んァ-ヶ一-龯]/u);
  }
});

test("every new illustrated profile has a complete GLB, two stills and a shareable video", () => {
  for (const id of Object.keys(published)) {
    const base = join("site/public/renders", id);
    const model = join(base, "model.glb");
    const glb = header(model);
    expect(glb.toString("ascii", 0, 4), id).toBe("glTF");
    expect(glb.readUInt32LE(4), id).toBe(2);
    expect(glb.readUInt32LE(8), id).toBe(statSync(model).size);
    for (const still of ["hero.webp", "poster.webp"]) {
      expect(header(join(base, still)).toString("ascii", 8, 12), id).toBe("WEBP");
    }
    expect(header(join(base, "turntable.mp4")).toString("ascii", 4, 8), id).toBe("ftyp");
  }
});
