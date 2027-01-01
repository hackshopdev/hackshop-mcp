import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveChoice, snapshot, subscribe, type Scope } from "@/lib/device-interest/library";

const alpha = "account:alpha-private";
const beta = "account:beta-private";
const watch = "m5stack-stopwatch";
const display = "pimoroni-hyperpixel-4";
const read = (choices: { id: string; choice: "own" | "want" }[]) => Response.json({ choices });
const api = vi.fn<typeof fetch>();
const cleanup: (() => void)[] = [];
const clerk = { user: { id: "alpha-private" } };

function listen(scope: Scope) {
  const stop = subscribe(scope, () => {});
  cleanup.push(stop);
  return stop;
}

async function ready(scope: Scope) {
  await vi.waitFor(() => {
    expect(snapshot(scope).loading).toBe(false);
    expect(snapshot(scope).unavailable).toBe(false);
  }, { interval: 2 });
}

function deferred() {
  let deliver!: (response: Response) => void;
  const result = new Promise<Response>(resolve => { deliver = resolve; });
  return { result, deliver };
}

beforeEach(() => {
  clerk.user.id = "alpha-private";
  api.mockReset();
  vi.stubGlobal("fetch", api);
  vi.stubGlobal("navigator", { userAgent: "synthetic" });
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    location: { search: "" }, Clerk: clerk, localStorage: { length: 0 }, sessionStorage: { length: 0 },
  }));
});

afterEach(() => {
  for (const stop of cleanup.splice(0)) stop();
  vi.unstubAllGlobals();
});

