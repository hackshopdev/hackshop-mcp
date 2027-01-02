import { SHARE_SURFACES } from "./share-surfaces";
import useSlugs from "./uses/slugs.json";
import setupSlugs from "./community/setup-slugs.json";
import { isUseCaseSlug } from "./use-cases/slugs";
import { getGoogleAnalyticsMeasurementId } from "./googleAnalytics";

const SITE = "www.hackshop.dev";
const ENTRY_KEY = "hackshop:acquisition:v1";
const QA_KEY = "hackshop:qa";
const qaWindows = new WeakSet<Window>();

export function qaVisit(params: URLSearchParams, userAgent = ""): boolean {
  return params.get("pb_traffic_type") === "qa" ||
    params.has("pb_qa_run") || params.has("qa_run") ||
    /^(1|true)$/i.test(params.get("qa") || params.get("internal_qa") || "") ||
    /(^|_)qa$/i.test(params.get("utm_source") ?? "") || params.get("utm_medium") === "agent_qa" ||
    /headless|lighthouse|playwright|puppeteer|portfolio-distribution-audit|vercel-screenshot/i.test(userAgent);
}

/** This tab remains QA after an internal link or history replacement removes its marker. */
export function isQaSession(): boolean {
  if (typeof window === "undefined" || !window.location) return false;
  if (qaWindows.has(window)) return true;
  const current = qaVisit(new URLSearchParams(window.location.search), navigator.userAgent);
  // Keep the flag through client-side navigation even if storage is disabled.
  if (current) qaWindows.add(window);
  try {
    if (current) window.sessionStorage.setItem(QA_KEY, "1");
    return current || window.sessionStorage.getItem(QA_KEY) === "1";
  } catch { return current; }
}

// Keep an existing visitor opt-out distinct from our document-only privacy guard.
// Once the Google tag observes a private transition it stays disabled until reload.
let suspended = false;
export function suspendGoogleForPage(id: string) {
  const flags = window as unknown as Record<string, unknown>;
  if (flags["ga-disable-" + id] === true) return;
  suspended = true;
  flags["ga-disable-" + id] = true;
}

export function privacyOptOut(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const id = getGoogleAnalyticsMeasurementId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);
  const flags = window as unknown as Record<string, unknown>;
  return (!suspended && flags["ga-disable-" + id] === true) || flags.doNotTrack === "1" ||
    navigator.doNotTrack === "1" || navigator.doNotTrack === "yes" ||
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

export function canMeasure(): boolean {
  return typeof window !== "undefined" && [SITE, "hackshop.dev"].includes(window.location?.hostname)
    && !privacyOptOut() && !isQaSession();
}

const SOURCES = new Set([
  "google", "bing", "yahoo", "duckduckgo", "x", "line", "github", "reddit", "youtube",
  "facebook", "instagram", "tiktok",
  "chatgpt", "perplexity", "claude", "gemini", "hackshop_share", "other", "direct",
]);
const CAMPAIGNS = new Set([
  ...SHARE_SURFACES, "inside_hackshop", "uses_index", "none",
  ...useSlugs.map(slug => "uses_" + slug),
]);

function campaignSource(source: string | null) {
  const name = source?.toLowerCase();
  if (name === "twitter" || name === "x.com" || name === "t.co") return "x";
  if (name === "chatgpt.com" || name === "chat.openai.com") return "chatgpt";
  if (name === "perplexity.ai") return "perplexity";
  if (name === "claude.ai") return "claude";
  if (name === "youtube.com") return "youtube";
  return name;
}

function sourceOf(referrer: string) {
  if (!referrer) return "direct";
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    if (host === "hackshop.dev") return "direct";
    if (/^google\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)) return "google";
    if (/(^|\.)yahoo\.(com|co\.jp)$/.test(host)) return "yahoo";
    if (/^(t.co|x.com|twitter.com)$/.test(host)) return "x";
    if (host === "youtu.be") return "youtube";
    if (host === "gemini.google.com") return "gemini";
    if (host === "chat.openai.com") return "chatgpt";
    const name = host.split(".").at(-2) ?? "";
    return SOURCES.has(name) ? name : "other";
  } catch { return "other"; }
}

type Touch = { source: string; campaign: string };
const visits = new WeakMap<Window, { first: Touch; latest: Touch }>();
const valid = (touch?: Touch) => !!touch && SOURCES.has(touch.source) && CAMPAIGNS.has(touch.campaign);

/** Store only fixed categories. A direct return or internal navigation preserves the last attributed visit. */
export function acquisition() {
  const params = new URLSearchParams(window.location.search);
  const campaign = params.get("utm_campaign") ?? "";
  const source = campaignSource(params.get("utm_source"));
  const seen = visits.get(window);
  const current = {
    source: source ? (SOURCES.has(source) ? source : "other") : seen ? "direct" : sourceOf(document.referrer),
    campaign: CAMPAIGNS.has(campaign) ? campaign : "none",
  };
  let first = seen?.first ?? current;
  let latest = seen && current.source === "direct" ? seen.latest : current;
  try {
    const storage = window.localStorage;
    const previous = JSON.parse(storage.getItem(ENTRY_KEY) || "null");
    if (valid(previous?.first)) first = previous.first;
    if (current.source === "direct" && valid(previous?.latest)) latest = previous.latest;
    if (first !== previous?.first || latest.source !== previous?.latest?.source || latest.campaign !== previous?.latest?.campaign) {
      storage.setItem(ENTRY_KEY, JSON.stringify({ first, latest }));
    }
  } catch { /* Storage can be blocked. The current visit still has a source. */ }
  visits.set(window, { first, latest });
  return { first_source: first.source, first_campaign: first.campaign, latest_source: latest.source, latest_campaign: latest.campaign };
}

