import { languagePaths } from "@/lib/japanese/paths";
import translatedResources from "./ja-resource-slugs.json";

// Visitors who picked a language (switcher, banner) carry this cookie. The
// proxy never second-guesses it.
export const LANGUAGE_COOKIE = "hackshop_lang";

const translated = new Set<string>(translatedResources);

/**
 * The /ja twin of an English page, or null when there is none. English
 * articles only pair with a Japanese page once they are translated
 * (lib/lang/ja-resource-slugs.json mirrors lib/japanese/editorial-bodies.json).
 */
export function japaneseTwinPath(pathname: string | null | undefined): string | null {
  if (!pathname || pathname === "/ja" || pathname.startsWith("/ja/")) return null;
  const paths = languagePaths(pathname);
  if (!paths) return null;
  const article = /^\/resources\/([^/]+)$/.exec(paths.en);
  if (article && !translated.has(article[1])) return null;
  return paths.ja;
}

/** Language tag with the highest q-value; ties keep header order. */
export function primaryLanguage(acceptLanguage: string | null | undefined): string | null {
  if (!acceptLanguage) return null;
  let best: { tag: string; q: number } | null = null;
  for (const part of acceptLanguage.split(",")) {
    const [rawTag, ...params] = part.trim().split(";");
    const tag = rawTag.trim().toLowerCase();
    if (!tag || tag === "*") continue;
    const qParam = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    const q = qParam ? Number(qParam.slice(2)) : 1;
    if (!Number.isFinite(q) || q <= 0) continue;
    if (!best || q > best.q) best = { tag, q };
  }
  return best?.tag ?? null;
}

// Search engines, link unfurlers, AI crawlers, monitors and scripts must see
// the URL they asked for: redirecting them would break indexing of /en pages.
const BOT_PATTERN =
  /bot\b|bot\/|crawl|spider|slurp|mediapartners|adsbot|google-|googleother|feedfetcher|facebookexternalhit|meta-externalagent|embedly|quora link|outbrain|pinterest|vkshare|w3c_validator|whatsapp|skypeuripreview|preview|lighthouse|pagespeed|headless|phantomjs|puppeteer|playwright|chatgpt|gptbot|oai-searchbot|claude|anthropic|perplexity|bytespider|ccbot|cohere|diffbot|yandex|baidu|duckduck|sogou|seznam|petalbot|ahrefs|semrush|mj12|dotbot|uptime|pingdom|statuscake|monitor|curl|wget|python|httpx|aiohttp|node-fetch|undici|axios|go-http-client|java\/|okhttp|libwww|scrapy|cursor/i;

export function isCrawler(userAgent: string | null | undefined): boolean {
  if (!userAgent) return true;
  if (!/mozilla\//i.test(userAgent)) return true;
  return BOT_PATTERN.test(userAgent);
}

export type RedirectInput = {
  method: string;
  pathname: string;
  search: string;
  headers: { get(name: string): string | null };
  hasLanguageCookie: boolean;
};

const SKIP_PREFIX = /^\/(?:api|mcp|_next|\.well-known|admin|og|cad|renders|bench)(?:\/|$)/;

/**
 * Where to send a first-time Japanese browser that landed on an English page,
 * or null to serve the page as asked. Only a full-page GET from a real browser
 * with Japanese as its top language and no saved choice is redirected.
 */
export function japaneseRedirectTarget(input: RedirectInput): string | null {
  const { method, pathname, search, headers } = input;
  if (input.hasLanguageCookie) return null;
  if (method !== "GET") return null;
  if (SKIP_PREFIX.test(pathname)) return null;
  if (/\.[a-z0-9]+$/i.test(pathname)) return null;
  // Client-side navigations and prefetches fetch RSC payloads, not documents.
  // Next deletes the RSC and Next-Router-* headers before the proxy runs
  // (FLIGHT_HEADERS in next/dist/server/web/adapter.js), so they are not
  // checked here: the Sec-Fetch-Dest and Accept checks below catch those
  // fetches (dest "empty", Accept without text/html).
  if (/prefetch/i.test(`${headers.get("purpose") ?? ""} ${headers.get("sec-purpose") ?? ""} ${headers.get("x-middleware-prefetch") ?? ""}`)) return null;
  const dest = headers.get("sec-fetch-dest");
  if (dest && dest !== "document") return null;
  const accept = headers.get("accept") ?? "";
  if (!/text\/html/i.test(accept)) return null;
  if (isCrawler(headers.get("user-agent"))) return null;
  const lang = primaryLanguage(headers.get("accept-language"));
  if (!lang || !(lang === "ja" || lang.startsWith("ja-"))) return null;
  const twin = japaneseTwinPath(pathname);
  if (!twin) return null;
  // Someone who follows a link from a /ja page to the English original asked
  // for the English page; sending them back would make the link do nothing.
  if (cameFromJapanesePage(headers)) return null;
  return `${twin}${search}`;
}

function cameFromJapanesePage(headers: RedirectInput["headers"]): boolean {
  const referer = headers.get("referer");
  if (!referer) return false;
  try {
    const { host, pathname } = new URL(referer);
    const own = headers.get("x-forwarded-host") ?? headers.get("host");
    return host === own && (pathname === "/ja" || pathname.startsWith("/ja/"));
  } catch {
    return false;
  }
}

/** Client side: remember the visitor's language for a year. */
export function rememberLanguage(lang: "en" | "ja"): void {
  if (typeof document === "undefined") return;
  document.cookie = `${LANGUAGE_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
