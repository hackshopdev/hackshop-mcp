import { afterEach, describe, expect, it, vi } from "vitest";
import { observeDirectoryGrid, publicModelMetrics } from "@/lib/ui/directory-metrics";

const capture = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track: capture }));

function page(pathname: string) {
  const location = { pathname, search: "?q=do-not-send", hash: "#view=do-not-send" };
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("window", { location });
  vi.stubGlobal("document", doc);
  const emit: Array<(ratio: number) => void> = [];
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: (entries: object[]) => void) {
      emit.push(ratio => callback([{ isIntersecting: ratio > 0, intersectionRatio: ratio }]));
    }
    observe() {}
    disconnect() {}
  });
  const handlers = new Map<string, (event: object) => void>();
  const node = {
    isConnected: true,
    closest: vi.fn((): object | null => null),
    addEventListener: handlers.set.bind(handlers),
    removeEventListener: handlers.delete.bind(handlers),
  };
  return {
    doc, location, node, emit,
    grid: node as unknown as HTMLUListElement,
    canvas: node as unknown as HTMLCanvasElement,
    gesture: (type: string, details: object) => handlers.get(type)?.({ pointerId: 1, isTrusted: true, ...details }),
  };
}

afterEach(() => {
  capture.mockClear();
  vi.unstubAllGlobals();
});

describe("public directory measurement", () => {
  it("counts a foreground grid once, without collecting IDs or searches", () => {
    const p = page("/ja/gadgets");
    const seen = { current: false };
    expect(observeDirectoryGrid(p.grid, 0, "ja", seen)).toBeUndefined();
    p.doc.visibilityState = "hidden";
    observeDirectoryGrid(p.grid, 380, "ja", seen);
    p.emit[0](0.009);
    expect(capture).not.toHaveBeenCalled();
    p.doc.visibilityState = "visible";
    p.doc.dispatchEvent(new Event("visibilitychange"));
    p.emit[0](0.8);
    expect(observeDirectoryGrid(p.grid, 5, "ja", seen)).toBeUndefined();
    expect(capture.mock.calls).toEqual([["directory_grid_viewed", { count: 380, locale: "ja" }]]);
  });

  it("ignores private lists, stale observations and hidden checklists", () => {
    const p = page("/gadgets");
    const seen = { current: false };
    const stop = observeDirectoryGrid(p.grid, 8, "en", seen);
    p.node.closest.mockReturnValue({});
    p.emit[0](1);
    stop?.();
    p.node.closest.mockReturnValue(null);
    p.emit[0](1);
    expect(publicModelMetrics(p.canvas, "m5stack-stopwatch", "en", true)).toBeUndefined();
    expect(publicModelMetrics(p.canvas, "private/id?email=hidden", "en")).toBeUndefined();
    for (const path of ["/inventory", "/ja/projects/secret", "/ideas", "/build/board/private"]) {
      p.location.pathname = path;
      expect(publicModelMetrics(p.canvas, "m5stack-stopwatch", "en")).toBeUndefined();
    }
    expect(capture).not.toHaveBeenCalled();
  });

  it.each([
    ["/gallery", "gallery"], ["/ja/gadgets", "directory"], ["/reverse-engineering/guide", "inline"],
    ["/ja/displays/kitchen-calendar", "inline"], ["/models", "exploded"], ["/muse/stopwatch", "exploded"],
  ])("requires a visible draw before a real first interaction on %s", (path, surface) => {
    const p = page(path);
    const m = publicModelMetrics(p.canvas, "m5stack-stopwatch", "ja")!;
    const user = { isTrusted: true } as Event;
    m.interact(user);
    expect(p.emit).toHaveLength(0);
    m.drawn();
    m.drawn();
    expect(p.emit).toHaveLength(1);
    p.emit[0](0);
    expect(capture).not.toHaveBeenCalled();
    p.emit[0](0.75);
    m.interact(new Event("click"));
    p.gesture("pointermove", { buttons: 0 });
    p.gesture("wheel", { defaultPrevented: false, deltaY: 90 });
    expect(capture).toHaveBeenCalledTimes(1);
    m.interact(user);
    m.interact(user);
    const payload = { locale: "ja", device_id: "m5stack-stopwatch", cta_surface: surface };
    expect(capture.mock.calls).toEqual([["model_rendered", payload], ["model_interacted", payload]]);
    m.dispose();
  });

  it.each(["/models/board", "/gallery", "/ja/gadgets", "/reverse-engineering/board"])("distinguishes a drag from a tap, page scroll or cancelled touch on %s", path => {
    const p = page(path);
    const m = publicModelMetrics(p.canvas, "board", "en")!;
    m.drawn();
    p.emit[0](1);
    const down = { clientX: 5, clientY: 5, buttons: 1, pointerType: "touch" };
    p.gesture("pointerdown", down);
    p.gesture("pointermove", { ...down, clientX: 8 });
    p.gesture("pointermove", { ...down, clientY: 60 });
    p.gesture("pointercancel", down);
    p.gesture("pointermove", { ...down, clientX: 22 });
    expect(capture).toHaveBeenCalledTimes(1);
    p.gesture("pointerdown", down);
    p.gesture("pointermove", { ...down, clientX: 22 });
    p.gesture("pointermove", { ...down, clientX: 45 });
    expect(capture.mock.calls.map(([name]) => name)).toEqual(["model_rendered", "model_interacted"]);
  });

  it("drops abandoned renders and tracks only a wheel gesture consumed by the viewer", () => {
    const p = page("/gallery");
    const first = publicModelMetrics(p.canvas, "previous", "en")!;
    first.drawn();
    first.dispose();
    p.emit[0](1);
    const next = publicModelMetrics(p.canvas, "board", "en")!;
    next.drawn();
    p.emit[1](1);
    p.gesture("wheel", { defaultPrevented: true, deltaY: -11 });
    expect(capture.mock.calls.map(([name, fields]) => [name, fields.device_id])).toEqual([
      ["model_rendered", "board"], ["model_interacted", "board"],
    ]);
  });
});
