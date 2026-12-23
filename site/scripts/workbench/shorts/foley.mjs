import { seconds, starts } from "./stories.mjs";

// Everything is synthesized at the edit clock. Damped wood/metal resonances,
// filtered air, servo whir and double contacts share no external recordings.
export function soundtrack(story) {
  const rate = 48000;
  const samples = new Float32Array(seconds * rate * 2);
  const id = parseInt(story.id, 10);
  let seed = 1943 * id;
  const noise = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2147483648 - 1);
  const sin = x => Math.sin(2 * Math.PI * x);
  function add(at, duration, level, pan, sound) {
    const start = Math.round(rate * at);
    const left = level * Math.sqrt(1 - pan), right = level * Math.sqrt(1 + pan);
    for (let j = 0; j < duration * rate && j + start < seconds * rate; j++) {
      const t = j / rate;
      const s = sound(t, t / duration) * Math.min(1, j / 16, (duration - t) * 200);
      samples[2 * (start + j)] += s * left;
      samples[2 * (start + j) + 1] += s * right;
    }
  }
  function snap(at, tone, level, pan) {
    add(at, .19, level, pan, t =>
      noise() * Math.exp(-550 * t) * .4 +
      (sin(t * tone) + .43 * sin(t * tone * 2.63) + .27 * sin(t * tone * 4.27)) * Math.exp(-68 * t));
    add(at + .036, .096, level * .53, pan, t => (noise() * .31 + sin(1.7 * t * tone)) * Math.exp(-97 * t));
  }
  function move(at, length, gain, motor) {
    let low = 0, high = 0;
    add(at, length, gain, .13, (t, p) => {
      const raw = noise();
      low += .03 * (raw - low);
      high += (.16 + .2 * p) * (raw - high);
      const whirr = sin(t * 164 + 46 * t * t + .3 * sin(t * 15));
      return (high - low + (motor ? .22 * whirr : 0)) * Math.sin(p * Math.PI) ** 2;
    });
  }
  // Quiet pitched bench taps and kick underneath the mechanical transients.
  const root = [110, 130.81, 146.83, 123.47, 98][id % 5];
  const ratios = [1, 1.5, 2, 1.25, 1.5, 2.5, 2, 1.5];
  for (let tick = 0; tick < seconds * 4 - 2; tick++) {
    const at = tick / 4;
    if (tick % 4 === 0 || tick % 8 === 3) {
      add(at, .31, .19, 0, t => sin(t * 59 + 1.95 * (1 - Math.exp(-36 * t))) * Math.exp(-15 * t));
    }
    if (tick % 2 === 1) {
      const tone = root * ratios[(id + (tick >> 1)) % ratios.length];
      add(at, .39, .075, .21 * sin(tick / 11), t => (sin(tone * t) + .36 * sin(tone * 2 * t)) * Math.exp(-10 * t));
    }
    if (tick % 4 === 2) snap(at, 640 + noise() * 48, .065, -.19);
    if (tick % 4 === 3) add(at, .055, .048, .33, t => noise() * Math.exp(-80 * t));
  }
  story.shots.forEach(({ wire, apart }, i) => {
    const start = starts[i];
    if (i) move(start - .23, .32, .19, false);
    snap(start + .012, 390 + (id * 31 + i * 63) % 290, .32, -.15);
    if (wire || i === 5) {
      for (const [n, pitch] of (i === 5 ? [2, 3, 4] : [3, 4]).entries()) {
        add(start + .09 + n * .115, .5, .127, n ? .22 : -.22, t =>
          (sin(t * pitch * root) + .22 * sin(t * pitch * root * 2)) * Math.exp(-9 * t));
      }
    }
    if (apart[0] !== apart[1]) {
      const length = i === 5 ? 1.1 : i === 0 ? 2.47 : 3.35;
      move(start + .1, length, .083, story.slug === "kippo-a03");
      for (let j = 0; j < 4; j++) snap(start + length * (.24 + j * .233), 390 + j * 95, .15, j / 5 - .32);
    }
    if (story.slug === "macro-pad") for (let n = 0; n < 4; n++)
      snap(start + .42 + n * .16, 835 + noise() * 85, .14, n * .18 - .29);
  });
  let peak = 0;
  for (let n = 0; n < samples.length; n++) {
    samples[n] *= Math.min(1, (samples.length - n) / (rate * 1.26));
    peak = Math.max(peak, Math.abs(samples[n]));
  }
  // Leave reconstruction and AAC headroom. Verify true peak on the decoded deliverable.
  for (let n = 0; n < samples.length; n++) samples[n] *= .57 / peak;
  return Buffer.from(samples.buffer);
}
