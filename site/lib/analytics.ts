import { acquisition, analyticsPath, canMeasure, safeReferrer } from "./analytics-context";
import posthog from "posthog-js";

// Browser product events, sent to PostHog (instrumentation-client.ts) and GA4
// (components/GoogleAnalytics.tsx). Metadata only: never send idea text,
// constraints, or inventory contents.

export type AnalyticsProperties = Record<
  string,
  string | number | boolean | null | undefined
>;

type Gtag = (command: "event", name: string, params: AnalyticsProperties) => void;

/**
 * GA4 treats `source` as a reserved campaign-attribution parameter, so never
 * forward raw `source` to `gtag("event", ...)`. Map it to `cta_surface` when
 * `cta_surface` is not already present.
 */
export function sanitizeGtagProperties(
  properties: AnalyticsProperties,
): AnalyticsProperties {
  const out: AnalyticsProperties = {};
  for (const [key, value] of Object.entries(properties)) {
    if (key === "source") {
      if (out.cta_surface === undefined && properties.cta_surface === undefined) {
        out.cta_surface = value;
      }
      continue;
    }
    out[key] = value;
  }
  return out;
}

export function track(event: string, properties: AnalyticsProperties = {}): void {
  if (typeof window === "undefined") return;
  if (window.location) {
    if (!canMeasure()) return;
    const safe: AnalyticsProperties = {};
    for (const [key, value] of Object.entries(properties)) {
      if (/^(idea|filename|email|name|notes?|project_id|idea_id|constraints?|inventory|query|token|text|url|message|title|prompt|file|body|content)$/i.test(key)) continue;
      if (typeof value !== "string") safe[key] = value;
      else if (key === "referrer") safe[key] = safeReferrer(value);
      else if (key === "path" || key === "href") safe[key] = value.startsWith("/") ? analyticsPath(value) : safeReferrer(value);
      else if (!/https?:|@|[?#]|[\r\n]/.test(value)) safe[key] = value.slice(0,100);
    }
    properties = { ...safe, ...acquisition() };
  }
  try {
    if (posthog.__loaded) posthog.capture(event, properties);
  } catch {
    // Analytics must never break the UI.
  }
  try {
    const gtag = (window as unknown as { gtag?: Gtag }).gtag;
    gtag?.("event", event, sanitizeGtagProperties(properties));
  } catch {
    // Same.
  }
}
