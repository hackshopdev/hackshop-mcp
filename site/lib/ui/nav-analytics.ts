import { isShareSurface } from "../share-surfaces";
import { deviceIdForSlug } from "../board-slugs";
import { checkExample, examples } from "./first-examples";
import { guideShortcuts } from "../japanese/guide-shortcuts";
import { isGuidePart } from "../robot-guides/offers";

// Events for site navigation and missing pages. Pure logic: the caller passes
// `track` from lib/analytics as `send` (see lib/uses/analytics.ts for the same
// pattern). Properties come from attributes the site itself writes on its nav
// links, never from page text a visitor typed.

export const NAV_LOCATIONS = ["header", "menu", "footer", "hero"] as const;
export type NavLocation = (typeof NAV_LOCATIONS)[number];
export type NavLocale = "en" | "ja";

export interface NavClick {
  location: NavLocation;
  /** The link's English label, the same in both languages. */
  label: string;
  href: string;
  locale: NavLocale;
}

type Properties = Record<string, string>;
export type NavSend = (event: string, properties: Properties) => void;

const LOCATIONS = new Set<string>(NAV_LOCATIONS);

const slug = (label: string) =>
  label.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Attributes for a tracked nav link. data-attr is PostHog's stable element
 * name (autocapture and toolbar); the data-nav-* attributes feed
 * nav_link_clicked.
 */
export function navLinkAttrs(location: NavLocation, label: string, locale: NavLocale): Record<string, string> {
  return {
    "data-attr": `nav-${location}-${slug(label)}`,
    "data-nav-location": location,
    "data-nav-label": label,
    "data-nav-locale": locale,
  };
}

type AttributeReader = { getAttribute(name: string): string | null };
type ClosestTarget = { closest?: (selector: string) => AttributeReader | null } | null;

/** Site paths, hash links and https URLs only; nothing else is reported. */
function cleanHref(href: string | null): string | null {
  if (!href) return null;
  if (href.startsWith("/") && !href.startsWith("//")) return href.split("?")[0];
  if (href.startsWith("#")) return href;
  if (/^https:\/\/[^\s]+$/.test(href)) return href.split("?")[0];
  return null;
}

/** The nav link that contains a click target, as event properties, or null. */
export function navClick(target: unknown): NavClick | null {
  const element = target as ClosestTarget;
  if (!element || typeof element.closest !== "function") return null;
  const link = element.closest("[data-nav-location]");
  if (!link) return null;
  const location = link.getAttribute("data-nav-location");
  const label = link.getAttribute("data-nav-label");
  const locale = link.getAttribute("data-nav-locale");
  const href = cleanHref(link.getAttribute("href"));
  if (!location || !LOCATIONS.has(location) || !label || !href) return null;
  if (locale !== "en" && locale !== "ja") return null;
  return { location: location as NavLocation, label: label.slice(0, 60), href, locale };
}

export function sendNavClick(send: NavSend, click: NavClick): void {
  send("nav_link_clicked", { location: click.location, label: click.label, href: click.href, locale: click.locale });
}

/**
 * page_not_found properties: the missing path without its query string,
 * where the visitor came from as origin + path (no query or hash, which can
 * carry personal data; an empty referrer is reported as "direct"), and the
 * locale of the missing URL (/ja paths are "ja").
 */
export function notFoundProperties(
  pathname: string,
  referrer: string,
): { path: string; referrer: string; locale: "en" | "ja" } {
  const path = (pathname || "/").split("?")[0].split("#")[0].slice(0, 300);
  const locale = path === "/ja" || path.startsWith("/ja/") ? "ja" : "en";
  let from = "direct";
  if (referrer) {
    try {
      const url = new URL(referrer);
      from = url.protocol === "http:" || url.protocol === "https:" ? (url.origin + url.pathname).slice(0, 300) : "other";
    } catch {
      from = "other";
    }
  }
  return { path, referrer: from, locale };
}

export function sendNotFound(send: NavSend, pathname: string, referrer: string): void {
  send("page_not_found", notFoundProperties(pathname, referrer));
}

