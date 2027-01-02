import posthog from "posthog-js";
import { acquisition, canMeasure, filterBrowserCapture, safeReferrer } from "./lib/analytics-context";

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

// Check the entry URL before hydration can remove a QA marker. The GA
// integration and first-party actions also need this if PostHog is absent.
if (canMeasure() && token) {
  posthog.init(token, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
    ui_host: "https://us.posthog.com",
    defaults: "2026-05-30",
    capture_pageview: "history_change",
    autocapture: false,
    capture_exceptions: false,
    capture_heatmaps: false,
    disable_session_recording: true,
    disable_surveys: true,
    save_campaign_params: false,
    save_referrer: false,
    before_send: filterBrowserCapture,
    loaded: (client) => {
      if (client.has_opted_out_capturing()) return;
      const referrer = safeReferrer(document.referrer);
      client.register({
        site_id: "hackshop.dev", site_name: "Hackshop", ...acquisition(),
        $referrer: referrer || "$direct", $referring_domain: referrer ? new URL(referrer).hostname : "$direct",
      });
      // Preserve a signal about browser failures, without exception messages or stacks.
      for (const kind of ["error", "unhandledrejection"]) {
        window.addEventListener(kind, () => client.capture("client_error", { kind }));
      }
    },
  });
}
