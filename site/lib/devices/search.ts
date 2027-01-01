import { boardPath } from "../board-slugs";
import { englishQuery } from "../core/japanese-terms";
import { raspberryPiModel } from "../core/device-names";
import type { HardwareForm } from "../core/directory";
import { aliasIds, earlierStickC, formKeywords, isLaterRg35xx, lessonSearchIds } from "../core/directory-terms";
import { decimalModel, normalize } from "../search/match";

export type SearchDevice = {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  modelNumbers: string;
  form?: HardwareForm;
};

// Directory rows are immutable. Reuse their search text as someone types.
const searchable = new WeakMap<SearchDevice, string>();
function termsFor(d: SearchDevice) {
  const existing = searchable.get(d);
  if (existing) return existing;
  const words = normalize([d.name, d.id, d.category, d.categoryLabel, d.modelNumbers,
    d.form ? formKeywords[d.form] : "", boardPath(d.id) ? "muse" : ""].join(" "));
  searchable.set(d, words);
  return words;
}

export function filterDevices<T extends SearchDevice>(devices: T[], query: string): T[] {
  const search = normalize(query);
  if (!search) return devices.slice();
  if (earlierStickC(query)) return [];
  const pi = raspberryPiModel(query);
  // An exact product title may contain "Pi" followed by a year.
  if (pi && pi.status !== "supported") return devices.filter(d => normalize(d.name) === search || normalize(d.id) === search);
  const orderIds = lessonSearchIds(query);
  if (orderIds) return devices.filter(d => orderIds.includes(d.id));
  const nickname = aliasIds.get(search);
  if (nickname) return devices.filter(d => d.id === nickname);
  const excludeOriginal = isLaterRg35xx(search);
  const english = englishQuery(query);
  const queries = [search, ...(english ? [normalize(english)] : [])].map(text => text.split(" "));
  return devices.filter(d => {
    if (pi && pi.deviceId !== d.id) return false;
    if (excludeOriginal && d.id === "anbernic-rg35xx") return false;
    const words = termsFor(d);
    return queries.some(terms => terms.every(term => decimalModel(term)
      ? ` ${words} `.includes(` ${term} `) : words.includes(term)));
  });
}
