import { englishQuery } from "../core/japanese-terms";
import { normalize } from "../search/match";

export type SearchDevice = {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  modelNumbers: string;
};

export function filterDevices<T extends SearchDevice>(devices: T[], query: string): T[] {
  const search = normalize(query);
  if (!search) return devices.slice();
  const english = englishQuery(query);
  const queries = [search, ...(english ? [normalize(english)] : [])].map(text => text.split(" "));
  return devices.filter(d => {
    const words = normalize([d.name, d.id, d.category, d.categoryLabel, d.modelNumbers].join(" "));
    // The Waveshare 1.75 and 1.75C need different firmware. A decimal
    // model suffix must match the whole token, even during a partial search.
    return queries.some(terms => terms.every(term => /^\d+\.\d+[a-z]?$/.test(term)
      ? ` ${words} `.includes(` ${term} `) : words.includes(term)));
  });
}
