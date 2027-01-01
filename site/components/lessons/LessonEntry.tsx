"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { track } from "@/lib/analytics";
import type { LessonSlug } from "@/lib/core/hardware-lessons";
import type { Locale } from "@/lib/ui/nav";

export type LessonSurface = "home" | "guide" | "first_check" | "muse" | "directory" | "gallery" | "model";

/** Count a visible option separately from an open. Avoid recording location,
 * private collection membership, taps from saved lists or any lesson answers. */
export function LessonEntry({ href, slug, locale, surface, children, privateView, className, setup }: {
  href: string; slug: LessonSlug; locale: Locale; surface: LessonSurface;
  children: ReactNode; privateView?: boolean; className?: string; setup?: boolean;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || privateView || setup || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(records => {
      if (!records.some(r => r.isIntersecting && r.intersectionRatio >= .5)) return;
      observer.disconnect();
      track("hardware_lesson_offered", { locale, lesson: slug, cta_surface: surface });
    }, { threshold: .5 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [locale, privateView, setup, slug, surface]);
  return <a ref={ref} href={href} className={className} data-lesson-entry={privateView || setup ? undefined : slug}
    data-lesson-setup={setup ? slug : undefined}
    onClick={privateView ? undefined : () => track(setup ? "hardware_lesson_direct_setup" : "hardware_lesson_selected", { locale, lesson: slug, cta_surface: surface })}>
    {children}
  </a>;
}
