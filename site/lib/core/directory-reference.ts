import { directoryEntries, type DirectoryEntry } from "./directory.js";
import { modelAliases } from "./directory-terms.js";
import { lessonForDevice } from "./hardware-lessons.js";

// Short product names and exact revision labels can identify a reference
// even when the person omits the order code or brand.
const revisionAliases: Readonly<Record<string, readonly string[]>> = {
  "brilliant-labs-halo": modelAliases["brilliant-labs-halo"]!.map(name => name.toLowerCase()),
  "m5stack-core2-v1-1": ["core2 v1.1", "core2 1.1", "core2 v1 1", "k010 v11"],
  "m5stack-cardputer-v1-1": ["cardputer v1.1", "cardputer 1.1", "cardputer v1 1", "k132 v11"],
};

// Keep revision punctuation (e.g. "+" and decimals). Treat only separators as
// interchangeable. Never run fuzzy matching to infer firmware compatibility.
function normalized(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[\s_‐‑–-]+/gu, " ").trim();
}

// Apply the same punctuation rules to the complete idea and to each model
// name. Keep decimals and "+" revisions, including in mixed-script names.
function modelWords(text: string) {
  return text.replace(/(?<!\d)\.|\.(?!\d)/g, " ").replace(/[^\p{L}\p{N}+.]+/gu, " ").trim();
}

function mentions(words: string, key: string) {
  // Japanese particles may touch the model directly. Do not strip characters
  // from the middle of a name, which can turn two different models into one.
  const boundary = (ch: string | undefined) => !ch || /[ \p{Script=Hiragana}]/u.test(ch);
  for (let at = words.indexOf(key); at !== -1; at = words.indexOf(key, at + 1)) {
    if (boundary(words[at - 1]) && boundary(words[at + key.length])) return true;
  }
  return false;
}

export function directoryReference(value: string, inIdea = false): DirectoryEntry | undefined {
  const text = normalized(value);
  if (!text) return;
  const entries = directoryEntries();
  const exact = entries.find((entry) => normalized(entry.id) === text || normalized(entry.name) === text);
  if (exact) return exact.support === "reference" ? exact : undefined;
  const words = modelWords(text);
  const shortName = words.replace(/^m5stack /, "");
  const alias = entries.find(entry => entry.support === "reference" &&
    revisionAliases[entry.id]?.includes(entry.id.startsWith("m5stack-") ? shortName : words));
  if (alias) return alias;
  if (!inIdea || /\b(?:like|similar to|alternatives?|instead of|versus|vs|compare|without|avoid|not)\b|代替|みたい|のような|以外|不要|比較/u.test(text)) return;

  // Require a specific ID or sufficiently long name in a sentence. Short generic product
  // names such as "Flip" should never prevent a person planning a new gadget.
  const hits = entries.flatMap((entry) => {
    if (entry.support !== "reference") return [];
    const keys = [entry.id, entry.name, ...(revisionAliases[entry.id] ?? [])].map(normalized).map(modelWords)
      .filter((key) => key.length >= 6 || (key.length >= 5 && key.includes(" ")));
    return keys.flatMap((key) => mentions(words, key) ? [{ entry, phrase: " " + key + " " }] : []);
  });
  // A full revision such as Rokid Glasses 2 is more specific than its family.
  const specific = hits.filter(({ phrase }) => !hits.some((other) =>
    other.phrase.length > phrase.length && other.phrase.includes(phrase)));
  const first = specific[0]?.entry;
  return specific.every(({ entry }) => entry === first) ? first : undefined;
}

export function referenceNotice(id: string): string {
  const lesson = lessonForDevice(id);
  const practice = lesson ? " Browser simulation only · " + lesson.page_url + " · 日本語 " + lesson.page_url_ja + "." : "";
  return id + " is a reference entry without a Hackshop build plan or hackability assessment. Read hackshop://directory/" + id + " for sources and first checks. Do not apply another model's firmware." + practice;
}
