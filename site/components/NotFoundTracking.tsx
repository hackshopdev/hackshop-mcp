"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";
import { sendNotFound } from "@/lib/ui/nav-analytics";

/** Sends page_not_found once when a 404 page is shown. */
export function NotFoundTracking() {
  useEffect(() => {
    sendNotFound(track, window.location.pathname, document.referrer);
  }, []);
  return null;
}
