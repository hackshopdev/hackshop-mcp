"use client";

import type { ReactNode } from "react";
import { track } from "@/lib/analytics";
import { guideCardClick, type GuideCardSurface, type GuideLocale } from "@/lib/guide-analytics";

/** A guide card on the guides index or a guide shelf. Records which guide was opened. */
export function GuideCardLink({
  href,
  guide,
  locale,
  surface,
  children,
}: {
  href: string;
  guide: string;
  locale: GuideLocale;
  surface: GuideCardSurface;
  children: ReactNode;
}) {
  return (
    <a href={href} onClick={() => track("guide_card_clicked", guideCardClick(guide, locale, surface))}>
      {children}
    </a>
  );
}
