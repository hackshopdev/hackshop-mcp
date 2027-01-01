import type { HardwareComparison } from "@/lib/core/hardware-comparison-pricing";

const all = "/api/directory/parts";

/** Only IDs already visible in a public comparison may appear in a URL.
 * If we did not come from a public fragment, fetch exactly the same catalog
 * for every selection, account and private list. No ownership information. */
export function comparisonRequest(ids: string[], privateView: boolean, hash: string) {
  const keys = ids.join(",");
  return !privateView && ids.length >= 1 && ids.length <= 3 && hash === "#compare=" + keys &&
    ids.every(id => /^[a-z0-9][a-z0-9-]*$/.test(id))
    ? "/api/directory/compare?ids=" + keys : all;
}

export async function readComparison(
  ids: string[], privateView: boolean, hash: string, signal: AbortSignal, qa: boolean,
): Promise<HardwareComparison[]> {
  const url = comparisonRequest(ids, privateView, hash);
  const response = await fetch(url, {
    signal, credentials: "omit", referrerPolicy: "no-referrer",
    headers: { "x-hackshop-surface": "directory-sheet", ...(qa ? { "x-hackshop-qa": "1" } : {}) },
  });
  if (!response.ok) throw new Error("Comparison unavailable");
  const data = await response.json() as { devices: Array<HardwareComparison | { comparison: HardwareComparison }> };
  const records = new Map(data.devices.map(item => {
    const record = "comparison" in item ? item.comparison : item;
    return [record.device_id, record];
  }));
  return ids.map(id => {
    const row = records.get(id);
    if (!row?.check?.en || !row.check.ja || !row.items?.some(item => item.part_id === "board")) {
      throw new Error("Comparison incomplete");
    }
    return row;
  });
}
