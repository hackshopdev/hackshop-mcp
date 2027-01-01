import { readFileSync } from "node:fs";
import { createElement } from "../site/node_modules/react";
import { renderToStaticMarkup } from "../site/node_modules/react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));

import { GuideShelf, Project } from "../site/components/robot-guides/Guides";
import {
  GUIDE_FILE_KINDS,
  classifyGuideFile,
  createGuideTracker,
  createOnceGuard,
  downloadHrefFromEventTarget,
  guideCardClick,
  guideStepNumber,
  guideViewerView,
  isGuideDownloadLink,
  isViewerInteractionKey,
  watchViewerFrame,
  type ViewerWindowLike,
} from "../site/lib/guide-analytics";
import { featured, guidePath, guides } from "../site/lib/robot-guides";
import { shortFor } from "../site/lib/shorts";

describe("guide file kinds", () => {
  it("classifies every published download into the fixed set", () => {
    expect(GUIDE_FILE_KINDS).toEqual(["kit", "print_pack", "stl", "3mf", "step", "pdf", "csv", "other"]);
    expect(classifyGuideFile("/robot-guides/camera-rover/kit.zip")).toBe("kit");
    expect(classifyGuideFile("/robot-guides/camera-rover/print.zip")).toBe("print_pack");
    expect(classifyGuideFile("/robot-guides/camera-rover/cradle.stl")).toBe("stl");
    expect(classifyGuideFile("/robot-guides/camera-rover/cradle.3mf")).toBe("3mf");
    expect(classifyGuideFile("/robot-guides/camera-rover/cradle.step")).toBe("step");
    expect(classifyGuideFile("part.STP")).toBe("step");
    expect(classifyGuideFile("/robot-guides/camera-rover/guide.pdf")).toBe("pdf");
    expect(classifyGuideFile("template.pdf")).toBe("pdf");
    expect(classifyGuideFile("/robot-guides/3d-scanner/V1.csv")).toBe("csv");
    expect(classifyGuideFile("/robot-guides/plant-caretaker/Caretaker.ino")).toBe("other");
    expect(classifyGuideFile("/robot-guides/x/other.zip")).toBe("other");
  });

  it("ignores query strings, fragments, hosts and letter case", () => {
    expect(classifyGuideFile("https://raw.githubusercontent.com/OpenScan-org/x/files/Mini/V1/01-Ring.stl")).toBe("stl");
    expect(classifyGuideFile("/robot-guides/a/KIT.ZIP?v=2#top")).toBe("kit");
    expect(classifyGuideFile("/robot-guides/a/guide.pdf#page=3")).toBe("pdf");
    expect(classifyGuideFile("")).toBe("other");
    expect(classifyGuideFile("/robot-guides/a/viewer.html#stl")).toBe("other");
    expect(classifyGuideFile("/files/stl")).toBe("other");
    expect(classifyGuideFile("/files/a.constructor")).toBe("other");
    expect(isGuideDownloadLink("/files/zip", false)).toBe(false);
  });

  it("treats download links and print or archive files as downloads, and viewable pages as not", () => {
    expect(isGuideDownloadLink("/robot-guides/a/checklist.csv", true)).toBe(true);
    expect(isGuideDownloadLink("/robot-guides/a/Caretaker.ino", true)).toBe(true);
    expect(isGuideDownloadLink("https://raw.githubusercontent.com/o/r/01-Ring.stl", false)).toBe(true);
    expect(isGuideDownloadLink("/robot-guides/a/kit.zip", false)).toBe(true);
    expect(isGuideDownloadLink("/robot-guides/a/print.json", false)).toBe(false);
    expect(isGuideDownloadLink("/robot-guides/a/grid.svg", false)).toBe(false);
    expect(isGuideDownloadLink("/robot-guides/a/guide.pdf", false)).toBe(false);
    expect(isGuideDownloadLink("/robot-guides/a/viewer.html#step-2", false)).toBe(false);
    expect(isGuideDownloadLink(null, true)).toBe(false);
    expect(isGuideDownloadLink("", true)).toBe(false);
  });

  it("finds the download link from a click target without relying on instanceof", () => {
    const anchor = (href: string, download: boolean) => ({
      getAttribute: (name: string) => (name === "href" ? href : null),
      hasAttribute: (name: string) => name === "download" && download,
    });
    const inside = (a: ReturnType<typeof anchor> | null) => ({ closest: (selector: string) => (selector === "a[href]" ? a : null) });
    expect(downloadHrefFromEventTarget(inside(anchor("/robot-guides/a/kit.zip", true)))).toBe("/robot-guides/a/kit.zip");
    expect(downloadHrefFromEventTarget(inside(anchor("/robot-guides/a/viewer.html", false)))).toBeNull();
    expect(downloadHrefFromEventTarget(inside(null))).toBeNull();
    expect(downloadHrefFromEventTarget(null)).toBeNull();
    expect(downloadHrefFromEventTarget({})).toBeNull();
  });
});

