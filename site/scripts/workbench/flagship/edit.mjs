// In and out poses use degrees (yaw, pitch), camera distance multiplier, then ruler position.
export const fps = 60;
const kippo = "kippo-a03", pad = "macro-pad", voice = "voice-assistant";
const beats = [
  { id: "wake", kit: kippo, title: ["What makes", "it blink?"], detail: "Kippo A03", a: [-16, 5, .33, 0], b: [1, 4, .4, 0], target: [0, 90, 31] },
  { id: "reveal", kit: kippo, title: ["Meet", "Kippo."], detail: "A 25-minute focus timer", a: [20, 13, .91, 0], b: [-27, 19, .96, 0] },
  { id: "scrub", kit: kippo, title: ["Drag it", "apart."], detail: "Assembly", a: [-27, 19, .96, 0], b: [-55, 20, .93, 1], ruler: true },
  { id: "exploded", kit: kippo, title: ["Find the", "display."], detail: "128 × 64 OLED", a: [-55, 20, .93, 1], b: [-74, 22, .91, 1], part: "E_oled_glass", label: "OLED" },
  { id: "data", kit: kippo, title: ["Follow", "the pixels."], detail: "Display data", a: [-78, 16, .93, 0], b: [-48, 26, .87, 0], wire: "oled-din" },
  { id: "servo", kit: kippo, title: ["What turns", "its head?"], detail: "Servo signal", a: [-62, 34, .82, 0], b: [-16, 54, .72, 0], wire: "servo-signal" },
  { id: "keys", kit: pad, title: ["Four keys.", "Four inputs."], detail: "Macro Pad", a: [21, 55, .94, 0], b: [-34, 31, .93, 1], ruler: true },
  { id: "key", kit: pad, title: ["Trace", "key one."], detail: "Switch signal", a: [-51, 48, .82, 0], b: [-18, 67, .77, 0], wire: "key-1" },
  { id: "speaker", kit: voice, title: ["Inside the", "speaker."], detail: "Desktop Voice Assistant", a: [-43, 25, .94, 0], b: [-17, 17, .92, 1], ruler: true },
  { id: "mic", kit: voice, title: ["Where does", "audio go?"], detail: "Microphone audio", a: [19, 58, .83, 0], b: [-21, 74, .77, 0], wire: "i2s-in" },
  { id: "return", kit: kippo, title: ["Put it", "back."], detail: "Kippo A03", a: [-56, 24, .94, 1], b: [-24, 14, .93, 0], ruler: true },
  { id: "cta", kit: kippo, title: ["Try it", "in 3D."], detail: "hackshop.dev/workbench", a: [-24, 14, .93, 0], b: [-6, 11, .91, 0] },
];

export function edit(format) {
  if (format !== "yt" && format !== "x") throw Error("Select x or yt");
  const vertical = format === "yt";
  const cuts = vertical ? [0, 1.6, 3.5, 6.5, 8.5, 11.5, 14.5, 16.5, 18.5, 20.5, 22.5, 25.2, 29]
    : [0, 2, 4.5, 8.5, 11, 14.5, 18.5, 21, 23.5, 26, 28.5, 31.5, 35.5];
  const shots = beats.map((shot, i) => ({
    ...shot, start: Math.round(cuts[i] * fps), end: Math.round(cuts[i + 1] * fps),
  }));
  return { format, vertical, shots, frames: shots.at(-1).end, width: vertical ? 1080 : 1920,
    height: vertical ? 1920 : 1080, name: "hackshop-flagship-" + (vertical ? "yt-9x16" : "x-16x9") };
}

export function pose(shot, frame) {
  const t = (frame - shot.start) / (shot.end - shot.start - 1);
  const ease = v => v * v * (3 - 2 * v);
  const u = 0.44 * t + 0.56 * ease(t);
  const hold = shot.id === "keys" || shot.id === "speaker" ? .22 : .09;
  const [yaw, pitch, zoom, apart] = shot.a.map((a, i) =>
    a + (shot.b[i] - a) * (i === 3 ? ease(Math.min(1, Math.max(0, (t - hold) / (.87 - hold)))) : u));
  return { yaw, pitch, zoom, apart, target: shot.target };
}
