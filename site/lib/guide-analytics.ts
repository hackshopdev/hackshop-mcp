// Engagement events for the interactive build guides (/guides/<slug>).
// Pure logic only: the caller passes `track` from lib/analytics as `send`.
// Every event carries the guide slug and locale plus values from fixed sets.
// Never file names, link text or URLs.

export type GuideLocale = "en" | "ja";

export const GUIDE_FILE_KINDS = ["kit", "print_pack", "stl", "3mf", "step", "pdf", "csv", "other"] as const;
export type GuideFileKind = (typeof GUIDE_FILE_KINDS)[number];

export const GUIDE_VIEWER_VIEWS = ["model", "step", "simulate", "layout", "fit", "other"] as const;
export type GuideViewerView = (typeof GUIDE_VIEWER_VIEWS)[number];

export type GuideDownloadSurface = "guide_page" | "guide_viewer";
export type GuideCardSurface = "guides_index" | "guide_shelf";

type GuideEventProperties = Record<string, string | number>;
export type GuideSend = (event: string, properties: GuideEventProperties) => void;

/** File name of a link, lower case, without query string or fragment. */
function fileName(href: string): string {
  return (href.split(/[?#]/)[0] ?? "").split("/").pop()!.toLowerCase();
}
/** Extension of a file name without the dot, or "" when it has none. */
function extension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1);
}

const extensionKinds = new Map<string, GuideFileKind>([
  ["stl", "stl"],
  ["3mf", "3mf"],
  ["step", "step"],
  ["stp", "step"],
  ["pdf", "pdf"],
  ["csv", "csv"],
]);

export function classifyGuideFile(href: string): GuideFileKind {
  const name = fileName(href);
  if (name === "kit.zip") return "kit";
  if (name === "print.zip") return "print_pack";
  return extensionKinds.get(extension(name)) ?? "other";
}

/** "external" for a file on another site, such as a maker's own CAD model. */
export const guideFileOrigin = (href: string): "own" | "external" =>
  /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(href) ? "external" : "own";

// Print and archive files that a browser saves instead of showing.
const savedExtensions = new Set(["stl", "3mf", "step", "stp", "zip"]);

/** True for links with a `download` attribute and for print or archive files. */
export function isGuideDownloadLink(href: string | null | undefined, hasDownloadAttribute: boolean): boolean {
  if (!href) return false;
  return hasDownloadAttribute || savedExtensions.has(extension(fileName(href)));
}

type AnchorLike = { getAttribute(name: string): string | null; hasAttribute(name: string): boolean };

/**
 * The href of the download link that contains a click target, or null. Duck
 * typed because targets inside the viewer iframe belong to another window, so
 * `instanceof Element` is false for them.
 */
export function downloadHrefFromEventTarget(target: unknown): string | null {
  const element = target as { closest?: (selector: string) => AnchorLike | null } | null;
  if (!element || typeof element.closest !== "function") return null;
  const anchor = element.closest("a[href]");
  const href = anchor?.getAttribute("href");
  return anchor && href && isGuideDownloadLink(href, anchor.hasAttribute("download")) ? href : null;
}

/** Step number from "7" or "step-7". Whole numbers 1 to 99 only. */
export function guideStepNumber(value: string | number | null | undefined): number | null {
  const text = typeof value === "number" ? String(value) : (value ?? "");
  const match = /^(?:step-)?([1-9]\d?)$/.exec(text);
  return match ? Number(match[1]) : null;
}

/** Which part of the 3D viewer a link opens, from its fragment. */
export function guideViewerView(url: string): GuideViewerView {
  const hash = url.split("#")[1] ?? "";
  if (!hash) return "model";
  if (guideStepNumber(hash) !== null && hash.startsWith("step-")) return "step";
  return hash === "simulate" || hash === "layout" || hash === "fit" ? hash : "other";
}

// Escape closes the dialog and Tab only moves focus. Neither uses the viewer.
const passiveKeys = new Set(["Escape", "Tab", "Shift", "Control", "Alt", "Meta"]);
export const isViewerInteractionKey = (key: string) => !passiveKeys.has(key);

/** Returns true the first time it sees a key and false after that. */
export function createOnceGuard(): (key: string) => boolean {
  const seen = new Set<string>();
  return (key) => {
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
}

export const guideCardClick = (guide: string, locale: GuideLocale, surface: GuideCardSurface) => ({
  guide,
  locale,
  cta_surface: surface,
});

/**
 * One tracker per page view of a guide. It holds the once-per-page-view guards,
 * so creating a new tracker starts a new page view.
 */
export function createGuideTracker(send: GuideSend, guide: string, locale: GuideLocale) {
  const first = createOnceGuard();
  const base = { guide, locale };
  return {
    videoPlayed() {
      if (first("video_played")) send("guide_video_played", { ...base });
    },
    videoCompleted() {
      if (first("video_completed")) send("guide_video_completed", { ...base });
    },
    viewerOpened(url: string) {
      if (first("3d_opened")) send("guide_3d_opened", { ...base, view: guideViewerView(url) });
    },
    viewerInteracted() {
      if (first("3d_interacted")) send("guide_3d_interacted", { ...base });
    },
    stepReached(step: number) {
      const number = guideStepNumber(step);
      if (number !== null && first("step:" + number)) send("guide_step_reached", { ...base, step: number });
    },
    fileDownloaded(href: string, surface: GuideDownloadSurface) {
      send("guide_file_downloaded", {
        ...base,
        file_kind: classifyGuideFile(href),
        file_origin: guideFileOrigin(href),
        cta_surface: surface,
      });
    },
  };
}
export type GuideTracker = ReturnType<typeof createGuideTracker>;

type Listener = (event: Event) => void;
type ListenerTarget = {
  addEventListener(type: string, listener: Listener, options?: boolean | { capture?: boolean; passive?: boolean }): void;
  removeEventListener(type: string, listener: Listener, options?: boolean): void;
};
/** The parts of a same-origin iframe `contentWindow` that the watcher uses. */
export type ViewerWindowLike = ListenerTarget & {
  document: ListenerTarget & { querySelectorAll(selector: string): Iterable<unknown> };
};

const interactionEvents = ["pointerdown", "wheel", "keydown"];

/**
 * Watches the same-origin 3D viewer iframe from the guide page. Call `attach`
 * with the iframe's `contentWindow` after each load. It also follows iframes
 * inside the viewer, because two viewers run the simulation in a nested frame.
 *
 * `onInteract` is called for the first pointer press, wheel or key press, then
 * those listeners are removed. `onDownload` is called for each click on a
 * download link. Attaching the same window twice is safe: the DOM ignores a
 * listener that is already registered.
 */
export function watchViewerFrame(handlers: { onInteract: () => void; onDownload: (href: string) => void }) {
  const windows = new Set<ViewerWindowLike>();
  let interacted = false;
  let disposed = false;

  const each = (run: (win: ViewerWindowLike) => void) => {
    for (const win of windows) {
      try {
        run(win);
      } catch {
        // The frame navigated away or was removed.
      }
    }
  };
  const stopInteraction = () =>
    each((win) => {
      for (const type of interactionEvents) win.removeEventListener(type, interaction, true);
    });
  const interaction: Listener = (event) => {
    if (interacted || disposed) return;
    if (event.type === "keydown" && !isViewerInteractionKey((event as KeyboardEvent).key)) return;
    interacted = true;
    stopInteraction();
    handlers.onInteract();
  };
  const click: Listener = (event) => {
    const href = disposed ? null : downloadHrefFromEventTarget(event.target);
    if (href) handlers.onDownload(href);
  };
  // `load` does not bubble, but a capturing listener on the document sees it.
  const frameLoaded: Listener = (event) => {
    const frame = event.target as { tagName?: string; contentWindow?: ViewerWindowLike | null } | null;
    if (frame?.tagName === "IFRAME") attach(frame.contentWindow);
  };

  function attach(win: ViewerWindowLike | null | undefined) {
    if (!win || disposed) return;
    try {
      const doc = win.document; // Throws for a cross-origin frame.
      if (!interacted)
        for (const type of interactionEvents) win.addEventListener(type, interaction, { capture: true, passive: true });
      win.addEventListener("click", click, true);
      doc.addEventListener("load", frameLoaded, true);
      windows.add(win);
      for (const frame of doc.querySelectorAll("iframe"))
        attach((frame as { contentWindow?: ViewerWindowLike | null }).contentWindow);
    } catch {
      // Cross-origin or detached frame: nothing to watch.
    }
  }

  return {
    attach,
    dispose() {
      disposed = true;
      stopInteraction();
      each((win) => {
        win.removeEventListener("click", click, true);
        win.document.removeEventListener("load", frameLoaded, true);
      });
      windows.clear();
    },
  };
}
