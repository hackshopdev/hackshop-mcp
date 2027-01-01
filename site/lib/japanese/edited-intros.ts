import summaries from "./teardown-summaries.json";

// The index and the translated introductions changed together. Other records
// keep the date of their own edits. Never invent a publication date.
const REVISED = "2026-12-31";
export function updatedIntroduction(id: string | undefined, previous: string): string {
  return (!id || Object.hasOwn(summaries, id)) && previous < REVISED ? REVISED : previous;
}
