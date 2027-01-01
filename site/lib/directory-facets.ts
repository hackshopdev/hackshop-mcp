import "server-only";
import { featureKey, featureLabel } from "./directory-labels";
import type { DirectoryCard } from "./directory-ui";
import type { WallLocale } from "./gadget-wall/types";

// Build one ordered set of labels for both HTML and hydration. Different ICU
// versions in Node and browsers can put Japanese options in a different order.
export function directoryFacets(items: DirectoryCard[], locale: WallLocale) {
  const order = new Intl.Collator(locale, { numeric: true });
  const choices = (pairs: Array<[string, string]>) =>
    Array.from(new Map(pairs)).sort((a, b) => order.compare(a[1], b[1]));
  return {
    brand: choices(items.map(d => [d.brand, d.brand])),
    form: choices(items.map(d => [d.form, d.formLabel])),
    category: choices(items.map(d => [d.category, d.categoryLabel])),
    chip: choices(items.flatMap(d => d.chip ? [[d.chip, d.chip]] : [])),
    feature: choices(items.flatMap(d => d.features.map(f => [featureKey(f), featureLabel(f, locale)] as [string, string]))),
    budget: ["25", "50", "100", "200", "500", "1000", "2000"].map(n => [n, "$" + n]),
  };
}

export type DirectoryOptions = ReturnType<typeof directoryFacets>;