describe("guide step and viewer helpers", () => {
  it("reads step numbers 1 to 99 and rejects anything else", () => {
    expect(guideStepNumber("1")).toBe(1);
    expect(guideStepNumber("10")).toBe(10);
    expect(guideStepNumber("step-7")).toBe(7);
    expect(guideStepNumber(3)).toBe(3);
    for (const bad of ["0", "-1", "1.5", "100", "abc", "step-", "", null, undefined, Number.NaN, 2.5])
      expect(guideStepNumber(bad), String(bad)).toBeNull();
  });

  it("maps the viewer link to a fixed view name", () => {
    expect(guideViewerView("/robot-guides/a/viewer.html")).toBe("model");
    expect(guideViewerView("/robot-guides/a/viewer.html#")).toBe("model");
    expect(guideViewerView("/robot-guides/a/viewer.html#simulate")).toBe("simulate");
    expect(guideViewerView("/robot-guides/a/viewer.html#step-4")).toBe("step");
    expect(guideViewerView("/robot-guides/a/viewer.html#layout")).toBe("layout");
    expect(guideViewerView("/robot-guides/a/viewer.html#fit")).toBe("fit");
    expect(guideViewerView("/robot-guides/a/viewer.html#someone@example.com")).toBe("other");
  });

  it("does not count keys that leave or only move focus as viewer interaction", () => {
    for (const key of ["Escape", "Tab", "Shift", "Control", "Alt", "Meta"]) expect(isViewerInteractionKey(key)).toBe(false);
    for (const key of ["Enter", " ", "ArrowLeft", "+", "a"]) expect(isViewerInteractionKey(key)).toBe(true);
  });

  it("lets each key through once per guard", () => {
    const first = createOnceGuard();
    expect(first("a")).toBe(true);
    expect(first("a")).toBe(false);
    expect(first("b")).toBe(true);
    expect(createOnceGuard()("a")).toBe(true);
  });
});

