import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { out, qa } from "../browser.mjs";
import { fps, starts, seconds, stories } from "./stories.mjs";
import { soundtrack } from "./foley.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const movie = story => join(out, story.id + ".mp4");

function master(story, source) {
  const final = join(qa, story.id + ".master.mp4");
  // Keep the encoded frames intact. Chromium JPEGs carry an ICC profile that can
  // override the MP4 colour tags, so also write the Rec. 709 H.264 VUI fields.
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", source,
    "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", "pipe:0", "-map", "0:v", "-map", "1:a",
    "-c:v", "copy", "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1",
    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
    "-af", "loudnorm=I=-16:TP=-2.8:LRA=8,aresample=48000", "-c:a", "aac", "-b:a", "224k",
    "-movflags", "+faststart+write_colr", final], { input: soundtrack(story), windowsHide: true });
  return final;
}

function inspect(story, path) {
  const info = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", path]));
  const [v, a] = info.streams;
  assert.equal(info.streams.length, 2);
  assert.deepEqual([v.codec_name, v.width, v.height, v.pix_fmt, v.avg_frame_rate, +v.nb_frames],
    ["h264", 1080, 1920, "yuv420p", fps + "/1", seconds * fps]);
  assert.deepEqual([v.color_primaries, v.color_transfer, v.color_space, v.color_range], ["bt709", "bt709", "bt709", "tv"]);
  assert.deepEqual([a.codec_name, a.channels, +a.sample_rate], ["aac", 2, 48000]);
  for (const stream of [v, a, info.format]) assert(Math.abs(+stream.duration - seconds) < .025);
  const analysis = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-xerror", "-i", path, "-vn",
    "-af", "ebur128=peak=true:framelog=verbose", "-f", "null", "-"], { encoding: "utf8", windowsHide: true });
  assert.equal(analysis.status, 0, analysis.stderr);
  const peak = Number(analysis.stderr.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);
  const lufs = Number(analysis.stderr.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  assert(peak <= -1.5 && lufs >= -20 && lufs <= -13, story.id + " failed audio check " + peak + " / " + lufs);

  const thumbnails = starts.map(t => "eq(n\\," + (t + 1.5) * fps + ")").join("+");
  const sheet = story.id + "-contact.jpg";
  // Decode the whole file with errors fatal, including the tail after the last thumbnail.
  execFileSync("ffmpeg", ["-loglevel", "error", "-xerror", "-y", "-i", path, "-map", "0:v",
    "-vf", "select=" + thumbnails + ",scale=270:480:flags=lanczos,tile=6x1", "-q:v", "2",
    "-update", "1", join(qa, sheet), "-map", "0:v", "-f", "null", "-"], { windowsHide: true });
  assert(statSync(join(qa, sheet)).size > 20000);
  const meta = read(join(qa, story.id + ".json"));
  console.log(story.id, v.nb_frames, "frames", peak, "dBTP", lufs, "LUFS");
  return {
    day: Number(story.id.slice(0, 2)), file: story.id + ".mp4", title: story.title,
    kit: meta.kit, source: "https://hackshop.dev/workbench/" + story.slug,
    caption: story.title + (story.title.endsWith("?") ? " " : ". ") + story.shots[1].detail +
      " Explore the 3D concept at hackshop.dev/workbench. Not yet built. #Maker #Electronics #Hackshop",
    chapters: story.shots.map((s, i) => ({ second: starts[i], headline: s.title.replace("|", " "), wire: s.wire })),
    ...(story.retail ? { retail: story.retail, estimate: { ...meta.values, partsChecked: meta.pricesChecked,
      note: "USD at 20% infill, $28/kg PLA. Excludes labor, tools, tax and shipping. Wired retail pad and Bluetooth DIY concept differ." } } : {}),
    bytes: statSync(path).size, sha256: createHash("sha256").update(readFileSync(path)).digest("hex"),
    durationSeconds: +v.duration, frames: +v.nb_frames, width: v.width, height: v.height, fps, color: v.color_space,
    video: v.codec_name, audio: a.codec_name, sampleRate: +a.sample_rate, truePeakDbtp: peak, integratedLufs: lufs, sheet,
  };
}

export function verify(batch) {
  const records = [];
  for (const story of stories) {
    const render = batch.includes(story);
    if (batch.length && !render && !existsSync(movie(story))) continue;
    const path = render ? master(story, join(qa, story.id + ".mp4")) : movie(story);
    const record = inspect(story, path);
    if (render) renameSync(path, movie(story));
    records.push(record);
  }
  const manifest = {
    series: "Hackshop Workbench / Batch 2", status: "ready-to-post", scheduling: "Suggested order, one per day. No posts scheduled.",
    cta: "hackshop.dev/workbench", proof: "Digital concepts, not yet built. Screens and wiring are illustrative.",
    shorts: records,
  };
  writeFileSync(join(out, "schedule-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
}
