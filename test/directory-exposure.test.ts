import { afterEach, describe, expect, it, vi } from "vitest";
import { observeDirectoryCards } from "@/lib/ui/directory-metrics";
import { canMeasure } from "@/lib/analytics-context";

const capture = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track: capture }));

function setup(search = "") {
  vi.useFakeTimers();
  const location = new URL("https://www.hackshop.dev/ja/gadgets" + search);
  vi.stubGlobal("window", { location });
  vi.stubGlobal("navigator", { userAgent: "browser" });
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible", querySelector: vi.fn((): object | null => null) });
  vi.stubGlobal("document", doc);
  const observe = vi.fn(), unobserve = vi.fn(), disconnect = vi.fn();
  let deliver: (entries: object[]) => void;
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: typeof deliver) { deliver = callback; }
    observe = observe;
    unobserve = unobserve;
    disconnect = disconnect;
  });
  const cards = [
    { id: "m5stack-stackchan", form: "desktop", hasModel: true, build: true },
    { id: "brilliant-labs-halo", form: "glasses", hasModel: true, build: false },
  ] as const;
  const links = [...cards.map(c => c.id), "untrusted-value"].map(id => ({
    getAttribute: vi.fn((): string => id), closest: vi.fn((): object | null => null),
  }));
  const grid = { isConnected: true, contains: () => true, querySelectorAll: () => links } as unknown as HTMLUListElement;
  const reported = new Set<string>();
  function start() { return observeDirectoryCards(grid, cards, "ja", reported); }
  function show(i: number, ratio: number) {
    deliver([{ target: links[i], isIntersecting: ratio > 0, intersectionRatio: ratio }]);
  }
  function visibility(state: string) {
    doc.visibilityState = state;
    doc.dispatchEvent(new Event("visibilitychange"));
  }
  return { links, grid, doc, observe, unobserve, disconnect, start, show, visibility, location };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  capture.mockClear();
});

describe("eligible public card impressions", () => {
  it("counts each visible device once and only sends catalog values", () => {
    const p = setup();
    const stop = p.start()!;
    expect(p.observe).toHaveBeenCalledTimes(2);
    p.show(0, 0.49);
    p.show(1, 0.5);
    p.show(2, 1);
    vi.advanceTimersByTime(999);
    expect(capture).not.toHaveBeenCalled();
    p.show(1, 1);
    vi.advanceTimersByTime(1);
    expect(p.unobserve).toHaveBeenCalledWith(p.links[1]);
    stop();
    const cleanup = p.start()!;
    p.show(1, 1);
    vi.advanceTimersByTime(2000);
    expect(capture.mock.calls).toEqual([["directory_card_viewed", {
      locale: "ja", device_id: "brilliant-labs-halo", device_form: "glasses",
      card_position: 2, has_build: false, has_model: true,
    }]]);
    cleanup();
  });
  it("restarts dwell on scrolling away or a background tab and cancels on cleanup", () => {
    const p = setup();
    const stop = p.start()!;
    p.show(1, 1);
    vi.advanceTimersByTime(900);
    p.show(1, 0.1);
    p.show(1, 0.55);
    vi.advanceTimersByTime(900);
    p.visibility("hidden");
    vi.advanceTimersByTime(1800);
    p.visibility("visible");
    vi.advanceTimersByTime(999);
    expect(capture).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(capture).toHaveBeenCalledTimes(1);
    p.show(0, 1);
    stop();
    expect(p.disconnect).toHaveBeenCalledOnce();
    p.show(0, 1);
    vi.advanceTimersByTime(2000);
    expect(capture).toHaveBeenCalledTimes(1);
  });
  it.each(["private", "dialog", "changed", "opt-out", "navigation", "detached"])("drops an in-flight impression on %s", why => {
    const p = setup();
    const stop = p.start()!;
    p.show(0, 1);
    if (why === "private") p.links[0].closest.mockReturnValue({});
    if (why === "dialog") p.doc.querySelector.mockReturnValue({});
    if (why === "changed") p.links[0].getAttribute.mockReturnValue("someone-elses-text");
    if (why === "opt-out") vi.stubGlobal("navigator", { globalPrivacyControl: true });
    if (why === "navigation") p.location.pathname = "/projects/private";
    if (why === "detached") Object.assign(p.grid, { isConnected: false });
    vi.advanceTimersByTime(2000);
    expect(capture).not.toHaveBeenCalled();
    stop();
  });
  it("does no card observation for tagged QA traffic", () => {
    const p = setup("?pb_traffic_type=qa");
    expect(canMeasure()).toBe(false);
    expect(p.start()).toBeUndefined();
    expect(p.observe).not.toHaveBeenCalled();
  });
});
