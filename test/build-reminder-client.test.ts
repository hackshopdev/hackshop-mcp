import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as reminders from "../site/lib/reminders/client";

const id = "11111111-1111-4111-8111-111111111111";
const old = { token: "22222222-2222-4222-8222-222222222222", to: "b••••@example.com" };
const replacement = { ...old, token: "33333333-3333-4333-8333-333333333333" };
const request = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  const storage = new Map<string, string>();
  vi.stubGlobal("window", Object.assign(new EventTarget(), {
    setTimeout, clearTimeout,
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  }));
  request.mockReset().mockResolvedValue(Response.json({ status: "stopped" }));
  vi.stubGlobal("fetch", request);
  reminders.rememberReminder(id, old);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("stopping build reminders", () => {
  it("never erases a newer subscription on a late response", async () => {
    reminders.stopReminderFor(id);
    reminders.rememberReminder(id, replacement);
    await vi.advanceTimersByTimeAsync(0);
    expect(reminders.reminderFor(id)).toEqual(replacement);
  });

  it("keeps the token if the server did not confirm a stop", async () => {
    request.mockResolvedValueOnce(Response.json({ status: "active" }));
    reminders.stopReminderFor(id);
    await vi.advanceTimersByTimeAsync(0);
    expect(reminders.reminderFor(id)).toEqual(old);
  });

  it("handles a late registration after Done and navigation without replacing a new subscription", async () => {
    reminders.rememberReminder(id, replacement);
    reminders.rememberReminder(id, old, { done: ["parts"], finished: true });
    expect(reminders.reminderFor(id)).toEqual(replacement);
    expect(request).toHaveBeenCalledOnce();
    expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual({
      token: old.token, done: ["parts"], stop: "finished",
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(reminders.reminderFor(id)).toEqual(replacement);
  });
});

describe("a saved checklist with reminders", () => {
  it("stops immediately on Done even if the person opens Show your build right away", async () => {
    const onStatus = vi.fn();
    const progress = reminders.watchReminder(id, old.token, onStatus);
    progress.update(["parts"], false);
    progress.update(["parts", "flash"], true);
    progress.dispose();
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0][0]).toBe("/api/reminders/progress");
    expect(request.mock.calls[0][1]?.keepalive).toBe(true);
    expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual({
      token: old.token, done: ["parts", "flash"], stop: "finished",
    });
    await vi.advanceTimersByTimeAsync(2000);
    expect(request).toHaveBeenCalledOnce();
    expect(reminders.reminderFor(id)).toBeNull();
    expect(onStatus).not.toHaveBeenCalled();
  });

  it.each(["pagehide", "unmount"])("sends the latest ticks once on %s", async (leave) => {
    const progress = reminders.watchReminder(id, old.token, vi.fn());
    progress.update([], false);
    progress.update(["parts"], false);
    await vi.advanceTimersByTimeAsync(600);
    expect(request).not.toHaveBeenCalled();
    if (leave === "pagehide") window.dispatchEvent(new Event("pagehide"));
    else progress.dispose();
    expect(request).toHaveBeenCalledOnce();
    expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual({ token: old.token, done: ["parts"] });
    progress.dispose();
    await vi.advanceTimersByTimeAsync(2000);
    expect(request).toHaveBeenCalledOnce();
  });

  it("does not wait for or replay a stale progress response after Done", async () => {
    let finishFirst!: (value: Response) => void;
    request.mockReturnValueOnce(new Promise<Response>(resolve => { finishFirst = resolve; }));
    const onStatus = vi.fn();
    const progress = reminders.watchReminder(id, old.token, onStatus);
    progress.update(["parts"], false);
    await vi.advanceTimersByTimeAsync(1200);
    expect(request).toHaveBeenCalledOnce();
    progress.update(["parts", "flash"], true);
    expect(request).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(0);
    expect(onStatus).toHaveBeenCalledWith("stopped");
    reminders.rememberReminder(id, replacement);
    finishFirst(Response.json({ status: "active" }));
    await vi.advanceTimersByTimeAsync(2000);
    expect(onStatus).toHaveBeenCalledOnce();
    expect(reminders.reminderFor(id)).toEqual(replacement);
    progress.dispose();
  });

  it("reports a failed stop, keeps its token and permits an explicit retry", async () => {
    request.mockRejectedValueOnce(new Error("offline"));
    const onStatus = vi.fn();
    const progress = reminders.watchReminder(id, old.token, onStatus);
    progress.update(["parts"], true);
    await vi.advanceTimersByTimeAsync(0);
    expect(onStatus).toHaveBeenLastCalledWith(null);
    expect(reminders.reminderFor(id)).toEqual(old);
    await progress.stop("finished", ["parts"]);
    expect(onStatus).toHaveBeenLastCalledWith("stopped");
    expect(reminders.reminderFor(id)).toBeNull();
    progress.dispose();
  });

  it("ignores a response for a token superseded in another tab", async () => {
    const onStatus = vi.fn();
    const progress = reminders.watchReminder(id, old.token, onStatus);
    progress.update(["parts"], true);
    reminders.rememberReminder(id, replacement);
    await vi.advanceTimersByTimeAsync(0);
    expect(reminders.reminderFor(id)).toEqual(replacement);
    expect(onStatus).not.toHaveBeenCalled();
    progress.dispose();
  });

  it("does not clear a failed stop's error when earlier progress returns late", async () => {
    let finishFirst!: (value: Response) => void;
    request.mockReturnValueOnce(new Promise<Response>(resolve => { finishFirst = resolve; }))
      .mockRejectedValueOnce(new Error("offline"));
    const onStatus = vi.fn();
    const progress = reminders.watchReminder(id, old.token, onStatus);
    progress.update(["parts"], false);
    await vi.advanceTimersByTimeAsync(1200);
    await progress.stop("turned_off");
    finishFirst(Response.json({ status: "active" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(onStatus).toHaveBeenCalledOnce();
    expect(onStatus).toHaveBeenLastCalledWith(null);
    expect(reminders.reminderFor(id)).toEqual(old);
    progress.dispose();
  });

  it("flushes newer ticks if a stop failed while an older request was still pending", async () => {
    let finishFirst!: (value: Response) => void;
    request.mockReturnValueOnce(new Promise<Response>(resolve => { finishFirst = resolve; }))
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Response.json({ status: "active" }));
    const progress = reminders.watchReminder(id, old.token, vi.fn());
    progress.update([], false);
    await vi.advanceTimersByTimeAsync(1200);
    await progress.stop("turned_off");
    progress.update(["parts"], false);
    progress.dispose();
    finishFirst(Response.json({ status: "active" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(request).toHaveBeenCalledTimes(3);
    expect(JSON.parse(String(request.mock.calls[2][1]?.body))).toEqual({ token: old.token, done: ["parts"] });
  });

  it("queues only the latest ordinary update while a previous one is in flight", async () => {
    let finishFirst!: (value: Response) => void;
    request.mockReturnValueOnce(new Promise<Response>(resolve => { finishFirst = resolve; }))
      .mockResolvedValueOnce(Response.json({ status: "active" }));
    const onStatus = vi.fn();
    const progress = reminders.watchReminder(id, old.token, onStatus);
    progress.update([], false);
    await vi.advanceTimersByTimeAsync(1200);
    progress.update(["parts"], false);
    progress.update(["parts", "flash"], false);
    await vi.advanceTimersByTimeAsync(1200);
    expect(request).toHaveBeenCalledOnce();
    finishFirst(Response.json({ status: "pending" }));
    await vi.advanceTimersByTimeAsync(0);
    expect(request).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String(request.mock.calls[1][1]?.body))).toEqual({ token: old.token, done: ["parts", "flash"] });
    expect(onStatus).toHaveBeenCalledOnce();
    expect(onStatus).toHaveBeenCalledWith("active");
    progress.dispose();
  });
});
