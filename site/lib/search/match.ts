// Site search: a small ranking over a list of pages. It runs in the browser,
// so what people type never leaves it.
import { raspberryPiModel } from "../core/device-names";
import { earlierStickC, isLaterRg35xx, joinModelSuffix } from "../core/directory-terms";

export const SEARCH_KINDS = [
  "page", "project", "guide", "board", "device", "teardown", "firmware", "community", "article", "tool",
] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

export interface SearchEntry {
  title: string;
  href: string;
  kind: SearchKind;
  text: string;
  /** Other words people use for it: nicknames, model numbers, tags. */
  words: string;
  /** Alternate names for the page itself, ranked like the visible title. */
  aliases?: string;
  /** Device or setup id of the picture to show, when there is one. */
  picture?: string;
  /** Actual project board when the available illustration shows a different model. */
  referenceBoard?: string;
}

const SAME: Array<[RegExp, string]> = [
  [/\be ?ink\b|\be ?paper\b|\bepd\b/g, "epaper"],
  [/\bwi fi\b/g, "wifi"],
  [/\b3 ?d print(?:s|ed|er|ers|ing)?\b/g, "3dprint"],
  // Japanese particles commonly join a board name to Muse (ラズパイ5でMuse).
  [/museを(?=ラズ|raspberry)/g, "muse "],
  [/[にで](?=muse\b)/g, " "],
  [/ラズ(?:ベリー)?パイ[にで]?|\b(?:rpi|raspberrypi)(?=\b|\d|zero)/g, " raspberry pi "],
  [/\bpi(?=\d|zero)/g, "pi "],
  [/ゼロ/g, "zero"],
  [/\bzero ?2 ?w(h?)\b/g, "zero 2 w$1"],
  [/\bstack chan\b/g, "stackchan"],
  [/\bcellphone\b|\bsmartphone\b/g, "phone"],
];
const SMALL_WORDS = new Set("a an the for and or of to in on with my i is it can how do what".split(" "));

