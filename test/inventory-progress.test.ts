import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as inventory from "@/lib/inventory";

const memory = new Map<string, string>();
beforeEach(() => {
  memory.clear();
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    localStorage: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
    },
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe("inventory across tabs", () => {
  it("applies the displayed add or remove intent to the current revision idempotently", () => {
    expect(inventory).toHaveProperty("setInventoryItem");
    inventory.saveInventory(["first"]);
    inventory.addToInventory("other-tab");
    inventory.setInventoryItem("second", true);
    inventory.setInventoryItem("second", true);
    expect(inventory.loadInventory()).toEqual(["first", "other-tab", "second"]);
    inventory.setInventoryItem("first", false);
    expect(inventory.loadInventory()).toEqual(["other-tab", "second"]);
  });

  it("updates on both same-page and cross-tab changes and unsubscribes on unmount", () => {
    expect(inventory).toHaveProperty("watchInventory");
    const seen: string[][] = [];
    const unwatch = inventory.watchInventory(ids => seen.push(ids));
    inventory.addToInventory("one");
    memory.set("hackshop:inventory:v1", JSON.stringify(["two"]));
    window.dispatchEvent(new Event("storage"));
    unwatch();
    inventory.addToInventory("three");
    expect(seen).toEqual([[], ["one"], ["two"]]);
  });

  it("shows storage failures and a full list instead of appearing to accept an unsaved change", () => {
    expect(inventory).toHaveProperty("setInventoryItem");
    inventory.saveInventory(Array.from({ length: 100 }, (_, i) => "board-" + i));
    expect(inventory.setInventoryItem("extra", true)).toBe("full");
    expect(inventory.loadInventory()).toHaveLength(100);
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => { throw Error("full"); });
    expect(inventory.setInventoryItem("board-10", false)).toBe("blocked");
    expect(inventory.loadInventory()).toContain("board-10");
  });

  it("distinguishes saved IDs that have left the catalog without deleting them", () => {
    expect(inventory).toHaveProperty("inventoryOutsideCatalog");
    inventory.saveInventory(["orphan-id", "first"]);
    expect(inventory.inventoryOutsideCatalog(new Set(inventory.loadInventory()), [{ id:"first" }])).toEqual(["orphan-id"]);
    expect(inventory.loadInventory()).toContain("orphan-id");
  });
});
