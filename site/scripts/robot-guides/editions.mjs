// Refresh both public viewers without regenerating CAD, images or the lab binaries.
// The original pair's English books contain export aliases, camera poses and SVGs.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { writeWorkshop } from "./workshop-ja.mjs";
import { japaneseEdition } from "../../studio/guide-editions.mjs";

const here = fileURLToPath(new URL(".", import.meta.url));
const input = resolve(here, "../../public/robot-guides");
const out = process.argv[2] ? resolve(process.argv[2]) : input;
const source = name => readFileSync(resolve(here, name), "utf8");
const read = name => JSON.parse(source("../../lib/robot-guides/" + name + ".json"));
const htmlTitle = title => title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
// The large viewer scripts (and the separate sequence files) can arrive
// several seconds after the markup. Keep only real links available until the
// handlers are wired. There is no dependency on WebGL for the instructions.
function firstView(template, ja, slug) {
  const styles = `<style>
#viewerBoot ~ header, #viewerBoot ~ main { display:none !important }
#viewerBoot { display:grid; justify-items:center; align-content:center; gap:16px; min-height:100svh; padding:24px 12px; text-align:center; background:#edf1f0; color:#18312f }
#viewerBoot img { width:min(100%,560px); max-height:48svh; object-fit:contain; border-radius:12px }
#viewerBoot span { display:block; color:#4c5e5b; font:500 13px/1.5 system-ui; margin-top:4px }
#viewerBoot p { margin:0; font:600 16px/1.45 system-ui; color:inherit }
#viewerBoot div { display:flex; flex-wrap:wrap; justify-content:center; gap:8px }
#viewerBoot a { display:inline-flex; align-items:center; min-height:44px; padding:8px 14px; border:1px solid #9bb1ad; border-radius:8px; background:white; color:#125449; font:600 14px/1.5 system-ui; text-decoration:none }
#viewerBoot a:first-child { background:#18312f; border-color:#18312f; color:white }
#viewerBoot a:focus-visible { outline:3px solid #007b65; outline-offset:2px }
#viewerBoot a:hover { text-decoration:underline }
body:not([data-ready]) #bar button, body:not([data-ready]) #model3d:not([hidden]) ~ .toolbar { visibility:hidden }
</style>`;
  const preview = `<section id="viewerBoot" data-boot>
  <img src="poster.jpg" alt="">
  <p role="status">${ja ? "ガイドを読み込んでいます…" : "Opening the guide…"}
    <span>${ja ? "3Dイメージ・実機未製作" : "3D concept · Not physically built"}</span>
  </p>
  <div>
    <a href="${ja ? "/ja" : ""}/guides/${slug}#assembly" target="_top">${ja ? "手順を読む" : "Read the steps"}</a>
    <a href="${ja ? "guide.ja.pdf" : "guide.pdf"}" download>${ja ? "ガイドPDF（日本語）↓" : "Download guide PDF ↓"}</a>
    <a href="" data-reload>${ja ? "再読み込み" : "Reload guide"}</a>
  </div>
</section>`;
  return template.replace("</head>", styles + "</head>").replace("<body>", "<body>" + preview);
}

const render = (book, ja) => firstView(source("viewer.html"), ja, book.slug.toLowerCase())
  .replace('<html lang="en">', ja ? '<html lang="ja">' : '<html lang="en">')
  .replace("__TITLE__", () => htmlTitle(book.title))
  .replace("__BOOK__", () => JSON.stringify(book).replaceAll("<", "\\u003c"));

for (const slug of ["3d-scanner", "plant-caretaker", "voice-assistant", "tracking-camera", "camera-rover", "twin-arm-table"]) {
  const folder = resolve(out, slug);
  mkdirSync(folder, { recursive: true });
  const guide = read(slug);
  if (guide.ja) {
    const sequence = JSON.parse(readFileSync(resolve(input, slug, "sequence.json"), "utf8"));
    assert.deepEqual(guide.en.steps, sequence.steps);
    assert.equal(guide.ja.subject, sequence.subject);
    writeWorkshop(slug, guide.ja, input, folder);
    const shell = source("lab.html");
    writeFileSync(resolve(folder, "viewer.html"), firstView(shell, false, slug));
    writeFileSync(resolve(folder, "viewer.ja.html"), firstView(shell, true, slug).replace('<html lang="en">', '<html lang="ja">')
      .replace("Hackshop · 3D assembly", () => htmlTitle(guide.ja.title) + " · Hackshop"));
    writeFileSync(resolve(folder, "sequence.ja.json"), JSON.stringify(guide.ja, null, 2) + "\n");
  } else {
    const html = readFileSync(resolve(input, slug, "viewer.html"), "utf8");
    const original = JSON.parse(html.match(/<script id="book" type="application\/json">(.+?)<\/script>/s)[1]);
    assert.equal(original.slug.toLowerCase(), slug);
    assert.deepEqual(original.steps, guide.steps);
    // Carry the dated seller notes from the web guide into both live viewers.
    original.parts = guide.parts;
    const subject = slug === "camera-rover" ? "iRobot Create 3 + Pixel 3a" : "SO-ARM101";
    const translated = await japaneseEdition({ ...guide, slug, subject, prints: [] }, guide, {});
    // The two self-contained physics labs share their original models and code.
    // Only the Japanese viewer needs the display labels for the embedded lab.
    writeWorkshop(slug, translated, input, folder);
    const labCopy = JSON.parse(source(slug + ".lab-ja.json"));
    const japanese = { ...original, ...translated, slug: original.slug, labCopy };
    writeFileSync(resolve(folder, "viewer.html"), render(original, false));
    writeFileSync(resolve(folder, "viewer.ja.html"), render(japanese, true));
  }
}

for (const [name, format] of [["player", "iife"], ["lab", "esm"]]) {
  await build({
    entryPoints: [resolve(here, name + ".js")],
    outfile: resolve(out, name + ".js"),
    bundle: true, minify: true, legalComments: "inline", format,
  });
}
