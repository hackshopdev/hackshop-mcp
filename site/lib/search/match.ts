// Site search: a small ranking over a list of pages. It runs in the browser,
// so what people type never leaves it.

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
  /** Device or setup id of the picture to show, when there is one. */
  picture?: string;
}

const SAME: Array<[RegExp, string]> = [
  [/\be ?ink\b|\be ?paper\b|\bepd\b/g, "epaper"],
  [/\bwi fi\b/g, "wifi"],
  [/\b3 ?d print(?:s|ed|er|ers|ing)?\b/g, "3dprint"],
  [/\brpi\b/g, "raspberry pi"],
  [/\bcellphone\b|\bsmartphone\b/g, "phone"],
];
const SMALL_WORDS = new Set("a an the for and or of to in on with my i is it can how do what".split(" "));

/** Lower case, full-width characters and punctuation evened out, and spellings of one thing made the same. */
export function normalize(text: string): string {
  let out = text.normalize("NFKC").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}.+]+/gu, " ");
  for (const [pattern, word] of SAME) out = out.replace(pattern, word);
  return out.trim();
}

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
    const title = normalize(entry.title);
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

/** Best pages first. Pages with every word win; if there are none, the closest by title or nickname. */
export function search(pages: readonly PreparedEntry[], query: string): SearchResult {
  const all = normalize(query).split(" ").filter(Boolean);
  const useful = all.filter((word) => !SMALL_WORDS.has(word));
  const words = useful.length ? useful : all;
  if (!words.length) return { entries: [], exact: true };
  const whole = words.join(" ");
  const joined = squash(whole);

  const scored = pages.map((page, index) => {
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
  const picked = complete.length ? complete : scored.filter((item) => item.strong);
  picked.sort((a, b) => b.score - a.score || a.index - b.index);
  return { entries: picked.map((item) => item.page.entry), exact: complete.length > 0 };
}