describe("device choices across account and tab changes", () => {
  it("gives private views a stable local key, distinct from the account and guest data", async () => {
    expect(snapshot(null).scope).toBeNull();
    api.mockResolvedValueOnce(read([{ id: watch, choice: "own" }]));
    const stop = listen(alpha);
    await ready(alpha);
    const first = snapshot(alpha).scope;
    expect(first).toBeTruthy();
    expect(first).not.toContain("alpha-private");
    const stopSecond = listen(alpha);
    stop();
    expect(snapshot(alpha).scope).toBe(first);
    stopSecond();
    expect(snapshot(alpha).choices.size).toBe(0);
    clerk.user.id = "beta-private";
    api.mockResolvedValueOnce(read([]));
    listen(beta);
    await ready(beta);
    expect(snapshot(beta).scope).not.toBe(first);
    expect(snapshot(beta).choices.size).toBe(0);
    expect(JSON.stringify(api.mock.calls)).not.toContain("-private");
  });

  it("refreshes account choices and counts once on foreground return, even with two readers", async () => {
    api.mockResolvedValueOnce(read([{ id: watch, choice: "own" }]))
      .mockResolvedValueOnce(read([{ id: display, choice: "want" }]));
    const stop = listen(alpha);
    const other = listen(alpha);
    await ready(alpha);
    const before = snapshot(alpha);
    Object.assign(document, { visibilityState: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
    expect(api).toHaveBeenCalledTimes(1);
    stop();
    Object.assign(document, { visibilityState: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect([...snapshot(alpha).choices]).toEqual([[display, "want"]]), { timeout: 200, interval: 3 });
    expect(snapshot(alpha).scope).toBe(before.scope);
    expect(snapshot(alpha).countsRevision).toBeGreaterThan(before.countsRevision);
    other();
    window.dispatchEvent(new Event("focus"));
    expect(api).toHaveBeenCalledTimes(2);
  });

  it("waits for overlapping writes before reading the latest account state", async () => {
    const a = deferred(), b = deferred();
    api.mockResolvedValueOnce(read([])).mockReturnValueOnce(a.result).mockReturnValueOnce(b.result)
      .mockResolvedValueOnce(read([{ id: watch, choice: "own" }, { id: display, choice: "own" }]));
    listen(alpha);
    await ready(alpha);
    const first = saveChoice(alpha, watch, "own");
    const second = saveChoice(alpha, display, "want");
    await expect(saveChoice(alpha, watch, "want")).rejects.toThrow("unavailable");
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    b.deliver(Response.json({ own: 0, want: 1, mine: "want" }));
    await second;
    expect([...snapshot(alpha).pending]).toEqual([watch]);
    expect(snapshot(alpha).choices.get(display)).toBe("want");
    expect(api).toHaveBeenCalledTimes(3);
    a.deliver(Response.json({ own: 1, want: 0, mine: "own" }));
    await first;
    await vi.waitFor(() => expect(snapshot(alpha).choices.get(display)).toBe("own"), { interval: 3 });
    expect(snapshot(alpha).choices.get(watch)).toBe("own");
    expect(api).toHaveBeenCalledTimes(4);
  });

  it("does not read or write the next account through a stale tab", async () => {
    api.mockResolvedValueOnce(read([{ id: watch, choice: "own" }]))
      .mockResolvedValueOnce(Response.json({ own: 0, want: 1, mine: "want" }));
    listen(alpha);
    await ready(alpha);
    clerk.user.id = "beta-private";
    window.dispatchEvent(new Event("focus"));
    await expect(saveChoice(alpha, display, "want")).rejects.toThrow("unavailable");
    expect(snapshot(alpha).choices.size).toBe(0);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it("clears a private list if foreground sync discovers an expired session", async () => {
    api.mockResolvedValueOnce(read([{ id: watch, choice: "own" }]))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    listen(alpha);
    await ready(alpha);
    window.dispatchEvent(new Event("focus"));
    await vi.waitFor(() => expect(snapshot(alpha).unavailable).toBe(true), { timeout: 200, interval: 3 });
    expect(snapshot(alpha).choices.size).toBe(0);
    expect(snapshot(alpha).scope).toBeNull();
  });

  it("keeps an open list usable while a delayed foreground read is overtaken by a write", async () => {
    const stale = deferred();
    api.mockResolvedValueOnce(read([{ id: watch, choice: "own" }])).mockReturnValueOnce(stale.result)
      .mockResolvedValueOnce(Response.json({ own: 0, want: 1, mine: "want" }))
      .mockResolvedValueOnce(read([{ id: watch, choice: "want" }, { id: display, choice: "own" }]));
    listen(alpha);
    await ready(alpha);
    window.dispatchEvent(new Event("focus"));
    expect(api).toHaveBeenCalledTimes(2);
    expect(snapshot(alpha).loading).toBe(false);
    await saveChoice(alpha, watch, "want");
    stale.deliver(read([{ id: watch, choice: "own" }]));
    await vi.waitFor(() => expect(snapshot(alpha).choices.get(display)).toBe("own"), { timeout: 200, interval: 3 });
    expect(snapshot(alpha).choices.get(watch)).toBe("want");
  });

  it("discards a private read that resolves after another account becomes active", async () => {
    const response = deferred();
    api.mockReturnValueOnce(response.result);
    listen(alpha);
    clerk.user.id = "beta-private";
    response.deliver(read([{ id: watch, choice: "own" }]));
    await vi.waitFor(() => expect(snapshot(alpha).loading).toBe(false), { interval: 2 });
    expect(snapshot(alpha).choices.size).toBe(0);
    expect(snapshot(alpha).unavailable).toBe(true);
  });

  it("rejects a late save confirmation after a session switch", async () => {
    const response = deferred();
    api.mockResolvedValueOnce(read([])).mockReturnValueOnce(response.result);
    listen(alpha);
    await ready(alpha);
    const save = saveChoice(alpha, watch, "own");
    clerk.user.id = "beta-private";
    response.deliver(Response.json({ own: 1, want: 0, mine: "own" }));
    await expect(save).rejects.toThrow("unavailable");
    expect(snapshot(alpha).choices.size).toBe(0);
    expect(snapshot(beta).choices.size).toBe(0);
  });

  it("clears old choices even if a late write fails during a session switch", async () => {
    const response = deferred();
    api.mockResolvedValueOnce(read([{ id: display, choice: "own" }])).mockReturnValueOnce(response.result);
    listen(alpha);
    await ready(alpha);
    const save = saveChoice(alpha, watch, "own");
    clerk.user.id = "beta-private";
    response.deliver(new Response(null, { status: 429 }));
    await expect(save).rejects.toThrow("unavailable");
    expect(snapshot(alpha).scope).toBeNull();
    expect(snapshot(alpha).choices.size).toBe(0);
  });

  it("keeps guest and QA lists local when a tab returns", () => {
    listen("guest");
    listen("qa");
    window.dispatchEvent(new Event("focus"));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(snapshot("guest").scope).toBe("guest");
    expect(snapshot("qa").scope).toBe("qa");
    expect(api).not.toHaveBeenCalled();
  });
});
