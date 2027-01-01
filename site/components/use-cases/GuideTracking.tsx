"use client";

import { useEffect, useRef, type ReactNode, type MouseEvent } from "react";
import { track } from "@/lib/analytics";
import type { Locale } from "@/lib/ui/nav";
import type { UseCaseSlug } from "@/lib/use-cases/slugs";

type Surface = "home" | "resources" | "projects" | "library" | "article" | "teardown" | "firmware";

/** Give deep links and article introductions the same threshold. */
export function observeGuide(target: Element | null | undefined, report: () => void) {
  if (!target || typeof IntersectionObserver === "undefined") return;
  let timer = 0;
  let inView = false;
  let seen = false;
  function update() {
    window.clearTimeout(timer);
    if (!inView || seen || document.visibilityState !== "visible") return;
    timer = window.setTimeout(() => {
      if (!inView || !target?.isConnected || document.visibilityState !== "visible") return;
      seen = true;
      report();
    }, 750);
  }
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= 0.5;
    update();
  }, { threshold: [0.5] });
  observer.observe(target);
  document.addEventListener("visibilitychange", update);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", update);
    observer.disconnect();
  };
}

/** Track the published choice, never the reader's schedule, query or a URL. */
export function GuideTracking({ children, locale, source, guide }: {
  children: ReactNode; locale: Locale; source: Surface; guide?: UseCaseSlug;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = ref.current?.querySelector("[data-guide-intro]");
    return observeGuide(target, () => track("use_case_guide_viewed", { locale, source, guide: guide ?? "index" }));
  }, [locale, source, guide]);

  function follow(e: MouseEvent) {
    if (!(e.target instanceof Element) || (e.type === "auxclick" && e.button !== 1)) return;
    const link = e.target.closest<HTMLAnchorElement>("a[data-guide-action]");
    if (!link || !ref.current?.contains(link)) return;
    const { guideAction, guideChoice, guideSlug } = link.dataset;
    track("use_case_guide_clicked", {
      locale, source, guide: guideSlug ?? guide ?? "index", action: guideAction, choice: guideChoice,
    });
  }
  return <div ref={ref} onClick={follow} onAuxClick={follow}>{children}</div>;
}