/** Lower case, full-width characters and punctuation evened out, and spellings of one thing made the same. */
export function normalize(text: string): string {
  let out = joinModelSuffix(text).replace(/['’]/g, "").replace(/[^\p{L}\p{N}.+]+/gu, " ");
  for (const [pattern, word] of SAME) out = out.replace(pattern, word);
  return out.trim().replace(/ +/g, " ");
}

const PI_GUIDE_PATH = "/resources/muse-on-a-raspberry-pi";

/** Shared by the gallery, directory and site search. Never put typed words in the link. */
export function piGuideFor(query: string, locale: "en" | "ja") {
  const pi = raspberryPiModel(query);
  if (!pi || pi.status === "supported") return null;
  const ja = locale === "ja";
  return {
    href: (ja ? "/ja" : "") + PI_GUIDE_PATH,
    label: ja ? "Raspberry Piの機種とMuseの設定方法を確認" : "Compare Raspberry Pi models and see how to set up Muse",
    message: pi.status === "unlisted"
      ? ja ? "この型番は機器一覧に未掲載です。" : "We have no listing for this Raspberry Pi model."
      : ja ? "基板に印字された型番を確認して、1機種ずつ検索してください。" : "Check the model printed on your board and search one model at a time.",
  };
}

export function modelGuideFor(query: string, locale: "en" | "ja") {
  const board = earlierStickC(query);
  if (!board) return piGuideFor(query, locale);
  return {
    href: board[locale],
    label: locale === "ja" ? "M5Stack公式マニュアル ↗" : "M5Stack manual ↗",
    message: locale === "ja"
      ? `${board.model}（${board.code}）の製作計画は未掲載です。Plus2とは設定が異なります。`
      : `We have no build plan for ${board.model} (${board.code}). Its settings differ from the Plus2.`,
  };
}

// The 1.75 and 1.75C Waveshare boards use different firmware.
export const decimalModel = (term: string) => /^\d+\.\d+[a-z]?$/.test(term);

const squash = (text: string) => text.replace(/ /g, "");

export interface PreparedEntry {
  entry: SearchEntry;
  title: string;
  words: string;
  text: string;
  squashed: string;
}

export function prepare(entries: readonly SearchEntry[]): PreparedEntry[] {
  return entries.map((entry) => {
    const title = normalize(entry.aliases ? entry.title + " " + entry.aliases : entry.title);
    const words = normalize(entry.words);
    return { entry, title, words, text: normalize(entry.text), squashed: `${squash(title)} ${squash(words)}` };
  });
}

function fieldScore(field: string, word: string, whole: number, start: number, inside: number): number {
  const at = ` ${field} `;
  if (at.includes(` ${word} `) || at.includes(` ${word}s `)) return whole;
  // One or two letters only count as a whole word, except in Japanese.
  if (word.length < 3 && /^[\x00-\x7f]+$/.test(word)) return 0;
  if (at.includes(` ${word}`)) return start;
  return field.includes(word) ? inside : 0;
}

function wordScore(page: PreparedEntry, word: string): number {
  return Math.max(
    fieldScore(page.title, word, 12, 9, 5),
    fieldScore(page.words, word, 8, 6, 3),
    fieldScore(page.text, word, 3, 2, 1),
  );
}

export interface SearchResult {
  entries: SearchEntry[];
  /** False when no page has every word, so these are only the closest. */
  exact: boolean;
}

let segmenter: Intl.Segmenter | undefined;

/** A Japanese question may have no spaces. Only try word boundaries when
 * the original phrase did not match. Preserve names and numbers on older
 * browsers, and avoid splitting exact decimal model numbers. */
function japaneseTerms(words: readonly string[]): string[] {
  if (typeof Intl.Segmenter !== "function" || !words.some(word =>
    word.length > 3 && /[ぁ-んァ-ヺ一-龥]/u.test(word))) return [];
  const tokenizer = segmenter ??= new Intl.Segmenter("ja", { granularity: "word" });
  const parts = words.flatMap(word => {
    if (word.length < 4 || word.length > 80 || /[0-9]/u.test(word) || !/[ぁ-んァ-ヺ一-龥]/u.test(word)) return [word];
    const terms = Array.from(tokenizer.segment(word))
      .filter(p => p.isWordLike && p.segment.length > 1 && !/^[ぁ-ん]+$/u.test(p.segment))
      .map(p => p.segment);
    return terms.length ? terms : [word];
  });
  return parts.join(" ") === words.join(" ") ? [] : [...new Set(parts)];
}

/** Best pages first. Pages with every word win; if there are none, the closest by title or nickname. */
export function search(pages: readonly PreparedEntry[], query: string): SearchResult {
  const earlier = earlierStickC(query);
  if (earlier) return {
    entries: pages.filter(p => p.entry.referenceBoard === earlier.model).map(p => p.entry), exact: false,
  };
  const all = normalize(query).split(" ").filter(Boolean);
  const useful = all.filter((word) => !SMALL_WORDS.has(word));
  const words = useful.length ? useful : all;
  if (!words.length) return { entries: [], exact: true };
  const whole = words.join(" ");
  const joined = squash(whole);

  const pi = raspberryPiModel(query);
  if (pi && pi.status !== "supported") {
    const product = pages.find(p => p.entry.kind === "device" && normalize(p.entry.title) === whole);
    if (product) return { entries: [product.entry], exact: true };
    // Partial word matches cannot distinguish a Zero W from a Zero 2 W.
    // Offer the guide comparing models, never another revision's build or firmware.
    return { entries: pages.filter(p => p.entry.href.endsWith(PI_GUIDE_PATH)).map(p => p.entry), exact: false };
  }
  const decimals = words.filter(decimalModel);
  const excludeOriginal = isLaterRg35xx(whole);
  const candidates = pages.filter(({ entry, title, words, text }) => {
    if (excludeOriginal && entry.picture === "anbernic-rg35xx") return false;
    if (pi && (entry.kind === "board" || entry.kind === "device" || entry.kind === "project") && entry.picture !== pi.deviceId) return false;
    return decimals.every(model => ` ${title} ${words} ${text} `.includes(` ${model} `));
  });
  const scored = candidates.map((page, index) => {
    const scores = words.map((word) => wordScore(page, word));
    const asOne = joined.length >= 3 && page.squashed.includes(joined);
    const phrase = ` ${page.title} `.includes(` ${whole} `) ? 14 : ` ${page.words} `.includes(` ${whole} `) ? 10 : asOne ? 8 : 0;
    return {
      page, index, phrase,
      found: asOne || scores.every((score) => score > 0),
      strong: scores.some((score) => score >= 5),
      score: scores.reduce((sum, score) => sum + score, 0) + phrase * words.length,
    };
  });
  const complete = scored.filter((item) => item.found);
  if (!complete.length && !decimals.length) {
    const terms = japaneseTerms(words);
    if (terms.length) {
      for (const item of scored) {
        const extra = terms.map(word => wordScore(item.page, word));
        if (extra.some(score => score >= 5)) {
          item.strong = true;
          item.score = Math.max(item.score, extra.reduce((total, score) => total + score, 0));
        }
      }
    }
  }
  const picked = complete.length ? complete : scored.filter((item) => item.strong);
  picked.sort((a, b) => b.score - a.score || a.index - b.index);
  return { entries: picked.map((item) => item.page.entry), exact: complete.length > 0 };
}
