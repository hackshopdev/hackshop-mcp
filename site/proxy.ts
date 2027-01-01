import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { qaVisit } from "./lib/analytics-context";
import { clerkEnabled } from "./lib/auth-config";
import { japaneseRedirectTarget, japaneseTwinPath, LANGUAGE_COOKIE } from "./lib/lang/japanese-redirect";
import {
  anonymousRequestId,
  captureServerEvent,
  classifyUserAgent,
} from "./lib/serverAnalytics";

// Agent-discovery files are static and never run our analytics JS, so this is
// the only place their traffic is visible.
function trackAgentFile(request: NextRequest, event: NextFetchEvent): void {
  const { pathname } = request.nextUrl;
  // The device sheet and compare view also read this public API. Exclude
  // those first-party requests from agent discovery counts.
  if (pathname.startsWith("/api/directory/") && request.headers.get("x-hackshop-surface") === "directory-sheet") return;
  // Record one fixed route per format. Unknown IDs and query text stay private.
  const collection = pathname === "/api/directory/compare" || pathname === "/api/directory/parts";
  const path = !collection && pathname.startsWith("/api/directory/")
    ? (pathname.endsWith(".md") ? "/api/directory/{id}.md" : "/api/directory/{id}.json")
    : pathname;
  if (
    path !== "/llms.txt" &&
    path !== "/llms-full.txt" &&
    path !== "/agents.md" &&
    path !== "/directory.md" &&
    path !== "/directory.json" &&
    path !== "/api/directory" &&
    !path.startsWith("/api/directory/") &&
    !path.startsWith("/.well-known/")
  ) {
    return;
  }

  if (["dnt", "sec-gpc", "x-hackshop-opt-out"].some((key) => request.headers.get(key) === "1")) return;
  const qa = request.headers.get("x-hackshop-qa") === "1" ||
    qaVisit(request.nextUrl.searchParams, request.headers.get("user-agent") ?? "");
  event.waitUntil(
    captureServerEvent({
      event: "agent_file_requested",
      distinctId: anonymousRequestId(request),
      properties: {
        path,
        client_family: classifyUserAgent(request.headers.get("user-agent")),
        surface: "agent_files",
        qa_traffic: qa,
        ...(qa ? { is_internal: true, pb_traffic_type: "qa" } : {}),
      },
    }),
  );
}

// First-time visitors whose browser prefers Japanese land on the /ja twin.
// A saved choice (hackshop_lang cookie), crawlers and non-page requests are
// left alone, so canonical URLs and hreflang stay crawlable as they are.
function languageRedirect(request: NextRequest): NextResponse | null {
  const target = japaneseRedirectTarget({
    method: request.method,
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    headers: request.headers,
    hasLanguageCookie: request.cookies.has(LANGUAGE_COOKIE),
  });
  if (!target) return null;
  const response = NextResponse.redirect(new URL(target, request.url), 307);
  // Vary goes on the redirect (and on English pages that have a twin, below)
  // because only those answers change with Accept-Language. /ja pages and
  // pages without a twin never vary, so their CDN caching is untouched. The
  // redirect also depends on the cookie, hence private, no-store rather than
  // a Vary: Cookie that would split every cached page per visitor.
  response.headers.set("Vary", "Accept-Language");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

function passThrough(request: NextRequest): NextResponse {
  const response = NextResponse.next();
  // The answer for this URL depends on the browser language when a /ja twin exists.
  if (japaneseTwinPath(request.nextUrl.pathname)) response.headers.set("Vary", "Accept-Language");
  return response;
}

function agentFileProxy(request: NextRequest, event: NextFetchEvent) {
  const redirect = languageRedirect(request);
  if (redirect) return redirect;
  trackAgentFile(request, event);
  return passThrough(request);
}

const clerkProxy = clerkMiddleware((_auth, request, event) => {
  const redirect = languageRedirect(request);
  if (redirect) return redirect;
  trackAgentFile(request, event);
  return passThrough(request);
});

export const proxy = clerkEnabled ? clerkProxy : agentFileProxy;

export const config = {
  matcher: [
    "/llms.txt",
    "/llms-full.txt",
    "/agents.md",
    "/directory.md",
    "/directory.json",
    "/.well-known/:path*",
    "/((?!_next|mcp(?:/|$)|api/plan(?:/|$)|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
  ],
};
