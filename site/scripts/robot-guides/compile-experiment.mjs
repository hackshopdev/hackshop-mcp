// Build the web edition from a reviewed offline export. Requires the matching
// original app sources and their pinned dependencies from the same workshop.
import { strict as assert } from "node:assert";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

const [scripts, exportsDir, out] = process.argv.slice(2);
assert(scripts && exportsDir && out, "Supply the scripts, exported projects and output folders");
const paint = readFileSync(new URL("./experiment-frames.js", import.meta.url), "utf8");
for (const [slug, folder, name, offline, scene] of [
  ["camera-rover", "phone-rover", "view.js", "Camera-rover", "world"],
  ["twin-arm-table", "arm-table", "app.js", "Arm-table", "scene"],
]) {
  const dir = resolve(scripts, folder);
  const entry = resolve(dir, name);
  const { build } = createRequire(entry)("esbuild");
  const html = readFileSync(resolve(exportsDir, folder, offline + ".html"), "utf8");
  async function compile(options) {
    const result = await build({
      bundle: true, write: false, minify: true, legalComments: "inline", format: "iife",
      ...(name === "app.js" ? { external: ["node:*", "module"], define: { "import.meta.url": "self.location.href" } } : {}),
      ...options,
    });
    return result.outputFiles[0].text.replaceAll("</script", "<\\/script");
  }

  // Refuse an unmatched export. Only the live paint call changes. The second
  // render in each file is used for movie capture and keeps full detail.
  const before = await compile({ entryPoints: [entry] });
  const index = html.indexOf(before);
  assert(index >= 0 && index === html.lastIndexOf(before), "Rebuild the original project first");
  const app = readFileSync(entry, "utf8");
  const call = "renderer.render(" + scene + ", camera)";
  assert.equal(app.split(call).length, 3, "Review the live and film paint calls");
  const contents = paint + "\nconst paintExperiment = experimentFrames()\n" +
    app.replace(call, "paintExperiment(renderer, " + scene + ", camera)");
  const after = await compile({ stdin: { contents, resolveDir: dir, sourcefile: name } });
  const updated = html.slice(0, index) + after + html.slice(index + before.length);
  const target = resolve(out, slug);
  mkdirSync(target, { recursive: true });
  writeFileSync(resolve(target, "lab.bin"), gzipSync(updated));
}
