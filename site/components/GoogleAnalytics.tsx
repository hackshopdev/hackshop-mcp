"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { getGoogleAnalyticsMeasurementId } from "../lib/googleAnalytics";
import { canMeasure, googleAddress, guardHistory, safeReferrer, suspendGoogleForPage } from "../lib/analytics-context";

type TagWindow = Window & {
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
  navigation?: EventTarget;
};

// The last address Google was given, so a page never reports a private one as its referrer.
let reported: string | undefined;

export function GoogleAnalytics() {
  const pathname = usePathname();
  useEffect(() => {
    const dnt = navigator.doNotTrack === "1" || navigator.doNotTrack === "yes";
    if (dnt) return;
    const w: TagWindow = window;
    const id = getGoogleAnalyticsMeasurementId(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID);
    const guard = (href: string) => {
      const url = new URL(href, location.href);
      if (!w.gtag || url.origin !== location.origin) return;
      const address = canMeasure() ? googleAddress(url) : null;
      if (!address) return suspendGoogleForPage(id);
      if (address === reported) return;
      // "set" also covers the events Google's tag collects by itself. Without
      // it, they carry the browser's real address.
      w.gtag("set", { page_location: address, page_referrer: reported ?? safeReferrer(document.referrer) });
      reported = address;
    };
    if (w.gtag) guard(location.href);
    if (!canMeasure() || !googleAddress(new URL(location.href))) return;
    if (!w.gtag) {
      const layer = w.dataLayer ??= [];
      w.gtag = function () { layer.push(arguments); };
      w.gtag("js", new Date());
      guard(location.href);
      w.gtag("config", id, {
        anonymize_ip: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });
      const script = document.createElement("script");
      script.async = true;
      script.referrerPolicy = "origin";
      script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
      document.head.appendChild(script);
    }
    // The Google stream also observes History API changes. Give it the safe
    // address, or suspend it, before the transition happens.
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
