// Records the day each library entry was added, for the "New this week" feed
// (site/lib/whats-new). `npm run sync-data` in site/ runs it, so a new entry
// is dated when its data is copied to the site. Existing dates never change.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Feed kind to the root data file that holds its entries. */
export const SOURCES = {
  device: "catalog.json",
  hack: "reverse-engineering-examples.json",
  community: "community-builds.json",
  guide: "build-guides.json",
  firmware: "firmware-playbooks.json",
};

/** The dates with today's entries added and removed entries dropped, in id order. */
export function stampAdded(entries, dates, today) {
  return Object.fromEntries(Object.keys(SOURCES).map((kind) => [kind,
    Object.fromEntries(entries[kind].map(({ id, last_verified }) => {
      // The discovery publisher may only touch the two teardown files, so its
      // entries arrive undated: use the day the record was checked.
      const fallback = kind === "hack" && last_verified && last_verified < today ? last_verified : today;
      return [id, dates[kind]?.[id] ?? fallback];
    }).sort(([a], [b]) => (a < b ? -1 : 1))),
  ]));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = new URL("../", import.meta.url);
  const read = (path) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
  const file = "site/lib/whats-new/added.json";
  const entries = Object.fromEntries(Object.entries(SOURCES).map(([kind, path]) => [kind, read(path)]));
  const next = stampAdded(entries, read(file), new Date().toISOString().slice(0, 10));
  writeFileSync(new URL(file, root), JSON.stringify(next, null, 2) + "\n");
}
