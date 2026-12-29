"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { navClick, previewClick, sellerClick, sendNavClick } from "@/lib/ui/nav-analytics";

/**
 * One document-level listener for nav_link_clicked: header, menu and footer
 * links opt in with the attributes from navLinkAttrs, so the header and
 * footer can stay server rendered.
 */
export function NavTracking() {
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (event.type === "auxclick" && event.button !== 1) return;
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (link) {
        const preview = previewClick(link.getAttribute("href")!, link.getAttribute("data-plan-preview"));
        if (preview) track("plan_preview_clicked", preview);
        const seller = sellerClick(link.getAttribute("href")!, window.location.pathname, link.getAttribute("data-shop-device"));
        if (seller) track("seller_link_clicked", seller);
      }
      if (event.type === "auxclick") return;
      const found = navClick(event.target);
      if (found) sendNavClick(track, found);
    };
    document.addEventListener("click", click);
    document.addEventListener("auxclick", click);
    return () => {
      document.removeEventListener("click", click);
      document.removeEventListener("auxclick", click);
    };
  }, []);
  return null;
}
