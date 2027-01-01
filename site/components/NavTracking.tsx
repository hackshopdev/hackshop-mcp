"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { canMeasure } from "@/lib/analytics-context";
import { track } from "@/lib/analytics";
import { firstExampleAction, guideChoice, navClick, previewClick, sellerOffer, sendNavClick, visibleActions } from "@/lib/ui/nav-analytics";

/**
 * One document-level listener for nav_link_clicked: header, menu and footer
 * links opt in with the attributes from navLinkAttrs, so the header and
 * footer can stay server rendered.
 */
export function NavTracking() {
  const pathname = usePathname();
  useEffect(() => {
    if (!pathname || !canMeasure() || typeof IntersectionObserver === "undefined") return;
    const report = visibleActions(track, pathname, () => window.location.hash);
    const selector = "a[data-shop-device], a[data-shop-part], button[data-public-share], nav[data-guide-nav], fieldset[data-agenda-preview], button[data-play-tone], button[data-checklist-offer], a[data-compact-saved], a[data-first-example], [data-agent-offer]";
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          report(entry.target, entry.intersectionRatio);
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.5 });
    // Saved projects and planner results can mount after the initial render.
    const update = (node: Node, add: boolean) => {
      if (!(node instanceof Element)) return;
      const visit = (element: Element) => add ? observer.observe(element) : observer.unobserve(element);
      if (node.matches(selector)) visit(node);
      if (node.childElementCount) node.querySelectorAll(selector).forEach(visit);
    };
    const changes = new MutationObserver(records => {
      for (const record of records) {
        record.removedNodes.forEach(node => update(node, false));
        record.addedNodes.forEach(node => update(node, true));
      }
    });
    update(document.body, true);
    changes.observe(document.body, { childList: true, subtree: true });
    return () => { changes.disconnect(); observer.disconnect(); };
  }, [pathname]);

  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (event.type === "auxclick" && event.button !== 1) return;
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (link) {
        if (link.closest("[data-private]")) return;
        if (link.closest("nav[data-guide-nav]")) {
          const choice = guideChoice(window.location.pathname, link.getAttribute("href")!);
          if (choice) track("guide_shortcut_clicked", choice);
        }
        if (link.hasAttribute("data-first-example")) {
          const example = firstExampleAction(window.location.pathname, link, window.location.hash);
          if (example) track("first_example_clicked", example);
        }
        const preview = previewClick(link.getAttribute("href")!, link.getAttribute("data-plan-preview"));
        if (preview) track("plan_preview_clicked", preview);
        const seller = sellerOffer(link, window.location.pathname);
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
