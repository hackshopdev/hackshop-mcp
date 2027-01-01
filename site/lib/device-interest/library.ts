"use client";

import { isQaSession } from "@/lib/analytics-context";
import { isCounts, isInterest, type Counts, type Interest } from "./types";

// A signed-in account's choices live in memory while a view is open. Only
// guest choices use localStorage. Neither flow reads the private inventory.
export type Scope = "guest" | "qa" | `account:${string}`;
type Snapshot = {
  choices: ReadonlyMap<string, Interest>;
  pending: ReadonlySet<string>;
  loading: boolean;
  unavailable: boolean;
};
type Library = {
  state: Snapshot;
  listeners: Set<() => void>;
  controller?: AbortController;
  queued?: boolean;
};
const libraries = new Map<Scope, Library>();
const prefix = "hackshop:device-interest:v1:";
const validId = /^[a-z0-9][a-z0-9-]{0,149}$/;
export const initial: Snapshot = { choices: new Map(), pending: new Set(), loading: true, unavailable: false };

export function snapshot(scope: Scope | null): Snapshot {
  return (scope && libraries.get(scope)?.state) ?? initial;
}

function publish(library: Library, changes: Partial<Snapshot>) {
  library.state = { ...library.state, ...changes };
  library.listeners.forEach(notify => notify());
}

function local(scope: Scope) {
  return scope === "qa" ? window.sessionStorage : window.localStorage;
}

function localChoices(scope: Scope) {
  const storage = local(scope);
  const choices = new Map<string, Interest>();
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const id = key.slice(prefix.length);
    const value = storage.getItem(key);
    if (validId.test(id) && isInterest(value)) choices.set(id, value);
  }
  return choices;
}

async function accountChoices(signal: AbortSignal) {
  const response = await fetch("/api/devices/interest", { cache: "no-store", signal });
  const result = response.ok && await response.json();
  if (!Array.isArray(result?.choices)) throw new Error("unavailable");
  const choices = new Map<string, Interest>();
  for (const row of result.choices) {
    if (!row || typeof row.id !== "string" || !validId.test(row.id) || !isInterest(row.choice)) {
      throw new Error("invalid_library");
    }
    choices.set(row.id, row.choice);
  }
  return choices;
}

export async function refresh(scope: Scope | null) {
  if (!scope) return;
  const library = libraries.get(scope);
  if (!library || library.controller) return;
  if (library.state.pending.size) { library.queued = true; return; }
  library.queued = false;
  const controller = new AbortController();
  library.controller = controller;
  if (!library.state.loading) publish(library, { loading: true });
  try {
    const choices = scope === "guest" || scope === "qa"
      ? localChoices(scope) : await accountChoices(controller.signal);
    if (!controller.signal.aborted) publish(library, { choices, loading: false, unavailable: false });
  } catch {
    if (!controller.signal.aborted) publish(library, { loading: false, unavailable: true });
  } finally {
    library.controller = undefined;
    if (library.queued && libraries.get(scope) === library) void refresh(scope);
  }
}

function storageChange(event: StorageEvent) {
  if (event.key == null || event.key.startsWith(prefix)) void refresh("guest");
}

/** Share a single read between the directory filters, detail sheet and detail page. */
export function subscribe(scope: Scope | null, notify: () => void) {
  if (!scope) return () => {};
  const library: Library = libraries.get(scope) ?? { state: initial, listeners: new Set() };
  library.listeners.add(notify);
  if (!libraries.has(scope)) {
    libraries.set(scope, library);
    if (scope === "guest") window.addEventListener("storage", storageChange);
    void refresh(scope);
  }
  return () => {
    library.listeners.delete(notify);
    if (library.listeners.size) return;
    library.controller?.abort();
    libraries.delete(scope);
    if (scope === "guest") window.removeEventListener("storage", storageChange);
  };
}

export async function saveChoice(scope: Scope | null, id: string, choice: Interest | null): Promise<Counts | null> {
  const library = scope && libraries.get(scope);
  if (!scope || !library || library.state.loading || library.state.unavailable || library.state.pending.has(id) ||
      !validId.test(id) || isQaSession() !== (scope === "qa")) throw new Error("unavailable");
  const pending = new Set(library.state.pending).add(id);
  publish(library, { pending });
  try {
    let counts: Counts | null = null;
    if (scope === "guest" || scope === "qa") {
      const storage = local(scope);
      if (choice) storage.setItem(prefix + id, choice);
      else storage.removeItem(prefix + id);
      if (storage.getItem(prefix + id) !== choice) throw new Error("blocked");
    } else {
      const response = await fetch(`/api/devices/${encodeURIComponent(id)}/interest`, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ choice }),
      });
      if (response.status === 429) throw new Error("rate_limited");
      const value = response.ok && await response.json();
      if (!isCounts(value) || !("mine" in value) || value.mine !== choice) throw new Error("unconfirmed");
      counts = { own: value.own, want: value.want };
    }
    const choices = new Map(library.state.choices);
    if (choice) choices.set(id, choice);
    else choices.delete(id);
    publish(library, { choices });
    // A directory navigated away and remounted while the change was saving.
    const current = libraries.get(scope);
    if (current && current !== library) {
      if (current.controller) current.queued = true;
      else void refresh(scope);
    }
    return counts;
  } finally {
    const remaining = new Set(library.state.pending);
    remaining.delete(id);
    publish(library, { pending: remaining });
    if (!remaining.size && library.queued && libraries.get(scope) === library) void refresh(scope);
  }
}
