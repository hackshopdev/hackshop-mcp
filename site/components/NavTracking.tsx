"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { navClick, sendNavClick } from "@/lib/ui/nav-analytics";

/**
 * One document-level listener for nav_link_clicked: header, menu and footer
 * links opt in with the attributes from navLinkAttrs, so the header and
 * footer can stay server rendered.
 */
export function NavTracking() {
  useEffect(() => {
    const click = (event: MouseEvent) => {
      const found = navClick(event.target);
      if (found) sendNavClick(track, found);
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, []);
  return null;
}
