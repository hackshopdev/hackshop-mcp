// The Halo drawing API addresses a 256 × 256 circle. These margins and the
// system font are our illustration's design choices, not the device's font metrics.
// https://docs.brilliant.xyz/halo/halo-sdk-lua/#display
export const noticeWidth = 216;
export const noticeSize = 22;
export const noticeFont = 'system-ui, -apple-system, "Hiragino Sans", "Yu Gothic", sans-serif';

export const reminders = [
  {
    id: "print",
    label: { en: "3D print", ja: "3Dプリント" },
    long: { en: "Your 3D print is ready now", ja: "3Dプリントが完了しました" },
    short: { en: "Print ready", ja: "印刷完了" },
  },
  {
    id: "train",
    label: { en: "Train", ja: "電車" },
    long: { en: "The next train arrives in 2 min", ja: "次の電車は2分後に到着します" },
    short: { en: "Train in 2 min", ja: "電車まで2分" },
  },
  {
    id: "meeting",
    label: { en: "Meeting", ja: "会議" },
    long: { en: "Our meeting starts in 5 minutes", ja: "チームの会議が5分後に始まります" },
    short: { en: "Meeting in 5 min", ja: "会議まで5分" },
  },
] as const;

export type Reminder = typeof reminders[number];
export type Measure = (text: string) => number;

// Measure the same font used in the SVG. No pixels are read, exported or sent.
export function browserMeasure(): Measure {
  try {
    const context = document.createElement("canvas").getContext("2d");
    if (context) {
      context.font = "600 " + noticeSize + "px " + noticeFont;
      return value => context.measureText(value).width;
    }
  } catch { /* Measurements can be unavailable in private browsing modes. */ }
  return initialMeasure;
}

function graphemes(text: string) {
  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), item => item.segment);
  }
  // Older engines still keep combining marks, emoji modifiers and ZWJ pairs together.
  const chunks: string[] = [];
  for (const unit of text) {
    const last = chunks.at(-1);
    if (last && (/^[\p{Mark}\p{Emoji_Modifier}\u200d]$/u.test(unit) || last.endsWith("\u200d")
      || (/^\p{Regional_Indicator}$/u.test(unit) && /^\p{Regional_Indicator}$/u.test(last)))) {
      chunks[chunks.length - 1] += unit;
    } else chunks.push(unit);
  }
  return chunks;
}

// Stable SSR sizing for the published examples, replaced by the browser's own metrics.
function initialMeasure(text: string) {
  return graphemes(text).reduce((width, char) => width + (/^[\x20-\x7e]$/.test(char) ? 13 : 22), 0);
}

export interface NoticeLine {
  state: "empty" | "overflow" | "fits";
  display: string;
  // Only used when the reader explicitly chooses Trim. Never changes the editor itself.
  prefix: string;
}

export function fitNotice(raw: string, measure: Measure = initialMeasure): NoticeLine {
  const text = raw.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ")
    .replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").replace(/\s+/gu, " ").trim();
  if (!text || !text.replace(/[\p{Cf}\p{Mark}\s]/gu, "")) {
    return { state: "empty", display: "", prefix: "" };
  }
  if (measure(text) <= noticeWidth) return { state: "fits", display: text, prefix: text };
  const letters = graphemes(text);
  let low = 0, high = letters.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (measure(letters.slice(0, mid).join("") + "…") <= noticeWidth) low = mid;
    else high = mid - 1;
  }
  const prefix = letters.slice(0, low).join("").trimEnd();
  return { state: "overflow", display: prefix + "…", prefix };
}
