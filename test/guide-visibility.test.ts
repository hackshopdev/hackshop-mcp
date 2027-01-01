import { afterEach, expect, it, vi } from "vitest";
import { observeGuide } from "@/components/use-cases/GuideTracking";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("counts a visible sample once after 750 ms and ignores hidden, brief and discarded screens", () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const show = vi.fn();
  const closed = vi.fn();
  const target = { isConnected: true } as Element;
  let ratio: (amount: number) => void;
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", doc);
  vi.stubGlobal("IntersectionObserver", class {
    constructor(fn: (entries: { intersectionRatio: number }[]) => void) {
      ratio = amount => fn([{ intersectionRatio: amount }]);
    }
    observe(el: Element) { expect(el).toBe(target); }
    disconnect = closed;
  });
  const stop = observeGuide(target, show);
  ratio!(.49);
  vi.advanceTimersByTime(1500);
  ratio!(1);
  vi.advanceTimersByTime(749);
  doc.visibilityState = "hidden";
  doc.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(2000);
  expect(show).not.toHaveBeenCalled();
  doc.visibilityState = "visible";
  doc.dispatchEvent(new Event("visibilitychange"));
  vi.advanceTimersByTime(750);
  ratio!(0);
  ratio!(1);
  vi.advanceTimersByTime(1000);
  expect(show).toHaveBeenCalledTimes(1);
  stop?.();
  const cancel = observeGuide(target, show);
  ratio!(1);
  cancel?.();
  vi.advanceTimersByTime(1000);
  expect(show).toHaveBeenCalledTimes(1);
  expect(closed).toHaveBeenCalledTimes(2);
});
