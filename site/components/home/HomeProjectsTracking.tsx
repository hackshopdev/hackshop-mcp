"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { createHomeProjectsTracker, usesClick, type UsesLocale } from "@/lib/uses/analytics";

/**
 * Records clicks on links marked with data-uses-cta inside the home page's
 * project grid. The listener sits on the section so the cards stay server
 * rendered.
 */
export function HomeProjectsTracking({
  locale,
  className,
  labelledBy,
  children,
}: {
  locale: UsesLocale;
  className?: string;
  labelledBy: string;
  children: ReactNode;
}) {
  const root = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const tracker = createHomeProjectsTracker(track, locale);
    const click = (event: MouseEvent) => {
      const found = usesClick(event.target);
      if (found) tracker.clicked(found);
    };
    section.addEventListener("click", click);
    return () => section.removeEventListener("click", click);
  }, [locale]);
  return (
    <section ref={root} className={className} id="projects" aria-labelledby={labelledBy}>
      {children}
    </section>
  );
}
