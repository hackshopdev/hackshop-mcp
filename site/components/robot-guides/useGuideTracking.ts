"use client";

import { useEffect, useRef, type RefObject } from "react";
import { track } from "@/lib/analytics";
import {
  createGuideTracker,
  downloadHrefFromEventTarget,
  guideStepNumber,
  type GuideLocale,
  type GuideTracker,
} from "@/lib/guide-analytics";

/**
 * Records engagement inside one guide page: demo video play and completion,
 * download clicks and assembly steps read. Listeners sit on the page wrapper,
 * so the page markup stays server rendered. Returns the tracker of the current
 * page view (null until mounted) for the 3D viewer events.
 */
export function useGuideTracking(root: RefObject<HTMLElement | null>, guide: string, locale: GuideLocale) {
  const current = useRef<GuideTracker | null>(null);
  useEffect(() => {
    const page = root.current;
    if (!page) return;
    const tracker = createGuideTracker(track, guide, locale);
    current.current = tracker;

    // Media events do not bubble. A capturing listener on the wrapper sees them.
    // Only the demo counts: the page's short film is a second video.
    const media = (event: Event) => {
      if (!(event.target instanceof HTMLVideoElement) || event.target.id !== "demo") return;
      if (event.type === "play") tracker.videoPlayed();
      else tracker.videoCompleted();
    };
    const click = (event: MouseEvent) => {
      const href = downloadHrefFromEventTarget(event.target);
      if (href) tracker.fileDownloaded(href, "guide_page");
    };
    page.addEventListener("play", media, true);
    page.addEventListener("ended", media, true);
    page.addEventListener("click", click);

    // A step is reached when its body is on screen. The body of a closed
    // <details> is not rendered, so this covers both scrolling to the step that
    // starts open and opening a later one. The observer reports only when a
    // step enters or leaves the viewport, not on every scroll.
    let steps: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === "function") {
      const observer = (steps = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const step = guideStepNumber((entry.target as HTMLElement).dataset.guideStep);
            if (step !== null) tracker.stepReached(step);
            observer.unobserve(entry.target);
          }
        },
        // Ignore a step that only peeks in at the bottom edge.
        { rootMargin: "0px 0px -20% 0px" },
      ));
      for (const body of page.querySelectorAll("[data-guide-step]")) observer.observe(body);
    }

    return () => {
      page.removeEventListener("play", media, true);
      page.removeEventListener("ended", media, true);
      page.removeEventListener("click", click);
      steps?.disconnect();
      current.current = null;
    };
  }, [root, guide, locale]);
  return current;
}