describe("guide tracker", () => {
  const collect = () => {
    const sent: [string, Record<string, unknown>][] = [];
    const tracker = createGuideTracker((event, properties) => sent.push([event, properties]), "camera-rover", "ja");
    return { sent, tracker };
  };

  it("sends video play and completion once each per page view", () => {
    const { sent, tracker } = collect();
    tracker.videoPlayed();
    tracker.videoPlayed();
    tracker.videoCompleted();
    tracker.videoPlayed();
    tracker.videoCompleted();
    expect(sent).toEqual([
      ["guide_video_played", { guide: "camera-rover", locale: "ja" }],
      ["guide_video_completed", { guide: "camera-rover", locale: "ja" }],
    ]);
  });

  it("sends 3D opened and interacted once each, with the first view opened", () => {
    const { sent, tracker } = collect();
    tracker.viewerOpened("/robot-guides/camera-rover/viewer.html#simulate");
    tracker.viewerOpened("/robot-guides/camera-rover/viewer.html#step-2");
    tracker.viewerInteracted();
    tracker.viewerInteracted();
    expect(sent).toEqual([
      ["guide_3d_opened", { guide: "camera-rover", locale: "ja", view: "simulate" }],
      ["guide_3d_interacted", { guide: "camera-rover", locale: "ja" }],
    ]);
  });

  it("sends each step at most once and ignores invalid steps", () => {
    const { sent, tracker } = collect();
    for (const step of [1, 1, 3, 0, 1.5, 3, 10, Number.NaN]) tracker.stepReached(step);
    expect(sent).toEqual([
      ["guide_step_reached", { guide: "camera-rover", locale: "ja", step: 1 }],
      ["guide_step_reached", { guide: "camera-rover", locale: "ja", step: 3 }],
      ["guide_step_reached", { guide: "camera-rover", locale: "ja", step: 10 }],
    ]);
  });

  it("sends one download event per click with a fixed kind and surface, never the file name", () => {
    const { sent, tracker } = collect();
    tracker.fileDownloaded("/robot-guides/camera-rover/kit.zip", "guide_page");
    tracker.fileDownloaded("/robot-guides/camera-rover/kit.zip", "guide_page");
    tracker.fileDownloaded("guide.pdf", "guide_viewer");
    // A maker's own CAD file on another site is counted apart from Hackshop's files.
    tracker.fileDownloaded("https://example.com/files/Maker_Model.STEP?raw=1", "guide_page");
    tracker.fileDownloaded("//example.com/part.stl", "guide_page");
    const own = { guide: "camera-rover", locale: "ja", file_origin: "own" };
    const external = { guide: "camera-rover", locale: "ja", file_origin: "external", cta_surface: "guide_page" };
    expect(sent).toEqual([
      ["guide_file_downloaded", { ...own, file_kind: "kit", cta_surface: "guide_page" }],
      ["guide_file_downloaded", { ...own, file_kind: "kit", cta_surface: "guide_page" }],
      ["guide_file_downloaded", { ...own, file_kind: "pdf", cta_surface: "guide_viewer" }],
      ["guide_file_downloaded", { ...external, file_kind: "step" }],
      ["guide_file_downloaded", { ...external, file_kind: "stl" }],
    ]);
  });

  it("starts a fresh page view with each new tracker", () => {
    const sent: string[] = [];
    for (let i = 0; i < 2; i++) createGuideTracker((event) => sent.push(event), "3d-scanner", "en").videoPlayed();
    expect(sent).toEqual(["guide_video_played", "guide_video_played"]);
  });

  it("builds the card click payload", () => {
    expect(guideCardClick("3d-scanner", "en", "guides_index")).toEqual({
      guide: "3d-scanner",
      locale: "en",
      cta_surface: "guides_index",
    });
  });
});

class FakeDocument extends EventTarget {
  frames: { tagName: string; contentWindow: FakeWindow | null }[] = [];
  querySelectorAll(selector: string) {
    return selector === "iframe" ? this.frames : [];
  }
}
class FakeWindow extends EventTarget {
  document = new FakeDocument();
}
class CrossOriginWindow extends EventTarget {
  get document(): FakeDocument {
    throw new Error("SecurityError");
  }
}
const asWindow = (win: EventTarget) => win as unknown as ViewerWindowLike;
function fire(target: EventTarget, type: string, extra: Record<string, unknown> = {}) {
  const event = new Event(type);
  for (const [key, value] of Object.entries(extra)) Object.defineProperty(event, key, { value });
  target.dispatchEvent(event);
}
const downloadTarget = (href: string) => ({
  closest: () => ({ getAttribute: () => href, hasAttribute: () => true }),
});

