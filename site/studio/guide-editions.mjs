// Build-time only. Compile the same local Japanese text module as the guide
// pages. The standalone asset builder also runs on Node without a TS loader.
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { transform } from "esbuild";

let copy;
async function sharedTranslation() {
  const source = await readFile(new URL("../lib/robot-guides/ja.ts", import.meta.url), "utf8");
  const { code } = await transform(source, { loader: "ts", format: "esm" });
  return (await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"))).japanese;
}

export async function japaneseEdition(project, source, printing) {
  const translated = source.ja ?? (await (copy ??= sharedTranslation()))({ slug: project.slug, en: project });
  const steps = ({ parts, tools, plate, files, view, link }) => ({ parts, tools, plate, files, view, url: link?.[1] });
  assert.deepEqual(translated.steps.map(steps), project.steps.map(steps), project.slug);
  for (const [id, part] of Object.entries(project.parts)) {
    assert.deepEqual(translated.parts[id][3], part[3], project.slug + "/" + id);
  }
  const prints = project.prints.map(part => {
    const label = printing[part.id][1];
    assert.ok(label?.length, part.id);
    return { ...part, copy: label };
  });
  return { ...project, ...translated, prints };
}
