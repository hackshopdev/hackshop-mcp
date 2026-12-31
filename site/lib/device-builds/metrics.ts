import { track } from "../analytics";
import { MAX_PHOTOS } from "./validation";

/** Observe the actual button or summary, never the surrounding photo gallery. */
export function observeBuildCta(node: HTMLElement | null, authReady: boolean, view: () => void) {
  if (!node || !authReady || typeof IntersectionObserver === "undefined") return;
  let visible = false;
  let stopped = false;
  function stop() {
    stopped = true;
    observer.disconnect();
    document.removeEventListener("visibilitychange", check);
  }
  function check() {
    if (stopped || !visible || document.visibilityState !== "visible") return;
    stop();
    view();
  }
  const observer = new IntersectionObserver(entries => {
    const entry = entries.at(-1);
    visible = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.5);
    check();
  }, { threshold: 0.5 });
  observer.observe(node);
  document.addEventListener("visibilitychange", check);
  return stop;
}

/** POST queues a submission for review. A 2xx alone can also be an HTML login page. */
async function receipt(response: Response) {
  const body = await response.json().catch(() => null);
  if (response.ok) return body?.received === true && !body.error ? "sent" : "unconfirmed";
  switch (response.status) {
    case 400: return body?.error === "invalid_photo" ? "invalid_photo" : "invalid_build";
    case 401: return "sign_in_required";
    case 403: return "forbidden";
    case 404: return "unknown_device";
    case 413: return "too_large";
    case 429: return "rate_limited";
    default: return response.status >= 500 ? "unavailable" : "other";
  }
}

/** One instance per mounted device and auth state. Only the public catalog
 * ID, locale, counts and fixed categories reach the normal consent gate. */
export function finishedBuildMetrics(id: string, locale: "en" | "ja", signedIn: boolean) {
  const base = { device_id: id, locale };
  let seen = false;
  let opened = false;
  let sending = false;
  return {
    view() {
      if (seen) return;
      seen = true;
      track("finished_build_cta_viewed", { ...base, signed_in: signedIn });
    },
    signIn() {
      if (!signedIn) track("finished_build_sign_in_clicked", base);
    },
    open() {
      if (!signedIn || opened) return;
      opened = true;
      track("finished_build_form_opened", base);
    },
    selected(count: number, room: number) {
      if (!signedIn || count < 1) return;
      track("finished_build_photos_selected", { ...base, photo_count: Math.min(count, MAX_PHOTOS) });
      if (count > room) track("finished_build_photo_failed", { ...base, reason: "too_many" });
    },
    photoError(error: unknown) {
      if (!signedIn) return;
      const code = error instanceof Error ? error.message : "";
      const reason = code === "too_small" || code === "too_large" || code === "no_canvas" ? code : "unreadable";
      track("finished_build_photo_failed", { ...base, reason });
    },
    prepared(count: number) {
      if (signedIn && count > 0) track("finished_build_photos_prepared", { ...base, photo_count: count });
    },
    invalid() {
      if (signedIn && !sending) track("finished_build_submit_blocked", { ...base, reason: "form_invalid" });
    },
    async submit(count: number, send: () => Promise<Response>, active = () => true) {
      if (!signedIn || sending || !active()) return null;
      if (!count) {
        track("finished_build_submit_blocked", { ...base, reason: "missing_photo" });
        return "missing_photo";
      }
      sending = true;
      const props = { ...base, photo_count: count };
      try {
        track("finished_build_submit_started", props);
        let result: Awaited<ReturnType<typeof receipt>> | "network";
        try { result = await receipt(await send()); }
        catch { result = "network"; }
        if (!active()) return null;
        if (result === "sent") track("finished_build_sent", props);
        else track("finished_build_submit_failed", { ...props, reason: result });
        return result;
      } finally {
        sending = false;
      }
    },
  };
}
