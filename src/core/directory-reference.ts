import { directoryEntries, type DirectoryEntry } from "./directory.js";

// Keep revision punctuation (e.g. "+" and decimals). Treat only separators as
// interchangeable. Never run fuzzy matching to infer firmware compatibility.
function normalized(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\s_‐‑–-]+/gu, " ").trim();
}

export function directoryReference(value: string, inIdea = false): DirectoryEntry | undefined {
  const text = normalized(value);
  if (!text) return;
  const entries = directoryEntries();
  const exact = entries.find((entry) => normalized(entry.id) === text || normalized(entry.name) === text);
  if (exact) return exact.support === "reference" ? exact : undefined;
  if (!inIdea || /\b(?:like|similar to|alternatives?|instead of|versus|vs|compare|without|avoid|not)\b|代替|みたい|のような|以外|不要|比較/u.test(text)) return;

  // Require a specific ID or sufficiently long name in a sentence. Short generic product
  // names such as "Flip" should never prevent a person planning a new gadget.
  const words = " " + text.replace(/[^\p{L}\p{N}+.]+/gu, " ").replace(/\.(?=\s|$)/g, "") + " ";
  // A Japanese particle may touch a Latin model number without a space.
  const latinWords = words.replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu, " ");
  const hits = entries.flatMap((entry) => {
    if (entry.support !== "reference") return [];
    const keys = [entry.id, entry.name].map(normalized).filter((key) => key.length >= 6 || (key.length >= 5 && key.includes(" ")));
    return keys.flatMap((key) => {
      const phrase = " " + key + " ";
      return words.includes(phrase) || latinWords.includes(phrase) ? [{ entry, phrase }] : [];
    });
  });
  // A full revision such as Rokid Glasses 2 is more specific than its family.
  const specific = hits.filter(({ phrase }) => !hits.some((other) =>
    other.phrase.length > phrase.length && other.phrase.includes(phrase)));
  const first = specific[0]?.entry;
  return specific.every(({ entry }) => entry === first) ? first : undefined;
}

export function referenceNotice(id: string): string {
  return id + " is a reference entry without a Hackshop build plan or hackability assessment. Read hackshop://directory/" + id + " for sources and first checks. Do not apply another model's firmware.";
}