// Exactly matched storefronts only. Seller clicks are shopping intent, never orders.
const RETAILERS = new Map(Object.entries({
  "amazon.com": "amazon", "amazon.co.jp": "amazon_jp", "amazon.co.uk": "amazon_uk", "amzn.to": "amazon",
  "ebay.com": "ebay", "waveshare.com": "waveshare", "shop.m5stack.com": "m5stack",
  "switch-science.com": "switch_science", "akizukidenshi.com": "akizuki", "sengoku.co.jp": "sengoku",
  "seeedstudio.com": "seeed", "store.freenove.com": "freenove", "adafruit.com": "adafruit",
  "raspberrypi.com": "raspberry_pi", "digikey.com": "digikey", "digikey.jp": "digikey_jp", "sparkfun.com": "sparkfun",
  "aipi.com": "aipi", "home-assistant.io": "home_assistant",
  "lilygo.cc": "lilygo", "pishop.us": "pishop", "walmart.com": "walmart", "itead.cc": "itead",
  "shop.geekmagic.cc": "geekmagic", "ulanzi.com": "ulanzi", "clockworkpi.com": "clockworkpi",
  "openscan.eu": "openscan",
}));

export function sellerClick(href: string, pathname: string, device?: string | null) {
  try {
    const url = new URL(href);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const seller = RETAILERS.get(url.hostname.replace(/^www\./, ""));
    if (!seller || /^\/(wiki|blog|learn|docs|documentation|help|support|community|tutorials?|downloads?)(\/|$)/i.test(url.pathname)) return null;
    if ((seller === "raspberry_pi" || seller === "aipi") && !url.pathname.startsWith("/products/")) return null;
    if (seller === "home_assistant" && !/^\/voice-pe\/?$/.test(url.pathname)) return null;
    if (seller === "openscan" && url.pathname !== "/products/openscan-mini") return null;
    const ja = /^\/ja(?:\/|$)/.test(pathname);
    const section = pathname.split("/")[ja ? 2 : 1];
    return {
      seller, locale: ja ? "ja" : "en",
      section: /^(build|devices|gadgets|gallery|guides|kits|models|muse|projects|resources|store|tools|uses|workbench)$/.test(section) ? section : "other",
      ...(device && /^[a-z0-9-]{1,85}$/.test(device) ? { device_id: device } : {}),
    };
  } catch { return null; }
}

// A kit may show a standalone cable or adapter alongside boards. Those are
// public catalog accessories, never a viewer's own inventory or search text.
const KIT_PARTS = new Set(["usb-c-data-cable", "cp2102-usb-uart-adapter"]);

export function sellerOffer(element: AttributeReader, pathname: string): Properties | null {
  if (element.getAttribute("data-shop-reference") === "true") return null;
  const href = element.getAttribute("href") ?? "";
  const device = element.getAttribute("data-shop-device");
  const part = element.getAttribute("data-shop-part");
  const kind = element.getAttribute("data-shop-kind");
  if (part && ((!KIT_PARTS.has(part) && !isGuidePart(pathname, part)) || device || kind !== "part")) return null;
  const seller = sellerClick(href, pathname, device);
  if (!seller) return null;
  const props: Properties = { ...seller };
  if (part) props.part_id = part;
  if (kind === "part" || kind === "board") {
    props.offer_kind = kind;
    const path = new URL(href).pathname;
    props.link_type = (seller.seller.startsWith("amazon") && /^\/s(?:\/|$)/.test(path))
      || (seller.seller === "ebay" && /^\/sch(?:\/|$)/.test(path)) ? "search" : "listing";
  }
  return props;
}

const PLAN_PREVIEWS = new Set([
  "top", "end", "planner", "model", "gallery", "gallery_inspector", "gadget_wall", "device", "new", "template", "muse_template", "board_checker",
]);

/** The public plan preview can be useful even if a visitor never saves a project. */
export function previewClick(href: string, placement: string | null) {
  if (!placement || !PLAN_PREVIEWS.has(placement)) return null;
  const match = /^(\/ja)?\/build\/([a-z0-9-]{1,85})$/.exec(href);
  if (!match) return null;
  return { device_id: match[2], cta_surface: placement, locale: match[1] ? "ja" : "en" };
}

export function guideChoice(pathname: string, href: string) {
  const group = guideShortcuts.get(pathname);
  const link = group?.links.find(item => item.href === href);
  return group && link ? { locale: "ja", guide: group.guide, choice: link.choice } : null;
}

