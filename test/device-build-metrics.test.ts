import { afterEach, describe, expect, it, vi } from "vitest";
import { finishedBuildMetrics, observeBuildCta } from "@/lib/device-builds/metrics";

const capture = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track: capture }));
const id = "m5stack-sticks3";
const base = { device_id: id, locale: "ja" };

afterEach(() => {
  capture.mockClear();
  vi.unstubAllGlobals();
});

describe("finished-build exposure", () => {
  it("requires settled auth and foreground visibility of at least half the CTA", () => {
    const page = Object.assign(new EventTarget(), { visibilityState: "hidden" });
    vi.stubGlobal("document", page);
    let emit!: (ratio: number) => void;
    const disconnect = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: (entries: object[]) => void) {
        emit = ratio => callback([{ isIntersecting: ratio > 0, intersectionRatio: ratio }]);
      }
      observe() {}
      disconnect = disconnect;
    });
    const events = finishedBuildMetrics(id, "ja", false);
    const button = {} as HTMLElement;
    expect(observeBuildCta(button, false, events.view)).toBeUndefined();
    expect(emit).toBeUndefined();
    const stop = observeBuildCta(button, true, events.view);
    emit(1);
    expect(capture).not.toHaveBeenCalled();
    emit(0.49);
    page.visibilityState = "visible";
    page.dispatchEvent(new Event("visibilitychange"));
    expect(capture).not.toHaveBeenCalled();
    emit(0.5);
    emit(1);
    expect(disconnect).toHaveBeenCalled();
    stop?.();
    events.signIn();
    expect(capture.mock.calls).toEqual([
      ["finished_build_cta_viewed", { ...base, signed_in: false }],
      ["finished_build_sign_in_clicked", base],
    ]);
  });

  it("counts one visible form opportunity, separates selection and preparation, and bounds diagnostics", () => {
    const events = finishedBuildMetrics(id, "ja", true);
    events.view();
    events.view();
    events.open();
    events.open();
    events.selected(20, 2);
    events.photoError(new Error("private file.jpg from me@example.com"));
    events.photoError(new Error("too_small"));
    events.prepared(1);
    events.prepared(0);
    expect(capture.mock.calls).toEqual([
      ["finished_build_cta_viewed", { ...base, signed_in: true }],
      ["finished_build_form_opened", base],
      ["finished_build_photos_selected", { ...base, photo_count: 3 }],
      ["finished_build_photo_failed", { ...base, reason: "too_many" }],
      ["finished_build_photo_failed", { ...base, reason: "unreadable" }],
      ["finished_build_photo_failed", { ...base, reason: "too_small" }],
      ["finished_build_photos_prepared", { ...base, photo_count: 1 }],
    ]);
  });
});

describe("finished-build receipts", () => {
  it("keeps invalid forms and signed-out clicks out of transport attempts", async () => {
    const send = vi.fn();
    const loggedOut = finishedBuildMetrics(id, "ja", false);
    loggedOut.open();
    expect(await loggedOut.submit(1, send)).toBeNull();
    const signedIn = finishedBuildMetrics(id, "ja", true);
    signedIn.invalid();
    expect(send).not.toHaveBeenCalled();
    expect(capture.mock.calls).toEqual([["finished_build_submit_blocked", { ...base, reason: "form_invalid" }]]);
  });

  it("does not attach a late response to a new page or another account", async () => {
    const events = finishedBuildMetrics(id, "ja", true);
    let mounted = true;
    expect(await events.submit(1, async () => {
      mounted = false;
      return Response.json({ received: true });
    }, () => mounted)).toBeNull();
    expect(capture.mock.calls).toEqual([["finished_build_submit_started", { ...base, photo_count: 1 }]]);
  });

  it("counts only a confirmed receipt and rejects a simultaneous submit", async () => {
    const events = finishedBuildMetrics(id, "ja", true);
    let acknowledge!: (response: Response) => void;
    const send = vi.fn(() => new Promise<Response>(resolve => { acknowledge = resolve; }));
    const first = events.submit(2, send);
    expect(await events.submit(2, send)).toBeNull();
    expect(send).toHaveBeenCalledOnce();
    expect(capture.mock.calls).toEqual([["finished_build_submit_started", { ...base, photo_count: 2 }]]);
    acknowledge(Response.json({ received: true }));
    expect(await first).toBe("sent");
    expect(capture.mock.calls.at(-1)).toEqual(["finished_build_sent", { ...base, photo_count: 2 }]);
  });

  it.each([
    [200, { received: false }, "unconfirmed"],
    [200, { received: "true" }, "unconfirmed"],
    [200, { received: true, error: "private response" }, "unconfirmed"],
    [200, "private body", "unconfirmed"],
    [400, { error: "invalid_photo" }, "invalid_photo"],
    [400, { error: "my private text" }, "invalid_build"],
    [401, { error: "https://private.example" }, "sign_in_required"],
    [413, {}, "too_large"],
    [429, {}, "rate_limited"],
    [503, { received: true }, "unavailable"],
  ] as const)("classifies %i without forwarding server content", async (status, payload, reason) => {
    const events = finishedBuildMetrics(id, "ja", true);
    const response = typeof payload === "string" ? new Response(payload) : Response.json(payload, { status });
    expect(await events.submit(1, async () => response)).toBe(reason);
    expect(capture.mock.calls).toEqual([
      ["finished_build_submit_started", { ...base, photo_count: 1 }],
      ["finished_build_submit_failed", { ...base, photo_count: 1, reason }],
    ]);
  });

  it("distinguishes a missing photo from a real attempt and unlocks after a network error", async () => {
    const events = finishedBuildMetrics(id, "ja", true);
    const send = vi.fn().mockRejectedValueOnce(new Error("private details")).mockResolvedValueOnce(Response.json({ received: true }));
    expect(await events.submit(0, send)).toBe("missing_photo");
    expect(send).not.toHaveBeenCalled();
    expect(await events.submit(1, send)).toBe("network");
    expect(await events.submit(1, send)).toBe("sent");
    expect(capture.mock.calls.map(([key]) => key)).toEqual([
      "finished_build_submit_blocked", "finished_build_submit_started", "finished_build_submit_failed",
      "finished_build_submit_started", "finished_build_sent",
    ]);
    expect(JSON.stringify(capture.mock.calls)).not.toContain("private");
  });
});
