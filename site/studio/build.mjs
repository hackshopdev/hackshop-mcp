// Build only browser assets. Source guides and fabrication files stay in their existing locations.
import assert from "node:assert/strict";
import { gunzipSync } from "node:zlib";
import { motionIndices } from "./motion.mjs";
import { workshopFile } from "./guide-file.mjs";
import { japaneseEdition } from "./guide-editions.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { zipSync } from "three/addons/libs/fflate.module.js";

const src = path.dirname(fileURLToPath(import.meta.url));
const site = path.dirname(src);
const out = path.join(site, "public/studio-assets/runtime");
const read = (name) => fs.readFileSync(path.join(src, name), "utf8");
const guides = (name) => JSON.parse(fs.readFileSync(path.join(site, "lib/robot-guides", name + ".json"), "utf8"));
const printing = guides("printing");

fs.mkdirSync(out, { recursive: true });
const projects = [
  ["twin-arm-table", "Twin-arm table", "SO-ARM101"],
  ["camera-rover", "Camera rover", "iRobot Create 3 + Pixel 3a"],
  ["voice-assistant"],
  ["tracking-camera"],
].map(([slug, title, subject]) => {
  const guide = guides(slug);
  const copy = guide.en ?? guide;
  const url = "/robot-guides/" + slug + "/";
  const file = (name) => fs.readFileSync(path.join(site, "public", url, name));
  const prints = JSON.parse(file("print.json")).parts.map(part => ({ ...part, copy: printing[part.id][0] }));
  const diagrams = {};
  const files = new Set(["guide.pdf", "template.pdf", "print.json", "print.zip", "notices.txt", "checklist.csv", "connections.csv"]);
  assert.equal(copy.steps.length, 10);
  for (const step of copy.steps) {
    for (const id of step.parts) assert(copy.parts[id]);
    for (const id of step.tools) assert(copy.tools[id]);
    const drawing = step.plate + ".svg";
    diagrams[step.plate] = url + drawing;
    files.add(drawing);
    for (const name of step.files) files.add(name);
  }
  for (const { id } of prints) {
    for (const ext of ["3mf", "step", "stl"]) files.add(id + "." + ext);
  }
  const packFiles = [...files];
  for (const ja of [false, true]) {
    const pack = Object.fromEntries(packFiles.map(name => {
      assert(/^[a-z0-9_.-]+$/i.test(name), name);
      return [name, new Uint8Array(file(workshopFile(name, ja)))];
    }));
    const mtime = ja ? new Date(2027, 0, 1) : new Date(2026, 11, 15);
    fs.writeFileSync(path.join(out, slug + (ja ? ".ja.zip" : ".zip")), zipSync(pack, { level: 5, mtime }));
  }
  return { ...copy, slug, title: title ?? copy.title, subject: subject ?? copy.subject,
    prints, diagrams, packFiles, image: url + "poster.jpg", notices: file("notices.txt").toString() };
});

fs.writeFileSync(path.join(out, "projects.json"), JSON.stringify(projects));
const translations = await Promise.all(projects.map(async p => {
  const edition = await japaneseEdition(p, guides(p.slug), printing);
  const diagrams = Object.fromEntries(Object.keys(p.diagrams).map(key =>
    [key, "/robot-guides/" + p.slug + "/" + workshopFile(key + ".svg", true)]));
  return { ...edition, diagrams };
}));
fs.writeFileSync(path.join(out, "projects.ja.json"), JSON.stringify(translations));
const trackerMesh = fs.readFileSync(path.join(site, "public/robot-guides/tracking-camera/model.bin"));
const motion = await motionIndices(JSON.parse(gunzipSync(trackerMesh)));
fs.writeFileSync(path.join(out, "motion.json"), JSON.stringify(motion));
const html = read("index.html")
  .replace("/* panels */", () => read("field.css") + read("tracker.css"))
  .replace("<!-- panels -->", () => read("field.html") + read("tracker.html"));
fs.writeFileSync(path.join(out, "index.html"), html);
await build({
  entryPoints: [path.join(src, "viewer.js")],
  outfile: path.join(out, "viewer.js"),
  bundle: true,
  minify: true,
  platform: "browser",
  legalComments: "inline",
  format: "iife",
});
console.log("Studio assets ready for", projects.length, "projects");
