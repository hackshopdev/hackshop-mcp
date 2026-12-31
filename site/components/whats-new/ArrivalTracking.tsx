"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { track } from "@/lib/analytics";
import { canMeasure } from "@/lib/analytics-context";
import type { Locale } from "@/lib/ui/nav";

/** Only server-authored public slugs. Never read link text or URLs. */
export function arrivalTarget(value: string | null) {
  const match = /^([a-z_]{1,24}):([a-z0-9-]{1,90})$/.exec(value ?? "");
  return match ? { arrival_kind: match[1], arrival_id: match[2] } : null;
}

/** One view per mounted feed once a card scrolls into sight, including deep links. */
export function ArrivalTracking({ locale, surface, children }: {
  locale: Locale; surface: "new" | "home"; children: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current || !canMeasure() || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.intersectionRatio >= 0.25)) return;
      observer.disconnect();
      track("new_arrivals_viewed", { locale, cta_surface: surface });
    }, { threshold: 0.25 });
    root.current.querySelectorAll("article").forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [locale, surface]);

  function click(event: MouseEvent) {
    if (event.type === "auxclick" && event.button !== 1) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest("a[data-arrival]");
    const target = arrivalTarget(link?.getAttribute("data-arrival") ?? null);
    if (target) track("new_arrival_clicked", { locale, cta_surface: surface, ...target });
  }

  return <div ref={root} onClick={click} onAuxClick={click}>{children}</div>;
}
