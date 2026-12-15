"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { createUsesTracker, usesClick, type UsesLocale, type UsesSurface } from "@/lib/uses/analytics";

/**
 * Records one view per page load and clicks on links marked with
 * data-uses-cta. The listener sits on this wrapper so the page itself stays
 * server rendered.
 */
export function UsesTracking({
  useCase,
  locale,
  surface,
  className,
  children,
}: {
  useCase: string;
  locale: UsesLocale;
  surface: UsesSurface;
  className?: string;
  children: ReactNode;
}) {
  const root = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const page = root.current;
    if (!page) return;
    const tracker = createUsesTracker(track, useCase, locale, surface);
    tracker.viewed();
    const click = (event: MouseEvent) => {
      const found = usesClick(event.target);
      if (found) tracker.clicked(found);
    };
    page.addEventListener("click", click);
    return () => page.removeEventListener("click", click);
  }, [useCase, locale, surface]);
  return (
    <div ref={root} className={className} lang={locale}>
      {children}
    </div>
  );
}
