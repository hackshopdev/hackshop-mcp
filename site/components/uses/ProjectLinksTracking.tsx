"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { createProjectLinksTracker, usesClick, type ProjectLinkSurface, type UsesLocale } from "@/lib/uses/analytics";

/**
 * Records clicks on project links marked with data-uses-cta inside the
 * "Make this" block (components/uses/MakeThis.tsx). The listener sits on the
 * section so the links stay server rendered.
 */
export function ProjectLinksTracking({
  locale,
  surface,
  className,
  labelledBy,
  children,
}: {
  locale: UsesLocale;
  surface: ProjectLinkSurface;
  className?: string;
  labelledBy: string;
  children: ReactNode;
}) {
  const root = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const section = root.current;
    if (!section) return;
    const tracker = createProjectLinksTracker(track, locale, surface);
    const click = (event: MouseEvent) => {
      const found = usesClick(event.target);
      if (found) tracker.clicked(found);
    };
    section.addEventListener("click", click);
    return () => section.removeEventListener("click", click);
  }, [locale, surface]);
  return (
    <section ref={root} className={className} aria-labelledby={labelledBy} lang={locale} data-make-this>
      {children}
    </section>
  );
}
