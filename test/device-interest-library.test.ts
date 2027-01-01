import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveChoice, snapshot, subscribe, type Scope } from "@/lib/device-interest/library";

function storage() {
  const items = new Map<string, string>();
  return {
    get length() { return items.size; },
    key: (i: number) => Array.from(items.keys())[i] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  };
}

const account = "account:test-user";
const id = "m5stack-stopwatch";
const fetcher = vi.fn();
const cleanup: (() => void)[] = [];
function watch(scope: Scope) {
  const listener = vi.fn();
  cleanup.push(subscribe(scope, listener));
  return listener;
}

describe("private device list", () => {
  beforeEach(() => {
    fetcher.mockReset();
    vi.stubGlobal("window", Object.assign(new EventTarget(), {
      localStorage: storage(), sessionStorage: storage(), location: { search: "" },
    }));
    vi.stubGlobal("navigator", { userAgent: "test" });
    vi.stubGlobal("fetch", fetcher);
  });
  afterEach(() => {
    for (const stop of cleanup.splice(0)) stop();
    vi.unstubAllGlobals();
  });

  it("updates each open guest view, persists choices across visits and leaves inventory alone", async () => {
    window.localStorage.setItem("hackshop:inventory:v1", '["existing"]');
    const first = watch("guest");
    const second = watch("guest");
    expect(snapshot("guest").choices.size).toBe(0);
    expect(await saveChoice("guest", id, "own")).toBeNull();
    expect(first).toHaveBeenCalled();
    expect(second).toHaveBeenCalled();
    expect(snapshot("guest").choices.get(id)).toBe("own");
    await saveChoice("guest", id, "want");
    for (const stop of cleanup.splice(0)) stop();
    watch("guest");
    expect(Array.from(snapshot("guest").choices)).toEqual([[id, "want"]]);
    await saveChoice("guest", id, null);
    expect(snapshot("guest").choices.size).toBe(0);
    expect(window.localStorage.length).toBe(1);
    expect(window.localStorage.getItem("hackshop:inventory:v1")).toBe('["existing"]');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("keeps QA choices in the tab without modifying the browser or account", async () => {
    window.location.search = "?pb_qa_run=test";
    watch("qa");
    await saveChoice("qa", id, "want");
    expect(window.sessionStorage.getItem("hackshop:device-interest:v1:" + id)).toBe("want");
    watch("guest");
    await expect(saveChoice("guest", id, "own")).rejects.toThrow();
    expect(window.localStorage.length).toBe(0);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("surfaces a failed save without pretending a selection was persisted", async () => {
    watch("guest");
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    await expect(saveChoice("guest", id, "own")).rejects.toThrow();
    expect(snapshot("guest").choices.size).toBe(0);
    expect(snapshot("guest").pending.size).toBe(0);
  });

  it("shares one private read and publishes only confirmed writes to filters", async () => {
    window.localStorage.setItem("hackshop:device-interest:v1:guest", "want");
    fetcher.mockResolvedValueOnce(Response.json({ choices: [{ id, choice: "own" }] }));
    watch(account);
    const second = watch(account);
    await vi.waitFor(() => expect(snapshot(account).loading).toBe(false));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(Array.from(snapshot(account).choices)).toEqual([[id, "own"]]);
    second.mockClear();
    fetcher.mockResolvedValueOnce(Response.json({ own: 5, want: 1, mine: "want" }));
    expect(await saveChoice(account, id, "want")).toEqual({ own: 5, want: 1 });
    expect(fetcher).toHaveBeenLastCalledWith("/api/devices/" + id + "/interest", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: '{"choice":"want"}',
    });
    expect(snapshot(account).choices.get(id)).toBe("want");
    expect(second).toHaveBeenCalled();
    fetcher.mockResolvedValueOnce(Response.json({ error: "unavailable" }, { status: 503 }));
    await expect(saveChoice(account, id, null)).rejects.toThrow();
    expect(snapshot(account).choices.get(id)).toBe("want");
    expect(snapshot("account:different").choices.size).toBe(0);
    expect(window.localStorage.length).toBe(1);
  });
});
