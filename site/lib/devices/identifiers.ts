import "server-only";
import playbooks from "../../firmware-playbooks.json";
import examples from "../../reverse-engineering-examples.json";
import { DEVICE_NICKNAMES } from "../core/device-names";
import { loadCatalog } from "../catalog";
import { categoryName } from "../device-categories";
import { japaneseSellersFor } from "../japanese-sellers";

/** Only include model names from guides tied to a single device. A guide
 * comparing two versions must not make each version match the other's SKU. */
export function deviceIdentifiers(id: string): string {
  const models = examples
    .filter(example => example.catalog_device_ids.length === 1 && example.catalog_device_ids[0] === id)
    .flatMap(example => example.exact_models)
    .filter(model => !/\bexcludes\b/i.test(model));
  const firmware = playbooks.filter(book => book.device_id === id)
    .flatMap(book => book.targets.flatMap(target => target.model_numbers ?? []));
  const variants = japaneseSellersFor(id).map(shop => shop.product);
  return [...new Set([...models, ...firmware, ...variants, ...(DEVICE_NICKNAMES[id] ?? [])])].join(" ");
}

export function directoryItems(locale: "en" | "ja") {
  return loadCatalog().devices.map(({ id, name, category }) => ({
    id, name, category, categoryLabel: categoryName(category, locale), modelNumbers: deviceIdentifiers(id),
  }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));
}
