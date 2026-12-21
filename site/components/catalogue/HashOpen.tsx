"use client";

import { useEffect } from "react";

/**
 * Opens the <details> a #link points at. Browsers scroll to the target, but
 * only some open the closed <details> around it, and none open the one inside
 * a card. Without JavaScript the link still lands on the card.
 */
export function openHashTarget(hash: string): void {
  let id = hash.replace(/^#/, "");
  try {
    id = decodeURIComponent(id);
  } catch {
    // Keep the raw id: a stray % is not worth an error.
  }
  const target = id ? document.getElementById(id) : null;
  if (!target) return;
  let opened = false;
  const open = (details: HTMLDetailsElement | null | undefined) => {
    if (!details || details.open) return;
    details.open = true;
    opened = true;
  };
  for (let parent = target.closest("details"); parent; parent = parent.parentElement?.closest("details") ?? null) {
    open(parent);
  }
  open(target.querySelector<HTMLDetailsElement>("details[data-hash-open]"));
  if (opened) target.scrollIntoView();
}

export function HashOpen() {
  useEffect(() => {
    const onHash = () => openHashTarget(window.location.hash);
    // Clicking a link to the hash already in the address bar fires no event.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[href^="#"]');
      if (link) openHashTarget(link.getAttribute("href") ?? "");
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}
