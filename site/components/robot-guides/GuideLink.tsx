"use client";

import type { ReactNode } from "react";
import { track } from "@/lib/analytics";

export type GuideLinkEvent = {
  /** Guide slug, or "index" for the link to all guides. */
  guide: string;
  from: "tool" | "resource" | "muse" | "build" | "firmware" | "reverse-engineering" | "device";
  match: "hardware" | "topic" | "fallback";
};

// Link from another page to a build guide. Records which guide was opened, from
// which page type, and whether the guide was offered for its hardware or topic.
export function GuideLink({ href, event, children }: { href: string; event: GuideLinkEvent; children: ReactNode }) {
  return (
    <a href={href} onClick={() => track("guide_link_clicked", event)}>
      {children}
    </a>
  );
}