describe("3D viewer frame watcher", () => {
  it("reports the first pointer, wheel or key interaction once and then stops listening", () => {
    const win = new FakeWindow();
    const onInteract = vi.fn();
    const remove = vi.spyOn(win, "removeEventListener");
    watchViewerFrame({ onInteract, onDownload: vi.fn() }).attach(asWindow(win));
    fire(win, "pointermove");
    fire(win, "keydown", { key: "Escape" });
    fire(win, "keydown", { key: "Tab" });
    expect(onInteract).not.toHaveBeenCalled();
    fire(win, "wheel");
    fire(win, "wheel");
    fire(win, "pointerdown");
    fire(win, "keydown", { key: "Enter" });
    expect(onInteract).toHaveBeenCalledTimes(1);
    expect(remove.mock.calls.map(([type]) => type).sort()).toEqual(["keydown", "pointerdown", "wheel"]);
  });

  it("does not double count when the same window is attached twice", () => {
    const win = new FakeWindow();
    const onDownload = vi.fn();
    const watcher = watchViewerFrame({ onInteract: vi.fn(), onDownload });
    watcher.attach(asWindow(win));
    watcher.attach(asWindow(win));
    fire(win, "click", { target: downloadTarget("guide.pdf") });
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it("follows the simulation frame nested inside the viewer, whether it loads before or after", () => {
    const outer = new FakeWindow();
    const early = new FakeWindow();
    outer.document.frames.push({ tagName: "IFRAME", contentWindow: early });
    const onInteract = vi.fn();
    const watcher = watchViewerFrame({ onInteract, onDownload: vi.fn() });
    watcher.attach(asWindow(outer));

    const late = new FakeWindow();
    fire(outer.document, "load", { target: { tagName: "IMG" } });
    fire(outer.document, "load", { target: { tagName: "IFRAME", contentWindow: late } });
    fire(late, "pointerdown");
    fire(early, "pointerdown");
    fire(outer, "pointerdown");
    expect(onInteract).toHaveBeenCalledTimes(1);
  });

  it("reports download clicks inside the viewer and keeps doing so after the first interaction", () => {
    const win = new FakeWindow();
    const onDownload = vi.fn();
    watchViewerFrame({ onInteract: vi.fn(), onDownload }).attach(asWindow(win));
    fire(win, "pointerdown");
    fire(win, "click", { target: downloadTarget("guide.pdf") });
    fire(win, "click", { target: { closest: () => null } });
    expect(onDownload.mock.calls).toEqual([["guide.pdf"]]);
  });

  it("ignores frames it cannot read and stops everything on dispose", () => {
    const onInteract = vi.fn();
    const onDownload = vi.fn();
    const watcher = watchViewerFrame({ onInteract, onDownload });
    expect(() => watcher.attach(asWindow(new CrossOriginWindow()))).not.toThrow();
    expect(() => watcher.attach(null)).not.toThrow();
    const win = new FakeWindow();
    watcher.attach(asWindow(win));
    watcher.dispose();
    fire(win, "pointerdown");
    fire(win, "click", { target: downloadTarget("kit.zip") });
    fire(win.document, "load", { target: { tagName: "IFRAME", contentWindow: win } });
    fire(win, "pointerdown");
    expect(onInteract).not.toHaveBeenCalled();
    expect(onDownload).not.toHaveBeenCalled();
  });
});

describe("guide pages, server rendered", () => {
  beforeEach(() => track.mockClear());

  it("opens the Japanese viewer and simulation for all six guides", () => {
    for (const g of guides) {
      const html = renderToStaticMarkup(createElement(Project, { g, locale: "ja" }));
      const direct = html.indexOf('href="/ja/studio#');
      const localized = g.root + "/viewer.ja.html";
      const original = html.indexOf('href="' + localized + '"');
      for (let step = 1; step <= 10; step++) expect(html).toContain('href="' + localized + '#step-' + step + '"');
      expect(html).toContain('href="' + localized + '#simulate"');
      expect(html).not.toContain('href="' + g.proof.interactive_3d.href);
      expect(original).toBeGreaterThan(0);
      expect(html).toContain("シミュレーションを試す");
      expect(html).not.toContain("シミュレーション（英語）");
      expect(html).not.toContain("自分で試す（英語）");
      if (["3d-scanner", "plant-caretaker"].includes(g.slug)) {
        expect(direct).toBe(-1);
      } else {
        expect(direct).toBeGreaterThan(0);
        expect(direct, g.slug).toBeLessThan(original);
        expect(html).toContain("日本語で組み立てる");
      }
      const en = renderToStaticMarkup(createElement(Project, { g, locale: "en" }));
      expect(en).toContain("Build in 3D");
    }
  });

  for (const locale of ["en", "ja"] as const)
    it("marks all ten steps, the demo video and classified downloads without sending events (" + locale + ")", () => {
      for (const g of guides) {
        const html = renderToStaticMarkup(createElement(Project, { g, locale }));
        const steps = [...html.matchAll(/data-guide-step="(\d+)"/g)].map((m) => Number(m[1]));
        expect(steps, g.slug).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        // One demo video, plus the vertical film on the guides that have one.
        const videos = html.match(/<video [^>]*>/g) ?? [];
        expect(videos.filter((v) => v.includes('id="demo"')), g.slug).toHaveLength(1);
        expect(videos, g.slug).toHaveLength(shortFor(`/guides/${g.slug}`) ? 2 : 1);

        const anchors = [...html.matchAll(/<a ([^>]*)>/g)].map((m) => m[1]!);
        const downloads = anchors.filter((a) => / download(=|$| )/.test(" " + a));
        expect(downloads.length, g.slug).toBeGreaterThanOrEqual(6);
        const kinds = new Set<string>();
        for (const a of anchors) {
          const href = /href="([^"]*)"/.exec(a)?.[1] ?? null;
          const marked = downloads.includes(a);
          if (marked) expect(isGuideDownloadLink(href, true), href ?? "").toBe(true);
          if (isGuideDownloadLink(href, marked)) kinds.add(classifyGuideFile(href!));
          if (href && /\/viewer(?:\.ja)?\.html/.test(href)) expect(isGuideDownloadLink(href, marked)).toBe(false);
        }
        for (const kind of ["kit", "print_pack", "stl", "3mf", "step", "pdf", "csv"]) expect(kinds, g.slug).toContain(kind);
      }
      expect(track).not.toHaveBeenCalled();
    });

  it("renders index and shelf cards as plain links to each guide without sending events", () => {
    for (const locale of ["en", "ja"] as const)
      for (const index of [true, false]) {
        const html = renderToStaticMarkup(createElement(GuideShelf, { locale, index }));
        for (const g of featured) expect(html).toContain('<a href="' + guidePath(g, locale) + '"');
      }
    expect(track).not.toHaveBeenCalled();
  });
});