/** A sample link is a useful intermediate step, separate from a saved build. */
export function firstExampleAction(pathname: string, element: AttributeReader, hash = ""): Properties | null {
  const route = /^(\/ja)?\/(devices|build|muse)\/([a-z0-9-]{1,85})$/.exec(pathname);
  // Public sheets have an exact #view target. Private lists omit the fragment.
  const directory = /^(\/ja)?\/gadgets$/.exec(pathname);
  const board = route?.[2] === "muse";
  const id = board ? deviceIdForSlug(route[3]) : route?.[3] ?? (directory && /^#view=([a-z0-9-]{1,85})$/.exec(hash)?.[1]);
  if (!id || element.getAttribute("data-example-device") !== id) return null;
  const name = checkExample(id);
  if (!name || element.getAttribute("data-first-example") !== name) return null;
  const prefix = route?.[1] ?? directory?.[1] ?? "";
  if (element.getAttribute("href") !== prefix + examples[name].href) return null;
  const surface = board ? "board_page" : directory ? "directory_sheet" : route?.[2] === "devices" ? "device_page" : prefix ? "ja_build" : "build_page";
  return { device_id: id, cta_surface: surface, example: name, locale: prefix ? "ja" : "en" };
}

/** Denominators for share and seller engagement. Deduplicate within a page,
 * including identical offers in both the summary and the full parts list. */
export function visibleActions(send: NavSend, pathname: string, readHash = () => "") {
  const seen = new Set<string>();
  return (element: AttributeReader, ratio: number) => {
    if (ratio < 0.5) return;
    const control = element.getAttribute("data-agent-offer");
    if (control) {
      if (!["tabs", "prompt", "links"].includes(control)) return;
      const route = /^(\/ja)?\/(build|projects)\/[^/]+$/.exec(pathname);
      if (!route || seen.has("agent:" + control)) return;
      seen.add("agent:" + control);
      send("agent_handoff_viewed", {
        surface: route[2] === "build" ? "build" : "saved", locale: route[1] ? "ja" : "en", control,
      });
      return;
    }
    if (element.getAttribute("data-compact-saved") === "yes") {
      const ja = /^\/ja(?:\/|$)/.test(pathname);
      if (seen.has("saved") || element.getAttribute("href") !== (ja ? "/ja/projects" : "/projects")) return;
      seen.add("saved");
      send("saved_builds_link_viewed", { locale: ja ? "ja" : "en", cta_surface: "compact_header" });
      return;
    }
    if (element.getAttribute("data-first-example")) {
      const sample = firstExampleAction(pathname, element, readHash());
      if (!sample) return;
      const key = "example:" + sample.device_id;
      if (seen.has(key)) return;
      seen.add(key);
      send("first_example_viewed", sample);
      return;
    }
    const offer = element.getAttribute("data-checklist-offer");
    if (offer) {
      const route = /^(\/ja)?\/(devices|build)\/([a-z0-9-]{1,85})$/.exec(pathname);
      if (!route || route[3] !== element.getAttribute("data-checklist-device")) return;
      const expected = route[2] === "devices" ? "device_page" : route[1] ? "ja_build" : "build_page";
      if (offer !== expected || seen.has("checklist")) return;
      seen.add("checklist");
      send("checklist_offer_viewed", { locale: route[1] ? "ja" : "en", device_id: route[3], cta_surface: offer });
      return;
    }
    const guide = element.getAttribute("data-guide-nav");
    if (guide && guideShortcuts.get(pathname)?.guide === guide) {
      if (seen.has("guide")) return;
      seen.add("guide");
      send("guide_shortcuts_viewed", { guide, locale: "ja" });
      return;
    }
    const surface = element.getAttribute("data-public-share");
    if (isShareSurface(surface)) {
      const key = "share:" + surface;
      if (seen.has(key)) return;
      seen.add(key);
      send("share_control_viewed", { surface, locale: /^\/ja(?:\/|$)/.test(pathname) ? "ja" : "en" });
      return;
    }
    if (element.getAttribute("data-agenda-preview") === "yes" && /^(?:\/ja)?\/use-cases\/print-your-calendar$/.test(pathname)) {
      if (seen.has("agenda")) return;
      seen.add("agenda");
      send("agenda_preview_viewed", { locale: pathname.startsWith("/ja/") ? "ja" : "en" });
      return;
    }
    if (element.getAttribute("data-play-tone") !== null && /^(?:\/ja)?\/use-cases\/reuse-an-echo$/.test(pathname)) {
      if (seen.has("speaker")) return;
      seen.add("speaker");
      send("speaker_test_viewed", { locale: pathname.startsWith("/ja/") ? "ja" : "en" });
      return;
    }
    const props = sellerOffer(element, pathname);
    if (!props || !(props.device_id || props.part_id)) return;
    const key = [props.seller, props.device_id, props.part_id, props.offer_kind, props.link_type].join(":");
    if (seen.has(key)) return;
    seen.add(key);
    send("seller_link_viewed", props);
  };
}
