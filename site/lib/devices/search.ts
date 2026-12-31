import { boardPath } from "../board-slugs";
import { englishQuery } from "../core/japanese-terms";
import { raspberryPiModel } from "../core/device-names";
import { decimalModel, normalize } from "../search/match";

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
  const pi = raspberryPiModel(query);
  if (pi && pi.status !== "supported") return [];
  const english = englishQuery(query);
  const queries = [search, ...(english ? [normalize(english)] : [])].map(text => text.split(" "));
  return devices.filter(d => {
    if (pi && pi.deviceId !== d.id) return false;
    const words = normalize([d.name, d.id, d.category, d.categoryLabel, d.modelNumbers, boardPath(d.id) ? "muse" : ""].join(" "));
    return queries.some(terms => terms.every(term => decimalModel(term)
      ? ` ${words} `.includes(` ${term} `) : words.includes(term)));
  });
}