// No DOM in this suite, so the event wiring is pinned by reading the source.
describe("guide page wiring", () => {
  const read = (file: string) => readFileSync("site/components/robot-guides/" + file, "utf8");

  it("sends through the shared track() helper only", () => {
    for (const file of ["useGuideTracking.ts", "GuideCardLink.tsx"]) {
      const src = read(file);
      expect(src).toContain('import { track } from "@/lib/analytics"');
      expect(src).not.toMatch(/posthog|gtag|sendBeacon|fetch\(/);
    }
    expect(read("useGuideTracking.ts")).toContain("createGuideTracker(track, guide, locale)");
    expect(read("GuideCardLink.tsx")).toContain('track("guide_card_clicked", guideCardClick(guide, locale, surface))');
  });

  it("listens for discrete events only, never timeupdate, scroll or pointermove", () => {
    const hook = read("useGuideTracking.ts");
    expect(hook).toContain('page.addEventListener("play", media, true)');
    expect(hook).toContain('page.addEventListener("ended", media, true)');
    expect(hook).toContain('page.addEventListener("click", click)');
    expect(hook).toContain("new IntersectionObserver(");
    const lib = readFileSync("site/lib/guide-analytics.ts", "utf8");
    for (const src of [hook, lib, read("Workshop.tsx")])
      expect(src).not.toMatch(/["'](timeupdate|scroll|pointermove|mousemove|touchmove)["']/);
  });

  it("reports the viewer from the click that opens it and watches the iframe it embeds", () => {
    const workshop = read("Workshop.tsx");
    expect(workshop).toMatch(/tracker\.current\?\.viewerOpened\(target\);\s+setUrl\(target\);/);
    expect(workshop).toContain("onInteract: () => tracker.current?.viewerInteracted()");
    expect(workshop).toContain('tracker.current?.fileDownloaded(href, "guide_viewer")');
    expect(workshop).toContain("onLoad={(e) => frames.current?.attach(e.currentTarget.contentWindow)}");
  });
});
