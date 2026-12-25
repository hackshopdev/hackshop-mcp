import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, renameSync, writeFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { build } from "esbuild";
import { launch, site, qa, out, watch } from "../browser.mjs";
import { fps, seconds, starts, stories } from "./stories.mjs";
import { verify } from "./verify.mjs";

if (process.argv.includes("--verify")) {
  verify([]);
  process.exit(0);
}
const preview = process.argv.includes("--preview");
const selected = process.argv.filter(arg => /^\d\d$/.test(arg));
const batch = stories.filter(s => !selected.length || selected.includes(s.id.slice(0, 2)));
if (!batch.length) throw Error("Select 01 through 10");
for (const dir of [qa, out]) mkdirSync(dir, { recursive: true });
const bundle = (await build({
  absWorkingDir: site, entryPoints: ["scripts/workbench/shorts/frame.mjs"], write: false,
  tsconfig: "tsconfig.json", bundle: true, platform: "browser", minify: true,
})).outputFiles[0].contents;
const browser = await launch();
try {
  for (const story of batch) await capture(story);
} finally {
  await browser.close();
}
if (!preview) {
  verify(batch);
  for (const story of batch) rmSync(join(qa, story.id + ".mp4"));
}

async function capture(story) {
  const token = randomUUID(), start = Date.now();
  const file = join(qa, story.id + ".mp4");
  const temp = join(qa, story.id + ".partial.mp4");
  let encoder, count = 0, stderr = "";
  const server = createServer(async (req, res) => {
    try {
      if (req.url === "/") res.end("<!doctype html><link rel=icon href=data:,><script src=/frame.js></script>");
      else if (req.url === "/frame.js") {
        res.setHeader("Content-Type", "text/javascript");
        res.end(bundle);
      } else if (req.url === "/workbench/" + story.slug + "/kit.glb") {
        res.end(readFileSync(join(site, "public", req.url)));
      } else if (req.method === "POST" && req.url === "/" + token + "/" + count && encoder) {
        for await (const chunk of req) if (!encoder.stdin.write(chunk)) await once(encoder.stdin, "drain");
        if (++count % 150 === 0) console.log(story.id, count, "frames", ((Date.now() - start) / 1000).toFixed(1), "s");
        res.end();
      } else res.writeHead(404).end();
    } catch (err) {
      console.error(err);
      res.writeHead(500).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const check = watch(page);
  try {
    await page.goto("http://127.0.0.1:" + server.address().port);
    const meta = await page.evaluate(spec => window.prepare(spec), story);
    console.log(story.id, meta.gpu);
    if (preview) {
      // Check one frame of every camera move before committing to a batch.
      const frames = [];
      for (const t of starts) frames.push(Buffer.from(await page.evaluate(n => window.still(n), (t + 1.5) * fps), "base64"));
      execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-f", "mjpeg", "-i", "pipe:0",
        "-vf", "scale=240:-2,tile=6x1", "-frames:v", "1", "-q:v", "2", join(qa, story.id + "-preview.jpg")],
        { input: Buffer.concat(frames) });
    } else {
      encoder = spawn("ffmpeg", ["-nostdin", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "mjpeg", "-framerate", String(fps), "-i", "pipe:0",
        "-vf", "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
        "-c:v", "libx264", "-preset", "veryfast", "-threads", "4", "-crf", "16", "-g", String(2 * fps),
        "-an", "-metadata", "artist=Hackshop",
        "-metadata", "title=" + story.title, temp], { windowsHide: true });
      const exited = once(encoder, "close");
      encoder.stderr.on("data", data => { stderr += data; });
      encoder.stdin.on("error", err => { stderr += err.message; });
      await page.evaluate(token => window.stream(token), token);
      encoder.stdin.end();
      const [status] = await exited;
      if (status || count !== seconds * fps) throw Error("Encoder stopped at " + count + " " + stderr);
      check();
      renameSync(temp, file);
      writeFileSync(join(qa, story.id + ".json"), JSON.stringify(meta, null, 2));
      console.log(story.id, "finished in", (Date.now() - start) / 1000, "s");
    }
    check();
  } finally {
    if (encoder && encoder.exitCode === null) encoder.kill();
    await page.close();
    server.close();
    rmSync(temp, { force: true });
  }
}
