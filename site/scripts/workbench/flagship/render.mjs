import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { join, resolve } from "node:path";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { site } from "../browser.mjs";
import { capture } from "./capture.mjs";
import { edit, fps } from "./edit.mjs";
import { finish } from "./sound-and-proof.mjs";

const proof = resolve(site, "../../qa-proof/hackshop-w11");
const out = resolve(site, "../../ready-to-post-mp4s/w11-demos");
for (const dir of [proof, out]) mkdirSync(dir, { recursive: true });
const spec = edit(process.argv[2]);
const stage = join(proof, spec.name + ".picture.mp4");
const preview = process.argv.includes("--preview");
const audio = join(site, "scripts/workbench/flagship/workshop.flac");

if (!process.argv.includes("--master")) await capture("frame.mjs", async (page, stream) => {
  const gpu = await page.evaluate(s => window.prepare(s), spec);
  console.log(gpu);
  const { name, vertical, shots, frames } = spec;
  if (preview) {
    const stills = [];
    for (const shot of shots) {
      const n = Math.floor((shot.start + shot.end) / 2);
      stills.push(Buffer.from(await page.evaluate(i => window.preview(i), n), "base64"));
    }
    execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "png", "-i", "pipe:0",
      "-vf", vertical ? "scale=324:576:flags=lanczos,tile=4x3" : "scale=576:324:flags=lanczos,tile=3x4",
      "-frames:v", "1", "-q:v", "2", join(proof, name + "-preview.jpg")], { input: Buffer.concat(stills), windowsHide: true });
    return;
  }
  const encoder = spawn("ffmpeg", ["-nostdin", "-v", "error", "-y", "-f", "mjpeg", "-framerate", String(fps),
    "-i", "pipe:0", "-vf", "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p",
    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
    "-c:v", "libx264", "-preset", "veryfast", "-threads", "4", "-crf", "16", "-g", "120", "-an", stage],
  { windowsHide: true, stdio: ["pipe", "ignore", "inherit"] });
  const closed = once(encoder, "close");
  const start = Date.now();
  try {
    const count = await stream(encoder);
    encoder.stdin.end();
    assert.equal((await closed)[0], 0);
    assert.equal(count, frames);
    const elapsed = Math.round((Date.now() - start) / 1000);
    writeFileSync(join(proof, name + ".capture.json"), JSON.stringify({ ...spec, gpu, fps, crf: 16, elapsed }, null, 2));
    console.log(count, "frames in", elapsed, "seconds");
  } finally {
    if (encoder.exitCode === null) encoder.kill();
  }
});
if (!preview) {
  finish(spec, stage, audio, proof, out);
  if (!process.argv.includes("--keep")) rmSync(stage);
}
