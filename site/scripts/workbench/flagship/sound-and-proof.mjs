import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { fps } from "./edit.mjs";

// Slices of the original dry stereo workshop take. No oscillators or music.
const sounds = {
  on: [.066, .51, -1], off: [.97, 1.58, -2], up: [2.38, 2.98, 25], down: [3.56, 4.24, 25],
  roll: [5.31, 6.69, 10], key: [7.55, 7.94, 7], pop: [8.02, 8.42, 10],
  tap: [8.53, 8.96, 6], lock: [10.04, 10.96, 10],
};
function mix({ shots, frames }) {
  const cues = [];
  for (const s of shots) {
    const len = (s.end - s.start) / fps;
    const cue = (at, name, gain = 0, rate = 1) => cues.push([s.start / fps + at, name, gain, rate]);
    if (s.id === "wake") { cue(.12, "on"); cue(.26, "up"); cue(1.13, "pop", -4); }
    else if (s.id === "reveal") { cue(0, "down"); cue(1.02, "up", -3, .85); }
    else if (s.ruler) {
      cue(.015, "key");
      cue(len * (s.id === "keys" || s.id === "speaker" ? .22 : .09), "roll", 0, s.id === "return" ? 1.2 : .95);
      cue(len * .43, "up", -2, 1.12);
      if (len > 2.6) cue(len * .55, "roll", -3, 1.16);
      cue(len * .86, "lock");
    } else if (s.wire) {
      cue(.01, "on", -2, 1.1);
      cue(.4, "tap", -4);
      cue(len * .5, s.id === "servo" ? "down" : "pop", -2);
      cue(len * .77, "key", -5, 1.12);
    } else if (s.id === "cta") { cue(.02, "lock"); cue(.85, "up", -2); cue(len - 1.12, "off", -3); }
    else { cue(.04, "tap"); cue(.62, "down", -2, .86); cue(len - .75, "key", -4); }
  }
  const labels = cues.map((_, i) => "[s" + i + "]");
  const split = "[1:a]asplit=" + cues.length + labels.join("");
  const lines = cues.map(([time, name, gain, rate], i) => {
    const [start, end, db] = sounds[name];
    return labels[i] + "atrim=" + start + ":" + end + ",asetpts=PTS-STARTPTS,afade=t=out:st=" +
      (end - start - .055) + ":d=0.05,asetrate=" + Math.round(48000 * rate) + ",aresample=48000,volume=" +
      (gain + db) + "dB,adelay=" + Math.round(time * 1000) + ":all=1[a" + i + "]";
  });
  const sum = cues.map((_, i) => "[a" + i + "]").join("") + "amix=inputs=" + cues.length +
    ":normalize=0,apad,atrim=duration=" + frames / fps + ",loudnorm=I=-17:TP=-3.5:LRA=8,aresample=48000[mix]";
  return [split, ...lines, sum].join(";");
}

export function finish(spec, stage, audio, proof, out) {
  const { name, frames, width, height, vertical, shots, format } = spec;
  const file = name + ".mp4", temp = join(proof, file);
  const ff = args => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { windowsHide: true });
  ff(["-i", stage, "-i", audio, "-filter_complex", mix(spec), "-map", "0:v", "-map", "[mix]", "-c:v", "copy",
    "-bsf:v", "h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1",
    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
    "-c:a", "aac", "-b:a", "256k", "-metadata", "artist=Hackshop Studio", "-metadata", "title=Hackshop 3D Workbench",
    "-movflags", "+faststart+write_colr", temp]);
  const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", temp]));
  const [v, a] = probe.streams;
  assert.equal(probe.streams.length, 2);
  assert.deepEqual([v.codec_name, v.width, v.height, v.avg_frame_rate, v.r_frame_rate, v.pix_fmt, +v.nb_frames],
    ["h264", width, height, "60/1", "60/1", "yuv420p", frames]);
  assert.deepEqual([v.color_space, v.color_primaries, v.color_transfer, v.color_range], ["bt709", "bt709", "bt709", "tv"]);
  assert.deepEqual([a.codec_name, a.channels, +a.sample_rate], ["aac", 2, 48000]);
  for (const track of [v, a, probe.format]) assert(Math.abs(+track.duration - frames / fps) < .025);
  const measure = spawnSync("ffmpeg", ["-nostats", "-hide_banner", "-xerror", "-i", temp, "-vn",
    "-af", "ebur128=peak=true:framelog=verbose", "-f", "null", "-"], { encoding: "utf8", windowsHide: true });
  assert.equal(measure.status, 0);
  const dBTP = Number(measure.stderr.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);
  const LUFS = Number(measure.stderr.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  console.log(file, dBTP, "dBTP", LUFS, "LUFS");
  assert(dBTP <= -1.5 && Number.isFinite(LUFS));
  const sheet = "hackshop-" + format + "-contact.jpg";
  const samples = shots.map(s => Math.floor((s.start + s.end) / 2));
  samples.unshift(5);
  samples.splice(4, 0, shots[2].end - 3);
  samples.splice(8, 0, shots[5].end - 8);
  samples.push(frames - 8);
  const select = samples.map(n => "eq(n\\," + n + ")").join("+");
  const filter = vertical ? "scale=324:576" : "scale=512:288";
  ff(["-xerror", "-i", temp, "-map", "0:v", "-vf", "select=" + select + "," + filter +
    ":flags=lanczos,tile=4x4", "-q:v", "2", "-update", "1", join(proof, sheet), "-map", "0:v", "-f", "null", "-"]);
  assert(statSync(join(proof, sheet)).size > 20000);
  const bytes = readFileSync(temp);
  assert(bytes.subarray(0, 1048576).includes("crf=16.0"));
  const info = { file, width, height, fps, frames, seconds: frames / fps, crf: 16, color: v.color_space, dBTP, LUFS,
    bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex"), sheet, samples };
  writeFileSync(join(proof, name + ".verified.json"), JSON.stringify(info, null, 2));
  renameSync(temp, join(out, file));
}