export function analyticsPath(pathname: string) {
  const path = pathname.split(/[?#]/)[0];
  if (path === "/" || path === "/ja") return path;
  const [, prefix, section, slug] = /^(\/ja)?\/([a-z-]+)(?:\/([^/]+))?/.exec(path) ?? [];
  if (!section) return "/other";
  const base = (prefix || "") + "/" + section;
  if (section === "gadgets" || section === "new") return base;
  if (section === "use-cases") return isUseCaseSlug(slug) ? base + "/" + slug : base;
  if (section === "community" && slug === "builds") {
    const id = path.slice(base.length + "/builds/".length);
    return base + "/builds" + (setupSlugs.includes(id) ? "/" + id : "");
  }
  if (/^(projects|inventory|search|ideas|sign-in|sign-up|account|auth|contact)$/.test(section)) return base;
  if (!/^(resources|devices|tools|build|builds|guides|muse|uses|models|firmware|displays|reverse-engineering|kits|gallery|workbench|body|store|learn|templates|community|studio|privacy|about|terms)$/.test(section)) return "/other";
  if (section === "kits" && slug !== "new") return base;
  return slug && /^[a-z0-9][a-z0-9-]{0,85}$/.test(slug) ? base + "/" + slug : base;
}

export function safeReferrer(value: string) {
  if (!value || value === "$direct") return value;
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return "";
    return url.origin + (url.hostname === SITE ? analyticsPath(url.pathname) : "/");
  } catch { return ""; }
}

const PUBLIC_QUERY: Record<string, (value: string) => boolean> = {
  utm_source: value => SOURCES.has(campaignSource(value) ?? ""),
  utm_campaign: value => CAMPAIGNS.has(value),
  utm_medium: value => /^(referral|social|organic|email|cpc)$/.test(value),
  os: value => /^(windows|mac|linux)$/.test(value),
  board: value => /^[a-z0-9-]{1,65}$/.test(value),
};

/**
 * The address Google Analytics may record, or null to keep its tag off the page.
 * Saved builds count under one shared address, without their id. Links from
 * Facebook or Google arrive with click ids (fbclid, gclid, srsltid): count the
 * visit and drop every parameter or anchor we don't recognize.
 */
export function googleAddress(url: URL): string | null {
  const path = analyticsPath(url.pathname);
  if (/^\/(?:ja\/)?projects$/.test(path)) return url.origin + path;
  if (path !== url.pathname) return null;
  if (/^\/(?:ja\/)?(?:inventory|ideas|search|account|contact|auth|sign-in|sign-up|kits\/new)(?:\/|$)/.test(path)) return null;
  const query = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (Object.hasOwn(PUBLIC_QUERY, key) && PUBLIC_QUERY[key](value)) query.append(key, value);
  }
  const search = query.toString();
  const hash = /^#(?:view=)?[a-z0-9-]{1,90}$/i.test(url.hash) ? url.hash : "";
  return url.origin + path + (search && "?" + search) + hash;
}

export function filterBrowserCapture(event: import("posthog-js").CaptureResult | null) {
  if (!event || !canMeasure() || /^\$(?:autocapture|copy_autocapture|exception|heatmaps_data|snapshot)$/.test(event.event)) return null;
  // Avoid SDK copies of the original URL, search parameters, form data and error text,
  // including nested initial/session properties from visits before this release.
  for (const [key, value] of Object.entries(event.properties)) {
    if (key === "$current_url") event.properties[key] = window.location.origin + analyticsPath(window.location.pathname);
    else if (key === "$pathname") event.properties[key] = analyticsPath(window.location.pathname);
    else if (key === "$referrer") event.properties[key] = safeReferrer(String(value));
    else if (/(?:url|pathname|referrer|utm_|campaign_id|click_id|clid|search_keyword|title|exception|element|\$set|\$hash|\$query)/i.test(key)) delete event.properties[key];
  }
  delete event.$set;
  delete event.$set_once;
  return event;
}


/** Fallback for browsers without the Navigation API. The Google tag may
 * also patch history, so only restore a wrapper we still own. */
export function guardHistory(history: Pick<History, "pushState" | "replaceState">, guard: (route: string) => void) {
  const restore = (["pushState", "replaceState"] as const).map(key => {
    const original = history[key];
    const wrapper: History["pushState"] = function (this: History, state, unused, url) {
      if (url != null) {
        try { guard(String(url)); } catch { /* Never obstruct routing. */ }
      }
      return original.call(this, state, unused, url);
    };
    history[key] = wrapper;
    return () => { if (history[key] === wrapper) history[key] = original; };
  });
  return () => { for (const undo of restore) undo(); };
}
