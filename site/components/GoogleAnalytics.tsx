"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getGoogleAnalyticsMeasurementId } from "../lib/googleAnalytics";
import { canMeasure, googlePage, guardHistory, safeReferrer, suspendGoogleForPage } from "../lib/analytics-context";

type TagWindow = Window & {
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
  navigation?: EventTarget;
};

export function GoogleAnalytics() {
  const pathname = usePathname();
  useEffect(() => {
    const dnt = navigator.doNotTrack === "1" || navigator.doNotTrack === "yes";
    if (dnt) return;
    const w: TagWindow = window;
    const id = getGoogleAnalyticsMeasurementId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);
    const guard = (href: string) => {
      const url = new URL(href, location.href);
      if (url.origin !== location.origin) return;
      if (w.gtag && (!canMeasure() || !googlePage(url))) suspendGoogleForPage(id);
    };
    guard(location.href);
    if (!canMeasure() || !googlePage(new URL(location.href))) return;
    if (!w.gtag) {
      const layer = w.dataLayer ??= [];
      w.gtag = function () { layer.push(arguments); };
      w.gtag("js", new Date());
      w.gtag("config", id, {
        anonymize_ip: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_referrer: safeReferrer(document.referrer),
      });
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "origin";
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
      document.head.appendChild(script);
    }
    // The Google stream also observes History API changes. Suspend it before
    // a transition to a personal address, even if the app stays mounted.
    const navigate = (e: Event) => guard((e as Event & {destination: {url: string}}).destination.url);
    const check = () => guard(location.href);
    const restore = w.navigation ? undefined : guardHistory(window.history, guard);
    w.navigation?.addEventListener("navigate", navigate);
    window.addEventListener("popstate", check, true);
    return () => {
      restore?.();
      w.navigation?.removeEventListener("navigate", navigate);
      window.removeEventListener("popstate", check, true);
    };
  }, [pathname]);
  return null;
}
