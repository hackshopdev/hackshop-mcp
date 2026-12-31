import { afterEach, describe, expect, it, vi } from "vitest";
import { keepKitAnchorVisible } from "../site/lib/kits/anchor";

afterEach(() => vi.unstubAllGlobals());

function mounted(hash = "#kit-diagram", initialTop = 84) {
  let top = initialTop;
  const heading = { getBoundingClientRect: () => ({ top }), scrollIntoView: vi.fn(() => { top = 84; }) };
  const win = Object.assign(new EventTarget(), { innerWidth: 390, location: { hash } });
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", {
    documentElement: {}, activeElement: null,
    getElementById: (id: string) => id === "kit-diagram" ? heading : null,
  });
  vi.stubGlobal("getComputedStyle", (node: unknown) => node === heading
    ? { scrollMarginTop: "8px" } : { scrollPaddingTop: "76px" });
  const cleanup = keepKitAnchorVisible();
  return {
    cleanup, scroll: heading.scrollIntoView, win,
    move(y: number) { top = y; win.dispatchEvent(new Event("scroll")); },
    rotate(newWidth = 844) {
      win.innerWidth = newWidth;
      top = -294;
      // Browsers may report scroll restoration before dispatching resize.
      win.dispatchEvent(new Event("scroll"));
      win.dispatchEvent(new Event("resize"));
    },
  };
}

describe("kit deep links on rotation", () => {
  it("holds a pinned heading through a width change and cleans up", () => {
    const kit = mounted("#kit-diagram", 83.5);
    expect(kit.scroll).not.toHaveBeenCalled();
    kit.rotate();
    expect(kit.scroll).toHaveBeenCalledWith({ block: "start", behavior: "instant" });
    kit.cleanup();
    kit.rotate(390);
    expect(kit.scroll).toHaveBeenCalledTimes(1);
  });

  it("never pulls readers back from a different position, unrelated fragment or height-only change", () => {
    const kit = mounted();
    kit.move(-180);
    kit.rotate();
    kit.move(84);
    kit.rotate(844);
    kit.win.location.hash = "#other";
    kit.rotate(390);
    expect(kit.scroll).not.toHaveBeenCalled();
    expect(mounted("#missing").scroll).not.toHaveBeenCalled();
  });

  it("can start tracking after an in-page jump once its heading settles", () => {
    const kit = mounted("", 640);
    kit.win.location.hash = "#kit-diagram";
    kit.win.dispatchEvent(new Event("hashchange"));
    kit.move(84);
    kit.rotate();
    expect(kit.scroll).toHaveBeenCalledOnce();
  });
});
