"use client";

// LocalStorage-backed inventory of catalog device IDs the user owns.
// V0 has no auth — inventory stays on the user's device. Persistent
// across visits in the same browser, lost across browsers.

const KEY = "hackshop:inventory:v1";
const CHANGED_EVENT = "hackshop:inventory-changed";

// `storage` events only fire in *other* tabs, never the writing tab, so we emit
// our own event for same-tab listeners (the homepage form). Fired on every
// mutation — save AND clear — so same-tab counts can never go stale.
function notifyChanged(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(CHANGED_EVENT));
  } catch {
    // Older engines without the Event constructor: silently no-op.
  }
}

export function loadInventory(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is string => typeof x === "string").slice(0, 100);
  } catch {
    return [];
  }
}

export function saveInventory(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids.slice(0, 100)));
  } catch {
    // Storage full or disabled: silently no-op
  }
  // Notify in-page listeners (the form on the homepage etc.) regardless of
  // whether persistence succeeded — the in-memory state already changed.
  notifyChanged();
}

export function addToInventory(id: string): void {
  const cur = loadInventory();
  if (cur.includes(id)) return;
  saveInventory([...cur, id]);
}

export function removeFromInventory(id: string): void {
  const cur = loadInventory();
  saveInventory(cur.filter((x) => x !== id));
}

export function clearInventory(): void {
  saveInventory([]);
}

/** Apply the intent shown in the UI to the latest tab's list, without replacing unrelated edits. */
export function setInventoryItem(id: string, include: boolean): "saved" | "full" | "blocked" {
  const now = loadInventory();
  if (now.includes(id) === include) return "saved";
  if (include && now.length >= 100) return "full";
  const next = include ? [...now, id] : now.filter(item => item !== id);
  saveInventory(next);
  return loadInventory().includes(id) === include ? "saved" : "blocked";
}

export function watchInventory(update: (ids: string[]) => void) {
  const refresh = () => update(loadInventory());
  refresh();
  window.addEventListener("storage", refresh);
  window.addEventListener(CHANGED_EVENT, refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener(CHANGED_EVENT, refresh);
  };
}

export function inventoryOutsideCatalog(ids: Set<string>, devices: Array<{ id: string }>) {
  const known = new Set(devices.map(device => device.id));
  return [...ids].filter(id => !known.has(id));
}
