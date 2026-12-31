// Events for the /uses pages. Pure logic: the caller passes `track` from
// lib/analytics as `send`. Like the guide events (lib/guide-analytics.ts),
// properties come from fixed sets: a use-case slug, the locale and what was
// clicked. Never URLs, link text or the author of a community post.

import slugs from "./slugs.json";

export type UsesLocale = "en" | "ja";
export type UsesSurface = "uses_index" | "use_page" | "home";
/** Pages outside /uses that link to projects with the "Make this" block. */
export type ProjectLinkSurface = "board_page" | "build_page" | "device_page" | "firmware_page" | "library_page" | "article" | "display_guide";

export const USES_CTAS = [
  "card",
  "build",
  "editorial",
  "sample",
  "buy",
  "alternative",
  "community",
  "related",
  "safety",
  "body",
  "share_x",
  "share_line",
  "source",
  "see_all",
] as const;
export type UsesCta = (typeof USES_CTAS)[number];

type Properties = Record<string, string>;
export type UsesSend = (event: string, properties: Properties) => void;

const SLUGS = new Set<string>(slugs);
const CTAS = new Set<string>(USES_CTAS);

/** A use-case slug, "index" for the list page, or null for anything else. */
export function usesSubject(value: string | null | undefined): string | null {
  if (value === "index") return value;
  return value && SLUGS.has(value) ? value : null;
}

export function usesCta(value: string | null | undefined): UsesCta | null {
  return value && CTAS.has(value) ? (value as UsesCta) : null;
}

type AttributeReader = { getAttribute(name: string): string | null };
type ClosestTarget = { closest?: (selector: string) => AttributeReader | null } | null;

/**
 * The tracked link that contains a click target, as event properties, or
 * null. Links opt in with data-uses-cta and, for links to another use case,
 * data-uses-target.
 */
export function usesClick(target: unknown): { cta: UsesCta; target?: string } | null {
  const element = target as ClosestTarget;
  if (!element || typeof element.closest !== "function") return null;
  const link = element.closest("[data-uses-cta]");
  const cta = usesCta(link?.getAttribute("data-uses-cta"));
  if (!link || !cta) return null;
  const to = usesSubject(link.getAttribute("data-uses-target"));
  return to ? { cta, target: to } : { cta };
}

/** One tracker per page view: the view event fires once. */
export function createUsesTracker(send: UsesSend, useCase: string, locale: UsesLocale, surface: UsesSurface) {
  const subject = usesSubject(useCase) ?? "unknown";
  const base = { use_case: subject, locale, cta_surface: surface };
  let viewed = false;
  return {
    viewed() {
      if (viewed) return;
      viewed = true;
      send("use_case_viewed", { ...base });
    },
    clicked(click: { cta: UsesCta; target?: string }) {
      send("use_case_link_clicked", { ...base, cta: click.cta, ...(click.target ? { target_use_case: click.target } : {}) });
    },
  };
}

/**
 * Clicks on the home page's project cards. No view event: the home page has
 * its own. The use case is the card's slug (data-uses-target), or "index" for
 * the link to every project.
 */
export function createHomeProjectsTracker(send: UsesSend, locale: UsesLocale) {
  return {
    clicked(click: { cta: UsesCta; target?: string }) {
      send("use_case_link_clicked", { use_case: click.target ?? "index", locale, cta_surface: "home", cta: click.cta });
    },
  };
}

/**
 * Clicks on the "Make this" project links on board, build, device, firmware,
 * library and article pages. Like the home cards: no view event, and the use
 * case is the link's slug (data-uses-target).
 */
export function createProjectLinksTracker(send: UsesSend, locale: UsesLocale, surface: ProjectLinkSurface) {
  return {
    clicked(click: { cta: UsesCta; target?: string }) {
      if (!click.target) return;
      send("use_case_link_clicked", { use_case: click.target, locale, cta_surface: surface, cta: click.cta });
    },
  };
}
